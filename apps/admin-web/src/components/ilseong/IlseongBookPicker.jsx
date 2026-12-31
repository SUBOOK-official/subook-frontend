import { useIlseongData } from "../../lib/ilseongAdmin";
import { findBook } from "../../lib/ilseongCatalog";
import { ErrorNote, FIELD_CLASS, Field } from "./IlseongUi";

// 교재와 쪽 고르기(질문의 교재 바로잡기, 자주 묻는 질문 올리기에서 쓴다). 과목마다 묶어 한 칸에서 고른다.

/** value = { bookId, page }(page는 적는 중인 글자), onChange(다음 값). */
export default function BookPicker({ value, onChange, disabled = false }) {
  const catalog = useIlseongData("/api/admin/series");
  const seriesList = catalog.data ?? [];
  const book = findBook(seriesList, value.bookId)?.book ?? null;
  const many = seriesList.length > 1;
  return (
    <div className="space-y-3">
      {!catalog.data ? <ErrorNote error={catalog.error} onRetry={() => void catalog.reload()} /> : null}
      <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3">
        <Field label="교재">
          <select className={FIELD_CLASS} disabled={disabled || !catalog.data} onChange={(event) => onChange({ ...value, bookId: Number(event.target.value) || null })} value={value.bookId ?? ""}>
            <option value="">{catalog.data ? "교재 고르기" : "불러오는 중"}</option>
            {seriesList.flatMap((series) => series.subjects.map((subject) => (
              <optgroup key={subject.code} label={many ? `${series.name} · ${subject.name}` : subject.name}>
                {subject.books.map((entry) => <option key={entry.id} value={entry.id}>{subject.name} {entry.label}</option>)}
              </optgroup>
            )))}
          </select>
        </Field>
        <Field label="쪽">
          <input className={`${FIELD_CLASS} tabular-nums`} disabled={disabled} inputMode="numeric" onChange={(event) => onChange({ ...value, page: event.target.value.replace(/\D/g, "").slice(0, 4) })} placeholder={book?.pageCount ? `1–${book.pageCount}` : ""} value={value.page} />
        </Field>
      </div>
    </div>
  );
}
