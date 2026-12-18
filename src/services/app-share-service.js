const pending = new Map();

export const hasAppShare = () =>
  typeof window !== "undefined" && typeof window.BojogaeShare?.postMessage === "function";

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
 * Send files and optional text to the native Android WebView share bridge
 * (`window.BojogaeShare`) and await its JSON completion message.
 */
export async function shareFilesOnApp({ files, text = "", title = "", target = "" } = {}) {
  if (!hasAppShare()) {
    throw new Error("app_share_unavailable");
  }
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error("app_share_empty_files");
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
