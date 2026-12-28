import reviewTexts from "./reviewTexts.json" with { type: "json" };

function photo(file, alt) {
  return {
    src: new URL(`../../assets/ilseong-wolsim/reviews/${file}.webp`, import.meta.url).href,
    alt,
  };
}

// 키는 문서의 후기 번호, 파일명은 문서에 사진이 등장하는 순서다.
const photosByReview = {
  1: photo("001", "전 과목 학습지와 노트, 메모지, 타이머를 펼친 모습"),
  2: photo("002", "시의 비유와 상징을 설명하는 국어 학습지 5일차"),
  3: photo("003", "수학 학습지와 남은 시간을 표시하는 타이머"),
  4: photo("004", "일성월심 학습지와 다이어리, 노트, 스티커를 모아 둔 모습"),
  5: photo("005", "체크무늬 상자 위에 놓인 뽀모도로 타이머"),
  6: photo("006", "통합사회 2주차 학습지와 과학, 수학 학습지"),
  7: photo("007", "상자에 담긴 국어와 수학 학습지, 안내 카드와 타이머"),
  8: photo("008", "국어 2주차와 수학 1주차 학습지 표지"),
  9: photo("009", "일성월심 노트 두 권과 캐릭터 메모지"),
  10: photo("010", "수학과 과학 1주차 학습지"),
  11: photo("011", "태블릿에 띄운 일성월심 학습지의 개념 설명"),
  12: photo("012", "학습지 옆에 펼친 여러 색의 과일 스티커"),
  13: photo("013", "국어, 수학, 사회, 과학 학습지를 겹쳐 놓은 모습"),
  14: photo("014", "수학 1주차 학습지 표지"),
  15: photo("015", "하루 공부를 마치고 붙이는 과일 스티커"),
  18: photo("016", "분홍색 상자 안의 일성월심 안내 카드"),
  20: photo("017", "책상 위에 놓인 국어 2주차 학습지"),
  23: photo("018", "책상 위에 세워 둔 타이머와 학습지"),
  25: photo("019", "과목별로 나뉜 국어, 수학, 사회, 과학 학습지"),
  28: photo("020", "수학 도착편 학습지 표지"),
  30: photo("021", "책가방 모양의 일성월심 패키지 상자"),
  33: photo("022", "국어와 수학 학습지, 다이어리와 타이머"),
  35: photo("023", "일성월심 노트 표지와 줄노트 내지"),
  37: photo("024", "상자를 열면 보이는 국어와 수학 학습지"),
  39: photo("025", "일성월심 로고가 새겨진 체크무늬 상자"),
  41: photo("026", "행운을 기원하는 부적 포토카드 세 장"),
  43: photo("027", "한 손에 든 과학 1주차와 국어 2주차 학습지"),
  45: photo("028", "일성월심 2027 다이어리 표지"),
  47: photo("029", "선물용 일성월심 패키지 상자"),
};

export const purchaseReviews = reviewTexts.map((review) => ({
  ...review,
  photo: photosByReview[review.id],
}));

export const featuredReviews = purchaseReviews.slice(0, 5);
