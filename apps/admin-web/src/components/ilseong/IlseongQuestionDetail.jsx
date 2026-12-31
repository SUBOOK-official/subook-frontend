import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BusyText } from "../Loading";
import { ilseongAdmin, useIlseongData } from "../../lib/ilseongAdmin";
import { formatDateTime } from "../../lib/ilseongFormat";
import {
  ANSWER_MAX,
  ANSWER_PHOTOS,
  alertTimeNote,
  answerProblem,
  complaintIsMine,
  dueBadge,
  hasUnseen,
  insertText,
  mergeDraft,
  messageKind,
  questionStatus,
  questionsPath,
} from "../../lib/ilseongQuestions";
import { imageFiles } from "../../lib/ilseongQuestionImage";
import { ChevronLeftIcon } from "../icons";
import IlseongQuestionActions from "./IlseongQuestionActions";
import DrawDialog from "./IlseongQuestionDraw";
import PageDialog from "./IlseongQuestionPages";
import { AttachedPhotos, PhotoButton, PhotoDialog, PhotoRow, photoUrl, usePhotoUpload } from "./IlseongQuestionPhotos";
import { Badge, CheckRow, ErrorNote, FIELD_CLASS, LoadingNote, SMALL_BUTTON, SubjectDot, WarnNote, useIlseongFeedback } from "./IlseongUi";

// 질문 하나 — 학생이 보낸 것을 읽고 [내가 답하기]를 누른 뒤 답을 쓴다.
// 쓰던 글은 멈출 때마다 앱 서버에 저장된다. 1시간 동안 손대지 않으면 앱 서버가 [내가 답하기]를 풀지만 글은 남는다.
// 쓰는 동안 학생이 글을 더 보내면 화면에 나타나고, 읽었다고 누르기 전에는 앱 서버가 답을 받지 않는다.

const REFRESH_MS = 20_000;
const DRAFT_DELAY_MS = 1500;

// 답에 붙이려던 그림. 다른 질문을 잠깐 보고 와도 남아 있게 질문마다 기억한다(화면을 새로 고치면 사라진다)
const keptPhotos = new Map();

export default function IlseongQuestionDetail({ id, backTo, nextTo, templates, closeReasons, onChanged }) {
  const url = `/api/admin/questions/${id}`;
  const question = useIlseongData(url, { refreshMs: REFRESH_MS });
  const { confirm, toast } = useIlseongFeedback();
  const detail = question.data;
  const { setData, reload } = question;

  const [text, setText] = useState("");
  const [photos, setPhotos] = useState(() => keptPhotos.get(id) ?? []);
  const [seenId, setSeenId] = useState(0);
  const [saved, setSaved] = useState("");
  const [leftover, setLeftover] = useState("");
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [pageTarget, setPageTarget] = useState(null);
  const [drawSource, setDrawSource] = useState(null);
  const clientKey = useRef(null);
  const loadedDraft = useRef(false);
  const upload = usePhotoUpload(photos, setPhotos);

  const mine = Boolean(detail?.answeringByMe);
  const lost = loadedDraft.current && detail && !mine && !sent && (text.trim() || photos.length > 0);

  // 화면을 새로 열었는데 이미 내가 답하는 중이면(새로 고침, 다른 기기) 쓰던 글을 이어 쓴다
  useEffect(() => {
    if (!detail || !mine || loadedDraft.current) return;
    loadedDraft.current = true;
    setText(detail.draft ?? "");
    setSaved(detail.draft ?? "");
    setSeenId(detail.lastMessageId);
  }, [detail, mine]);

  /** 앱 서버가 답한 새 질문을 화면에 넣고 목록도 다시 읽게 한다. */
  const accept = useCallback((next) => {
    setData(next);
    onChanged();
  }, [onChanged, setData]);

  /** 앱 서버에 시키고, 돌려받은 질문으로 화면을 바꾼다. 안 되면 오류를 던진다(누른 창이나 칸이 보여 준다). */
  const act = async (name, method, path, body, done) => {
    setBusy(name);
    try {
      accept(await ilseongAdmin.request(method, `${url}${path}`, body));
      if (done) toast(done);
    } catch (requestError) {
      // 그사이 달라진 것(다른 사람이 답하는 중, 학생의 새 글)을 바로 보여 준다
      if (requestError.status === 409 || requestError.status === 404) void reload({ quiet: true });
      throw requestError;
    } finally {
      setBusy(null);
    }
  };

  /** 답 쓰는 칸 위에 오류를 보여 주는 일. 되면 true. */
  const run = async (...args) => {
    setError(null);
    try {
      await act(...args);
      return true;
    } catch (requestError) {
      setError(requestError);
      return false;
    }
  };

  const claim = async (takeover) => {
    if (takeover) {
      const ok = await confirm({
        title: "이어받을까요?",
        message: `${detail.answering} 님이 답하는 중이에요. 이어받으면 쓰던 글이 나에게 오고, ${detail.answering} 님은 보낼 수 없게 돼요. 먼저 슬랙에서 물어보는 것이 좋아요.`,
        confirm: "이어받기",
      });
      if (!ok) return;
    }
    setSent(null);
    setBusy("claim");
    setError(null);
    try {
      const next = await ilseongAdmin.request("POST", `${url}/claim`, { takeover: Boolean(takeover) });
      loadedDraft.current = true;
      const merged = mergeDraft({ mine: text, saved, draft: next.draft });
      setText(merged.text);
      setLeftover(merged.leftover);
      setSaved(next.draft ?? "");
      setSeenId(next.lastMessageId);
      clientKey.current = null;
      accept(next);
    } catch (requestError) {
      setError(requestError);
      void reload({ quiet: true });
    } finally {
      setBusy(null);
    }
  };

  // 쓰던 글 저장: 손을 멈추면
  useEffect(() => {
    if (!mine || !loadedDraft.current || text === saved || busy === "ANSWER" || busy === "ASK_BACK") return undefined;
    const timer = window.setTimeout(async () => {
      try {
        const { lastMessageId } = await ilseongAdmin.request("PUT", `${url}/draft`, { text });
        setSaved(text);
        if (lastMessageId > seenId) void reload({ quiet: true });
      } catch (draftError) {
        setError(draftError);
        if (draftError.status === 409 || draftError.status === 404) {
          void reload({ quiet: true });
          onChanged();
        }
      }
    }, DRAFT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text, saved, mine, busy, url, seenId, reload, onChanged]);

  useEffect(() => {
    if (photos.length > 0) keptPhotos.set(id, photos);
    else keptPhotos.delete(id);
  }, [id, photos]);

  // 손을 멈추기 전에 다른 질문으로 옮겨 가면 그때까지 쓴 글을 바로 저장한다
  const leaving = useRef(null);
  leaving.current = mine && loadedDraft.current && text !== saved ? text : null;
  useEffect(() => () => {
    if (leaving.current !== null) ilseongAdmin.request("PUT", `${url}/draft`, { text: leaving.current }).catch(() => {});
  }, [url]);

  // 붙인 그림은 앱 서버의 쓰던 글에 남지 않는다. 그림이 있거나 저장 전이면 창을 닫기 전에 묻는다
  const unsaved = mine && (photos.length > 0 || text !== saved);
  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const send = async (kind) => {
    const problem = answerProblem({ text, photos });
    if (problem) {
      setError(new Error(problem));
      return;
    }
    if (kind === "ASK_BACK") {
      const ok = await confirm({
        title: "되물어 볼까요?",
        message: "질문이 무엇인지 알기 어려울 때만 써요. 답할 시간이 멈추고, 학생이 다시 적으면 새로 24시간을 세요.",
        confirm: "되묻기",
      });
      if (!ok) return;
    }
    clientKey.current ??= crypto.randomUUID();
    const ok = await run(kind, "POST", "/answer", {
      kind,
      text,
      photoIds: photos.map((entry) => entry.id),
      lastMessageId: seenId,
      clientKey: clientKey.current,
    });
    if (!ok) return;
    const later = alertTimeNote();
    toast(kind === "ASK_BACK" ? "되물었어요" : "답을 보냈어요");
    setSent({ kind, later });
    setText("");
    setSaved("");
    setLeftover("");
    setPhotos([]);
    loadedDraft.current = false;
    clientKey.current = null;
  };

  const release = async () => {
    if (photos.length > 0) {
      const ok = await confirm({ title: "그만 답할까요?", message: "쓰던 글은 남지만 붙인 그림은 사라져요.", confirm: "그만 답하기" });
      if (!ok) return;
    }
    if (await run("release", "POST", "/release", {}, "다른 운영진이 답할 수 있어요")) {
      loadedDraft.current = false;
      setText("");
      setSaved("");
      setLeftover("");
      setPhotos([]);
    }
  };

  const draw = (next) => {
    setPhoto(null);
    setPageTarget(null);
    setDrawSource(next);
  };

  if (question.error?.code === "QUESTION_GONE" || error?.code === "QUESTION_GONE") {
    return (
      <Shell backTo={backTo}>
        <p className="py-14 text-center text-[15px] text-slate-600">학생이 이 질문을 지웠어요. 답하지 않아도 돼요.</p>
      </Shell>
    );
  }
  if (!detail) {
    return (
      <Shell backTo={backTo}>
        <ErrorNote error={question.error} onRetry={() => void reload()} />
        {question.loading ? <LoadingNote /> : null}
      </Shell>
    );
  }

  const due = dueBadge(detail);
  const status = questionStatus(detail.status);
  const unseen = mine && hasUnseen(detail, seenId);
  // 아래의 안내가 이미 알려 주는 오류는 두 번 보여 주지 않는다: 학생의 새 글([읽었어요] 안내), 답하기가 풀림(이어받음 안내)
  const told = (unseen && error?.code === "NEW_MESSAGE") || (lost && ["ALREADY_ANSWERING", "NOT_ANSWERING"].includes(error?.code));
  const myText = lost ? text : leftover;
  const studentPhotos = detail.messages.filter((message) => !message.staff).flatMap((message) => message.photos);
  const answeredByMe = complaintIsMine(detail);
  const canDraw = mine && photos.length < ANSWER_PHOTOS;
  const openPage = (answers) => setPageTarget({ bookId: detail.bookId, book: detail.book, page: detail.page, answers });

  return (
    <Shell backTo={backTo}>
      <header className="border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-1 text-lg font-bold text-slate-950"><SubjectDot color={detail.subjectColor} size={10} />{detail.book} {detail.page}쪽</h2>
          {due ? <Badge tone={due.tone}>{due.text}</Badge> : <Badge tone={status.tone}>{status.label}</Badge>}
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          막힌 곳: <strong className="font-semibold text-slate-900">{detail.stuckLabel}</strong>
          {detail.dueText && detail.status === "WAITING" ? <> · {detail.dueText}까지 답하기</> : null}
        </p>
        <p className="mt-1 text-[13px] text-slate-500">
          학생 {detail.studentNo}
          {detail.studentQuestions > 1 ? <> · <Link className="font-semibold text-brand hover:underline" to={questionsPath({ show: "all", student: detail.studentNo })}>이 학생의 질문 {detail.studentQuestions}개 보기</Link></> : " · 첫 질문"}
          {detail.blockedUntil ? <> · <span className="text-rose-700">{formatDateTime(detail.blockedUntil)}까지 질문 막음</span></> : null}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={`btn-secondary ${SMALL_BUTTON}`} onClick={() => openPage(false)} type="button">교재 {detail.page}쪽 보기</button>
          {detail.answerStartPage ? <button className={`btn-secondary ${SMALL_BUTTON}`} onClick={() => openPage(true)} type="button">해설 보기</button> : null}
        </div>
      </header>

      {detail.complaint && !detail.complaintDoneAt ? (
        <div className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm leading-relaxed text-rose-800">
          <p className="font-semibold">학생이 답변에 문제가 있다고 알렸어요({formatDateTime(detail.complaintAt)}).</p>
          <p className="mt-1 whitespace-pre-line break-words">{detail.complaint}</p>
          {answeredByMe ? (
            <p className="mt-2">내가 쓴 답이에요. 틀렸으면 그 답의 [고치기]로 고쳐 주세요. 마지막 확인은 다른 운영진이 해요.</p>
          ) : (
            <>
              <p className="mt-2">답을 읽어 보고, 틀렸으면 그 답의 [고치기]로 고친 뒤 눌러 주세요.</p>
              <button className={`btn-secondary mt-2 !bg-white ${SMALL_BUTTON}`} disabled={busy !== null} onClick={() => void run("complaint", "POST", "/complaint-done", {}, "확인했다고 표시했어요")} type="button">확인했어요</button>
            </>
          )}
        </div>
      ) : null}

      <ol className="mt-5 space-y-5">
        {detail.messages.map((message) => (
          <Message
            canEdit={message.staff && message.kind !== "CLOSE"}
            key={message.id}
            message={message}
            onEdit={(body) => act(`edit-${message.id}`, "PATCH", `/messages/${message.id}`, body, "답을 고쳤어요")}
            onOpenPhoto={(entry) => setPhoto({ ...entry, student: !message.staff })}
          />
        ))}
      </ol>
      {detail.understood ? <p className="mt-4 text-center text-sm text-slate-500">학생이 [이해했어요]를 눌렀어요.</p> : null}

      <div className="mt-6 border-t border-slate-100 pt-5">
        {sent ? (
          <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm leading-relaxed text-emerald-800" role="status">
            <p className="font-semibold">{sent.kind === "ASK_BACK" ? "학생에게 되물었어요." : "답을 보냈어요."}</p>
            {sent.later ? <p>{sent.later}.</p> : null}
            {nextTo ? <Link className={`btn-primary mt-2 !w-auto ${SMALL_BUTTON}`} to={nextTo}>다음 질문 답하기</Link> : null}
          </div>
        ) : null}
        {told ? null : <ErrorNote className="mb-4" error={error} />}
        {lost ? (
          <WarnNote className="mb-4">
            {detail.answering ? `${detail.answering} 님이 이어받아서 보낼 수 없어요.` : "1시간 동안 쓰지 않아서 답하기가 풀렸어요. [내가 답하기]를 누르면 이어 쓸 수 있어요."}
          </WarnNote>
        ) : null}

        {mine ? (
          <Editor
            busy={busy}
            canDraw={canDraw}
            detail={detail}
            onBlankDraw={() => draw({ blank: true, title: "빈 종이" })}
            onDrawPhoto={(entry) => draw({ url: photoUrl(entry), title: "그림" })}
            onOpenPage={openPage}
            onRelease={() => void release()}
            onSeen={() => { setSeenId(detail.lastMessageId); setError(null); }}
            onSend={(kind) => void send(kind)}
            photos={photos}
            saved={saved}
            setPhotos={setPhotos}
            setText={setText}
            studentPhotos={studentPhotos}
            templates={templates}
            text={text}
            unseen={unseen}
            upload={upload}
          />
        ) : detail.answering ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3.5">
            <p className="text-[15px] font-semibold text-slate-800">{detail.answering} 님이 답하는 중이에요.</p>
            <button className={`btn-secondary ${SMALL_BUTTON}`} disabled={busy !== null} onClick={() => void claim(true)} type="button">이어받기</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button className={`${detail.status === "WAITING" ? "btn-primary !w-auto" : "btn-secondary"} !px-6`} disabled={busy !== null} onClick={() => void claim(false)} type="button">
              {busy === "claim" ? <BusyText>여는 중</BusyText> : detail.status === "WAITING" ? "내가 답하기" : "답을 하나 더 쓰기"}
            </button>
            <p className="min-w-0 flex-1 text-sm leading-relaxed text-slate-500">
              {detail.status === "WAITING"
                ? `누르면 다른 운영진에게 내가 답하는 중이라고 보여요.${detail.draft ? " 쓰던 글이 남아 있어요." : ""}`
                : detail.status === "ASKED" ? "학생이 다시 적으면 답할 질문으로 돌아와요." : "학생이 이어 물으면 답할 질문으로 돌아와요."}
            </p>
          </div>
        )}
      </div>

      {myText.trim() ? (
        <div className="mt-4 rounded-xl border border-slate-200 px-4 py-3">
          <p className="text-[13px] font-semibold text-slate-600">이 화면에 남아 있는 내 글(저장되지 않았어요)</p>
          <p className="mt-1 max-h-60 overflow-y-auto whitespace-pre-line break-words text-sm leading-relaxed text-slate-800">{myText}</p>
          {lost ? null : <button className={`btn-secondary mt-2 ${SMALL_BUTTON}`} onClick={() => setLeftover("")} type="button">필요 없어요</button>}
        </div>
      ) : null}

      <IlseongQuestionActions busy={busy} closeReasons={closeReasons} detail={detail} onRun={act} onSettled={() => { onChanged(); void reload({ quiet: true }); }} seenId={mine ? seenId : detail.lastMessageId} />

      <PhotoDialog
        actions={
          <>
            {photo?.student ? (
              <button
                className="btn-danger-weak !px-4 !py-2"
                disabled={busy !== null}
                onClick={async () => {
                  const ok = await confirm({ title: "이 사진을 지울까요?", message: "얼굴처럼 필요 없는 것이 찍혔을 때만 지워요. 되돌릴 수 없고, 학생에게는 '운영진이 사진을 지웠어요'라고 보여요.", confirm: "지우기", danger: true });
                  if (ok && (await run("photo", "DELETE", `/photos/${photo.id}`, undefined, "사진을 지웠어요"))) setPhoto(null);
                }}
                type="button"
              >
                사진 지우기
              </button>
            ) : null}
            {canDraw && photo ? <button className="btn-primary !w-auto !px-4 !py-2" onClick={() => draw({ url: photoUrl(photo), title: "그림" })} type="button">이 위에 쓰기</button> : null}
          </>
        }
        onClose={() => setPhoto(null)}
        photo={photo}
        title={photo?.student ? "학생이 보낸 그림" : "답에 붙인 그림"}
      />
      <PageDialog
        answerStartPage={detail.answerStartPage}
        mark={detail}
        onClose={() => setPageTarget(null)}
        onDraw={canDraw ? (pageUrl, title) => draw({ url: pageUrl, title }) : null}
        target={pageTarget}
      />
      <DrawDialog
        onClose={() => setDrawSource(null)}
        onDone={async (jpeg) => {
          if ((await upload.add([jpeg])) > 0) setDrawSource(null);
          else throw new Error("그림을 붙이지 못했어요. 다시 해 주세요.");
        }}
        source={drawSource}
      />
    </Shell>
  );
}

function Shell({ backTo, children }) {
  return (
    <section aria-label="질문" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <Link className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-slate-900 lg:hidden" to={backTo}><ChevronLeftIcon size={16} />목록</Link>
      {children}
    </section>
  );
}

// ── 주고받은 글 ──────────────────────────────────────────────

function Message({ message, canEdit, onEdit, onOpenPhoto }) {
  const [editing, setEditing] = useState(false);
  return (
    <li className={message.staff ? "sm:pl-10" : "sm:pr-10"}>
      <div className={`rounded-xl px-4 py-3.5 ${message.staff ? "bg-blue-50" : "bg-slate-50"}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-[13px] text-slate-500">
            <strong className="font-semibold text-slate-800">{message.staff ? message.staffName ?? "운영진" : "학생"}</strong> · {messageKind(message.kind)} · {formatDateTime(message.createdAt)}
            {message.editedAt ? ` · ${formatDateTime(message.editedAt)}에 고침` : ""}
          </p>
          {canEdit && !editing ? <button className="text-[13px] font-semibold text-brand hover:underline" onClick={() => setEditing(true)} type="button">고치기</button> : null}
        </div>
        {editing ? (
          <EditForm
            message={message}
            onCancel={() => setEditing(false)}
            onSave={async (body) => {
              await onEdit(body);
              setEditing(false);
            }}
          />
        ) : (
          <div className="mt-2 space-y-3">
            {message.body ? <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-slate-900">{message.body}</p> : null}
            <PhotoRow label={message.staff ? "답의" : "학생의"} onOpen={onOpenPhoto} photos={message.photos} />
            {message.removedPhotos > 0 ? <p className="text-[13px] text-slate-500">운영진이 지운 사진 {message.removedPhotos}장</p> : null}
          </div>
        )}
        {message.old.length > 0 ? (
          <details className="mt-3 text-[13px] text-slate-500">
            <summary className="cursor-pointer font-semibold">고치기 전 글 보기(학생에게는 보이지 않아요)</summary>
            <ul className="mt-2 space-y-2">
              {message.old.map((entry) => (
                <li className="rounded-lg bg-white/70 px-3 py-2" key={entry.changedAt}>
                  <p>{entry.changedBy} · {formatDateTime(entry.changedAt)}에 바꿈</p>
                  <p className="mt-1 whitespace-pre-line break-words text-slate-700">{entry.body || "(글 없음)"}</p>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </li>
  );
}

function EditForm({ message, onSave, onCancel }) {
  const [text, setText] = useState(message.body ?? "");
  const [photos, setPhotos] = useState(message.photos);
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const upload = usePhotoUpload(photos, setPhotos);
  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSave({ text, photoIds: photos.map((photo) => photo.id), notifyStudent: notify });
    } catch (saveError) {
      setError(saveError);
      setBusy(false);
    }
  };
  return (
    <form className="mt-2 space-y-3" onPaste={(event) => pasteImages(event, upload)} onSubmit={(event) => void save(event)}>
      <textarea aria-label="고칠 답" className={`${FIELD_CLASS} leading-relaxed`} maxLength={ANSWER_MAX} onChange={(event) => setText(event.target.value)} rows={6} value={text} />
      <AttachedPhotos onChange={setPhotos} photos={photos} upload={upload} />
      <PhotoButton disabled={busy || upload.uploading || photos.length >= ANSWER_PHOTOS} onFiles={(files) => void upload.add(files)} />
      <CheckRow checked={notify} disabled={busy} onChange={setNotify}>학생에게 답을 고쳤다고 알리기. 맞춤법처럼 작은 것만 고쳤으면 꺼 주세요.</CheckRow>
      <ErrorNote error={error} />
      <div className="flex gap-2">
        <button className={`btn-primary !w-auto ${SMALL_BUTTON}`} disabled={busy || upload.uploading || Boolean(answerProblem({ text, photos }))} type="submit">{busy ? <BusyText>저장 중</BusyText> : "고친 답 저장"}</button>
        <button className={`btn-secondary ${SMALL_BUTTON}`} disabled={busy} onClick={onCancel} type="button">취소</button>
      </div>
    </form>
  );
}

function pasteImages(event, upload) {
  const files = imageFiles(event.clipboardData);
  if (files.length === 0) return;
  event.preventDefault();
  void upload.add(files);
}

// ── 답 쓰기 ──────────────────────────────────────────────────

function Editor({ detail, text, setText, saved, photos, setPhotos, upload, templates, studentPhotos, unseen, onSeen, canDraw, busy, onSend, onRelease, onBlankDraw, onDrawPhoto, onOpenPage }) {
  const area = useRef(null);
  const [panel, setPanel] = useState(null);
  const [dragging, setDragging] = useState(false);
  const sending = busy === "ANSWER" || busy === "ASK_BACK";
  const full = photos.length >= ANSWER_PHOTOS;

  const insert = (body) => {
    const field = area.current;
    const next = insertText(text, field?.selectionStart ?? text.length, field?.selectionEnd ?? text.length, body);
    setText(next.text);
    setPanel(null);
    window.requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(next.caret, next.caret);
    });
  };
  const toggle = (name) => setPanel((current) => (current === name ? null : name));

  return (
    <div
      className={`rounded-2xl ${dragging ? "outline-dashed outline-2 outline-offset-8 outline-brand" : ""}`}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
      onDragOver={(event) => {
        if (![...(event.dataTransfer?.types ?? [])].includes("Files")) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const files = imageFiles(event.dataTransfer);
        if (files.length > 0) void upload.add(files);
      }}
      onPaste={(event) => pasteImages(event, upload)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-slate-950">답 쓰기</h3>
        <button className="text-sm font-semibold text-slate-500 hover:text-slate-800" disabled={busy !== null} onClick={onRelease} type="button">그만 답하기</button>
      </div>

      {unseen ? (
        <WarnNote className="mt-3">
          <span className="font-semibold">쓰는 동안 학생이 글을 더 보냈어요.</span> 위에서 읽어 보고 눌러 주세요.
          <button className={`btn-secondary ml-2 !bg-white ${SMALL_BUTTON}`} onClick={onSeen} type="button">읽었어요</button>
        </WarnNote>
      ) : null}

      <textarea
        aria-label="답"
        className={`${FIELD_CLASS} mt-3 min-h-[180px] leading-relaxed`}
        maxLength={ANSWER_MAX}
        onChange={(event) => setText(event.target.value)}
        placeholder={"학생이 어디까지 맞았는지, 막힌 줄이 왜 그렇게 되는지 적어 주세요.\n수식은 [그림 위에 쓰기]로 손으로 써서 붙일 수 있어요."}
        ref={area}
        rows={8}
        value={text}
      />
      <div className="mt-1 flex items-center justify-between text-[13px] text-slate-400">
        <span aria-live="polite">{text === saved ? (text ? "쓰던 글을 저장했어요" : "") : "저장 중"}</span>
        <span className="tabular-nums">{text.length.toLocaleString("ko-KR")} / {ANSWER_MAX.toLocaleString("ko-KR")}자</span>
      </div>

      <div className="mt-3 space-y-3 empty:hidden"><AttachedPhotos onChange={setPhotos} onDraw={canDraw ? onDrawPhoto : null} photos={photos} upload={upload} /></div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <PhotoButton disabled={sending || upload.uploading || full} onFiles={(files) => void upload.add(files)} />
        <button aria-expanded={panel === "draw"} className={`btn-secondary ${SMALL_BUTTON}`} disabled={sending || !canDraw} onClick={() => toggle("draw")} type="button">그림 위에 쓰기</button>
        <button aria-expanded={panel === "template"} className={`btn-secondary ${SMALL_BUTTON}`} disabled={sending} onClick={() => toggle("template")} type="button">자주 쓰는 답</button>
        {full
          ? <span className="text-[13px] text-slate-500">그림은 {ANSWER_PHOTOS}장까지 붙일 수 있어요.</span>
          : <span className="hidden text-[13px] text-slate-500 sm:inline">복사한 그림은 Ctrl+V로 바로 붙어요.</span>}
      </div>

      {panel === "draw" ? (
        <div className="mt-3 rounded-xl border border-slate-200 p-4">
          <p className="text-sm font-semibold text-slate-800">무엇 위에 쓸까요?</p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            {studentPhotos.map((photo, index) => (
              <button className="w-28 text-center text-[13px] font-semibold text-slate-600 hover:text-brand" key={photo.id} onClick={() => { setPanel(null); onDrawPhoto(photo); }} type="button">
                <img alt="" className="mb-1 block h-28 w-full rounded-lg border border-slate-200 bg-white object-contain" src={photoUrl(photo)} />
                학생 그림 {index + 1}
              </button>
            ))}
            <button className="w-28 text-center text-[13px] font-semibold text-slate-600 hover:text-brand" onClick={() => { setPanel(null); onBlankDraw(); }} type="button">
              <span className="mb-1 block h-28 w-full rounded-lg border border-slate-300 bg-white" />
              빈 종이
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className={`btn-secondary ${SMALL_BUTTON}`} onClick={() => { setPanel(null); onOpenPage(false); }} type="button">교재에서 고르기</button>
            {detail.answerStartPage ? <button className={`btn-secondary ${SMALL_BUTTON}`} onClick={() => { setPanel(null); onOpenPage(true); }} type="button">해설에서 고르기</button> : null}
          </div>
        </div>
      ) : null}
      {panel === "template" ? (
        <div className="mt-3 rounded-xl border border-slate-200 p-2">
          {templates.length === 0 ? <p className="px-2 py-3 text-sm text-slate-500">아직 없어요. 설정에서 만들 수 있어요.</p> : null}
          <ul className="max-h-72 overflow-y-auto">
            {templates.map((template) => (
              <li key={template.id}>
                <button className="w-full rounded-lg px-3 py-2.5 text-left hover:bg-slate-50" onClick={() => insert(template.body)} type="button">
                  <span className="block text-sm font-semibold text-slate-900">{template.title}</span>
                  <span className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-slate-500">{template.body}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <button className="btn-secondary !px-5" disabled={busy !== null || upload.uploading || unseen} onClick={() => onSend("ASK_BACK")} type="button">{busy === "ASK_BACK" ? <BusyText>보내는 중</BusyText> : "되묻기"}</button>
        <button className="btn-primary !w-auto !px-6" disabled={busy !== null || upload.uploading || unseen} onClick={() => onSend("ANSWER")} type="button">{busy === "ANSWER" ? <BusyText>보내는 중</BusyText> : "답 보내기"}</button>
      </div>
    </div>
  );
}
