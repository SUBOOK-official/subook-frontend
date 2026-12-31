import { useCallback, useRef, useState } from "react";
import AdminDialog from "../AdminDialog";
import { InlineLoading } from "../Loading";
import { ilseongAdmin } from "../../lib/ilseongAdmin";
import { ANSWER_PHOTOS } from "../../lib/ilseongQuestions";
import { fileToJpeg } from "../../lib/ilseongQuestionImage";
import { CloseIcon } from "../icons";
import { ErrorNote, SMALL_BUTTON } from "./IlseongUi";

// 질문과 답에 붙은 그림: 작은 그림 줄, 크게 보기, 답에 붙일 그림 올리기.
// 그림 주소는 앱 서버가 서명해 준 것이라 한 시간쯤 지나면 닫힌다. 질문 화면이 스스로 다시 읽으면서 새 주소로 바뀐다.

export const photoUrl = (photo) => ilseongAdmin.absoluteUrl(photo.url);

export function PhotoRow({ photos, label, onOpen }) {
  if (!photos?.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {photos.map((photo, index) => (
        <button
          aria-label={`${label} 그림 ${index + 1} 크게 보기`}
          className="overflow-hidden rounded-lg border border-slate-200 bg-white transition-colors hover:border-brand"
          key={photo.id}
          onClick={() => onOpen(photo)}
          type="button"
        >
          <img alt="" className="block h-28 w-auto max-w-[220px] object-contain sm:h-36" loading="lazy" src={photoUrl(photo)} />
        </button>
      ))}
    </div>
  );
}

/** 그림 하나를 크게. actions = 아래쪽에 둘 버튼. */
export function PhotoDialog({ photo, title, actions = null, onClose }) {
  const [large, setLarge] = useState(false);
  return (
    <AdminDialog
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button className="btn-secondary !px-4 !py-2" onClick={() => setLarge((value) => !value)} type="button">{large ? "화면에 맞추기" : "크게 보기"}</button>
          {actions}
        </div>
      }
      onClose={onClose}
      open={Boolean(photo)}
      size="2xl"
      title={title}
    >
      <div className="overflow-auto bg-slate-100 p-3">
        {photo ? (
          <img
            alt={title}
            className={large ? "block max-w-none" : "mx-auto block max-h-[68vh] max-w-full object-contain"}
            src={photoUrl(photo)}
            style={large ? { width: Math.max(photo.width, 1200) } : undefined}
          />
        ) : null}
      </div>
    </AdminDialog>
  );
}

/**
 * 답에 붙일 그림을 올린다. photos = 지금까지 붙인 것({ id, url, … }), onChange(다음 목록).
 * 고르기, 붙여넣기, 끌어 놓기, 그림 위에 쓴 것이 모두 이것으로 온다.
 */
export function usePhotoUpload(photos, onChange, max = ANSWER_PHOTOS) {
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState(null);
  const latest = useRef(photos);
  latest.current = photos;

  const add = useCallback(async (files) => {
    setError(null);
    const list = [...files];
    const room = max - latest.current.length;
    if (list.length > room) {
      setError(new Error(`그림은 ${max}장까지 붙일 수 있어요.`));
    }
    let added = 0;
    for (const file of list.slice(0, Math.max(0, room))) {
      setUploading((count) => count + 1);
      try {
        const photo = await ilseongAdmin.putJpeg("/api/admin/questions/photos", await fileToJpeg(file), "POST");
        latest.current = [...latest.current, photo];
        onChange(latest.current);
        added += 1;
      } catch (uploadError) {
        setError(uploadError);
      } finally {
        setUploading((count) => count - 1);
      }
    }
    return added;
  }, [max, onChange]);

  return { add, uploading: uploading > 0, error, clearError: () => setError(null) };
}

/** 붙인 그림 줄. onDraw가 있으면 그림마다 [위에 쓰기]를 둔다. */
export function AttachedPhotos({ photos, onChange, upload, onDraw }) {
  return (
    <>
      {photos.length > 0 || upload.uploading ? (
        <ul className="flex flex-wrap gap-3">
          {photos.map((photo, index) => (
            <li className="w-28" key={photo.id}>
              <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white">
                <img alt={`붙인 그림 ${index + 1}`} className="block h-28 w-full object-contain" src={photoUrl(photo)} />
                <button
                  aria-label={`붙인 그림 ${index + 1} 빼기`}
                  className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/70 text-white hover:bg-slate-900"
                  onClick={() => onChange(photos.filter((entry) => entry.id !== photo.id))}
                  type="button"
                >
                  <CloseIcon size={14} />
                </button>
              </div>
              {onDraw ? (
                <button className="mt-1 w-full text-center text-[13px] font-semibold text-brand hover:underline" onClick={() => onDraw(photo)} type="button">위에 쓰기</button>
              ) : null}
            </li>
          ))}
          {upload.uploading ? <li className="flex h-28 w-28 items-center justify-center rounded-lg border border-dashed border-slate-300 text-[13px] text-slate-500"><InlineLoading label="올리는 중" /></li> : null}
        </ul>
      ) : null}
      <ErrorNote error={upload.error} />
    </>
  );
}

/** [그림 붙이기] 버튼. 폰에서는 사진첩이나 카메라가 열린다. */
export function PhotoButton({ onFiles, disabled }) {
  const input = useRef(null);
  return (
    <>
      <button className={`btn-secondary ${SMALL_BUTTON}`} disabled={disabled} onClick={() => input.current?.click()} type="button">그림 붙이기</button>
      <input
        accept="image/*"
        aria-label="붙일 그림 고르기"
        className="hidden"
        multiple
        onChange={(event) => {
          const files = [...event.target.files];
          event.target.value = "";
          if (files.length > 0) onFiles(files);
        }}
        ref={input}
        type="file"
      />
    </>
  );
}
