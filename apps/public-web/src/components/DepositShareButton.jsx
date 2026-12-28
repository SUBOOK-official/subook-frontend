import { useEffect, useState } from "react";
import { trackEvent } from "../lib/analytics";
import { isSubookApp } from "../lib/appBridge";
import { buildDepositShareText, canOpenShareSheet, copyDepositInfo, sendDepositInfo } from "../lib/depositShare";
import { KAKAO_TEXT_LIMIT, loadKakaoShare, sendKakaoText } from "../lib/kakaoShare";
import { CopyIcon, ShareIcon } from "./icons";
import { KakaoBrandIcon } from "./PublicOAuthButtons";
import "./DepositShareButton.css";

const NOTICES = {
  copied: "복사했어요. 카카오톡이나 문자에 붙여 넣어 보내 주세요.",
  failed: "보내지 못했어요. 위 계좌 정보를 복사해 보내 주세요.",
};

// 입금 대기 주문의 계좌·금액·입금자명을 한 번에 부모님께 보낸다. 상품을 가리지 않는다.
export default function DepositShareButton({ order, surface }) {
  const [result, setResult] = useState("");
  const [isKakaoReady, setIsKakaoReady] = useState(false);
  const [hasShareSheet] = useState(canOpenShareSheet);

  useEffect(() => {
    // 앱 안에서는 카카오톡 실행을 아직 실기기로 확인하지 않아 공유 창·복사만 쓴다.
    if (isSubookApp()) return undefined;
    let active = true;
    loadKakaoShare().then((ready) => {
      if (active) setIsKakaoReady(ready);
    });
    return () => {
      active = false;
    };
  }, []);

  const finish = (next) => {
    setResult(next);
    // GA4 — 결과와 위치만 보낸다. 계좌·금액·이름은 보내지 않는다.
    trackEvent("deposit_share", { result: next, uiSurface: surface });
  };
  const handleSend = async () => {
    if (isKakaoReady && sendKakaoText(buildDepositShareText(order, { maxLength: KAKAO_TEXT_LIMIT, withUrl: false }))) {
      finish("kakao");
      return;
    }
    finish(await sendDepositInfo(buildDepositShareText(order)));
  };
  const handleCopy = async () => finish(await copyDepositInfo(buildDepositShareText(order)));

  return (
    <div className="deposit-share">
      <button
        className={`deposit-share__button${isKakaoReady ? " deposit-share__button--kakao" : ""}`}
        onClick={handleSend}
        type="button"
      >
        {isKakaoReady ? <KakaoBrandIcon size={20} /> : <ShareIcon size={18} />}
        {isKakaoReady ? "부모님께 카카오톡으로 보내기" : "부모님께 결제 정보 보내기"}
      </button>
      {isKakaoReady || hasShareSheet ? (
        <button className="deposit-share__button deposit-share__button--copy" onClick={handleCopy} type="button">
          <CopyIcon size={18} />
          결제 정보 복사하기
        </button>
      ) : null}
      <p className="deposit-share__notice" role="status">{NOTICES[result] ?? ""}</p>
    </div>
  );
}
