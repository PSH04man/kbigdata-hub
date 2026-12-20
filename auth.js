// GitHub 로그인 (GitHub App 'K-BigData Hub'의 기기 로그인). background.js · options.js · login.js 가 같이 씀
// 토큰은 8시간마다 바뀌고, 새로 받는 열쇠(refresh)는 6개월. 비밀 키가 필요 없어서 확장 안에서 다 됨 (2026-12-20 실제 확인)
// github.com 은 CORS 를 안 열어 줘서, 로그인할 때 선택 권한(https://github.com/login/*)을 받아야 부를 수 있음
// 토큰을 새로 받는 일은 background(서비스 워커)만 함. 설정 창은 메시지 {type:"freshToken"} 으로 받아 감 (여러 창이 동시에 열쇠를 쓰지 않게)
const AUTH = {
  CLIENT_ID: "Iv23liJv0g7iku6TVQIE", // 공개 값 (비밀 키 아님)
  INSTALL_URL: "https://github.com/apps/k-bigdata-hub/installations/new", // 앱이 쓸 저장소 고르기
  ORIGINS: ["https://github.com/login/*"], // 로그인 코드·토큰 주소만 (그 밖의 github.com 페이지는 건드리지 않음)
  RELOGIN: "GitHub 로그인이 끝났어요. 설정에서 'GitHub로 로그인'을 다시 눌러 주세요.",
  NOT_PICKED: "이 저장소는 아직 앱에 고르지 않았어요. 설정의 '저장소 바꾸기'에서 이 저장소를 추가해 주세요.",
  setup: text => Object.assign(new Error(text), { setup: true }), // 설정 창에서 고칠 수 있는 오류
  // github.com 로그인 주소. 오류도 본문의 error 로 오므로 상태 코드와 상관없이 본문을 돌려줌
  // github.com 권한이 꺼졌으면(사용자가 뺌) fetch 가 실패 → 인터넷 문제가 아니라 '다시 로그인'으로
  async post(path, body) {
    let res;
    try {
      res = await fetch(`https://github.com/${path}`, {
        method: "POST", cache: "no-store",
        headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: AUTH.CLIENT_ID, ...body }),
      });
    } catch (e) {
      if (globalThis.chrome?.permissions && !(await chrome.permissions.contains({ origins: AUTH.ORIGINS }))) throw AUTH.setup(AUTH.RELOGIN);
      throw e;
    }
    const json = await res.json().catch(() => null);
    if (!json) throw new Error(`GitHub ${res.status}`);
    return json;
  },
  // 토큰 응답 → 저장할 값 (만료 시각은 밀리초)
  fields(json, now = Date.now()) {
    return {
      token: json.access_token,
      refreshToken: json.refresh_token || "",
      tokenExpires: json.expires_in ? now + json.expires_in * 1000 : 0,
      refreshExpires: json.refresh_token_expires_in ? now + json.refresh_token_expires_in * 1000 : 0,
    };
  },
  // 올리기 전에 부름: 로그인 토큰이 5분 안에 끝나면 새로 받음. 직접 넣은 토큰(refreshToken 없음)은 그대로
  // 열쇠는 한 번 쓰면 끝나므로 한 번에 하나만. 받은 뒤 저장할 때 열쇠가 그사이 바뀌었으면(로그아웃·다시 로그인) 덮어쓰지 않음
  async fresh(now = Date.now()) {
    const cfg = await chrome.storage.local.get({ token: "", refreshToken: "", tokenExpires: 0 });
    if (!cfg.refreshToken || now < cfg.tokenExpires - 300000) return cfg.token;
    AUTH.busy ||= (async () => {
      try {
        const json = await AUTH.post("login/oauth/access_token", { grant_type: "refresh_token", refresh_token: cfg.refreshToken });
        const after = await chrome.storage.local.get({ token: "", refreshToken: "", tokenExpires: 0 });
        if (after.refreshToken !== cfg.refreshToken) { // 그사이 로그아웃했거나 다시 로그인함 → 그쪽 값을 따름
          if (after.refreshToken && Date.now() < after.tokenExpires - 300000) return after.token;
          throw AUTH.setup(AUTH.RELOGIN);
        }
        if (!json.access_token) throw AUTH.setup(AUTH.RELOGIN);
        const next = AUTH.fields(json);
        await chrome.storage.local.set(next);
        return next.token;
      } finally { AUTH.busy = null; }
    })();
    return AUTH.busy;
  },
  // 앱이 깔린 저장소 목록 (모든 쪽을 다 읽음). 로그인 토큰은 여기 있는 저장소에만 쓸 수 있음
  // (GET /repos/<저장소> 의 permissions.push 는 사람의 권한이라, 앱이 안 깔린 저장소도 true 로 나옴 — 2026-12-21 실제 확인)
  async repos(token) {
    const all = async (path, key) => {
      const out = [];
      for (let page = 1; ; page++) {
        const res = await fetch(`https://api.github.com/${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`, { cache: "no-store", headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } });
        if (!res.ok) throw Object.assign(new Error(`GitHub ${res.status}`), { status: res.status });
        const items = (await res.json())[key] || [];
        out.push(...items);
        if (items.length < 100 || !/rel="next"/.test(res.headers.get("link") || "")) return out;
      }
    };
    const installations = await all("user/installations", "installations");
    const lists = await Promise.all(installations.map(i => all(`user/installations/${i.id}/repositories`, "repositories")));
    return lists.flat().map(r => r.full_name);
  },
  has: (list, repo) => list.some(r => r.toLowerCase() === String(repo).toLowerCase()), // GitHub 저장소 이름은 대소문자를 안 가림
  // 로그인 토큰일 때 GitHub 오류를 로그인에 맞는 말로 (토큰 칸이 숨겨져 있으니 '토큰을 새로 넣어 주세요'는 틀린 안내)
  explain(status) {
    return status === 401 ? AUTH.RELOGIN : status === 403 || status === 404 ? AUTH.NOT_PICKED : null;
  },
  // 직접 토큰을 넣으면 로그인 값은 지움 (안 지우면 다음 새로 받기가 직접 넣은 토큰을 덮어씀)
  forget: () => chrome.storage.local.set({ refreshToken: "", tokenExpires: 0, refreshExpires: 0 }),
};
globalThis.AUTH = AUTH;
