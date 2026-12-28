import { recommendations } from "./packageText";
import SectionTitle from "./SectionTitle";
import "./Recommendations.css";

export default function Recommendations() {
  return (
    <section aria-labelledby="recommend-title" className="ilseong-section ilseong-recommend" id="recommend">
      <SectionTitle id="recommend-title">이런 학생들에게 <mark>추천해요</mark></SectionTitle>
      <div className="ilseong-recommend__art" aria-hidden="true">
        <div className="ilseong-recommend__student" />
        <div className="ilseong-recommend__books" />
      </div>
      <table aria-label="고민별 학습 방법">
        <thead>
          <tr>
            <th scope="col">이런 고민이 있다면?</th>
            <th scope="col">일성월심 학습지</th>
          </tr>
        </thead>
        <tbody>
          {recommendations.map(([concern, description, result]) => (
            <tr key={result}>
              <th scope="row">
                {concern}
                <span aria-hidden="true" className="ilseong-recommend__arrow" />
              </th>
              <td>{description}<strong>{result}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
