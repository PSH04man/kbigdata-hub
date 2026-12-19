// 자동 채점 '정답'(Java·C·Python·SQL)이나 '맞혔어요' 클릭(Ubuntu)을 잡아서 이름을 정하고 background 로 넘긴다
// 포털 요소 이름·글자는 portal.js 의 PORTAL 에만 둔다 (매일 감시와 같은 원본)
const { ID } = PORTAL;
const RUNS = PORTAL.LANGS.map(l => `#${l}-run`).join(", ");
const CHANGED = "포털 화면이 바뀌어서 문제를 못 읽었어요. 확장 프로그램을 업데이트해 주세요.";
const MAYBE = "포털 화면이 바뀌어서 정답인지 알 수 없어요. 확장 프로그램 업데이트를 기다려 주세요.";
const STALE = "확장 프로그램이 업데이트됐어요. 이 페이지를 새로고침해 주세요.";
const BAD_NAME = "이름은 글자, 숫자, _만 쓸 수 있어요. 숫자로 시작하면 안 돼요.";
const stale = () => !chrome.runtime?.id && (card.show({ head: "새로고침이 필요해요", text: STALE, tone: "err" }), true); // 확장이 갈리면 옛 탭은 먹통
// isTrusted: 사람이 누른 클릭만 (페이지 스크립트가 만든 클릭으로는 올리지 않음)
document.addEventListener("click", e => {
  if (!e.isTrusted) return;
  const run = e.target.closest?.(RUNS);
  // 채점 결과는 나중에 나오므로, 실행을 누른 순간의 코드를 잡아 둠
  if (run) {
    const lang = run.id.replace("-run", "");
    ran = { lang, found: readCoding(), url: location.href };
    if (!document.getElementById(lang + "-status")) changedOnce(); // 결과 칸이 없으면 정답을 알 수 없음
  } else handle(codingAnswer(e));
}, true);
let ran = null;
const KNOWN = new Set(PORTAL.RESULTS); // 모르는 채점 값이 오면 포털이 바뀐 것
let warned = false;
// 포털이 바뀌어 자동 올리기가 멈췄을 수 있을 때, 말없이 멈추지 않고 한 번 알림 (탭마다 한 번)
function changedOnce() {
  if (warned || stale()) return;
  warned = true;
  card.show({ head: "자동 올리기가 멈췄을 수 있어요", text: MAYBE, tone: "err" });
}

// 채점 결과(data-result)가 바뀌는 순간만 봄. 다시 실행·문제 이동으로 지워지면 올리기 버튼도 지움
function judged({ attributeName, target }) {
  if (attributeName !== "data-result") return;
  target.parentElement.querySelector(":scope > .kb-hub-row")?.remove();
  const { result } = target.dataset;
  if (!result || target.id !== ran?.lang + "-status") return;
  if (!KNOWN.has(result)) return changedOnce(); // 정답 표시 방식이 바뀜 → 말없이 넘어가지 않음
  const { found, url } = ran;
  ran = null;
  if (result !== "correct") return;
  addStyle();
  const row = document.createElement("div");
  row.className = "kb-hub-row kb-hub-line";
  // 버튼은 화면의 지금 코드가 아니라 채점에 통과한 코드를 올림
  const upload = uploadButton(() => handle(found.broken ? found
    : { ...found, edited: document.querySelector(ID.editor)?.value !== found.code }, url));
  upload.setAttribute("line", ""); // 실행 버튼보다 덜 눈에 띄게 테두리 버튼
  row.append(upload);
  target.parentElement.append(row); // 테스트 결과·저장 안내 아래
  handle(found, url);
}

function handle(found, url) {
  if (!found || stale()) return;
  if (found.broken) return card.show({ head: "올릴 수 없어요", text: CHANGED, tone: "err" });
  if (!found.code.trim()) return card.show({ text: "답이 비어 있어서 올리지 않았어요." });
  solved(found, url);
}

// Ubuntu(직접 채점). 포털이 요소 이름을 바꿔도 견디게 예비 단서를 둠: 버튼 글자, 주소의 ?id=, 포털이 저장한 임시 답안
function codingAnswer(e) {
  const button = e.target.closest?.(`${PORTAL.CORRECT}, button, a, [role=button]`);
  if (button && (button.dataset.grade === "correct" || button.textContent.trim() === PORTAL.CORRECT_TEXT)) return readCoding();
}

function readCoding() {
  const text = s => document.querySelector(s)?.textContent.trim();
  // 주소는 누구나 만들 수 있으니 포털의 문제 번호 모양일 때만 씀 (GitHub 경로에 들어감)
  // 화면의 번호도 같은 모양만 씀 (포털이 바뀌어 '/'·빈칸이 섞이면 엉뚱한 폴더에 올라감)
  const valid = s => (/^[A-Za-z0-9_-]{1,90}$/.test(s || "") ? s : null);
  const id = valid(text(ID.id)) || valid(new URL(location.href).searchParams.get("id"));
  const shown = document.querySelector(ID.editor)?.value;
  const code = shown ?? (id && localStorage.getItem(PORTAL.DRAFT_KEY + id));
  if (!id || (shown === undefined && !code)) return { broken: true };
  return { id, title: text(ID.title) || id, code, draft: shown === undefined, ext: KB.lang(id).ext, problem: readProblem() };
}

// 맞힌 기록이 있으면 '맞혔어요'를 다시 누르지 않고 올리는 버튼을 둠 (포털 풀이 기록은 건드리지 않음)
// '다시 풀기'와 'GitHub에 올리기'는 '내 풀이 결과' 박스 안 한 줄에 놓음
function syncUploadButton() {
  for (const review of document.querySelectorAll(PORTAL.REVIEW)) {
    const box = review.parentElement;
    const show = review.querySelector(`${PORTAL.CORRECT}[aria-pressed="true"]`);
    let row = review.querySelector(":scope > .kb-hub-row");
    let upload = row?.querySelector("kb-hub-upload");
    let again = row?.querySelector(".kb-hub-again");
    const retry = portalRetry(box);
    if (!show) upload?.remove();
    else upload ||= uploadButton();
    // 350제는 채점 직후엔 포털 '다시 풀기'가 없어서 그동안만 대신할 버튼을 둠
    if (!show || retry) again?.remove();
    else again ||= againButton(box);
    const wanted = [retry || (show && again), show && upload].filter(Boolean);
    if (!wanted.length) { row?.remove(); continue; }
    if (!row) { addStyle(); row = document.createElement("div"); row.className = "kb-hub-row"; review.append(row); }
    retry?.classList.add("kb-hub-retry");
    // 이미 제자리면 건드리지 않음 (옮기면 MutationObserver 가 끝없이 돎)
    wanted.forEach((el, i) => { if (row.children[i] !== el) row.insertBefore(el, row.children[i] || null); });
  }
}

function portalRetry(box) {
  return [...box.querySelectorAll("button:not(.kb-hub-again)")].find(b => b.textContent.trim() === PORTAL.RETRY_TEXT);
}

// 포털은 다시 그릴 때만 '다시 풀기'를 만듦 → 누른 순간 정답 칸을 닫았다 열어 만들게 하고 그것을 누름 (풀이 기록 처리는 포털 몫)
function againButton(box) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = PORTAL.RETRY_TEXT;
  button.className = "kb-hub-retry kb-hub-again";
  button.onclick = () => {
    const answer = document.querySelector(ID.answer);
    if (!answer) return card.show({ head: "다시 풀 수 없어요", text: CHANGED, tone: "err" });
    delete box.dataset.questionId;
    answer.click();
    answer.click();
    // 포털이 정답 칸을 비동기로 다시 그려서, '다시 풀기'가 생길 때까지(최대 1초) 기다렸다 누름
    const press = (left = 20) => { const retry = portalRetry(box); if (retry) retry.click(); else if (left) setTimeout(press, 50, left - 1); };
    press();
  };
  return button;
}

function addStyle() {
  if (document.getElementById("kb-hub-style")) return;
  const style = document.createElement("style");
  style.id = "kb-hub-style";
  style.textContent = `
    .kb-hub-row { display: flex; gap: 8px; margin-top: 8px; }
    .kb-hub-row > * { flex: 1; min-width: 0; }
    .kb-hub-row.kb-hub-line { margin-top: 10px; }
    .kb-hub-line > * { flex: none; }
    .kb-hub-row button.kb-hub-retry { box-sizing: border-box; height: 48px; margin: 0; padding: 0; border: 1px solid #d9e1ec; border-radius: 10px;
      background: #fff; color: #173b80; font-family: inherit; font-size: 16px; font-weight: 700; cursor: pointer; }
    .kb-hub-row button.kb-hub-retry:hover { background: #eef3fb; }
    .kb-hub-row button.kb-hub-retry:focus-visible { outline: 2px solid #173b80; outline-offset: 2px; }`;
  document.head.append(style);
}

// 포털 화면 안의 두 버튼은 포털 모양·색을 따름: 높이 48, 모서리 10, 남색 (페이지 CSS 와 섞이지 않게 shadow DOM)
function uploadButton(onclick) {
  const host = document.createElement("kb-hub-upload");
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
    button { width: 100%; height: 48px; box-sizing: border-box; border: 1px solid #173b80; border-radius: 10px; background: #173b80; color: #fff;
             font-family: inherit; font-size: 16px; font-weight: 700; cursor: pointer; }
    button:hover { background: #122f66; }
    button:focus-visible { outline: 2px solid #173b80; outline-offset: 2px; }
    :host([line]) button { width: auto; height: 40px; padding: 0 16px; border-radius: 9px; background: #fff; color: #173b80; font-size: 14px; }
    :host([line]) button:hover { background: #eef3fb; }
  </style><button type="button">GitHub에 올리기</button>`;
  root.querySelector("button").onclick = onclick || (() => handle({ ...readCoding(), again: true }));
  return host;
}

new MutationObserver(records => { records.forEach(judged); syncUploadButton(); })
  .observe(document.documentElement, { subtree: true, childList: true, attributeFilter: ["aria-pressed", "data-result"] });
syncUploadButton();

// 문제 정보는 누른 순간의 것을 씀 (확인 창이 떠 있는 동안 문제가 바뀌어도)
// url 은 누른 순간의 것. 다시 입력할 때도 그대로 넘김
function solved(found, url = location.href) {
  const { id, title, code, ext, problem, draft, again, edited } = found;
  // 확인 창에 알려 줄 것. 있으면 설정과 상관없이 확인을 받음
  const note = draft ? "포털에 저장된 답으로 올려요. 방금 고친 부분은 빠질 수 있어요."
    : again ? "지금 화면의 코드를 올려요. 포털 기록은 그대로예요."
    : edited ? "정답 받은 뒤 고친 부분은 빠져요." : "";
  chrome.storage.local.get({ askFirst: true, withProblem: true, folder: KB.FOLDER, theme: "", naming: {}, fileRule: null }, async cfg => {
    const rule = cfg.fileRule || cfg.naming[ext]; // 기억한 이름 규칙 (없으면 1.8.2까지 배운 언어별 규칙)
    card.theme(cfg.theme);
    card.show({ text: "GitHub 확인 중…", keep: true });
    const had = await chrome.runtime.sendMessage({ type: "existingNames", id, title, ext, code }).catch(() => null);
    if (had?.setup) return card.show({ head: "설정이 필요해요", text: had.setup, tone: "err", action: ["설정 열기", () => {
      if (stale()) return;
      chrome.runtime.sendMessage({ type: "openOptions" });
      card.show({ text: "설정을 저장한 뒤 다시 올려 주세요." });
    }] });
    // 같은 코드가 이미 올라가 있으면 묻지 않음 (다시 실행만 해도 창이 뜨면 방해)
    if (had?.same) return card.show({ head: "이미 올라가 있어요", path: had.same.path, url: had.same.url });
    const names = had?.names || [];
    const old = names.at(-1);
    let name = KB.freeName(old || KB.idName(id, ext, rule), names), replace;
    // 이미 올린 풀이가 있으면 덮어쓸지 추가할지 골라야 해서, 설정과 상관없이 물어봄
    if (cfg.askFirst || note || old) {
      const typed = await card.ask({ id, title, folder: KB.folderFor(cfg.folder, id, ext), name, ext, old, note, rule });
      if (typed === null) return card.show({ text: "올리지 않았어요." });
      replace = typed.replace;
      name = KB.fileName(typed.name, ext);
      const problemText = !name ? BAD_NAME : KB.clash(name, replace, names) ? `${name}.${ext}라는 다른 풀이가 이미 있어요. 다른 이름을 적어 주세요.` : "";
      if (problemText) return card.show({ text: problemText, tone: "err", action: ["다시 입력", () => stale() || solved(found, url)] });
      // '다음 문제도 ~처럼'을 켰을 때만 이 이름 규칙을 기억해 다음 문제부터 씀 (모든 언어에 같이)
      const next = typed.keep && KB.nameRule(name, id);
      if (next) chrome.storage.local.set({ fileRule: next });
    }
    send({ id, code, title, name, url, ext, replace, problem: cfg.withProblem ? problem : null });
  });
}

// 화면의 문제 문장과 입출력 예제 (해설·정답은 읽지 않음)
function readProblem() {
  const text = s => document.querySelector(s)?.textContent.trim() || "";
  const statement = text(ID.statement);
  if (!statement) return null;
  // 예제는 앞뒤 공백이 뜻을 가지므로 앞뒤 빈 줄만 없앰
  const keep = el => (el?.textContent || "").replace(/^(\r?\n)+|(\r?\n)+$/g, "");
  const examples = [[keep(document.querySelector(ID.input)), keep(document.querySelector(ID.output))]];
  const extra = document.querySelector(ID.extra);
  if (extra && !extra.hidden) for (const box of extra.querySelectorAll(PORTAL.EXTRA_BOX))
    examples.push([...box.querySelectorAll("pre")].slice(0, 2).map(keep));
  // 칸 이름은 화면에 적힌 것을 씀 (Ubuntu 는 '초기 실행 환경' / '예상 실행 결과')
  const labels = [[ID.inputLabel, "입력"], [ID.outputLabel, "출력"]].map(([s, d]) => text(s).replace(/ 예제$/, "") || d);
  return { level: text(ID.level), topic: text(ID.topic), labels, statement, examples: examples.filter(([i, o]) => i || o) };
}

function send(msg) {
  card.show({ text: "GitHub에 올리는 중…", keep: true });
  chrome.runtime.sendMessage(msg, res => res?.ok
    ? card.show({ head: res.note ? "이미 올라가 있어요" : "GitHub에 올렸어요", text: res.note, path: res.path, url: res.url, tone: "ok" })
    // 채점한 문제는 '맞혔어요'가 비활성이라, 다시 올리는 버튼은 여기에 있어야 함
    : card.show({ head: "올리지 못했어요", text: res?.error || chrome.runtime.lastError?.message, tone: "err", action: ["다시 올리기", () => stale() || send(msg)] }));
}
