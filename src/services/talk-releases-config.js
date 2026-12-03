export const talkReleaseFiles = [
  { kind: "installer", label: "설치형", extension: "EXE", description: "설치 마법사를 따라 보조개톡을 설치합니다." },
];

export function talkReleaseError(error) {
  const messages = {
    talk_release_schema_required: "보조개톡 배포 DB 설정이 필요합니다.",
    talk_version_exists: "이미 등록된 버전입니다. 다른 버전 번호를 입력해 주세요.",
    invalid_talk_file_type: "설치형 EXE 파일을 확인해 주세요.",
    invalid_talk_installer: "Windows 설치 실행 파일(EXE)을 선택해 주세요.",
    talk_file_too_large: "파일당 최대 50 MiB까지 등록할 수 있습니다.",
    talk_release_not_found: "등록된 버전을 찾을 수 없습니다.",
  };
  return messages[error?.response?.data?.detail] || "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";
}
