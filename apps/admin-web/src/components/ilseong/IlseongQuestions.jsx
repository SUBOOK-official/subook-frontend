import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BusyText } from "../Loading";
import { ilseongAdmin, useIlseongData } from "../../lib/ilseongAdmin";
import { olderServerError } from "../../lib/ilseongFormat";
import { NAME_MAX, QUESTION_SHOWS, QUESTION_TABS, questionStatus, questionsPath, rowNotes, waitingText } from "../../lib/ilseongQuestions";
import IlseongQuestionDetail from "./IlseongQuestionDetail";
import IlseongQuestionFaqs from "./IlseongQuestionFaqs";
import IlseongQuestionSettings from "./IlseongQuestionSettings";
import IlseongQuestionStats from "./IlseongQuestionStats";
import { Badge, EmptyNote, ErrorNote, FIELD_CLASS, LoadingNote, SMALL_BUTTON, SubjectDot, WarnNote, useIlseongFeedback } from "./IlseongUi";

// 질문 — 학생이 앱에서 보낸 질문에 답한다(앱 저장소 docs/adr/0067). 운영진 모두가 과목을 나누지 않고 답한다.
//   답하기          오래 기다린 질문부터. 넓은 화면은 왼쪽 목록, 오른쪽 질문. 폰은 목록 → 질문
//   자주 묻는 질문  여러 학생에게 도움이 될 답을 새로 적어 올린다
//   숫자            얼마 만에 답하는지, 어느 쪽에서 많이 묻는지
//   설정            질문 받기, 잠시 받지 않기, 자주 쓰는 답
// 고른 질문과 목록은 주소에 담는다. 슬랙 알림의 "답하러 가기"가 ?view=questions&question=번호 로 온다.

const LIST_REFRESH_MS = 30_000;

export default function IlseongQuestions() {
  const [params] = useSearchParams();
  const settings = useIlseongData("/api/admin/questions/settings");
  const tab = QUESTION_TABS.find((entry) => entry.key === (params.get("tab") || "")) ?? QUESTION_TABS[0];

  return (
    <div className="space-y-4">
      <nav aria-label="질문 화면" className="admin-no-scrollbar flex gap-5 overflow-x-auto border-b border-slate-200">
        {QUESTION_TABS.map((entry) => (
          <Link aria-current={entry.key === tab.key ? "page" : undefined} className="admin-tab" key={entry.key} to={questionsPath({ tab: entry.key })}>{entry.label}</Link>
        ))}
      </nav>
      {!settings.data ? <ErrorNote error={olderServerError(settings.error)} onRetry={() => void settings.reload()} /> : null}
      {settings.loading && !settings.data ? <LoadingNote /> : null}
      {settings.data && tab.key === "" ? <Board params={params} settings={settings.data} onSettings={settings.setData} /> : null}
      {settings.data && tab.key === "faq" ? <IlseongQuestionFaqs /> : null}
      {settings.data && tab.key === "stats" ? <IlseongQuestionStats /> : null}
      {settings.data && tab.key === "settings" ? <IlseongQuestionSettings onChange={settings.setData} settings={settings.data} /> : null}
    </div>
  );
}

function parseId(value) {
  return /^\d{1,18}$/.test(value || "") ? Number(value) : null;
}

function Board({ params, settings, onSettings }) {
  const id = parseId(params.get("question"));
  const student = parseId(params.get("student"));
  const requested = params.get("show") || (student ? "all" : "waiting");
  const show = student ? "all" : QUESTION_SHOWS.some((entry) => entry.key === requested) ? requested : "waiting";
  const subject = student ? "" : params.get("subject") || "";
  const query = new URLSearchParams({ show });
  if (subject) query.set("subject", subject);
  if (student) query.set("student", String(student));
  const list = useIlseongData(`/api/admin/questions?${query}`, { keepPrevious: true, refreshMs: LIST_REFRESH_MS });
  const rows = list.data?.questions ?? [];
  const here = (next) => questionsPath({ show: student ? "all" : show, subject, student, ...next });
  const entry = QUESTION_SHOWS.find((item) => item.key === show);
  const nextWaiting = show === "waiting" ? rows.find((row) => row.id !== id && !row.answering) : null;
  const opened = settings.series.some((series) => series.open);

  return (
    <div className="space-y-4">
      {!opened ? (
        <WarnNote>
          아직 학생에게 질문을 받지 않고 있어요. 질문 기능이 들어간 앱이 나오면 <Link className="font-semibold underline" to={questionsPath({ tab: "settings" })}>설정</Link>에서 켜 주세요.
        </WarnNote>
      ) : null}
      {settings.pause ? (
        <WarnNote>
          새 질문을 잠시 받지 않고 있어요. 이미 온 질문에는 답해 주세요. 다시 받으려면 <Link className="font-semibold underline" to={questionsPath({ tab: "settings" })}>설정</Link>을 열어 주세요.
        </WarnNote>
      ) : null}
      {!settings.myName ? <NameCard onSaved={onSettings} /> : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        {/* 폰에서는 질문을 열면 목록을 감춘다(질문 위의 [목록]으로 돌아온다) */}
        <section aria-label="질문 목록" className={`min-w-0 rounded-2xl border border-slate-200 bg-white ${id ? "hidden lg:block" : ""}`}>
          {student ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <h2 className="text-[15px] font-bold text-slate-900">학생 {student}의 질문</h2>
              <Link className={`btn-secondary ${SMALL_BUTTON}`} to={questionsPath()}>모든 질문 보기</Link>
            </div>
          ) : (
            <div className="space-y-2.5 border-b border-slate-100 px-4 py-3">
              <div aria-label="질문 나누기" className="flex flex-wrap gap-1.5" role="group">
                {QUESTION_SHOWS.map((item) => {
                  const count = item.count ? list.data?.counts?.[item.count] : null;
                  const active = item.key === show;
                  return (
                    <Link
                      aria-current={active ? "true" : undefined}
                      className={`rounded-full px-2.5 py-1.5 text-[13px] font-semibold transition-colors ${active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                      key={item.key}
                      to={questionsPath({ show: item.key, subject })}
                    >
                      {item.label}{count > 0 ? <span className={`ml-1 tabular-nums ${!active && item.key === "complaint" ? "text-rose-600" : ""}`}>{count}</span> : null}
                    </Link>
                  );
                })}
              </div>
              {(list.data?.subjects ?? []).length > 1 || subject ? <SubjectSelect show={show} subject={subject} subjects={list.data?.subjects ?? []} /> : null}
            </div>
          )}
          <ErrorNote className="m-3" error={list.error} onRetry={() => void list.reload()} />
          {list.loading && !list.data ? <LoadingNote /> : null}
          {list.data && rows.length === 0 ? <EmptyNote>{student ? "이 학생의 질문이 없어요." : entry?.empty}</EmptyNote> : null}
          <ul className="divide-y divide-slate-100 lg:max-h-[calc(100vh-280px)] lg:min-h-[240px] lg:overflow-y-auto">
            {rows.map((row) => <Row active={row.id === id} key={row.id} row={row} showStatus={show === "all" || show === "done"} to={here({ id: row.id })} />)}
          </ul>
        </section>

        <div className={`min-w-0 ${id ? "" : "hidden lg:block"}`}>
          {id ? (
            <IlseongQuestionDetail
              backTo={here({ id: undefined })}
              closeReasons={settings.closeReasons}
              id={id}
              key={id}
              nextTo={nextWaiting ? here({ id: nextWaiting.id }) : null}
              onChanged={() => void list.reload({ quiet: true })}
              templates={settings.templates}
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-20 text-center text-sm leading-relaxed text-slate-500">
              {rows.length > 0 ? "왼쪽에서 질문을 고르면 여기에 열려요." : "질문을 고르면 여기에 열려요."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SubjectSelect({ show, subject, subjects }) {
  const [, setParams] = useSearchParams();
  return (
    <select
      aria-label="과목"
      className={`${FIELD_CLASS} !py-1.5 !text-sm`}
      onChange={(event) => setParams(new URL(questionsPath({ show, subject: event.target.value }), "https://x").searchParams)}
      value={subject}
    >
      <option value="">모든 과목</option>
      {subjects.map((entry) => <option key={entry.code} value={entry.code}>{entry.name}</option>)}
    </select>
  );
}

function Row({ row, to, active, showStatus }) {
  // 온 지 얼마나 됐는지는 목록을 30초마다 다시 읽을 때 함께 새로 센다
  const waiting = waitingText(row);
  const status = questionStatus(row.status);
  return (
    <li>
      <Link aria-current={active ? "true" : undefined} className={`block px-4 py-3.5 transition-colors ${active ? "bg-blue-50" : "hover:bg-slate-50"}`} to={to}>
        <span className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[13px] font-semibold text-slate-600"><SubjectDot color={row.subjectColor} />{row.book} {row.page}쪽</span>
          {waiting ? <span className="shrink-0 text-[13px] tabular-nums text-slate-500">{waiting}</span> : showStatus ? <Badge tone={status.tone}>{status.label}</Badge> : null}
        </span>
        <span className="mt-1 line-clamp-2 break-words text-[15px] leading-snug text-slate-900">{row.preview || <span className="text-slate-500">글 없이 그림만 보냈어요</span>}</span>
        <span className="mt-1 block text-[13px] leading-snug text-slate-500">{rowNotes(row).join(" · ")}</span>
      </Link>
    </li>
  );
}

/** 처음 온 운영진에게 이름을 묻는다. 정하지 않아도 답할 수 있지만, 목록에서 누가 답하는 중인지 알아보기 어렵다. */
export function NameCard({ current = "", onSaved }) {
  const { toast } = useIlseongFeedback();
  const [name, setName] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => setName(current), [current]);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSaved(await ilseongAdmin.request("PUT", "/api/admin/questions/settings/me", { name }));
      toast("이름을 저장했어요");
    } catch (saveError) {
      setError(saveError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="rounded-2xl border border-slate-200 bg-white p-5" onSubmit={(event) => void save(event)}>
      <label className="block text-base font-bold text-slate-950" htmlFor="ilseong-question-name">다른 운영진에게 보일 내 이름</label>
      <p className="mt-1 text-sm leading-relaxed text-slate-500">답하는 동안 다른 운영진에게 이 이름이 보여요. 학생에게는 누가 답해도 '일성월심 TA'로 보여요.</p>
      <div className="mt-3 flex max-w-md gap-2">
        <input autoComplete="off" className={FIELD_CLASS} id="ilseong-question-name" maxLength={NAME_MAX} onChange={(event) => setName(event.target.value)} placeholder="예: 김운영" value={name} />
        <button className="btn-primary !w-auto shrink-0 !px-5 !py-2" disabled={busy || !name.trim() || name.trim() === current} type="submit">{busy ? <BusyText>저장 중</BusyText> : "저장"}</button>
      </div>
      <ErrorNote className="mt-3" error={error} />
    </form>
  );
}
