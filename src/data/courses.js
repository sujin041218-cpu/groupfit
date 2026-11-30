// 한국체육산업개발 공공데이터 전처리본 (data/강좌_전처리_최신.xlsx → data/courses_latest.csv)
// 변환: node scripts/convert-courses.mjs
import RAW from "./courses.json";

export const CENTERS = [
  { id: "olympic", name: "올림픽공원", note: "수영장 + 스포츠센터 통합" },
  { id: "ilsan", name: "일산스포츠센터", note: "단독" },
  { id: "bundang", name: "분당스포츠센터", note: "단독" },
];

// 시설 간 도보 이동 시간(분)
export const WALK_MIN = {
  "올림픽공원스포츠센터|올림픽수영장": 12,
};

// 강좌별 신청 주소는 데이터에 없어, 종목 안내 페이지(있으면) 또는 센터 홈페이지로 연결합니다.
export const CENTER_SITE = "https://www.ksponco.or.kr/sports/";

export const MONTHS = RAW.months; // 센터별 최신 수강월
export const DESCS = RAW.descs;
export const DATA_SOURCE = RAW.source;
export const COURSES = RAW.courses.map((c) => ({ ...c, applyLink: c.link || CENTER_SITE, link: c.link || CENTER_SITE }));
export const descOf = (c) => (c.desc ? DESCS[c.desc] : null);
