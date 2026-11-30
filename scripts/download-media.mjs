// 홈 화면 사진·영상을 public/media 에 내려받아, 인터넷 없이도(시연장 와이파이가 막혀도) 보이게 합니다.
// 실행: npm run media   (한 번만 하면 됩니다)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

const src = readFileSync("src/data/media.js", "utf8");
const urls = [...new Set([
  ...[...src.matchAll(/px\("([^"]+)"(?:,\s*(\d+))?\)/g)].map(([, p, w]) => `https://images.pexels.com/photos/${p}?auto=compress&cs=tinysrgb&w=${w || 1600}`),
  ...[...src.matchAll(/"(https:\/\/assets\.mixkit\.co\/[^"]+)"/g)].map((m) => m[1]),
])];

mkdirSync("public/media", { recursive: true });
const manifest = existsSync("src/data/media-local.json") ? JSON.parse(readFileSync("src/data/media-local.json", "utf8")) : {};
let ok = 0, fail = 0;
for (const url of urls) {
  const ext = url.includes(".mp4") ? "mp4" : "jpg";
  const name = `media/${createHash("sha1").update(url).digest("hex").slice(0, 12)}.${ext}`;
  if (manifest[url] && existsSync(`public/${name}`)) { ok++; continue; }
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 groupfit-site" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    writeFileSync(`public/${name}`, Buffer.from(await res.arrayBuffer()));
    manifest[url] = name; ok++;
    console.log("받음", name);
  } catch (e) {
    fail++; console.log("실패", url, e.message);
  }
}
writeFileSync("src/data/media-local.json", JSON.stringify(manifest, null, 2));
console.log(`완료: ${ok}개 저장${fail ? `, ${fail}개 실패(원래 주소로 표시됨)` : ""}`);
