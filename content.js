// 자동 채점 '정답'(Java·C·Python·SQL)이나 '맞혔어요' 클릭(Ubuntu)을 잡아서 이름을 정하고 background 로 넘긴다
const CHANGED = "포털 화면이 바뀌어서 문제를 못 읽었어요. 확장 프로그램을 업데이트해 주세요.";
const STALE = "확장 프로그램이 업데이트됐어요. 이 페이지를 새로고침해 주세요.";
const BAD_NAME = "이름은 글자, 숫자, _만 쓸 수 있어요. 숫자로 시작하면 안 돼요.";
const stale = () => !chrome.runtime?.id && (card.show({ head: "새로고침이 필요해요", text: STALE, tone: "err" }), true); // 확장이 갈리면 옛 탭은 먹통
// isTrusted: 사람이 누른 클릭만 (페이지 스크립트가 만든 클릭으로는 올리지 않음)
document.addEventListener("click", e => {
  if (!e.isTrusted) return;
  const run = e.target.closest?.("#java-run, #c-run, #python-run, #sql-run");
  // 채점 결과는 나중에 나오므로, 실행을 누른 순간의 코드를 잡아 둠
  if (run) {
    const lang = run.id.replace("-run", "");
    ran = { lang, found: readCoding(), url: location.href };
    if (!document.getElementById(lang + "-status")) changedOnce(); // 결과 칸이 없으면 정답을 알 수 없음
  } else handle(codingAnswer(e));
}, true);
let ran = null;
// 포털 자동 채점 결과 값 (포털 python-judge-ui 의 labels). 모르는 값이 오면 포털이 바뀐 것
const KNOWN = new Set(["correct", "incorrect", "syntax", "runtime", "condition", "timeout", "output_limit", "engine_error", "empty", "too_long"]);
let warned = false;
// 포털이 바뀌어 자동 올리기가 멈췄을 수 있을 때, 말없이 멈추지 않고 한 번 알림 (탭마다 한 번)
function changedOnce() {
  if (warned || stale()) return;
  warned = true;
  card.show({ head: "자동 올리기가 멈췄을 수 있어요", text: CHANGED, tone: "err" });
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
    : { ...found, edited: document.querySelector("#coding-editor")?.value !== found.code }, url));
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
  const button = e.target.closest?.('[data-grade="correct"], button, a, [role=button]');
  if (button && (button.dataset.grade === "correct" || button.textContent.trim() === "맞혔어요")) return readCoding();
}

function readCoding() {
  const text = s => document.querySelector(s)?.textContent.trim();
  // 주소는 누구나 만들 수 있으니 포털의 문제 번호 모양일 때만 씀 (GitHub 경로에 들어감)
  // 화면의 번호도 같은 모양만 씀 (포털이 바뀌어 '/'·빈칸이 섞이면 엉뚱한 폴더에 올라감)
  const valid = s => (/^[A-Za-z0-9_-]{1,90}$/.test(s || "") ? s : null);
  const id = valid(text("#coding-id")) || valid(new URL(location.href).searchParams.get("id"));
  const shown = document.querySelector("#coding-editor")?.value;
  const code = shown ?? (id && localStorage.getItem("kbigdata:coding:draft:v1:" + id));
  if (!id || (shown === undefined && !code)) return { broken: true };
  return { id, title: text("#coding-title") || id, code, draft: shown === undefined, ext: KB.lang(id).ext, problem: readProblem() };
}

// 맞힌 기록이 있으면 '맞혔어요'를 다시 누르지 않고 올리는 버튼을 둠 (포털 풀이 기록은 건드리지 않음)
// '다시 풀기'와 'GitHub에 올리기'는 '내 풀이 결과' 박스 안 한 줄에 놓음
function syncUploadButton() {
  for (const review of document.querySelectorAll(".study-review")) {
    const box = review.parentElement;
    const show = review.querySelector('[data-grade="correct"][aria-pressed="true"]');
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
  return [...box.querySelectorAll("button:not(.kb-hub-again)")].find(b => b.textContent.trim() === "다시 풀기");
}

// 포털은 다시 그릴 때만 '다시 풀기'를 만듦 → 누른 순간 정답 칸을 닫았다 열어 만들게 하고 그것을 누름 (풀이 기록 처리는 포털 몫)
function againButton(box) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "다시 풀기";
  button.className = "kb-hub-retry kb-hub-again";
  button.onclick = () => {
    const answer = document.querySelector("#coding-answer-button");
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
  const statement = text("#coding-statement");
  if (!statement) return null;
  // 예제는 앞뒤 공백이 뜻을 가지므로 앞뒤 빈 줄만 없앰
  const keep = el => (el?.textContent || "").replace(/^(\r?\n)+|(\r?\n)+$/g, "");
  const examples = [[keep(document.querySelector("#coding-input")), keep(document.querySelector("#coding-output"))]];
  const extra = document.querySelector("#coding-extra-examples");
  if (extra && !extra.hidden) for (const box of extra.querySelectorAll(".coding-extra-example"))
    examples.push([...box.querySelectorAll("pre")].slice(0, 2).map(keep));
  // 칸 이름은 화면에 적힌 것을 씀 (Ubuntu 는 '초기 실행 환경' / '예상 실행 결과')
  const labels = [["#coding-input-label", "입력"], ["#coding-output-label", "출력"]].map(([s, d]) => text(s).replace(/ 예제$/, "") || d);
  return { level: text("#coding-level"), topic: text("#coding-topic"), labels, statement, examples: examples.filter(([i, o]) => i || o) };
}

function send(msg) {
  card.show({ text: "GitHub에 올리는 중…", keep: true });
  chrome.runtime.sendMessage(msg, res => res?.ok
    ? card.show({ head: res.note ? "이미 올라가 있어요" : "GitHub에 올렸어요", text: res.note, path: res.path, url: res.url, tone: "ok" })
    // 채점한 문제는 '맞혔어요'가 비활성이라, 다시 올리는 버튼은 여기에 있어야 함
    : card.show({ head: "올리지 못했어요", text: res?.error || chrome.runtime.lastError?.message, tone: "err", action: ["다시 올리기", () => stale() || send(msg)] }));
}

// 오른쪽 아래 알림 카드 (페이지 CSS 와 섞이지 않게 shadow DOM)
const card = (() => {
  let host, root, timer;
  const css = `
    /* 색: IBM Carbon Design System (Apache-2.0), 강조색(--main)만 포털 남색 */
    :host { --bg:#fff; --text:#161616; --sub:#6f6f6f; --fill:#f4f4f4; --main:#173b80; --on:#fff; --red:#da1e28; --green:#198038; }
    :host([data-theme=dark]) { --bg:#262626; --text:#f4f4f4; --sub:#c6c6c6; --fill:#393939; --main:#78a9ff; --on:#161616; --red:#ff8389; --green:#42be65; }
    .c { position: fixed; right: 24px; bottom: 24px; z-index: 2147483647; width: 340px; padding: 20px; border-radius: 20px;
         background: var(--bg); color: var(--text); box-shadow: 0 8px 32px rgba(0,0,0,.18);
         font: 15px/1.5 "KB Hub Pretendard", -apple-system, "Malgun Gothic", sans-serif; animation: up .2s ease-out; }
    @keyframes up { from { transform: translateY(12px); opacity: 0; } }
    /* 확인 창: 화면 가운데 모달, 뒤는 어둡게 */
    .dim { position: fixed; inset: 0; z-index: 2147483647; background: rgba(0,0,0,.45); display: grid; place-items: center; animation: fade .15s; }
    @keyframes fade { from { opacity: 0; } }
    .dim .c { position: static; width: 380px; padding: 24px; animation: pop .18s ease-out; outline: none; }
    @keyframes pop { from { transform: scale(.96); opacity: 0; } }
    h3 { margin: 0 0 4px; font-size: 18px; font-weight: 700; }
    p { margin: 0; color: var(--sub); font-size: 13px; word-break: keep-all; overflow-wrap: anywhere; text-wrap: pretty; }
    p + p, fieldset + p, a.path + p { margin-top: 8px; }
    .path { margin-top: 8px; padding: 10px 12px; border-radius: 10px; background: var(--fill); }
    .path span { display: inline-block; max-width: 100%; }
    a.path { display: flex; gap: 8px; align-items: center; color: var(--sub); font-size: 13px; text-decoration: none; word-break: keep-all; overflow-wrap: anywhere; }
    a.path svg { flex: none; margin-left: auto; color: var(--sub); }
    a.path:hover { outline: 1px solid var(--main); } a.path:focus-visible { outline: 2px solid var(--main); }
    .ok h3 { color: var(--green); } .err h3 { color: var(--red); }
    fieldset { margin: 12px 0 0; padding: 0; border: 0; } legend { padding: 0; font-weight: 700; font-size: 14px; }
    label { display: flex; gap: 8px; margin-top: 6px; font-size: 13px; cursor: pointer; overflow-wrap: anywhere; }
    label small { display: block; color: var(--sub); font-size: 12px; }
    .keep { align-items: center; margin-top: 10px; color: var(--text); } .keep[hidden] { display: none; } .keep b { font-weight: 600; }
    .keep input { appearance: none; flex: none; display: grid; place-items: center; width: 20px; height: 20px; margin: 0;
                  border: 1.5px solid #c6c6c6; border-radius: 50%; background: var(--bg); cursor: pointer; }
    .keep input:checked { border-color: var(--main); background: var(--main); }
    .keep input:checked::after { content: ""; width: 5px; height: 9px; border: solid var(--on); border-width: 0 2px 2px 0; transform: translateY(-1px) rotate(45deg); }
    .keep input:focus-visible { outline: 2px solid var(--main); outline-offset: 2px; }
    .name { width: 100%; box-sizing: border-box; height: 44px; margin: 14px 0 4px; padding: 0 14px; border: 2px solid transparent;
            border-radius: 12px; background: var(--fill); color: var(--text); font: inherit; outline: none; }
    .name:focus { border-color: var(--main); }
    .btns { display: flex; gap: 8px; margin-top: 12px; }
    button { flex: 1; height: 44px; border: 0; border-radius: 12px; font: inherit; font-weight: 700; cursor: pointer; }
    .no { background: var(--fill); color: var(--text); } .yes { background: var(--main); color: var(--on); }`;

  function attach() {
    if (host) return;
    host = document.createElement("kb-hub-card");
    root = host.attachShadow({ mode: "open" });
    // 글꼴은 shadow DOM 안의 @font-face 로는 안 먹어서 페이지에 등록. 이름이 Pretendard 면 포털 글꼴까지 바뀌므로 따로 붙임
    document.fonts.add(new FontFace("KB Hub Pretendard", `url(${chrome.runtime.getURL("fonts/PretendardVariable.woff2")})`, { weight: "45 920" }));
    document.documentElement.append(host);
  }
  function mount(html, cls = "", modal = false) {
    attach();
    clearTimeout(timer);
    const box = modal
      // tabindex: 창 안의 글자를 눌러도 초점이 창에 남게 (뒤 화면으로 가면 Esc·Tab 이 안 먹음)
      ? `<div class="dim"><div class="c" role="dialog" aria-modal="true" aria-labelledby="kbh" tabindex="-1">${html}</div></div>`
      : `<div class="c ${cls}" role="status">${html}</div>`;
    root.innerHTML = `<style>${css}</style>${box}`;
  }
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const lines = s => esc(s).replace(/\. +/g, ".<br>").replace(/'다시 올리기'|확장 프로그램/g, m => m.replace(" ", "&nbsp;"));
  // 경로는 '/' 단위로 묶어 폴더 이름 중간에서 줄이 끊기지 않게
  const segments = s => String(s).split("/").map((part, i, all) => `<span>${esc(part)}${i < all.length - 1 ? "/" : ""}</span>`).join("");
  const close = () => { if (root) root.innerHTML = ""; };

  return {
    theme(t) {
      attach(); // 빈 카드를 그리지 않음
      host.dataset.theme = t || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    },
    // action: [버튼 이름, 할 일]. 있으면 누를 때까지 카드를 닫지 않음
    show({ head = "", text = "", path = "", url = "", tone = "", keep = false, action }) {
      const where = url ? `<a class="path" href="${esc(url)}" target="_blank" rel="noopener" title="GitHub에서 보기"><span>${segments(path)}</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>` : "";
      mount((head ? `<h3>${esc(head)}</h3>` : "") + where + (text || !url ? `<p>${lines(text)}</p>` : "")
        + (action ? `<div class="btns"><button class="no">닫기</button><button class="yes">${esc(action[0])}</button></div>` : ""), tone);
      if (action) {
        root.querySelector(".no").onclick = close;
        root.querySelector(".yes").onclick = action[1];
      } else if (!keep) {
        const box = root.querySelector(".c"), wait = tone === "err" || url ? 10000 : 5000;
        const start = () => { clearTimeout(timer); timer = setTimeout(close, wait); };
        // 마우스를 올리거나 링크에 초점이 있는 동안은 닫지 않음
        box.onmouseenter = box.onfocusin = () => clearTimeout(timer);
        box.onmouseleave = box.onfocusout = start;
        start();
      }
    },
    ask({ id, title, folder, name, ext = "java", old, note, rule }) {
      mount(`<h3 id="kbh">GitHub에 올릴까요?</h3><p>[${esc(id)}] ${esc(title)}</p>
        <p class="path">${segments(folder + "/")}<br>${segments(KB.dirName(id, title) + "/(이름)." + ext)}</p>
        ${old ? `<fieldset><legend>이미 올린 풀이가 있어요</legend>
          <label><input type="radio" name="how" value="add" checked> 예전 풀이는 두고 새 파일로 올리기</label>
          <label><input type="radio" name="how" value="replace"> <span>${esc(old)}.${ext}에 덮어쓰기<small>덮어쓸 때 이름을 바꾸면 ${esc(old)}.${ext}는 지워져요</small></span></label></fieldset>` : ""}
        ${note ? `<p>${lines(note)}</p>` : ""}
        <input class="name" aria-label="파일 이름" value="${esc(name)}" spellcheck="false">
        <label class="keep" hidden><input type="checkbox"> <span>다음 문제도 <b></b>처럼</span></label>
        <div class="btns"><button class="no">취소</button><button class="yes">올리기</button></div>`, "", true);
      const input = root.querySelector(".name");
      input.focus(); input.select();
      // 이름을 '글자 + 문제 번호' 꼴로 고치면 '다음 문제도 Java022처럼'이 나옴. 지금 규칙과 같으면 안 나옴
      const keep = root.querySelector(".keep"), keepBox = keep.querySelector("input");
      const showKeep = () => {
        const r = KB.nameRule(input.value.trim().replace(new RegExp(`\\.${ext}$`, "i"), ""), id), nextId = KB.nextId(id);
        keep.hidden = !r || KB.idName(nextId, ext, r) === KB.idName(nextId, ext, rule);
        if (r) keep.querySelector("b").textContent = KB.idName(nextId, ext, r);
      };
      input.addEventListener("input", showKeep);
      for (const radio of root.querySelectorAll("[name=how]")) radio.onchange = () => { input.value = radio.value === "add" ? name : old; showKeep(); };
      const answer = () => ({ name: input.value, replace: root.querySelector("[value=replace]:checked") ? old : undefined, keep: !keep.hidden && keepBox.checked });
      return new Promise(done => {
        const finish = v => { close(); done(v); };
        root.querySelector(".no").onclick = () => finish(null);
        root.querySelector(".yes").onclick = () => finish(answer());
        input.onkeydown = ev => { if (ev.key === "Enter") finish(answer()); };
        const dim = root.querySelector(".dim");
        dim.onkeydown = ev => {
          if (ev.key === "Escape") return finish(null); // 선택지·버튼에 초점이 있어도 닫힘
          if (ev.key !== "Tab") return;
          // 처음·끝에서 Tab 이 뒤 화면으로 나가지 않게 창 안에서 돌림 (고르지 않은 선택지는 Tab 으로 못 가므로 뺌)
          const items = [...root.querySelectorAll("input:not([type=radio]:not(:checked)), button")].filter(e => e.offsetParent), at = items.indexOf(root.activeElement);
          if (ev.shiftKey ? at <= 0 : at === items.length - 1) { ev.preventDefault(); items.at(ev.shiftKey ? -1 : 0).focus(); }
        };
        // 창 바깥(어두운 곳) 클릭이면 닫음. 창 안에서 글자를 끌다 밖에서 놓은 것은 제외
        let pressedOutside = false;
        dim.onmousedown = ev => { pressedOutside = ev.target === dim; };
        dim.onclick = ev => { if (pressedOutside && ev.target === dim) finish(null); };
      });
    },
  };
})();
