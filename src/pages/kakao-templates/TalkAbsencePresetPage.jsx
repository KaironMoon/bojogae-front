/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import PhotoLibraryOutlinedIcon from "@mui/icons-material/PhotoLibraryOutlined";
import SaveRoundedIcon from "@mui/icons-material/SaveRounded";
import { Alert, Button, CircularProgress } from "@mui/material";
import {
  deleteAbsenceAttachment,
  fetchAbsenceAttachmentBlobUrl,
  getAbsencePreset,
  renderAbsenceMessage,
  saveAbsencePreset,
  uploadAbsenceAttachment,
} from "@/services/talk-absence-preset-service";
import { isBojogaeApp } from "@/services/app-share-service";
import { isMobileShareEnvironment } from "@/services/talk-compose";
import "./talk-absence-preset.css";

const MAX_ATTACHMENTS = 5;

function AttachmentPreviewImage({ attachmentId, alt }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    fetchAbsenceAttachmentBlobUrl(attachmentId)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setSrc(url);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachmentId]);

  if (!src) {
    return <span>불러오는 중…</span>;
  }
  return <img src={src} alt={alt || "첨부 이미지"} />;
}

export default function TalkAbsencePresetPage() {
  const mobile = isBojogaeApp() || isMobileShareEnvironment();
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [title, setTitle] = useState("부재 안내");
  const [messageBody, setMessageBody] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [sampleName, setSampleName] = useState(location.state?.customerName || "홍길동");
  const [setupNotice, setSetupNotice] = useState(
    location.state?.setupRequired
      ? "부재카톡 안내 내용이 아직 설정되지 않아 설정 페이지로 이동했습니다. 아래 부재 안내 문구와 명함·프로필 이미지를 등록한 뒤 저장해 주세요."
      : "",
  );
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const textareaRef = useRef(null);
  const cardInputRef = useRef(null);
  const profileInputRef = useRef(null);
  const extraInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getAbsencePreset()
      .then((data) => {
        if (!active || !data) return;
        setTitle(data.title || "부재 안내");
        setMessageBody(data.message_body || "");
        setAttachments(Array.isArray(data.attachments) ? data.attachments : []);
      })
      .catch(() => {
        if (active) setError("부재 안내 설정을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const previewText = useMemo(
    () => renderAbsenceMessage(messageBody, sampleName),
    [messageBody, sampleName],
  );

  const handleInsertNameToken = () => {
    const token = "[[[이름]]]";
    const el = textareaRef.current;
    if (!el) {
      setMessageBody((prev) => `${prev}${token}`);
      return;
    }
    const start = el.selectionStart ?? messageBody.length;
    const end = el.selectionEnd ?? start;
    const next = `${messageBody.slice(0, start)}${token}${messageBody.slice(end)}`;
    setMessageBody(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleUploadFile = async (file, label, inputRef) => {
    if (!file || uploading) return;
    if (attachments.length >= MAX_ATTACHMENTS) {
      setError(`이미지는 최대 ${MAX_ATTACHMENTS}장까지 등록할 수 있습니다.`);
      return;
    }
    setUploading(true);
    setError("");
    setNotice("");
    try {
      const updated = await uploadAbsenceAttachment(file, label);
      setAttachments(Array.isArray(updated.attachments) ? updated.attachments : []);
      setNotice(`${label || "이미지"} 파일을 업로드했습니다.`);
    } catch (e) {
      const detail = e?.response?.data?.detail;
      if (detail === "invalid_absence_attachment_type") {
        setError("JPG, PNG, WEBP, BMP 이미지 파일만 업로드할 수 있습니다.");
      } else if (detail === "absence_attachment_too_large") {
        setError("이미지는 파일당 10MB 이하만 업로드할 수 있습니다.");
      } else if (detail === "too_many_absence_attachments") {
        setError(`이미지는 최대 ${MAX_ATTACHMENTS}장까지 등록할 수 있습니다.`);
      } else {
        setError("이미지를 업로드하지 못했습니다. 다시 시도해 주세요.");
      }
    } finally {
      setUploading(false);
      if (inputRef?.current) inputRef.current.value = "";
    }
  };

  const handleDeleteAttachment = async (attId) => {
    if (deletingId) return;
    setDeletingId(attId);
    setError("");
    setNotice("");
    try {
      const updated = await deleteAbsenceAttachment(attId);
      setAttachments(Array.isArray(updated.attachments) ? updated.attachments : []);
      setNotice("첨부 이미지를 삭제했습니다.");
    } catch {
      setError("첨부 이미지를 삭제하지 못했습니다.");
    } finally {
      setDeletingId("");
    }
  };

  const moveAttachment = (index, delta) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= attachments.length) return;
    setAttachments((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const handleLabelChange = (id, nextLabel) => {
    setAttachments((prev) =>
      prev.map((item) => (item.id === id ? { ...item, label: nextLabel } : item)),
    );
  };

  const handleSave = async () => {
    if (saving) return;
    if (!messageBody.trim()) {
      setError("부재 안내 문구를 입력해 주세요.");
      return;
    }
    if (messageBody.length > 5000) {
      setError("부재 안내 문구는 5,000자 이내로 입력해 주세요.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await saveAbsencePreset({
        title: title.trim() || "부재 안내",
        message_body: messageBody,
        attachments: attachments.map((att) => ({
          id: att.id,
          label: att.label || "",
        })),
      });
      setTitle(updated.title || "부재 안내");
      setMessageBody(updated.message_body || "");
      setAttachments(Array.isArray(updated.attachments) ? updated.attachments : []);
      setNotice("부재 안내 설정을 저장했습니다. 내고객 목록의 [부재카톡] 버튼에서 즉시 사용됩니다.");
      setSetupNotice("");
    } catch {
      setError("부재 안내 설정을 저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="absence-preset-page">
      <header className="absence-preset-header">
        <div>
          <div className="absence-preset-badges">
            <span className="absence-preset-badge">보조개톡 실시간 연동</span>
            <span className="absence-preset-badge absence-preset-badge--amber">내고객 [부재카톡] 전용</span>
          </div>
          <h1>부재 안내 설정</h1>
          <p>
            {mobile ? "내고객에서 부재카톡을 누르면 안내 문구와 등록한 사진을 한 장으로 공유합니다. 서명은 따로 붙이지 않습니다." : <>
            내고객 화면에서 <strong>[부재카톡]</strong>을 누르면, 해당 고객이 자동 선택되고 여기에 등록한{" "}
            <strong>명함·프로필 사진</strong>과 <strong>부재 안내 문구</strong>가 보조개톡에 바로 입력됩니다.</>}
          </p>
        </div>
        <Button component={Link} to="/crm/customers" variant="outlined" size="small">
          내고객으로 이동
        </Button>
      </header>

      {setupNotice && (
        <Alert severity="info" sx={{ mb: 2, borderRadius: "12px" }} onClose={() => setSetupNotice("")}>
          {setupNotice}
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: "12px" }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert severity="success" sx={{ mb: 2, borderRadius: "12px" }} onClose={() => setNotice("")}>
          {notice}
        </Alert>
      )}

      {loading ? (
        <div className="absence-preset-card" style={{ alignItems: "center", padding: "48px 20px" }}>
          <CircularProgress size={28} />
        </div>
      ) : (
        <div className="absence-preset-grid">
          <section className="absence-preset-card">
            <div className="absence-preset-card-head">
              <h2>문구 및 첨부 이미지 설정</h2>
              <Button
                variant="contained"
                size="small"
                startIcon={<SaveRoundedIcon />}
                data-disabled-reason="저장 중입니다. 저장이 끝난 후 다시 시도해 주세요." disabled={saving || uploading}
                onClick={handleSave}
                sx={{ bgcolor: "#03c75a", fontWeight: 800, "&:hover": { bgcolor: "#00a84b" } }}
              >
                {saving ? "저장 중…" : "설정 저장"}
              </Button>
            </div>

            <div className="absence-preset-field">
              <label htmlFor="absencePresetTitle">프리셋 제목</label>
              <input
                id="absencePresetTitle"
                type="text"
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 부재 안내"
              />
            </div>

            <div className="absence-preset-field">
              <div className="absence-preset-field-row">
                <label htmlFor="absencePresetBody">부재 안내 문구</label>
                <Button size="small" variant="outlined" onClick={handleInsertNameToken}>
                  + {"[[[이름]]]"} 삽입
                </Button>
              </div>
              <textarea
                id="absencePresetBody"
                ref={textareaRef}
                rows={10}
                maxLength={5000}
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                placeholder="[[[이름]]]님 안녕하세요~ ..."
              />
              <span className="absence-preset-counter">{messageBody.length} / 5,000자</span>
            </div>

            <div className="absence-preset-attachments-box">
              <div className="absence-preset-field-row">
                <div>
                  <strong style={{ fontSize: 13.5, color: "#0f172a" }}>명함 · 프로필 사진 첨부</strong>
                  <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}>
                    등록한 이미지({attachments.length}/{MAX_ATTACHMENTS}장)가 {mobile ? "안내 문구 아래에 순서대로 들어갑니다." : "보조개톡 전송 파일 목록에 자동으로 추가됩니다."}
                  </p>
                </div>
              </div>

              <div className="absence-preset-upload-actions">
                <input
                  ref={cardInputRef}
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp,image/bmp"
                  onChange={(e) => handleUploadFile(e.target.files?.[0], "명함", cardInputRef)}
                />
                <input
                  ref={profileInputRef}
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp,image/bmp"
                  onChange={(e) => handleUploadFile(e.target.files?.[0], "프로필 사진", profileInputRef)}
                />
                <input
                  ref={extraInputRef}
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp,image/bmp"
                  onChange={(e) => handleUploadFile(e.target.files?.[0], "안내 이미지", extraInputRef)}
                />
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<PhotoLibraryOutlinedIcon />}
                  aria-busy={Boolean(uploading)} data-disabled-reason={'파일은 최대 ' + MAX_ATTACHMENTS + '개까지 첨부할 수 있습니다.'}
                  disabled={uploading || attachments.length >= MAX_ATTACHMENTS}
                  onClick={() => cardInputRef.current?.click()}
                >
                  + 명함 이미지 추가
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<PhotoLibraryOutlinedIcon />}
                  aria-busy={Boolean(uploading)} data-disabled-reason={'파일은 최대 ' + MAX_ATTACHMENTS + '개까지 첨부할 수 있습니다.'}
                  disabled={uploading || attachments.length >= MAX_ATTACHMENTS}
                  onClick={() => profileInputRef.current?.click()}
                >
                  + 프로필 사진 추가
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<PhotoLibraryOutlinedIcon />}
                  aria-busy={Boolean(uploading)} data-disabled-reason={'파일은 최대 ' + MAX_ATTACHMENTS + '개까지 첨부할 수 있습니다.'}
                  disabled={uploading || attachments.length >= MAX_ATTACHMENTS}
                  onClick={() => extraInputRef.current?.click()}
                >
                  + 기타 이미지
                </Button>
              </div>

              {attachments.length > 0 && (
                <div className="absence-preset-attachments-grid">
                  {attachments.map((att, index) => (
                    <article key={att.id} className="absence-preset-att-card">
                      <div className="absence-preset-att-thumb">
                        <AttachmentPreviewImage attachmentId={att.id} alt={att.label || att.filename} />
                      </div>
                      <div className="absence-preset-att-meta">
                        <input
                          type="text"
                          maxLength={40}
                          value={att.label || ""}
                          onChange={(e) => handleLabelChange(att.id, e.target.value)}
                          placeholder="구분 (예: 명함, 프로필 사진)"
                          aria-label={`${att.filename} 라벨`}
                        />
                        <span className="absence-preset-att-filename" title={att.filename}>
                          {index + 1}. {att.filename}
                        </span>
                      </div>
                      <div className="absence-preset-att-controls">
                        <div className="absence-preset-order-btns">
                          <Button
                            size="small"
                            variant="text"
                            data-disabled-reason="첫 번째 항목입니다."
                            disabled={index === 0}
                            onClick={() => moveAttachment(index, -1)}
                            aria-label="앞으로 이동"
                            sx={{ minWidth: 28, p: 0.5 }}
                          >
                            <ArrowBackRoundedIcon fontSize="small" />
                          </Button>
                          <Button
                            size="small"
                            variant="text"
                            data-disabled-reason="마지막 항목입니다."
                            disabled={index === attachments.length - 1}
                            onClick={() => moveAttachment(index, 1)}
                            aria-label="뒤로 이동"
                            sx={{ minWidth: 28, p: 0.5 }}
                          >
                            <ArrowForwardRoundedIcon fontSize="small" />
                          </Button>
                        </div>
                        <Button
                          size="small"
                          color="error"
                          variant="text"
                          aria-busy={Boolean(deletingId === att.id)} disabled={deletingId === att.id}
                          onClick={() => handleDeleteAttachment(att.id)}
                          aria-label={`${att.filename} 삭제`}
                          sx={{ minWidth: 28, p: 0.5 }}
                        >
                          <DeleteOutlineRoundedIcon fontSize="small" />
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          <aside className="absence-preset-card">
            <div className="absence-preset-card-head">
              <h2>발송 미리보기</h2>
            </div>

            <div className="absence-preset-field">
              <label htmlFor="absenceSampleName">테스트 고객명</label>
              <input
                id="absenceSampleName"
                type="text"
                maxLength={40}
                value={sampleName}
                onChange={(e) => setSampleName(e.target.value)}
                placeholder="홍길동"
              />
            </div>

            <div className="absence-preset-preview-phone" aria-label="카카오톡 발송 미리보기">
              {attachments.length > 0 && (
                <div className="absence-preset-preview-images">
                  {attachments.map((att) => (
                    <div key={att.id} className="absence-preset-preview-img-item">
                      <AttachmentPreviewImage attachmentId={att.id} alt={att.label || att.filename} />
                      {att.label && <span className="absence-preset-preview-img-tag">{att.label}</span>}
                    </div>
                  ))}
                </div>
              )}
              <div className="absence-preset-bubble">{previewText || "부재 안내 문구를 입력해 주세요."}</div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
