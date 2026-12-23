import { useState } from "react";
import { useEntranceRef } from "./useEntranceRef";

export default function PhotoFrame({ className = "", children }) {
  const frame = useEntranceRef();
  const [loaded, setLoaded] = useState(false);

  return (
    <span
      className={`ilseong-photo ${className}`}
      ref={frame}
      data-loaded={loaded}
      onLoadCapture={() => setLoaded(true)}
    >
      {children}
    </span>
  );
}
