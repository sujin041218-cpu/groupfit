// 추천 계산 — 화면(React)과 분리된 순수 함수들 (그룹핏)
import { COURSES, WALK_MIN } from "../data/courses.js";

export const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
export const SLOTS = [
  { id: "dawn", label: "새벽", range: ["06:00", "09:00"] },
  { id: "am", label: "오전", range: ["09:00", "12:00"] },
  { id: "noon", label: "점심", range: ["12:00", "15:00"] },
  { id: "pm", label: "오후", range: ["15:00", "18:00"] },
  { id: "eve", label: "저녁", range: ["18:00", "22:00"] },
  { id: "custom", label: "직접 입력", range: null },
];
export const GROUP_TYPES = [
  { id: "가족", hint: "가족은 각자 맞는 강좌를 같은 시간대에 듣는 방식이 잘 맞아요.", mode: "each" },
  { id: "학교", hint: "학교·학급은 한 강좌를 함께 듣는 '전원 단체 수강'을 기본으로 둘게요.", mode: "all" },
  { id: "동호회", hint: "동호회는 같은 종목을 함께 듣도록 '전원 단체 수강'을 기본으로 둘게요.", mode: "all" },
  { id: "복지관", hint: "복지관은 연령대별로 묶어 듣는 경우가 많아 '일부 묶기'를 기본으로 둘게요.", mode: "bundle" },
  { id: "회사·기관", hint: "회사·기관은 퇴근 뒤 저녁 시간대를 함께 보는 경우가 많아요.", mode: "each" },
  { id: "기타", hint: "수강 방식은 아래에서 자유롭게 바꿀 수 있어요.", mode: "each" },
];
export const MODES = [
  { id: "each", label: "각자 맞춤", hint: "구성원마다 다른 강좌를, 최대한 같은 시간대로 추천해요." },
  { id: "bundle", label: "일부 묶기", hint: "같은 묶음(A·B·C)으로 고른 구성원은 같은 강좌를 함께 들어요." },
  { id: "all", label: "전원 단체 수강", hint: "모두 한 강좌를 함께 들어요. 정원이 인원보다 넉넉한 강좌만 보여 드려요." },
];
export const ALIGNS = [
  { id: "same", label: "같은 시각에", sub: "모두 비슷한 시각에 시작" },
  { id: "chain", label: "앞뒤로 이어서", sub: "한 사람이 끝나면 다음 사람 시작" },
];
export const TYPES = ["단체", "소수정예", "개인", "자유이용"];
export const LEVELS = ["초급", "중급", "고급"];
export const BUNDLES = ["A", "B", "C"];
export const TOP_N = 5; // 추천 조합 수 (전체 개수는 따로 셉니다)
export const SORTS = [{ id: "time", label: "시간이 잘 맞는 순" }, { id: "price", label: "월 합계가 낮은 순" }];

export const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const won = (n) => n.toLocaleString("ko-KR") + "원";
export const num = (v) => (v === "" || v == null || isNaN(Number(v)) ? null : Number(v));
const FLEX = [toMin("06:00"), toMin("21:50")];

export function windows(state) {
  const w = [];
  for (const id of state.slots) {
    if (id === "custom") {
      const s = toMin(state.custom.start || "00:00"), e = toMin(state.custom.end || "00:00");
      if (e > s) w.push([s, e]);
    } else {
      const r = SLOTS.find((x) => x.id === id).range;
      w.push([toMin(r[0]), toMin(r[1])]);
    }
  }
  return w;
}

export function baseFit(m, c) {
  const age = num(m.age);
  if (age != null && (age < c.minAge || age > c.maxAge)) return false;
  if (m.gender && c.gender !== "무관" && c.gender !== m.gender) return false;
  return true;
}
// 레벨: 표기된 강좌는 일치해야 하고, 레벨 구분이 없는 종목·자유이용은 통과,
// 같은 종목에 레벨별 반이 있는데 표기만 빠진 강좌(unknown)는 '레벨 미표기 포함'을 켰을 때만 통과.
export function levelOk(m, c) {
  if (!m.level) return true;
  if (c.levels.length) return c.levels.includes(m.level);
  return c.levelKind !== "unknown" || !!m.withUnlabeled;
}
// 나이·성별·레벨·가격·강습유형: 구성원 각자에게 모두 맞아야 함
function hardFit(m, c) {
  if (!baseFit(m, c)) return false;
  if (m.level && !levelOk(m, c)) return false;
  const lo = num(m.priceMin), hi = num(m.priceMax);
  if (lo != null && c.price < lo) return false;
  if (hi != null && c.price > hi) return false;
  if (m.type && c.type !== m.type) return false;
  if (m.exclude?.length && m.exclude.includes(c.sport)) return false;
  return true;
}
// 희망 종목·강습: 함께 듣는 묶음이면 누군가 원하는 것이면 통과
function prefFit(unit, c) {
  const sports = new Set(unit.flatMap((m) => m.sports));
  const names = new Set(unit.flatMap((m) => m.courses));
  if (!sports.size && !names.size) return true;
  return sports.has(c.sport) || names.has(c.name);
}
export const unitFit = (u, c) => u.every((m) => hardFit(m, c)) && prefFit(u, c);

// 자유이용·시간 자유 강좌는 [시작, 종료] 운영시간 안에서 시작 시각을 고를 수 있습니다.
const flexWin = (c) => [toMin(c.start), c.windowEnd ? toMin(c.windowEnd) : FLEX[1]];
export function timeFit(c, wins) {
  if (c.flexible) { const [a, b] = flexWin(c); return wins.some(([s, e]) => e > a && s < b - c.dur); }
  const s = toMin(c.start);
  return wins.some(([ws, we]) => s >= ws && s < we);
}

export function units(state) {
  const ms = state.members;
  if (state.mode === "all") return [ms];
  if (state.mode === "bundle") {
    const out = [], groups = {};
    for (const m of ms) {
      if (m.bundle) (groups[m.bundle] ||= []).push(m);
      else out.push([m]);
    }
    return [...Object.values(groups), ...out];
  }
  return ms.map((m) => [m]);
}

export const nameOf = (state, m) => m.name.trim() || `구성원 ${state.members.indexOf(m) + 1}`;

// 기다리는 시간(아무도 수업이 없는 빈틈)과 겹치는 시간(동시에 수업 중인 시간)
function waitAndOverlap(assign) {
  const iv = assign.map((a) => [a.start, a.start + a.course.dur]).sort((x, y) => x[0] - y[0]);
  let wait = 0, union = 0, [cs, ce] = iv[0];
  for (const [s, e] of iv.slice(1)) {
    if (s > ce) { union += ce - cs; wait += s - ce; cs = s; ce = e; } else ce = Math.max(ce, e);
  }
  union += ce - cs;
  const busy = iv.reduce((t, [s, e]) => t + e - s, 0);
  return { wait, overlap: busy - union };
}

export function finalize(combo, align = combo.align || "same") {
  const starts = combo.assign.map((a) => a.start);
  const ends = combo.assign.map((a) => a.start + a.course.dur);
  combo.align = align;
  combo.spread = Math.max(...starts) - Math.min(...starts);
  combo.from = Math.min(...starts);
  combo.to = Math.max(...ends);
  combo.facilities = [...new Set(combo.assign.map((a) => a.course.facility))];
  combo.total = combo.assign.reduce((s, a) => s + a.course.price * a.unit.length, 0);
  const { wait, overlap } = waitAndOverlap(combo.assign);
  combo.wait = wait;
  const facilityCost = (combo.facilities.length - 1) * 15;
  combo.score = align === "chain" && combo.assign.length > 1 ? wait + overlap + facilityCost : combo.spread + facilityCost;
  return combo;
}

export function flexStart(c, anchor) {
  const [a, b] = flexWin(c);
  return Math.min(Math.max(anchor, a), b - c.dur);
}

// 겹침 시간(동시에 수업 중인 시간의 합) — 부분 조합에서도 커지기만 하므로 가지치기 하한으로 씁니다.
function overlapOf(iv) {
  if (iv.length < 2) return 0;
  const s = [...iv].sort((x, y) => x[0] - y[0]);
  let union = 0, [cs, ce] = s[0], busy = 0;
  for (const [a, b] of s) busy += b - a;
  for (const [a, b] of s.slice(1)) { if (a > ce) { union += ce - cs; cs = a; ce = b; } else ce = Math.max(ce, b); }
  return busy - (union + ce - cs);
}

// 조건에 맞는 조합 수(정확히) — 예산 범위가 있으면 합계 분포로 셉니다.
function countCombos(cands, us, lo, hi) {
  if (lo == null && hi == null) return cands.reduce((n, c) => n * c.length, 1);
  let dist = new Map([[0, 1]]);
  cands.forEach((list, i) => {
    const next = new Map();
    for (const [t, n] of dist) for (const c of list) {
      const v = t + c.price * us[i].length;
      if (hi != null && v > hi) continue;
      next.set(v, (next.get(v) || 0) + n);
    }
    dist = next;
  });
  let n = 0;
  for (const [t, k] of dist) if (lo == null || t >= lo) n += k;
  return n;
}

const NODE_LIMIT = 3_000_000;

/**
 * 추천: 요일마다 '구성원(또는 묶음)별 후보 강좌'의 모든 조합을 빠짐없이 탐색합니다.
 * 점수(시작 시각 차이 또는 기다림+겹침, 시설 이동 15점)가 지금 상위 5개보다 나빠질 수밖에 없는
 * 가지만 잘라 내므로, 결과는 전수 비교와 같습니다. (tests/recommend.test.mjs 에서 대조)
 */
export function recommend(state) {
  const wins = windows(state);
  const us = units(state);
  const pool = COURSES.filter((c) => c.center === state.center && c.days.some((d) => state.days.includes(d)) && timeFit(c, wins));
  const lo = num(state.budgetMin), hi = num(state.budgetMax);
  const chain = state.align === "chain";
  let reason = "", total = 0, nodes = 0, exact = true, budgetBlocked = false;
  const byPrice = state.sort === "price";
  const cmp = byPrice ? (a, b) => a.total - b.total || a.score - b.score : (a, b) => a.score - b.score || a.total - b.total;
  const best = []; // 정렬 기준 상위 TOP_N
  const worst = () => (best.length < TOP_N ? Infinity : byPrice ? best[best.length - 1].total : best[best.length - 1].score);
  const push = (combo) => {
    best.push(combo);
    best.sort(cmp);
    if (best.length > TOP_N) best.pop();
  };

  for (const day of DAYS.filter((d) => state.days.includes(d))) {
    const dayPool = pool.filter((c) => c.days.includes(day));
    const cands = us.map((u) =>
      dayPool.filter((c) => c.cap >= u.length && unitFit(u, c))
        .sort((a, b) => (a.flexible - b.flexible) || toMin(a.start) - toMin(b.start)));
    const empty = cands.findIndex((c) => c.length === 0);
    if (empty >= 0) {
      if (!reason) reason = `${day}요일에는 ${us[empty].map((m) => nameOf(state, m)).join("·")}의 조건에 맞는 강좌가 없어요.`;
      continue;
    }
    const n = countCombos(cands, us, lo, hi);
    if (!n) { budgetBlocked = true; continue; }
    total += n;
    // 후보가 적은 구성원부터 고르면 가지치기가 빨라집니다.
    const order = cands.map((_, i) => i).sort((a, b) => cands[a].length - cands[b].length);
    const picks = new Array(us.length);
    const dfs = (k, minS, maxS, fac, sum, iv) => {
      if (++nodes > NODE_LIMIT) { exact = false; return; }
      const facCost = (fac.size - 1) * 15;
      const lb = byPrice ? sum : (chain ? overlapOf(iv) : (iv.length ? maxS - minS : 0)) + Math.max(0, facCost);
      if (lb > worst()) return;
      if (hi != null && sum > hi) return;
      if (k === order.length) {
        if (lo != null && sum < lo) return;
        const combo = build(day, us, picks.slice(), cands, wins, state.align);
        if ((byPrice ? combo.total : combo.score) <= worst()) push(combo);
        return;
      }
      const i = order[k];
      for (const c of cands[i]) {
        if (!exact) return;
        picks[i] = c;
        const f2 = fac.has(c.facility) ? fac : new Set([...fac, c.facility]);
        const add = c.price * us[i].length;
        if (c.flexible) dfs(k + 1, minS, maxS, f2, sum + add, iv);
        else {
          const st = toMin(c.start);
          dfs(k + 1, Math.min(minS, st), Math.max(maxS, st), f2, sum + add, [...iv, [st, st + c.dur]]);
        }
      }
    };
    dfs(0, Infinity, -Infinity, new Set(), 0, []);
  }

  if (!best.length && budgetBlocked) reason = "월 수강료 합계 범위에 맞는 조합이 없어요. 범위를 넓혀 보세요.";
  return {
    results: best,
    total,
    exact,
    reason: best.length ? "" : (reason || "조건에 맞는 강좌가 없어요. 요일이나 시간대를 넓혀 보세요."),
  };
}

export function build(day, us, picks, cands, wins, align) {
  const fixed = picks.filter((c) => !c.flexible).map((c) => toMin(c.start)).sort((a, b) => a - b);
  const fixedEnd = Math.max(...picks.filter((c) => !c.flexible).map((c) => toMin(c.start) + c.dur));
  const anchor = align === "chain" && fixed.length ? fixedEnd
    : fixed.length ? fixed[Math.floor((fixed.length - 1) / 2)] : (wins[0]?.[0] ?? FLEX[0]);
  const assign = picks.map((c, i) => ({
    unit: us[i], course: c, alts: cands[i],
    start: c.flexible ? flexStart(c, anchor) : toMin(c.start),
  }));
  return finalize({ day, assign }, align);
}

export function walkMinutes(facilities) {
  if (facilities.length < 2) return 0;
  const k = [...facilities].sort().join("|");
  return WALK_MIN[k] || WALK_MIN[[...facilities].sort().reverse().join("|")] || null;
}

export function sportsFor(center, m) {
  const set = new Set();
  for (const c of COURSES) if (c.center === center && baseFit(m, c)) set.add(c.sport);
  return [...set].sort((a, b) => a.localeCompare(b, "ko"));
}
export function courseNamesFor(center, m) {
  return [...new Set(COURSES.filter((c) => c.center === center && baseFit(m, c)).map((c) => c.name))].sort((a, b) => a.localeCompare(b, "ko"));
}

/* ---------- 결과가 없을 때: 조건을 하나만 바꿔 다시 찾아보고, 실제로 조합이 나오는 변경을 제안 ---------- */
const SLOT_ORDER = ["dawn", "am", "noon", "pm", "eve"];
export function suggest(state) {
  const tries = [];
  const label = (m) => nameOf(state, m);
  // 고른 요일과 가까운 요일부터 (토 → 일·금 …)
  const near = (d) => Math.min(...state.days.map((x) => { const k = Math.abs(DAYS.indexOf(x) - DAYS.indexOf(d)); return Math.min(k, 7 - k); }), 9);
  for (const d of DAYS.filter((x) => !state.days.includes(x)).sort((x, y) => near(x) - near(y)))
    tries.push({ kind: "day", text: `${d}요일을 추가하면`, patch: { days: [...state.days, d] } });
  for (const id of SLOT_ORDER) if (!state.slots.includes(id)) {
    const sl = SLOTS.find((x) => x.id === id);
    tries.push({ kind: "slot", text: `${sl.label}(${sl.range[0].slice(0, 2)}–${sl.range[1].slice(0, 2)}시)도 보면`, patch: { slots: [...state.slots, id] } });
  }
  for (const c of ["olympic", "ilsan", "bundang"]) if (c !== state.center)
    tries.push({ kind: "center", text: `${{ olympic: "올림픽공원", ilsan: "일산스포츠센터", bundang: "분당스포츠센터" }[c]}에서 찾으면`, patch: { center: c } });
  if (num(state.budgetMax) != null || num(state.budgetMin) != null) {
    const cheapest = recommend({ ...state, budgetMin: "", budgetMax: "", sort: "price" }).results[0];
    const hi = num(state.budgetMax);
    if (cheapest && hi != null && cheapest.total > hi)
      tries.push({ kind: "budget", text: `월 합계 상한을 ${won(cheapest.total)}으로 올리면(+${won(cheapest.total - hi)})`, patch: { budgetMin: state.budgetMin, budgetMax: String(cheapest.total) } });
    else tries.push({ kind: "budget", text: "월 합계 범위를 없애면", patch: { budgetMin: "", budgetMax: "" } });
  }
  for (const m of state.members) {
    const mp = (p) => ({ members: state.members.map((x) => (x.id === m.id ? { ...x, ...p } : x)) });
    if (m.sports.length || m.courses.length) tries.push({ kind: "pref", text: `${label(m)}의 희망 종목을 비우면`, patch: mp({ sports: [], courses: [] }) });
    if (m.level && !m.withUnlabeled) tries.push({ kind: "level", text: `${label(m)}에게 레벨 미표기 강좌도 포함하면`, patch: mp({ withUnlabeled: true }) });
    if (m.level) tries.push({ kind: "level", text: `${label(m)}의 레벨 조건을 풀면`, patch: mp({ level: "", withUnlabeled: false }) });
    if (m.type) tries.push({ kind: "type", text: `${label(m)}의 강습유형 조건을 풀면`, patch: mp({ type: "" }) });
    if (m.priceMin || m.priceMax) tries.push({ kind: "price", text: `${label(m)}의 수강료 조건을 풀면`, patch: mp({ priceMin: "", priceMax: "" }) });
    if (m.exclude?.length) tries.push({ kind: "pref", text: `${label(m)}의 제외 종목을 풀면`, patch: mp({ exclude: [] }) });
  }
  if (state.mode !== "each") tries.push({ kind: "mode", text: "'각자 맞춤'으로 바꾸면", patch: { mode: "each" } });
  const merge = (a, b) => {
    const p = { ...a, ...b };
    if (a.members && b.members) p.members = a.members.map((m, i) => ({ ...m, ...diff(state.members[i], b.members[i]) }));
    if (a.days && b.days) p.days = [...new Set([...a.days, ...b.days])];
    if (a.slots && b.slots) p.slots = [...new Set([...a.slots, ...b.slots])];
    return p;
  };
  const diff = (o, n) => Object.fromEntries(Object.entries(n).filter(([k, v]) => o[k] !== v));
  const found = [];
  for (const t of tries) {
    const r = recommend({ ...state, ...t.patch });
    if (r.results.length) found.push({ ...t, count: r.total, best: r.results[0] });
  }
  // 하나만 바꿔서는 안 될 때: 서로 다른 종류의 조건 두 개를 함께 바꿔 봅니다.
  if (found.length < 2) {
    const cheap = tries.filter((t) => t.kind !== "center");
    let n = 0;
    outer: for (let i = 0; i < cheap.length; i++) for (let j = i + 1; j < cheap.length; j++) {
      const a = cheap[i], b = cheap[j];
      if (a.kind === b.kind && a.kind !== "pref") continue;
      if (++n > 120) break outer;
      const patch = merge(a.patch, b.patch);
      const r = recommend({ ...state, ...patch });
      if (r.results.length) {
        found.push({ kind: "pair", text: `${a.text.replace(/면$/, "고")} ${b.text}`, patch, count: r.total, best: r.results[0] });
        if (found.filter((f) => f.kind === "pair").length >= 2) break outer;
      }
    }
  }
  // 종류마다 가장 좋은 것 하나, 덜 바꾸는 종류(시간대·요일) 먼저
  const order = ["slot", "day", "pref", "level", "type", "price", "budget", "mode", "pair", "center"];
  const byKind = {};
  for (const f of found) (byKind[f.kind] ||= []).push(f); // 이미 가까운 순서로 시도했으므로 앞의 것을 씁니다
  return order.flatMap((k) => (byKind[k] || []).slice(0, k === "pair" ? 2 : 1)).slice(0, 4);
}
