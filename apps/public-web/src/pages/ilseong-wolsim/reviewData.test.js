import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { featuredReviews, purchaseReviews } from "./reviewData.js";

test("문서의 번호 순서를 유지하고 상단에는 처음 다섯 후기를 같은 사진으로 보여 준다", () => {
  assert.deepEqual(purchaseReviews.map(({ id }) => id), Array.from({ length: 300 }, (_, i) => i + 1));
  assert.deepEqual(featuredReviews, purchaseReviews.slice(0, 5));
  assert.ok(featuredReviews.every(({ photo }) => photo));
});

test("문서에서 사진이 있는 후기만 삽입 순서대로 해당 파일에 연결한다", () => {
  const illustrated = purchaseReviews.filter(({ photo }) => photo);
  assert.deepEqual(illustrated.map(({ id }) => id), [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
    18, 20, 23, 25, 28, 30, 33, 35, 37, 39, 41, 43, 45, 47,
  ]);
  illustrated.forEach(({ photo }, index) => {
    const expected = `${String(index + 1).padStart(3, "0")}.webp`;
    assert.ok(photo.src.endsWith(`/reviews/${expected}`));
    assert.ok(existsSync(new URL(photo.src)), expected);
    assert.ok(photo.alt.trim());
  });
});
