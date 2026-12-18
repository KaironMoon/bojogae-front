import { useEffect, useRef, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import api from "@/services/api-caller";
import { AppShareError, isBojogaeApp, shareFilesOnApp } from "@/services/app-share-service";

export default function useMobileTalkImage() {
  const [preview, setPreview] = useState(null);
  const pending = useRef(null);
  const request = useRef(null);

  useEffect(() => () => {
    request.current?.abort();
    pending.current?.(false);
  }, []);

  async function shareImage({ text, assetIds, signature }) {
    if (request.current) throw new AppShareError("이미지를 준비하고 있습니다. 잠시 후 다시 시도해 주세요.");
    const controller = new AbortController();
    request.current = controller;
    const title = assetIds ? "사은품 안내" : "부재 안내";
    try {
      const { data } = await api.post(
        assetIds ? "/api/v1/crm/planhga/gifts/share-image" : "/api/v1/talk/absence-preset/share-image",
        assetIds ? { text, asset_ids: assetIds, signature } : { text },
        { responseType: "blob", signal: controller.signal, timeout: 60000 },
      );
      if (controller.signal.aborted) return false;
      if (!data?.size || data.type !== "image/jpeg") throw new Error("invalid_image");
      const file = new File([data], title + ".jpg", { type: "image/jpeg" });
      if (isBojogaeApp()) {
        const result = await shareFilesOnApp({ files: [file], title, target: "kakaotalk" });
        return result.status !== "cancelled";
      }
      // Browser sharing needs a fresh tap after the server finishes rendering.
      const url = URL.createObjectURL(file);
      try {
        return await new Promise((resolve) => {
          pending.current = resolve;
          setPreview({ file, title, url });
        });
      } finally {
        URL.revokeObjectURL(url);
        pending.current = null;
        if (!controller.signal.aborted) setPreview(null);
      }
    } catch (error) {
      if (controller.signal.aborted) return false;
      if (error instanceof AppShareError) throw error;
      throw new AppShareError("문구와 사진을 한 장으로 만들지 못했습니다. 첨부사진과 문구를 확인하고 다시 시도해 주세요.");
    } finally {
      request.current = null;
    }
  }

  async function openShareSheet() {
    try {
      await navigator.share({ files: [preview.file] });
      pending.current?.(true);
    } catch (error) {
      if (error.name === "AbortError") pending.current?.(false);
      else setPreview(current => current && { ...current, failed: true });
    }
  }

  const canShare = preview && !preview.failed && navigator.share &&
    (!navigator.canShare || navigator.canShare({ files: [preview.file] }));
  const cancel = () => pending.current?.(false);
  const previewDialog = preview && (
    <Dialog open onClose={cancel} fullWidth maxWidth="xs">
      <DialogTitle>{preview.title} 이미지</DialogTitle>
      <DialogContent>
        {!canShare && <p>이 브라우저에서는 파일 공유를 열 수 없습니다. 아래 이미지를 길게 눌러 공유하거나 보조개 앱을 이용해 주세요.</p>}
        <img src={preview.url} alt={preview.title + " 문구와 사진을 합친 이미지"} style={{ display: "block", width: "100%" }} />
      </DialogContent>
      <DialogActions>
        <Button onClick={cancel}>닫기</Button>
        {canShare && <Button variant="contained" onClick={openShareSheet}>이미지 한 장 공유</Button>}
      </DialogActions>
    </Dialog>
  );
  return { shareImage, previewDialog };
}
