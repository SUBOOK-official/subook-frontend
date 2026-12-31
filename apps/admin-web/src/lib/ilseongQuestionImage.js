// 답에 붙일 그림을 앱 서버가 받는 JPEG로 바꾼다. 브라우저에서만 돈다.
// 앱 서버는 1MB까지, 긴 쪽 2,400px까지, 짧은 쪽 30px부터 받는다(앱 저장소 docs/adr/0067).

import { fitLongSide } from "./ilseongQuestions";

const MAX_BYTES = 1024 * 1024;
const LONG_SIDE = 2000;
const MIN_SIDE = 30;

const blobOf = (canvas, quality) => new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

/** 흰 바탕에 옮겨 그린 캔버스(투명한 그림은 JPEG에서 까맣게 되기 때문). */
export function onWhite(source, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("이 브라우저에서는 그림을 바꿀 수 없어요. 크롬에서 해 주세요.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, size.width, size.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, size.width, size.height);
  return canvas;
}

/** 그릴 수 있는 것(캔버스·비트맵)을 1MB 안의 JPEG로. 넘으면 화질을, 그래도 넘으면 크기를 줄인다. */
export async function toSmallJpeg(source) {
  const { width, height } = source;
  if (Math.min(width, height) < MIN_SIDE) throw new Error("그림이 너무 작아요. 더 큰 그림을 골라 주세요.");
  for (const longSide of [LONG_SIDE, 1600, 1200, 900]) {
    const canvas = onWhite(source, fitLongSide(width, height, longSide));
    if (Math.min(canvas.width, canvas.height) < MIN_SIDE) throw new Error("그림이 너무 길쭉해요. 필요한 곳만 잘라서 붙여 주세요.");
    for (const quality of [0.9, 0.8, 0.65]) {
      const blob = await blobOf(canvas, quality);
      if (!blob) throw new Error("그림을 바꾸지 못했어요. 다시 해 주세요.");
      if (blob.size <= MAX_BYTES) return blob;
    }
  }
  throw new Error("그림이 너무 커요. 필요한 곳만 잘라서 붙여 주세요.");
}

/** 고르거나 복사해 온 그림 파일을 올릴 JPEG로. */
export async function fileToJpeg(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("그림 파일을 읽지 못했어요. JPG나 PNG로 골라 주세요.");
  }
  try {
    return await toSmallJpeg(bitmap);
  } finally {
    bitmap.close?.();
  }
}

/** 붙여넣기나 끌어 놓기에 담긴 그림 파일들. */
export function imageFiles(transfer) {
  return [...(transfer?.files ?? [])].filter((file) => file.type.startsWith("image/"));
}

/** 앱 서버의 그림(서명된 전체 주소)을 캔버스로 옮길 수 있게 읽는다. */
export async function loadPicture(url) {
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error("그림을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.");
  }
  if (!response.ok) throw new Error("그림을 불러오지 못했어요. 화면을 새로 고쳐 주세요.");
  return createImageBitmap(await response.blob());
}
