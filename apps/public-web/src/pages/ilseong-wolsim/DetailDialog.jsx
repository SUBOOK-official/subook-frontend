import { useEffect, useId, useRef } from "react";
import { useBodyScrollLock } from "@shared-domain/useBodyScrollLock";
import { CloseIcon } from "../../components/icons";

export default function DetailDialog({ title, subtitle, children, onClose }) {
  const ref = useRef(null);
  const subtitleId = useId();
  useBodyScrollLock(true);
  useEffect(() => {
    ref.current.showModal();
  }, []);

  return (
    <dialog
      aria-label={title}
      aria-describedby={subtitle ? subtitleId : undefined}
      className="ilseong-detail"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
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
          onClick={() => ref.current.close()}
          type="button"
        >
          <CloseIcon size={24} />
        </button>
      </header>
      <div className="ilseong-detail__content">{children}</div>
    </dialog>
  );
}
