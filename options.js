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

chrome.storage.local.get(fields, cfg => {
  showRepo(cfg.repo);
  for (const k in fields) $(k)[typeof fields[k] === "boolean" ? "checked" : "value"] = cfg[k];
});
const read = k => typeof fields[k] === "boolean" ? $(k).checked : k === "folder" ? $(k).value.trim().replace(/^\/+|\/+$/g, "") : $(k).value.trim();
// 스위치는 누르는 즉시 저장 ('저장하기'를 안 누르고 창을 닫아도 적용되게)
// 글자 칸도 적는 즉시 저장: 이 창은 다른 곳을 누르면 닫혀서, 토큰만 넣고 저장소 이름을 보러 가도 남아 있어야 함
for (const k in fields) {
  if (typeof fields[k] === "boolean") $(k).onchange = () => chrome.storage.local.set({ [k]: read(k) }, () => showStatus("저장했어요"));
  else $(k).oninput = () => { chrome.storage.local.set({ [k]: read(k) }); if (k === "repo") showRepo(read(k)); };
}
$("save").onclick = () => {
  const cfg = {};
  for (const k in fields) cfg[k] = read(k);
  // 잘못 넣은 값은 지금 알려 줌 (올릴 때가 아니라)
  const problem =
    cfg.token && !KB.isKey(cfg.token) ? "토큰에 한글이나 빈칸이 섞였어요. 토큰만 다시 붙여 넣어 주세요." :
    cfg.repo && !KB.normRepo(cfg.repo) ? "저장소는 hong/codingTest처럼 적어 주세요." : "";
  if (problem) return showStatus(problem, true);
  if (cfg.repo) $("repo").value = cfg.repo = KB.normRepo(cfg.repo);
  const todo = !cfg.token !== !cfg.repo && (cfg.token ? "저장소" : "GitHub 토큰"); // 하나만 넣어도 저장은 하고, 남은 것을 알려 줌
  chrome.storage.local.set(cfg, () => { showRepo(cfg.repo); showStatus(todo ? `저장했어요. ${todo}도 넣어야 올릴 수 있어요.` : "저장했어요", false, todo); });
};
function showStatus(text, err, keep) {
  $("status").textContent = text;
  $("status").style.color = err ? "var(--red)" : "";
  if (!err && !keep) setTimeout(() => $("status").textContent = "", 2000);
};

// 접힌 칸을 열면 맨 아래로 내려서, 연 칸과 '저장하기'가 한 화면에 보이게 (팝업은 600px 까지)
document.querySelector("details").ontoggle = e => e.target.open && scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });

$("feedback").href = KB.feedbackUrl(chrome.runtime.getManifest().version, navigator.userAgent);
