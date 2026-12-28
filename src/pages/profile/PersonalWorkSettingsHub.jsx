import { Link } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { canUseInsurerRegistration } from "@/services/user-menu-config";
import ProfileIcon from "./design/ProfileIcon";

const BASE_SHORTCUTS = [
  {
    key: "google_calendar",
    title: "구글 캘린더 연동",
    description: "Google 캘린더 계정 연결 및 일정 동기화",
    to: "/crm/calendar-sync",
    icon: "map-pin",
    pointsGated: true,
  },
  {
    key: "kakao_signatures",
    title: "카톡 서명 관리",
    description: "메시지 하단 설계사 서명·연락처 관리",
    to: "/kakao-message-templates/signatures",
    icon: "id-card",
    pointsGated: true,
  },
  {
    key: "kakao_absence_preset",
    title: "부재 안내 설정",
    description: "부재 중 자동 안내 메시지 프리셋 관리",
    to: "/kakao-message-templates/absence-preset",
    icon: "bell-ring",
    pointsGated: true,
  },
  {
    key: "kakao_design_managers",
    title: "설계 매니저 설정",
    description: "협업 설계 매니저 연락처·담당자 관리",
    to: "/kakao-message-templates/design-managers",
    icon: "user-check",
    pointsGated: true,
  },
  {
    key: "insurer_accounts",
    title: "보험사 계정 등록",
    description: "보험사 자동 고객등록용 개인 계정 관리",
    to: "/insurer-registration/accounts",
    icon: "building-2",
    pointsGated: true,
  },
];

export default function PersonalWorkSettingsHub() {
  const { user } = useAuth();
  const hasPointsAccess = canUseInsurerRegistration(user);
  const items = user?.group_id
    ? [
        ...BASE_SHORTCUTS,
        {
          key: "group_password",
          title: "그룹 비밀번호 변경",
          description: "그룹 계정 로그인 비밀번호 변경",
          to: "/group/change-password",
          icon: "shield-alert",
          pointsGated: false,
        },
      ]
    : BASE_SHORTCUTS;

  return (
    <section id="work-settings" className="ns-card profile-account-section" aria-labelledby="work-settings-title">
      <header className="profile-account-heading">
        <span className="profile-account-icon"><ProfileIcon name="sparkles" /></span>
        <div>
          <h2 id="work-settings-title">개인 업무 설정 모아보기</h2>
          <p>메뉴마다 흩어져 있던 개인 설정 화면으로 바로 이동할 수 있습니다.</p>
        </div>
      </header>
      <div className="profile-work-hub-grid">
        {items.map((item) => {
          const locked = item.pointsGated && !hasPointsAccess;
          return (
            <Link key={item.key} to={item.to} className="profile-work-hub-card">
              <span className="profile-work-hub-icon">
                <ProfileIcon name={item.icon} />
              </span>
              <div className="profile-work-hub-body">
                <div className="profile-work-hub-title-row">
                  <strong>{item.title}</strong>
                  {locked && <span className="profile-work-hub-badge">이용권 필요</span>}
                </div>
                <span>{item.description}</span>
              </div>
              <span className="profile-work-hub-arrow" aria-hidden="true">↗</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
