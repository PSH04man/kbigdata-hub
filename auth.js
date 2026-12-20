// GitHub 로그인 (GitHub App 'K-BigData Hub'의 기기 로그인). background.js · options.js · login.js 가 같이 씀
// 토큰은 8시간마다 바뀌고, 새로 받는 열쇠(refresh)는 6개월. 비밀 키가 필요 없어서 확장 안에서 다 됨 (2026-12-20 실제 확인)
// github.com 은 CORS 를 안 열어 줘서, 로그인할 때 선택 권한(https://github.com/*)을 받아야 부를 수 있음
const AUTH = {
  CLIENT_ID: "Iv23liJv0g7iku6TVQIE", // 공개 값 (비밀 키 아님)
  INSTALL_URL: "https://github.com/apps/k-bigdata-hub/installations/new", // 앱이 쓸 저장소 고르기
  ORIGINS: ["https://github.com/*"],
  KEYS: ["token", "refreshToken", "tokenExpires", "refreshExpires"],
  async post(path, body) {
    const res = await fetch(`https://github.com/${path}`, {
      method: "POST", cache: "no-store",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: AUTH.CLIENT_ID, ...body }),
    });
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    return res.json();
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
  // 새로 받으면 옛 열쇠는 못 쓰게 되므로, 한 창 안에서는 한 번만 돌게 묶고, 다른 창이 먼저 받았으면 그 값을 씀
  async fresh(now = Date.now()) {
    const cfg = await chrome.storage.local.get({ token: "", refreshToken: "", tokenExpires: 0 });
    if (!cfg.refreshToken || now < cfg.tokenExpires - 300000) return cfg.token;
    AUTH.busy ||= (async () => {
      try {
        const json = await AUTH.post("login/oauth/access_token", { grant_type: "refresh_token", refresh_token: cfg.refreshToken });
        if (!json.access_token) {
          const now2 = await chrome.storage.local.get({ token: "", tokenExpires: 0 });
          if (now2.token !== cfg.token && Date.now() < now2.tokenExpires - 300000) return now2.token; // 다른 창이 먼저 새로 받음
          throw Object.assign(new Error("GitHub 로그인이 끝났어요. 설정에서 다시 로그인해 주세요."), { setup: true });
        }
        const next = AUTH.fields(json);
        await chrome.storage.local.set(next);
        return next.token;
      } finally { AUTH.busy = null; }
    })();
    return AUTH.busy;
  },
  // 앱이 깔린 저장소 목록. 로그인 토큰은 여기 있는 저장소에만 쓸 수 있음
  // (GET /repos/<저장소> 의 permissions.push 는 사람의 권한이라, 앱이 안 깔린 저장소도 true 로 나옴 — 2026-12-21 실제 확인)
  async repos(token) {
    const get = async path => {
      const res = await fetch(`https://api.github.com/${path}`, { cache: "no-store", headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } });
      if (!res.ok) throw new Error(`GitHub ${res.status}`);
      return res.json();
    };
    const { installations } = await get("user/installations");
    const lists = await Promise.all(installations.map(i => get(`user/installations/${i.id}/repositories?per_page=100`)));
    return lists.flatMap(l => l.repositories.map(r => r.full_name));
  },
  NOT_PICKED: "이 저장소는 아직 앱에 고르지 않았어요. 설정의 '저장소 바꾸기'에서 이 저장소를 추가해 주세요.",
  // 직접 토큰을 넣으면 로그인 값은 지움 (안 지우면 다음 새로 받기가 직접 넣은 토큰을 덮어씀)
  forget: () => chrome.storage.local.set({ refreshToken: "", tokenExpires: 0, refreshExpires: 0 }),
};
globalThis.AUTH = AUTH;
