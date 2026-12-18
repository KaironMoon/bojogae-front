# 보조개 프로젝트 인수인계 문서 (HANDOVER.md)

> **집·다른 PC에서 작업 이어가는 법**: `bojogae-front`를 `git pull` 한 뒤 새 대화에서 **`"HANDOVER.md 읽고 이어서 진행해줘"`**라고 요청하면, 에이전트가 아래 **1번 지침**에 따라 `bojogae-android-app` 폴더 생성 및 최신화까지 자동으로 수행한 뒤 작업을 이어갑니다.

---

## 1. 에이전트 자동 실행 지침 (`bojogae-android-app` 동기화)

에이전트가 이 문서를 읽으면 먼저 `bojogae-front` 루트에서 `pnpm sync:android` (또는 `powershell -NoProfile -ExecutionPolicy Bypass -File ./scripts/sync-android-app.ps1`)를 실행하거나, 아래 절차를 직접 수행해 `bojogae-android-app` 저장소를 준비·최신화합니다.

1. **폴더 없음 또는 빈 폴더**: `bojogae-front`의 형제 경로 `../bojogae-android-app`가 없거나 비어 있으면 폴더를 준비한 뒤 아래 명령으로 클론합니다.
   ```sh
   git clone https://github.com/KaironMoon/bojogae-android-app.git ../bojogae-android-app
   ```
2. **기존 Git 저장소 있음**: `../bojogae-android-app`에 `.git`이 이미 있으면 먼저 `git status --short`로 로컬 수정 사항을 확인합니다.
   - working tree가 clean 상태이고 현재 브랜치가 `main`일 때만 `git pull --ff-only origin main`으로 최신화합니다.
   - 로컬 변경 사항이 있거나 다른 브랜치에 있으면 **절대 덮어쓰지 않고** 사용자에게 상태를 보고합니다.
3. **인증 오류 발생 시**: 비공개 저장소 접근 오류(`Repository not found` 등)가 발생하면 우회하지 말고 사용자에게 GitHub 로그인 또는 저장소 접근 권한 확인을 요청한 뒤 중단합니다.

---

## 2. `bojogae-android-app` 프로젝트 개요 및 프런트엔드 연동 포인트

- **저장소**: `https://github.com/KaironMoon/bojogae-android-app.git` (`main` 브랜치)
- **기대 로컬 경로**: `bojogae-front`의 형제 폴더 (`../bojogae-android-app`)
- **앱 기본 정보**:
  - 애플리케이션 ID: `net.bojogae.android` (디버그 빌드 `net.bojogae.android.debug`)
  - 현재 소스 버전: `0.2.7` (`versionCode 9`)
  - 빌드 9부터 내 정보 하단에 `BojogaeAppInfo`로 받은 설치 버전과 빌드 번호를 표시합니다. 출시 노트 첫 줄도 같은 형식으로 표기합니다. 안드로이드 번들 빌드 시 생성되는 `app/build/outputs/release-notes/ko-KR.txt`를 사용합니다.
  - 개발 환경: JDK 17 / Android SDK 36 (`minSdk 26`, `targetSdk 36`)
  - 기본 접속 URL: `https://bojogae.net/`
- **주요 빌드 명령 (`../bojogae-android-app` 기준)**:
  - 디버그 빌드 및 린트: `./gradlew :app:assembleDebug :app:lintDebug`
  - 테스트 HTTPS 호스트 지정: `./gradlew :app:assembleDebug -PbojogaeDebugUrl=https://your-test-host.example/`
- **프런트엔드·백엔드 주요 연동 포인트**:
  - **안드로이드 공유**는 `src/services/app-share-service.js`에서 `share`를 가져와 사용합니다. 0.2.6 이상에서 `BojogaeShareStream`으로 파일을 분할 전송합니다. 0.2.5도 지원해야 하는 기존 청구·사은품톡·부재카톡은 `shareFilesOnApp`의 `mobilefax`, `kakaotalk` 대상을 유지합니다.
    - `await share({ packageName: "com.kakao.talk", files, text })`처럼 앱 패키지를 지정합니다. 패키지는 기능 담당자가 검증한 값으로 지정하며 URL 쿼리나 고객 입력에서 받지 않습니다.
    - `await share({ files })` 또는 `await share({ text, url })`처럼 패키지를 생략하면 사용자가 직접 앱을 선택합니다. URL은 HTTP 또는 HTTPS 주소를 사용합니다.
    - `files`는 파일명과 정확한 MIME 유형이 있는 File 배열을 권장합니다. 최대 100개, 합계 250 MiB입니다. 텍스트만 공유할 때는 생략합니다. 수신 앱에 따라 지원되는 파일 형식과 문구 동시 첨부 여부가 다릅니다.
    - 지정 앱에서 열 수 없으면 기본적으로 오류를 반환합니다. `fallback: "confirm"`을 추가하면 사용자가 동의한 경우에만 선택창을 엽니다. `opened`는 공유 화면 열림만 의미하며 발송 완료로 기록하지 않습니다. `cancelled`는 다른 앱 선택을 거절한 경우입니다.
  - **소셜 로그인 App Link 복귀**: 기본 브라우저에서 인증 후 `/android/login-return` App Link를 통해 일회용 코드를 WebView에서 교환해 세션을 복원합니다.
  - **보고서 전체화면 전용 WebView / PDF·JPG 내보내기**: 보고서 전체보기·관리자 ‘결과 열기’ 전용 WebView, 상단 ‘PDF 저장’(Android 인쇄 화면) 및 JPG 파일 저장 창을 연동합니다.
  - **Google Play 인앱 업데이트**: 백엔드 `GET /api/v1/auth/android/update-policy` 정책과 Play 업데이트 상태를 조회해 선택/필수 업데이트를 안내합니다.

---

## 3. 다중 PC(집 ↔ 회사) 작업 루틴 요약

- **형제 폴더 구조** (동일 상위 작업 폴더 아래 배치):
  - `bojogae-front` (React/Vite 프런트엔드, `:3301`)
  - `bojogae-backend` (FastAPI 백엔드, `:33801`)
  - `bojogae-android-app` (Android WebView 앱)
  - `bojogae-kakao-sender` (Windows 보조개톡)
  - `bojogae-local-dev` (로컬 실행/DB/인프라 스크립트)
- **자주 쓰는 명령 (`bojogae-front` 기준)**:
  - 의존성 설치: `pnpm install`
  - 안드로이드 앱 저장소 최초 클론/최신화: `pnpm sync:android`
  - 로컬 전체 스택 실행 (DB·Redis·S3·백엔드·워커·프런트): `pnpm dev:stack`
  - 검증: `pnpm lint`, `pnpm build`
