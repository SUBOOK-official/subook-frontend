// 전용 페이지 화면과 검색로봇용 문서(build/ilseongHtml.js)가 함께 쓰는 문구. 그림이나 화면 코드를 여기서 import하지 않는다.
// 문제와 해설은 인쇄본에서 그대로 잘라 낸 것이다. 문항을 바꿀 때는 assets/ilseong-wolsim/solutions의 그림 세 장도 함께 바꾼다.

// 국어·수학·통합사회·통합과학 32권의 해설 쪽수. 속표지와 빈 쪽은 세지 않았다.
export const solutionPageCount = 355;

export const solutions = {
  korean: {
    week: 7,
    number: "D01",
    page: 25,
    solutionPage: 52,
    questionSize: [1120, 1984],
    solutionSize: [1120, 1086],
    summary: "‘ㅔ’와 ‘ㅐ’가 어떻게 다른지 먼저 정리하고, 선지 다섯 개가 왜 맞고 왜 틀린지 하나씩 설명해요.",
  },
  math: {
    week: 1,
    number: "A06",
    page: 6,
    solutionPage: 35,
    questionSize: [1120, 721],
    solutionSize: [1120, 1313],
    summary: "무엇부터 구해야 하는지 알려 주고, 답이 나올 때까지 풀이를 한 줄씩 이어 가요. 마지막 ‘핵심’에는 이 문제를 푸는 열쇠를 적었어요.",
  },
  social: {
    week: 1,
    number: "A21",
    page: 18,
    solutionPage: 42,
    questionSize: [1120, 1882],
    solutionSize: [1120, 1234],
    summary: "갑과 을이 누구인지, 행복을 어떻게 보는지 먼저 정리하고 선지 다섯 개를 하나씩 설명해요.",
  },
  science: {
    week: 1,
    number: "A06",
    page: 9,
    solutionPage: 43,
    questionSize: [1120, 1717],
    solutionSize: [1120, 727],
    summary: "ㄱ, ㄴ, ㄷ이 각각 맞는지 틀리는지 이유와 함께 적고, 단위를 바꿀 때 주의할 점을 ‘핵심’에 정리했어요.",
  },
};
