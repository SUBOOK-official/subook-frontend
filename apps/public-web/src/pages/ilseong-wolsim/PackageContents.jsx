import { PlusIcon } from "../../components/icons";
import { goods } from "./goodsCatalog";
import { packagePhoto } from "./packagePhoto";
import PhotoFrame from "./PhotoFrame";
import SectionTitle, { KeduLine } from "./SectionTitle";

// 사진 속 제품을 기준으로 + 버튼의 중심을 백분율로 고정한다.
const bookPositions = [
  ["korean", "전과목 학습지", 39, 67],
  ["arrival", "수학 도착편", 13, 21.5, "수학 도착편 워크북 (선택)"],
  ["voca", "영어 VOCA", 33, 35.5],
];
const packageGoods = goods
  .filter((good) => good.packageTag)
  .map((good) => ({ ...good, subtitle: good.packageSubtitle ?? good.subtitle }));

function ProductLabel({ label }) {
  return <>{label}<PlusIcon size="1.45em" strokeWidth={2.6} /></>;
}

export default function PackageContents({ onChooseBook, onSelectGood }) {
  return (
    <section aria-labelledby="package-title" className="ilseong-section ilseong-package" id="package">
      <SectionTitle id="package-title" label="수능 전범위·전과목" lead={<KeduLine>상자 하나로</KeduLine>}>
        8주 공부 준비 끝!
      </SectionTitle>
      <div className="ilseong-products">
        <PhotoFrame>
          <img {...packagePhoto} loading="lazy" />
        </PhotoFrame>
        {bookPositions.map(([id, label, x, y, title = label]) => (
          <a
            aria-label={`${title} 상세 구성으로 이동`}
            className="ilseong-products__plus"
            data-surface="package"
            href="#curriculum"
            key={id}
            onClick={() => onChooseBook(id)}
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <ProductLabel label={label} />
          </a>
        ))}
        {packageGoods.map((good) => {
          const [label, x, y] = good.packageTag;
          return (
            <button
              aria-haspopup="dialog"
              aria-label={`${good.title} 자세히 보기`}
              className="ilseong-products__plus"
              key={good.id}
              onClick={() => onSelectGood(good)}
              style={{ left: `${x}%`, top: `${y}%` }}
              type="button"
            >
              <ProductLabel label={label} />
            </button>
          );
        })}
      </div>
      <p className="ilseong-package__hint">+버튼을 눌러 실물 사진을 확인해보세요!</p>
    </section>
  );
}
