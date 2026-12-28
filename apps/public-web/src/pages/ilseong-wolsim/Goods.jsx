import planning from "../../assets/ilseong-wolsim/gallery/2567.webp";
import focusing from "../../assets/ilseong-wolsim/gallery/2175.webp";
import recording from "../../assets/ilseong-wolsim/gallery/2597.webp";
import { SearchIcon } from "../../components/icons";
import StickerBoard from "./StickerBoard";
import DetailDialog from "./DetailDialog";
import PhotoFrame from "./PhotoFrame";
import { goods } from "./goodsCatalog";
import SectionTitle from "./SectionTitle";
import "./Goods.css";

const steps = [
  [planning, "학습 계획을 세워요", "데일리·위클리·먼슬리 다이어리에 학습 일정과 목표를 미리 정리해요."],
  [focusing, "20분 동안 집중해요", "휴대폰은 잠시 멀리 두고, 타이머를 20분에 맞춰 오늘의 학습 분량에 집중해요."],
  [recording, "스티커로 공부를 기록해요", "오늘의 공부를 마치면 스티커를 붙여요. 하루하루 쌓인 스티커가 꾸준히 노력한 흔적이 돼요."],
];

function GoodPhoto({ item, thumbnail = false }) {
  const { photo, position = 50 } = thumbnail && item.thumbnail ? item.thumbnail : item;
  return (
    <img
      alt={thumbnail ? "" : item.title}
      className={thumbnail ? undefined : "ilseong-good-detail__photo"}
      loading={thumbnail ? "lazy" : "eager"}
      src={photo}
      style={{ objectPosition: `${position}% center` }}
    />
  );
}

export default function Goods({ item, onSelect }) {
  return (
    <section aria-labelledby="goods-title" className="ilseong-section ilseong-goods" id="goods">
      <SectionTitle id="goods-title" lead="한정판 굿즈로 완성하는">
        <span className="ilseong-heading__accent">몰입형 학습</span>과 공부 습관
      </SectionTitle>
      <ol className="ilseong-goods__guide">
        {steps.map(([photo, title, text], i) => (
          <li key={title} style={{ "--step-index": i }}>
            <PhotoFrame>
              <img alt="" loading="lazy" src={photo} />
            </PhotoFrame>
            <div>
              <span className="ilseong-goods__step">STEP <strong>0{i + 1}</strong></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <StickerBoard />
      <section className="ilseong-goods__catalog" aria-labelledby="goods-list-title">
        <h3 className="ilseong-goods__title" id="goods-list-title">
          <span className="ilseong-heading__label">지금 구매하면 만날 수 있는</span>
          학습 굿즈 <strong>{goods.length}종</strong> 증정
        </h3>
        <ol className="ilseong-goods__board">
          {goods.map((good, i) => (
            <li key={good.id}>
              <button
                aria-haspopup="dialog"
                className={`ilseong-good ilseong-good--${good.id}`}
                id={`good-${good.id}`}
                onClick={() => onSelect(good)}
                type="button"
              >
                <PhotoFrame className="ilseong-good__art">
                  <GoodPhoto item={good} thumbnail />
                </PhotoFrame>
                <SearchIcon className="ilseong-good__zoom" strokeWidth={2.4} />
                <span className="ilseong-good__number" aria-hidden="true">{i + 1}</span>
                <span>{good.label ?? good.title}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      {item && (
        <DetailDialog
          name="ilseong_goods"
          contentId={item.id}
          surface={item.surface ?? "ilseong_goods"}
          title={item.title}
          subtitle={item.subtitle}
          onClose={() => onSelect(null)}
        >
          <GoodPhoto item={item} />
          {item.details?.map((detail) => <GoodPhoto key={detail.title} item={detail} />)}
        </DetailDialog>
      )}
    </section>
  );
}
