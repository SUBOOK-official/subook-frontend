import { lazy, Suspense, useEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { usePublicAuth } from "./contexts/PublicAuthContext";
import JeonilMiniPopup from "./components/JeonilMiniPopup";
import { trackEvent } from "./lib/analytics";
import { isMypageDemoLocation } from "./lib/publicMypageDemo.js";
// PG 심사 모드 파라미터(?pg=toss)는 부트 시점에 캡처해야 한다 — 페이지 모듈이 lazy라
// 주문서 도착 시점엔 진입 파라미터가 이미 사라져 있기 때문 (side-effect import).
import "./lib/pgReviewMode";
import "./lib/easyPay";

// 새로고침 시에만 섹션 주소를 비우고 최초 방문과 메뉴 이동은 그대로 둔다.
if (
  typeof window !== "undefined" &&
  window.location.pathname === "/ilseong-wolsim" &&
  window.location.hash &&
  window.performance.getEntriesByType("navigation")[0]?.type === "reload"
) {
  window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
}

const PublicAuthCallbackPage = lazy(() => import("./pages/PublicAuthCallbackPage"));
const PublicB2bPage = lazy(() => import("./pages/PublicB2bPage"));
const PublicCatalogPage = lazy(() => import("./pages/PublicCatalogPage"));
const PublicCartPage = lazy(() => import("./pages/PublicCartPage"));
const PublicFaqPage = lazy(() => import("./pages/PublicFaqPage"));
const PublicForgotPasswordPage = lazy(() => import("./pages/PublicForgotPasswordPage"));
const PublicGuestOrderLookupPage = lazy(() => import("./pages/PublicGuestOrderLookupPage"));
const PublicThemePage = lazy(() => import("./pages/PublicThemePage"));
const PublicHomePage = lazy(() => import("./pages/PublicHomePage"));
const PublicIlseongWolsimPage = lazy(() => import("./pages/PublicIlseongWolsimPage"));
const IlseongRefundPage = lazy(() => import("./pages/ilseong-wolsim/IlseongRefundPage"));
const PublicJeonilEventPage = lazy(() => import("./pages/PublicJeonilEventPage"));
const PublicKakaoCouponPage = lazy(() => import("./pages/PublicKakaoCouponPage"));
const PublicInvitePage = lazy(() => import("./pages/PublicInvitePage"));
const PublicLoginPage = lazy(() => import("./pages/PublicLoginPage"));
const PublicMypagePage = lazy(() => import("./pages/PublicMypagePage"));
const PublicNoticesPage = lazy(() => import("./pages/PublicNoticesPage"));
const PublicNotificationsPage = lazy(() => import("./pages/PublicNotificationsPage"));
const PublicNotFoundPage = lazy(() => import("./pages/PublicNotFoundPage"));
const PublicOAuthConsentPage = lazy(() => import("./pages/PublicOAuthConsentPage"));
const PublicOrderCompletePage = lazy(() => import("./pages/PublicOrderCompletePage"));
const PublicOrderPage = lazy(() => import("./pages/PublicOrderPage"));
const PublicPaymentFailPage = lazy(() => import("./pages/PublicPaymentFailPage"));
const PublicAppBridgePage = lazy(() => import("./pages/PublicAppBridgePage"));
const PublicPaymentSuccessPage = lazy(() => import("./pages/PublicPaymentSuccessPage"));
const PublicPickupRequestPage = lazy(() => import("./pages/PublicPickupRequestPage"));
const PublicSellGuidePage = lazy(() => import("./pages/PublicSellGuidePage"));
const PublicPolicyPage = lazy(() => import("./pages/PublicPolicyPage"));
const PublicProductDetailPage = lazy(() => import("./pages/PublicProductDetailPage"));
const PublicResetPasswordPage = lazy(() => import("./pages/PublicResetPasswordPage"));
const PublicSignupPage = lazy(() => import("./pages/PublicSignupPage"));
const PublicPhoneAuthPage = lazy(() => import("./pages/PublicPhoneAuthPage"));
const PublicRequiredEmailPage = lazy(() => import("./pages/PublicRequiredEmailPage"));
const PublicAccountMergePage = lazy(() => import("./pages/PublicAccountMergePage"));
const PublicSignupSuccessPage = lazy(() => import("./pages/PublicSignupSuccessPage"));
const PublicSubjectPage = lazy(() => import("./pages/PublicSubjectPage"));
const PublicCollectionPage = lazy(() => import("./pages/PublicCollectionPage"));

function PageLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white text-sm font-semibold text-slate-500">
      불러오는 중...
    </div>
  );
}

// /store?... 외부 SEO 링크와 SubjectGrid 카드 링크가 통째로 홈으로 튕기는 걸 방지.
// 쿼리스트링·해시를 보존한 채 홈(HomeStoreGrid가 search params를 읽음)으로 리다이렉트.
function RedirectStoreToHome() {
  const location = useLocation();
  // GA4 — 구 /store 링크(외부 SEO·북마크)가 아직 얼마나 들어오는지. 마운트당 1회.
  const trackedRef = useRef(false);
  useEffect(() => {
    if (trackedRef.current) return;
    trackedRef.current = true;
    trackEvent("legacy_redirect", {
      fromPath: "/store",
      hasQuery: Boolean(location.search),
    });
  }, [location.search]);

  return <Navigate replace to={{ pathname: "/", search: location.search, hash: location.hash }} />;
}

// 가입 미완료 사용자(약관 동의 안 한 OAuth 신규 가입자 + OTP 인증만 하고 떠난 사용자)가
// 다른 페이지를 떠돌면 자동으로 가입 마무리 페이지로 보낸다.
// 콜백 페이지나 동의 페이지 자체에서는 동작 안 함 (loop 방지).
// /signup도 제외 — 사용자가 OTP 인증 중인 정상 흐름과 충돌 방지.
function SignupCompletionGate() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isLoading, needsSignupCompletion, needsPhoneVerification } = usePublicAuth();

  useEffect(() => {
    if (isLoading || !needsSignupCompletion || needsPhoneVerification) return;
    if (isMypageDemoLocation({ pathname: location.pathname, search: location.search })) return;
    if (
      location.pathname === "/auth/oauth-consent"
      || location.pathname === "/auth/callback"
      || location.pathname === "/signup"
      || location.pathname === "/auth/phone"
      || location.pathname === "/auth/required-email"
      || location.pathname === "/auth/verify-phone"
      || location.pathname === "/auth/merge"
      || location.pathname === "/login"
    ) return;
    const nextPath = `${location.pathname}${location.search}${location.hash}`;
    // GA4 — 가입 미완료 사용자가 어느 화면에서 강제 이동되는지(가입 마무리 이탈 진단)
    trackEvent("signup_gate_redirect", { fromPath: location.pathname });
    navigate(`/auth/oauth-consent?next=${encodeURIComponent(nextPath)}`, { replace: true });
  }, [isLoading, needsSignupCompletion, needsPhoneVerification, location.pathname, location.search, location.hash, navigate]);

  return null;
}

// SPA는 라우트 이동 시 window 스크롤이 유지된다. 홈을 스크롤한 채 상품을 클릭하면
// 상세 페이지가 그 위치에서 시작하는 문제를 막기 위해, 새 페이지로 이동할 때 맨 위로 올린다.
function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const prevPathRef = useRef(location.pathname);

  useEffect(() => {
    const prevPath = prevPathRef.current;
    prevPathRef.current = location.pathname;
    // 뒤로/앞으로 가기(POP)는 브라우저의 위치 복원에 맡긴다 (이전에 보던 위치로 돌아가는 게 자연스러움).
    if (navigationType === "POP") return;
    // 홈 스토어 섹션으로 스크롤하려는 의도가 담긴 내비게이션은 그쪽(HomeStoreGrid) 로직이 처리하므로 건드리지 않음.
    if (location.state?.scrollToStorefront) return;
    // 일성월심 배너의 이벤트·구매 위치는 상세 페이지에서 직접 맞춘다.
    if (location.pathname === "/ilseong-wolsim" && ["#sale", "#order"].includes(location.hash)) return;
    // pathname이 그대로면(=검색어/필터/페이지네이션처럼 query만 변경) 스크롤을 건드리지 않는다.
    // 페이지 넘길 때 시야가 유지되고, 위로 튕기지 않게 함.
    if (prevPath === location.pathname) return;
    window.scrollTo(0, 0);
  }, [location.pathname, location.search, location.hash, location.state, navigationType]);

  return null;
}

function SignupRoute() {
  return <PublicSignupPage />;
}

function MemberPhoneGate({ children }) {
  const location = useLocation();
  const { isLoading, needsPhoneVerification, needsEmailRegistration } = usePublicAuth();
  // 이 경로는 실계정 대신 별도의 데모 데이터만 사용한다.
  if (isMypageDemoLocation(location)) return children;
  const exempt = ["/signup", "/auth/required-email", "/auth/verify-phone", "/auth/merge", "/auth/phone", "/auth/callback", "/auth/reset-password", "/login", "/forgot-password"];
  if (!isLoading && needsEmailRegistration && !["/auth/required-email", "/auth/phone", "/auth/callback", "/login"].includes(location.pathname)) {
    return <Navigate replace to="/auth/required-email" />;
  }
  if (!isLoading && needsPhoneVerification && !exempt.includes(location.pathname)) {
    return <Navigate replace to={`/auth/verify-phone?next=${encodeURIComponent(location.pathname + location.search)}`} />;
  }
  return children;
}

function App() {
  return (
    <>
      <SignupCompletionGate />
      <ScrollToTop />
      <Suspense fallback={<PageLoadingFallback />}>
        <MemberPhoneGate><Routes>
          <Route element={<PublicAppBridgePage />} path="/app/:action" />
          <Route element={<PublicPhoneAuthPage />} path="/auth/phone" />
          <Route element={<PublicRequiredEmailPage />} path="/auth/required-email" />
          <Route element={<PublicPhoneAuthPage mode="verify" />} path="/auth/verify-phone" />
          <Route element={<PublicAccountMergePage />} path="/auth/merge" />
          <Route element={<PublicResetPasswordPage />} path="/auth/reset-password" />
          <Route element={<PublicAuthCallbackPage />} path="/auth/callback" />
          <Route element={<PublicOAuthConsentPage />} path="/auth/oauth-consent" />
          <Route element={<PublicCartPage />} path="/cart" />
          <Route element={<PublicB2bPage />} path="/b2b" />
          <Route element={<PublicCatalogPage />} path="/catalog" />
          <Route element={<PublicKakaoCouponPage />} path="/event/kakao-coupon" />
          <Route element={<PublicInvitePage />} path="/event/invite" />
          <Route element={<PublicFaqPage />} path="/faq" />
          <Route element={<PublicForgotPasswordPage />} path="/forgot-password" />
          <Route element={<PublicHomePage />} path="/" />
          <Route element={<PublicIlseongWolsimPage />} path="/ilseong-wolsim" />
          <Route element={<IlseongRefundPage />} path="/ilseong-wolsim/refund" />
          <Route element={<PublicThemePage />} path="/themes/:themeId" />
          <Route element={<PublicJeonilEventPage />} path="/event/jeon-il" />
          <Route element={<PublicLoginPage />} path="/login" />
          <Route element={<PublicMypagePage />} path="/mypage" />
          <Route element={<PublicNoticesPage />} path="/notices" />
          <Route element={<PublicNotificationsPage />} path="/notifications" />
          <Route element={<PublicOrderCompletePage />} path="/order/complete/:orderId" />
          <Route element={<PublicGuestOrderLookupPage />} path="/order/lookup" />
          <Route element={<PublicPaymentSuccessPage />} path="/order/payment/success" />
          <Route element={<PublicPaymentFailPage />} path="/order/payment/fail" />
          <Route element={<PublicOrderPage />} path="/order" />
          <Route element={<PublicPickupRequestPage />} path="/pickup/new" />
          <Route element={<PublicSellGuidePage />} path="/sell" />
          <Route element={<PublicPolicyPage type="privacy" />} path="/privacy" />
          <Route element={<PublicPolicyPage type="refund" />} path="/refund" />
          <Route element={<PublicSubjectPage />} path="/store/subject/:subject" />
          <Route element={<PublicCollectionPage type="series" />} path="/store/series/:slug" />
          <Route element={<PublicCollectionPage type="instructor" />} path="/store/instructor/:slug" />
          <Route element={<PublicProductDetailPage />} path="/store/:productId" />
          <Route element={<SignupRoute />} path="/signup" />
          <Route element={<PublicSignupSuccessPage />} path="/signup-success" />
          <Route element={<RedirectStoreToHome />} path="/store" />
          <Route element={<PublicPolicyPage type="terms" />} path="/terms" />
          <Route element={<PublicNotFoundPage />} path="*" />
        </Routes></MemberPhoneGate>
      </Suspense>
      <JeonilMiniPopup />
    </>
  );
}

export default App;
