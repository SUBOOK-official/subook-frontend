import { useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "../../components/icons";
import { ReviewStars } from "../../components/ProductReviewsSection";
import { trackListPagination } from "../../lib/analytics";
import { REVIEW_PAGE_SIZE } from "../../lib/publicReviewsUtils";
import DetailDialog from "./DetailDialog";
import { featuredReviews, purchaseReviews } from "./reviewData";
import SectionTitle from "./SectionTitle";
import "./PurchaseReviews.css";

const pageCount = Math.ceil(purchaseReviews.length / REVIEW_PAGE_SIZE);

export default function PurchaseReviews() {
  const [page, setPage] = useState(1);
  const [activeReview, setActiveReview] = useState(null);
  const section = useRef(null);
  const start = (page - 1) * REVIEW_PAGE_SIZE;
  const visible = purchaseReviews.slice(start, start + REVIEW_PAGE_SIZE);

  function goToPage(next) {
    trackListPagination("ilseong_reviews", {
      pageNumber: next, previousPage: page, totalPages: pageCount, navMethod: next > page ? "next" : "prev",
    });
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
        {visible.map(({ id, alias, title, body, rating, photo }, index) => (
          <article key={id}>
            <header>
              <div className="ilseong-feedback__rating">
                <span className="ilseong-feedback__author">{alias}</span>
                {rating >= 1 && rating <= 5 && <ReviewStars rating={rating} size={16} />}
              </div>
              <div className="ilseong-feedback__title">
                {start + index < featuredReviews.length && <span className="ilseong-feedback__best">BEST</span>}
                <h3>{title}</h3>
              </div>
            </header>
            <p>{body}</p>
            {photo && (
              <button
                aria-haspopup="dialog"
                aria-label={`${photo.alt} 사진 크게 보기`}
                className="ilseong-feedback__photo"
                onClick={() => setActiveReview({ id, photo })}
                type="button"
              >
                <img alt={photo.alt} loading="lazy" src={photo.src} />
              </button>
            )}
          </article>
        ))}
        {pageCount > 1 && (
          <nav aria-label="구매 후기 페이지" className="ilseong-feedback__pages">
            <button type="button" disabled={page === 1} onClick={() => goToPage(page - 1)}>
              <ChevronLeftIcon /> 이전
            </button>
            <span aria-live="polite" aria-atomic="true">{page} / {pageCount}</span>
            <button type="button" disabled={page === pageCount} onClick={() => goToPage(page + 1)}>
              다음 <ChevronRightIcon />
            </button>
          </nav>
        )}
      </div>
      {activeReview && (
        <DetailDialog
          name="ilseong_review_photo"
          contentId={`review_${activeReview.id}`}
          surface="ilseong_reviews"
          title={activeReview.photo.alt}
          onClose={() => setActiveReview(null)}
        >
          <img alt={activeReview.photo.alt} src={activeReview.photo.src} />
        </DetailDialog>
      )}
    </section>
  );
}
