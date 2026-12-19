// 학교 포털 감시: 확장(content.js·lib.js)이 기대는 포털의 요소 이름·글자가 그대로인지 매일 확인한다.
// 포털은 로그인해야 문제 화면을 그리므로, 화면 대신 포털이 공개로 내려주는 HTML·JS 파일을 읽어 대조한다.
// 사용: node watch/portal-check.mjs              → 검사만 (결과는 portal-report.md, 마지막 줄 status=…)
//       node watch/portal-check.mjs --update     → 지금 포털을 기준(baseline.json)으로 저장
//       --report=<파일>  결과 파일 위치 / --page=<주소>  시험용 포털 사본
// 읽기만 한다(파일 내려받기만). 로그인하지 않고, 코드를 실행·제출하지 않는다. 의존 패키지 없음(Node 20+).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import "../portal.js"; // 확장과 같은 약속 원본 (globalThis.PORTAL)
const { PORTAL } = globalThis;

const opt = name => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const PAGE = opt("page") || "https://portal.k-bigdata.kr/coding.html"; // --page= 는 시험용 사본 주소
const BASE_FILE = new URL("./baseline.json", import.meta.url);
const UPDATE = process.argv.includes("--update");

// ── 확장이 기대는 것: 이름·글자 원본은 portal.js(PORTAL), 여기는 포털 코드 모양 검사만 덧붙임 ──
// 요소 id: 포털 HTML 에 id="…" 로 있거나 포털 JS 가 "#…" 로 찾으면 있는 것으로 봄
const IDS = [...Object.values(PORTAL.ID).map(sel => sel.slice(1)), ...PORTAL.LANGS.flatMap(l => [`${l}-run`, `${l}-status`])];
const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// 약속(글자): 압축·줄바꿈이 달라져도 잡히게 빈칸·따옴표 종류는 가리지 않는 정규식으로
const Q = "[\"'`]";
const STRINGS = [
  [new RegExp(esc(PORTAL.DRAFT_KEY)), "임시 답안 저장 이름 (content.js readCoding)"],
  [new RegExp(esc(PORTAL.RETRY_TEXT)), "'다시 풀기' 버튼 글자 (content.js portalRetry)"],
  [new RegExp(`correct${Q}?\\s*:\\s*${Q}${esc(PORTAL.CORRECT_TEXT)}${Q}`), "Ubuntu 채점 버튼: data-grade=correct 와 글자 '맞혔어요' (content.js codingAnswer·syncUploadButton)"],
  [new RegExp(`correct${Q}?\\s*:\\s*${Q}정답${Q}`), "자동 채점 '정답' 값이 correct (content.js judged·KNOWN)", /dataset\.result\s*=/], // 셋째: 이 글자가 있는 같은 파일 안에서만 찾기
  [/\[data-grade\]/, "채점 버튼 data-grade (content.js)"],
  [/aria-pressed/, "채점한 버튼 표시 aria-pressed (content.js syncUploadButton)"],
  [new RegExp(`class=${Q}${esc(PORTAL.REVIEW.slice(1))}${Q}`), "'내 풀이 결과' 상자 .study-review (content.js syncUploadButton)"],
  [/dataset\.result\s*=/, "자동 채점 결과 data-result (content.js judged)"],
  [new RegExp(`${Q}-${Q}\\s*\\+\\s*id\\b|-\\$\\{id\\}`), "실행 버튼·결과 id 가 '언어-run'·'언어-status' 꼴 (content.js)"],
  [/dataset\.questionId/, "정답 칸 다시 그리기 dataset.questionId (content.js againButton)"],
  [new RegExp(`\\.get\\(\\s*${Q}id${Q}\\s*\\)`), "주소의 ?id= 로 문제 열기 (content.js readCoding 예비 단서)"],
  [new RegExp(esc(PORTAL.EXTRA_BOX.slice(1)) + "\\b"), "추가 예제 상자 .coding-extra-example (content.js readProblem)"],
];
const COUNTS = PORTAL.COUNTS;

const broken = [];
const fail = (where, why) => broken.push(`**${where}** — ${why}`);
const files = new Map(); // 포털 파일 경로 → { v, text }
let moved = ""; // coding.html 이 다른 주소로 넘어가면 확장(manifest matches)이 아예 안 붙음
async function get(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": "kbigdata-hub-portal-watch (+https://github.com/PSH04man/kbigdata-hub)" } });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      if (url === PAGE && r.url.split("?")[0] !== PAGE.split("?")[0]) moved = r.url;
      return await r.text();
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise(ok => setTimeout(ok, 5000 * i)); // 잠깐 끊긴 것이면 다시
    }
  }
}
// 포털 JS 가 불러오는 같은 사이트 모듈을 따라가며 모두 읽음 (esm.sh 같은 바깥 주소는 안 봄)
async function crawl(url) {
  const u = new URL(url);
  if (u.origin !== new URL(PAGE).origin || files.has(u.pathname)) return;
  if (files.size >= 400) return fail("포털 파일", "파일이 400개를 넘어 더 읽지 않았어요");
  files.set(u.pathname, { v: u.searchParams.get("v") || "", text: "" });
  const text = await get(u.href).catch(e => (fail("포털 파일", `못 읽었어요: ${safe(e.message)}`), ""));
  files.get(u.pathname).text = text;
  if (!/\.m?js$/.test(u.pathname)) return;
  const refs = [...text.matchAll(/(?:from\s*|import\s*\(\s*)["'](\.{1,2}\/[^"']+)["']/g)].map(m => new URL(m[1], u).href);
  for (const ref of refs) await crawl(ref);
}

let html = "", down = "";
try {
  html = await get(PAGE);
  const refs = [...html.matchAll(/(?:src|href|data-module)="((?:js|css|data)\/[^"]+)"/g)].map(m => new URL(m[1], PAGE).href);
  for (const ref of refs) await crawl(ref);
} catch (e) {
  down = e.message; // 포털이 잠깐 내려갔거나 막힘: '깨짐'과 따로 알림
}

const js = [...files.values()].map(f => f.text).join("\n");
if (moved) fail("주소", `coding.html 이 ${safe(moved)} 로 넘어가요 — manifest 의 content_scripts matches 를 고쳐야 해요`);
if (html) {
  for (const id of IDS) if (!html.includes(`id="${id}"`) && !js.includes(`#${id}"`) && !js.includes(`#${id}'`)) fail("요소", `#${id} 가 포털에서 사라졌어요`);
  const texts = [html, ...[...files.values()].map(f => f.text)];
  for (const [re, what, near] of STRINGS) if (!texts.some(t => (!near || near.test(t)) && re.test(t))) fail("포털 코드", `못 찾았어요 — ${what}`);
  const index = [...files].find(([p]) => p.includes("coding-index"))?.[1].text || "";
  if (!index) fail("문제 목록", "data/coding-index.js 를 못 찾았어요");
  else for (const [prefix, n] of Object.entries(COUNTS)) {
    const c = new Set(index.match(new RegExp(`"id":"${prefix}-\\d+"`, "g")) || []).size;
    if (c !== n) fail("문제 목록", `${prefix} 문제가 ${n}개가 아니라 ${c}개예요 (lib.js problemBit 범위·작별 화면에 영향)`);
  }
}

// 버전 비교: 포털 파일이 바뀌면 깨진 곳이 없어도 알려 줌
const now = Object.fromEntries([...files].map(([p, f]) => [p, f.v]).sort());
if (UPDATE && !broken.length) {
  writeFileSync(BASE_FILE, JSON.stringify({ checked: new Date().toISOString().slice(0, 10), files: now }, null, 2) + "\n");
  console.log(`기준 저장: 파일 ${files.size}개`);
}
const base = existsSync(BASE_FILE) ? JSON.parse(readFileSync(BASE_FILE, "utf8")).files : {};
const changed = [];
for (const [p, v] of Object.entries(now)) if (!(p in base)) changed.push(`새 파일 \`${safe(p)}\``); else if (base[p] !== v) changed.push(`\`${safe(p)}\` ${safe(base[p]) || "(없음)"} → ${safe(v) || "(없음)"}`);
for (const p of Object.keys(base)) if (!(p in now)) changed.push(`없어진 파일 \`${safe(p)}\``);

// 포털에서 온 글자(경로·버전·주소)는 이슈 본문에 그대로 넣지 않음: 영문·숫자·몇 기호만 남김
const safe = t => String(t ?? "").replace(/[^\w.\-/:?=&%#~+ ]/g, "_").slice(0, 200);
const status = down ? "error" : broken.length ? "broken" : changed.length ? "changed" : "same";
const report = [
  status === "error" ? `## 감시기가 포털을 못 열었어요\n\n${safe(down)}\n\n포털이 잠깐 내려갔거나 해외(GitHub) 접속을 막은 것일 수 있어요. 다음 검사에서 열리면 이 이슈는 저절로 닫혀요.` :
  status === "broken" ? "## 확장이 기대는 곳이 바뀌었어요" : status === "changed" ? "## 포털이 업데이트됐어요 (확장이 기대는 이름은 그대로)" : "## 바뀐 것 없음",
  broken.length ? "### 깨진 것\n" + broken.map(b => `- ${b}`).join("\n") : "",
  changed.length ? "### 바뀐 포털 파일\n" + changed.map(c => `- ${c}`).join("\n") : "",
  status === "error" ? "" : `읽은 포털 파일 ${files.size}개 · 검사한 날 ${new Date().toISOString().slice(0, 10)}. 로그인 뒤에만 그려지는 화면의 모양·동작은 이 검사로 못 봐요.`,
  status === "broken" ? "다음 할 일: 원인을 보고 content.js 를 고친 뒤 `node watch/portal-check.mjs --update` 로 기준을 새로 저장하고 이 이슈를 닫기."
    : status === "changed" ? "다음 할 일: 바뀐 파일이 확장 동작에 영향이 있는지 실제 포털에서 한 번 확인하고, `node watch/portal-check.mjs --update` 로 기준을 새로 저장하고 이 이슈를 닫기." : "",
].filter(Boolean).join("\n\n") + "\n";
writeFileSync(opt("report") || "portal-report.md", report);
console.log(report);
console.log("status=" + status);
