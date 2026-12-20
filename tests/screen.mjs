// 화면 시험: 확장을 실제 크로미움에 올리고, 가짜 포털 페이지·가짜 GitHub 로 흐름 전체를 확인한다.
// 학교 포털·GitHub 에 실제로 접속하거나 올리지 않는다 (둘 다 가짜 응답).
//
// 준비(한 번): npm install && npx playwright install chromium
// 실행: npm run test:screen        (다른 크로미움: node tests/screen.mjs --chrome=<chrome.exe 경로>, 창 보기: --show)
// 구글 크롬(정식판)은 --load-extension 을 막으므로 크로미움을 쓴다.
import { chromium } from "playwright";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import "../portal.js";

const { PORTAL } = globalThis;
const EXT = join(dirname(fileURLToPath(import.meta.url)), "..");
const opt = name => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const PORTAL_URL = "https://portal.k-bigdata.kr/coding.html";

// 가짜 포털: portal.js 의 약속대로 요소를 만든 최소 페이지 (포털이 바뀌면 portal.js 만 고치면 시험도 따라감)
function fakePortal(id, title, lang) {
  const el = (sel, tag = "div", text = "") => `<${tag} id="${sel.slice(1)}">${text}</${tag}>`;
  const { ID } = PORTAL;
  return `<!doctype html><meta charset="utf-8"><body>
    ${el(ID.id, "span", id)} ${el(ID.title, "h1", title)} ${el(ID.statement, "p", "두 정수를 더하시오.")}
    ${el(ID.level, "span", "입문")} ${el(ID.topic, "span", "입출력")}
    ${el(ID.inputLabel, "span", "입력 예제")} ${el(ID.input, "pre", "1 2")} ${el(ID.outputLabel, "span", "출력 예제")} ${el(ID.output, "pre", "3")}
    <div id="${ID.extra.slice(1)}" hidden></div>
    <textarea id="${ID.editor.slice(1)}"></textarea>
    <button id="${ID.answer.slice(1)}">정답 보기</button>
    ${lang ? `<button id="${lang}-run" style="position:fixed;left:10px;top:10px;width:120px;height:40px">실행</button><div id="${lang}-status"></div>`
      : `<section class="${PORTAL.REVIEW.slice(1)}"><button data-grade="correct" aria-pressed="false" style="position:fixed;left:10px;top:10px;width:120px;height:40px">${PORTAL.CORRECT_TEXT}</button></section>`}
  </body>`;
}

// 가짜 GitHub: 서비스 워커의 fetch 를 바꿔 끼움. 폴더 없음(404) · 빈 저장소(409) · 파일 올리기(201)
async function fakeGitHub(sw) {
  await sw.evaluate(() => {
    globalThis.__calls = [];
    globalThis.fetch = async (url, init = {}) => {
      const method = init.method || "GET", u = String(url);
      __calls.push({ method, url: decodeURIComponent(u), body: init.body ? JSON.parse(init.body) : null });
      const res = (status, body = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
      if (method === "PUT") return res(201, { content: {} });
      if (u.includes("/commits/")) return res(409);
      return res(404);
    };
  });
}

const cardText = page => page.evaluate(() => document.querySelector("kb-hub-card")?.shadowRoot?.textContent.replace(/\s+/g, " ") || "");
const cardHas = (page, text) => page.waitForFunction(t => document.querySelector("kb-hub-card")?.shadowRoot?.textContent.includes(t), text, { timeout: 5000 }).then(() => true, () => false);

const profile = mkdtempSync(join(tmpdir(), "kbh-screen-"));
const ctx = await chromium.launchPersistentContext(profile, {
  channel: opt("chrome") ? undefined : "chromium", executablePath: opt("chrome"), headless: !process.argv.includes("--show"),
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
const errors = [];
const results = [];
async function check(name, fn) {
  try { await fn(); results.push(`ok  ${name}`); } catch (e) { results.push(`FAIL ${name}: ${e.message.replace(/\s+/g, " ").slice(0, 300)} @ ${(e.stack || "").split("\n").find(l => l.includes("screen.mjs"))?.trim() || ""}`); }
}
try {
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker", { timeout: 15000 });
  sw.on("console", m => m.type() === "error" && errors.push("background: " + m.text()));
  let fixture = fakePortal("JAVA-001", "두 정수의 합", "java");
  await ctx.route(`${PORTAL_URL}*`, r => r.fulfill({ contentType: "text/html", body: fixture }));
  const page = await ctx.newPage();
  page.on("pageerror", e => errors.push("page: " + e.message));
  const open = async () => { await page.goto(`${PORTAL_URL}?id=JAVA-001`); await page.waitForTimeout(500); };
  const grade = async (lang, result) => {
    await page.fill(PORTAL.ID.editor, "public class Main { public static void main(String[] a) {} }");
    await page.mouse.click(60, 30); // 사람 클릭 (확장은 isTrusted 클릭만 봄)
    await page.evaluate(([lang, result]) => { document.getElementById(`${lang}-status`).dataset.result = result; }, [lang, result]);
  };

  await check("포털이 모르는 채점 값을 주면 '멈췄을 수 있어요' 알림", async () => {
    await open(); await grade("java", "pass");
    assert.ok(await cardHas(page, "자동 올리기가 멈췄을 수 있어요"), await cardText(page));
  });
  await check("설정이 없으면 '설정이 필요해요'", async () => {
    await open(); await grade("java", "correct");
    assert.ok(await cardHas(page, "설정이 필요해요"), await cardText(page));
  });
  await sw.evaluate(() => chrome.storage.local.set({ token: "test_token", repo: "someone/repo", branch: "main" }));
  await fakeGitHub(sw);
  await check("정답이면 '올릴까요?' 창과 기본 이름 Main001", async () => {
    await open(); await grade("java", "correct");
    assert.ok(await cardHas(page, "GitHub에 올릴까요?"), await cardText(page));
    const name = await page.evaluate(() => document.querySelector("kb-hub-card").shadowRoot.querySelector(".name").value);
    assert.equal(name, "Main001");
  });
  await check("'올리기'를 누르면 풀이·README 를 문제 폴더에 올림", async () => {
    await page.evaluate(() => document.querySelector("kb-hub-card").shadowRoot.querySelector(".yes").click());
    assert.ok(await cardHas(page, "GitHub에 올렸어요"), await cardText(page));
    const puts = (await sw.evaluate(() => __calls)).filter(c => c.method === "PUT");
    const paths = puts.map(c => c.url.split("/contents/")[1].split("?")[0]);
    assert.ok(paths.some(p => p.endsWith("JAVA-001. 두 정수의 합/Main001.java")), paths.join(", "));
    assert.ok(paths.some(p => p.endsWith("JAVA-001. 두 정수의 합/README.md")), paths.join(", "));
    const java = puts.find(c => c.url.includes("Main001.java")).body.content;
    assert.match(Buffer.from(java, "base64").toString(), /class Main001/); // 파일 이름에 맞춰 클래스 이름도 바꿈
  });
  await check("Ubuntu: '맞혔어요'를 누르면 '올릴까요?' 창 (확장자 sh)", async () => {
    fixture = fakePortal("LINUX-001", "현재 위치 확인", null);
    await page.goto(`${PORTAL_URL}?id=LINUX-001`); await page.waitForTimeout(500);
    await page.fill(PORTAL.ID.editor, "pwd");
    await page.mouse.click(60, 30);
    assert.ok(await cardHas(page, "GitHub에 올릴까요?"), await cardText(page));
    assert.ok((await cardText(page)).includes(".sh"), await cardText(page));
  });
  // 설정 창: 진도 한 줄, 연결 확인(만료 임박 경고·없는 저장소), 쓸 수 있는 저장소만 목록에
  await check("설정 창: 진도·연결 확인·저장소 목록", async () => {
    await sw.evaluate(() => chrome.storage.local.set({ solved: { bits: [0, 1, 100] } }));
    const soon = new Date(Date.now() + 3.5 * 86400000).toISOString().replace("T", " ").slice(0, 19) + " UTC";
    await ctx.route("https://api.github.com/**", r => {
      const u = r.request().url(), json = (status, body) => r.fulfill({ status, contentType: "application/json", headers: { "github-authentication-token-expiration": soon }, body: JSON.stringify(body) });
      if (u.includes("/user/repos")) return json(200, [{ full_name: "someone/repo", permissions: { push: true } }, { full_name: "other/readonly", permissions: { push: false } }]);
      if (u.endsWith("/repos/someone/repo")) return json(200, { permissions: { push: true } });
      return json(404, {});
    });
    const opts = await ctx.newPage();
    opts.on("pageerror", e => errors.push("options: " + e.message));
    await opts.goto(`chrome-extension://${new URL(sw.url()).host}/options.html`);
    await opts.waitForFunction(() => document.getElementById("conn").textContent.includes("만료돼요"), null, { timeout: 5000 });
    assert.equal(await opts.textContent("#progress"), "푼 문제 3/450 · Java 2 · C 1");
    assert.ok(await opts.evaluate(() => document.getElementById("conn").classList.contains("bad")));
    await opts.waitForFunction(() => document.querySelectorAll("#repos option").length > 0, null, { timeout: 5000 });
    assert.deepEqual(await opts.evaluate(() => [...document.querySelectorAll("#repos option")].map(o => o.value)), ["someone/repo"]);
    await opts.fill("#repo", "someone/missing");
    await opts.waitForFunction(() => document.getElementById("conn").textContent.startsWith("GitHub 404"), null, { timeout: 5000 });
    await opts.fill("#repo", "someone/repo"); // 다음 시험을 위해 되돌림
    await opts.close();
  });
  // GitHub 로그인 탭: 코드 받기 → (승인 기다림) → 토큰 저장 → 앱이 깔린 저장소로 정함 → 설정 창은 '로그인됨'
  // 가짜 github.com 응답. 시험에선 크롬 허락 창을 누를 수 없어서 '이미 허락됨'으로 둠
  await check("GitHub 로그인: 코드 → 토큰 저장 → 저장소 정함 → 설정 창 '로그인됨'", async () => {
    await ctx.addInitScript(() => { if (location.protocol === "chrome-extension:") chrome.permissions.contains = async () => true; });
    let polls = 0, codes = 0, waitOnly = false;
    const cors = { "access-control-allow-origin": "*" };
    await ctx.route("https://github.com/login/**", r => {
      const u = r.request().url(), json = body => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (u.endsWith("/login/device/code")) return json({ device_code: "dev" + ++codes, user_code: codes === 1 ? "ABCD-1234" : "WXYZ-9876", verification_uri: "https://github.com/login/device", interval: 0.05, expires_in: 900 });
      if (waitOnly) return json({ error: "authorization_pending" }); // 아직 승인 안 함
      return json(++polls < 2 ? { error: "authorization_pending" } : { access_token: "ghu_test", refresh_token: "ghr_test", expires_in: 28800, refresh_token_expires_in: 15724800 });
    });
    await ctx.route("https://api.github.com/user/installations**", r => r.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify(r.request().url().includes("/repositories") ? { repositories: [{ full_name: "someone/repo" }] } : { installations: [{ id: 1 }] }) }));
    const login = await ctx.newPage();
    login.on("pageerror", e => errors.push("login: " + e.message));
    await login.goto(`chrome-extension://${new URL(sw.url()).host}/login.html`);
    assert.equal(await login.textContent("#user-code"), "ABCD-1234");
    await login.waitForFunction(() => !document.getElementById("done").hidden, null, { timeout: 5000 });
    assert.equal(await login.textContent("#done-text"), "연결됐어요 · someone/repo"); // 이미 적힌 저장소가 앱 목록에 있으면 그대로
    const saved = await sw.evaluate(() => chrome.storage.local.get(["token", "refreshToken", "tokenExpires"]));
    assert.equal(saved.token, "ghu_test"); assert.equal(saved.refreshToken, "ghr_test"); assert.ok(saved.tokenExpires > Date.now());
    await login.close();
    const opts = await ctx.newPage();
    await opts.goto(`chrome-extension://${new URL(sw.url()).host}/options.html`);
    assert.equal(await opts.isVisible("#who"), true);
    assert.equal(await opts.isVisible("#token-field"), false);
    assert.equal(await opts.isVisible("#login"), false);
    // 앱을 깐 저장소만 목록에, 안 깐 저장소를 적으면 '아직 고르지 않았어요' (사람 권한만 보고 '연결됐어요'라고 하면 안 됨)
    await opts.waitForFunction(() => document.querySelectorAll("#repos option").length === 1 && document.getElementById("conn").textContent.startsWith("연결됐어요"), null, { timeout: 5000 });
    await opts.fill("#repo", "someone/other");
    await opts.waitForFunction(() => document.getElementById("conn").textContent.includes("아직 앱에 고르지 않았어요"), null, { timeout: 5000 });
    await opts.fill("#repo", "someone/repo");
    await opts.click("#logout");
    assert.equal(await opts.isVisible("#login"), true);
    assert.equal((await sw.evaluate(() => chrome.storage.local.get(["token", "refreshToken"]))).refreshToken, "");
    // 다시 로그인: 설정된 저장소(someone/old)에 앱이 없으면 말없이 바꾸지 않고 물어봄. 그동안 토큰은 저장 안 함
    polls = 0;
    await sw.evaluate(() => chrome.storage.local.set({ repo: "someone/old" }));
    const again = await ctx.newPage();
    await again.goto(`chrome-extension://${new URL(sw.url()).host}/login.html`);
    await again.waitForFunction(() => !document.getElementById("pick").hidden, null, { timeout: 5000 });
    assert.match(await again.textContent("#pick-note"), /someone\/old/);
    assert.equal((await sw.evaluate(() => chrome.storage.local.get({ refreshToken: "" }))).refreshToken, ""); // 아직 안 바뀜
    await again.click("#pick-btn");
    await again.waitForFunction(() => !document.getElementById("done").hidden, null, { timeout: 5000 });
    const after = await sw.evaluate(() => chrome.storage.local.get(["repo", "refreshToken"]));
    assert.equal(after.repo, "someone/repo"); assert.equal(after.refreshToken, "ghr_test"); // 고른 순간 토큰과 저장소를 한 번에
    await again.close();
    // 로그인 도중 탭을 닫았다 다시 열면 새 코드가 아니라 같은 코드로 이어 감 (설정 창 버튼도 '이어 하기')
    waitOnly = true;
    await sw.evaluate(() => chrome.storage.local.set({ token: "", refreshToken: "", tokenExpires: 0 })); // 로그아웃한 상태에서 시작
    const first = await ctx.newPage();
    await first.goto(`chrome-extension://${new URL(sw.url()).host}/login.html`);
    await first.waitForFunction(() => /\S/.test(document.getElementById("user-code").textContent), null, { timeout: 5000 });
    const code1 = await first.textContent("#user-code");
    await first.close();
    const opts2 = await ctx.newPage();
    await opts2.goto(`chrome-extension://${new URL(sw.url()).host}/options.html`);
    await opts2.waitForFunction(() => document.getElementById("login").textContent.includes("이어 하기"), null, { timeout: 5000 });
    await opts2.close();
    const second = await ctx.newPage();
    await second.goto(`chrome-extension://${new URL(sw.url()).host}/login.html`);
    await second.waitForFunction(() => /\S/.test(document.getElementById("user-code").textContent), null, { timeout: 5000 });
    assert.equal(await second.textContent("#user-code"), code1);
    waitOnly = false; // 이제 승인됨 → 같은 탭에서 이어서 끝남
    await second.waitForFunction(() => !document.getElementById("done").hidden, null, { timeout: 5000 });
    await second.close();
    await opts.close();
  });
} finally {
  await ctx.close();
  rmSync(profile, { recursive: true, force: true });
}
console.log(results.join("\n"));
if (errors.length) console.log("오류:\n" + errors.join("\n"));
const failed = results.some(r => r.startsWith("FAIL")) || errors.length > 0;
console.log(failed ? "screen FAIL" : "screen ok");
process.exitCode = failed ? 1 : 0;
