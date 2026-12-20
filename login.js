// GitHub 기기 로그인 → 앱 설치(저장소 고르기) → 저장소 정하기. 이 탭이 열려 있는 동안 돌고,
// 도중 상태(코드·받은 토큰)는 chrome.storage.session(메모리, 브라우저를 끄면 사라짐)에 둠 → 탭을 닫았다 다시 열면 그 자리부터 이어 감
// 새 토큰은 저장소가 정해질 때(finish) 한 번에 저장: 중간에 그만둬도 전에 쓰던 토큰·저장소가 그대로 남음
const $ = id => document.getElementById(id);
const show = id => { for (const s of document.querySelectorAll("section")) s.hidden = s.id !== id; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let run = 0; // '처음부터 다시'를 누르면 앞의 기다림은 버림
const STEP = "kbhubLogin";
const saveStep = v => chrome.storage.session.set({ [STEP]: v });
const loadStep = async () => (await chrome.storage.session.get(STEP))[STEP] || null;
const clearStep = () => chrome.storage.session.remove(STEP);
const fail = text => { run++; clearStep(); $("fail-text").textContent = text; show("fail"); };

chrome.storage.local.get({ theme: "" }, ({ theme }) => { if (theme) document.documentElement.dataset.theme = theme; });

async function begin() {
  if (!(await chrome.permissions.contains({ origins: AUTH.ORIGINS }))) return show("allow"); // 허락 창은 사람이 누른 순간에만 띄울 수 있음
  // 탭을 닫았다 다시 연 경우: 승인까지 끝났으면 저장소 고르기부터, 코드만 받았으면 같은 코드로 기다리기부터
  const step = await loadStep();
  if (step?.pending && Date.now() < step.pending.tokenExpires - 300000) return pickRepo(++run, step.pending.token, step.pending);
  if (step?.dev && Date.now() < step.dev.until - 30000) return login(step.dev);
  // 이미 로그인돼 있으면 코드 없이 바로 저장소 고르기로 (앱 설치를 덜 끝낸 경우)
  const { refreshToken } = await chrome.storage.local.get({ refreshToken: "" });
  const got = refreshToken ? await chrome.runtime.sendMessage({ type: "freshToken" }).catch(() => null) : null; // 새로 받기는 background 만
  return got?.token ? pickRepo(++run, got.token, null) : login();
}
$("allow-btn").onclick = async () => {
  if (await chrome.permissions.request({ origins: AUTH.ORIGINS })) login();
  else fail("허락하지 않으면 GitHub 로그인을 할 수 없어요. 설정 창에서 토큰을 직접 넣어도 돼요.");
};
$("retry-btn").onclick = async () => { await clearStep(); begin(); };

// resume: 탭을 닫기 전에 받아 둔 코드 (15분 안이면 같은 코드로 계속 기다림)
async function login(resume) {
  const me = ++run;
  let dev = resume;
  if (!dev) {
    try { dev = await AUTH.post("login/device/code", {}); } catch { return fail("GitHub에 연결하지 못했어요. 인터넷 연결을 확인해 주세요."); }
    if (!dev.user_code) return fail(`GitHub 로그인 오류: ${dev.error_description || dev.error || "코드를 받지 못했어요"}`);
    dev.until = Date.now() + (dev.expires_in || 900) * 1000;
    await saveStep({ dev });
  }
  $("user-code").textContent = dev.user_code;
  $("open-btn").onclick = async () => {
    await navigator.clipboard.writeText(dev.user_code).catch(() => {}); // 못 해도 화면의 코드를 보고 적으면 됨
    chrome.tabs.create({ url: dev.verification_uri });
  };
  show("code");
  // GitHub 가 정한 간격으로 물어봄. slow_down 이면 5초 늘림. 15분이 지나면 코드가 끝남
  let wait = (dev.interval || 5) * 1000;
  const { until } = dev;
  while (me === run) {
    await sleep(wait);
    if (me !== run) return;
    if (Date.now() > until) return fail("코드 시간(15분)이 지났어요. 다시 시작해 주세요.");
    let json;
    try { json = await AUTH.post("login/oauth/access_token", { device_code: dev.device_code, grant_type: "urn:ietf:params:oauth:grant-type:device_code" }); }
    catch (e) { if (e.setup) return fail(e.message); continue; } // 잠깐 끊긴 것은 다음에 다시
    if (json.access_token) { // 저장은 저장소가 정해질 때. 그 전에 탭을 닫아도 이어 가게 도중 상태에만 둠
      const pending = AUTH.fields(json);
      await saveStep({ pending });
      return pickRepo(me, json.access_token, pending);
    }
    if (json.error === "slow_down") wait += 5000;
    else if (json.error === "access_denied") return fail("GitHub에서 취소했어요. 다시 하려면 아래 버튼을 눌러 주세요.");
    else if (json.error === "expired_token") return fail("코드 시간(15분)이 지났어요. 다시 시작해 주세요.");
    else if (json.error !== "authorization_pending") return fail(`GitHub 로그인 오류: ${json.error_description || json.error}`);
  }
}

// 앱이 깔린 저장소가 없으면 설치 화면으로 보내고, 생길 때까지(최대 10분) 기다림
const repos = token => AUTH.repos(token);
// pending: 방금 받은 토큰 값(아직 저장 안 함). null 이면 이미 로그인돼 있던 것
async function pickRepo(me, token, pending) {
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
  if (me !== run) return;
  const { repo } = await chrome.storage.local.get({ repo: "" });
  const now = KB.normRepo(repo); // 주소째 저장된 옛 값도 받아 줌
  const same = now && list.find(r => r.toLowerCase() === now.toLowerCase());
  if (same) return finish(same, pending);
  if (list.length === 1 && !now) return finish(list[0], pending); // 정해 둔 저장소가 없을 때만 저절로 (있는데 다르면 말없이 바꾸지 않고 물어봄)
  $("repo-list").replaceChildren(...list.map(r => new Option(r, r)));
  $("pick-note").textContent = now ? `지금 설정된 ${now}에는 앱이 없어요. 목록에서 고르거나, 그 저장소를 추가해 주세요.` : "";
  $("add-btn").onclick = e => { e.preventDefault(); chrome.tabs.create({ url: AUTH.INSTALL_URL }); };
  $("pick-btn").onclick = () => finish($("repo-list").value, pending);
  show("pick");
  // 저장소를 추가하고 돌아오면 목록을 다시 읽음
  for (let seen = list.length; me === run && !$("pick").hidden; ) {
    await sleep(3000);
    const next = await repos(token).catch(() => null);
    if (next && next.length !== seen && me === run) return pickRepo(me, token, pending);
  }
}
async function finish(repo, pending) {
  await chrome.storage.local.set({ ...(pending || {}), repo }); // 토큰과 저장소를 한 번에
  await clearStep();
  $("done-text").textContent = `연결됐어요 · ${repo}`;
  show("done");
}

begin();
