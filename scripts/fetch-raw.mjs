// 공공데이터포털에서 강좌정보 원본 CSV 4개를 그대로 내려받아 data/raw/ 에 저장합니다.
// 실행: npm run fetch-data          (이미 있는 파일은 건너뜀)
//       npm run fetch-data -- --force (다시 받기)
// 받은 파일은 손대지 않고 원본 바이트 그대로 저장하며, SHA-256을 화면에 출력합니다.
// 자동 다운로드가 막히면 아래 안내대로 데이터셋 페이지에서 직접 받아 같은 이름으로 넣으면 됩니다.
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { SOURCES } from "./lib/raw-pipeline.mjs";

const DIR = "data/raw";
const force = process.argv.includes("--force");
// 2026-11-25에 확인한 파일 ID. 포털에서 파일이 바뀌면 아래 1단계에서 새 ID를 받아 씁니다.
const KNOWN = {
  15101610: { detail: "uddi:07333435-31f7-4073-a3af-e07d3d084f86", file: "FILE_000000003637958" },
  15110953: { detail: "uddi:197fd0fc-8ec1-4e8a-9a9f-cbf28d87ac9f", file: "FILE_000000003664768" },
  15114776: { detail: "uddi:daf9cfd0-4975-4646-a324-f16932b866ef", file: "FILE_000000007773828" },
  15118652: { detail: "uddi:e5d74ab9-8201-45ad-8137-e43826f6fc2f", file: "FILE_000000003678070" },
};
const UA = { "User-Agent": "Mozilla/5.0 (groupfit data fetch)" };

async function currentFileId(pk) {
  // 1단계: 포털의 '다운로드' 버튼과 같은 요청으로 최신 파일 ID를 받습니다.
  const body = new URLSearchParams({ publicDataDetailPk: KNOWN[pk].detail, publicDataPk: pk, atchFileId: "", fileDetailSn: "1", publicDataTyCode: "PR0051" });
  try {
    const res = await fetch("https://www.data.go.kr/tcs/dss/selectFileDataDownload.do", {
      method: "POST", body,
      headers: { ...UA, "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", Referer: `https://www.data.go.kr/data/${pk}/fileData.do`, "X-Requested-With": "XMLHttpRequest" },
    });
    const id = (await res.text()).match(/FILE_\d{6,}/)?.[0];
    if (id) return id;
  } catch { /* 아래 기본값 사용 */ }
  return KNOWN[pk].file;
}

async function download(src) {
  const path = `${DIR}/${src.file}`;
  if (existsSync(path) && !force) { console.log(`건너뜀  ${path} (이미 있음, 다시 받으려면 --force)`); return true; }
  const id = await currentFileId(src.pk);
  // 2단계: 파일 받기
  const res = await fetch(`https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=${id}&fileDetailSn=1`, { headers: { ...UA, Referer: `https://www.data.go.kr/data/${src.pk}/fileData.do` } });
  const buf = Buffer.from(await res.arrayBuffer());
  const head = buf.subarray(0, 200).toString("latin1");
  if (!res.ok || buf.length < 1000 || /<html|<!doctype/i.test(head)) {
    console.error(`실패    ${src.facility} (${src.pk}) — HTTP ${res.status}, ${buf.length}바이트`);
    return false;
  }
  writeFileSync(path, buf);
  console.log(`저장    ${path}  ${(buf.length / 1024).toFixed(0)}KB  SHA-256 ${createHash("sha256").update(buf).digest("hex").slice(0, 16)}…  (${id})`);
  return true;
}

mkdirSync(DIR, { recursive: true });
let ok = true;
for (const s of SOURCES) {
  try { ok = (await download(s)) && ok; }
  catch (e) { console.error(`실패    ${s.facility} (${s.pk}) — ${e.message}`); ok = false; }
}
if (ok) {
  // 변환 기준일 = 내려받은 날. 같은 원본·같은 기준일이면 변환 결과가 항상 같습니다.
  if (!existsSync(`${DIR}/asof.txt`) || force) writeFileSync(`${DIR}/asof.txt`, new Date().toISOString().slice(0, 10) + "\n");
  console.log("\n완료. 다음 단계: npm run data  (원본 CSV에서 바로 변환)");
} else {
  console.log(`\n자동 다운로드가 안 되면 아래 페이지에서 [다운로드]를 눌러 받은 뒤, ${DIR}/ 에 다음 이름으로 넣어 주세요.`);
  for (const s of SOURCES) console.log(`  ${s.file.padEnd(20)} ← https://www.data.go.kr/data/${s.pk}/fileData.do (${s.facility})`);
  console.log(`그리고 ${DIR}/asof.txt 에 받은 날짜(예: 2026-11-25)를 한 줄로 적은 뒤 npm run data 를 실행하세요.`);
  process.exitCode = 1;
}
