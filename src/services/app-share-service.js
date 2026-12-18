const pending = new Map();

export const hasAppShare = () =>
  typeof window !== "undefined" && (
    typeof window.BojogaeShareStream?.postMessage === "function" ||
    typeof window.BojogaeShare?.postMessage === "function"
  );

export const isBojogaeApp = () => hasAppShare() || (
  typeof window !== "undefined" && (
    typeof window.BojogaeFiles?.postMessage === "function" ||
    typeof window.BojogaePush?.postMessage === "function"
  )
);

export class AppShareError extends Error {
  constructor(message, code = "share_failed") {
    super(message);
    this.code = code;
  }
}

let streaming = false;
async function streamFiles(bridge, files, target, text, packageName = "", title = "") {
  if (streaming) throw new AppShareError("다른 파일을 공유 중입니다. 잠시 후 다시 시도해 주세요.");
  const id = crypto.randomUUID();
  const app = target === "mobilefax" ? "모바일팩스" : target === "kakaotalk" ? "카카오톡" : "선택한 앱";
  const chunkSize = 262144;

  // Wait for each disk write before sending the next chunk, including across files.
  function send(data) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new AppShareError("파일 공유 시간이 초과되었습니다.")), 60000);
      bridge.onmessage = (event) => {
        let reply;
        try { reply = JSON.parse(event.data); } catch { return; }
        if (reply?.id !== id) return;
        clearTimeout(timer);
        if (reply.ok) resolve();
        else if (reply.error === "target_unavailable") {
          reject(new AppShareError(`${app}에서 공유할 수 없습니다. 앱 설치 여부와 지원 형식을 확인해 주세요.`, reply.error));
        } else if (target === "generic" && reply.error === "invalid_files") {
          reject(new AppShareError("보조개 앱 0.2.6 이상이 필요합니다. 앱 버전과 첨부파일을 확인해 주세요.", reply.error));
        } else reject(new AppShareError("파일을 공유하지 못했습니다. 잠시 후 다시 시도해 주세요."));
      };
      try { bridge.postMessage(data); } catch (error) {
        clearTimeout(timer);
        reject(error);
      }
    });
  }
  streaming = true;
  try {
    await send(JSON.stringify({
      id, target, text, packageName, title,
      files: files.map(({ name, type, size }) => ({ name, mimeType: type, size })),
    }));
    for (const file of files) {
      for (let offset = 0; offset < file.size; offset += chunkSize) {
        await send(await file.slice(offset, offset + chunkSize).arrayBuffer());
      }
    }
    return { status: "opened" };
  } finally {
    bridge.onmessage = null;
    streaming = false;
  }
}

/**
 * Android 0.2.6+. Omit packageName to let the user choose a recipient.
 * A successful return means the share UI opened, not that anything was sent.
 */
export async function share({
  packageName = "", files = [], text = "", url = "", title = "", fallback = "error",
} = {}) {
  const bridge = globalThis.window?.BojogaeShareStream;
  if (!bridge?.postMessage) throw new AppShareError("공유하려면 보조개 앱을 업데이트해 주세요.");
  if (typeof packageName !== "string" || (packageName && !/^[A-Za-z]\w*(?:\.[A-Za-z]\w*)+$/.test(packageName))) {
    throw new AppShareError("공유 대상 앱을 확인해 주세요.");
  }
  if (url && !/^https?:\/\//i.test(url)) throw new AppShareError("웹 주소를 확인해 주세요.");
  const message = [text, url].filter(Boolean).join("\n");
  if (!Array.isArray(files) || files.length > 100 || (!files.length && !message.trim()) ||
      files.some((file) => !(file instanceof Blob) || !file.size) ||
      files.reduce((total, file) => total + file.size, 0) > 250 * 1024 * 1024) {
    throw new AppShareError("공유할 내용과 파일을 확인해 주세요. 최대 100개, 총 250MB까지 가능합니다.");
  }
  const open = (destination) => streamFiles(bridge, files, "generic", message, destination, title);
  try {
    return await open(packageName);
  } catch (error) {
    if (error.code !== "target_unavailable" || !packageName || fallback !== "confirm") throw error;
    if (!window.confirm("지정한 앱으로 공유할 수 없습니다. 다른 앱을 직접 선택하시겠어요?")) {
      return { status: "cancelled" };
    }
    return open("");
  }
}

/**
 * Encode a Blob or File into a base64 string using chunked conversion
 * to avoid call-stack limits on large PDFs and images.
 */
export async function blobToBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunkSize = 0x8000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

/**
 * Keep named targets compatible with 0.2.5. New callers should use share().
 */
export async function shareFilesOnApp(options = {}) {
  const { files, text = "", title = "", target = "" } = options;
  if (!target) return share(options);
  if (options.packageName != null || !["kakaotalk", "mobilefax"].includes(target)) {
    throw new AppShareError("공유 대상 앱을 확인해 주세요.");
  }
  if (!hasAppShare()) {
    throw new AppShareError("파일을 공유하려면 보조개 앱을 최신 버전으로 업데이트해 주세요.");
  }
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error("app_share_empty_files");
  }

  if (window.BojogaeShareStream?.postMessage) {
    return streamFiles(window.BojogaeShareStream, files, target, text);
  }
  const encodedFiles = await Promise.all(
    files.map(async (file) => ({
      name: file.name || "file",
      mimeType: file.type || "application/octet-stream",
      base64: await blobToBase64(file),
    })),
  );

  return new Promise((resolve, reject) => {
    const bridge = window.BojogaeShare;
    const id = crypto.randomUUID();
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("app_share_timeout"));
    }, 60000);

    pending.set(id, (result) => {
      clearTimeout(timer);
      pending.delete(id);
      if (result?.status === "cancelled") {
        resolve({ status: "cancelled" });
        return;
      }
      if (result?.ok === false) {
        reject(new Error(result.error || "app_share_failed"));
        return;
      }
      resolve({ status: result?.status || "shared", ...result });
    });

    bridge.onmessage = (event) => {
      try {
        const result = JSON.parse(event.data);
        pending.get(result?.id)?.(result);
      } catch {
        // Ignore malformed bridge messages.
      }
    };

    try {
      bridge.postMessage(
        JSON.stringify({
          action: "shareFiles",
          id,
          title,
          text,
          target,
          files: encodedFiles,
        }),
      );
    } catch (error) {
      clearTimeout(timer);
      pending.delete(id);
      reject(error);
    }
  });
}
