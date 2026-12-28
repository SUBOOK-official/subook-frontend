import { useEffect, useId, useRef } from "react";
import { useBodyScrollLock } from "@shared-domain/useBodyScrollLock";
import { CloseIcon } from "../../components/icons";
import { trackDialogClose, trackDialogOpen } from "../../lib/analytics";

// name·contentId·surface는 GA4 dialog_open/dialog_close에 실린다(어떤 창의 무엇을 어디서 열었는지).
export default function DetailDialog({ name, contentId, surface, title, subtitle, children, onClose }) {
  const ref = useRef(null);
  // 배경·닫기 버튼이 아니면 Esc(휴대폰은 뒤로 가기 동작)로 닫힌 것이다.
  const closeMethod = useRef("escape");
  const subtitleId = useId();
  useBodyScrollLock(true);
  useEffect(() => {
    ref.current.showModal();
    trackDialogOpen(name, { contentId, uiSurface: surface });
    // 창은 열 때마다 새로 만들어진다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function close(method) {
    closeMethod.current = method;
    ref.current.close();
  }

  return (
    <dialog
      aria-label={title}
      aria-describedby={subtitle ? subtitleId : undefined}
      className="ilseong-detail"
      onClick={(event) => {
        if (event.target === event.currentTarget) close("backdrop");
      }}
      onClose={(event) => {
        if (event.target !== event.currentTarget) return;
        trackDialogClose(name, closeMethod.current, { contentId });
        onClose();
      }}
      ref={ref}
    >
      <header>
        <div>
          <h3>{title}</h3>
          {subtitle && <p className="ilseong-detail__subtitle" id={subtitleId}>{subtitle}</p>}
        </div>
        <button
          aria-label="닫기"
          className="public-sheet__close"
          onClick={() => close("close_button")}
          type="button"
        >
          <CloseIcon size={24} />
        </button>
      </header>
      <div className="ilseong-detail__content">{children}</div>
    </dialog>
  );
}
