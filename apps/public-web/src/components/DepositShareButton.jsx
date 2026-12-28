import { useState } from "react";
import { trackEvent } from "../lib/analytics";
import { buildDepositShareText, sendDepositInfo } from "../lib/depositShare";
import { ShareIcon } from "./icons";
import "./DepositShareButton.css";

const NOTICES = {
  copied: "복사했어요. 카카오톡이나 문자에 붙여 넣어 보내 주세요.",
  failed: "보내지 못했어요. 위 계좌 정보를 복사해 보내 주세요.",
};

// 입금 대기 주문의 계좌·금액·입금자명을 한 번에 부모님께 보낸다. 상품을 가리지 않는다.
export default function DepositShareButton({ order, surface }) {
  const [result, setResult] = useState("");
  const handleClick = async () => {
    const next = await sendDepositInfo(buildDepositShareText(order));
    setResult(next);
    // GA4 — 결과와 위치만 보낸다. 계좌·금액·이름은 보내지 않는다.
    trackEvent("deposit_share", { result: next, uiSurface: surface });
  };
  return (
    <div className="deposit-share">
      <button className="deposit-share__button" onClick={handleClick} type="button">
        <ShareIcon size={18} />
        부모님께 결제 정보 보내기
      </button>
      <p className="deposit-share__notice" role="status">{NOTICES[result] ?? ""}</p>
    </div>
  );
}
