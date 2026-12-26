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

export function installMetaPixel({ production, window: browserWindow = globalThis.window, document = globalThis.document } = {}) {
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
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  fbq("init", META_PIXEL_ID);
  fbq("init", ILSEONG_META_PIXEL_ID);
  // track은 초기화한 픽셀 모두에 보낸다. 방문 기록만 이렇게 보내고, 나머지 이벤트는
  // analytics.js가 trackSingle로 받을 픽셀을 지정한다.
  // https://developers.facebook.com/documentation/meta-pixel/advanced
  // 이후 SPA 이동은 Meta SDK가 자동 수집한다. 라우트별 PageView를 추가하지 않는다.
  fbq("track", "PageView");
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
