// 전용 페이지 화면과 검색로봇용 문서(build/ilseongHtml.js)가 함께 쓰는 문구. 그림이나 화면 코드를 여기서 import하지 않는다.
// 문제와 해설은 인쇄본에서 그대로 잘라 낸 것이다. 문항을 바꿀 때는 assets/ilseong-wolsim/solutions의 그림 두 장도 함께 바꾼다.

export const solutionsTitle = ["어디서 틀릴지", "알고 쓴 해설"];

// '함정' 칸은 국어·수학·통합과학 해설에 있고 통합사회에는 거의 없다. 모든 문항에 있다고 쓰지 않는다.
// 한 줄에 [앞, 강조, 뒤]
export const solutionsIntro = [
  ["답만 맞춰 보고 넘어가면 같은 문제를 또 틀려요."],
  ["일성월심 해설은 ", "틀리기 쉬운 곳을 ‘함정’으로", " 따로 짚고,"],
  ["", "오답이 왜 오답인지", "까지 설명해요."],
];

// mistake는 학생이 빠지기 쉬운 생각, answer는 해설이 그 생각을 어떻게 바로잡는지.
// ring은 해설 그림에서 동그라미를 칠 자리다. [위에서 시작하는 곳, 높이] (그림 높이를 100으로 본 값)
export const solutions = {
  korean: {
    week: 7,
    number: "D02",
    page: 25,
    solutionPage: 52,
    questionSize: [1120, 1432],
    solutionSize: [1120, 923],
    ring: [89.5, 10.5],
    mistake: "‘ㄲ’을 자음 두 개로 셌다면?",
    answer: "틀린 설명인 ①이 맞는 말처럼 보였을 거예요. 해설은 그 착각부터 바로잡고, 나머지 선지가 왜 맞는 말인지도 하나씩 설명해요.",
  },
  math: {
    week: 4,
    number: "C02",
    page: 13,
    solutionPage: 38,
    questionSize: [1107, 347],
    solutionSize: [1120, 923],
    ring: [89.8, 10.2],
    mistake: "‘∞ − ∞는 0’이라고 생각했다면?",
    answer: "정답은 0이 아니라 2예요. 해설은 왜 2가 되는지 한 줄씩 보여 주고, 0으로 답하기 쉽다는 점을 ‘함정’에 적었어요.",
  },
  social: {
    week: 5,
    number: "E37",
    page: 28,
    solutionPage: 44,
    questionSize: [1120, 1455],
    solutionSize: [1120, 924],
    ring: [69, 14.5],
    mistake: "‘암묵적 비용 100만 원’이 맞는 말 같다면?",
    answer: "100만 원은 포기한 상품이 아니라 직접 고른 채권의 편익이에요. 해설을 보면 ④가 왜 100만 원이 아니라 90만 원인지 알 수 있어요.",
  },
  science: {
    week: 3,
    number: "E04",
    page: 33,
    solutionPage: 49,
    questionSize: [1120, 1490],
    solutionSize: [1120, 832],
    ring: [82, 18],
    mistake: "충격량이 8 N·s로 나왔다면?",
    answer: "삼각형의 넓이를 구하면서 2로 나누지 않은 거예요. 해설에는 이 8이 어디서 나온 값인지까지 적혀 있어요.",
  },
};
