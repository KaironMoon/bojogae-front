/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import RotateRightIcon from '@mui/icons-material/RotateRight';
import DeleteSweepOutlinedIcon from '@mui/icons-material/DeleteSweepOutlined';
import ClaimPdfPreview from './ClaimPdfPreview';

function ImagePreview({ file, rotation }) {
  const [url, setUrl] = useState('');
  const [automatic, setAutomatic] = useState(0);
  useEffect(() => {
    const source = URL.createObjectURL(file);
    setUrl(source); setAutomatic(0);
    return () => URL.revokeObjectURL(source);
  }, [file]);
  return <Box sx={{ display: 'flex', justifyContent: 'center', bgcolor: '#f5f6f8', overflow: 'hidden' }}>
    <Box sx={{ position: 'relative', width: '100%', maxWidth: 540, aspectRatio: '1' }}>
    {url && <Box component="img" src={url} alt={`${file.name} 첨부 미리보기`}
      onLoad={event => setAutomatic(event.target.naturalWidth > event.target.naturalHeight ? 90 : 0)}
      sx={{ position: 'absolute', top: '50%', left: '50%', maxWidth: '100%', maxHeight: '100%',
        objectFit: 'contain', transform: `translate(-50%, -50%) rotate(${automatic + rotation}deg)` }} />}
    </Box>
  </Box>;
}

export default function ClaimAttachments({ files, rotations, disabled, onRotate, onDelete, onDeleteAll }) {
  const totalBytes = files.reduce((sum, file) => sum + (file.size || 0), 0);
  return <Stack spacing={2} sx={{ mt: 2 }}>
    {files.length > 0 && <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
      <Typography variant="body2">첨부서류 {files.length}개 · {(totalBytes / 1024 / 1024).toFixed(2)} MB / 200 MB</Typography>
      <Button type="button" color="error" variant="outlined" startIcon={<DeleteSweepOutlinedIcon />}
        aria-busy={Boolean(disabled)} disabled={disabled} onClick={onDeleteAll} aria-label="첨부서류 전체 삭제">전체 삭제</Button>
    </Stack>}
    {files.map((file, index) => <Paper key={`${file.name}-${file.size}-${file.lastModified ?? 0}-${index}`} variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mb: 1 }}>
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{file.name}</Typography>
        <Button color="error" aria-busy={Boolean(disabled)} disabled={disabled} onClick={() => onDelete(index)} aria-label={`${file.name} 삭제`}>삭제</Button>
      </Stack>
      {file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
        ? <ClaimPdfPreview blob={file} name={file.name} />
        : <>
          <ImagePreview file={file} rotation={rotations[index]?.[0] || 0} />
          <Button size="small" variant="outlined" startIcon={<RotateRightIcon />} aria-busy={Boolean(disabled)} disabled={disabled}
            onClick={() => onRotate(index, 0)} sx={{ mt: 1 }} aria-label={`${file.name} 90도 회전`}>90° 회전</Button>
        </>}
    </Paper>)}
  </Stack>;
}
