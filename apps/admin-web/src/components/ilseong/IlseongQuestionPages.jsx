import { useEffect, useState } from "react";
import AdminDialog from "../AdminDialog";
import { ilseongAdmin, useIlseongData } from "../../lib/ilseongAdmin";
import { areaBox } from "../../lib/ilseongQuestions";
import { ChevronLeftIcon, ChevronRightIcon } from "../icons";
import { ErrorNote, FIELD_CLASS, LoadingNote } from "./IlseongUi";

// 교재의 쪽 보기 — 질문이 가리키는 쪽과 해설을 앱 서버에 올라간 그림으로 본다. 앞뒤 쪽으로 넘길 수 있다.
// 해설이 몇 쪽인지는 앱 서버가 모른다(해설이 시작하는 쪽만 안다). 그래서 같은 교재의 해설을 다시 열면 마지막에 본 쪽부터 보여 준다.

const lastAnswerPage = new Map();

/** 교재의 쪽 주소들. pageUrl(쪽)은 전체 주소이거나 null(올리지 않은 쪽). */
export function useBookPages(bookId) {
  const pages = useIlseongData(bookId ? `/api/admin/books/${bookId}/pages` : null);
  const byNo = new Map((pages.data?.pages ?? []).map((page) => [page.no, page.url]));
  return { ...pages, pageUrl: (no) => (byNo.has(no) ? ilseongAdmin.absoluteUrl(byNo.get(no)) : null) };
}

/**
 * @param target  { bookId, book, page, answers } — answers면 해설부터 연다. null이면 닫혀 있다
 * @param mark    { page, area } 학생이 고른 자리
 * @param onDraw  (url, title) => void — 이 쪽 위에 쓰기(답하는 중일 때만)
 */
export default function PageDialog({ target, mark, answerStartPage, onDraw, onClose }) {
  const pages = useBookPages(target?.bookId);
  const [no, setNo] = useState(1);
  const [typed, setTyped] = useState("1");
  const [large, setLarge] = useState(false);
  const total = pages.data?.pageCount ?? null;

  const go = (next) => {
    const page = Math.max(1, Math.min(total ?? next, next));
    setNo(page);
    setTyped(String(page));
    if (answerStartPage && page >= answerStartPage) lastAnswerPage.set(target.bookId, page);
  };

  useEffect(() => {
    if (!target) return;
    const start = target.answers ? lastAnswerPage.get(target.bookId) ?? answerStartPage ?? target.page : target.page;
    setNo(start);
    setTyped(String(start));
  }, [target, answerStartPage]);

  const url = pages.pageUrl(no);
  const box = mark && target && mark.page === no ? areaBox(mark.area) : null;

  return (
    <AdminDialog
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <form
            className="flex items-center gap-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              const next = Number(typed);
              if (Number.isInteger(next)) go(next);
            }}
          >
            <button aria-label="앞 쪽" className="btn-secondary !p-2.5" disabled={no <= 1} onClick={() => go(no - 1)} type="button"><ChevronLeftIcon size={18} /></button>
            <input
              aria-label="볼 쪽"
              className={`${FIELD_CLASS} !w-16 text-center tabular-nums`}
              inputMode="numeric"
              onBlur={() => setTyped(String(no))}
              onChange={(event) => setTyped(event.target.value.replace(/\D/g, ""))}
              value={typed}
            />
            <span className="text-sm tabular-nums text-slate-500">/ {total ?? "–"}쪽</span>
            <button aria-label="다음 쪽" className="btn-secondary !p-2.5" disabled={total !== null && no >= total} onClick={() => go(no + 1)} type="button"><ChevronRightIcon size={18} /></button>
          </form>
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary !px-4 !py-2" onClick={() => setLarge((value) => !value)} type="button">{large ? "화면에 맞추기" : "크게 보기"}</button>
            {onDraw && url ? <button className="btn-primary !w-auto !px-4 !py-2" onClick={() => onDraw(url, `${target.book} ${no}쪽`)} type="button">이 위에 쓰기</button> : null}
          </div>
        </div>
      }
      onClose={onClose}
      open={Boolean(target)}
      size="2xl"
      title={target ? `${target.book} ${no}쪽${answerStartPage && no >= answerStartPage ? " (해설)" : ""}` : ""}
    >
      <div className="min-h-[40vh] overflow-auto bg-slate-100 p-3">
        {!pages.data ? <ErrorNote error={pages.error} onRetry={() => void pages.reload()} /> : null}
        {pages.loading && !pages.data ? <LoadingNote /> : null}
        {pages.data && !url ? <p className="py-16 text-center text-sm text-slate-500">앱에 올라간 {no}쪽이 없어요. 학습지 화면에서 이 교재의 PDF를 확인해 주세요.</p> : null}
        {url ? (
          <div className={`relative mx-auto w-fit ${large ? "" : "max-w-full"}`}>
            <img alt={`${target.book} ${no}쪽`} className={large ? "block w-[1100px] max-w-none bg-white" : "block max-h-[68vh] max-w-full bg-white object-contain"} src={url} />
            {box ? <span aria-label="학생이 고른 곳" className="pointer-events-none absolute rounded border-[3px] border-rose-500" role="img" style={box} /> : null}
          </div>
        ) : null}
      </div>
    </AdminDialog>
  );
}
