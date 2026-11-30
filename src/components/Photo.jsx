import { useEffect, useState } from "react";
import { SPORT_PHOTOS } from "../data/media.js";

const reduce = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 종목 사진을 미리 불러 둡니다(탭을 눌렀을 때 바로 보이도록).
let preloaded = false;
export function preloadSportPhotos() {
  if (preloaded || typeof window === "undefined") return;
  preloaded = true;
  Object.values(SPORT_PHOTOS).flat().forEach((p) => { const i = new Image(); i.src = p.src; });
}

// 실제 사진 2장이 천천히 확대·이동하며 번갈아 바뀝니다.
// 새 사진은 이전 사진 위로 겹쳐 나타나므로 중간에 빈 화면이 보이지 않습니다.
export default function Photo({ sport, interval = 5000 }) {
  const photos = SPORT_PHOTOS[sport] || [];
  const [idx, setIdx] = useState(0);
  const [loaded, setLoaded] = useState({});

  useEffect(() => { setIdx(0); }, [sport]);
  useEffect(() => {
    if (photos.length < 2 || reduce()) return undefined;
    const t = setInterval(() => setIdx((i) => (i + 1) % photos.length), interval);
    return () => clearInterval(t);
  }, [sport, photos.length, interval]);

  return (
    <div className="photo">
      {photos.map((p, i) => (
        <span key={p.src} className={`photo__layer${loaded[p.src] ? " is-loaded" : ""}${i === idx ? " is-on" : ""}`}>
          <img
            className={`photo__img kb-${i % 2}`}
            src={p.src}
            alt={i === idx ? p.alt : ""}
            aria-hidden={i === idx ? undefined : true}
            onLoad={() => setLoaded((l) => ({ ...l, [p.src]: true }))}
            decoding="async"
          />
        </span>
      ))}
    </div>
  );
}
