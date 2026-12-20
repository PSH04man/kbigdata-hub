const fields = { token: "", askFirst: true, withProblem: true, repo: "", branch: "", folder: KB.FOLDER };
const $ = id => document.getElementById(id);

// 토큰 보기/숨기기 (잘못 붙여 넣었는지 눈으로 확인)
for (const b of document.querySelectorAll(".peek")) b.onclick = () => {
  const input = $(b.dataset.for), show = input.type === "password";
  input.type = show ? "text" : "password";
  b.textContent = show ? "숨기기" : "보기";
  b.setAttribute("aria-pressed", show);
};

// 테마: 누르는 즉시 바뀌고 따로 저장된다 (안 골랐으면 윈도우 설정을 따름)
const themeBtns = [...document.querySelectorAll(".theme button")];
function setTheme(theme) {
  theme ||= matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  for (const b of themeBtns) { b.classList.toggle("on", b.dataset.theme === theme); b.setAttribute("aria-checked", b.dataset.theme === theme); }
}
for (const b of themeBtns) b.onclick = () => { setTheme(b.dataset.theme); chrome.storage.local.set({ theme: b.dataset.theme }); };
chrome.storage.local.get({ theme: "" }, cfg => setTheme(cfg.theme));

// 저장소가 맞게 적혀 있으면 칸 오른쪽에 '열기'
function showRepo(text) {
  const repo = KB.normRepo(text), link = $("repo-open");
  link.hidden = !repo;
  if (repo) link.href = KB.webUrl(repo);
}

let loggedIn = false; // load() 보다 먼저 (저장값을 바로 돌려주는 환경에서도 깨지지 않게)
let checkNo = 0, reposFor = "", typing;
const gh = (token, path) => fetch(`https://api.github.com/${path}`, { cache: "no-store", headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } });
function load() {
  chrome.storage.local.get({ ...fields, refreshToken: "" }, cfg => {
    showRepo(cfg.repo);
    for (const k in fields) $(k)[typeof fields[k] === "boolean" ? "checked" : "value"] = cfg[k];
    setLoggedIn(Boolean(cfg.refreshToken));
    recheck(); // 창을 열 때마다 토큰이 아직 되는지 (만료 전에 알림)
  });
}

// GitHub 로그인: 로그인은 탭에서 함 (GitHub 를 여는 순간 이 작은 창은 닫히므로)
function setLoggedIn(on) {
  loggedIn = on;
  $("login").hidden = $("login-note").hidden = on;
  $("who").hidden = !on;
  $("token-field").hidden = on; // 로그인 토큰은 8시간마다 바뀌어서 보여 줄 필요 없음
}
$("login").onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL("login.html") });
// 로그인 도중 탭을 닫았으면 버튼이 '이어 하기'로 (도중 상태는 login.js 가 storage.session 에 둠)
chrome.storage.session.get("kbhubLogin").then(({ kbhubLogin }) => { if (kbhubLogin) $("login").textContent = "GitHub 로그인 이어 하기"; }).catch(() => {});
$("install").href = AUTH.INSTALL_URL;
$("logout").onclick = () => chrome.storage.local.set({ token: "", refreshToken: "", tokenExpires: 0, refreshExpires: 0 }, () => {
  $("token").value = "";
  setLoggedIn(false);
  recheck();
  showStatus("로그아웃했어요");
});
// 로그인 탭에서 끝나면(설정 창을 탭으로 열어 둔 경우) 바로 반영. 적고 있는 칸은 건드리지 않음
chrome.storage.onChanged.addListener(c => {
  if (c.refreshToken?.newValue) load();
  else if (c.repo && document.activeElement !== $("repo")) { $("repo").value = c.repo.newValue || ""; showRepo($("repo").value); recheck(); }
});

// 진도 한 줄 (푼 기록은 이 브라우저에만 있음)
chrome.storage.local.get({ solved: null }, ({ solved }) => { $("progress").textContent = KB.progress(solved); $("progress").hidden = !$("progress").textContent; });

// 연결 확인: 저장소를 읽어 쓰기 권한·토큰 만료일을 봄 → 문제를 푼 뒤가 아니라 지금 알려 줌. 늦게 온 옛 결과는 버림
async function recheck() {
  const repo = KB.normRepo(read("repo")), conn = $("conn"), no = ++checkNo;
  let token = read("token"), r;
  if (loggedIn) { // 로그인 토큰은 background 가 새로 받아 줌 (여기서 직접 받으면 올리기와 동시에 열쇠를 써서 하나가 끊길 수 있음)
    const got = await chrome.runtime.sendMessage({ type: "freshToken" }).catch(() => ({ error: "확장 프로그램을 다시 열어 주세요." }));
    if (got?.error) { token = ""; r = { ok: false, text: got.error }; } else token = got?.token || "";
  }
  if (no !== checkNo) return;
  loadRepos(token);
  if (r) { conn.hidden = false; conn.textContent = r.text; conn.classList.add("bad"); return; }
  conn.hidden = !token || !repo || !KB.isKey(token);
  if (conn.hidden) return;
  conn.classList.remove("bad");
  conn.textContent = "연결 확인 중…";
  try {
    if (loggedIn && !AUTH.has(await AUTH.repos(token), repo)) throw { text: AUTH.NOT_PICKED }; // 앱이 안 깔린 저장소
    const res = await gh(token, `repos/${repo}`);
    // 로그인 토큰은 8시간짜리지만 저절로 새로 받으니 만료 경고를 하지 않음
    const days = loggedIn ? null : KB.tokenDaysLeft(res.headers.get("github-authentication-token-expiration"));
    r = KB.connection({ status: res.status, push: res.ok && Boolean((await res.json()).permissions?.push), days });
  } catch (e) { r = { ok: false, text: e?.text || (e?.status && (loggedIn && AUTH.explain(e.status) || KB.explain("GitHub", e.status))) || "인터넷 연결을 확인해 주세요." }; }
  if (no !== checkNo) return;
  conn.textContent = r.text;
  conn.classList.toggle("bad", !r.ok || Boolean(r.warn));
}
// 저장소 칸 목록: 이 토큰으로 쓸 수 있는 저장소 (적지 않고 고르게). 실패하면 그냥 직접 적음
async function loadRepos(token) {
  if (!token || !KB.isKey(token) || token === reposFor) return;
  reposFor = token;
  try {
    // 로그인이면 앱을 깐 저장소만 (다른 저장소엔 못 씀), 직접 넣은 토큰이면 내가 쓸 수 있는 저장소
    const names = loggedIn ? await AUTH.repos(token)
      : await gh(token, "user/repos?per_page=100&sort=pushed").then(res => res.ok ? res.json() : []).then(list => list.filter(r => r.permissions?.push).map(r => r.full_name));
    $("repos").replaceChildren(...names.map(n => Object.assign(document.createElement("option"), { value: n })));
  } catch { reposFor = ""; }
}
const read = k => typeof fields[k] === "boolean" ? $(k).checked : k === "folder" ? $(k).value.trim().replace(/^\/+|\/+$/g, "") : $(k).value.trim();
// 스위치는 누르는 즉시 저장 ('저장하기'를 안 누르고 창을 닫아도 적용되게)
// 글자 칸도 적는 즉시 저장: 이 창은 다른 곳을 누르면 닫혀서, 토큰만 넣고 저장소 이름을 보러 가도 남아 있어야 함
for (const k in fields) {
  if (typeof fields[k] === "boolean") $(k).onchange = () => chrome.storage.local.set({ [k]: read(k) }, () => showStatus("저장했어요"));
  else $(k).oninput = () => {
    chrome.storage.local.set({ [k]: read(k) });
    if (k === "repo") showRepo(read(k));
    if (k === "token") AUTH.forget(); // 직접 넣은 토큰을 로그인 새로 받기가 덮어쓰지 않게
    if (k === "token" || k === "repo") { clearTimeout(typing); typing = setTimeout(recheck, 600); } // 다 적고 잠깐 멈추면 확인
  };
}
$("save").onclick = async () => {
  const cfg = {};
  for (const k in fields) cfg[k] = read(k);
  // 잘못 넣은 값은 지금 알려 줌 (올릴 때가 아니라)
  const problem =
    cfg.token && !KB.isKey(cfg.token) ? "토큰에 한글이나 빈칸이 섞였어요. 토큰만 다시 붙여 넣어 주세요." :
    cfg.repo && !KB.normRepo(cfg.repo) ? "저장소는 hong/codingTest처럼 적어 주세요." : "";
  if (problem) return showStatus(problem, true);
  if (cfg.repo) $("repo").value = cfg.repo = KB.normRepo(cfg.repo);
  if (loggedIn) delete cfg.token; // 로그인 토큰은 background 가 바꾸므로 설정 창에서는 쓰지 않음 (칸의 옛 값으로 새 토큰을 덮지 않게)
  const todo = !loggedIn && !cfg.token !== !cfg.repo && (cfg.token ? "저장소" : "GitHub 로그인(또는 토큰)"); // 하나만 넣어도 저장은 하고, 남은 것을 알려 줌
  chrome.storage.local.set(cfg, () => { showRepo(cfg.repo); showStatus(todo ? `저장했어요. ${todo}도 넣어야 올릴 수 있어요.` : "저장했어요", false, todo); recheck(); });
};
function showStatus(text, err, keep) {
  $("status").textContent = text;
  $("status").style.color = err ? "var(--red)" : "";
  if (!err && !keep) setTimeout(() => $("status").textContent = "", 2000);
};

// 접힌 칸을 열면 맨 아래로 내려서, 연 칸과 '저장하기'가 한 화면에 보이게 (팝업은 600px 까지)
document.querySelector("details").ontoggle = e => e.target.open && scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });

$("feedback").href = KB.feedbackUrl(chrome.runtime.getManifest().version, navigator.userAgent);

load(); // 맨 끝에서: 위의 함수·값이 모두 준비된 뒤에 저장값을 읽음
