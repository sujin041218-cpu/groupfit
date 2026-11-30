// Node에서 src 코드를 그대로 불러오기 위한 JSON 로더 (Vite 없이 테스트할 때)
import { register } from "node:module";
register("./json-loader.mjs", import.meta.url);
