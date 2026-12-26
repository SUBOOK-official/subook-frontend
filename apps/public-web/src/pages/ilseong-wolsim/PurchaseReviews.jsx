import { useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "../../components/icons";
import { ReviewStars } from "../../components/ProductReviewsSection";
import { REVIEW_PAGE_SIZE } from "../../lib/publicReviewsUtils";
import DetailDialog from "./DetailDialog";
import SectionTitle from "./SectionTitle";
import reviewTexts from "./reviewTexts.json";
import "./PurchaseReviews.css";

function productPhoto(file, alt) {
  return {
    src: new URL(`../../assets/ilseong-wolsim/reviews/${file}.webp`, import.meta.url).href,
    alt,
  };
}

// BEST에 배치한 사진은 다른 후기에서 다시 사용하지 않는다.
const bestPhotoGroups = [
  [productPhoto("007", "국어·수학·통합사회·통합과학 학습지 표지")],
  [productPhoto("003", "국어와 수학 교재 앞에 놓인 통합사회 2주차 학습지")],
  [
    productPhoto("010", "주황색으로 남은 시간을 표시하는 뽀모도로 타이머"),
    productPhoto("020", "스티커판에 붙이는 과일 스티커"),
  ],
  [productPhoto("005", "수학과 통합과학 1주차 학습지")],
  [
    productPhoto("014", "국어와 수학 학습지, 다이어리와 타이머"),
    productPhoto("017", "합격·행운·건강 부적 포토카드"),
  ],
];

const photosByReview = {
  5: productPhoto("016", "학습지 상자에 담긴 뽀모도로 타이머"),
  6: productPhoto("013", "통합과학 1주차와 국어 2주차 학습지"),
  19: productPhoto("018", "수학 도착편 표지"),
  20: productPhoto("012", "국어 2주차 학습지와 다른 과목 교재"),
  26: productPhoto("002", "일성월심 로고가 새겨진 체크무늬 패키지 상자"),
  116: productPhoto("011", "학습지 옆에 세워 둔 뽀모도로 타이머"),
  161: productPhoto("001", "패키지 상자를 열면 보이는 국어와 수학 학습지"),
  263: productPhoto("006", "일성월심 노트 표지와 펼친 줄노트 내지"),
};

const reviews = [...reviewTexts].sort((a, b) =>
  b.body.length - a.body.length || Number(b.id in photosByReview) - Number(a.id in photosByReview)
);
const pageCount = Math.ceil(reviews.length / REVIEW_PAGE_SIZE);

export default function PurchaseReviews() {
  const [page, setPage] = useState(1);
  const [activePhoto, setActivePhoto] = useState(null);
  const section = useRef(null);
  const start = (page - 1) * REVIEW_PAGE_SIZE;
  const visible = reviews.slice(start, start + REVIEW_PAGE_SIZE);

  function goToPage(next) {
    setPage(next);
    section.current.focus({ preventScroll: true });
    section.current.scrollIntoView({ block: "start", behavior: "instant" });
  }

  return (
    <section
      aria-labelledby="reviews-title"
      className="ilseong-section ilseong-feedback"
      id="reviews"
      ref={section}
      tabIndex={-1}
    >
      <SectionTitle id="reviews-title">일성월심 구매 후기</SectionTitle>
      <div className="ilseong-feedback__list">
        <p className="sr-only" aria-live="polite">{pageCount}페이지 중 {page}페이지</p>
        {visible.map(({ id, alias, title, body, rating }, index) => {
          const bestPhotos = bestPhotoGroups[start + index];
          const photos = bestPhotos ?? (photosByReview[id] ? [photosByReview[id]] : []);
          const hasRating = Number.isInteger(rating) && rating >= 1 && rating <= 5;
          return (
            <article key={id}>
              <header>
                <div className="ilseong-feedback__rating">
                  <span className="ilseong-feedback__author">{alias}</span>
                  {hasRating && <ReviewStars rating={rating} size={16} />}
                </div>
                <div className="ilseong-feedback__title">
                  {bestPhotos && <span className="ilseong-feedback__best">BEST</span>}
                  <h3>{title}</h3>
                </div>
              </header>
              <p>{body}</p>
              {photos.length > 0 && (
                <div className="ilseong-feedback__photos" role="group" aria-label="상품 사진">
                  {photos.map((photo) => (
                    <button
                      aria-haspopup="dialog"
                      aria-label={`${photo.alt} 사진 크게 보기`}
                      className="ilseong-feedback__photo"
                      key={photo.src}
                      onClick={() => setActivePhoto(photo)}
                      type="button"
                    >
                      <img alt={photo.alt} loading="lazy" width="900" height="900" src={photo.src} />
                    </button>
                  ))}
                </div>
              )}
            </article>
          );
        })}
        {pageCount > 1 && (
          <nav aria-label="구매 후기 페이지" className="ilseong-feedback__pages">
            <button type="button" disabled={page === 1} onClick={() => goToPage(page - 1)}>
              <ChevronLeftIcon /> 이전
            </button>
            <button type="button" disabled={page === pageCount} onClick={() => goToPage(page + 1)}>
              다음 <ChevronRightIcon />
            </button>
          </nav>
        )}
      </div>
      {activePhoto && (
        <DetailDialog title={activePhoto.alt} onClose={() => setActivePhoto(null)}>
          <img alt={activePhoto.alt} src={activePhoto.src} />
        </DetailDialog>
      )}
    </section>
  );
}
