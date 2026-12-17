/* eslint-disable react/prop-types */
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@mui/material";
import { crmPost, crmError } from "@/services/crm-service";
import Icon from "./ContractDesignIcon";
import { hasFullResidentNumber, maskResidentNumbers } from "./CrmPrivacyControls";

const SUPPORTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

function formatSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function convertImageBlobToPng(blob) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("canvas_unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0);
        canvas.toBlob(
          (pngBlob) => (pngBlob ? resolve(pngBlob) : reject(new Error("png_encode_failed"))),
          "image/png",
        );
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("image_decode_failed"));
    };
    img.src = objectUrl;
  });
}

async function normalizeImageFile(rawFile, { fromClipboard = false } = {}) {
  if (!rawFile || !rawFile.type?.startsWith("image/")) return null;
  if (SUPPORTED_IMAGE_TYPES.includes(rawFile.type)) {
    const ext = rawFile.type === "image/jpeg" ? "jpg" : rawFile.type === "image/webp" ? "webp" : "png";
    const genericClipboardName = !rawFile.name || /^image\.(png|jpe?g|webp)$/i.test(rawFile.name);
    const name = fromClipboard && genericClipboardName
      ? `클립보드_이미지.${ext}`
      : (rawFile.name || `이미지.${ext}`);
    return new File([rawFile], name, { type: rawFile.type, lastModified: Date.now() });
  }
  const pngBlob = await convertImageBlobToPng(rawFile);
  const name = fromClipboard ? "클립보드_이미지.png" : "첨부_이미지.png";
  return new File([pngBlob], name, { type: "image/png", lastModified: Date.now() });
}

// Input box structure and colors follow 내고객 수정 2026-11-12.html.
export default function CustomerAiFill({ onApply, onBusy, spreadsheet, disabled }) {
  const spreadsheetInput = useRef(null);
  const [text, setText] = useState(""),
    [file, setFile] = useState(null),
    [previewUrl, setPreviewUrl] = useState(""),
    [dragging, setDragging] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const input = useRef(null),
    inFlight = useRef(false);

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const applyImageFile = useCallback(async (rawFile, options = {}) => {
    try {
      const normalized = await normalizeImageFile(rawFile, options);
      if (!normalized || normalized.size > MAX_IMAGE_BYTES) {
        setError("JPG·PNG·WEBP 이미지 1개를 20MB 이하로 첨부해 주세요.");
        return false;
      }
      setFile(normalized);
      setError("");
      setNotice("");
      return true;
    } catch {
      setError("JPG·PNG·WEBP 이미지 1개를 20MB 이하로 첨부해 주세요.");
      return false;
    }
  }, []);

  useEffect(() => {
    const onPaste = (event) => {
      if (busy || disabled) return;
      const clipboard = event.clipboardData;
      if (!clipboard) return;
      // Excel/스프레드시트 셀 복사 시 text/plain과 셀 비트맵 이미지가 함께 담기므로 텍스트가 있으면 이미지는 첨부하지 않는다.
      const plainText = (clipboard.getData("text/plain") || "").trim();
      if (plainText) return;
      const itemImage = Array.from(clipboard.items || []).find(
        (item) => item.kind === "file" && item.type?.startsWith("image/"),
      )?.getAsFile();
      const imageFile = itemImage || Array.from(clipboard.files || []).find(
        (candidate) => candidate.type?.startsWith("image/"),
      );
      if (!imageFile) return;
      event.preventDefault();
      void applyImageFile(imageFile, { fromClipboard: true });
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [applyImageFile, busy, disabled]);

  function attach(e) {
    const next = e.target.files?.[0];
    e.target.value = "";
    if (!next) return;
    void applyImageFile(next);
  }

  async function pasteFromClipboard() {
    if (busy || disabled) return;
    if (typeof navigator?.clipboard?.read !== "function") {
      setError("이 브라우저에서는 버튼으로 클립보드를 읽을 수 없습니다. 입력창에서 Ctrl+V로 이미지를 붙여넣어 주세요.");
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const matchedType =
          SUPPORTED_IMAGE_TYPES.find((type) => item.types.includes(type))
          || item.types.find((type) => type.startsWith("image/"));
        if (matchedType) {
          const blob = await item.getType(matchedType);
          await applyImageFile(blob, { fromClipboard: true });
          return;
        }
      }
      setError("클립보드에 복사된 이미지가 없습니다. 화면을 캡처하거나 이미지를 복사한 뒤 다시 시도해 주세요.");
    } catch {
      setError("클립보드 읽기 권한이 필요합니다. 브라우저 권한을 허용하거나 입력창에서 Ctrl+V로 붙여넣어 주세요.");
    }
  }

  async function extract() {
    if (inFlight.current || disabled) return;
    inFlight.current = true;
    setBusy(true);
    onBusy(true);
    setError("");
    setNotice("");
    const safeText = maskResidentNumbers(text);
    if (safeText !== text) setText(safeText);
    const form = new FormData();
    form.append("text", safeText);
    if (file) form.append("image", file);
    const requestId = globalThis.crypto?.randomUUID?.();
    if (requestId) form.append("request_id", requestId);
    let responseReceived = false;
    let extracted = [];
    function report(code, applied = []) {
      form.set("code", code);
      extracted.forEach((field) => form.append("extracted_fields", field));
      applied.forEach((field) => form.append("applied_fields", field));
      void crmPost("/customers/ai-extract/feedback", form).catch(() => {});
    }
    try {
      const result = await crmPost("/customers/ai-extract", form, {
        timeout: 120000,
      });
      responseReceived = true;
      if (result.request_id) form.set("request_id", result.request_id);
      const fields = result.fields && typeof result.fields === "object" ? result.fields : {};
      extracted = Object.keys(fields).filter((key) => key !== "resident_number_manual");
      const applied = await onApply(fields);
      if (!extracted.length || applied.length < extracted.length) {
        report("form_not_applied", applied);
        setError(applied.length ? "일부 항목이 입력되지 않았습니다. 추출 결과를 확인해 주세요." : "자동으로 입력된 고객 정보가 없습니다.");
      } else {
        setNotice(result.message);
      }
    } catch (e) {
      if (responseReceived) report("form_apply_error");
      else if (!e.response) report("request_failed");
      setError(crmError(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
      onBusy(false);
    }
  }
  return (
    <div className="gemini-prompt-box">
      <div className="customer-ai-heading">
        <div className="customer-ai-title">
          <span className="customer-ai-icon">
            <Icon name="sparkles" />
          </span>
          <div>
            <strong>
              AI 고객정보 자동 추출 · 입력 (고객 DB 텍스트 붙여넣기 또는 이미지 첨부)
            </strong>
            <p>
              제공받은 고객 DB 텍스트를 붙여넣거나 DB·명함 캡처 이미지를 첨부·복사(Ctrl+V)하면 고객
              등록 입력칸을 자동으로 채워줍니다.
            </p>
          </div>
        </div>
        <div className="customer-ai-examples">
          <button
            type="button"
            aria-busy={Boolean(busy || disabled)} disabled={busy || disabled}
            onClick={() =>
              setText(
                "고객명: 홍길동 / 19850307-1 / 010-0000-0000 / 서울 강남구 / 직업: 사무직 / 고혈압약 복용중, 2024년 대장용종 제거 / 보험 리모델링 상담 희망",
              )
            }
          >
            📋 고객 DB 예시 넣기
          </button>
          <button
            type="button"
            aria-busy={Boolean(busy || disabled)} disabled={busy || disabled}
            onClick={() => input.current?.click()}
          >
            🖼️ 고객 DB 이미지 첨부
          </button>
        </div>
      </div>
      <div
        className="customer-ai-input"
        data-dragging={dragging || undefined}
        onDragOver={(event) => {
          if (busy || disabled) return;
          if (Array.from(event.dataTransfer?.types || []).includes("Files")) {
            event.preventDefault();
            setDragging(true);
          }
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
        }}
        onDrop={(event) => {
          setDragging(false);
          if (busy || disabled) return;
          const droppedImage = Array.from(event.dataTransfer?.files || []).find(
            (candidate) => candidate.type?.startsWith("image/"),
          );
          if (!droppedImage) return;
          event.preventDefault();
          void applyImageFile(droppedImage);
        }}
      >
        <textarea data-guide-field="text"
          id="aiCustomerPromptInput"
          rows={5}
          maxLength={10000}
          aria-label="AI 고객정보 입력"
          placeholder="제공받은 고객 DB 텍스트를 붙여넣거나, 캡처·명함 이미지를 Ctrl+V로 바로 붙여넣어 주세요."
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={busy || disabled}
        />
        {file && (
          <div className="customer-ai-attachment">
            {previewUrl ? (
              <img className="customer-ai-thumb" src={previewUrl} alt="첨부된 고객 DB 이미지 미리보기" />
            ) : (
              <Icon name="image" />
            )}
            <div>
              <strong>{file.name}</strong>
              <p>{formatSize(file.size) ? `${formatSize(file.size)} · ` : ""}OCR 비전 분석 준비 완료</p>
            </div>
            <button type="button" aria-busy={busy} disabled={busy} onClick={() => setFile(null)}>
              삭제 ✕
            </button>
          </div>
        )}
        <div className="customer-ai-actions">
          <div className="customer-ai-source-actions">
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={attach}
            />
            <button
              type="button"
              title="고객 DB 캡처·명함 이미지 첨부"
              aria-busy={Boolean(busy || disabled)} disabled={busy || disabled}
              onClick={() => input.current?.click()}
            >
              <Icon name="image_plus" />
              이미지 첨부
            </button>
            <button
              type="button"
              className="customer-ai-paste"
              aria-busy={Boolean(busy || disabled)} disabled={busy || disabled}
              onClick={pasteFromClipboard}
            >
              <Icon name="clipboard" />
              클립보드 붙여넣기
            </button>
            {spreadsheet && <>
              <input ref={spreadsheetInput} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(event) => {
                const files = Array.from(event.target.files);
                event.target.value = "";
                spreadsheet.onFiles(files);
              }} />
              <button type="button" aria-busy={Boolean(busy || disabled || spreadsheet.busy)} disabled={busy || disabled || spreadsheet.busy}
                onClick={() => spreadsheetInput.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  if (!busy && !disabled) spreadsheet.onFiles(Array.from(event.dataTransfer.files));
                }}>
                <Icon name="sheet" />
                {spreadsheet.busy ? <span className="crm-import-reading">엑셀 읽는 중<span aria-hidden="true">...</span></span> : "엑셀 · CSV"}
              </button>
            </>}
          </div>
          <button
            className="customer-ai-run"
            type="button"
            aria-busy={Boolean(busy)} data-disabled-reason={disabled ? '고객 정보 편집이 끝난 후 다시 시도해 주세요.' : "텍스트를 입력하거나 파일을 첨부해 주세요."} data-focus-field="text"
            disabled={busy || disabled || (!text.trim() && !file)}
            onClick={extract}
          >
            <Icon name="wand" />
            {busy ? "AI 분석 중…" : "AI 자동 채움 실행"}
          </button>
        </div>
        <p className="customer-ai-hint">
          JPG, PNG, WEBP (최대 20MB · 입력창 Ctrl+V 이미지 붙여넣기 및 드래그 첨부 지원)
        </p>
      </div>
      {hasFullResidentNumber(text) && (
        <Alert
          severity="warning"
          action={
            <button
              type="button"
              className="crm-quick-chip"
              onClick={() => setText((prev) => maskResidentNumbers(prev))}
            >
              뒤 7자리 마스킹
            </button>
          }
        >
          주민등록번호 13자리가 감지되었습니다. AI 전송 전 뒤 7자리는 자동 마스킹(*******)됩니다.
        </Alert>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {spreadsheet?.error && <Alert severity="error">{spreadsheet.error}</Alert>}
      {notice && <Alert severity="success">{notice}</Alert>}
      <p className="customer-ai-disclosure">
        텍스트·이미지는 AI 추출을 위해 OpenAI(국외 수탁사·학습 미사용)로 일시 전송되며, 주민등록번호 뒤 7자리는 자동 마스킹됩니다. 자동 채움에 실패하면 원인 확인을 위해 입력 자료가 7일간 보관됩니다.
      </p>
    </div>
  );
}
