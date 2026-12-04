import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { RootTelemetryLayout } from "../components/AnalyticsTracker";
import Home from "../pages/home";
import NotFound from "../pages/error/NotFound";
import PageLayout from "../pages/PageLayout";
import LoginPage from "../pages/auth/LoginPage";
import ProposalsPage from "../pages/proposals/ProposalsPage";
import {
  ActiveUserRoute,
  AdminPermissionRoute,
  AdminRoute,
  PublicOnlyRoute,
  RestrictedUserRoute,
} from "../auth/RouteGuards";
import { ADMIN_PERMISSIONS } from "../auth/admin-permissions";
import LandingPage from "../pages/landing/LandingPage";

const SnippetStudio = lazy(() => import("../pages/kakao-templates/SnippetStudio"));
const RefundCreatePage = lazy(() => import("../pages/document-requests/RefundCreatePage"));
const SuggestionCreatePage = lazy(() => import("../pages/document-requests/SuggestionCreatePage"));
const RequestHistoryPage = lazy(() => import("../pages/document-requests/RequestHistoryPage"));
const GroupSignupPage = lazy(() => import("../pages/auth/GroupSignupPage"));
const GroupsPage = lazy(() => import("../pages/groups/GroupsPage"));
const MyCoinsPage = lazy(() => import("../pages/groups/MyCoinsPage"));
const GroupPasswordPage = lazy(() => import("../pages/auth/GroupPasswordPage"));
const Info = lazy(() => import("../pages/info"));
const TalkLoginPage = lazy(() => import("../pages/auth/TalkLoginPage"));
const TalkDownloadPage = lazy(() => import("../pages/talk/TalkDownloadPage"));
const AccessRestrictedPage = lazy(() => import("../pages/auth/AccessRestrictedPage"));
const UsersPage = lazy(() => import("../pages/admin/UsersPage"));
const SignupCompletePage = lazy(() => import("../pages/auth/SignupCompletePage"));
const EmailVerificationPage = lazy(() => import("../pages/auth/EmailVerificationPage"));
const ProfilePage = lazy(() => import("../pages/profile/ProfilePage"));
const PlanGuidePage = lazy(() => import("../pages/profile/PlanGuidePage"));
const NotificationTargetPage = lazy(() => import("../pages/profile/NotificationTargetPage"));
const PaymentMethodsPage = lazy(() => import("../pages/profile/PaymentMethodsPage"));
const PaymentHistoryPage = lazy(() => import("../pages/profile/PaymentHistoryPage"));
const EmailChangeVerificationPage = lazy(() => import("../pages/profile/EmailChangeVerificationPage"));
const PromptsPage = lazy(() => import("../pages/prompts/PromptsPage"));
const AdminDashboardPage = lazy(() => import("../pages/admin/AdminDashboardPage"));
const AdminProposalsPage = lazy(() => import("../pages/admin/ProposalsPage"));
const AdminClaimsPage = lazy(() => import("../pages/admin/AdminClaimsPage"));
const AdminPopupNoticesPage = lazy(() => import("../pages/admin/AdminPopupNoticesPage"));
const UsagePage = lazy(() => import("../pages/admin/UsagePage"));
const ProposalSettingsPage = lazy(() => import("../pages/admin/ProposalSettingsPage"));
const ManualSubscriptionsPage = lazy(() => import("../pages/admin/ManualSubscriptionsPage"));
const AdminSubscriptionsBillingPage = lazy(() => import("../pages/admin/AdminSubscriptionsBillingPage"));
const PointsPage = lazy(() => import("../pages/admin/PointsPage"));
const PaymentSupportPage = lazy(() => import("../pages/admin/PaymentSupportPage"));
const DashboardBannersPage = lazy(() => import("../pages/admin/DashboardBannersPage"));
const TalkReleasesPage = lazy(() => import("../pages/admin/TalkReleasesPage"));
const TalkErrorReportsPage = lazy(() => import("../pages/admin/TalkErrorReportsPage"));
const GroupInquiriesPage = lazy(() => import("../pages/admin/GroupInquiriesPage"));
const BoardListPage = lazy(() => import("../pages/boards/BoardListPage"));
const BoardPostPage = lazy(() => import("../pages/boards/BoardPostPage"));
const BoardEditorPage = lazy(() => import("../pages/boards/BoardEditorPage"));
const PolicyPage = lazy(() => import("../pages/policy/PolicyPage"));
const InsurersPage = lazy(() => import("../pages/insurers/InsurersPage"));
const InsurersAdminPage = lazy(() => import("../pages/admin/InsurersAdminPage"));
const ClaimsPage = lazy(() => import("../pages/claims/ClaimsPage"));
const QnaPage = lazy(() => import("../pages/help/QnaPage"));
const HelpContactPage = lazy(() => import("../pages/help/HelpContactPage"));
const FaqPage = lazy(() => import("../pages/help/FaqPage"));
const FaqsPage = lazy(() => import("../pages/admin/FaqsPage"));
const AdminPoliciesPage = lazy(() => import("../pages/admin/AdminPoliciesPage"));

const CustomersPage = lazy(() => import('../pages/crm/CrmPages').then((m) => ({ default: m.CustomersPage })));
const CustomerDetailPage = lazy(() => import('../pages/crm/CrmPages').then((m) => ({ default: m.CustomerDetailPage })));
const ContractsPage = lazy(() => import('../pages/crm/CrmPages').then((m) => ({ default: m.ContractsPage })));
const ContractDetailPage = lazy(() => import('../pages/crm/CrmPages').then((m) => ({ default: m.ContractDetailPage })));
const TasksPage = lazy(() => import('../pages/crm/TaskStudio'));
const TaxAutomationPage = lazy(() => import('../pages/tax/TaxAutomationPage'));
const AdminTaxAutomationPage = lazy(() => import('../pages/admin/AdminTaxAutomationPage'));
const AssistantPage = lazy(() => import('../pages/assistant/AssistantPage'));
const InsurerRegistrationPage = lazy(() => import('../pages/insurer-automation/InsurerRegistrationPage'));

function LazyPage({ children }) { // eslint-disable-line react/prop-types
  return (
    <Suspense fallback={<div role="status" style={{ padding: 24, textAlign: "center" }}>불러오는 중…</div>}>
      {children}
    </Suspense>
  );
}

const ProductLayout = lazy(() => import("../pages/product/ProductLayout"));
const ProductList = lazy(() => import("../pages/product"));
const ProductDetail = lazy(() => import("../pages/product/ProductDetail"));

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
    children: [
  { path: "/talk/login", element: <LazyPage><TalkLoginPage /></LazyPage> },
  {
    element: <PageLayout publicAccess />,
    children: [{ path: "/talk/download", element: <LazyPage><TalkDownloadPage /></LazyPage> }],
  },
  { path: "/board/posts/:postId", element: <LazyPage><BoardPostPage /></LazyPage> },
  { path: "/terms", element: <LazyPage><PolicyPage key="terms" kind="terms" /></LazyPage> },
  { path: "/privacy", element: <LazyPage><PolicyPage key="privacy" kind="privacy" /></LazyPage> },
  { path: "/signup/group", element: <LazyPage><GroupSignupPage /></LazyPage> },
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
          { path: "/plans", element: <LazyPage><PlanGuidePage /></LazyPage> },
          { path: "/payment-methods", element: <LazyPage><PaymentMethodsPage /></LazyPage> },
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
          { path: '/crm/customers', element: <LazyPage><CustomersPage /></LazyPage> },
          { path: '/crm/customers/:customerId', element: <LazyPage><CustomerDetailPage /></LazyPage> },
          { path: '/crm/contracts', element: <LazyPage><ContractsPage /></LazyPage> },
          { path: '/crm/contracts/:contractId', element: <LazyPage><ContractDetailPage /></LazyPage> },
          { path: '/crm/tasks', element: <LazyPage><TasksPage /></LazyPage> },
          {
            element: <AdminPermissionRoute permission={ADMIN_PERMISSIONS.TAX} />,
            children: [
              { path: "/tax", element: <LazyPage><TaxAutomationPage /></LazyPage> },
            ],
          },
          {
            element: <AdminRoute />,
            children: [
              { path: "/insurer-registration", element: <Navigate to="/insurer-registration/apply" replace /> },
              { path: "/insurer-registration/apply", element: <LazyPage><InsurerRegistrationPage section="apply" /></LazyPage> },
              { path: "/insurer-registration/history", element: <LazyPage><InsurerRegistrationPage section="history" /></LazyPage> },
              { path: "/insurer-registration/accounts", element: <LazyPage><InsurerRegistrationPage section="accounts" /></LazyPage> },
            ],
          },
          { path: "/assistant", element: <LazyPage><AssistantPage /></LazyPage> },
          { path: "/kakao-message-templates/snippets", element: <LazyPage><SnippetStudio key="snippets" /></LazyPage> },
          { path: "/kakao-message-templates/signatures", element: <LazyPage><SnippetStudio key="signatures" collection="signatures" /></LazyPage> },
          { path: "/insurers", element: <LazyPage><InsurersPage /></LazyPage> },
          { path: "/claims", element: <Navigate to="/claims/new" replace /> },
          { path: "/claims/new", element: <LazyPage><ClaimsPage /></LazyPage> },
          { path: "/claims/history", element: <LazyPage><ClaimsPage /></LazyPage> },
          { path: "/help", element: <Navigate to="/help/faq" replace /> },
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
