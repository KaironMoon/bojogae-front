#!/usr/bin/env python3
"""Build a 1920x1080 30fps Korean narrated intro video for Bojogae 1:1 Customer Portal.

Pipeline:
1. Synthesize Korean Neural TTS narration cues via edge-tts (ko-KR-SunHiNeural).
2. Convert to 48kHz mono WAV, trim dead air, compute exact timeline & SRT subtitles.
3. Mix stereo master audio: narration + warm sidechain-ducked ambient BGM + UI micro-SFX.
4. Render deterministic PNG frames via headless Chrome (Playwright) against storyboard.html.
5. Encode H.264 (yuv420p) + AAC 192kbps stereo MP4 with faststart via imageio-ffmpeg.
"""

from __future__ import annotations

import argparse
import asyncio
import functools
import http.server
import json
import math
import shutil
import subprocess
import sys
import threading
import time
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
BUILD_DIR = ROOT / "output" / "portal-video-build"
TTS_DIR = BUILD_DIR / "tts"
PREVIEW_DIR = BUILD_DIR / "previews"
FRAMES_DIR = BUILD_DIR / "frames"
OUT_MP4 = ROOT / "output" / "bojogae-1on1-portal-intro.mp4"
OUT_SRT = ROOT / "output" / "bojogae-1on1-portal-intro.srt"
TIMELINE_PATH = BUILD_DIR / "timeline.json"
MASTER_WAV = BUILD_DIR / "master_audio.wav"
STORYBOARD_REL = "scripts/portal-1on1-video/storyboard.html"

SAMPLE_RATE = 48000
VOICE = "ko-KR-SunHiNeural"
RATE = "+6%"

# Separate `speech` (TTS pronunciation) from `subtitle` (on-screen display).
CUES = [
    {
        "scene": "scene1_intro",
        "id": "s1_a",
        "speech": "카카오톡, 문자, 팩스로 흩어져 있던 고객 상담, 이제 하나로 모으세요.",
        "subtitle": "카카오톡·문자·팩스로 흩어져 있던 고객 상담, 이제 하나로 모으세요.",
        "pause_after": 0.40,
    },
    {
        "scene": "scene1_intro",
        "id": "s1_b",
        "speech": "보조개에 새로 추가된 고객 포털, 일대일 상담 기능을 소개합니다.",
        "subtitle": "보조개에 새로 추가된 고객 포털 · 1:1 상담 기능을 소개합니다.",
        "pause_after": 0.65,
    },
    {
        "scene": "scene1b_avatar_setup",
        "id": "s1b_a",
        "speech": "먼저, 상단 내 정보 설정의 일대일 프로필 명함 탭에서 내 얼굴 사진을 등록해 보세요.",
        "subtitle": "먼저 상단 '내 정보 · 설정' → '1:1 프로필 · 명함'에서 내 얼굴 사진을 등록하세요.",
        "pause_after": 0.40,
    },
    {
        "scene": "scene1b_avatar_setup",
        "id": "s1b_b",
        "speech": "얼굴 영역을 원 안에 맞추고 확대 조정만 하면, 고객 홈 화면 앱 아이콘과 디지털 명함, 카톡 썸네일까지 한 번에 적용됩니다.",
        "subtitle": "얼굴 영역을 맞춰 저장하면 고객 홈 화면 앱 아이콘·명함·카톡 썸네일에 자동 적용됩니다.",
        "pause_after": 0.65,
    },
    {
        "scene": "scene2_crm_invite",
        "id": "s2_a",
        "speech": "다음으로, 일대일 상담을 시작하려면 해당 고객이 보조개 고객 리스트에 등록되어 있어야 합니다.",
        "subtitle": "다음으로, 1:1 상담을 시작하려면 고객이 보조개 고객 리스트에 등록되어 있어야 합니다.",
        "pause_after": 0.40,
    },
    {
        "scene": "scene2_crm_invite",
        "id": "s2_b",
        "speech": "고객 목록에 등록된 고객의 일대일 상담 버튼만 누르면, 전용 초대 링크가 즉시 만들어집니다.",
        "subtitle": "고객 목록에서 '1:1상담' 버튼을 누르면 전용 초대 링크가 즉시 발급됩니다.",
        "pause_after": 0.40,
    },
    {
        "scene": "scene2_crm_invite",
        "id": "s2_c",
        "speech": "준비된 안내 문구를 선택해 보조개톡이나 카카오톡으로 바로 전송할 수 있습니다.",
        "subtitle": "준비된 안내 문구를 선택해 보조개톡·카카오톡으로 바로 발송할 수 있습니다.",
        "pause_after": 0.65,
    },
    {
        "scene": "scene3_customer_pwa",
        "id": "s3_a",
        "speech": "고객은 앱스토어 설치 없이, 설계사님 얼굴 아이콘을 스마트폰 홈 화면에 바로 추가할 수 있습니다.",
        "subtitle": "고객은 앱스토어 설치 없이 설계사 얼굴 아이콘을 홈 화면에 바로 추가합니다.",
        "pause_after": 0.40,
    },
    {
        "scene": "scene3_customer_pwa",
        "id": "s3_b",
        "speech": "휴대폰 뒷자리로 간편하게 본인확인을 마치면, 나만의 전용 상담 포털이 열립니다.",
        "subtitle": "휴대폰 뒷자리 간편 본인확인 후 나만의 전용 상담 포털이 열립니다.",
        "pause_after": 0.65,
    },
    {
        "scene": "scene4_live_chat",
        "id": "s4_a",
        "speech": "가장 강력한 기능은 카카오톡처럼 익숙한 실시간 일대일 채팅입니다.",
        "subtitle": "가장 강력한 기능은 카카오톡처럼 익숙한 실시간 1:1 채팅입니다.",
        "pause_after": 0.35,
    },
    {
        "scene": "scene4_live_chat",
        "id": "s4_b",
        "speech": "고객이 병원 영수증이나 서류 사진을 보내면, 설계사 화면에 즉시 푸시 알림과 함께 도착합니다.",
        "subtitle": "고객이 영수증 사진·서류를 보내면 설계사 화면에 즉시 푸시 알림과 함께 도착합니다.",
        "pause_after": 0.40,
    },
    {
        "scene": "scene4_live_chat",
        "id": "s4_c",
        "speech": "메시지 읽음 확인부터 수정과 삭제, 사진과 파일 전송까지 양쪽 화면에 실시간으로 동기화됩니다.",
        "subtitle": "읽음 확인·메시지 수정 및 삭제·파일 전송까지 양쪽 화면에 실시간 동기화됩니다.",
        "pause_after": 0.65,
    },
    {
        "scene": "scene5_care_hub",
        "id": "s5_a",
        "speech": "일대일 채팅은 물론, 실무에 꼭 필요한 고객 케어 기능도 한곳에 담았습니다.",
        "subtitle": "1:1 채팅은 물론, 실무에 꼭 필요한 고객 케어 기능도 한곳에 담았습니다.",
        "pause_after": 0.35,
    },
    {
        "scene": "scene5_care_hub",
        "id": "s5_b",
        "speech": "고객이 올린 청구 서류는 바로 팩스 청구서 초안으로 이어지고, 제안서를 몇 분이나 읽었는지 열람 레이더로 실시간 확인할 수 있습니다.",
        "subtitle": "청구 서류는 팩스 초안으로 바로 연결되고, 제안서 체류시간은 열람 레이더로 확인합니다.",
        "pause_after": 0.40,
    },
    {
        "scene": "scene5_care_hub",
        "id": "s5_c",
        "speech": "자필 전자동의서, 상담 예약, 은퇴 연금 진단 접수까지 포털 허브에서 한눈에 관리하세요.",
        "subtitle": "자필 전자동의서·상담 예약·은퇴 연금 진단 접수까지 포털 허브에서 한눈에 관리하세요.",
        "pause_after": 0.65,
    },
    {
        "scene": "scene6_home_preview",
        "id": "s6_a",
        "speech": "로그인 후 홈 화면에서 미읽은 일대일 채팅과 알림을 바로 확인하고, 내 포털 미리보기로 고객 화면도 미리 점검할 수 있습니다.",
        "subtitle": "홈 화면에서 미읽은 1:1 채팅을 바로 확인하고, 내 포털 미리보기로 화면을 점검하세요.",
        "pause_after": 0.65,
    },
    {
        "scene": "scene7_outro",
        "id": "s7_a",
        "speech": "별도 앱 개발 비용 없이 지금 바로 나만의 고객 전용 앱을 만들어 보세요.",
        "subtitle": "별도 앱 개발 비용 없이, 지금 바로 나만의 고객 전용 앱을 만들어 보세요.",
        "pause_after": 0.35,
    },
    {
        "scene": "scene7_outro",
        "id": "s7_b",
        "speech": "보조개 고객 포털 일대일 상담, 오늘 첫 고객에게 초대 링크를 보내보시기 바랍니다.",
        "subtitle": "보조개 고객 포털 · 1:1 상담 — 오늘 첫 고객에게 초대 링크를 보내보세요.",
        "pause_after": 1.30,
    },
]


def get_ffmpeg() -> str:
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def read_wav_mono(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
        arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    return arr


def write_wav_stereo(path: Path, data: np.ndarray) -> None:
    clipped = np.clip(data, -0.98, 0.98)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm.tobytes())


def trim_silence(samples: np.ndarray, threshold_db: float = -45.0, pad_ms: float = 40.0) -> np.ndarray:
    thresh = 10.0 ** (threshold_db / 20.0)
    idx = np.where(np.abs(samples) > thresh)[0]
    if len(idx) == 0:
        return samples
    pad = int(SAMPLE_RATE * (pad_ms / 1000.0))
    lo = max(0, int(idx[0]) - pad)
    hi = min(len(samples), int(idx[-1]) + pad)
    return samples[lo:hi]


def format_srt_ts(sec: float) -> str:
    ms_total = max(0, int(round(sec * 1000)))
    hh = ms_total // 3600000
    mm = (ms_total % 3600000) // 60000
    ss = (ms_total % 60000) // 1000
    ms = ms_total % 1000
    return f"{hh:02d}:{mm:02d}:{ss:02d},{ms:03d}"


async def synthesize_all_cues(ffmpeg: str) -> dict[str, np.ndarray]:
    import edge_tts

    TTS_DIR.mkdir(parents=True, exist_ok=True)
    audio_map: dict[str, np.ndarray] = {}
    for cue in CUES:
        cid = cue["id"]
        mp3_path = TTS_DIR / f"{cid}.mp3"
        wav_path = TTS_DIR / f"{cid}.wav"
        print(f"[TTS] Synthesizing {cid}: {cue['speech']}")
        comm = edge_tts.Communicate(cue["speech"], VOICE, rate=RATE)
        await comm.save(str(mp3_path))
        subprocess.run(
            [ffmpeg, "-y", "-i", str(mp3_path), "-ar", str(SAMPLE_RATE), "-ac", "1", str(wav_path)],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        samples = trim_silence(read_wav_mono(wav_path))
        peak = float(np.max(np.abs(samples))) if len(samples) else 0.0
        if peak > 1e-4:
            target = 10.0 ** (-2.5 / 20.0)
            samples = samples * (target / peak)
        audio_map[cid] = samples
        print(f"      -> {len(samples) / SAMPLE_RATE:.2f}s")
    return audio_map


def load_existing_cues() -> dict[str, np.ndarray]:
    audio_map: dict[str, np.ndarray] = {}
    for cue in CUES:
        cid = cue["id"]
        wav_path = TTS_DIR / f"{cid}.wav"
        samples = trim_silence(read_wav_mono(wav_path))
        peak = float(np.max(np.abs(samples))) if len(samples) else 0.0
        if peak > 1e-4:
            target = 10.0 ** (-2.5 / 20.0)
            samples = samples * (target / peak)
        audio_map[cid] = samples
    return audio_map


def build_timeline(audio_map: dict[str, np.ndarray]) -> dict:
    cursor = 0.65  # clean intro lead-in
    cues_out = []
    scenes: dict[str, dict] = {}
    for cue in CUES:
        dur = len(audio_map[cue["id"]]) / float(SAMPLE_RATE)
        start = round(cursor, 4)
        end = round(cursor + dur, 4)
        cues_out.append({
            "id": cue["id"],
            "scene": cue["scene"],
            "subtitle": cue["subtitle"],
            "start": start,
            "end": end,
            "duration": round(dur, 4),
        })
        sc_name = cue["scene"]
        if sc_name not in scenes:
            scenes[sc_name] = {"start": round(start - 0.12 if sc_name != "scene1_intro" else 0.0, 4), "end": end}
        scenes[sc_name]["end"] = round(end + cue["pause_after"], 4)
        cursor = end + cue["pause_after"]

    total_duration = round(cursor, 4)

    # Ensure contiguous scene boundaries
    scene_order = list(scenes.keys())
    for i in range(len(scene_order) - 1):
        cur_k = scene_order[i]
        nxt_k = scene_order[i + 1]
        scenes[nxt_k]["start"] = scenes[cur_k]["end"]
    scenes[scene_order[-1]]["end"] = total_duration

    cue_by_id = {c["id"]: c for c in cues_out}
    sfx = {
        "click_s2": round(cue_by_id["s2_b"]["start"] + cue_by_id["s2_b"]["duration"] * 0.42, 4),
        "notify_s4": round(cue_by_id["s4_b"]["start"] + 0.35, 4),
        "send_s4": round(cue_by_id["s4_c"]["start"] + 0.25, 4),
    }

    timeline = {
        "total_duration": total_duration,
        "voice": VOICE,
        "rate": RATE,
        "scenes": scenes,
        "cues": cues_out,
        "sfx": sfx,
    }
    TIMELINE_PATH.parent.mkdir(parents=True, exist_ok=True)
    TIMELINE_PATH.write_text(json.dumps(timeline, ensure_ascii=False, indent=2), encoding="utf-8")

    # Write matching SRT
    srt_lines = []
    for idx, c in enumerate(cues_out, 1):
        srt_lines.append(f"{idx}")
        srt_lines.append(f"{format_srt_ts(c['start'])} --> {format_srt_ts(c['end'])}")
        srt_lines.append(c["subtitle"])
        srt_lines.append("")
    OUT_SRT.write_text("\n".join(srt_lines), encoding="utf-8")
    return timeline


def synth_ambient_bgm(total_sec: float) -> np.ndarray:
    """Warm, unobtrusive corporate electric-piano pad progression (Cmaj9-Am9-Fmaj9-G6)."""
    n = int(math.ceil(total_sec * SAMPLE_RATE))
    t = np.arange(n, dtype=np.float32) / SAMPLE_RATE

    chords = [
        [130.81, 261.63, 329.63, 392.00, 493.88, 587.33],  # Cmaj9
        [110.00, 220.00, 261.63, 329.63, 392.00, 493.88],  # Am9
        [87.31,  174.61, 220.00, 261.63, 329.63, 392.00],  # Fmaj9
        [98.00,  196.00, 246.94, 293.66, 329.63, 392.00],  # G6
    ]
    bar_dur = 4.0
    left = np.zeros(n, dtype=np.float32)
    right = np.zeros(n, dtype=np.float32)

    num_bars = int(math.ceil(total_sec / bar_dur))
    for b in range(num_bars):
        i0 = int(b * bar_dur * SAMPLE_RATE)
        i1 = min(n, int((b + 1) * bar_dur * SAMPLE_RATE))
        if i1 <= i0:
            break
        lt = np.arange(i1 - i0, dtype=np.float32) / SAMPLE_RATE
        env = np.minimum(1.0, lt / 0.45) * np.minimum(1.0, (bar_dur - lt) / 0.55)
        env = np.clip(env, 0.0, 1.0)
        pulse = 0.85 + 0.15 * np.sin(2.0 * np.pi * (lt / 2.0))
        chord = chords[b % len(chords)]

        sig_l = np.zeros_like(lt)
        sig_r = np.zeros_like(lt)
        for idx, freq in enumerate(chord):
            amp = 0.32 if idx == 0 else (0.14 if idx == 1 else 0.095)
            detune = 0.0018 * (1 if idx % 2 == 0 else -1)
            tone_l = np.sin(2.0 * np.pi * freq * lt) + 0.22 * np.sin(4.0 * np.pi * freq * lt)
            tone_r = np.sin(2.0 * np.pi * freq * (1.0 + detune) * lt) + 0.22 * np.sin(4.0 * np.pi * freq * lt)
            pan = 0.5 + 0.22 * math.sin(idx * 1.4)
            sig_l += tone_l * amp * (1.0 - pan * 0.35)
            sig_r += tone_r * amp * (0.65 + pan * 0.35)

        left[i0:i1] += sig_l * env * pulse
        right[i0:i1] += sig_r * env * pulse

    # Warm gentle moving-average low-pass
    kernel = np.ones(15, dtype=np.float32) / 15.0
    left = np.convolve(left, kernel, mode="same")
    right = np.convolve(right, kernel, mode="same")

    # Fade in 1.0s, fade out 2.2s
    fade_in = np.minimum(1.0, t / 1.0)
    fade_out = np.minimum(1.0, np.maximum(0.0, total_sec - t) / 2.2)
    fader = (fade_in * fade_out).astype(np.float32)
    stereo = np.stack([left * fader, right * fader], axis=1)
    peak = float(np.max(np.abs(stereo))) if n else 1.0
    if peak > 1e-5:
        stereo = stereo / peak
    return stereo


def mix_sfx(mix: np.ndarray, ts: float, kind: str) -> None:
    i0 = int(ts * SAMPLE_RATE)
    if i0 < 0 or i0 >= len(mix):
        return
    if kind == "click":
        dur = 0.08
        ln = min(int(dur * SAMPLE_RATE), len(mix) - i0)
        lt = np.arange(ln, dtype=np.float32) / SAMPLE_RATE
        freq = 920.0 * np.exp(-lt * 28.0) + 180.0
        sig = np.sin(2.0 * np.pi * freq * lt) * np.exp(-lt * 46.0) * 0.22
        mix[i0 : i0 + ln, 0] += sig
        mix[i0 : i0 + ln, 1] += sig
    elif kind == "notify":
        # Crisp gentle double chime (E6 -> B6)
        for offset, freq in [(0.0, 1318.5), (0.11, 1975.5)]:
            s0 = i0 + int(offset * SAMPLE_RATE)
            dur = 0.42
            ln = min(int(dur * SAMPLE_RATE), len(mix) - s0)
            if ln <= 0:
                continue
            lt = np.arange(ln, dtype=np.float32) / SAMPLE_RATE
            env = np.minimum(1.0, lt / 0.008) * np.exp(-lt * 9.0)
            sig = (np.sin(2.0 * np.pi * freq * lt) + 0.18 * np.sin(4.0 * np.pi * freq * lt)) * env * 0.19
            mix[s0 : s0 + ln, 0] += sig * 0.92
            mix[s0 : s0 + ln, 1] += sig * 1.0
    elif kind == "send":
        dur = 0.14
        ln = min(int(dur * SAMPLE_RATE), len(mix) - i0)
        lt = np.arange(ln, dtype=np.float32) / SAMPLE_RATE
        freq = 520.0 + 380.0 * (lt / dur)
        env = np.minimum(1.0, lt / 0.01) * np.exp(-lt * 22.0)
        sig = np.sin(2.0 * np.pi * freq * lt) * env * 0.14
        mix[i0 : i0 + ln, 0] += sig
        mix[i0 : i0 + ln, 1] += sig


def build_master_audio(timeline: dict, audio_map: dict[str, np.ndarray]) -> None:
    total_sec = timeline["total_duration"]
    n = int(math.ceil(total_sec * SAMPLE_RATE))
    narr = np.zeros(n, dtype=np.float32)
    speech_mask = np.zeros(n, dtype=np.float32)

    for c in timeline["cues"]:
        samples = audio_map[c["id"]]
        i0 = int(round(c["start"] * SAMPLE_RATE))
        i1 = min(n, i0 + len(samples))
        if i1 > i0:
            narr[i0:i1] += samples[: i1 - i0]
            speech_mask[i0:i1] = 1.0

    # Smooth ducking envelope (~150ms moving average)
    win = max(1, int(SAMPLE_RATE * 0.18))
    smooth_mask = np.convolve(speech_mask, np.ones(win, dtype=np.float32) / win, mode="same")
    bgm_gain = (0.115 - 0.065 * smooth_mask).astype(np.float32)  # 0.115 gaps, 0.050 during speech

    bgm = synth_ambient_bgm(total_sec)
    mix = bgm * bgm_gain[:, None]
    mix[:, 0] += narr
    mix[:, 1] += narr

    mix_sfx(mix, timeline["sfx"]["click_s2"], "click")
    mix_sfx(mix, timeline["sfx"]["notify_s4"], "notify")
    mix_sfx(mix, timeline["sfx"]["send_s4"], "send")

    # Peak normalize cleanly to -1.0 dBFS
    peak = float(np.max(np.abs(mix))) if n else 1.0
    target_peak = 10.0 ** (-1.0 / 20.0)
    if peak > 1e-4:
        mix = mix * (target_peak / peak)

    write_wav_stereo(MASTER_WAV, mix)
    print(f"[Audio] Wrote {MASTER_WAV} ({total_sec:.2f}s, peak={20*math.log10(np.max(np.abs(mix))):.2f} dBFS)")


def start_static_server() -> tuple[http.server.ThreadingHTTPServer, int]:
    class QuietHandler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    class FastServer(http.server.ThreadingHTTPServer):
        request_queue_size = 128
        daemon_threads = True

    handler = functools.partial(QuietHandler, directory=str(ROOT))
    server = FastServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


async def launch_browser(p):
    for ch in ("chrome", "msedge"):
        try:
            browser = await p.chromium.launch(
                channel=ch,
                headless=True,
                args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu-sandbox"],
            )
            print(f"[Browser] Launched channel={ch}")
            return browser
        except Exception as exc:
            print(f"[Browser] channel={ch} failed: {exc}")
    raise RuntimeError("Neither Chrome nor Edge could be launched via Playwright.")


async def prepare_page(browser, url: str, timeline: dict):
    ctx = await browser.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
    page = await ctx.new_page()
    await page.goto(url, wait_until="load", timeout=30000)
    required_weights = [400, 500, 600, 700, 800, 900]
    loaded_weights = await page.evaluate(
        """async (weights) => {
            await Promise.all(weights.map(w =>
                document.fonts.load(`${w} 24px Pretendard`, "보조개 고객 포털 1:1 상담 ABC 123")
            ));
            await document.fonts.ready;
            const loaded = [];
            for (const f of document.fonts) {
                if (f.family.replace(/["']/g, '') === 'Pretendard' && f.status === 'loaded') {
                    loaded.push(Number(f.weight));
                }
            }
            return Array.from(new Set(loaded)).sort((a, b) => a - b);
        }""",
        required_weights,
    )
    missing = [w for w in required_weights if w not in loaded_weights]
    if missing:
        raise RuntimeError(f"Pretendard font weights failed to load: missing={missing}, loaded={loaded_weights}")
    await page.evaluate("(tl) => window.initTimeline(tl)", timeline)
    await page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
    return ctx, page


async def render_previews(timeline: dict) -> None:
    from playwright.async_api import async_playwright

    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    for old in PREVIEW_DIR.glob("*.png"):
        old.unlink()

    c = {item["id"]: item for item in timeline["cues"]}
    shots = [
        ("01_scene1_scatter.png", c["s1_a"]["start"] + 1.2),
        ("02_scene1_title.png", c["s1_b"]["start"] + 1.6),
        ("02b_scene1b_profile.png", c["s1b_a"]["start"] + 1.5),
        ("02c_scene1b_crop.png", c["s1b_b"]["start"] + c["s1b_b"]["duration"] * 0.72),
        ("03a_scene2_prereq.png", c["s2_a"]["start"] + 1.5),
        ("03b_scene2_click.png", timeline["sfx"]["click_s2"] + 0.04),
        ("04_scene2_invite_modal.png", c["s2_c"]["start"] + 1.2),
        ("05_scene3_pwa_install.png", c["s3_a"]["start"] + 2.0),
        ("06_scene3_portal_home.png", c["s3_b"]["start"] + 1.5),
        ("07_scene4_customer_push.png", timeline["sfx"]["notify_s4"] + 1.1),
        ("08_scene4_agent_reply.png", timeline["sfx"]["send_s4"] + 1.3),
        ("09_scene5_care_hub_radar.png", c["s5_b"]["start"] + c["s5_b"]["duration"] * 0.72),
        ("10_scene5_care_hub_sig.png", c["s5_c"]["start"] + 1.9),
        ("11_scene6_home_preview.png", c["s6_a"]["start"] + 2.0),
        ("12_scene7_outro.png", c["s7_b"]["start"] + 1.2),
    ]

    server, port = start_static_server()
    try:
        url = f"http://127.0.0.1:{port}/{STORYBOARD_REL}"
        async with async_playwright() as p:
            browser = await launch_browser(p)
            ctx, page = await prepare_page(browser, url, timeline)
            try:
                for name, t in shots:
                    await page.evaluate(
                        f"() => {{ window.renderAt({t:.6f}); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }}"
                    )
                    await page.screenshot(path=str(PREVIEW_DIR / name), type="png")
                    print(f"[Preview] {name} (t={t:.2f}s)")
            finally:
                await ctx.close()
                await browser.close()
    finally:
        server.shutdown()


async def render_all_frames(timeline: dict, fps: int, workers: int) -> int:
    from playwright.async_api import async_playwright

    FRAMES_DIR.mkdir(parents=True, exist_ok=True)
    for old in FRAMES_DIR.glob("frame_*.png"):
        old.unlink()

    total_frames = int(math.ceil(timeline["total_duration"] * fps))
    num_workers = max(1, min(workers, total_frames))
    print(f"[Render] Total frames: {total_frames} ({timeline['total_duration']:.2f}s @ {fps}fps, workers={num_workers}, contiguous chunks)")

    server, port = start_static_server()
    t_start = time.time()
    completed = 0
    last_pct = -1
    lock = asyncio.Lock()

    try:
        url = f"http://127.0.0.1:{port}/{STORYBOARD_REL}"
        async with async_playwright() as p:
            browser = await launch_browser(p)
            try:
                chunk_size = math.ceil(total_frames / num_workers)
                ranges = [
                    (i * chunk_size, min(total_frames, (i + 1) * chunk_size))
                    for i in range(num_workers)
                    if i * chunk_size < total_frames
                ]
                prep_lock = asyncio.Lock()

                async def worker_loop(worker_id: int, start_idx: int, end_idx: int):
                    nonlocal completed, last_pct
                    async with prep_lock:
                        ctx, page = await prepare_page(browser, url, timeline)
                    print(f"[Worker {worker_id}] Ready (all 6 Pretendard weights loaded), frames {start_idx}..{end_idx - 1}")
                    try:
                        for idx in range(start_idx, end_idx):
                            ts = idx / float(fps)
                            out_path = FRAMES_DIR / f"frame_{idx:06d}.png"
                            await page.evaluate(
                                f"() => {{ window.renderAt({ts:.6f}); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }}"
                            )
                            await page.screenshot(path=str(out_path), type="png")
                            async with lock:
                                completed += 1
                                pct = int(completed * 100 / total_frames)
                                if pct >= last_pct + 10 or completed == total_frames:
                                    last_pct = pct
                                    elapsed = time.time() - t_start
                                    rate = completed / max(0.01, elapsed)
                                    print(f"[Render] {pct:3d}% ({completed}/{total_frames}) · {rate:.1f} fps · {elapsed:.1f}s")
                    finally:
                        await ctx.close()

                await asyncio.gather(*(worker_loop(i, a, b) for i, (a, b) in enumerate(ranges)))
            finally:
                await browser.close()
    finally:
        server.shutdown()
    return total_frames


def encode_mp4(ffmpeg: str, fps: int) -> None:
    OUT_MP4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ffmpeg,
        "-y",
        "-framerate", str(fps),
        "-i", str(FRAMES_DIR / "frame_%06d.png"),
        "-i", str(MASTER_WAV),
        "-c:v", "libx264",
        "-preset", "medium",
        "-crf", "18",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "192k",
        "-movflags", "+faststart",
        "-shortest",
        str(OUT_MP4),
    ]
    print("[Encode] Running ffmpeg...")
    subprocess.run(cmd, check=True)
    size_mb = OUT_MP4.stat().st_size / (1024 * 1024)
    print(f"[Encode] Wrote {OUT_MP4} ({size_mb:.2f} MB)")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--preview-only", action="store_true")
    parser.add_argument("--skip-tts", action="store_true")
    parser.add_argument("--fps", type=int, default=30)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--keep-frames", action="store_true")
    args = parser.parse_args()

    ffmpeg = get_ffmpeg()
    if args.skip_tts:
        audio_map = load_existing_cues()
        timeline = build_timeline(audio_map)
        if not MASTER_WAV.exists():
            build_master_audio(timeline, audio_map)
    else:
        audio_map = asyncio.run(synthesize_all_cues(ffmpeg))
        timeline = build_timeline(audio_map)
        build_master_audio(timeline, audio_map)

    print(f"[Timeline] Total duration: {timeline['total_duration']:.2f}s, cues={len(timeline['cues'])}")

    if args.preview_only:
        asyncio.run(render_previews(timeline))
        return 0

    asyncio.run(render_all_frames(timeline, args.fps, args.workers))
    encode_mp4(ffmpeg, args.fps)

    if not args.keep_frames and FRAMES_DIR.exists():
        shutil.rmtree(FRAMES_DIR)
        print("[Cleanup] Removed temporary PNG frames.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
