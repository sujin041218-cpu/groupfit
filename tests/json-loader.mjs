import { readFileSync } from "node:fs";
export async function load(url, ctx, next) {
  if (url.endsWith(".json")) return { format: "json", shortCircuit: true, source: readFileSync(new URL(url)) };
  return next(url, ctx);
}
