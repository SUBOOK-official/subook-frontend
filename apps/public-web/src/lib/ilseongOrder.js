export const setOriginalPrice = 784000;
export const setPrice = 259000;
export const optionPrice = 15000;

export const won = (price) => `${price.toLocaleString("ko-KR")}원`;

// 회원가입과 소셜 로그인 이후에도 수량과 선택 옵션만 복원한다.
export function ilseongOrderPath(quantity, workbook) {
  return `/order?ilseong=${quantity}&workbook=${workbook ? 1 : 0}`;
}

export function parseIlseongOrder(path) {
  const match = typeof path === "string" && /^\/order\?ilseong=([1-9]\d?)&workbook=([01])$/.exec(path);
  return match ? { quantity: Number(match[1]), workbook: match[2] === "1" } : null;
}

// 상품 등록 전 주문서 표시 전용. 실제 주문에 쓰는 bookId와 productId는 부여하지 않는다.
export function ilseongPreviewItems({ quantity, workbook }) {
  const items = [{
    title: "일성월심 8주 패키지",
    optionLabel: "학습지 · 영어 VOCA · 학습 굿즈 · 수북 APP",
    coverImageUrl: new URL("../assets/ilseong-wolsim/order-workbooks.webp", import.meta.url).href,
    originalPrice: setOriginalPrice,
    price: setPrice,
    quantity,
  }];
  if (workbook) {
    items.push({
      title: "수학 도착편 워크북",
      optionLabel: "추가 구성",
      coverImageUrl: new URL("../assets/ilseong-wolsim/preview/arrival.webp", import.meta.url).href,
      price: optionPrice,
      quantity,
    });
  }
  return items;
}
