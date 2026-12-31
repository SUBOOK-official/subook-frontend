// 「일성월심 앱」 › 질문 화면의 계산과 문구. 화면 없이 시험할 수 있게 여기에 둔다.
//
// 학생이 교재의 쪽을 짚어 물으면 운영진이 24시간 안에(일요일·쉬는 날 제외) 답한다(앱 저장소 docs/adr/0067).
// 답할 시각과 상태는 앱 서버가 정한다. 여기서는 읽는 말로 바꾸기만 한다. 글자 수 한도는 앱 서버와 같다.

export const ANSWER_MAX = 4000;
export const ANSWER_PHOTOS = 5;
export const FAQ_QUESTION_MAX = 300;
export const NAME_MAX = 20;
export const TEMPLATE_TITLE_MAX = 40;
export const TEMPLATE_BODY_MAX = 2000;
export const PAUSE_MESSAGE_MAX = 200;

/** 질문 화면 안의 네 가지 일. */
export const QUESTION_TABS = [
  { key: "", label: "답하기" },
  { key: "faq", label: "자주 묻는 질문" },
  { key: "stats", label: "숫자" },
  { key: "settings", label: "설정" },
];

/** 답하기 목록의 나누기. count = 앱 서버가 세어 주는 수의 이름. */
export const QUESTION_SHOWS = [
  { key: "waiting", label: "답할 질문", count: "waiting", empty: "답할 질문이 없어요. 새 질문이 오면 슬랙으로 알려 드려요." },
  { key: "asked", label: "되물은 질문", count: "asked", empty: "학생의 답을 기다리는 질문이 없어요." },
  { key: "done", label: "답한 질문", count: null, empty: "아직 답한 질문이 없어요." },
  { key: "complaint", label: "확인할 답변", count: "complaints", empty: "학생이 문제가 있다고 알린 답변이 없어요." },
];

const STATUS = {
  WAITING: { label: "답할 질문", tone: "blue" },
  ASKED: { label: "학생의 답을 기다려요", tone: "orange" },
  ANSWERED: { label: "답했어요", tone: "green" },
  CLOSED: { label: "끝났어요", tone: "grey" },
};

export const questionStatus = (status) => STATUS[status] ?? { label: status, tone: "grey" };

const MESSAGE_KINDS = {
  QUESTION: "질문",
  MORE: "덧붙임",
  FOLLOWUP: "이어 물음",
  ANSWER: "답",
  ASK_BACK: "되물음",
  CLOSE: "답하지 않고 끝냄",
};

export const messageKind = (kind) => MESSAGE_KINDS[kind] ?? kind;

/** 질문 화면의 주소. 빈 것은 넣지 않는다. */
export function questionsPath({ tab, id, show, subject, student } = {}) {
  const query = new URLSearchParams({ view: "questions" });
  if (tab) query.set("tab", tab);
  if (show && show !== "waiting") query.set("show", show);
  if (subject) query.set("subject", subject);
  if (student) query.set("student", String(student));
  if (id) query.set("question", String(id));
  return `/admin/ilseong?${query}`;
}

const MINUTE = 60_000;

function span(minutes) {
  if (minutes < 60) return `${minutes}분`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)}시간`;
  return `${Math.floor(minutes / 1440)}일`;
}

/**
 * 답할 때까지 남은 시간을 한마디로: "2시간 남음", "30분 지남". 4시간 안쪽이면 주황, 지났으면 빨강.
 * 답을 기다리는 질문이 아니면 null.
 */
export function dueBadge(question, nowMs = Date.now()) {
  if (question?.status !== "WAITING" || !question.dueAt) return null;
  const left = Date.parse(question.dueAt) - nowMs;
  if (!Number.isFinite(left)) return null;
  if (left < 0) return { tone: "red", text: `${span(Math.max(1, Math.floor(-left / MINUTE)))} 지남` };
  const minutes = Math.max(1, Math.floor(left / MINUTE));
  return { tone: minutes < 240 ? "orange" : "grey", text: `${span(minutes)} 남음` };
}

/** 목록 한 줄의 아랫줄: 막힌 곳, 이어 물은 횟수, 그림 수, 누가 답하는 중인지. */
export function rowNotes(row) {
  const notes = [row.stuckLabel];
  if (row.followUps > 0) notes.push(`이어 물음 ${row.followUps}번`);
  if (row.photoCount > 0) notes.push(`그림 ${row.photoCount}장`);
  if (row.answeringByMe) notes.push("내가 답하는 중");
  else if (row.answering) notes.push(`${row.answering} 님이 답하는 중`);
  return notes.filter(Boolean);
}

/** 답을 쓰는 동안 새로 온 학생의 글이 있는가. seenId = 답을 쓰기 시작할 때 읽은 마지막 글. */
export function hasUnseen(detail, seenId) {
  return (detail?.messages ?? []).some((message) => !message.staff && message.id > seenId);
}

/** 학생이 문제가 있다고 알린 답이 내 답인가. 앱 서버와 같게, 알리기 바로 앞의 운영진 글로 본다. 내 답은 내가 확인을 끝낼 수 없다. */
export function complaintIsMine(detail) {
  const at = Date.parse(detail?.complaintAt ?? "");
  return (detail?.messages ?? []).filter((message) => message.staff && Date.parse(message.createdAt) < at).at(-1)?.mine ?? false;
}

/** 지금 보내면 학생에게 알림이 언제 가는지. 밤 11시부터 아침 8시까지는 아침 8시에 간다(한국 시간). */
export function alertTimeNote(nowMs = Date.now()) {
  const hour = new Date(nowMs + 9 * 60 * MINUTE).getUTCHours();
  if (hour >= 23) return "학생에게 가는 알림은 내일 아침 8시에 울려요";
  if (hour < 8) return "학생에게 가는 알림은 아침 8시에 울려요";
  return null;
}

/** 보내기 전에 고칠 것. 없으면 null. */
export function answerProblem({ text, photos }) {
  const body = String(text ?? "").trim();
  if (!body && !(photos?.length > 0)) return "답을 쓰거나 그림을 붙여 주세요.";
  if (body.length > ANSWER_MAX) return `글은 ${ANSWER_MAX.toLocaleString("ko-KR")}자까지 쓸 수 있어요.`;
  return null;
}

/**
 * 답하기를 다시 잡았을 때 이어 쓸 글. mine = 이 화면에 남은 글, saved = 내가 마지막으로 저장한 글, draft = 앱 서버에 남은 글.
 * 그사이 다른 운영진이 글을 바꿨으면 그 글을 지키고, 내 글은 leftover로 따로 보여 준다.
 */
export function mergeDraft({ mine, saved, draft }) {
  const server = draft ?? "";
  if (!mine.trim() || mine === server) return { text: server, leftover: "" };
  if (!server || server === saved) return { text: mine, leftover: "" };
  return { text: server, leftover: mine };
}

/** 쓰던 글의 커서 자리에 글을 끼운다. 앞뒤가 비어 있지 않으면 줄을 바꾼다. */
export function insertText(text, start, end, insert) {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const head = before && !before.endsWith("\n") ? "\n" : "";
  const tail = after && !after.startsWith("\n") ? "\n" : "";
  return { text: `${before}${head}${insert}${tail}${after}`, caret: before.length + head.length + insert.length };
}

/** 학생이 고른 자리("x,y,w,h", 쪽의 가로·세로를 1로 본 값)를 퍼센트로. 읽을 수 없으면 null. */
export function areaBox(area) {
  const parts = String(area ?? "").split(",").map(Number);
  if (parts.length !== 4 || parts.some((value) => !Number.isFinite(value) || value < 0 || value > 1)) return null;
  const [x, y, w, h] = parts;
  if (w < 0.01 || h < 0.01) return null;
  const percent = (value) => `${Math.round(Math.min(1, value) * 10000) / 100}%`;
  return { left: percent(x), top: percent(y), width: percent(Math.min(w, 1 - x)), height: percent(Math.min(h, 1 - y)) };
}

/** 0–1 비율을 퍼센트로. 셀 것이 없으면 "–". */
export function rateText(rate) {
  return rate === null || rate === undefined ? "–" : `${Math.round(rate * 100)}%`;
}

/** 평균 답변 시간(분)을 "3시간 20분"처럼. */
export function minutesText(minutes) {
  if (minutes === null || minutes === undefined) return "–";
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest}분`;
  return rest === 0 ? `${hours}시간` : `${hours}시간 ${rest}분`;
}

/** 날짜("2027-01-01")를 "2027년 1월 1일 (금)"으로. */
export function dayText(day) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day ?? ""));
  if (!match) return String(day ?? "");
  const [, year, month, date] = match.map(Number);
  const weekday = "일월화수목금토"[new Date(Date.UTC(year, month - 1, date)).getUTCDay()];
  return `${year}년 ${month}월 ${date}일 (${weekday})`;
}

/** 한국 날짜로 오늘에서 며칠 뒤("2027-01-01" 모양). 날짜 고르는 칸의 가장 이른 날에 쓴다. */
export function koreanDay(plusDays = 0, nowMs = Date.now()) {
  return new Date(nowMs + 9 * 60 * MINUTE + plusDays * 86_400_000).toISOString().slice(0, 10);
}

/** 그림을 한도 안의 크기로 줄인다(긴 쪽 기준). */
export function fitLongSide(width, height, longSide) {
  const scale = Math.min(1, longSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** 90도 돌린 그림에서 선의 자리도 함께 돌린다(시계 방향). height = 돌리기 전의 높이. */
export function rotateStrokes(strokes, height) {
  return strokes.map((stroke) => ({ ...stroke, points: stroke.points.map(([x, y, pressure]) => [height - y, x, pressure]) }));
}

/** 관리자에 로그인한 뒤 돌아갈 곳. 슬랙 알림의 주소로 왔다가 로그인한 사람을 그 질문으로 보낸다. */
export function questionReturnPath(from) {
  return typeof from === "string" && /^\/admin\/ilseong(\?|$)/.test(from) ? from : null;
}
