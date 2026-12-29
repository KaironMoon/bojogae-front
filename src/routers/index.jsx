import { isAndroidWebView } from "@/utils/android-webview";
import { Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { RootTelemetryLayout } from "../components/AnalyticsTracker";
import Home from "../pages/home";
import NotFound from "../pages/error/NotFound";
import RouteErrorPage from "../pages/error/RouteErrorPage";
import PageLayout from "../pages/PageLayout";
import LoginPage from "../pages/auth/LoginPage";
import ProposalsPage from "../pages/proposals/ProposalsPage";
import {
  ActiveUserRoute,
  AdminPermissionRoute,
  AdminRoute,
  PointsRequiredRoute,
  PublicOnlyRoute,
  RestrictedUserRoute,
} from "../auth/RouteGuards";
import { ADMIN_PERMISSIONS } from "../auth/admin-permissions";
import LandingPage from "../pages/landing/LandingPage";
import lazyWithRetry from "../utils/lazy-with-retry";

const SnippetStudio = lazyWithRetry(() => import("../pages/kakao-templates/SnippetStudio"));
const TalkAbsencePresetPage = lazyWithRetry(() => import("../pages/kakao-templates/TalkAbsencePresetPage"));
const TalkDesignManagersPage = lazyWithRetry(() => import("../pages/kakao-templates/TalkDesignManagersPage"));
const RefundCreatePage = lazyWithRetry(() => import("../pages/document-requests/RefundCreatePage"));
const SuggestionCreatePage = lazyWithRetry(() => import("../pages/document-requests/SuggestionCreatePage"));
const RequestHistoryPage = lazyWithRetry(() => import("../pages/document-requests/RequestHistoryPage"));
const GroupSignupPage = lazyWithRetry(() => import("../pages/auth/GroupSignupPage"));
const GroupsPage = lazyWithRetry(() => import("../pages/groups/GroupsPage"));
const MyCoinsPage = lazyWithRetry(() => import("../pages/groups/MyCoinsPage"));
const GroupPasswordPage = lazyWithRetry(() => import("../pages/auth/GroupPasswordPage"));
const Info = lazyWithRetry(() => import("../pages/info"));
const TalkLoginPage = lazyWithRetry(() => import("../pages/auth/TalkLoginPage"));
const TalkDownloadPage = lazyWithRetry(() => import("../pages/talk/TalkDownloadPage"));
const AccessRestrictedPage = lazyWithRetry(() => import("../pages/auth/AccessRestrictedPage"));
const UsersPage = lazyWithRetry(() => import("../pages/admin/UsersPage"));
const SignupCompletePage = lazyWithRetry(() => import("../pages/auth/SignupCompletePage"));
const EmailVerificationPage = lazyWithRetry(() => import("../pages/auth/EmailVerificationPage"));
const ProfilePage = lazyWithRetry(() => import("../pages/profile/ProfilePage"));
const PlanGuidePage = lazyWithRetry(() => import("../pages/profile/PlanGuidePage"));
const NotificationTargetPage = lazyWithRetry(() => import("../pages/profile/NotificationTargetPage"));
const PaymentMethodsPage = lazyWithRetry(() => import("../pages/profile/PaymentMethodsPage"));
const PaymentHistoryPage = lazyWithRetry(() => import("../pages/profile/PaymentHistoryPage"));
const EmailChangeVerificationPage = lazyWithRetry(() => import("../pages/profile/EmailChangeVerificationPage"));
const PromptsPage = lazyWithRetry(() => import("../pages/prompts/PromptsPage"));
const AdminDashboardPage = lazyWithRetry(() => import("../pages/admin/AdminDashboardPage"));
const AdminProposalsPage = lazyWithRetry(() => import("../pages/admin/ProposalsPage"));
const AdminClaimsPage = lazyWithRetry(() => import("../pages/admin/AdminClaimsPage"));
const AdminFaxHistoryPage = lazyWithRetry(() => import("../pages/admin/AdminFaxHistoryPage"));
const AdminPortalMonitoringPage = lazyWithRetry(() => import("../pages/admin/AdminPortalMonitoringPage"));
const AdminInsurerRegistrationsPage = lazyWithRetry(() => import("../pages/admin/AdminInsurerRegistrationsPage"));
const AdminPopupNoticesPage = lazyWithRetry(() => import("../pages/admin/AdminPopupNoticesPage"));
const UsagePage = lazyWithRetry(() => import("../pages/admin/UsagePage"));
const ProposalSettingsPage = lazyWithRetry(() => import("../pages/admin/ProposalSettingsPage"));
const ManualSubscriptionsPage = lazyWithRetry(() => import("../pages/admin/ManualSubscriptionsPage"));
const AdminSubscriptionsBillingPage = lazyWithRetry(() => import("../pages/admin/AdminSubscriptionsBillingPage"));
const PointsPage = lazyWithRetry(() => import("../pages/admin/PointsPage"));
const PaymentSupportPage = lazyWithRetry(() => import("../pages/admin/PaymentSupportPage"));
const DashboardBannersPage = lazyWithRetry(() => import("../pages/admin/DashboardBannersPage"));
const TalkReleasesPage = lazyWithRetry(() => import("../pages/admin/TalkReleasesPage"));
const TalkErrorReportsPage = lazyWithRetry(() => import("../pages/admin/TalkErrorReportsPage"));
const GroupInquiriesPage = lazyWithRetry(() => import("../pages/admin/GroupInquiriesPage"));
const BoardListPage = lazyWithRetry(() => import("../pages/boards/BoardListPage"));
const BoardPostPage = lazyWithRetry(() => import("../pages/boards/BoardPostPage"));
const BoardEditorPage = lazyWithRetry(() => import("../pages/boards/BoardEditorPage"));
const AccountDeletePage = lazyWithRetry(() => import("../pages/policy/AccountDeletePage"));
const PolicyPage = lazyWithRetry(() => import("../pages/policy/PolicyPage"));
const InsurersPage = lazyWithRetry(() => import("../pages/insurers/InsurersPage"));
const InsurersAdminPage = lazyWithRetry(() => import("../pages/admin/InsurersAdminPage"));
const ClaimsPage = lazyWithRetry(() => import("../pages/claims/ClaimsPage"));
const QnaPage = lazyWithRetry(() => import("../pages/help/QnaPage"));
const HelpContactPage = lazyWithRetry(() => import("../pages/help/HelpContactPage"));
const FaqPage = lazyWithRetry(() => import("../pages/help/FaqPage"));
const FaqsPage = lazyWithRetry(() => import("../pages/admin/FaqsPage"));
const AdminPoliciesPage = lazyWithRetry(() => import("../pages/admin/AdminPoliciesPage"));

const CustomersPage = lazyWithRetry(() => import('../pages/crm/CrmPages').then((m) => ({ default: m.CustomersPage })));
const CustomerDetailPage = lazyWithRetry(() => import('../pages/crm/CrmPages').then((m) => ({ default: m.CustomerDetailPage })));
const CustomerDocumentVaultPage = lazyWithRetry(() => import('../pages/crm/CustomerDocumentVaultPage'));
const CrmCustomerPortalPage = lazyWithRetry(() => import('../pages/crm/CrmCustomerPortalPage'));
const PublicAgentCardPage = lazyWithRetry(() => import('../pages/portal/PublicAgentCardPage'));
const CustomerPortalPage = lazyWithRetry(() => import('../pages/portal/CustomerPortalPage'));
const ContractsPage = lazyWithRetry(() => import('../pages/crm/CrmPages').then((m) => ({ default: m.ContractsPage })));
const ContractDetailPage = lazyWithRetry(() => import('../pages/crm/CrmPages').then((m) => ({ default: m.ContractDetailPage })));
const TasksPage = lazyWithRetry(() => import('../pages/crm/TaskStudio'));
const GoogleCalendarSyncPage = lazyWithRetry(() => import('../pages/crm/CrmGoogleCalendarPage'));
const TaxAutomationPage = lazyWithRetry(() => import('../pages/tax/TaxAutomationPage'));
const AdminTaxAutomationPage = lazyWithRetry(() => import('../pages/admin/AdminTaxAutomationPage'));
const AssistantPage = lazyWithRetry(() => import('../pages/assistant/AssistantPage'));
const InsurerRegistrationPage = lazyWithRetry(() => import('../pages/insurer-automation/InsurerRegistrationPage'));
const ProposalMarketPage = lazyWithRetry(() => import('../pages/proposal-market/ProposalMarketPage'));

function LazyPage({ children }) { // eslint-disable-line react/prop-types
  return (
    <Suspense fallback={<div role="status" style={{ padding: 24, textAlign: "center" }}>불러오는 중…</div>}>
      {children}
    </Suspense>
  );
}

const ProductLayout = lazyWithRetry(() => import("../pages/product/ProductLayout"));
const ProductList = lazyWithRetry(() => import("../pages/product"));
const ProductDetail = lazyWithRetry(() => import("../pages/product/ProductDetail"));

const ProductRouter = [
  {
    path: "/product",
    element: <LazyPage><ProductLayout /></LazyPage>,
    children: [
      {
        path: "/product",
        element: <LazyPage><ProductList /></LazyPage>,
      },
      {
        path: "/product/:id",
        element: <LazyPage><ProductDetail /></LazyPage>,
      },
    ],
  },
];

const router = createBrowserRouter([
  {
    element: <RootTelemetryLayout />,
    errorElement: <RouteErrorPage />,
    children: [
  { path: "/talk/login", element: <LazyPage><TalkLoginPage /></LazyPage> },
  { path: "/m/:slug", element: <LazyPage><PublicAgentCardPage /></LazyPage> },
  { path: "/c/:token", element: <LazyPage><CustomerPortalPage /></LazyPage> },
  {
    element: <PageLayout publicAccess />,
    children: [{ path: "/talk/download", element: <LazyPage><TalkDownloadPage /></LazyPage> }],
  },
  { path: "/board/posts/:postId", element: <LazyPage><BoardPostPage /></LazyPage> },
  { path: "/terms", element: <LazyPage><PolicyPage key="terms" kind="terms" /></LazyPage> },
  { path: "/account-delete", element: <LazyPage><AccountDeletePage /></LazyPage> },
  { path: "/privacy", element: <LazyPage><PolicyPage key="privacy" kind="privacy" /></LazyPage> },
  { path: "/signup/group", element: isAndroidWebView ? <Navigate to="/login?method=group" replace /> : <LazyPage><GroupSignupPage /></LazyPage> },
  { path: "/group/change-password", element: <LazyPage><GroupPasswordPage /></LazyPage> },
  { path: "/group/password-reset", element: <LazyPage><GroupPasswordPage /></LazyPage> },
  {
    path: "/signup/complete",
    element: <LazyPage><SignupCompletePage /></LazyPage>,
  },
  {
    path: "/signup/verify",
    element: <LazyPage><EmailVerificationPage /></LazyPage>,
  },
  {
    path: "/profile/email/verify",
    element: <LazyPage><EmailChangeVerificationPage /></LazyPage>,
  },
  {
    element: <PublicOnlyRoute />,
    children: [
      {
        path: "/",
        element: <LandingPage />,
      },
      {
        path: "/login",
        element: <LoginPage />,
      },
    ],
  },
  {
    path: "/approval-pending",
    element: <Navigate to="/access-restricted" replace />,
  },
  {
    element: <RestrictedUserRoute />,
    children: [{ path: "/access-restricted", element: <LazyPage><AccessRestrictedPage /></LazyPage> }],
  },
  {
    element: <ActiveUserRoute />,
    children: [
      { path: '/notifications/:notificationId', element: <LazyPage><NotificationTargetPage /></LazyPage> },
      { path: '/crm/portal/preview', element: <LazyPage><CustomerPortalPage previewMode /></LazyPage> },
      {
        element: <PageLayout />,
        children: [
          {
            path: "/home",
            element: <Home />,
          },
          {
            path: "/profile",
            element: <LazyPage><ProfilePage /></LazyPage>,
          },
          { path: "/plans", element: isAndroidWebView ? <Navigate to="/my-coins" replace /> : <LazyPage><PlanGuidePage /></LazyPage> },
          { path: "/payment-methods", element: isAndroidWebView ? <Navigate to="/my-coins" replace /> : <LazyPage><PaymentMethodsPage /></LazyPage> },
          { path: "/payment-history", element: <LazyPage><PaymentHistoryPage /></LazyPage> },
          {
            path: "/proposals",
            element: <ProposalsPage />,
          },
          { path: "/proposals/:generationId/refund", element: <LazyPage><RefundCreatePage /></LazyPage> },
          { path: "/refund-requests", element: <LazyPage><RequestHistoryPage key="refund-user" kind="refund" /></LazyPage> },
          { path: "/document-suggestions", element: <LazyPage><RequestHistoryPage key="suggestion-user" kind="suggestion" /></LazyPage> },
          { path: "/document-suggestions/new", element: <LazyPage><SuggestionCreatePage key="new-suggestion" /></LazyPage> },
          { path: "/document-suggestions/:requestId/edit", element: <LazyPage><SuggestionCreatePage key="edit-suggestion" /></LazyPage> },
          { path: "/group", element: <LazyPage><GroupsPage /></LazyPage> },
          { path: "/group/:groupId", element: <LazyPage><GroupsPage /></LazyPage> },
          { path: "/my-coins", element: <LazyPage><MyCoinsPage /></LazyPage> },
          {
            element: <PointsRequiredRoute />,
            children: [
              { path: '/crm/customers', element: <LazyPage><CustomersPage /></LazyPage> },
              { path: '/crm/customers/:customerId', element: <LazyPage><CustomerDetailPage /></LazyPage> },
              { path: '/crm/documents', element: <LazyPage><CustomerDocumentVaultPage /></LazyPage> },
              { path: '/crm/portal', element: <LazyPage><CrmCustomerPortalPage /></LazyPage> },
              { path: '/crm/contracts', element: <LazyPage><ContractsPage /></LazyPage> },
              { path: '/crm/contracts/:contractId', element: <LazyPage><ContractDetailPage /></LazyPage> },
              { path: '/crm/tasks', element: <LazyPage><TasksPage /></LazyPage> },
              { path: '/crm/calendar-sync', element: <LazyPage><GoogleCalendarSyncPage /></LazyPage> },
              { path: "/tax", element: <LazyPage><TaxAutomationPage /></LazyPage> },
              { path: "/assistant", element: <LazyPage><AssistantPage /></LazyPage> },
              { path: "/kakao-message-templates/snippets", element: <LazyPage><SnippetStudio key="snippets" /></LazyPage> },
              { path: "/kakao-message-templates/signatures", element: <LazyPage><SnippetStudio key="signatures" collection="signatures" /></LazyPage> },
              { path: "/kakao-message-templates/absence-preset", element: <LazyPage><TalkAbsencePresetPage /></LazyPage> },
              { path: "/kakao-message-templates/design-managers", element: <LazyPage><TalkDesignManagersPage /></LazyPage> },
              { path: "/proposal-trends", element: <LazyPage><ProposalMarketPage /></LazyPage> },
              { path: "/claims", element: <Navigate to="/claims/new" replace /> },
              { path: "/claims/new", element: <LazyPage><ClaimsPage /></LazyPage> },
              { path: "/claims/history", element: <LazyPage><ClaimsPage /></LazyPage> },
              { path: "/insurer-registration", element: <Navigate to="/insurer-registration/apply" replace /> },
              { path: "/insurer-registration/:section", element: <LazyPage><InsurerRegistrationPage /></LazyPage> },
            ],
          },
          { path: "/insurers", element: <LazyPage><InsurersPage /></LazyPage> },
          { path: "/help", element: <Navigate to="/help/contact" replace /> },
          { path: "/help/faq", element: <LazyPage><FaqPage /></LazyPage> },
          { path: "/help/qna", element: <LazyPage><QnaPage key="user-qna" /></LazyPage> },
          { path: "/help/contact", element: <LazyPage><HelpContactPage /></LazyPage> },
          { path: "/boards/:boardType", element: <LazyPage><BoardListPage /></LazyPage> },
          { path: "/boards/:boardType/:postId", element: <LazyPage><BoardPostPage embedded /></LazyPage> },
          ...ProductRouter,
        ],
      },
    ],
  },
  {
    element: <AdminRoute />,
    children: [
      {
        element: <PageLayout />,
        children: [
          { path: "/admin", element: <Navigate to="/admin/dashboard" replace /> },
          { path: "/admin/dashboard", element: <LazyPage><AdminDashboardPage /></LazyPage> },
          { path: "/admin/info", element: <LazyPage><Info /></LazyPage> },
          { path: "/admin/groups", element: <LazyPage><GroupsPage /></LazyPage> },
          { path: "/admin/groups/:groupId", element: <LazyPage><GroupsPage /></LazyPage> },
          { path: "/admin/refund-requests", element: <LazyPage><RequestHistoryPage key="refund-admin" kind="refund" admin /></LazyPage> },
          { path: "/admin/document-suggestions", element: <LazyPage><RequestHistoryPage key="suggestion-admin" kind="suggestion" admin /></LazyPage> },
          { path: "/admin/users", element: <LazyPage><UsersPage /></LazyPage> },
          { path: "/admin/points", element: <LazyPage><PointsPage /></LazyPage> },
          {
            element: <AdminPermissionRoute permission={ADMIN_PERMISSIONS.BILLING} />,
            children: [
              { path: "/admin/billing", element: <LazyPage><AdminSubscriptionsBillingPage /></LazyPage> },
              { path: "/admin/points/manual-subscriptions", element: <LazyPage><ManualSubscriptionsPage /></LazyPage> },
              { path: "/admin/payment-support", element: <LazyPage><PaymentSupportPage /></LazyPage> },
              { path: "/admin/payment-reservations", element: <LazyPage><PaymentHistoryPage key="admin-reservations" admin /></LazyPage> },
            ],
          },
          {
            element: <AdminPermissionRoute permission={ADMIN_PERMISSIONS.TAX} />,
            children: [
              { path: "/admin/tax", element: <LazyPage><AdminTaxAutomationPage /></LazyPage> },
            ],
          },
          { path: "/admin/prompts", element: <LazyPage><PromptsPage /></LazyPage> },
          { path: "/admin/proposals", element: <LazyPage><AdminProposalsPage /></LazyPage> },
          { path: "/admin/claims", element: <LazyPage><AdminClaimsPage /></LazyPage> },
          { path: "/admin/insurer-registrations", element: <LazyPage><AdminInsurerRegistrationsPage /></LazyPage> },
          { path: "/admin/fax-history", element: <LazyPage><AdminFaxHistoryPage /></LazyPage> },
          { path: "/admin/portal", element: <LazyPage><AdminPortalMonitoringPage /></LazyPage> },
          { path: "/admin/usage", element: <LazyPage><UsagePage /></LazyPage> },
          { path: "/admin/proposal-settings", element: <LazyPage><ProposalSettingsPage /></LazyPage> },
          { path: "/admin/popup-notices", element: <LazyPage><AdminPopupNoticesPage /></LazyPage> },
          { path: "/admin/dashboard-banners", element: <LazyPage><DashboardBannersPage /></LazyPage> },
          { path: "/admin/talk-releases", element: <LazyPage><TalkReleasesPage /></LazyPage> },
          { path: "/admin/talk-error-reports", element: <LazyPage><TalkErrorReportsPage /></LazyPage> },
          { path: "/admin/insurers", element: <LazyPage><InsurersAdminPage /></LazyPage> },
          { path: "/admin/group-inquiries", element: <LazyPage><GroupInquiriesPage /></LazyPage> },
          { path: "/admin/help-inquiries", element: <LazyPage><QnaPage key="admin-qna" admin /></LazyPage> },
          { path: "/admin/faqs", element: <LazyPage><FaqsPage /></LazyPage> },
          { path: "/admin/policies", element: <LazyPage><AdminPoliciesPage /></LazyPage> },
          { path: "/admin/boards/:boardType", element: <LazyPage><BoardListPage admin /></LazyPage> },
          { path: "/admin/boards/:boardType/new", element: <LazyPage><BoardEditorPage /></LazyPage> },
          { path: "/admin/boards/:boardType/:postId", element: <LazyPage><BoardPostPage admin /></LazyPage> },
          { path: "/admin/boards/:boardType/:postId/edit", element: <LazyPage><BoardEditorPage /></LazyPage> },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <NotFound />,
  },
    ],
  },
]);

export default router;
