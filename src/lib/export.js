// 추천 조합 → 신청 명단(엑셀에서 바로 열리는 CSV)
import { toTime } from "./recommend.js";
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
import { applyUrl } from "./apply.js";

const cell = (v) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function rosterRows(combo, state, nameOf, centerName) {
  const rows = [["번호", "구성원", "성별", "나이", "센터", "시설", "종목", "강좌명", "강좌ID", "요일", "시간", "레벨", "강습유형", "정원", "월 수강료(원)", "예비 강좌 1", "예비 강좌 2", "수강 신청", "종목 안내"]];
  let i = 0;
  for (const a of combo.assign) for (const m of a.unit) {
    const c = a.course;
    // 예비 강좌: 같은 시간대에 같은 구성원이 들을 수 있는 다른 강좌(자리가 없을 때 대신 신청)
    // 시작 시각이 같은 강좌 → 같은 종목 → 시각 차이 순, 30분 넘게 차이 나면 함께 다니기 어려워 넣지 않음
    const t0 = a.start, st = (x) => (x.flexible ? t0 : toMin(x.start));
    const backup = (a.alts || [])
      .filter((x) => x.id !== c.id && Math.abs(st(x) - t0) <= 30)
      .sort((x, y) => (st(x) !== t0) - (st(y) !== t0) || (x.sport !== c.sport) - (y.sport !== c.sport) || Math.abs(st(x) - t0) - Math.abs(st(y) - t0))
      .slice(0, 2)
      .map((x) => `${x.name} (${x.code || x.id}, ${x.facility}, ${x.flexible ? "자유 이용" : x.start})`);
    rows.push([++i, nameOf(state, m), m.gender, m.age, centerName, c.facility, c.sport, c.name, c.code || c.id,
      `${combo.day}(${c.days.join("·")} 운영)`, `${toTime(a.start)}-${toTime(a.start + c.dur)}`, c.level, c.type, c.cap, c.price, backup[0] || "", backup[1] || "", applyUrl(c), c.link]);
  }
  rows.push([]);
  rows.push(["", "합계", "", "", "", "", "", "", "", "", "", "", "", "", combo.total]);
  rows.push(["", "※ 정원은 강좌 전체 정원이며 잔여석이 아닙니다. 자리가 없으면 예비 강좌로 신청하십시오."]);
  return rows;
}

export function downloadCSV(rows, filename) {
  const text = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
