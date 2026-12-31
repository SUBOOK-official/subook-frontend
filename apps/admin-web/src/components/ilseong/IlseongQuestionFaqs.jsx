import { useMemo, useState } from "react";
import AdminDialog from "../AdminDialog";
import { BusyText } from "../Loading";
import { ilseongAdmin, useIlseongData } from "../../lib/ilseongAdmin";
import { ANSWER_MAX, ANSWER_PHOTOS, FAQ_QUESTION_MAX } from "../../lib/ilseongQuestions";
import { imageFiles } from "../../lib/ilseongQuestionImage";
import IlseongBookPicker from "./IlseongBookPicker";
import { AttachedPhotos, PhotoButton, PhotoDialog, PhotoRow, usePhotoUpload } from "./IlseongQuestionPhotos";
import { Badge, CheckRow, EmptyNote, ErrorNote, FIELD_CLASS, Field, LoadingNote, SMALL_BUTTON, Section, useIlseongFeedback } from "./IlseongUi";

// 자주 묻는 질문 — 그 교재를 등록한 학생이 같은 쪽에서 질문하려고 할 때 먼저 보여 주는 답.
// 운영진이 새로 적은 글만 올린다. 학생의 글과 그림은 옮기지 않는다.

export default function IlseongQuestionFaqs() {
  const faqs = useIlseongData("/api/admin/questions/faqs");
  const { confirm, toast } = useIlseongFeedback();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState(null);
  const list = faqs.data;
  const shown = useMemo(() => {
    const word = query.trim().toLowerCase();
    return (list ?? []).filter((faq) => !word || `${faq.book} ${faq.page}쪽 ${faq.question} ${faq.answer}`.toLowerCase().includes(word));
  }, [list, query]);

  const remove = async (faq) => {
    const ok = await confirm({ title: "이 답을 지울까요?", message: `${faq.book} ${faq.page}쪽\n${faq.question}\n\n학생에게 보이지 않게만 하려면 [고치기]에서 "학생에게 보이기"를 꺼 주세요. 지우면 되돌릴 수 없어요.`, confirm: "지우기", danger: true });
    if (!ok) return;
    setError(null);
    try {
      await ilseongAdmin.request("DELETE", `/api/admin/questions/faqs/${faq.id}`);
      toast("지웠어요");
      void faqs.reload({ quiet: true });
    } catch (removeError) {
      setError(removeError);
    }
  };

  return (
    <Section
      right={<button className={`btn-primary !w-auto ${SMALL_BUTTON}`} onClick={() => setEditing({ bookId: null, page: "", question: "", answer: "" })} type="button">새로 올리기</button>}
      sub="그 교재를 등록한 학생이 같은 쪽에서 질문하려고 하면 먼저 보여 줘요. 읽고 풀리면 질문하지 않아도 돼요."
      title="자주 묻는 질문"
    >
      <ErrorNote className="mb-3" error={error} />
      {!list ? <ErrorNote error={faqs.error} onRetry={() => void faqs.reload()} /> : null}
      {faqs.loading && !list ? <LoadingNote /> : null}
      {list && list.length === 0 ? <EmptyNote>아직 올린 답이 없어요. 답한 질문의 [자주 묻는 질문으로 올리기]나 위의 [새로 올리기]로 올려요.</EmptyNote> : null}
      {list && list.length > 0 ? (
        <>
          <input aria-label="자주 묻는 질문 찾기" className={`${FIELD_CLASS} max-w-md`} onChange={(event) => setQuery(event.target.value)} placeholder="교재나 글로 찾기" type="search" value={query} />
          {shown.length === 0 ? <EmptyNote>찾는 답이 없어요.</EmptyNote> : null}
          <ul className="mt-3 divide-y divide-slate-100">
            {shown.map((faq) => (
              <li className="py-4" key={faq.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[13px] font-semibold text-slate-500">{faq.book} {faq.page}쪽</p>
                  {faq.published ? null : <Badge>학생에게 안 보임</Badge>}
                  <span className="ml-auto flex gap-2">
                    <button className={`btn-secondary ${SMALL_BUTTON}`} onClick={() => setEditing({ ...faq, page: String(faq.page) })} type="button">고치기</button>
                    <button className={`btn-danger-weak ${SMALL_BUTTON}`} onClick={() => void remove(faq)} type="button">지우기</button>
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line break-words text-[15px] font-semibold text-slate-900">{faq.question}</p>
                <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-slate-700">{faq.answer}</p>
                {faq.photos.length > 0 ? <div className="mt-2"><PhotoRow label="답의" onOpen={setPhoto} photos={faq.photos} /></div> : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {editing ? <FaqDialog initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void faqs.reload({ quiet: true }); }} /> : null}
      <PhotoDialog onClose={() => setPhoto(null)} photo={photo} title="답에 붙인 그림" />
    </Section>
  );
}

/** initial.id가 있으면 고치기, 없으면 새로 올리기. questionId = 이 답이 나온 질문. */
export function FaqDialog({ initial, onSaved, onClose }) {
  const { toast } = useIlseongFeedback();
  const [place, setPlace] = useState({ bookId: initial.bookId, page: initial.page });
  const [questionText, setQuestionText] = useState(initial.question);
  const [answer, setAnswer] = useState(initial.answer);
  const [published, setPublished] = useState(initial.published !== false);
  const [photos, setPhotos] = useState(initial.photos ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const upload = usePhotoUpload(photos, setPhotos);
  const ready = place.bookId && place.page && questionText.trim() && answer.trim();

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await ilseongAdmin.request(initial.id ? "PUT" : "POST", `/api/admin/questions/faqs${initial.id ? `/${initial.id}` : ""}`, {
        bookId: place.bookId,
        page: Number(place.page),
        question: questionText,
        answer,
        published,
        photoIds: photos.map((photo) => photo.id),
        questionId: initial.questionId ?? null,
      });
      toast(initial.id ? "고쳤어요" : published ? "올렸어요" : "저장했어요");
      onSaved();
    } catch (saveError) {
      setError(saveError);
      setBusy(false);
    }
  };

  return (
    <AdminDialog
      busy={busy}
      footer={
        <div className="flex justify-end gap-2">
          <button className="btn-secondary !px-4 !py-2" disabled={busy} onClick={onClose} type="button">취소</button>
          <button className="btn-primary !w-auto !px-4 !py-2" disabled={busy || upload.uploading || !ready} onClick={() => void save()} type="button">{busy ? <BusyText>저장 중</BusyText> : initial.id ? "저장" : "올리기"}</button>
        </div>
      }
      onClose={onClose}
      open
      title={initial.id ? "자주 묻는 질문 고치기" : "자주 묻는 질문 올리기"}
    >
      <div
        className="space-y-4 px-6 py-5"
        onPaste={(event) => {
          const files = imageFiles(event.clipboardData);
          if (files.length === 0) return;
          event.preventDefault();
          void upload.add(files);
        }}
      >
        <IlseongBookPicker disabled={busy} onChange={setPlace} value={place} />
        <Field label="질문(누가 읽어도 알 수 있게 새로 적어 주세요)">
          <input className={FIELD_CLASS} disabled={busy} maxLength={FAQ_QUESTION_MAX} onChange={(event) => setQuestionText(event.target.value)} placeholder="예: 10번째 항을 구하는데 공차를 왜 9번만 더하나요?" value={questionText} />
        </Field>
        <Field label="답">
          <textarea className={`${FIELD_CLASS} leading-relaxed`} disabled={busy} maxLength={ANSWER_MAX} onChange={(event) => setAnswer(event.target.value)} rows={8} value={answer} />
        </Field>
        <AttachedPhotos onChange={setPhotos} photos={photos} upload={upload} />
        <PhotoButton disabled={busy || upload.uploading || photos.length >= ANSWER_PHOTOS} onFiles={(files) => void upload.add(files)} />
        <CheckRow checked={published} disabled={busy} onChange={setPublished}>학생에게 보이기</CheckRow>
        <ErrorNote error={error} />
      </div>
    </AdminDialog>
  );
}
