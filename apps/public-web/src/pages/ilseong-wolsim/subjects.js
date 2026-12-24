import koreanQuestion from "../../assets/ilseong-wolsim/korean-question-detail.png";
import scienceQuestion from "../../assets/ilseong-wolsim/science-question.png";
import socialQuestion from "../../assets/ilseong-wolsim/social-question.png";

const mathSchedule = [
  ["1~3주", "대수"],
  ["4~6주", "미적분Ⅰ"],
  ["7~8주", "확률과 통계"],
];

export const subjects = {
  korean: {
    label: "국어",
    title: "어떤 지문이 나와도 흔들리지 않도록",
    description: "‘작품으로 익히기’와 ‘대표지문 분석하기’를 통해 개념을 적용 학습하고, 어떤 지문에서도 정답의 근거를 스스로 찾아낼 수 있도록 구성했습니다.",
    schedule: [
      ["1~3주", "문학 · 현대시, 고전시가, 현대·고전 산문"],
      ["4~6주", "독서 · 인문·예술·철학, 법·경제·사회, 과학·기술"],
      ["7~8주", "화법과 언어 Ⅰ·Ⅱ, 융합형 문항"],
    ],
  },
  math: {
    label: "수학",
    title: "이해한 개념을 바로 문제 풀이에 적용할 수 있도록",
    description: "개념을 익힌 직후 2점 문제로 출발해 어려운 3점과 쉬운 4점 문제까지 연습해요.",
    schedule: mathSchedule,
  },
  voca: {
    label: "영어",
    title: "지문에서 만날 단어를 주제별로 25개씩",
    description: "6일 동안 매일 새 단어 25개를 외우고 마지막 날에 한 주 분량을 복습해요.",
    schedule: [
      ["1~6일차", "매일 새로운 단어 25개"],
      ["7일차", "한 주의 150단어 복습"],
      ["8주 동안", "수능 어휘 총 1,200개"],
    ],
  },
  science: {
    label: "통합과학",
    title: "8주 만에 전 범위 개념을 빠짐없이 공부하도록",
    description: "과학의 기본 개념부터 시작해 물질과 생명, 지구 환경과 에너지까지 연결해 공부해요.",
    schedule: [
      ["1~2주", "과학의 언어와 원소의 기원, 물질의 규칙성과 성질"],
      ["3~4주", "지구시스템과 역학 시스템, 생명 시스템"],
      ["5~6주", "지구의 역사와 화학 변화, 화학 변화와 생태계"],
      ["7~8주", "지구 환경과 에너지, 과학과 미래 사회"],
    ],
  },
  social: {
    label: "통합사회",
    title: "8주 만에 전 범위 개념을 빠짐없이 공부하도록",
    description: "매주 핵심 용어를 사례와 함께 정리하고 기출과 변형 문제로 자료 읽기를 연습해요.",
    schedule: [
      ["매주", "핵심 용어와 사례 정리"],
      ["주간 복습", "기출과 변형 문제로 자료 읽기"],
      ["8주차", "지리·법·윤리를 연결하는 융합형 문항"],
    ],
  },
  arrival: {
    label: "수학 도착편",
    title: "출발편에서 익힌 개념을 한 번 더, 내 힘으로",
    description: "킬러 문항을 제외한 4점 문항을 모아 약 200p 정도의 분량으로 구성한 N제예요. 출발편 진도에 맞춰 적용 문제를 풀어 보세요.",
    schedule: mathSchedule,
  },
};

export const questions = {
  korean: {
    page: 39,
    number: "03",
    image: koreanQuestion,
    connections: [
      ["언어와 매체", "의 ‘국어의 문법 요소(양태 표현)’와"],
      ["화법과 작문", "의 ‘대화의 원리와 실제’를 연결한 문항이에요."],
    ],
  },
  social: {
    page: 22,
    image: socialQuestion,
    connections: [
      ["한국지리", "의 ‘갯벌의 생태적 가치와 간척 사업’,"],
      ["정치와 법", "의 ‘사법 절차를 통한 권리 구제’,"],
      ["생활과 윤리", "의 ‘환경 윤리와 미래 세대에 대한 책임’을 연결한 문항이에요."],
    ],
  },
  science: {
    page: 30,
    number: "대표 예제 1",
    image: scienceQuestion,
    connections: [
      ["화학", "의 ‘철 이온의 산화’와"],
      ["지구과학", "의 ‘대기 조성 변화와 오존층 형성’을 연결한 문항이에요."],
    ],
  },
};
