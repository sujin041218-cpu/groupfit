// 한국체육산업개발 '고객의 소리' 게시판(https://www.ksponco.or.kr/customQna) 중 그룹핏과 관련된 공개 글.
// 2026-11-25 조회. 제목·본문은 옮기지 않고 요지만 우리 말로 적었습니다. 작성자 등 개인정보는 담지 않습니다.
// 분류별 건수는 공개 글 제목·본문의 낱말로 센 값이라 관련 없는 글이 일부 섞여 있을 수 있습니다.
export const VOC_SCAN = { date: "2026-11-25", total: 494, open: 272 };

export const VOC_GROUPS = [
  { key: "family", name: "가족·자녀 함께 이용", count: 53, answer: "구성원별 나이·성별을 넣으면 같은 시간대에 각자 들을 강좌 조합을 한 번에 찾음" },
  { key: "slot", name: "주말·특정 시간대 강좌 개설 요청", count: 51, answer: "공백 시간대 표와 '강좌 개설 요청' 집계로 센터가 수요를 확인" },
  { key: "full", name: "신청·정원·대기", count: 40, answer: "같은 시간대 다른 강좌로 바꾸는 [변경], 조건을 하나씩 풀어 보는 대안 제안" },
  { key: "group", name: "단체·동호회 이용", count: 14, answer: "단체 유형(동호회·친구) 선택, 2명 이상 정원 확인" },
  { key: "senior", name: "어르신 이용", count: 13, answer: "나이 조건으로 실버·시니어 강좌를 함께 검색" },
];

const URL = (id) => `https://www.ksponco.or.kr/customQna/view?txtTP_BIZ=24&txtID_VOC_ORG=${id}&mid=a10202030000`;
export const VOC_POSTS = [
  { id: "VB0000125580", date: "2025-07-08", group: "family", views: 190, gist: "방학특강 다자녀 할인 문의 — 강좌 대부분이 성인 대상이라 아이들이 들을 강좌가 적다는 의견" },
  { id: "VB0000118045", date: "2023-12-14", group: "family", views: 562, gist: "가족 3명이 모두 같은 센터 축구 회원으로 다니는 경우의 문의" },
  { id: "VB0000117867", date: "2023-12-04", group: "family", views: 309, gist: "초등학생 아들·딸 축구 강좌 등록 문의" },
  { id: "VB0000133152", date: "2026-08-21", group: "family", views: 161, gist: "초등학생 자녀 강좌 등록 방법 문의" },
  { id: "VB0000128613", date: "2026-01-03", group: "family", views: 173, gist: "주말에 아이와 함께 수영할 수 있는 방법 문의" },
  { id: "VB0000132300", date: "2026-06-13", group: "family", views: 271, gist: "자녀 강습 동안 기다리는 학부모 대기 공간 개선 요청" },
  { id: "VB0000131161", date: "2026-03-29", group: "slot", views: 314, gist: "분당 수영 — 직장인이 다닐 수 있는 시간대가 평일에만 있다는 의견" },
  { id: "VB0000125211", date: "2025-06-09", group: "slot", views: 313, gist: "테니스장 주말 운영 개선 요청" },
  { id: "VB0000120499", date: "2024-06-19", group: "slot", views: 590, gist: "수준에 맞는 연수반 개설 요청" },
  { id: "VB0000126045", date: "2025-07-30", group: "full", views: 218, gist: "토요일 아쿠아워킹 — 정원이 차서 신규 등록이 어렵다는 의견" },
  { id: "VB0000132101", date: "2026-05-22", group: "full", views: 585, gist: "신규 등록 자리가 없어 수료제 도입을 요청" },
  { id: "VB0000127805", date: "2025-11-30", group: "full", views: 263, gist: "강좌 등록 추첨제 요청" },
  { id: "VB0000133394", date: "2026-09-28", group: "group", views: 300, gist: "수구 동호회의 유휴 시간대 대관·강습 개설 요청" },
  { id: "VB0000122958", date: "2025-01-27", group: "senior", views: 164, gist: "수영장(실버 자유수영) 온라인 접수 방식 문의" },
];
export const vocUrl = URL;
