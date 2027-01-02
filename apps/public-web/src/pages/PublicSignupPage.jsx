import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { isSupabaseConfigured, supabase } from "@shared-supabase/publicSupabaseClient";
import PublicOAuthButtons from "../components/PublicOAuthButtons";
import SignupPhoneVerification from "../components/SignupPhoneVerification";
import { normalizeMemberPhone } from "@shared-supabase/memberIdentityClient";
import brandLogoImage from "../assets/brand/logo-horizontal.png";
import PublicToastMessage from "../components/PublicToastMessage";
import { ArrowRightIcon, CheckIcon, EyeIcon, EyeOffIcon, MailIcon } from "../components/icons";
import { usePublicAuth } from "../contexts/PublicAuthContext";
import { parseIlseongOrder } from "../lib/ilseongOrder";
import { getPublicAccountAccessState } from "../lib/publicAuthAccess";
import {
  buildSocialDuplicateSignupMessage,
  getSocialProviderLabels,
  isSocialOnlyAccount,
} from "../lib/publicAuthProviders";
import {
  formatPhoneNumber,
  getPasswordStrengthState,
  hasOnlyAllowedPasswordCharacters,
  hasRequiredPasswordConditions,
  hasValidPhoneNumber,
  isValidEmailFormat,
  normalizeEmail,
} from "../lib/publicAuthFormUtils";
import { saveSignupSuccessState } from "../lib/publicSignupSuccessState";
import { attachSignupReferral, completeSignupReferral } from "@shared-supabase/referralClient";
import { clearSignupReferral, getSignupReferralCode, referralReturnPath } from "../lib/signupReferral";
import {
  trackEmailVerified,
  trackEvent,
  trackFormAbandon,
  trackFormError,
  trackSelectContent,
  trackSignUp,
} from "../lib/analytics";

const RESEND_COOLDOWN_SECONDS = 60;

function normalizeVerificationCode(value) {
  return String(value || "").replace(/[^0-9]/g, "").slice(0, 6);
}

function buildVerificationErrorMessage(error) {
  const rawMessage = error?.message?.toLowerCase?.() ?? "";
  if (rawMessage.includes("expired") || rawMessage.includes("token")) {
    return "인증코드가 만료되었거나 올바르지 않습니다. 다시 확인해주세요.";
  }
  return error?.message || "인증코드 확인에 실패했습니다. 다시 시도해주세요.";
}

const agreementItems = [
  {
    key: "terms",
    label: "이용약관",
    required: true,
    tagLabel: "[필수]",
    title: "이용약관",
    paragraphs: [
      "SUBOOK은 회원이 등록한 수능 교재를 위탁 판매하고, 구매자는 상태와 가격 정보를 확인한 뒤 안전하게 거래할 수 있도록 중개합니다.",
      "회원은 가입 시 정확한 정보를 입력해야 하며, 타인의 정보를 도용하거나 허위 정보를 등록할 수 없습니다.",
      "플랫폼 운영 정책과 검수 결과에 따라 등록 상품의 판매 여부, 가격, 노출 상태가 조정될 수 있습니다.",
    ],
  },
  {
    key: "privacy",
    label: "개인정보 수집 및 이용",
    required: true,
    tagLabel: "[필수]",
    title: "개인정보 수집 및 이용 동의",
    paragraphs: [
      "수북은 회원 식별, 주문 처리, 배송, 정산, 고객 응대를 위해 이름, 이메일, 연락처 등 최소한의 정보를 수집합니다.",
      "수집한 정보는 서비스 제공 목적 범위 안에서만 사용하며, 관련 법령 또는 회원 동의 없이 제3자에게 임의 제공하지 않습니다.",
      "회원은 언제든지 개인정보 열람, 수정, 삭제를 요청할 수 있으며, 법령상 보관 의무가 있는 정보는 해당 기간 동안 안전하게 보관됩니다.",
    ],
  },
  {
    key: "marketing",
    label: "마케팅 정보 수신",
    required: false,
    tagLabel: "[선택]",
    title: "마케팅 정보 수신 동의",
    paragraphs: [
      "이벤트, 할인, 신규 서비스 안내를 이메일 또는 SNS 알림으로 받아볼 수 있습니다.",
      "선택 동의이며, 거부해도 회원가입과 기본 서비스 이용에는 제한이 없습니다.",
      "마이페이지 또는 알림 설정에서 언제든지 수신 동의를 철회할 수 있습니다.",
    ],
  },
];

function PublicSignupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [referralCode] = useState(() => getSignupReferralCode(location.search));
  const { hasSession, isAdminAccount, isAuthenticated, signOut, refreshProfile } = usePublicAuth();
  const [phoneProof, setPhoneProof] = useState(null);
  const orderPath = parseIlseongOrder(location.state?.from) ? location.state.from : null;
  const loginState = orderPath ? { from: orderPath } : undefined;
  const returnPath = orderPath ?? (referralCode ? referralReturnPath(referralCode) : null);
  // 간편 가입을 먼저 보여 주고 이메일 폼은 고른 사람에게만 펼친다.
  // 로그인 화면에서 이메일을 들고 넘어온 사람은 이메일 가입을 고른 것이라 바로 펼친다.
  const [isEmailFormOpen, setIsEmailFormOpen] = useState(() => Boolean(location.state?.prefillEmail || location.state?.email));

  const [formValues, setFormValues] = useState(() => ({
    // location.state.prefillEmail 로 넘어온 경우(로그인 페이지에서 legacy 안내 → 회원가입 CTA) 자동 입력
    email: (location?.state?.prefillEmail ?? "").toString(),
    password: "",
    passwordConfirm: "",
    name: "",
    phone: "",
  }));
  // 이전 수북(식스샵) 회원 hint
  const [isLegacyEmail, setIsLegacyEmail] = useState(false);
  const [agreements, setAgreements] = useState({
    terms: false,
    privacy: false,
    marketing: false,
  });
  // 2026-05-19: 같은 화면에서 이메일 인증코드 입력 ~ 가입까지 한 번에 처리.
  // 인증코드 받기(signInWithOtp) → 6자리 입력 + 자동 verify → 비번/이름/약관 → 가입(updateUser).
  // verificationStatus: 'idle' = 아직 안 받음, 'sending' = 발송 중,
  //   'sent' = 발송 완료 입력 대기, 'verifying' = 검증 중, 'verified' = 인증 완료.
  const [verificationStatus, setVerificationStatus] = useState("idle");
  const [verificationCode, setVerificationCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  // OTP 인증으로 인해 isAuthenticated가 true가 됐어도, 사용자는 비번/이름/약관 입력 단계를 마쳐야 함.
  // verificationStatus가 "idle"인 경우(= 이미 가입된 사용자가 /signup 직접 방문)에만 자동 redirect.
  // 가입 완료 시점에는 handleSubmit에서 복귀 경로로 이동한다.
  // (useEffect는 verificationStatus 선언 *이후*에 두어야 TDZ 에러를 피한다.)
  useEffect(() => {
    if (isAuthenticated && verificationStatus === "idle") {
      navigate(orderPath ?? "/", { replace: true });
    }
  }, [isAuthenticated, navigate, orderPath, verificationStatus]);

  // 가입 버튼 disabled 가드: 이미 로그인된 사용자만 차단. OTP 인증 직후(verifyOtp가 세션 발급)에는
  // hasSession=true가 되지만 verificationStatus="verified"인 mid-signup 상태이므로 가입 진행 허용.
  const cannotSignupBecauseLoggedIn = Boolean(hasSession) && verificationStatus !== "verified";
  const cooldownTimerRef = useRef(null);
  // GA4 1회 발화 가드 — 입력 시작(마운트당 1회), 이메일 중복확인(이메일+결과당 1회),
  // 구 회원 안내 노출(이메일당 1회).
  const signupStartedRef = useRef(false);
  const emailCheckTrackedRef = useRef("");
  const legacyHintTrackedRef = useRef("");
  // 유입 경로 — 로그인 페이지의 구 회원 안내(prefillEmail) / 인증 미완료 리다이렉트(email) / 직접 진입
  const signupEntryRef = useRef(
    location?.state?.prefillEmail
      ? "legacy_hint"
      : location?.state?.email
        ? "login_redirect"
        : "direct",
  );

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    cooldownTimerRef.current = window.setTimeout(() => {
      setResendCooldown((current) => Math.max(0, current - 1));
    }, 1000);
    return () => {
      if (cooldownTimerRef.current) {
        window.clearTimeout(cooldownTimerRef.current);
        cooldownTimerRef.current = null;
      }
    };
  }, [resendCooldown]);

  // PublicLoginPage 등에서 "인증 진행 중" 사용자가 navigate('/signup', { state: {email}})로
  // 보내면 이메일을 폼에 prefill (verification은 사용자가 다시 "인증코드 받기" 누르면 됨).
  useEffect(() => {
    const stateEmail = location.state?.email;
    if (stateEmail) {
      setFormValues((current) => ({ ...current, email: stateEmail }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [fieldErrors, setFieldErrors] = useState({
    email: "",
    password: "",
    passwordConfirm: "",
    name: "",
    phone: "",
    agreements: "",
  });
  const [emailTouched, setEmailTouched] = useState(false);
  const [emailStatus, setEmailStatus] = useState({
    state: "idle",
    email: "",
    message: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  // 약관 본문 펼침 상태 — '보기'를 누르면 모달 대신 아래로 펼친다. 항목별 독립 토글(Set).
  const [expandedAgreements, setExpandedAgreements] = useState(() => new Set());
  const [toastState, setToastState] = useState({
    message: "",
    tone: "info",
  });
  const [pageAlert, setPageAlert] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const normalizedEmail = normalizeEmail(formValues.email);
  // 휴대폰 인증은 처음 인증코드를 보낸 이메일에 묶인다. 그 뒤 이메일을 바꾸면 번호 인증부터 다시 받는다.
  const isPhoneClaimedByOtherEmail = Boolean(phoneProof?.claimedEmail) && phoneProof.claimedEmail !== normalizedEmail;
  const isPhoneVerified =
    Boolean(phoneProof) &&
    phoneProof.phone === normalizeMemberPhone(formValues.phone) &&
    !isPhoneClaimedByOtherEmail;
  const passwordStrength = useMemo(() => getPasswordStrengthState(formValues.password), [formValues.password]);
  const isPasswordMatch =
    formValues.passwordConfirm.length > 0 && formValues.password === formValues.passwordConfirm;
  const hasRequiredAgreements = agreementItems
    .filter((item) => item.required)
    .every((item) => agreements[item.key]);
  // "약관 전체 동의" 체크박스 표시 상태 — 마케팅(선택) 포함 모두 동의됐을 때만 체크.
  // 사업 정책: 마케팅 수신 동의율 유도. 라벨에 "(마케팅 정보 수신 포함)" 명시해 사용자 인지.
  const isAllAgreed = agreements.terms && agreements.privacy && agreements.marketing;
  const isEmailAvailable = emailStatus.state === "available" && emailStatus.email === normalizedEmail;
  // canSubmit은 더 이상 버튼 disabled 결정에 쓰지 않음 (handleSubmit이 validateFields로 책임).
  // hasSession (이미 로그인된 상태)일 때만 별도로 차단. 단, OTP 인증 직후에는 verifyOtp가 세션을 발급하므로
  // verificationStatus는 아직 useState 선언 전 — 이 const는 아래(verificationStatus 선언 후)에 둔다.

  useEffect(() => {
    if (!emailTouched) {
      return undefined;
    }

    // GA4 signup_email_check — 가입 이탈의 큰 축(이미 가입된 이메일)을 원인별로 센다.
    // 디바운스로 effect가 반복 실행되므로 "이메일+결과" 키로 1회만 발화한다.
    const trackCheckResult = (checkResult, extra) => {
      const key = `${normalizedEmail}|${checkResult}`;
      if (emailCheckTrackedRef.current === key) {
        return;
      }
      emailCheckTrackedRef.current = key;
      trackEvent("signup_email_check", { checkResult, ...extra });
    };

    if (!normalizedEmail) {
      setEmailStatus({
        state: "idle",
        email: "",
        message: "",
      });
      return undefined;
    }

    if (!isValidEmailFormat(normalizedEmail)) {
      setEmailStatus({
        state: "invalid",
        email: normalizedEmail,
        message: "유효한 이메일 형식인지 확인해 주세요.",
      });
      trackCheckResult("invalid_format");
      return undefined;
    }

    if (!isSupabaseConfigured || !supabase) {
      setEmailStatus({
        state: "error",
        email: normalizedEmail,
        message: "이메일 확인 기능을 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.",
      });
      return undefined;
    }

    setEmailStatus({
      state: "checking",
      email: normalizedEmail,
      message: "이메일 사용 가능 여부를 확인하고 있어요.",
    });

    let isMounted = true;
    const timeoutId = window.setTimeout(async () => {
      const { data, error } = await supabase.rpc("check_member_email_availability", {
        p_email: normalizedEmail,
      });

      if (!isMounted) {
        return;
      }

      if (error) {
        setEmailStatus({
          state: "error",
          email: normalizedEmail,
          message: "이메일 확인 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
        });
        trackCheckResult("error", { errorMessage: error.message ?? "" });
        return;
      }

      const row = Array.isArray(data) ? data[0] : data;

      if (row?.is_available) {
        setEmailStatus({
          state: "available",
          email: normalizedEmail,
          message: "사용 가능한 이메일입니다.",
        });
        trackCheckResult("available");
        // 이전 수북(식스샵) 회원 안내용 boolean 체크 — PII 노출 X
        try {
          const { data: legacyData } = await supabase.rpc("is_legacy_sixshop_email", { p_email: normalizedEmail });
          if (isMounted) setIsLegacyEmail(Boolean(legacyData));
          // GA4 — 구 수북(식스샵) 회원 안내 노출(이메일당 1회). 안내 → 가입 완주율 관찰용.
          if (isMounted && legacyData && legacyHintTrackedRef.current !== normalizedEmail) {
            legacyHintTrackedRef.current = normalizedEmail;
            trackEvent("legacy_member_hint_shown", { uiSurface: "signup" });
          }
        } catch {
          if (isMounted) setIsLegacyEmail(false);
        }
        return;
      }
      // available 아니면 hint 끔
      setIsLegacyEmail(false);

      // 'member' = member_profiles 보유 회원, 'registered' = auth.users에만 존재(안전망),
      // 'admin' = 관리자 이메일 (dual-role 정책상 기존 계정으로 로그인하면 됨).
      // 어느 쪽이든 "이미 가입된 이메일" — 소셜로만 가입한 이메일이면 가입 수단까지 안내.
      if (
        row?.account_role === "member" ||
        row?.account_role === "registered" ||
        row?.account_role === "admin"
      ) {
        setEmailStatus({
          state: "duplicate",
          email: normalizedEmail,
          message: "이미 가입된 이메일입니다.",
        });
        // 소셜 전용 여부까지 확인한 뒤 한 번만 계측 (duplicate / duplicate_social).
        let duplicateResult = "duplicate";
        let availableMethods = "";
        try {
          const { data: providerData } = await supabase.rpc(
            "get_member_auth_providers",
            { p_email: normalizedEmail },
          );
          if (isMounted && isSocialOnlyAccount(providerData)) {
            setEmailStatus({
              state: "duplicate",
              email: normalizedEmail,
              message: buildSocialDuplicateSignupMessage(providerData),
            });
            duplicateResult = "duplicate_social";
            // provider 라벨만 — PII 아님
            availableMethods = getSocialProviderLabels(providerData).join("|");
          }
        } catch {
          /* provider 조회 실패 시 기본 안내 유지 */
        }
        trackCheckResult(
          duplicateResult,
          availableMethods ? { availableMethods } : undefined,
        );
        return;
      }

      setEmailStatus({
        state: "unavailable",
        email: normalizedEmail,
        message: "사용할 수 없는 이메일입니다. 다른 이메일을 입력해 주세요.",
      });
      trackCheckResult("unavailable", {
        ...(row?.account_role ? { accountRole: row.account_role } : {}),
      });
    }, 500);

    return () => {
      isMounted = false;
      window.clearTimeout(timeoutId);
    };
  }, [emailTouched, normalizedEmail]);

  const handleChangeValue = (key) => (event) => {
    const nextValue = key === "phone" ? formatPhoneNumber(event.target.value) : event.target.value;

    // GA4 signup_start — 폼에 처음 입력한 순간(마운트당 1회). sign_up의 분모.
    if (!signupStartedRef.current) {
      signupStartedRef.current = true;
      trackEvent("signup_start", { method: "email", entry: signupEntryRef.current });
    }

    setFormValues((currentValue) => ({
      ...currentValue,
      [key]: nextValue,
    }));
    setPageAlert("");
    setFieldErrors((currentValue) => ({
      ...currentValue,
      [key]: "",
    }));

    // 이메일 모양이 갖춰지면 칸을 벗어나기 전에 중복 확인을 시작해 인증코드 버튼을 바로 쓸 수 있게 한다.
    if (key === "email" && isValidEmailFormat(nextValue)) {
      setEmailTouched(true);
    }
  };

  const handleOpenEmailForm = () => {
    trackSelectContent("auth_entry", "email_signup", { uiSurface: "signup" });
    // 누른 자리에서 바로 번호를 적을 수 있도록 폼을 그린 뒤 첫 칸에 커서를 둔다(iOS 키보드는 같은 동작 안에서만 열린다).
    flushSync(() => setIsEmailFormOpen(true));
    document.getElementById("public-signup-phone")?.focus();
  };

  const handlePhoneVerified = (proof) => {
    setPhoneProof(proof);
    setCodeError("");
    setFieldErrors((current) => ({ ...current, phone: "" }));
    if (proof) document.getElementById("public-signup-email")?.focus();
  };

  const handleEmailBlur = () => {
    setEmailTouched(true);

    if (!formValues.email.trim()) {
      return;
    }

    if (!isValidEmailFormat(formValues.email)) {
      setFieldErrors((currentValue) => ({
        ...currentValue,
        email: "유효한 이메일 형식인지 확인해 주세요.",
      }));
      return;
    }

    setFieldErrors((currentValue) => ({
      ...currentValue,
      email: "",
    }));
  };

  const handleToggleAgreement = (key) => {
    // GA4 agreement_toggle — 항목별 동의/해제(특히 마케팅 선택 동의율)
    trackEvent("agreement_toggle", {
      formName: "signup",
      policyKey: key,
      checked: !agreements[key],
    });
    setAgreements((currentValue) => ({
      ...currentValue,
      [key]: !currentValue[key],
    }));
    setFieldErrors((currentValue) => ({
      ...currentValue,
      agreements: "",
    }));
  };

  // 사업 정책: "전체 동의"는 마케팅(선택)까지 함께 동의되도록 통합.
  // 라벨에 "(마케팅 정보 수신 포함)" 명시해 사용자 인지 보장. 마케팅 수신 동의율 유도가 목적.
  const handleToggleRequiredAgreements = () => {
    const nextValue = !isAllAgreed;
    // GA4 agreement_toggle_all — 전체 동의(마케팅 포함) 사용 비율
    trackEvent("agreement_toggle_all", { formName: "signup", checked: nextValue });
    setAgreements((current) => ({
      ...current,
      terms: nextValue,
      privacy: nextValue,
      marketing: nextValue,
    }));
    setFieldErrors((currentValue) => ({
      ...currentValue,
      agreements: "",
    }));
  };

  // '보기' → 모달 대신 해당 약관 본문을 아래로 펼침/접음 (항목별 독립 토글).
  const handleToggleAgreementDetail = (key) => {
    setExpandedAgreements((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
    // GA4 agreement_view — 약관 본문을 실제로 펼쳐본 비율
    trackEvent("agreement_view", {
      formName: "signup",
      policyKey: key,
      uiAction: expandedAgreements.has(key) ? "collapse" : "expand",
    });
  };

  // 약관 한 줄 — 체크박스 + 라벨 + '보기/접기' 버튼, 펼치면 본문 단락을 인라인 노출.
  // 필수·선택 두 목록이 동일 마크업이라 공용 렌더로 묶는다.
  const renderAgreementRow = (item) => {
    const isExpanded = expandedAgreements.has(item.key);
    const tagModifier = item.required
      ? "public-auth-agreement-box__item-tag--required"
      : "public-auth-agreement-box__item-tag--optional";
    const detailId = `public-agreement-detail-${item.key}`;
    return (
      <div className="public-auth-agreement-box__row" key={item.key}>
        <div className="public-auth-agreement-box__item">
          <label className="public-auth-agreement-box__item-label">
            <span className="public-auth-checkmark">
              <input checked={agreements[item.key]} onChange={() => handleToggleAgreement(item.key)} type="checkbox" />
              <span aria-hidden="true" className="public-auth-checkmark__indicator">
                <CheckIcon size={14} />
              </span>
            </span>
            <span className="public-auth-agreement-box__item-copy">
              <span className={`public-auth-agreement-box__item-tag ${tagModifier}`}>{item.tagLabel}</span>
              <span>{item.label}</span>
            </span>
          </label>
          <button
            aria-controls={detailId}
            aria-expanded={isExpanded}
            className="public-auth-agreement-box__view"
            onClick={() => handleToggleAgreementDetail(item.key)}
            type="button"
          >
            {isExpanded ? "접기" : "보기"}
          </button>
        </div>
        {isExpanded ? (
          <div className="public-auth-agreement-box__detail" id={detailId}>
            {item.paragraphs.map((paragraph) => (
              <p className="public-auth-agreement-box__detail-paragraph" key={paragraph}>
                {paragraph}
              </p>
            ))}
          </div>
        ) : null}
      </div>
    );
  };

  const handleClearSession = async () => {
    setPageAlert("");
    await signOut("signup_admin_banner");
  };

  // 검증 통과한 첫 에러 필드를 찾아 scrollIntoView + focus.
  // 사용자가 "왜 가입이 안 눌리지?" 혼란 없이, 어떤 필드가 미충족인지 즉시 시각화.
  const focusFirstError = (errors) => {
    const order = ["phone", "email", "verification", "password", "passwordConfirm", "name", "agreements"];
    const firstKey = order.find((key) => errors[key]);
    if (!firstKey) return;

    const elementId =
      firstKey === "passwordConfirm"
        ? "public-signup-password-confirm"
        : firstKey === "verification"
          ? "public-signup-verify-code"
          : firstKey === "agreements"
            ? null
            : `public-signup-${firstKey}`;

    // 약관은 별도 셀렉터로 (id 없음).
    const target = elementId
      ? document.getElementById(elementId)
      : document.querySelector(".public-auth-agreement-box");
    if (!target) return;

    target.scrollIntoView({ behavior: "smooth", block: "center" });
    if (typeof target.focus === "function") {
      // input의 경우 즉시 focus, 약관 div는 focus 안 됨 — scroll만으로 충분.
      window.setTimeout(() => target.focus({ preventScroll: true }), 300);
    }
  };

  const validateFields = () => {
    // 화면에 보이는 순서와 같아야 첫 오류 계측(errorKeys[0])이 맞는다.
    const nextErrors = {
      phone: "",
      email: "",
      password: "",
      passwordConfirm: "",
      name: "",
      agreements: "",
    };

    if (!normalizedEmail) {
      nextErrors.email = "필수 항목입니다.";
    } else if (!isValidEmailFormat(normalizedEmail)) {
      nextErrors.email = "유효한 이메일 형식인지 확인해 주세요.";
    } else if (emailStatus.state === "duplicate") {
      nextErrors.email = "이미 가입된 이메일입니다.";
    } else if (emailStatus.state === "unavailable") {
      nextErrors.email = "사용할 수 없는 이메일입니다.";
    } else if (!isEmailAvailable) {
      nextErrors.email = "이메일 중복 확인을 완료해 주세요.";
    }

    if (!formValues.password) {
      nextErrors.password = "필수 항목입니다.";
    } else if (!hasOnlyAllowedPasswordCharacters(formValues.password)) {
      nextErrors.password = "비밀번호에 한글·공백은 사용할 수 없어요. 영문, 숫자, 특수문자만 사용해 주세요.";
    } else if (!hasRequiredPasswordConditions(formValues.password)) {
      nextErrors.password = "비밀번호 조건(8자 이상 · 영문 · 숫자)을 모두 충족해 주세요.";
    }

    if (!formValues.passwordConfirm) {
      nextErrors.passwordConfirm = "필수 항목입니다.";
    } else if (!isPasswordMatch) {
      nextErrors.passwordConfirm = "비밀번호가 일치하지 않습니다.";
    }

    if (!formValues.name.trim()) {
      nextErrors.name = "필수 항목입니다.";
    }

    if (!formValues.phone.trim()) {
      nextErrors.phone = "필수 항목입니다.";
    } else if (!hasValidPhoneNumber(formValues.phone)) {
      nextErrors.phone = "연락처 형식을 확인해 주세요.";
    } else if (!isPhoneVerified) {
      nextErrors.phone = "휴대폰 인증을 완료해 주세요.";
    }

    if (!hasRequiredAgreements) {
      nextErrors.agreements = "필수 약관 동의가 필요합니다.";
    }

    // 이메일 인증은 별도 코드 input의 에러 메시지(codeError)로 처리하지만,
    // validateFields의 시점에 인증 미완료면 codeError에 안내 + focusFirstError로 코드 input으로 스크롤.
    setFieldErrors(nextErrors);
    const isValid = Object.values(nextErrors).every((value) => !value);
    if (!isValid) {
      // GA4 form_validation_error — 어느 필드가 가입을 막는지(첫 에러 + 총 개수)
      const errorKeys = Object.keys(nextErrors).filter((key) => nextErrors[key]);
      trackFormError("signup", errorKeys[0] ?? "unknown", "invalid", {
        errorCount: errorKeys.length,
      });
      focusFirstError(nextErrors);
      return false;
    }
    if (verificationStatus !== "verified") {
      // GA4 form_validation_error — 다른 항목은 다 채웠는데 이메일 인증만 미완료
      trackFormError("signup", "verification", "unverified", {
        verificationStatus,
      });
      setCodeError("이메일 인증을 먼저 완료해 주세요.");
      focusFirstError({ verification: "이메일 인증을 먼저 완료해 주세요." });
      return false;
    }
    return true;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setToastState({
      message: "",
      tone: "info",
    });
    setPageAlert("");

    if (!isSupabaseConfigured || !supabase) {
      setToastState({
        message: "회원가입 기능을 사용하려면 Supabase 환경 변수가 필요합니다.",
        tone: "error",
      });
      return;
    }

    if (!validateFields()) {
      return;
    }

    // 2026-05-19: 이메일 인증은 폼 안에서 verifyOtp로 이미 완료된 상태여야 함.
    // 인증 완료 시 세션이 발급되어 있으므로 updateUser로 비번 + 메타데이터를 설정해 가입 완성.
    if (verificationStatus !== "verified") {
      setCodeError("이메일 인증을 먼저 완료해 주세요. '인증코드 받기'를 누른 뒤 받은 코드를 입력하세요.");
      focusFirstError({ verification: "이메일 인증을 먼저 완료해 주세요." });
      return;
    }

    setIsSubmitting(true);

    // GA4 signup_submit — 검증을 통과한 가입 제출(분자는 sign_up)
    trackEvent("signup_submit", {
      method: "email",
      marketingOptIn: agreements.marketing,
    });

    // 인증된 user가 admin 이메일이면 차단.
    const { data: sessionData } = await supabase.auth.getSession();
    const accessState = await getPublicAccountAccessState(sessionData.session?.user ?? null);
    if (accessState.accountRole === "admin") {
      // GA4 signup_failure — 운영자 이메일로 공개 가입 시도
      trackEvent("signup_failure", {
        method: "email",
        errorReason: "admin_account",
      });
      await supabase.auth.signOut();
      setToastState({
        message: "이 이메일은 운영자 계정으로 연결되어 있어 공개 회원가입에 사용할 수 없습니다.",
        tone: "error",
      });
      setIsSubmitting(false);
      return;
    }

    if (referralCode) {
      try {
        await attachSignupReferral(supabase, referralCode);
      } catch (error) {
        setPageAlert(error.message);
        setIsSubmitting(false);
        return;
      }
    }
    const { error: updateError } = await supabase.auth.updateUser({
      password: formValues.password,
      data: {
        name: formValues.name.trim(),
        nickname: formValues.name.trim(),
        phone: formValues.phone.trim(),
        marketing_opt_in: agreements.marketing,
      },
    });

    if (updateError) {
      // GA4 signup_failure — 인증까지 끝내고 마지막 저장에서 깨진 케이스(가장 아까운 이탈)
      trackEvent("signup_failure", {
        method: "email",
        errorReason: "update_user",
        errorMessage: updateError.message ?? "",
      });
      setToastState({
        message: updateError.message || "가입 정보 저장에 실패했어요. 잠시 후 다시 시도해 주세요.",
        tone: "error",
      });
      setIsSubmitting(false);
      return;
    }

    const { error: completionError } = await supabase.rpc("complete_oauth_signup", {
      p_marketing_opt_in: agreements.marketing, p_name: formValues.name.trim(), p_phone: formValues.phone.trim(),
    });
    if (completionError) {
      setPageAlert(completionError.message); setIsSubmitting(false); return;
    }
    await refreshProfile();

    // member_profiles.email_verified_at 마무리 처리 (트리거가 처리하지만 명시적으로 한 번 더 호출).
    // ⚠️ supabase.rpc()는 .catch()가 없는 thenable이라 .catch를 직접 호출하면
    //    "TypeError: ...catch is not a function"이 던져져 이후 성공 처리
    //    (saveSignupSuccessState·navigate)가 통째로 중단됨 → 가입은 됐는데 화면이 안 넘어감.
    //    try/catch로 감싸 안전하게 무시한다.
    try {
      await supabase.rpc("complete_member_email_verification");
    } catch {
      /* 트리거가 이미 처리하므로 실패해도 무시 */
    }

    if (referralCode) {
      try {
        await completeSignupReferral(supabase);
        clearSignupReferral();
      } catch { /* 가입은 완료됨. 초대 페이지에서 발급 상태 확인 및 멱등 재시도 */ }
    }

    // GA4 sign_up — 이메일 가입 확정 시점 (OAuth 가입은 동의 페이지 완료 시 발화)
    trackSignUp("email", {
      marketingOptIn: agreements.marketing,
      isLegacyMember: isLegacyEmail,
    });

    saveSignupSuccessState({
      email: normalizedEmail,
      name: formValues.name.trim(),
      isVerified: true,
      requiresEmailConfirmation: false,
    });
    setToastState({
      message: "회원가입이 완료되었어요. 환영합니다!",
      tone: "success",
    });
    setIsSubmitting(false);
    navigate(returnPath ?? "/", { replace: true });
  };

  // 이메일에 6자리 인증코드 발송. user는 임시 생성됨(비번 없음).
  // 사용자는 인증 후 같은 화면에서 비번/이름/약관 등 나머지 입력 → "가입하기" → updateUser로 완성.
  const handleSendOtp = async () => {
    setCodeError("");

    if (!isSupabaseConfigured || !supabase) {
      setToastState({
        message: "인증코드를 보낼 수 없어요. 잠시 후 다시 시도해 주세요.",
        tone: "error",
      });
      return;
    }
    if (!normalizedEmail || !isValidEmailFormat(normalizedEmail)) {
      setFieldErrors((current) => ({
        ...current,
        email: !normalizedEmail ? "이메일을 입력해 주세요." : "유효한 이메일 형식인지 확인해 주세요.",
      }));
      return;
    }
    if (resendCooldown > 0 || verificationStatus === "sending") return;
    if (!isPhoneVerified) {
      setFieldErrors((current) => ({ ...current, phone: "휴대폰 인증을 먼저 완료해 주세요." }));
      document.getElementById("public-signup-phone")?.focus(); return;
    }

    // 재발송 여부는 상태를 바꾸기 전에 잡아둔다(아래에서 sending/sent로 덮이기 때문).
    const isResend = verificationStatus !== "idle";

    setVerificationStatus("sending");
    const { error } = await supabase.auth.signInWithOtp({
      email: normalizedEmail,
      options: { shouldCreateUser: true, data: { signup_phone_id: phoneProof.id, signup_phone_secret: phoneProof.secret } },
    });

    if (error) {
      // GA4 signup_otp_send — 발송 실패(레이트리밋 여부가 이탈 원인 판별의 핵심)
      trackEvent("signup_otp_send", {
        result: "fail",
        isResend,
        errorReason: /rate|limit|seconds/i.test(error.message ?? "") ? "rate_limit" : "other",
        errorMessage: error.message ?? "",
      });
      setVerificationStatus("idle");
      setCodeError(error.message || "인증코드 발송에 실패했어요. 잠시 후 다시 시도해 주세요.");
      return;
    }

    // GA4 signup_otp_send — 발송 성공. email_verify_complete와의 격차 = 코드 입력 이탈.
    trackEvent("signup_otp_send", { result: "ok", isResend });
    setPhoneProof((current) => (current ? { ...current, claimedEmail: normalizedEmail } : current));
    setVerificationStatus("sent");
    setVerifiedEmail("");
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    setToastState({
      message: "인증코드를 보냈어요. 메일함을 확인해 주세요.",
      tone: "success",
    });
  };

  // 6자리 코드 검증 → 인증 완료 + 세션 발급. 같은 화면에 머무름.
  const verifyCodeWithValue = async (codeValue) => {
    setCodeError("");
    if (!isSupabaseConfigured || !supabase) return;

    const normalizedCode = normalizeVerificationCode(codeValue);
    if (normalizedCode.length !== 6) return;
    if (verificationStatus === "verifying" || verificationStatus === "verified") return;

    setVerificationStatus("verifying");
    const { data: verifiedData, error } = await supabase.auth.verifyOtp({
      email: normalizedEmail,
      token: normalizedCode,
      type: "email",
    });

    if (error) {
      // GA4 email_verify_fail — 코드 만료/오입력 분포
      trackEvent("email_verify_fail", {
        context: "signup_inline",
        errorReason: /expired|token/i.test(error.message ?? "")
          ? "expired_or_invalid"
          : "other",
        errorMessage: error.message ?? "",
      });
      setVerificationStatus("sent");
      setCodeError(buildVerificationErrorMessage(error));
      return;
    }

    // GA4 email_verify_complete — 인라인 인증 성공(가입 활성화 지표)
    trackEmailVerified({ context: "signup_inline" });
    setVerificationStatus("verified");
    setVerifiedEmail(normalizedEmail);
    const verifiedAccess = await getPublicAccountAccessState(verifiedData.user);
    if (verifiedAccess.identity?.can_merge && verifiedAccess.identity?.status !== "verified") {
      navigate("/auth/merge", { replace: true }); return;
    }
    setCodeError("");
    setToastState({
      message: "이메일 인증이 완료되었어요. 나머지 정보를 입력해 주세요.",
      tone: "success",
    });
  };

  // 사용자가 코드 input에 paste/타이핑 → 6자리 채우면 자동 검증.
  const handleVerificationCodeChange = (event) => {
    const nextCode = normalizeVerificationCode(event.target.value);
    setVerificationCode(nextCode);
    setCodeError("");
    if (nextCode.length === 6 && verificationStatus !== "verifying" && verificationStatus !== "verified") {
      void verifyCodeWithValue(nextCode);
    }
  };

  // 이메일이 변경되면 인증 상태 리셋 (다른 이메일은 다시 받아야 함).
  useEffect(() => {
    const codeEmail = verifiedEmail || phoneProof?.claimedEmail;
    if (codeEmail && normalizedEmail !== codeEmail) {
      setVerificationStatus("idle");
      setVerificationCode("");
      setVerifiedEmail("");
      setCodeError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedEmail]);

  return (
    <>
      <PublicToastMessage
        message={toastState.message}
        onClose={() =>
          setToastState({
            message: "",
            tone: "info",
          })
        }
        tone={toastState.tone}
      />

      <main className="public-auth-route">
        <div className="public-auth-shell">
          <section aria-labelledby="public-signup-heading" className="public-auth-card public-auth-card--signup">
            <header className="public-auth-brand-lockup public-auth-brand-lockup--signup">
              <button
                aria-label="이전 페이지로 돌아가기"
                className="public-auth-back-link"
                onClick={() => {
                  // GA4 form_abandon — 가입 폼을 명시적으로 빠져나간 시점(어느 단계에서 포기했는지)
                  trackFormAbandon("signup", {
                    stage: verificationStatus,
                    uiAction: "back_button",
                  });

                  if (window.history.length > 1) {
                    navigate(-1);
                    return;
                  }

                  navigate("/login", { state: loginState });
                }}
                type="button"
              >
                <svg aria-hidden="true" className="public-auth-back-link__chevron" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8.3685 12L13.1162 3.03212L14.8838 3.9679L10.6315 12L14.8838 20.0321L13.1162 20.9679L8.3685 12Z" />
                </svg>
              </button>
              {/* 일성월심을 주문하다 온 사람에게는 나가는 링크를 두지 않는다. */}
              {orderPath ? (
                <span className="public-auth-brand">
                  <img alt="수북 SUBOOK" className="public-auth-brand__logo" src={brandLogoImage} />
                </span>
              ) : (
                <Link className="public-auth-brand" to="/">
                  <img alt="수북 SUBOOK" className="public-auth-brand__logo" src={brandLogoImage} />
                </Link>
              )}
              <p className="public-auth-brand-lockup__tagline">수능을 위한 가장 똑똑한 선택</p>
            </header>

            <div className="public-auth-card__heading">
              <h1 className="public-auth-card__title" id="public-signup-heading">
                {orderPath ? "가입하고 바로 구매하기" : "회원가입"}
              </h1>
            </div>

            <PublicOAuthButtons
              analyticsSurface="signup_page"
              contextLabel="회원가입"
              dividerLabel="이메일로 가입"
              dividerPosition={isEmailFormOpen ? "bottom" : "none"}
              hint="1초 만에 시작하기"
              isHero
              placement="top"
              redirectTo={`${window.location.origin}/auth/callback?next=${encodeURIComponent(returnPath ?? "/mypage")}`}
            >
              {isEmailFormOpen ? null : (
                <button
                  className="public-auth-social__button public-auth-social__button--email"
                  onClick={handleOpenEmailForm}
                  type="button"
                >
                  <span aria-hidden="true" className="public-auth-social__button-brand"><MailIcon size={20} /></span>
                  <span>이메일로 시작하기</span>
                </button>
              )}
            </PublicOAuthButtons>

            {referralCode ? <p className="public-auth-alert public-auth-alert--info">가입을 완료하면 나와 초대한 친구에게 각각 4,000원 쿠폰이 지급됩니다. 교재 3만원 이상 구매 시 사용할 수 있습니다.</p> : null}

            {hasSession && isAdminAccount ? (
              <div className="public-auth-alert public-auth-alert--info public-auth-alert--action">
                <span>운영자 세션이 연결되어 있습니다. 일반 회원가입은 회원 계정에서만 진행할 수 있습니다.</span>
                <button className="public-auth-inline-button" onClick={handleClearSession} type="button">
                  현재 세션 로그아웃
                </button>
              </div>
            ) : null}

            {pageAlert ? <div className="public-auth-alert public-auth-alert--error">{pageAlert}</div> : null}

            {isEmailFormOpen ? (
            <form className="public-auth-form-card" noValidate onSubmit={handleSubmit}>
              <SignupPhoneVerification
                disabled={verificationStatus === "verified" || isSubmitting}
                errorMessage={fieldErrors.phone}
                notice={isPhoneClaimedByOtherEmail ? "이메일을 바꾸면 휴대폰 인증을 다시 받아야 해요." : ""}
                onPhoneChange={handleChangeValue("phone")}
                onVerified={handlePhoneVerified}
                phone={formValues.phone}
                usedChallengeId={isPhoneClaimedByOtherEmail ? phoneProof.id : null}
                verified={isPhoneVerified}
              />

              <div className={`public-auth-field-row ${fieldErrors.email ? "is-error" : ""}`}>
                <label className="public-auth-field-row__label" htmlFor="public-signup-email">
                  이메일 <span className="public-auth-field-row__required">*</span>
                </label>
                <div className="public-auth-field-row__control public-auth-field-row__control--with-send">
                  <input
                    autoComplete="email"
                    className="public-auth-field-row__input"
                    id="public-signup-email"
                    onBlur={handleEmailBlur}
                    onChange={handleChangeValue("email")}
                    placeholder="example@email.com"
                    type="email"
                    value={formValues.email}
                  />
                  {/* 인증을 마치면 버튼을 거둔다(인증코드 칸이 완료를 표시). */}
                  {verificationStatus !== "verified" ? (
                    <button
                      className="public-auth-field-row__send"
                      disabled={!isEmailAvailable || verificationStatus === "sending" || verificationStatus === "verifying" || resendCooldown > 0}
                      onClick={handleSendOtp}
                      type="button"
                    >
                      {verificationStatus === "sending"
                        ? "보내는 중"
                        : resendCooldown > 0
                          ? `${resendCooldown}초`
                          : verificationStatus === "sent" || verificationStatus === "verifying"
                            ? "다시 받기"
                            : "인증코드 받기"}
                    </button>
                  ) : null}
                </div>
                {emailStatus.state === "duplicate" ? (
                  <p className="public-auth-inline-message public-auth-inline-message--error">
                    <span>{emailStatus.message}</span>
                    <Link
                      className="public-auth-inline-message__link"
                      onClick={() =>
                        // GA4 select_content — 중복 안내에서 로그인으로 되돌아간 회복률
                        trackSelectContent("auth_entry", "login", {
                          uiSurface: "signup_duplicate",
                        })
                      }
                      to="/login"
                      state={loginState}
                    >
                      로그인하기 <ArrowRightIcon size={13} />
                    </Link>
                  </p>
                ) : fieldErrors.email ? (
                  <p className="public-auth-inline-message public-auth-inline-message--error">{fieldErrors.email}</p>
                ) : emailStatus.message ? (
                  <>
                    <p
                      className={`public-auth-inline-message public-auth-inline-message--${
                        emailStatus.state === "available"
                          ? "success"
                          : emailStatus.state === "checking"
                            ? "info"
                            : "error"
                      }`}
                    >
                      {emailStatus.message}
                    </p>
                    {isLegacyEmail && emailStatus.state === "available" ? (
                      <p className="public-auth-inline-message public-auth-inline-message--info">
                        이전 수북(식스샵) 회원이시네요! 회원가입 완료 시 기존 배송지·연락처가 자동으로 연결돼요.
                      </p>
                    ) : null}
                  </>
                ) : null}
              </div>

              {/* 인증코드 row: '인증코드 받기' 누른 후 노출. 6자리 자동 검증. */}
              {(verificationStatus === "sent" || verificationStatus === "verifying" || verificationStatus === "verified" || codeError) ? (
                <div className={`public-auth-field-row ${codeError ? "is-error" : ""}`}>
                  <label className="public-auth-field-row__label" htmlFor="public-signup-verify-code">
                    인증코드 <span className="public-auth-field-row__required">*</span>
                  </label>
                  <div className="public-auth-field-row__control" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input
                      autoComplete="one-time-code"
                      className="public-auth-field-row__input"
                      disabled={verificationStatus === "verified"}
                      id="public-signup-verify-code"
                      inputMode="numeric"
                      maxLength={6}
                      onChange={handleVerificationCodeChange}
                      placeholder="이메일로 받은 6자리 숫자"
                      style={{ flex: 1, letterSpacing: verificationCode ? "0.3em" : "normal" }}
                      type="text"
                      value={verificationCode}
                    />
                    {verificationStatus === "verifying" ? (
                      <span aria-hidden="true" className="public-auth-spinner public-auth-spinner--button" />
                    ) : verificationStatus === "verified" ? (
                      <span aria-hidden="true" style={{ color: "var(--public-ds-success)" }}>
                        <CheckIcon size={16} />
                      </span>
                    ) : null}
                  </div>
                  {codeError ? (
                    <p className="public-auth-inline-message public-auth-inline-message--error">{codeError}</p>
                  ) : verificationStatus === "verified" ? (
                    <p className="public-auth-inline-message public-auth-inline-message--success">
                      이메일 인증이 완료되었어요. 나머지 정보를 입력해 주세요.
                    </p>
                  ) : verificationStatus === "sent" ? (
                    <p className="public-auth-inline-message public-auth-inline-message--info">
                      이메일로 보낸 6자리 코드를 입력하면 자동으로 확인돼요.
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className={`public-auth-field-row ${fieldErrors.password ? "is-error" : ""}`}>
                <label className="public-auth-field-row__label" htmlFor="public-signup-password">
                  비밀번호 <span className="public-auth-field-row__required">*</span>
                </label>
                <div className="public-auth-field-row__control public-auth-field-row__control--with-action">
                  <input
                    autoComplete="new-password"
                    className="public-auth-field-row__input"
                    id="public-signup-password"
                    onChange={handleChangeValue("password")}
                    placeholder="비밀번호를 입력해 주세요."
                    type={showPassword ? "text" : "password"}
                    value={formValues.password}
                  />
                  <button
                    aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"}
                    className="public-auth-field-row__toggle public-auth-field-row__toggle--icon"
                    onClick={() => setShowPassword((currentValue) => !currentValue)}
                    type="button"
                  >
                    <span aria-hidden="true">{showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}</span>
                    <span className="public-auth-sr-only">{showPassword ? "비밀번호 숨기기" : "비밀번호 보기"}</span>
                  </button>
                </div>
                <div
                  aria-live="polite"
                  className="public-password-strength"
                  role="status"
                >
                  <div className="public-password-strength__summary">
                    <span>비밀번호 강도</span>
                    <strong className={`public-password-strength__label is-${passwordStrength.tone}`}>
                      {passwordStrength.label}
                    </strong>
                  </div>
                  <div aria-hidden="true" className="public-password-strength__bar">
                    <span
                      className={`public-password-strength__fill is-${passwordStrength.tone}`}
                      style={{ width: `${(passwordStrength.satisfiedCount / passwordStrength.rules.length) * 100}%` }}
                    />
                  </div>
                  <div className="public-password-strength__rules">
                    {passwordStrength.rules.map((rule) => {
                      const tagLabel = rule.required ? "(필수)" : "(권장)";
                      const ariaLabel = `${rule.label} ${tagLabel} ${rule.satisfied ? "충족" : "미충족"}`;

                      return (
                        <span
                          aria-label={ariaLabel}
                          className={`public-password-strength__rule ${rule.satisfied ? "is-satisfied" : ""} ${
                            rule.required
                              ? "public-password-strength__rule--required"
                              : "public-password-strength__rule--recommended"
                          }`}
                          key={rule.key}
                        >
                          <span aria-hidden="true">{rule.satisfied ? <CheckIcon size={12} /> : "•"}</span>
                          <span>
                            {rule.label}{" "}
                            <span className="public-password-strength__rule-tag">{tagLabel}</span>
                          </span>
                        </span>
                      );
                    })}
                  </div>
                  {passwordStrength.hasDisallowedCharacters ? (
                    <p className="public-auth-inline-message public-auth-inline-message--error">
                      한글·공백은 사용할 수 없어요. 영문, 숫자, 특수문자만 입력해 주세요.
                    </p>
                  ) : null}
                </div>
                {fieldErrors.password ? (
                  <p className="public-auth-inline-message public-auth-inline-message--error">{fieldErrors.password}</p>
                ) : null}
              </div>

              <div className={`public-auth-field-row ${fieldErrors.passwordConfirm ? "is-error" : ""}`}>
                <label className="public-auth-field-row__label" htmlFor="public-signup-password-confirm">
                  비밀번호 확인 <span className="public-auth-field-row__required">*</span>
                </label>
                <div className="public-auth-field-row__control">
                  <input
                    autoComplete="new-password"
                    className="public-auth-field-row__input"
                    id="public-signup-password-confirm"
                    onChange={handleChangeValue("passwordConfirm")}
                    placeholder="비밀번호를 한 번 더 입력해 주세요."
                    type="password"
                    value={formValues.passwordConfirm}
                  />
                </div>
                {fieldErrors.passwordConfirm ? (
                  <p className="public-auth-inline-message public-auth-inline-message--error">
                    {fieldErrors.passwordConfirm}
                  </p>
                ) : formValues.passwordConfirm ? (
                  <p
                    className={`public-auth-inline-message public-auth-inline-message--${
                      isPasswordMatch ? "success" : "error"
                    }`}
                  >
                    {isPasswordMatch ? "비밀번호가 일치합니다." : "비밀번호가 일치하지 않습니다."}
                  </p>
                ) : null}
              </div>

              <div className={`public-auth-field-row ${fieldErrors.name ? "is-error" : ""}`}>
                <label className="public-auth-field-row__label" htmlFor="public-signup-name">
                  이름 <span className="public-auth-field-row__required">*</span>
                </label>
                <div className="public-auth-field-row__control">
                  <input
                    autoComplete="name"
                    className="public-auth-field-row__input"
                    id="public-signup-name"
                    onChange={handleChangeValue("name")}
                    placeholder="홍길동"
                    type="text"
                    value={formValues.name}
                  />
                </div>
                {fieldErrors.name ? (
                  <p className="public-auth-inline-message public-auth-inline-message--error">{fieldErrors.name}</p>
                ) : null}
              </div>


              <div className={`public-auth-agreement-box ${fieldErrors.agreements ? "is-error" : ""}`}>
                {/* 사업 정책: "전체 동의"는 마케팅(선택) 포함 일괄 처리. 라벨에 명시. */}
                <label className="public-auth-agreement-box__all">
                  <span className="public-auth-checkmark">
                    <input checked={isAllAgreed} onChange={handleToggleRequiredAgreements} type="checkbox" />
                    <span aria-hidden="true" className="public-auth-checkmark__indicator">
                      <CheckIcon size={14} />
                    </span>
                  </span>
                  <span>
                    약관 전체 동의
                    <span className="public-auth-agreement-box__all-hint"> (마케팅 정보 수신 포함)</span>
                  </span>
                </label>

                <div aria-hidden="true" className="public-auth-agreement-box__divider" />

                <div className="public-auth-agreement-box__list">
                  {agreementItems.filter((item) => item.required).map(renderAgreementRow)}
                </div>

                <div aria-hidden="true" className="public-auth-agreement-box__divider" />

                <div className="public-auth-agreement-box__list">
                  {agreementItems.filter((item) => !item.required).map(renderAgreementRow)}
                </div>
              </div>
              {fieldErrors.agreements ? (
                <p className="public-auth-inline-message public-auth-inline-message--error">{fieldErrors.agreements}</p>
              ) : null}

              <button
                className="public-auth-button public-auth-button--primary"
                disabled={isSubmitting || cannotSignupBecauseLoggedIn}
                type="submit"
              >
                {isSubmitting ? (
                  <>
                    <span aria-hidden="true" className="public-auth-spinner public-auth-spinner--button" />
                    <span>가입 중...</span>
                  </>
                ) : (
                  "가입하기"
                )}
              </button>
            </form>
            ) : null}

            <div className="public-auth-link-row public-auth-signup-login">
              <span>이미 수북 회원이신가요?</span>
              <Link className="public-auth-link-row__link" to="/login" state={loginState}>
                로그인
              </Link>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}

export default PublicSignupPage;
