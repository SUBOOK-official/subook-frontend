// 무통장입금 주문의 입금 정보를 부모님 등 대신 입금할 분께 보내는 문장과 전송 방법.
import { formatCurrency } from "../../../../packages/shared-domain/src/format.js";
import { BANK_ACCOUNT, BANK_HOLDER, BANK_NAME, PAYMENT_DEADLINE_HOURS, buildDepositorName } from "./paymentBankInfo.js";

export function getDepositDeadline(createdAt) {
  const created = createdAt ? new Date(createdAt).getTime() : NaN;
  return Number.isFinite(created) ? new Date(created + PAYMENT_DEADLINE_HOURS * 60 * 60 * 1000) : null;
}

const deadlineFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit",
});

// maxLength를 넘으면 상품명을 줄인다. 계좌·금액·입금자명은 줄이지 않는다.
export function buildDepositShareText(order, { maxLength = Infinity, withUrl = true } = {}) {
  const { itemTitles = [], totalAmount, recipientName, orderNumber, createdAt } = order;
  const titles = itemTitles.filter(Boolean);
  const deadline = getDepositDeadline(createdAt);
  const depositorName = buildDepositorName(recipientName, orderNumber);
  const compose = (title) => [
    "[수북] 교재 입금 부탁드려요",
    "",
    title ? `주문: ${title}${titles.length > 1 ? ` 외 ${titles.length - 1}건` : ""}` : null,
    `금액: ${formatCurrency(totalAmount)}`,
    `계좌: ${BANK_NAME} ${BANK_ACCOUNT} (예금주 ${BANK_HOLDER})`,
    depositorName ? `입금자명: ${depositorName}` : null,
    deadline ? `기한: ${deadlineFormat.format(deadline)}까지` : `기한: 주문 후 ${PAYMENT_DEADLINE_HOURS}시간 이내`,
    "",
    depositorName ? "입금자명을 그대로 적어야 입금이 바로 확인돼요." : null,
    withUrl ? "https://subook.kr" : null,
  ].filter((line) => line !== null).join("\n");
  const title = titles[0] ?? "";
  const full = compose(title);
  const over = full.length - maxLength;
  if (over <= 0) return full;
  const kept = title.slice(0, Math.max(0, title.length - over - 1)).trimEnd();
  return compose(kept ? `${kept}…` : "");
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  // 앱 안 웹 화면·오래된 브라우저
  const area = document.createElement("textarea");
  area.value = text;
  document.body.appendChild(area);
  area.select();
  const copied = document.execCommand("copy");
  area.remove();
  if (!copied) throw new Error("copy failed");
}

export function canOpenShareSheet() {
  return Boolean(typeof navigator !== "undefined" && navigator.share && window.matchMedia?.("(pointer: coarse)").matches);
}

export async function copyDepositInfo(text) {
  try {
    await copyText(text);
    return "copied";
  } catch {
    return "failed";
  }
}

// 휴대폰은 공유 창(카카오톡·문자)을 열고, PC나 공유 창이 없는 앱 안 브라우저는 문장을 복사한다.
export async function sendDepositInfo(text) {
  if (canOpenShareSheet()) {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") return "cancelled";
    }
  }
  return copyDepositInfo(text);
}
