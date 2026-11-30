// 수강 신청 연결. 잔여석·강좌별 신청 주소는 공공데이터에 없어, 한국체육산업개발 온라인 수강신청 사이트로 보냅니다.
// 올림픽수영장·일산 원본의 '링크주소' 열이 이 주소이며, 분당·올림픽공원스포츠센터 원본에는 링크 열이 없습니다.
export const APPLY_URL = "https://www.ksponco.or.kr/spm";
export const applyUrl = (c) => c.applyUrl || APPLY_URL;
// 정원이 적은 단체·소수정예 강좌는 자리 경쟁이 클 수 있어 표시만 합니다(잔여석 아님).
export const SMALL_CAP = 10;
export const isSmall = (c) => c.type !== "개인" && c.cap > 0 && c.cap <= SMALL_CAP;
