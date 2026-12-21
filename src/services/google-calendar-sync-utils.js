export function buildDefaultCustomerLocation(customer) {
  const base = customer?.location || {};
  const baseAddr = String(base.address || "").trim();
  const detail = String(customer?.address_detail || "").trim();
  const address =
    baseAddr && detail
      ? baseAddr.includes(detail)
        ? baseAddr
        : `${baseAddr} ${detail}`
      : baseAddr || detail;
  return {
    address,
    lat: base.lat ?? null,
    lng: base.lng ?? null,
    accuracy: base.accuracy || "NONE",
  };
}

export async function syncTaskWithGoogleCalendar({
  taskId,
  action = "UPSERT",
  status = null,
  previousSyncedAt = null,
  getStatus,
  getLinks,
  executeSync,
  errorFormatter,
  sleep,
  pollDelaysMs = [250, 450, 700, 1000, 1200],
}) {
  let calStatus = status;
  if (!calStatus) {
    try {
      calStatus = await getStatus();
    } catch {
      return { state: "unavailable" };
    }
  }

  if (!calStatus?.configured) {
    return { state: "not_configured" };
  }
  if (!calStatus?.connected) {
    return { state: "not_connected" };
  }

  const numericTaskId = Number(taskId);
  const autoPushActive =
    Boolean(calStatus.auto_sync_enabled) && calStatus.sync_direction !== "PULL_ONLY";

  if (autoPushActive && Number.isFinite(numericTaskId) && numericTaskId > 0) {
    for (const delay of pollDelaysMs) {
      await sleep(delay);
      const linksRes = await getLinks().catch(() => null);
      if (Array.isArray(linksRes?.items)) {
        const matchedLink = linksRes.items.find(
          (item) => Number(item.task_id) === numericTaskId,
        );
        const isLinked = Boolean(matchedLink);
        const isFreshUpsert =
          action === "UPSERT" &&
          isLinked &&
          (!previousSyncedAt || matchedLink.last_synced_at !== previousSyncedAt);
        if (isFreshUpsert || (action === "DELETE" && !isLinked)) {
          return {
            state: "synced",
            mode: "auto",
            googleEmail: calStatus.google_email || "",
          };
        }
      }
    }

    const latest = await getStatus().catch(() => null);
    if (latest?.last_error) {
      return {
        state: "failed",
        errorCode: latest.last_error,
        message: errorFormatter(null, latest.last_error),
      };
    }
  }

  let res;
  try {
    res = await executeSync({ direction: "PUSH_ONLY" });
  } catch (err) {
    return {
      state: "failed",
      message: errorFormatter(err),
    };
  }

  if ((res?.summary?.failed_count || 0) > 0) {
    const failedItem = res?.results?.find((r) => r.status === "FAILED");
    const errorCode = failedItem?.error;
    return {
      state: "failed",
      errorCode,
      message: errorFormatter(null, errorCode),
    };
  }

  return {
    state: "synced",
    mode: "manual_push",
    googleEmail: calStatus.google_email || "",
  };
}

export function formatAppointmentSyncMessage({
  customerName = "",
  kind = "VISIT",
  action = "CREATE",
  syncResult = null,
}) {
  const subject = customerName ? `${customerName}님 ` : "";
  const itemLabel = kind === "VISIT" ? "약속" : "일정";
  const state = syncResult?.state;

  if (action === "CREATE") {
    if (state === "synced") {
      return `${subject}${itemLabel}(일정·장소)을 캘린더에 등록하고 구글 캘린더 동기화까지 완료했습니다.`;
    }
    if (state === "not_connected") {
      return `${subject}${itemLabel}(일정·장소)을 캘린더에 등록했습니다. (구글 캘린더 미연결)`;
    }
    if (state === "failed") {
      return `${subject}${itemLabel}(일정·장소)은 캘린더에 등록했지만 구글 캘린더 동기화에 실패했습니다: ${syncResult.message}`;
    }
    return `${subject}${itemLabel}(일정·장소)을 캘린더에 등록했습니다.`;
  }

  if (action === "UPDATE") {
    if (state === "synced") {
      return `${subject}${itemLabel}을 수정하고 구글 캘린더 동기화까지 완료했습니다.`;
    }
    if (state === "failed") {
      return `${subject}${itemLabel}은 수정했지만 구글 캘린더 동기화에 실패했습니다: ${syncResult.message}`;
    }
    return `${subject}${itemLabel}을 수정했습니다.`;
  }

  if (action === "DELETE") {
    if (state === "synced") {
      return `${subject}${itemLabel}과 캘린더 일정을 삭제하고 구글 캘린더 동기화까지 완료했습니다.`;
    }
    if (state === "failed") {
      return `${subject}${itemLabel}과 캘린더 일정은 삭제했지만 구글 캘린더 동기화에 실패했습니다: ${syncResult.message}`;
    }
    return `${subject}${itemLabel}과 캘린더 일정을 삭제했습니다.`;
  }

  if (action === "CANCEL") {
    if (state === "synced") {
      return kind === "VISIT"
        ? `${subject}방문 약속을 취소하고 캘린더·구글 캘린더 일정을 삭제했습니다.`
        : `${subject}일정을 취소하고 캘린더·구글 캘린더 일정을 삭제했습니다.`;
    }
    if (state === "failed") {
      return `${subject}${itemLabel}은 취소했지만 구글 캘린더 반영에 실패했습니다: ${syncResult.message}`;
    }
    return `${subject}${itemLabel}을 취소하고 캘린더 일정에서 제외했습니다.`;
  }

  if (action === "RESTORE") {
    if (state === "synced") {
      return `${subject}${itemLabel}을 다시 예정으로 복구하고 구글 캘린더에 동기화했습니다.`;
    }
    if (state === "failed") {
      return `${subject}${itemLabel}은 예정으로 복구했지만 구글 캘린더 동기화에 실패했습니다: ${syncResult.message}`;
    }
    return `${subject}${itemLabel}을 다시 예정으로 변경했습니다.`;
  }

  return `${subject}${itemLabel}을 처리했습니다.`;
}
