import { SUBOOK_APP_UA_TOKEN } from "../../../../packages/shared-domain/src/appBridge.js";

export const META_PIXEL_ID = "27962792746720705";
// 일성월심 광고 계정 전용 데이터 세트(일성월심_웹, 비즈니스 2074206039938552).
// 방문 기록은 전 페이지에서 보내고, 조회·결제 이벤트는 일성월심 상품일 때만 보낸다(analytics.js).
export const ILSEONG_META_PIXEL_ID = "1648318823270330";

// 운영 주소에서만 실행한다. preview 빌드는 PROD여도 vercel.app 주소이므로 제외된다.
// 수북 앱 안 웹 화면에서는 실행하지 않는다. Apple은 앱 기능으로 쓰는 웹 화면의 광고 추적도
// 앱 추적 동의(ATT) 대상으로 보므로, 동의 창을 붙이기 전까지는 앱에서 픽셀을 끈다.
export function isMetaTrackingAllowed(location = globalThis.window?.location, navigator = globalThis.navigator) {
  return location?.origin === "https://subook.kr"
    && navigator?.globalPrivacyControl !== true
    && !String(navigator?.userAgent ?? "").includes(SUBOOK_APP_UA_TOKEN);
}

// ── 회원 매칭(수동 고급 매칭) ────────────────────────────────────────────────
// 마케팅에 동의한 회원이 로그인해 있으면 이메일·전화번호의 SHA-256 해시를 모든 픽셀 이벤트에
// 함께 보낸다. 원문은 픽셀에 넘기지 않는다. 대상과 정규화 규칙은 서버 구매 이벤트와 같다
// (backend/supabase/META_PURCHASE_TRACKING.md, meta_enqueue_purchase).
// https://developers.facebook.com/documentation/meta-pixel/advanced/advanced-matching
//
// 시작 시각 하나로 전송과 개인정보처리방침 문구가 같이 켜진다. null이면 둘 다 꺼진다.
// 처리방침 제13조에 따라 공지사항에 올린 날부터 7일이 지난 시각만 넣는다.
export const META_MEMBER_MATCHING_STARTS_AT = null;

// 로그인한 회원의 정보를 기다리느라 SDK 로드를 늦추는 최대 시간.
const MEMBER_WAIT_MS = 2000;

let startSdk = null; // SDK를 아직 부르지 않은 동안에만 있다.
let attachedMemberKey = null;
let isPausedUntilReload = false;
let memberRevision = 0;

export function isMetaMemberMatchingActive(startsAt = META_MEMBER_MATCHING_STARTS_AT, now = Date.now()) {
  const start = Date.parse(startsAt ?? "");
  return Number.isFinite(start) && now >= start;
}

// 처리방침에 적을 시작일. 예: "2027년 1월 6일부터는"
export function formatMetaMemberMatchingStart(startsAt = META_MEMBER_MATCHING_STARTS_AT) {
  const start = Date.parse(startsAt ?? "");
  if (!Number.isFinite(start)) return null;
  const date = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric",
  }).format(start);
  return `${date}부터는`;
}

async function sha256Hex(value, crypto) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function hashMetaMember({ email, phone } = {}, crypto = globalThis.crypto) {
  const result = {};
  const normalizedEmail = String(email ?? "").trim().toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) result.em = await sha256Hex(normalizedEmail, crypto);
  // Meta는 국가번호를 포함한 숫자만 받는다. 010-1234-5678 → 821012345678
  const normalizedPhone = String(phone ?? "").replace(/\D/g, "").replace(/^0(?=1[016789]\d{7,8}$)/, "82");
  if (/^821[016789]\d{7,8}$/.test(normalizedPhone)) result.ph = await sha256Hex(normalizedPhone, crypto);
  return Object.keys(result).length > 0 ? result : null;
}

function attachMember(fbq, userData) {
  if (fbq.callMethod) {
    // SDK가 이미 실행된 뒤(사이트 안에서 로그인). 비어 있던 회원 정보만 채워진다.
    for (const pixelId of [META_PIXEL_ID, ILSEONG_META_PIXEL_ID]) fbq("init", pixelId, userData);
    return;
  }
  // 아직 실행 전이면 대기 중인 init에 실어, 첫 방문 기록부터 함께 보낸다.
  fbq.queue.forEach((args, index) => {
    if (args[0] === "init") fbq.queue[index] = ["init", args[1], userData];
  });
}

// member: 마케팅에 동의한 로그인 회원의 { email, phone }. 그 밖에는 null.
export async function syncMetaMember(member, { window: browserWindow = globalThis.window, startsAt, now } = {}) {
  const fbq = browserWindow?.fbq;
  if (typeof fbq !== "function" || isPausedUntilReload) return;
  const revision = ++memberRevision;
  let userData = null;
  if (member && isMetaMemberMatchingActive(startsAt, now)) {
    userData = await hashMetaMember(member, browserWindow.crypto).catch(() => null);
    if (revision !== memberRevision || isPausedUntilReload) return;
  }
  const memberKey = userData ? JSON.stringify(userData) : null;
  if (memberKey !== attachedMemberKey) {
    if (attachedMemberKey) {
      // 로그아웃·동의 철회·계정 전환. SDK에는 실은 정보를 지우는 방법이 없어서,
      // 이전 회원의 해시가 더 나가지 않게 새로고침 전까지 픽셀 전송 자체를 멈춘다.
      // https://developers.facebook.com/documentation/meta-pixel/implementation/gdpr
      isPausedUntilReload = true;
      fbq("consent", "revoke");
      return;
    }
    attachMember(fbq, userData);
    attachedMemberKey = memberKey;
  }
  startSdk?.();
}

export function installMetaPixel({
  production,
  waitForMember = false,
  window: browserWindow = globalThis.window,
  document = globalThis.document,
} = {}) {
  if (!production || !isMetaTrackingAllowed(browserWindow?.location, browserWindow?.navigator) || !document) return false;
  if (browserWindow.fbq) return false;
  const fbq = function () {
    if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
    else fbq.queue.push(arguments);
  };
  browserWindow.fbq = fbq;
  if (!browserWindow._fbq) browserWindow._fbq = fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  startSdk = () => {
    startSdk = null;
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(script);
  };
  fbq("init", META_PIXEL_ID);
  fbq("init", ILSEONG_META_PIXEL_ID);
  // track은 초기화한 픽셀 모두에 보낸다. 방문 기록만 이렇게 보내고, 나머지 이벤트는
  // analytics.js가 trackSingle로 받을 픽셀을 지정한다.
  // https://developers.facebook.com/documentation/meta-pixel/advanced
  // 이후 SPA 이동은 Meta SDK가 자동 수집한다. 라우트별 PageView를 추가하지 않는다.
  fbq("track", "PageView");
  // 로그인 세션이 있으면 회원 확인이 끝난 뒤(syncMetaMember) SDK를 불러 첫 이벤트에도 해시를 싣는다.
  if (waitForMember) setTimeout(() => startSdk?.(), MEMBER_WAIT_MS);
  else startSdk();
  return true;
}

export function readMetaCheckoutCookies(cookie = globalThis.document?.cookie ?? "") {
  const result = { fbp: null, fbc: null };
  for (const part of cookie.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name !== "_fbp" && name !== "_fbc") continue;
    try {
      const value = decodeURIComponent(rest.join("="));
      // 실제 발급된 쿠키만 전달한다. 없는 광고 클릭 ID를 만들지 않는다.
      if (/^fb\.\d+\.\d{13}\.[A-Za-z0-9_-]{1,450}$/.test(value)) result[name.slice(1)] = value;
    } catch { /* 잘못된 쿠키는 제외한다. */ }
  }
  return result;
}
