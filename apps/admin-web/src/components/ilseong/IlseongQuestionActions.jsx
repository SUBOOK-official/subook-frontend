import { useState } from "react";
import { Link } from "react-router-dom";
import AdminDialog from "../AdminDialog";
import { BusyText } from "../Loading";
import { ilseongAdmin } from "../../lib/ilseongAdmin";
import { ANSWER_MAX } from "../../lib/ilseongQuestions";
import IlseongBookPicker from "./IlseongBookPicker";
import { FaqDialog } from "./IlseongQuestionFaqs";
import { ErrorNote, FIELD_CLASS, Field, SMALL_BUTTON, ilseongPath, useIlseongFeedback } from "./IlseongUi";

// 답하기 말고 이 질문에 할 수 있는 일. 자주 쓰지 않아서 접어 두고, 언제 쓰는지 한 줄씩 적는다.

const REPORT_MAX = 500;
const BLOCK_DAYS = [7, 30, 90, 365];

/** onRun(이름, 방법, 경로, 본문, 끝난 뒤 한마디) → 안 되면 오류를 던진다. seenId = 읽은 마지막 글(끝내기에 함께 보낸다). */
export default function IlseongQuestionActions({ detail, closeReasons, seenId, busy, onRun, onSettled }) {
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const lastAnswer = [...detail.messages].reverse().find((message) => message.kind === "ANSWER");

  const rows = [
    { key: "faq", title: "자주 묻는 질문으로 올리기", body: "다른 학생에게도 도움이 되는 답이면 새로 적어서 올려요. 학생의 글과 그림은 옮겨 가지 않아요.", button: "올리기", hidden: !lastAnswer },
    { key: "report", title: "교재 오류로 넘기기", body: detail.reportedAt ? "이 질문은 오류 신고에 올렸어요." : "교재나 해설이 틀렸으면 오류 신고에 올려요. 학생에게도 답을 보내 주세요.", button: "넘기기", done: Boolean(detail.reportedAt) },
    { key: "place", title: "교재와 쪽 바로잡기", body: "학생이 교재나 쪽을 잘못 골랐을 때 고쳐요. 학생에게 되묻지 않아도 돼요.", button: "바로잡기" },
    { key: "close", title: "답하지 않고 끝내기", body: "교재와 상관없는 질문, 장난, 같은 질문일 때 써요. 학생에게 안내 글이 가요.", button: "끝내기", hidden: detail.status !== "WAITING" && detail.status !== "ASKED" },
    { key: "block", title: "이 학생의 질문 막기", body: "장난이 되풀이될 때 정한 날까지 질문을 막아요. 교재와 필기는 그대로 쓸 수 있어요.", button: detail.blockedUntil ? "기간 바꾸기" : "막기" },
  ].filter((row) => !row.hidden);

  return (
    <details className="group mt-6 border-t border-slate-100 pt-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[15px] font-semibold text-slate-700 [&::-webkit-details-marker]:hidden">
        이 질문에 할 수 있는 다른 일
        <span className={`btn-secondary ${SMALL_BUTTON}`}><span className="group-open:hidden">열기</span><span className="hidden group-open:inline">접기</span></span>
      </summary>
      <ul className="mt-2 divide-y divide-slate-100">
        {rows.map((row) => (
          <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3" key={row.key}>
            <div className="min-w-0 flex-1 basis-[14rem]">
              <p className="text-sm font-semibold text-slate-900">{row.title}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-slate-500">{row.body}</p>
            </div>
            {row.done
              ? <Link className={`btn-secondary ${SMALL_BUTTON}`} to={ilseongPath("reports")}>신고 보기</Link>
              : <button className={`btn-secondary ${SMALL_BUTTON}`} disabled={busy !== null} onClick={() => setDialog(row.key)} type="button">{row.button}</button>}
          </li>
        ))}
      </ul>
      {dialog === "faq" ? <FaqDialog initial={{ bookId: detail.bookId, page: String(detail.page), question: "", answer: lastAnswer?.body ?? "", questionId: detail.id }} onClose={close} onSaved={close} /> : null}
      {dialog === "report" ? <ReportDialog detail={detail} onClose={close} onRun={onRun} /> : null}
      {dialog === "place" ? <PlaceDialog detail={detail} onClose={close} onRun={onRun} /> : null}
      {dialog === "close" ? <CloseDialog onClose={close} onRun={onRun} reasons={closeReasons} seenId={seenId} /> : null}
      {dialog === "block" ? <BlockDialog detail={detail} onClose={close} onSettled={onSettled} /> : null}
    </details>
  );
}

/** 칸을 채우고 누르는 작은 창. onSubmit()이 되면 닫고, 오류를 던지면 창 안에 보여 준다. */
function FormDialog({ title, confirm, danger = false, ready = true, onSubmit, onClose, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await onSubmit();
      onClose();
    } catch (submitError) {
      setError(submitError);
      setBusy(false);
    }
  };
  return (
    <AdminDialog
      busy={busy}
      footer={
        <div className="flex justify-end gap-2">
          <button className="btn-secondary !px-4 !py-2" disabled={busy} onClick={onClose} type="button">취소</button>
          <button className={`${danger ? "btn-danger" : "btn-primary !w-auto"} !px-4 !py-2`} disabled={busy || !ready} onClick={() => void submit()} type="button">{busy ? <BusyText>하는 중</BusyText> : confirm}</button>
        </div>
      }
      onClose={onClose}
      open
      size="md"
      title={title}
    >
      <div className="space-y-4 px-6 py-5">
        {children}
        <ErrorNote error={error} />
      </div>
    </AdminDialog>
  );
}

function ReportDialog({ detail, onRun, onClose }) {
  const [text, setText] = useState("");
  return (
    <FormDialog confirm="넘기기" onClose={onClose} onSubmit={() => onRun("report", "POST", "/report", { text }, "오류 신고에 올렸어요")} ready={Boolean(text.trim())} title="교재 오류로 넘기기">
      <p className="text-sm leading-relaxed text-slate-600">{detail.book} {detail.page}쪽의 오류로 올라가요. 학생의 글은 옮겨 가지 않으니, 어디가 어떻게 틀렸는지 적어 주세요.</p>
      <Field label="틀린 곳">
        <textarea className={`${FIELD_CLASS} leading-relaxed`} maxLength={REPORT_MAX} onChange={(event) => setText(event.target.value)} placeholder="예: 3번 해설 둘째 줄의 부호가 반대예요" rows={4} value={text} />
      </Field>
    </FormDialog>
  );
}

function PlaceDialog({ detail, onRun, onClose }) {
  const [place, setPlace] = useState({ bookId: detail.bookId, page: String(detail.page) });
  const same = place.bookId === detail.bookId && Number(place.page) === detail.page;
  return (
    <FormDialog confirm="바로잡기" onClose={onClose} onSubmit={() => onRun("place", "PUT", "/place", { bookId: place.bookId, page: Number(place.page) }, "교재와 쪽을 바꿨어요")} ready={Boolean(place.bookId && place.page && !same)} title="교재와 쪽 바로잡기">
      <p className="text-sm leading-relaxed text-slate-600">학생의 앱에도 바꾼 교재와 쪽으로 보여요. 이 학생이 등록한 교재로만 바꿀 수 있어요.</p>
      <IlseongBookPicker onChange={setPlace} value={place} />
    </FormDialog>
  );
}

function CloseDialog({ reasons, seenId, onRun, onClose }) {
  const [code, setCode] = useState(null);
  const [text, setText] = useState("");
  const [clientKey] = useState(() => crypto.randomUUID());
  return (
    <FormDialog confirm="이 글을 보내고 끝내기" onClose={onClose} onSubmit={() => onRun("close", "POST", "/close", { reason: code, text, lastMessageId: seenId, clientKey }, "안내 글을 보내고 끝냈어요")} ready={Boolean(code && text.trim())} title="답하지 않고 끝내기">
      <fieldset>
        <legend className="text-sm font-semibold text-slate-600">왜 끝내나요?</legend>
        <div className="mt-2 space-y-2">
          {reasons.map((reason) => (
            <label className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${code === reason.code ? "border-brand bg-blue-50/40 text-slate-900" : "border-slate-200 text-slate-800"}`} key={reason.code}>
              <input checked={code === reason.code} className="h-4 w-4 accent-[#3182f6]" name="close-reason" onChange={() => { setCode(reason.code); setText(reason.text); }} type="radio" />
              {reason.label}
            </label>
          ))}
        </div>
      </fieldset>
      {code ? (
        <Field label="학생에게 갈 글(고쳐도 돼요)">
          <textarea className={`${FIELD_CLASS} leading-relaxed`} maxLength={ANSWER_MAX} onChange={(event) => setText(event.target.value)} rows={4} value={text} />
        </Field>
      ) : null}
    </FormDialog>
  );
}

function BlockDialog({ detail, onClose, onSettled }) {
  const { toast } = useIlseongFeedback();
  const [days, setDays] = useState(7);
  const [reason, setReason] = useState("");
  const submit = async () => {
    await ilseongAdmin.request("PUT", `/api/admin/questions/settings/blocks/${detail.studentNo}`, { days, reason });
    toast(`학생 ${detail.studentNo}의 질문을 막았어요`);
    onSettled();
  };
  return (
    <FormDialog confirm="막기" danger onClose={onClose} onSubmit={submit} title={`학생 ${detail.studentNo}의 질문 막기`}>
      <p className="text-sm leading-relaxed text-slate-600">막는 동안 새 질문과 이어 묻기를 할 수 없어요. 받은 답은 계속 볼 수 있어요. 설정에서 언제든 풀 수 있어요.</p>
      <Field label="얼마 동안">
        <select className={FIELD_CLASS} onChange={(event) => setDays(Number(event.target.value))} value={days}>
          {BLOCK_DAYS.map((count) => <option key={count} value={count}>{count === 365 ? "1년" : `${count}일`}</option>)}
        </select>
      </Field>
      <Field label="까닭(운영진만 봐요. 비워도 돼요)">
        <input className={FIELD_CLASS} maxLength={100} onChange={(event) => setReason(event.target.value)} value={reason} />
      </Field>
    </FormDialog>
  );
}
