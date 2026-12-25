/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from "react";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import EventAvailableRoundedIcon from "@mui/icons-material/EventAvailableRounded";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  portalError,
  publicPortalAgentSlots,
} from "@/services/customer-portal-service";

const CONCERN_CHIPS = [
  "실손·입원비 점검",
  "암·뇌·심장 보장",
  "수술비 보강",
  "보험료 리모델링",
  "운전자·화재보험",
  "치아·간병보험",
  "가족·자녀 보험",
];

const KO_WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function getKstDateString(offsetDays = 0) {
  const now = new Date();
  const kstMs = now.getTime() + 9 * 60 * 60 * 1000 + offsetDays * 86400000;
  return new Date(kstMs).toISOString().slice(0, 10);
}

function parseDateMeta(dateStr, todayStr, tomorrowStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dowIndex = dt.getUTCDay();
  const dow = KO_WEEKDAYS[dowIndex];
  const subLabel = dateStr === todayStr ? "오늘" : dateStr === tomorrowStr ? "내일" : `${m}월`;
  return {
    dateStr,
    month: m,
    day: d,
    dow,
    dowIndex,
    subLabel,
  };
}

function formatKoreanTime(timeStr) {
  const [hourRaw, minuteRaw] = String(timeStr || "00:00").split(":");
  const hour = Number(hourRaw);
  const minute = minuteRaw || "00";
  const period = hour < 12 ? "오전" : "오후";
  const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${period} ${displayHour}:${minute}`;
}

export default function PortalBookingPanel({
  slug,
  themeColor = "#1565c0",
  defaultName = "",
  defaultPhone = "",
  referralCode = "",
  onSubmitBooking,
  onSuccess,
}) {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedStart, setSelectedStart] = useState("");
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState(defaultPhone);
  const [bookingType, setBookingType] = useState("PHONE");
  const [concerns, setConcerns] = useState([]);
  const [monthlyBudget, setMonthlyBudget] = useState("");
  const [medical5y, setMedical5y] = useState("");
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);

  useEffect(() => {
    setName((prev) => prev || defaultName);
    setPhone((prev) => prev || defaultPhone);
  }, [defaultName, defaultPhone]);

  useEffect(() => {
    if (!slug) return undefined;
    let active = true;
    setLoading(true);
    publicPortalAgentSlots(slug, 14)
      .then((res) => {
        if (!active) return;
        const list = res?.slots || [];
        setSlots(list);
        if (list.length > 0) {
          setSelectedDate(list[0].date);
          setSelectedStart(list[0].start);
        }
      })
      .catch(() => {
        if (active) setSlots([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const groupedByDate = useMemo(() => {
    const map = new Map();
    for (const slot of slots) {
      if (!map.has(slot.date)) map.set(slot.date, []);
      map.get(slot.date).push(slot);
    }
    return map;
  }, [slots]);

  const dateList = useMemo(() => {
    const todayStr = getKstDateString(0);
    const tomorrowStr = getKstDateString(1);
    return Array.from(groupedByDate.keys()).map((d) => parseDateMeta(d, todayStr, tomorrowStr));
  }, [groupedByDate]);

  const activeDate = selectedDate && groupedByDate.has(selectedDate)
    ? selectedDate
    : (dateList[0]?.dateStr || "");

  const daySlots = useMemo(() => groupedByDate.get(activeDate) || [], [groupedByDate, activeDate]);

  const morningSlots = useMemo(
    () => daySlots.filter((slot) => Number(String(slot.time || "0").split(":")[0]) < 12),
    [daySlots],
  );
  const afternoonSlots = useMemo(
    () => daySlots.filter((slot) => Number(String(slot.time || "0").split(":")[0]) >= 12),
    [daySlots],
  );

  const selectedSlotObj = useMemo(
    () => slots.find((slot) => slot.start === selectedStart) || null,
    [slots, selectedStart],
  );

  const selectedDateMeta = useMemo(
    () => dateList.find((item) => item.dateStr === selectedSlotObj?.date) || null,
    [dateList, selectedSlotObj],
  );

  const handleSelectDate = (dateStr) => {
    setSelectedDate(dateStr);
    const list = groupedByDate.get(dateStr) || [];
    if (list.length > 0) {
      setSelectedStart(list[0].start);
    }
  };

  const toggleConcern = (label) => {
    setConcerns((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label],
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedStart) {
      setError("원하시는 상담 시간을 선택해 주세요.");
      return;
    }
    if (!name.trim()) {
      setError("성함을 입력해 주세요.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await onSubmitBooking({
        applicant_name: name.trim(),
        applicant_phone: phone.trim(),
        booking_type: bookingType,
        scheduled_start: selectedStart,
        referral_code: referralCode || undefined,
        consent_agreed: true,
        survey: {
          concerns,
          monthly_budget: monthlyBudget.trim(),
          medical_5y: medical5y.trim(),
          memo: memo.trim(),
        },
      });
      setDone(result);
      onSuccess?.(result);
    } catch (err) {
      setError(portalError(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Box className="bj-portal-card" sx={{ textAlign: "center", py: 3 }}>
        <EventAvailableRoundedIcon sx={{ fontSize: 44, color: "#059669", mb: 1 }} />
        <Typography variant="subtitle1" fontWeight={800}>
          상담 예약이 완료되었습니다!
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
          {new Date(done.scheduled_start).toLocaleString("ko-KR", {
            month: "long",
            day: "numeric",
            weekday: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}{" "}
          · {done.booking_type_label}
        </Typography>
        <Button size="small" sx={{ mt: 2 }} onClick={() => setDone(null)}>
          다른 일정 추가 예약하기
        </Button>
      </Box>
    );
  }

  return (
    <Box component="form" onSubmit={handleSubmit} className="bj-portal-card">
      <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 0.5 }}>
        간편 상담 예약 &amp; 1분 사전 준비
      </Typography>
      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
        빈 시간을 선택해 주시면 설계사 캘린더에 바로 등록됩니다.
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}

      {loading ? (
        <Box sx={{ py: 3, textAlign: "center" }}><CircularProgress size={22} /></Box>
      ) : slots.length === 0 ? (
        <Alert severity="info" sx={{ mb: 1.5 }}>현재 선택 가능한 온라인 슬롯이 없습니다. 전화나 카톡으로 편하게 연락해 주세요.</Alert>
      ) : (
        <Box sx={{ mb: 2 }} style={{ "--portal-theme": themeColor }}>
          <Typography variant="caption" fontWeight={800} color="text.secondary" display="block" sx={{ mb: 0.75 }}>
            1. 날짜 선택
          </Typography>
          <div className="bj-booking-date-strip" role="tablist" aria-label="상담 가능 날짜">
            {dateList.map((d) => {
              const isSelected = d.dateStr === activeDate;
              const dowClass = d.dowIndex === 6 ? "sat" : d.dowIndex === 0 ? "sun" : "";
              return (
                <button
                  key={d.dateStr}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`bj-booking-date-card ${isSelected ? "active" : ""}`}
                  onClick={() => handleSelectDate(d.dateStr)}
                >
                  <span className={`dow ${dowClass}`}>{d.dow}</span>
                  <span className="day-num">{d.day}</span>
                  <span className="sub-label">{d.subLabel}</span>
                </button>
              );
            })}
          </div>

          <Typography variant="caption" fontWeight={800} color="text.secondary" display="block" sx={{ mt: 1.5, mb: 0.75 }}>
            2. 시간 선택
          </Typography>

          {morningSlots.length > 0 && (
            <Box sx={{ mb: afternoonSlots.length > 0 ? 1.25 : 0 }}>
              <Typography variant="caption" fontWeight={700} color="text.secondary" display="block" sx={{ mb: 0.5, fontSize: 11 }}>
                오전
              </Typography>
              <div className="bj-booking-time-grid">
                {morningSlots.map((slot) => (
                  <button
                    key={slot.start}
                    type="button"
                    className={`bj-booking-time-btn ${selectedStart === slot.start ? "active" : ""}`}
                    onClick={() => setSelectedStart(slot.start)}
                  >
                    {slot.time}
                  </button>
                ))}
              </div>
            </Box>
          )}

          {afternoonSlots.length > 0 && (
            <Box>
              <Typography variant="caption" fontWeight={700} color="text.secondary" display="block" sx={{ mb: 0.5, fontSize: 11 }}>
                오후
              </Typography>
              <div className="bj-booking-time-grid">
                {afternoonSlots.map((slot) => (
                  <button
                    key={slot.start}
                    type="button"
                    className={`bj-booking-time-btn ${selectedStart === slot.start ? "active" : ""}`}
                    onClick={() => setSelectedStart(slot.start)}
                  >
                    {slot.time}
                  </button>
                ))}
              </div>
            </Box>
          )}

          {selectedSlotObj && selectedDateMeta && (
            <div className="bj-booking-summary">
              <CalendarMonthRoundedIcon sx={{ fontSize: 18, flexShrink: 0 }} />
              <span>
                선택한 일정: {selectedDateMeta.month}월 {selectedDateMeta.day}일 ({selectedDateMeta.dow}) {formatKoreanTime(selectedSlotObj.time)}
              </span>
            </div>
          )}
        </Box>
      )}

      <Stack spacing={1.25}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <TextField label="성함" size="small" fullWidth required value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label="연락처" size="small" fullWidth value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010-0000-0000" />
        </Stack>
        <TextField select label="상담 방식" size="small" fullWidth value={bookingType} onChange={(e) => setBookingType(e.target.value)}>
          <MenuItem value="PHONE">전화 상담 (15~30분)</MenuItem>
          <MenuItem value="VISIT">방문 상담</MenuItem>
          <MenuItem value="VIDEO">화상 상담</MenuItem>
        </TextField>

        <Box>
          <Typography variant="caption" fontWeight={700} color="text.secondary" display="block" sx={{ mb: 0.75 }}>
            3. 궁금한 분야 (복수 선택 가능)
          </Typography>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {CONCERN_CHIPS.map((label) => {
              const selected = concerns.includes(label);
              return (
                <Chip
                  key={label}
                  label={label}
                  size="small"
                  clickable
                  onClick={() => toggleConcern(label)}
                  color={selected ? "primary" : "default"}
                  variant={selected ? "filled" : "outlined"}
                />
              );
            })}
          </Stack>
        </Box>

        <TextField
          label="월 희망 보험료 예산 (선택)"
          size="small"
          fullWidth
          value={monthlyBudget}
          onChange={(e) => setMonthlyBudget(e.target.value)}
          placeholder="예: 10~15만원 수준"
        />
        <TextField
          label="최근 5년 내 병원/수술 이력 (선택)"
          size="small"
          fullWidth
          value={medical5y}
          onChange={(e) => setMedical5y(e.target.value)}
          placeholder="예: 없음 / 2024년 용종 제거"
        />
        <TextField
          label="미리 전달할 메모 (선택)"
          size="small"
          fullWidth
          multiline
          minRows={2}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
        />
        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={busy || slots.length === 0}
          sx={{ bgcolor: themeColor, borderRadius: 2.5, fontWeight: 800, mt: 0.5 }}
        >
          {busy ? "예약 등록 중..." : "상담 예약 확정하기"}
        </Button>
      </Stack>
    </Box>
  );
}
