import { useState } from "react";
import sky from "../../assets/ilseong-wolsim/preview/week-sky.webp";
import blueberry from "../../assets/ilseong-wolsim/stickers/blueberry.webp";
import grape from "../../assets/ilseong-wolsim/stickers/grape.webp";
import lemon from "../../assets/ilseong-wolsim/stickers/lemon.webp";
import muscat from "../../assets/ilseong-wolsim/stickers/muscat.webp";
import persimmon from "../../assets/ilseong-wolsim/stickers/persimmon.webp";
import pinkBerry from "../../assets/ilseong-wolsim/stickers/pink-berry.webp";
import praiseStamp from "../../assets/ilseong-wolsim/stickers/praise-stamp.webp";
import tomato from "../../assets/ilseong-wolsim/stickers/tomato.webp";

const days = [1, 2, 3, 4, 5, 6, 7];
const fruits = [
  { name: "토마토", src: tomato },
  { name: "감", src: persimmon },
  { name: "레몬", src: lemon },
  { name: "샤인머스캣", src: muscat },
  { name: "블루베리", src: blueberry },
  { name: "포도", src: grape },
  { name: "핑크베리", src: pinkBerry },
];

export default function StickerBoard() {
  const [placed, setPlaced] = useState({});
  const complete = days.every((day) => placed[day]);

  function toggle(day) {
    const next = { ...placed };
    if (next[day]) {
      delete next[day];
    } else {
      const used = Object.values(placed);
      const remaining = fruits.filter((fruit) => !used.includes(fruit));
      next[day] = remaining[Math.floor(Math.random() * remaining.length)];
    }
    setPlaced(next);
  }

  return (
    <div className="ilseong-stickers" id="stickers">
      <p className="ilseong-stickers__hint" id="sticker-hint">
        <span>스티커</span>를 붙여 보세요!
      </p>
      <div className="ilseong-stickers__board" role="group" aria-label="7일 스티커판" aria-describedby="sticker-hint">
        <img className="ilseong-stickers__sky" alt="" width="1060" height="1484" loading="lazy" decoding="async" src={sky} />
        <div className="ilseong-stickers__title">
          <span className="ilseong-wordmark" />
          7 DAYS
        </div>
        <img
          className="ilseong-stickers__stamp"
          src={praiseStamp}
          alt="참! 잘했어요"
          aria-hidden={!complete}
          loading="lazy"
          draggable={false}
        />
        <div className="ilseong-stickers__days">
          {days.map((day) => {
            const fruit = placed[day];
            return (
              <button
                aria-label={`${day}일차 ${fruit ? `${fruit.name} 스티커 떼기` : "과일 스티커 붙이기"}`}
                aria-pressed={!!fruit}
                key={day}
                onClick={() => toggle(day)}
                type="button"
              >
                {fruit ? (
                  <img className="ilseong-stickers__fruit" src={fruit.src} alt="" draggable={false} />
                ) : <span>{day}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
