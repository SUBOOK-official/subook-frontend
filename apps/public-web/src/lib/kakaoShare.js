// 카카오톡 공유 — 버튼을 누르면 카카오톡 받는 사람 고르기 창이 바로 열린다.
// https://developers.kakao.com/docs/ko/kakaotalk-share/js-link
//
// JavaScript 키는 브라우저에 공개되는 값이고, 카카오에 등록한 도메인에서만 동작한다.
// 비우면 카카오톡 버튼이 꺼진다. 사이트 주소가 바뀌면 카카오디벨로퍼스 수북 앱의 두 곳에 새 주소를 등록할 것:
//   [앱] > [플랫폼 키] > [JavaScript 키] > JavaScript SDK 도메인
//   [앱] > [제품 링크 관리] > [웹 도메인]
export const KAKAO_JAVASCRIPT_KEY = "d4bc3ac04f45a2eabdfd3adce5ac20e3";

const SDK_URL = "https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js";
const SDK_INTEGRITY = "sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj";
const SITE_URL = "https://subook.kr";

// 기본 텍스트 메시지의 글자 수 한도
export const KAKAO_TEXT_LIMIT = 200;

let sdkPromise = null;

// PC는 새 창으로 열려서 누른 순간 바로 보내야 막히지 않는다. 버튼이 보일 때 미리 불러 둔다.
export function loadKakaoShare(key = KAKAO_JAVASCRIPT_KEY) {
  if (!key || typeof document === "undefined") return Promise.resolve(false);
  sdkPromise ??= new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.integrity = SDK_INTEGRITY;
    script.crossOrigin = "anonymous";
    script.async = true;
    script.onload = () => {
      try {
        if (!window.Kakao.isInitialized()) window.Kakao.init(key);
        resolve(true);
      } catch {
        resolve(false);
      }
    };
    script.onerror = () => {
      script.remove();
      sdkPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });
  return sdkPromise;
}

export function sendKakaoText(text) {
  try {
    window.Kakao.Share.sendDefault({
      objectType: "text",
      text,
      link: { mobileWebUrl: SITE_URL, webUrl: SITE_URL },
      buttonTitle: "수북 바로가기",
    });
    return true;
  } catch {
    return false;
  }
}
