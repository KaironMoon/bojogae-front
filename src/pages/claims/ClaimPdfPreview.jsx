import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';

let library;
function loadLibrary() {
  library ||= Promise.all([
    import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]).then(([pdf, worker]) => {
    pdf.GlobalWorkerOptions.workerSrc = worker.default;
    return pdf;
  });
  return library;
}

function pdfAssetUrl(folder) {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return new URL(`${normalizedBase}assets/pdfjs/${folder}/`, window.location.href).href;
}

// eslint-disable-next-line react/prop-types
export default function ClaimPdfPreview({ blob, name }) {
  const container = useRef(null);
  const canvas = useRef(null);
  const activeRenderRef = useRef(null);
  const [width, setWidth] = useState(600);
  const [document, setDocument] = useState(null);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const element = container.current;
    if (!element) return undefined;
    const measure = nextRaw => {
      const next = Math.round(Math.max(100, nextRaw));
      setWidth(prev => (Math.abs(next - prev) >= 1 ? next : prev));
    };
    if (element.clientWidth > 0) measure(element.clientWidth);
    const observer = new ResizeObserver(([entry]) => measure(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let task;
    setDocument(null); setPage(1); setBusy(true); setError('');
    (async () => {
      try {
        // eslint-disable-next-line react/prop-types
        const [pdf, data] = await Promise.all([loadLibrary(), blob.arrayBuffer()]);
        if (cancelled) return;
        task = pdf.getDocument({
          data: new Uint8Array(data),
          isEvalSupported: false,
          cMapUrl: pdfAssetUrl('cmaps'),
          cMapPacked: true,
          standardFontDataUrl: pdfAssetUrl('standard_fonts'),
          wasmUrl: pdfAssetUrl('wasm'),
          iccUrl: pdfAssetUrl('iccs'),
        });
        const result = await task.promise;
        if (!cancelled) setDocument(result);
      } catch {
        if (!cancelled) { setError('미리보기를 열 수 없습니다. PDF를 다운로드해 확인해 주세요.'); setBusy(false); }
      }
    })();
    return () => {
      cancelled = true;
      activeRenderRef.current?.task.cancel();
      task?.destroy();
    };
  }, [blob]);

  useEffect(() => {
    if (!document) return undefined;
    let cancelled = false;
    setError('');
    setBusy(true);
    (async () => {
      let renderEntry = null;
      try {
        if (activeRenderRef.current) {
          activeRenderRef.current.task.cancel();
          await activeRenderRef.current.done;
          if (cancelled) return;
        }
        const pdfPage = await document.getPage(page);
        const target = canvas.current;
        if (cancelled || !target) return;
        const rotation = ((pdfPage.rotate || 0) % 360 + 360) % 360;
        const base = pdfPage.getViewport({ scale: 1, rotation });
        const cssScale = width / Math.max(1, base.width);
        const cssPixelArea = Math.max(1, width * base.height * cssScale);
        const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4000000 / cssPixelArea));
        const viewport = pdfPage.getViewport({ scale: cssScale * ratio, rotation });
        target.width = Math.max(1, Math.floor(viewport.width));
        target.height = Math.max(1, Math.floor(viewport.height));
        target.style.width = `${width}px`;
        target.style.height = `${base.height * cssScale}px`;
        const task = pdfPage.render({ canvasContext: target.getContext('2d'), viewport });
        renderEntry = { task, done: task.promise.catch(() => {}) };
        activeRenderRef.current = renderEntry;
        await task.promise;
        if (activeRenderRef.current === renderEntry) activeRenderRef.current = null;
        if (!cancelled) setBusy(false);
      } catch (err) {
        if (activeRenderRef.current === renderEntry) activeRenderRef.current = null;
        if (cancelled || err?.name === 'RenderingCancelledException') return;
        setError('이 페이지를 표시할 수 없습니다. PDF를 다운로드해 확인해 주세요.');
        setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
      activeRenderRef.current?.task.cancel();
    };
  }, [document, page, width]);

  return <Stack spacing={1}>
    <Stack direction="row" spacing={2} alignItems="center" justifyContent="center">
      <Button data-disabled-reason={!document ? 'PDF를 불러온 뒤 페이지를 이동할 수 있습니다.' : "첫 번째 항목입니다."} disabled={!document || page <= 1} onClick={() => setPage(p => p - 1)}>이전 쪽</Button>
      <Typography aria-live="polite">{page} / {document?.numPages || '…'}쪽</Typography>
      <Button data-disabled-reason={!document ? 'PDF를 불러온 뒤 페이지를 이동할 수 있습니다.' : "마지막 항목입니다."} disabled={!document || page >= document.numPages} onClick={() => setPage(p => p + 1)}>다음 쪽</Button>
    </Stack>
    {error && <Alert severity="warning">{error}</Alert>}
    <Box ref={container} sx={{ position: 'relative', width: '100%', minHeight: 160, border: '1px solid #dce2ea', bgcolor: 'white', overflow: 'hidden' }}>
      {busy && <CircularProgress size={28} sx={{ position: 'absolute', top: 24, left: 'calc(50% - 14px)' }} />}
      <canvas ref={canvas} role="img" aria-label={`${name} 청구서 ${page}쪽 미리보기`} style={{ display: 'block', visibility: busy || error ? 'hidden' : 'visible' }} />
    </Box>
  </Stack>;
}
