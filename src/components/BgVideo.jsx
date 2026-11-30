import { useEffect, useRef, useState } from "react";

// 배경 영상. 영상이 뜨기 전에는 포스터 사진이, 그 전에는 어두운 배경만 보입니다.
export default function BgVideo({ src, poster, className = "" }) {
  const ref = useRef(null);
  const [ok, setOk] = useState(false);
  const [posterOk, setPosterOk] = useState(false);
  const [reduce] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const v = ref.current;
    if (!v || reduce) return;
    v.play().catch(() => {});
  }, [reduce]);

  return (
    <div className={`bgvideo ${className}`} aria-hidden="true">
      <img className={`bgvideo__poster${posterOk ? " is-on" : ""}`} src={poster} alt="" onLoad={() => setPosterOk(true)} />
      {!reduce && (
        <video ref={ref} className={`bgvideo__video${ok ? " is-on" : ""}`} src={src} muted loop playsInline autoPlay preload="auto"
          onPlaying={() => setOk(true)} />
      )}
    </div>
  );
}
