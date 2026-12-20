// GitHub 기기 로그인 → 앱 설치(저장소 고르기) → 저장소 정하기. 이 탭이 열려 있는 동안만 돌고, 닫으면 그냥 멈춤
const $ = id => document.getElementById(id);
const show = id => { for (const s of document.querySelectorAll("section")) s.hidden = s.id !== id; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const api = async (token, path) => {
  const res = await fetch(`https://api.github.com/${path}`, { cache: "no-store", headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res.json();
};
let run = 0; // '처음부터 다시'를 누르면 앞의 기다림은 버림
const fail = text => { run++; $("fail-text").textContent = text; show("fail"); };

chrome.storage.local.get({ theme: "" }, ({ theme }) => { if (theme) document.documentElement.dataset.theme = theme; });

async function begin() {
  if (await chrome.permissions.contains({ origins: AUTH.ORIGINS })) return login();
  show("allow"); // 허락 창은 사람이 누른 순간에만 띄울 수 있음
}
$("allow-btn").onclick = async () => {
  if (await chrome.permissions.request({ origins: AUTH.ORIGINS })) login();
  else fail("허락하지 않으면 GitHub 로그인을 할 수 없어요. 설정 창에서 토큰을 직접 넣어도 돼요.");
};
$("retry-btn").onclick = begin;

async function login() {
  const me = ++run;
  let dev;
  try { dev = await AUTH.post("login/device/code", {}); } catch { return fail("GitHub에 연결하지 못했어요. 인터넷 연결을 확인해 주세요."); }
  $("user-code").textContent = dev.user_code;
  $("open-btn").onclick = async () => {
    await navigator.clipboard.writeText(dev.user_code).catch(() => {}); // 못 해도 화면의 코드를 보고 적으면 됨
    chrome.tabs.create({ url: dev.verification_uri });
  };
  show("code");
  // GitHub 가 정한 간격으로 물어봄. slow_down 이면 5초 늘림. 15분이 지나면 코드가 끝남
  let wait = (dev.interval || 5) * 1000;
  const until = Date.now() + (dev.expires_in || 900) * 1000;
  while (me === run) {
    await sleep(wait);
    if (me !== run) return;
    if (Date.now() > until) return fail("코드 시간(15분)이 지났어요. 다시 시작해 주세요.");
    let json;
    try { json = await AUTH.post("login/oauth/access_token", { device_code: dev.device_code, grant_type: "urn:ietf:params:oauth:grant-type:device_code" }); } catch { continue; } // 잠깐 끊긴 것은 다음에 다시
    if (json.access_token) {
      await chrome.storage.local.set(AUTH.fields(json));
      return pickRepo(me, json.access_token);
    }
    if (json.error === "slow_down") wait += 5000;
    else if (json.error === "access_denied") return fail("GitHub에서 취소했어요. 다시 하려면 아래 버튼을 눌러 주세요.");
    else if (json.error === "expired_token") return fail("코드 시간(15분)이 지났어요. 다시 시작해 주세요.");
    else if (json.error !== "authorization_pending") return fail(`GitHub 로그인 오류: ${json.error_description || json.error}`);
  }
}

// 앱이 깔린 저장소 목록. 없으면 설치 화면으로 보내고, 생길 때까지(최대 10분) 기다림
async function repos(token) {
  const { installations } = await api(token, "user/installations");
  const lists = await Promise.all(installations.map(i => api(token, `user/installations/${i.id}/repositories?per_page=100`)));
  return lists.flatMap(l => l.repositories.map(r => r.full_name));
}
async function pickRepo(me, token) {
  let list = await repos(token).catch(() => []);
  if (!list.length) {
    $("install-btn").onclick = () => chrome.tabs.create({ url: AUTH.INSTALL_URL });
    show("install");
    for (const until = Date.now() + 600000; !list.length; list = await repos(token).catch(() => [])) {
      if (me !== run) return;
      if (Date.now() > until) return fail("저장소 고르기를 기다리다 멈췄어요. 다시 시작해 주세요.");
      await sleep(3000);
    }
  }
  const { repo } = await chrome.storage.local.get({ repo: "" });
  const now = KB.normRepo(repo); // 주소째 저장된 옛 값도 받아 줌
  if (list.includes(now)) return finish(now);
  if (list.length === 1) return finish(list[0]);
  $("repo-list").replaceChildren(...list.map(r => new Option(r, r)));
  $("pick-btn").onclick = () => finish($("repo-list").value);
  show("pick");
}
async function finish(repo) {
  await chrome.storage.local.set({ repo });
  $("done-text").textContent = `연결됐어요 · ${repo}`;
  show("done");
}

begin();
