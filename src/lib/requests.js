// 결과 0건 검색과 강좌 개설 요청 기록 — 지금은 이 브라우저(localStorage)에만 쌓입니다.
// 실제 운영에서는 같은 형식으로 서버에 보내 기관이 모아 보게 됩니다.
const KEY = "groupfit-demand-v1";

export const ageBand = (age) => (age <= 6 ? "유아" : age <= 12 ? "어린이" : age <= 18 ? "청소년" : age <= 54 ? "성인" : "시니어");

export function loadRequests() {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}

// 개인정보 없이 조건만 남깁니다: 나이는 연령대로, 이름은 저장하지 않음
export function recordDemand(state, kind, note = "") {
  const entry = {
    at: new Date().toISOString(),
    kind, // "zero" 자동 기록 | "request" 개설 요청
    center: state.center,
    days: state.days,
    slots: state.slots,
    members: state.members.map((m) => ({ band: ageBand(Number(m.age)), gender: m.gender, sports: m.sports })),
    note: note.slice(0, 200),
  };
  try {
    const list = loadRequests();
    const key = JSON.stringify({ ...entry, at: undefined, note: undefined });
    // 같은 조건의 자동 기록은 하루 한 번만
    if (kind === "zero" && list.some((x) => x.kind === "zero" && x.at.slice(0, 10) === entry.at.slice(0, 10) && JSON.stringify({ ...x, at: undefined, note: undefined }) === key)) return list;
    list.push(entry);
    localStorage.setItem(KEY, JSON.stringify(list.slice(-500)));
    return list;
  } catch { return []; }
}

export function addRequests(items) {
  try {
    const list = [...loadRequests().filter((x) => !x.demo), ...items];
    localStorage.setItem(KEY, JSON.stringify(list.slice(-800)));
    return list;
  } catch { return items; }
}

export function clearRequests() {
  try { localStorage.removeItem(KEY); } catch { /* 무시 */ }
}
