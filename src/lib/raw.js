// 공공데이터 원본 행(전처리 파일 '검색용_통합')을 필요할 때만 불러옵니다. (public/data/raw-rows.json)
let cache = null;
export function loadRawRows() {
  if (!cache) cache = fetch(`${import.meta.env.BASE_URL}data/raw-rows.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  return cache;
}
