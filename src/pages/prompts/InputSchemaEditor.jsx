/* eslint-disable react/prop-types */
import { useState } from "react";
import { Alert, Box, Button, Checkbox, Divider, FormControlLabel, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import PromptInputForm from "@/pages/components/PromptInputForm";
import { fileTypeLabel } from "@/services/prompt-input-utils";

const TYPES = {
  file: "파일 (PDF / 이미지 / HTML / 엑셀)",
  generated_document: "기존 생성 문서",
  text: "텍스트",
  number: "숫자",
  select: "선택 목록",
};

export default function InputSchemaEditor({ value = [], onChange, disabled, maxInputFiles = 10, onMaxInputFilesChange }) {
  const [preview, setPreview] = useState(false);
  const [previewValues, setPreviewValues] = useState({});
  const [previewUploads, setPreviewUploads] = useState({});
  const update = (index, patch) => onChange(value.map((field, i) => i === index ? { ...field, ...patch } : field));
  const move = (index, offset) => {
    const next = [...value];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  };
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography fontWeight={750}>입력 UI 설정</Typography>
          <Button size="small" onClick={() => setPreview(!preview)}>{preview ? "설정 편집" : "화면 미리보기"}</Button>
        </Stack>
        <Alert severity="info">
          보고서 만들기에서 받을 자료를 순서대로 추가하세요. 설정이 없으면 기본 PDF·이미지·HTML·엑셀 업로드를 사용합니다.
          항목 키와 이름은 입력값·PDF 구분과 함께 LLM에 전달됩니다. 본문에서 해당 키를 언급해 활용 방법을 지시할 수 있습니다.
        </Alert>
        <TextField size="small" type="number" label="전체 입력 자료 최대 개수" value={maxInputFiles}
          disabled={disabled} inputProps={{ min: 1, max: 100, step: 1 }}
          helperText="첨부파일과 기존 생성 문서를 합산합니다. 기본 10개, 1~100개 설정 가능"
          onChange={(event) => onMaxInputFilesChange?.(Number(event.target.value))} />
        {preview ? <PromptInputForm maxInputFiles={maxInputFiles} fields={value} values={previewValues} uploads={previewUploads}
          onValue={(key, next) => setPreviewValues({ ...previewValues, [key]: next })}
          onFiles={(key, next) => setPreviewUploads({ ...previewUploads, [key]: next })} /> : <>
          {value.map((field, index) => (
            <Box key={index} sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: 1.5 }}>
              <Stack spacing={1.5}>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Typography variant="body2" sx={{ flex: 1 }}>항목 {index + 1}</Typography>
                  <Button size="small" data-disabled-reason={disabled ? '편집 작업이 끝난 후 다시 시도해 주세요.' : "첫 번째 항목입니다."} disabled={disabled || index === 0} onClick={() => move(index, -1)}>위로</Button>
                  <Button size="small" data-disabled-reason={disabled ? '편집 작업이 끝난 후 다시 시도해 주세요.' : "마지막 항목입니다."} disabled={disabled || index === value.length - 1} onClick={() => move(index, 1)}>아래로</Button>
                  <Button size="small" color="error" aria-busy={Boolean(disabled)} disabled={disabled} onClick={() => onChange(value.filter((_, i) => i !== index))}>삭제</Button>
                </Stack>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                  <TextField size="small" fullWidth label="항목 이름" value={field.label} disabled={disabled} onChange={(e) => update(index, { label: e.target.value })} inputProps={{ maxLength: 100 }} />
                  <TextField size="small" fullWidth label="항목 키" helperText="영문 소문자로 시작, 숫자·밑줄 허용" value={field.key} disabled={disabled} onChange={(e) => update(index, { key: e.target.value })} inputProps={{ maxLength: 50 }} />
                  <TextField select size="small" fullWidth label="입력 방식" value={field.type} disabled={disabled} onChange={(e) => update(index, { type: e.target.value, required_group: ["file", "text"].includes(e.target.value) ? field.required_group || "" : "" })}>
                    {Object.entries(TYPES).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
                  </TextField>
                </Stack>
                <TextField size="small" label="도움말" value={field.help} disabled={disabled} onChange={(e) => update(index, { help: e.target.value })} inputProps={{ maxLength: 500 }} />
                {field.type === "select" && <TextField size="small" multiline minRows={2} label="선택지 (한 줄에 하나)" value={(field.options || []).join("\n")} disabled={disabled} onChange={(e) => update(index, { options: e.target.value.split("\n") })} />}
                {field.type === "file" && <TextField select size="small" label="허용 파일 형식" value={field.file_types || ["pdf", "image", "html", "excel"]} disabled={disabled}
                  SelectProps={{ multiple: true, renderValue: (types) => fileTypeLabel({ file_types: types }) }}
                  helperText="여러 형식을 선택할 수 있습니다. 이미지: JPG/JPEG, PNG, WEBP"
                  onChange={(e) => update(index, { file_types: typeof e.target.value === "string" ? e.target.value.split(",") : e.target.value })}>
                  <MenuItem value="pdf">PDF</MenuItem><MenuItem value="image">이미지</MenuItem><MenuItem value="html">HTML</MenuItem><MenuItem value="excel">엑셀 (.xlsx / .xls)</MenuItem>
                </TextField>}
                {["file", "generated_document"].includes(field.type) && <TextField type="number" inputProps={{ min: 1, max: 100, step: 1 }} size="small" label={field.type === "file" ? "최대 파일 개수" : "최대 선택 개수"} value={field.max_files} disabled={disabled} onChange={(e) => update(index, { max_files: Number(e.target.value) })} />}
                <FormControlLabel control={<Checkbox checked={field.required} disabled={disabled} onChange={(e) => update(index, { required: e.target.checked, required_group: e.target.checked ? "" : field.required_group || "" })} />} label="필수 입력" />
                {["file", "text"].includes(field.type) && <TextField size="small" label="하나 이상 필수 그룹" value={field.required_group || ""} disabled={disabled || field.required}
                  helperText="대체 가능한 항목 두 개 이상에 같은 영문 키를 입력하세요. 예: proposal_source. 개별 필수는 해제하세요."
                  onChange={(e) => update(index, { required_group: e.target.value })} />}
              </Stack>
            </Box>
          ))}
          <Button variant="outlined" data-disabled-reason={disabled ? '편집 작업이 끝난 후 다시 시도해 주세요.' : "입력 항목은 최대 20개까지 등록할 수 있습니다."} disabled={disabled || value.length >= 20} onClick={() => {
            let number = value.length + 1;
            while (value.some((field) => field.key === `field_${number}`)) number += 1;
            onChange([...value, { key: `field_${number}`, label: "", type: "text", required: false, help: "", options: [], max_files: 10, file_types: ["pdf", "image", "html", "excel"] }]);
          }}>입력 항목 추가 ({value.length}/20)</Button>
        </>}
        <Divider />
        <Typography variant="caption" color="text.secondary">입력 UI를 변경하고 저장하면 새 프롬프트 버전이 생성됩니다. 버전 복원 시 입력 UI도 함께 복원됩니다.</Typography>
      </Stack>
    </Paper>
  );
}
