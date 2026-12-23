import pencil from "../../assets/ilseong-wolsim/gallery/2525.webp";
import board from "../../assets/ilseong-wolsim/gallery/2597.webp";
import card from "../../assets/ilseong-wolsim/goods/card.webp";
import diary from "../../assets/ilseong-wolsim/goods/diary.webp";
import memo from "../../assets/ilseong-wolsim/goods/memo.webp";
import notes from "../../assets/ilseong-wolsim/goods/notes.webp";
import grid from "../../assets/ilseong-wolsim/goods/notes-grid.webp";
import lined from "../../assets/ilseong-wolsim/goods/notes-lined.webp";
import pencilPhoto from "../../assets/ilseong-wolsim/goods/pencil.webp";
import poster from "../../assets/ilseong-wolsim/goods/poster.webp";
import pouch from "../../assets/ilseong-wolsim/goods/pouch.webp";
import openPouch from "../../assets/ilseong-wolsim/goods/pouch-open.webp";
import stickers from "../../assets/ilseong-wolsim/goods/stickers.webp";
import timer from "../../assets/ilseong-wolsim/goods/timer.webp";

const stickerTip = "매일 공부를 기록하며 성취감을 느껴 보세요.";

// 패키지 전체 사진에서는 함께 놓인 필통·색연필, 스티커·스티커판이 버튼 하나를 공유한다.
// packageTag는 사진에 표시할 짧은 이름과 버튼 중심의 가로·세로 위치(%)다.
export const goods = [
  {
    id: "diary", title: "2027 다이어리",
    packageTag: ["다이어리", 52, 12],
    photo: diary,
  },
  {
    id: "timer", title: "뽀모도로 타이머",
    subtitle: "뽀모도로 공부법, 20분 공부하고 5분 쉬어요.",
    packageTag: ["타이머", 82.5, 68],
    photo: timer, position: 49.9,
  },
  {
    id: "notes", title: "풀이·오답용 노트 2종",
    subtitle: "모눈노트와 라인노트가 1권씩 들어 있어요.",
    packageTag: ["노트 2종", 76, 31],
    photo: notes, position: 48.6,
    details: [
      { photo: grid, position: 11.4, title: "모눈노트 내지" },
      { photo: lined, position: 34.9, title: "라인노트 내지" },
    ],
  },
  {
    id: "poster", title: "고전문학 빈출 어휘 브로마이드 (B4)", label: "고전문학 브로마이드",
    packageTag: ["브로마이드", 13, 7.5],
    photo: poster, position: 50.3,
  },
  {
    id: "pouch", title: "필통과 빨간 색연필", label: "필통",
    packageTag: ["필통·펜", 88, 87],
    photo: pouch, position: 38.6, thumbnail: { photo: pouch, position: 25 },
    details: [{ photo: openPouch, position: 46, title: "필통 내부" }],
  },
  {
    id: "pencil", title: "빨간 색연필",
    photo: pencil, position: 100, thumbnail: { photo: pencilPhoto, position: 91 },
  },
  {
    id: "stickers", title: "스티커 세트", label: "스티커 2종",
    packageSubtitle: stickerTip,
    packageTag: ["스티커", 88, 49],
    photo: stickers, position: 50.7,
  },
  {
    id: "board", title: "스티커판",
    subtitle: stickerTip,
    photo: board, position: 97,
  },
  {
    id: "memo", title: "떡메모지 3종",
    packageTag: ["떡메 3종", 55, 87],
    photo: memo, position: 52.9,
  },
  {
    id: "card", title: "부적 포토카드 3종",
    packageTag: ["부적 3종", 18, 87],
    photo: card, position: 49.2,
  },
];
