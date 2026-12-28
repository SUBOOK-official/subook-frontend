import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ILSEONG_SHIPPING_FEE } from "@shared-domain/shipping";
import arrival from "../../assets/ilseong-wolsim/preview/arrival.webp";
import { ArrowRightIcon, SearchIcon } from "../../components/icons";
import { trackEvent, trackIlseongBuyClick } from "../../lib/analytics";
import {
  formatOpensAt, ilseongOrderPath, isSalePeriod, optionPrice, setOriginalPrice, setPrice, won,
} from "../../lib/ilseongOrder";
import DetailDialog from "./DetailDialog";
import { packagePhoto } from "./packagePhoto";
import PhotoFrame from "./PhotoFrame";
import SectionTitle from "./SectionTitle";
import { subjects } from "./subjects";
import { useEntranceRef } from "./useEntranceRef";
import { useInViewOnce } from "../../lib/useInViewOnce";
import "./OrderSection.css";

const discount = Math.round((1 - setPrice / setOriginalPrice) * 100);

export function SalePeriod() {
  if (!isSalePeriod()) return null;
  return (
    <p className="ilseong-sale__period">
      <span>12.27 - 1.05</span> <strong>단 10일만!</strong>
    </p>
  );
}

export function DiscountBadge({ decorative = false }) {
  return (
    <span className="ilseong-discount-badge" role="img" aria-label={`${discount}% 할인`} aria-hidden={decorative}>
      <span className="ilseong-discount-badge__rate"><span>{discount}</span>%</span>
      <span>SALE</span>
    </span>
  );
}

// 지금 살 수 없는 이유. 살 수 있거나 판매 정보를 아직 못 읽었으면 null(주문서가 다시 확인한다)
export function offerClosedLabel(offer) {
  if (!offer || offer.canOrder) return null;
  if (offer.state === "scheduled" && offer.opensAt) return `${formatOpensAt(offer.opensAt)} 오픈`;
  return offer.state === "sold_out" ? "품절되었어요" : "지금은 구매할 수 없어요";
}

function OrderDialog({ offer, onClose }) {
  const navigate = useNavigate();
  const [wanted, setWanted] = useState(1);
  // 유료 추가 구성은 구매자가 직접 고른다(전자상거래법 제21조의2 제1항 제2호: 추가 구매 항목을 미리 선택해 두지 않는다)
  const [extraWanted, setExtraWanted] = useState(false);
  const [showWorkbook, setShowWorkbook] = useState(false);

  // 두 구성은 재고가 따로다. 한쪽이 다 팔리면 남은 구성만 고를 수 있다
  const soldOut = { base: Boolean(offer) && !offer.base, workbook: Boolean(offer) && !offer.workbook };
  const extra = soldOut.base || (extraWanted && !soldOut.workbook);
  const basePrice = offer?.base?.price ?? setPrice;
  const extraPrice = offer?.workbook ? offer.workbook.price - basePrice : optionPrice;
  const max = Math.min(99, (extra ? offer?.workbook : offer?.base)?.stock ?? 99);
  const quantity = Math.min(wanted, max);
  const total = (basePrice + (extra ? extraPrice : 0)) * quantity;
  const itemId = offer?.productId;

  function changeQuantity(next) {
    setWanted(next);
    trackEvent("quantity_change", {
      itemId: itemId && String(itemId),
      direction: next > quantity ? "increase" : "decrease",
      quantityAfter: next,
      maxQuantity: max,
      uiSurface: "ilseong_order_dialog",
    });
  }

  return (
    <DetailDialog name="ilseong_order" surface="ilseong_order" title="일성월심 8주 패키지" onClose={onClose}>
      <div className="ilseong-inquiry">
        <div className="ilseong-inquiry__row">
          <strong>기본 세트</strong>
          <strong>{won(basePrice)}</strong>
        </div>
        <p>학습지 32권 · 영단어장 1권<br />학습 굿즈 10종 · PDF · 전용 앱</p>
        <div className="ilseong-inquiry__option">
          <label>
            <input
              type="checkbox"
              aria-describedby="ilseong-workbook-price"
              checked={extra}
              disabled={soldOut.base || soldOut.workbook}
              onChange={({ target: { checked } }) => {
                setExtraWanted(checked);
                trackEvent("product_option_select", {
                  itemId: itemId && String(itemId),
                  optionLabel: "수학 도착편 워크북",
                  uiAction: checked ? "select" : "deselect",
                  uiSurface: "ilseong_order_dialog",
                });
              }}
            />
            수학 도착편 워크북 추가
          </label>
          <button
            type="button"
            aria-label="수학 도착편 워크북 자세히 보기"
            aria-haspopup="dialog"
            onClick={() => setShowWorkbook(true)}
          >
            <SearchIcon size={18} />
          </button>
          <strong id="ilseong-workbook-price">{soldOut.workbook ? "품절" : `+${won(extraPrice)}`}</strong>
        </div>
        {soldOut.base && <p className="ilseong-inquiry__note">워크북을 추가한 구성만 남아 있어요.</p>}
        <div className="ilseong-inquiry__row">
          <span>수량{max < 99 && quantity === max && <small> · 남은 수량 {max}세트</small>}</span>
          <div className="ilseong-inquiry__quantity">
            <button aria-label="수량 줄이기" disabled={quantity === 1} onClick={() => changeQuantity(quantity - 1)} type="button">−</button>
            <output>{quantity}</output>
            <button aria-label="수량 늘리기" disabled={quantity >= max} onClick={() => changeQuantity(quantity + 1)} type="button">+</button>
          </div>
        </div>
        <div className="ilseong-inquiry__row ilseong-inquiry__total">
          상품 합계
          <strong aria-live="polite">{won(total)}</strong>
        </div>
        <div className="ilseong-inquiry__row ilseong-inquiry__shipping">
          <span>배송비</span>
          <span>{won(offer?.shippingFee ?? ILSEONG_SHIPPING_FEE)}</span>
        </div>
        <button
          className="ilseong-action"
          onClick={() => {
            trackIlseongBuyClick({
              productId: itemId,
              // 주문서(begin_checkout)의 옵션 이름과 같은 말을 쓴다
              optionLabel: extra ? offer?.workbook?.label ?? "수학 도착편 워크북 포함" : "기본 세트",
              quantity,
              value: total,
            });
            navigate(ilseongOrderPath(quantity, extra));
          }}
          type="button"
        >
          구매하기
        </button>
      </div>
      {showWorkbook && (
        <DetailDialog
          name="ilseong_workbook"
          surface="ilseong_order_dialog"
          title="수학 도착편 워크북"
          onClose={() => setShowWorkbook(false)}
        >
          <div className="ilseong-workbook">
            <img src={arrival} alt="수학 도착편 워크북 표지" />
            <strong>{subjects.arrival.title}</strong>
            <p>{subjects.arrival.description}</p>
          </div>
        </DetailDialog>
      )}
    </DetailDialog>
  );
}

export default function OrderSection({ offer }) {
  const [open, setOpen] = useState(false);
  const closedLabel = offerClosedLabel(offer);
  const offerRef = useEntranceRef();
  const actionRef = useRef(null);
  useInViewOnce(actionRef, () => trackEvent("product_soldout_view", {
    itemId: offer.productId && String(offer.productId),
    soldoutType: `ilseong_${offer.state}`,
    value: setPrice,
  }), { enabled: Boolean(closedLabel) });
  return (
    <section aria-labelledby="order-title" className="ilseong-section ilseong-order" id="order">
      <SectionTitle label="2028 수능 스타트 SET" id="order-title">
        일성월심 학습지
      </SectionTitle>
      <div className="ilseong-order__card">
        <PhotoFrame className="ilseong-order__photo">
          <img {...packagePhoto} loading="lazy" />
        </PhotoFrame>
        <ul aria-label="일성월심 8주 패키지 구성과 혜택" className="ilseong-order__items">
          <li>
            일성월심 8주 학습지 32권
            <p>국어, 수학 출발편, 통합사회, 통합과학 각 8권</p>
          </li>
          <li>영어 VOCA 1권 (1,200단어)</li>
          <li>권별 정답과 해설</li>
          <li>학습지 PDF</li>
          <li>
            수북 APP
            <p>PDF 필기, 학습 캘린더, 과목별 알람, TA 질문 게시판</p>
          </li>
          <li>
            학습 굿즈 10종
            <p>
              뽀모도로 타이머, 풀이·오답용 노트 2종, 2027 다이어리, 필통, 빨간 색연필,
              스티커 2종, 스티커판, 떡메모지 3종, 부적 포토카드 3종, 고전문학 브로마이드(B4)
            </p>
          </li>
          <li>
            연세대 선배와의 1:1 멘토링 (선착순 100명)
            <p>겨울방학 시간표부터 맞춤 진로 상담까지</p>
          </li>
        </ul>
        <div className="ilseong-order__offer" ref={offerRef}>
          <SalePeriod />
          <div className="ilseong-order__price">
            <DiscountBadge decorative />
            <div className="ilseong-order__pricing">
              <span className="ilseong-order__discount">{discount}% 할인</span>
              <s>
                {won(setOriginalPrice)}
                <svg aria-hidden="true" viewBox="0 0 280 100" preserveAspectRatio="none" fill="none"
                  stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M0 0 H270 A5 5 0 0 1 273 9 L157 96 M161 68 L157 96 L185 100" />
                </svg>
              </s>
            </div>
            <strong>{won(setPrice)}</strong>
            <small>배송비 {won(offer?.shippingFee ?? ILSEONG_SHIPPING_FEE)} 별도</small>
          </div>
          {closedLabel ? (
            <button type="button" className="ilseong-action" disabled ref={actionRef}>{closedLabel}</button>
          ) : (
            <button type="button" className="ilseong-action" aria-haspopup="dialog" onClick={() => setOpen(true)}>
              지금 바로 구매하기 <ArrowRightIcon size="1.15em" strokeWidth={2.6} />
            </button>
          )}
        </div>
      </div>
      {open && !closedLabel && <OrderDialog offer={offer} onClose={() => setOpen(false)} />}
    </section>
  );
}
