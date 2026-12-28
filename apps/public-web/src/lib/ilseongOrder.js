// 일성월심 전용 페이지·주문서·홈 배너가 함께 쓰는 판매 정보와 주문 경로.
// 가격·재고·판매 상태는 서버(get_ilseong_package_offer)가 정한다. 아래 금액은 판매 정보를 읽기 전과
// 판매 전 화면에 쓰는 표시값이다.
export const setOriginalPrice = 784000;
export const setPrice = 259000;
export const optionPrice = 15000;

export const ILSEONG_ORDER_SECTION = "/ilseong-wolsim#order";

// 배너·전용 페이지에 적힌 행사 기간(12.27 - 1.05)의 끝
const SALE_ENDS_AT = Date.parse("2027-01-06T00:00:00+09:00");
export const isSalePeriod = (now = Date.now()) => now < SALE_ENDS_AT;

export const won = (price) => `${price.toLocaleString("ko-KR")}원`;

// 회원가입과 소셜 로그인 이후에도 수량과 선택 옵션만 복원한다.
export function ilseongOrderPath(quantity, workbook) {
  return `/order?ilseong=${quantity}&workbook=${workbook ? 1 : 0}`;
}

export function parseIlseongOrder(path) {
  const match = typeof path === "string" && /^\/order\?ilseong=([1-9]\d?)&workbook=([01])$/.exec(path);
  return match ? { quantity: Number(match[1]), workbook: match[2] === "1" } : null;
}

const STATES = ["on_sale", "sold_out", "scheduled", "closed", "preview"];

function toOption(row) {
  const bookId = Number(row?.book_id);
  const price = Number(row?.price);
  if (!Number.isInteger(bookId) || bookId <= 0 || !(price > 0)) return null;
  return {
    label: String(row.option ?? "").trim(),
    bookId,
    price,
    originalPrice: Number(row.original_price) || null,
    stock: Math.max(0, Math.trunc(Number(row.stock)) || 0),
  };
}

/**
 * 서버의 판매 정보를 화면용으로 정리한다. 알 수 없는 응답이면 null.
 * base = 기본 세트, workbook = 도착편 워크북을 더한 구성(재고가 따로다). 다 팔린 구성은 null.
 * preview는 공개 전 시험 구매 회원에게만 온다.
 */
export function parseIlseongOffer(data) {
  if (!data || !STATES.includes(data.state)) return null;
  const options = (Array.isArray(data.options) ? data.options : []).map(toOption).filter(Boolean);
  const opensAt = Date.parse(data.opens_at ?? "");
  const shippingFee = Number(data.shipping_fee);
  return {
    state: data.state,
    canOrder: data.state === "on_sale" || data.state === "preview",
    productId: Number(data.product_id) || null,
    title: String(data.title ?? "").trim() || "일성월심 8주 패키지",
    opensAt: Number.isFinite(opensAt) ? opensAt : null,
    shippingFee: Number.isFinite(shippingFee) && data.shipping_fee !== null ? shippingFee : null,
    base: options.find(({ label, stock }) => !label && stock > 0) ?? null,
    workbook: options.find(({ label, stock }) => label && stock > 0) ?? null,
  };
}

// 주문서 한 줄. 고른 구성이 없거나 남은 세트보다 많이 골랐으면 item 없이 남은 수량만 돌려준다.
export function ilseongOrderItem(offer, { quantity, workbook }) {
  const option = offer?.canOrder ? (workbook ? offer.workbook : offer.base) : null;
  const stock = option?.stock ?? 0;
  if (quantity > stock) return { stock, item: null };
  return {
    stock,
    item: {
      bookId: option.bookId,
      productId: offer.productId,
      title: offer.title,
      optionLabel: option.label || "기본 세트",
      coverImageUrl: new URL("../assets/ilseong-wolsim/order-workbooks.webp", import.meta.url).href,
      originalPrice: option.originalPrice,
      price: option.price,
      quantity,
    },
  };
}

// 한 세트가 재고 한 줄이라 서버에는 세트 수만큼 나눠 보낸다. 같은 번호를 반복하면 서버가 남은 세트로 배정한다.
export function ilseongOrderLines(items) {
  const bookIds = items.flatMap(({ bookId, quantity }) => Array(quantity).fill(bookId));
  return { bookIds, quantities: bookIds.map(() => 1) };
}

// 오픈 시각 표시. 예: "12월 28일 오전 10시", "12월 28일 오전 10시 30분"
export function formatOpensAt(time) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hour12: true,
  }).formatToParts(new Date(time)).map(({ type, value }) => [type, value]));
  const minute = Number(parts.minute);
  return `${parts.month}월 ${parts.day}일 ${parts.dayPeriod} ${parts.hour}시${minute ? ` ${minute}분` : ""}`;
}

// 지금 살 수 없는 이유. 살 수 있거나 판매 정보를 아직 못 읽었으면 null(주문서가 다시 확인한다)
export function offerClosedLabel(offer) {
  if (!offer || offer.canOrder) return null;
  if (offer.state === "scheduled" && offer.opensAt) return `${formatOpensAt(offer.opensAt)} 오픈`;
  return offer.state === "sold_out" ? "품절되었어요" : "지금은 구매할 수 없어요";
}

// 카드 결제가 끝나지 않고 돌아왔을 때 같은 주문서로 다시 보낸다(결제창이 페이지를 통째로 옮겨 상태가 사라진다).
const RETRY_KEY = "subook:ilseong-order-path";

export function rememberIlseongOrder(path, storage = globalThis.sessionStorage) {
  try {
    if (parseIlseongOrder(path)) storage.setItem(RETRY_KEY, path);
    else storage.removeItem(RETRY_KEY);
  } catch { /* 저장할 수 없으면 장바구니로 돌아간다 */ }
}

export function recallIlseongOrder(storage = globalThis.sessionStorage) {
  try {
    const path = storage.getItem(RETRY_KEY);
    return parseIlseongOrder(path) ? path : null;
  } catch {
    return null;
  }
}
