import { useState } from "react";
import { useNavigate } from "react-router-dom";
import arrival from "../../assets/ilseong-wolsim/preview/arrival.webp";
import { ArrowRightIcon, SearchIcon } from "../../components/icons";
import { trackIlseongBuyClick } from "../../lib/analytics";
import { ilseongOrderPath, optionPrice, setOriginalPrice, setPrice, won } from "../../lib/ilseongOrder";
import DetailDialog from "./DetailDialog";
import { packagePhoto } from "./packagePhoto";
import PhotoFrame from "./PhotoFrame";
import SectionTitle from "./SectionTitle";
import { subjects } from "./subjects";
import { useEntranceRef } from "./useEntranceRef";
import "./OrderSection.css";

const discount = Math.round((1 - setPrice / setOriginalPrice) * 100);

export function SalePeriod() {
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

function OrderDialog({ onClose }) {
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(1);
  const [extra, setExtra] = useState(true);
  const [showWorkbook, setShowWorkbook] = useState(false);
  const total = (setPrice + (extra ? optionPrice : 0)) * quantity;

  return (
    <DetailDialog title="일성월심 8주 패키지" onClose={onClose}>
      <div className="ilseong-inquiry">
        <div className="ilseong-inquiry__row">
          <strong>기본 세트</strong>
          <strong>{won(setPrice)}</strong>
        </div>
        <p>학습지 32권 · 영단어장 1권<br />학습 굿즈 10종 · PDF · 전용 앱</p>
        <div className="ilseong-inquiry__option">
          <label>
            <input
              type="checkbox"
              aria-describedby="ilseong-workbook-price"
              checked={extra}
              onChange={(event) => setExtra(event.target.checked)}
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
          <strong id="ilseong-workbook-price">+{won(optionPrice)}</strong>
        </div>
        <div className="ilseong-inquiry__row">
          수량
          <div className="ilseong-inquiry__quantity">
            <button aria-label="수량 줄이기" disabled={quantity === 1} onClick={() => setQuantity(quantity - 1)} type="button">−</button>
            <output>{quantity}</output>
            <button aria-label="수량 늘리기" disabled={quantity === 99} onClick={() => setQuantity(quantity + 1)} type="button">+</button>
          </div>
        </div>
        <div className="ilseong-inquiry__row ilseong-inquiry__total">
          상품 합계
          <strong aria-live="polite">{won(total)}</strong>
        </div>
        <button
          className="ilseong-action"
          onClick={() => {
            trackIlseongBuyClick(total);
            navigate(ilseongOrderPath(quantity, extra));
          }}
          type="button"
        >
          구매하기
        </button>
      </div>
      {showWorkbook && (
        <DetailDialog title="수학 도착편 워크북" onClose={() => setShowWorkbook(false)}>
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

export default function OrderSection() {
  const [open, setOpen] = useState(false);
  const offerRef = useEntranceRef();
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
                <svg aria-hidden="true" viewBox="0 0 280 153" preserveAspectRatio="none" fill="none"
                  stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M0 0 Q262 -1 271 3 C235 34 179 55 126 75 Q267 65 279 69 Q238 96 174 152 M175 119 L174 152 Q202 158 215 153" />
                </svg>
              </s>
            </div>
            <strong>{won(setPrice)}</strong>
          </div>
          <button type="button" className="ilseong-action" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            지금 바로 구매하기 <ArrowRightIcon size="1.15em" strokeWidth={2.6} />
          </button>
        </div>
      </div>
      {open && <OrderDialog onClose={() => setOpen(false)} />}
    </section>
  );
}
