import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, Dialog, Drawer } from "@mui/material";
import { useAuth } from "@/auth/AuthContext";
import ErrorNoticeDialog from "@/components/ErrorNoticeDialog";
import { crmGet, crmPost, crmPut, crmError } from "@/services/crm-service";
import { buildKoneScheduleDraftFromTask } from "@/services/kone-service";
import { KoneScheduleRegisterDialog } from "./KoneDialogs";
import {
  formatAppointmentSyncMessage,
  getGoogleCalendarStatus,
  syncAppointmentTaskWithGoogle,
} from "@/services/google-calendar-service";
import { Directions, LocationFields, emptyLocation } from "./CrmShared";
import { localDateTime } from "./crm-utils";
import TaskReference from "./task-design/TaskReference";
import TaskEditorReference from "./task-design/TaskEditorReference";
import TaskDrawerReference from "./task-design/TaskDrawerReference";
import TaskRows from "./task-design/TaskRows";
import TaskEvents from "./task-design/TaskEvents";
import CrmTalkComposeDialog from "./CrmTalkComposeDialog";
import { buildTaskEventTalkDraft, buildTaskTalkDraft } from "./crm-talk-drafts";
import "./task-design/task-utilities.css";
import "./task-design/task-source.css";
import "./task-design/task-integration.css";
const labels = {
  CALL: "재통화",
  VISIT: "방문상담",
  DOCUMENT: "제안·리포트",
  REVIEW: "이벤트케어",
  OTHER: "기타 업무",
};
const payload = (form) => ({
  customer_id: form.customer_id ? Number(form.customer_id) : null,
  contract_id: form.customer_id && form.contract_id ? form.contract_id : null,
  kind: form.kind,
  title: form.title.trim(),
  note: form.note,
  due_date: form.due_date,
  due_at: form.time ? `${form.due_date}T${form.time}:00+09:00` : null,
  duration_minutes: form.time ? form.duration_minutes || null : null,
  status: form.status,
  location: form.location || emptyLocation(),
});
const errorMessage = (e) =>
  e.response?.data?.detail === "crm_event_expired"
    ? "고객·계약 정보가 변경되었습니다. 화면을 새로 불러와 주세요."
    : crmError(e);
export default function TaskStudio() {
  const { user } = useAuth();
  const canUseKone = Boolean(user?.can_use_kone);
  const [koneScheduleDraft, setKoneScheduleDraft] = useState(null);
  const [searchParams] = useSearchParams();
  const customerId = searchParams.get("customer_id");
  const requestedScope = searchParams.get("scope");
  const initialScope = ["ALL", "TODAY", "UPCOMING", "OVERDUE", "DONE"].includes(
    requestedScope,
  )
    ? requestedScope
    : customerId
      ? "ALL"
      : "TODAY";
  const [data, setData] = useState(null),
    [scope, setScope] = useState(initialScope),
    [kind, setKind] = useState("ALL"),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState(""),
    [eventFilter, setEventFilter] = useState("ALL"),
    [revision, setRevision] = useState(0);
  const [customers, setCustomers] = useState([]),
    [quick, setQuick] = useState({
      kind: "CALL",
      customer_id: customerId || "",
      title: "",
      time: "",
    }),
    [item, setItem] = useState(null),
    [form, setForm] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [removing, setRemoving] = useState(false),
    [talkDialog, setTalkDialog] = useState(null),
    [calendarStatus, setCalendarStatus] = useState(null);
  const [page, setPage] = useState(1);
  useEffect(() => {
    let active = true;
    getGoogleCalendarStatus()
      .then((res) => {
        if (active) setCalendarStatus(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => setPage(1), [scope, kind, search, customerId]);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    let active = true;
    setData(null);
    crmGet("/tasks/workspace", {
      scope,
      kind,
      page,
      q: search,
      customer_id: customerId || undefined,
    })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, [scope, kind, search, customerId, revision, page]);
  const customerQuery = form?.customerQuery || "";
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      crmGet("/customers", { q: customerQuery, page_size: 100 })
        .then((result) => {
          if (active) setCustomers(result.items);
        })
        .catch((e) => {
          if (active) setError(errorMessage(e));
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [customerQuery]);
  const run = async (action) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      setRevision((r) => r + 1);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const close = () => {
    if (!busy) {
      setForm(null);
      setItem(null);
      setRemoving(false);
      setError("");
    }
  };
  const openCreate = () => {
    setItem(null);
    setError("");
    setNotice("");
    setForm({
      customerQuery: "",
      customer_id: customerId || "",
      kind: "CALL",
      title: "",
      note: "",
      due_date: data?.today || localDateTime().slice(0, 10),
      time: "",
      status: "PENDING",
      location: emptyLocation(),
    });
  };
  const open = (item) => {
    setItem(item);
    setError("");
    setNotice("");
    setForm({
      ...item,
      customer_id: item.customer_id || "",
      customerQuery: "",
      time: item.due_at ? localDateTime(item.due_at).slice(11, 16) : "",
    });
  };
  const save = (event) => {
    event.preventDefault();
    run(async () => {
      const saved = item
        ? await crmPut(`/tasks/${item.id}`, {
            ...payload(form),
            version: item.version,
          })
        : await crmPost("/tasks", payload(form));
      const syncResult =
        calendarStatus?.connected && saved?.id
          ? await syncAppointmentTaskWithGoogle({
              taskId: saved.id,
              action: saved.status === "CANCELLED" ? "DELETE" : "UPSERT",
              status: calendarStatus,
            })
          : null;
      const isNew = !item;
      setForm(null);
      setItem(null);
      setNotice(
        syncResult
          ? formatAppointmentSyncMessage({
              customerName: saved.customer_name || "",
              kind: saved.kind,
              action: isNew ? "CREATE" : "UPDATE",
              syncResult,
            })
          : "일정을 저장했습니다.",
      );
      if (isNew && canUseKone && saved) {
        setKoneScheduleDraft(
          buildKoneScheduleDraftFromTask(saved, {
            customerName: saved.customer_name || "",
          }),
        );
      }
    });
  };
  const action = (target, command) =>
    run(async () => {
      const updated = await crmPost(`/tasks/${target.id}/action`, {
        version: target.version,
        command,
      });
      const syncResult = calendarStatus?.connected
        ? await syncAppointmentTaskWithGoogle({
            taskId: updated?.id || target.id,
            action:
              command === "ARCHIVE" || command === "CANCEL"
                ? "DELETE"
                : "UPSERT",
            status: calendarStatus,
          })
        : null;
      setForm(null);
      setItem(null);
      setRemoving(false);
      if (syncResult) {
        const actionKind =
          command === "ARCHIVE"
            ? "DELETE"
            : command === "CANCEL"
              ? "CANCEL"
              : command === "PENDING"
                ? "RESTORE"
                : "UPDATE";
        setNotice(
          formatAppointmentSyncMessage({
            customerName: target.customer_name || "",
            kind: target.kind,
            action: actionKind,
            syncResult,
          }),
        );
      } else {
        setNotice(
          command === "ARCHIVE"
            ? "일정을 삭제했습니다."
            : command === "CANCEL"
              ? "약속·일정을 취소했습니다."
              : "일정을 변경했습니다.",
        );
      }
    });
  const add = (keys) =>
    run(async () => {
      const result = await crmPost("/tasks/events", { keys });
      setNotice(`${result.created}건의 자동 이벤트를 할 일로 등록했습니다.`);
    });
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("연락처를 복사했습니다.");
    } catch {
      setError("클립보드 권한을 확인해 주세요.");
    }
  };
  const openEventTalk = (event) => {
    setTalkDialog({
      heading: `${event.customer_name || "고객"}님 카톡·문자 보내기`,
      recipients: [
        {
          customerId: event.customer_id || null,
          name: event.customer_name || "고객",
          phone: event.phone || "",
        },
      ],
      initialDraft: buildTaskEventTalkDraft(event),
      contractId: event.contract_id || null,
    });
  };
  const openTaskTalk = () => {
    if (!item || !item.customer_id) {
      setError("일반 일정에는 연결된 고객이 없어 보조개톡을 발송할 수 없습니다.");
      return;
    }
    setTalkDialog({
      heading: `${item.customer_name || "고객"}님 보조개톡·문자 보내기`,
      recipients: [
        {
          customerId: item.customer_id || null,
          name: item.customer_name || "고객",
          alias: item.customer_alias || "",
          phone: item.customer_phone || "",
        },
      ],
      initialDraft: buildTaskTalkDraft({ ...item, ...form }),
      contractId: item.contract_id || null,
    });
  };
  const feedback = (
    <>
      <ErrorNoticeDialog message={error} onClose={() => setError("")} />
      {notice && (
        <Alert
          severity={notice.includes("실패") ? "warning" : "success"}
          onClose={() => setNotice("")}
        >
          {notice}
        </Alert>
      )}
    </>
  );
  const vm = {
    busy,
    data,
    calendarStatus,
    scope,
    setScope,
    kind,
    setKind,
    query,
    setQuery,
    eventFilter,
    setEventFilter,
    quick,
    setQuick,
    customers,
    openCreate,
    addAll: () =>
      add(data.events.filter((e) => !e.registered).map((e) => e.key)),
    quickSave: (e) => {
      e.preventDefault();
      if (!data) return;
      run(async () => {
        const created = await crmPost(
          "/tasks",
          payload({
            ...quick,
            due_date: data?.today || localDateTime().slice(0, 10),
            note: "",
            status: "PENDING",
          }),
        );
        const syncResult =
          calendarStatus?.connected && created?.id
            ? await syncAppointmentTaskWithGoogle({
                taskId: created.id,
                action: "UPSERT",
                status: calendarStatus,
              })
            : null;
        setQuick({ ...quick, title: "" });
        setNotice(
          syncResult
            ? formatAppointmentSyncMessage({
                customerName: created.customer_name || "",
                kind: created.kind,
                action: "CREATE",
                syncResult,
              })
            : "오늘 할 일을 등록했습니다.",
        );
      });
    },
    feedback: !form && feedback,
    events: data ? (
      <TaskEvents
        items={data.events.filter(
          (e) => eventFilter === "ALL" || e.category === eventFilter,
        )}
        busy={busy}
        onAdd={add}
        onCopy={copy}
        onTalk={openEventTalk}
      />
    ) : (
      <p role="status">자동 이벤트를 불러오는 중…</p>
    ),
    rows: data ? (
      <>
        <TaskRows
          items={data.items}
          busy={busy}
          onOpen={open}
          onAction={action}
          onCopy={copy}
        />
        {(data.total > 50 || page > 1) && (
          <div className="task-pagination">
            <button
              aria-busy={Boolean(busy)} data-disabled-reason={busy ? '목록을 불러오고 있습니다.' : "첫 번째 항목입니다."}
              disabled={page <= 1 || busy}
              onClick={() => setPage((p) => p - 1)}
            >
              이전
            </button>
            <span>
              {page} / {Math.max(1, Math.ceil(data.total / 50))}
            </span>
            <button
              data-disabled-reason={busy ? '목록을 불러오고 있습니다.' : '마지막 페이지입니다.'} disabled={page * 50 >= data.total || busy}
              onClick={() => setPage((p) => p + 1)}
            >
              다음
            </button>
          </div>
        )}
      </>
    ) : (
      <p role="status" className="p-4">
        {error ? "목록을 불러오지 못했습니다." : "일정을 불러오는 중…"}
      </p>
    ),
  };
  const editorVm = form
    ? {
        busy,
        form,
        item,
        customers,
        close,
        submit: save,
        feedback,
        kindLabel: labels[form.kind],
        setField: (key, value) => setForm((f) => ({ ...f, [key]: value })),
        preset: (kind, title) => setForm((f) => ({ ...f, kind, title })),
        searchCustomers: () =>
          setForm((f) => ({ ...f, customerQuery: f.customerQuery.trim() })),
        action: (command) => action(item, command),
        remove: () => setRemoving(true),
        sendTalk: openTaskTalk,
        location:
          form.kind === "VISIT" ? (
            <div className="task-location">
              <div className="task-location-head">
                <strong>방문 주소 · 위치 좌표</strong>
                <Directions label="길찾기" location={form.location || emptyLocation()} />
              </div>
              <LocationFields
                customerDesign
                value={form.location || emptyLocation()}
                onChange={(location) => setForm((f) => ({ ...f, location }))}
              />
            </div>
          ) : null,
      }
    : null;
  return (
    <>
      <div className="task-design task-page">
        <TaskReference vm={vm} />
      </div>
      <Dialog
        open={Boolean(form && !item)}
        onClose={close}
        maxWidth={false}
        aria-labelledby="task-dialog-title"
        slotProps={{ paper: { className: "task-design task-modal" } }}
      >
        {form && !item && <TaskEditorReference vm={editorVm} />}
      </Dialog>
      <Drawer
        anchor="right"
        open={Boolean(form && item)}
        onClose={close}
        slotProps={{ paper: { className: "task-design task-drawer" } }}
      >
        {form && item && <TaskDrawerReference vm={editorVm} />}
      </Drawer>
      <Dialog
        open={removing}
        onClose={() => !busy && setRemoving(false)}
        slotProps={{ paper: { className: "task-design task-confirm" } }}
      >
        <h2>일정 삭제</h2>
        <div className="p-5 space-y-4">
          <p>‘{item?.title}’ 일정을 삭제할까요?</p>
          <div className="flex justify-end gap-2">
            <button
              className="px-4 py-2 border rounded-xl"
              aria-busy={busy} disabled={busy}
              onClick={() => setRemoving(false)}
            >
              취소
            </button>
            <button
              className="px-4 py-2 rounded-xl bg-[#f04452] text-white"
              aria-busy={busy} disabled={busy}
              onClick={() => action(item, "ARCHIVE")}
            >
              삭제
            </button>
          </div>
        </div>
      </Dialog>
      <CrmTalkComposeDialog
        open={Boolean(talkDialog)}
        onClose={() => setTalkDialog(null)}
        heading={talkDialog?.heading}
        recipients={talkDialog?.recipients || []}
        initialDraft={talkDialog?.initialDraft}
        contractId={talkDialog?.contractId || null}
        onSent={() => setNotice("보조개톡으로 문구를 전달했습니다.")}
      />
      {canUseKone && (
        <KoneScheduleRegisterDialog
          open={Boolean(koneScheduleDraft)}
          initialEvent={koneScheduleDraft}
          onClose={() => setKoneScheduleDraft(null)}
          onRegistered={(res) => {
            setNotice(
              res?.already_registered
                ? "이미 K-one 홈에 동일한 일정이 등록되어 있습니다."
                : "K-one 홈 캘린더에 새 일정을 등록했습니다.",
            );
          }}
        />
      )}
    </>
  );
}
