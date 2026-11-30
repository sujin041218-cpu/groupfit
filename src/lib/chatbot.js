// 수달 도우미 — 사이트 안내 + 실제 강좌 데이터 검색 (서버·외부 AI 없이 브라우저에서 계산)
import { COURSES, CENTERS, CENTER_SITE, MONTHS } from "../data/courses.js";

const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
const SLOTS = { 새벽: [360, 540], 오전: [540, 720], 아침: [360, 720], 점심: [720, 900], 오후: [900, 1080], 저녁: [1080, 1320], 밤: [1140, 1320] };
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const won = (n) => `${n.toLocaleString("ko-KR")}원`;

const SPORTS = [...new Set(COURSES.map((c) => c.sport))].sort((a, b) => b.length - a.length);
const SYNONYM = [
  [/자유\s*수영|수영장/, "수영"], [/헬스장|웨이트/, "헬스"], [/필라테스/, "필라테스"],
  [/아쿠아|수중\s*에어로빅/, "아쿠아로빅"], [/스케이팅|빙상/, "스케이트"], [/자전거|사이클/, "스피닝바이크"],
];

export const SUGGESTIONS = [
  "토요일 오후 올림픽공원 어린이 수영",
  "60대 여성이 들을 수 있는 아쿠아로빅",
  "일산 평일 저녁 골프 10만원 이하",
  "가족이 같은 시간에 운동하려면?",
  "어떤 종목이 있어?",
];

/* ---------- 문장에서 조건 뽑기 ---------- */
export function parse(text) {
  const t = text.replace(/\s+/g, " ");
  const f = {};
  const ct = CENTERS.find((c) => t.includes(c.name.slice(0, 2)) || (c.id === "olympic" && /올팍|송파/.test(t)));
  if (ct) f.center = ct.id;

  const days = new Set();
  if (/주말/.test(t)) { days.add("토"); days.add("일"); }
  if (/평일|주중/.test(t)) ["월", "화", "수", "목", "금"].forEach((d) => days.add(d));
  for (const m of t.matchAll(/([월화수목금토일])\s*(요일|욜)/g)) days.add(m[1]);
  // "화목", "월수금", "토·일" 같은 묶음 표기
  for (const m of t.matchAll(/(?:^|\s)([월화수목금토일](?:[·,.]?[월화수목금토일])+)(?=\s|$|반|에|은|는|만|도|\?)/g))
    for (const ch of m[1]) if (DAYS.includes(ch)) days.add(ch);
  if (days.size) f.days = DAYS.filter((d) => days.has(d));

  const slot = Object.keys(SLOTS).find((k) => t.includes(k));
  if (slot) f.slot = slot;
  const hour = t.match(/(오전|오후|저녁|아침|밤)?\s*(\d{1,2})\s*시/);
  if (hour) {
    let h = Number(hour[2]);
    if ((hour[1] === "오후" || hour[1] === "저녁" || hour[1] === "밤") && h < 12) h += 12;
    f.hour = h; delete f.slot;
  }

  const age = t.match(/(\d{1,2})\s*(살|세)/) || t.match(/(\d)0\s*대/);
  if (age) f.age = age[2] === "대" || /대/.test(age[0]) ? Number(age[1]) * 10 + 5 : Number(age[1]);
  else if (/유아|미취학/.test(t)) f.age = 6;
  else if (/초등|어린이|아이|아들|딸|키즈/.test(t)) f.age = 10;
  else if (/중학/.test(t)) f.age = 14;
  else if (/고등|청소년/.test(t)) f.age = 17;
  else if (/어르신|노인|실버|할머니|할아버지|시니어/.test(t)) f.age = 68;
  else if (/성인|어른|엄마|아빠|직장인/.test(t)) f.age = 40;

  if (/여자|여성|엄마|할머니|딸|여아/.test(t)) f.gender = "여";
  else if (/남자|남성|아빠|할아버지|아들|남아/.test(t)) f.gender = "남";

  const syn = SYNONYM.find(([re]) => re.test(t));
  const sport = SPORTS.find((s) => t.includes(s)) || (syn && syn[1]);
  if (sport) f.sport = sport;
  if (/자유\s*(수영|이용)/.test(t)) f.type = "자유이용";
  else if (/개인\s*(레슨|강습)|1\s*:\s*1|피티|PT/i.test(t)) f.type = "개인";
  else if (/소수/.test(t)) f.type = "소수정예";

  const lv = t.match(/초급|입문|처음|중급|고급|상급/);
  if (lv) f.level = /중급/.test(lv[0]) ? "중급" : /고급|상급/.test(lv[0]) ? "고급" : "초급";

  const price = t.match(/(\d+(?:\.\d)?)\s*만\s*원?\s*(이하|이내|아래|까지|미만)?/) || t.match(/(\d{4,6})\s*원/);
  if (price) f.maxPrice = price[0].includes("만") ? Math.round(Number(price[1]) * 10000) : Number(price[1]);
  if (/싼|저렴|가격\s*낮/.test(t)) f.cheap = true;
  return f;
}

function search(f) {
  let list = COURSES.filter((c) =>
    (!f.center || c.center === f.center) &&
    (!f.sport || c.sport === f.sport || c.name.includes(f.sport)) &&
    (!f.days || c.days.some((d) => f.days.includes(d))) &&
    (f.age == null || (c.minAge <= f.age && f.age <= c.maxAge)) &&
    (!f.gender || c.gender === "무관" || c.gender === f.gender) &&
    (!f.type || c.type === f.type) &&
    (!f.level || (c.levels.length ? c.levels.includes(f.level) : c.levelKind !== "unknown")) &&
    (f.maxPrice == null || c.price <= f.maxPrice));
  if (f.slot || f.hour != null) {
    const [a, b] = f.slot ? SLOTS[f.slot] : [f.hour * 60 - 60, f.hour * 60 + 61];
    list = list.filter((c) => {
      const s = toMin(c.start), e = c.flexible && c.windowEnd ? toMin(c.windowEnd) : s + c.dur;
      return c.flexible ? s < b && e > a : s >= a && s < b;
    });
  }
  list.sort((x, y) => (f.cheap ? x.price - y.price : 0) || toMin(x.start) - toMin(y.start) || x.price - y.price);
  const seen = new Set();
  return list.filter((c) => { const k = [c.center, c.name, c.start, c.days.join(""), c.price].join("|"); return seen.has(k) ? false : seen.add(k); });
}

const centerName = (id) => CENTERS.find((c) => c.id === id)?.name || "";
export function courseCard(c) {
  const time = c.flexible && c.windowEnd ? `${c.start}~${c.windowEnd} 자유 이용` : `${c.start}~${toTime(toMin(c.start) + c.dur)}`;
  const age = !c.ageKnown ? "나이 정보 없음" : c.maxAge >= 99 ? `${c.minAge}세 이상` : `${c.minAge}~${c.maxAge}세`;
  return {
    title: c.name,
    lines: [`${centerName(c.center)} · ${c.facility}`, `${c.days.join("·")} ${time}`, `${c.level} · ${age}${c.gender !== "무관" ? ` · ${c.gender}성` : ""} · ${c.type}`],
    price: won(c.price),
    link: c.link || CENTER_SITE,
  };
}

function describe(f) {
  const p = [];
  if (f.center) p.push(centerName(f.center));
  const dj = f.days?.join("");
  if (f.days) p.push(dj === "월화수목금토일" ? "매일" : dj === "월화수목금" ? "평일" : dj === "토일" ? "주말" : `${f.days.join("·")}요일`);
  if (f.slot) p.push(f.slot);
  if (f.hour != null) p.push(`${f.hour}시 전후`);
  if (f.age != null) p.push(`${f.age}세`);
  if (f.gender) p.push(`${f.gender}성`);
  if (f.level) p.push(f.level);
  if (f.type) p.push(f.type);
  if (f.sport) p.push(f.sport);
  if (f.maxPrice != null) p.push(`월 ${won(f.maxPrice)} 이하`);
  return p.join(" · ");
}

/* ---------- 사이트 안내 ---------- */
const FAQ = [
  { re: /안녕|하이|헬로|반가/, a: "안녕하세요! 그룹핏 도우미 수달이에요. 강좌를 찾거나 사이트 쓰는 법이 궁금하면 편하게 물어보세요." },
  { re: /고마|감사|땡큐/, a: "도움이 됐다니 기뻐요. 또 궁금한 게 생기면 언제든 불러 주세요!" },
  { re: /뭘|무엇|뭐.*(물어|질문|할 수)|도움말|사용법|어떻게 써/, a: "이런 걸 물어볼 수 있어요.\n· 조건으로 강좌 찾기: \"주말 오전 분당 어린이 스케이트\"\n· 가격 비교: \"올림픽 수영 제일 싼 거\"\n· 센터·종목 정보: \"일산엔 어떤 종목 있어?\"\n· 사이트 이용: 가족 동시 수강, 단체 수강, 신청 방법, 개인정보" },
  { re: /같은\s*시간|동시|가족.*(운동|수강)|함께.*(수강|운동)|추천.*(어떻게|방법)|조합/, a: "가족이 같은 시간에 운동하려면 '강좌 찾기' 페이지를 써 보세요.\n1. 센터와 요일·시간대를 고르고\n2. 구성원마다 성별·나이(필수)와 희망 종목·레벨·수강료(선택)를 넣은 뒤\n3. [검색]을 누르면 가능한 조합을 모두 비교해 시간이 가장 잘 맞는 5개를 보여 드려요.", link: ["/service", "강좌 찾기 열기"] },
  { re: /단체|학교|학급|동호회|복지관|묶/, a: "학교·동호회·복지관이라면 '단체 유형'을 고른 뒤 수강 방식을 '전원 단체 수강'이나 '일부 묶기'로 바꿔 보세요. 묶인 사람들은 같은 강좌로, 정원이 충분한 강좌만 추천돼요.", link: ["/service", "단체로 찾아보기"] },
  { re: /신청|등록|접수|결제|수강\s*신청/, a: `그룹핏은 추천까지만 도와드리고, 실제 신청과 결제는 각 센터 홈페이지에서 해요. 추천 결과의 [근거]의 '센터 안내 페이지' 링크를 누르면 바로 이동해요.`, ext: [CENTER_SITE, "센터 홈페이지"] },
  { re: /개인\s*정보|저장|기록|로그인|회원\s*가입/, a: "회원가입 없이 쓸 수 있고, 입력한 나이·성별이나 이 대화 내용은 어디에도 저장하지 않아요. 페이지를 닫으면 사라져요." },
  { re: /데이터|출처|정확|최신|언제\s*기준|기준\s*월/, a: () => {
      const m = CENTERS.map((c) => `${c.name} ${MONTHS[c.id]}`).join(", ");
      return `공공데이터로 공개된 세 센터의 강좌 중 지금 운영 중인 ${COURSES.length.toLocaleString("ko-KR")}개만 골라 쓰고 있어요. 센터별 최신 수강월은 ${m}이에요. 모집 상황은 바뀔 수 있으니 신청 전 센터 홈페이지에서 한 번 더 확인해 주세요.`;
    } },
  { re: /근거|원본|추정|믿을|정확해|맞아\?/, a: "추천 결과에서 [근거]를 누르면 공공데이터 원본 값(강좌명, 수강대상, 요일, 시간, 정원, 수강료)을 그대로 볼 수 있어요. 대상 나이와 레벨이 강좌명에서 추정한 값이면 그 근거도 함께 적어 둬요. 정원은 강좌 전체 정원이라 남은 자리와는 달라요." },
  { re: /자리|잔여|마감|꽉|신청\s*(방법|하려면|어디)|등록\s*(방법|하려면)/, a: "추천 결과 상세에서 [신청]을 누르면 한국체육산업개발 온라인 수강신청 화면이 열려요. 남은 자리는 공공데이터에 없어서 그 화면에서 확인해야 해요. 자리가 없으면 [변경]으로 같은 시간대 다른 강좌로 바꾸거나, 다른 순위 조합을 고르면 돼요. 신청 명단 엑셀에는 같은 시간대 예비 강좌도 최대 2개씩 들어 있어요.", link: ["/service", "강좌 찾기 열기"] },
  { re: /강사|선생님|코치/, a: "지금 데이터에는 강사 이름이 공개돼 있지 않아요. 강좌명과 시설로 안내하고, 강사는 센터 홈페이지에서 확인할 수 있어요." },
  { re: /기관|운영자|공백|수요|개설\s*요청|빈\s*시간/, a: "'센터 운영 분석' 페이지에서 센터별로 어느 요일·시간대에 어떤 연령대 강좌가 비어 있는지, 가족이 함께 올 수 있는 시간이 어디인지 볼 수 있어요. 이용자가 남긴 개설 요청도 조건별로 모여요.", link: ["/insights", "센터 운영 분석 보기"] },
  { re: /공유|링크\s*보내|엑셀|명단|인쇄|저장해/, a: "추천 결과 아래에서 [신청 명단 엑셀 저장]으로 명단을 받거나 인쇄할 수 있고, [검색 조건 링크 복사]로 주소를 복사해 가족·담당자에게 보내면 같은 조건으로 바로 열려요.", link: ["/service", "강좌 찾기 열기"] },
  { re: /이어서|연속|끝나고|앞뒤/, a: "검색 조건의 '시간 배치'에서 '연속 수강'을 고르면, 한 사람 수업이 끝날 즈음 다음 사람 수업이 시작되는 조합을 먼저 보여 드려요. 아이를 데려다주고 이어서 운동하는 부모에게 좋아요.", link: ["/service", "강좌 찾기 열기"] },
  { re: /결과.*없|안\s*나와|0개|못\s*찾/, a: "추천이 안 나오면 결과 자리에 '조건 변경 시 검색 가능한 조합' 표가 떠요. 요일 추가, 시간대 추가처럼 실제로 조합이 나오는 변경만 보여 주고, 눌러서 바로 적용할 수 있어요. 그래도 원하는 강좌가 없으면 그 조건으로 개설 요청을 남길 수 있어요.", link: ["/service", "강좌 찾기 열기"] },
  { re: /이동|걸어|거리|떨어/, a: "올림픽공원은 수영장과 스포츠센터가 떨어져 있어서, 가족이 서로 다른 시설을 쓰면 걸어서 약 12분이 걸린다고 추천 결과에 함께 알려 드려요." },
  { re: /위치|주소|가는\s*길|주차|전화|운영\s*시간|휴관/, a: "위치·주차·휴관일은 센터마다 달라서 공식 홈페이지 안내를 보는 게 가장 정확해요.", ext: [CENTER_SITE, "센터 홈페이지"] },
  { re: /문의|연락|메일|건의|오류|버그/, a: "문의 페이지에서 메일로 의견을 보낼 수 있어요. 원하는 강좌가 없을 때 개설 요청도 받아요.", link: ["/contact", "문의 페이지"] },
  { re: /레벨|초급|중급|고급.*(뭐|차이|기준)/, a: "레벨은 강좌명과 공공데이터의 난이도 표기를 기준으로 초급·중급·고급·전체로 나눴어요. 처음이라면 '초급'이나 '전체' 강좌가 무난해요." },
  { re: /너.*(누구|이름)|수달/, a: "저는 그룹핏의 도우미 수달이에요. 물에서도 땅에서도 잘 노는 만큼, 수영부터 테니스까지 강좌 찾기를 도와드려요!" },
];

function sportList(center) {
  const list = COURSES.filter((c) => !center || c.center === center);
  const n = {};
  list.forEach((c) => { n[c.sport] = (n[c.sport] || 0) + 1; });
  const top = Object.entries(n).sort((a, b) => b[1] - a[1]);
  return `${center ? centerName(center) : "세 센터"}에는 ${top.length}개 종목, 강좌 ${list.length.toLocaleString("ko-KR")}개가 있어요.\n많은 순서: ${top.slice(0, 12).map(([s, k]) => `${s}(${k})`).join(", ")}${top.length > 12 ? " 등" : ""}`;
}

/* ---------- 답 만들기 ---------- */
// ctx: 직전 검색 조건 (이어 묻기용: "일요일은?", "더 싼 거")
export function answer(text, ctx = {}) {
  const q = text.trim();
  if (!q) return { text: "궁금한 걸 적어 주세요." };
  const f = parse(q);
  const hasFilter = Object.keys(f).some((k) => k !== "cheap");

  if (/종목|뭐\s*있|어떤\s*(운동|강좌)|몇\s*개/.test(q) && !f.sport && !f.days && f.age == null)
    return { text: sportList(f.center), ctx };

  const faq = FAQ.find((x) => x.re.test(q));
  if (faq && (!hasFilter || /어떻게|방법|신청|단체|저장|데이터|강사/.test(q))) {
    return { text: typeof faq.a === "function" ? faq.a() : faq.a, link: faq.link, ext: faq.ext, ctx };
  }

  const isFollow = !f.sport && ctx.last && (hasFilter || f.cheap || /더|다른|그럼|그거|은\?|는\?/.test(q));
  if (!hasFilter && !f.cheap && !isFollow) {
    return {
      text: "음, 제가 잘 이해하지 못했어요. 센터·요일·시간대·나이·종목을 섞어서 물어보면 실제 강좌를 찾아 드려요. 예를 들면 이렇게요.",
      chips: SUGGESTIONS.slice(0, 3), ctx,
    };
  }

  const cond = isFollow ? { ...ctx.last, ...f } : f;
  const list = search(cond);
  const label = describe(cond) || "전체";
  if (!list.length) {
    const loose = { ...cond }; delete loose.days; delete loose.slot; delete loose.hour;
    const alt = search(loose);
    return {
      text: `'${label}' 조건에 맞는 강좌는 없어요.${alt.length ? ` 요일·시간을 풀면 ${alt.length}개가 있어요. 그중 몇 개 보여 드릴게요.` : " 조건을 조금 줄여서 다시 물어봐 주세요."}`,
      cards: alt.slice(0, 3).map(courseCard), ctx: { last: cond },
    };
  }
  const shown = list.slice(0, 3);
  const prices = list.map((c) => c.price);
  return {
    text: `'${label}' 조건으로 ${list.length}개 강좌를 찾았어요. 월 ${Math.min(...prices) === Math.max(...prices) ? won(prices[0]) : `${won(Math.min(...prices))}~${won(Math.max(...prices))}`}이에요.${list.length > 3 ? ` ${cond.cheap ? "가장 저렴한" : "이른 시간"} 순으로 3개 보여 드릴게요.` : ""}`,
    cards: shown.map(courseCard),
    link: ["/service", "가족 조합으로 추천받기"],
    chips: list.length > 3 ? ["더 싼 거", cond.days?.includes("토") ? "일요일은?" : "주말은?"] : undefined,
    ctx: { last: cond },
  };
}
