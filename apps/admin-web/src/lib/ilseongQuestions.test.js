import test from "node:test";
import assert from "node:assert/strict";
import {
  alertTimeNote,
  answerProblem,
  areaBox,
  complaintIsMine,
  dayText,
  dueBadge,
  fitLongSide,
  hasUnseen,
  insertText,
  koreanDay,
  mergeDraft,
  minutesText,
  questionReturnPath,
  questionsPath,
  rateText,
  rotateStrokes,
  rowNotes,
} from "./ilseongQuestions.js";

const at = (text) => Date.parse(text);

test("질문 화면의 주소: 빈 것과 기본값은 넣지 않는다", () => {
  assert.equal(questionsPath(), "/admin/ilseong?view=questions");
  assert.equal(questionsPath({ show: "waiting", id: 7 }), "/admin/ilseong?view=questions&question=7");
  assert.equal(questionsPath({ show: "all", student: 1042, subject: "SCI" }), "/admin/ilseong?view=questions&show=all&subject=SCI&student=1042");
  assert.equal(questionsPath({ tab: "settings" }), "/admin/ilseong?view=questions&tab=settings");
});

test("남은 시간: 지났으면 빨강, 네 시간 안쪽이면 주황", () => {
  const due = (dueAt) => dueBadge({ status: "WAITING", dueAt }, at("2027-03-04T12:00:00Z"));
  assert.deepEqual(due("2027-03-04T14:10:00Z"), { tone: "orange", text: "2시간 남음" });
  assert.deepEqual(due("2027-03-04T16:00:00Z"), { tone: "grey", text: "4시간 남음" });
  assert.deepEqual(due("2027-03-04T12:00:20Z"), { tone: "orange", text: "1분 남음" });
  assert.deepEqual(due("2027-03-06T13:00:00Z"), { tone: "grey", text: "2일 남음" });
  assert.deepEqual(due("2027-03-04T11:30:00Z"), { tone: "red", text: "30분 지남" });
  assert.equal(dueBadge({ status: "ANSWERED", dueAt: null }), null);
  assert.equal(dueBadge(null), null);
});

test("목록 아랫줄", () => {
  assert.deepEqual(rowNotes({ stuckLabel: "해설이 이해 안 됨", followUps: 2, photoCount: 1, answering: "김운영", answeringByMe: false }), [
    "해설이 이해 안 됨", "이어 물음 2번", "그림 1장", "김운영 님이 답하는 중",
  ]);
  assert.deepEqual(rowNotes({ stuckLabel: "풀다가 막힘", followUps: 0, photoCount: 0, answering: "김운영", answeringByMe: true }), ["풀다가 막힘", "내가 답하는 중"]);
});

test("쓰는 동안 온 학생의 글만 새 글로 본다", () => {
  const detail = { messages: [{ id: 1, staff: false }, { id: 2, staff: true }, { id: 5, staff: false }] };
  assert.equal(hasUnseen(detail, 1), true);
  assert.equal(hasUnseen(detail, 5), false);
  assert.equal(hasUnseen({ messages: [{ id: 9, staff: true }] }, 1), false);
});

test("밤에 보낸 답의 알림은 아침 8시에 울린다", () => {
  assert.match(alertTimeNote(at("2027-03-04T23:00:00+09:00")), /내일 아침 8시/);
  assert.match(alertTimeNote(at("2027-03-04T07:59:00+09:00")), /^학생에게 가는 알림은 아침 8시/);
  assert.equal(alertTimeNote(at("2027-03-04T08:00:00+09:00")), null);
  assert.equal(alertTimeNote(at("2027-03-04T22:59:00+09:00")), null);
});

test("보내기 전에 고칠 것", () => {
  assert.match(answerProblem({ text: "  ", photos: [] }), /답을 쓰거나/);
  assert.equal(answerProblem({ text: "", photos: [{ id: 1 }] }), null);
  assert.equal(answerProblem({ text: "답", photos: [] }), null);
  assert.match(answerProblem({ text: "가".repeat(4001), photos: [] }), /4,000자/);
});

test("자주 쓰는 답은 커서 자리에 줄을 바꿔 끼운다", () => {
  assert.deepEqual(insertText("", 0, 0, "안내"), { text: "안내", caret: 2 });
  assert.deepEqual(insertText("앞뒤", 1, 1, "안내"), { text: "앞\n안내\n뒤", caret: 4 });
  assert.deepEqual(insertText("앞\n", 2, 2, "안내"), { text: "앞\n안내", caret: 4 });
  assert.deepEqual(insertText("앞고른곳뒤", 1, 4, "안내"), { text: "앞\n안내\n뒤", caret: 4 });
});

test("학생이 고른 자리", () => {
  assert.deepEqual(areaBox("0.1,0.25,0.5,0.2"), { left: "10%", top: "25%", width: "50%", height: "20%" });
  assert.deepEqual(areaBox("0.8,0.9,0.5,0.5"), { left: "80%", top: "90%", width: "20%", height: "10%" });
  assert.equal(areaBox(null), null);
  assert.equal(areaBox("1,2,3"), null);
  assert.equal(areaBox("0,0,0,0"), null);
});

test("숫자를 읽는 말로", () => {
  assert.equal(rateText(null), "–");
  assert.equal(rateText(0.964), "96%");
  assert.equal(minutesText(null), "–");
  assert.equal(minutesText(45.4), "45분");
  assert.equal(minutesText(180), "3시간");
  assert.equal(minutesText(200), "3시간 20분");
});

test("날짜", () => {
  assert.equal(dayText("2027-01-01"), "2027년 1월 1일 (금)");
  assert.equal(koreanDay(0, at("2026-12-31T15:00:00Z")), "2027-01-01");
  assert.equal(koreanDay(1, at("2026-12-31T14:59:00Z")), "2027-01-01");
});

test("그림 크기와 돌리기", () => {
  assert.deepEqual(fitLongSide(4000, 3000, 2000), { width: 2000, height: 1500 });
  assert.deepEqual(fitLongSide(800, 600, 2000), { width: 800, height: 600 });
  // 세로 100짜리 그림을 시계 방향으로 돌리면 왼쪽 위 점은 오른쪽 위로 간다
  assert.deepEqual(rotateStrokes([{ color: "red", points: [[0, 0, 1], [10, 100, 1]] }], 100), [{ color: "red", points: [[100, 0, 1], [0, 10, 1]] }]);
});

test("로그인한 뒤에는 일성월심 화면의 주소로만 돌아간다", () => {
  assert.equal(questionReturnPath("/admin/ilseong?view=questions&question=3"), "/admin/ilseong?view=questions&question=3");
  assert.equal(questionReturnPath("/admin/ilseong-app"), null);
  assert.equal(questionReturnPath("https://example.com/admin/ilseong"), null);
  assert.equal(questionReturnPath("//example.com"), null);
  assert.equal(questionReturnPath(undefined), null);
});

test("다시 잡은 답은 다른 운영진이 쓴 글을 덮지 않는다", () => {
  assert.deepEqual(mergeDraft({ mine: "", saved: "", draft: "남은 글" }), { text: "남은 글", leftover: "" });
  assert.deepEqual(mergeDraft({ mine: "", saved: "", draft: null }), { text: "", leftover: "" });
  // 한 시간이 지나 풀렸을 뿐이면 이 화면의 글을 이어 쓴다
  assert.deepEqual(mergeDraft({ mine: "저장한 글과 더 쓴 글", saved: "저장한 글", draft: "저장한 글" }), { text: "저장한 글과 더 쓴 글", leftover: "" });
  assert.deepEqual(mergeDraft({ mine: "내 글", saved: "", draft: null }), { text: "내 글", leftover: "" });
  assert.deepEqual(mergeDraft({ mine: "내 글", saved: "내 글", draft: "다른 사람 글" }), { text: "다른 사람 글", leftover: "내 글" });
});

test("학생이 알린 답이 내 답인지", () => {
  const messages = [
    { staff: false, mine: false, createdAt: "2027-03-04T10:00:00Z" },
    { staff: true, mine: true, createdAt: "2027-03-04T11:00:00Z" },
    { staff: true, mine: false, createdAt: "2027-03-04T13:00:00Z" },
  ];
  assert.equal(complaintIsMine({ complaintAt: "2027-03-04T12:00:00Z", messages }), true);
  assert.equal(complaintIsMine({ complaintAt: "2027-03-04T14:00:00Z", messages }), false);
  assert.equal(complaintIsMine({ complaintAt: null, messages }), false);
});
