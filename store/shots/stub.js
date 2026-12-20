// 스크린샷용 가짜 chrome: 확장 밖(파일로 연 페이지)에서 진짜 content.js·options.html 을 띄우려고 씀
// window.SHOT_STATE = 저장값, window.SHOT_ROOT = 확장 폴더 경로(글꼴 주소용)
const STATE = window.SHOT_STATE || {};
window.HAD = null; window.RES = null;
window.chrome = {
  storage: { local: {
    get(d, cb) { const r = typeof d === "string" ? {} : { ...d }; for (const k in r) if (k in STATE) r[k] = STATE[k]; return cb ? cb(r) : Promise.resolve(r); },
    set(o, cb) { Object.assign(STATE, o); cb && cb(); return Promise.resolve(); } },
    onChanged: { addListener() {} } },
  tabs: { create() {} },
  permissions: { contains: async () => true },
  runtime: { id: "x", lastError: null, getManifest: () => ({ version: "" }), getURL: p => (window.SHOT_ROOT || "") + p,
    sendMessage(msg, cb) { const r = msg.type === "freshToken" ? { token: STATE.token } : msg.type === "existingNames" ? (window.HAD || { names: [] }) : (window.RES || { ok: true }); if (cb) cb(r); return Promise.resolve(r); } },
};
// 찍을 때 움직임이 중간에 잡히지 않게
document.head.append(Object.assign(document.createElement("style"), { textContent: "*,*::after{transition:none!important;animation:none!important}" }));
// 설정 창의 연결 확인용 가짜 GitHub (window.SHOT_REPOS = 앱을 깐 저장소). 실제 GitHub 에 접속하지 않음
if (window.SHOT_REPOS) {
  const json = b => Promise.resolve(new Response(JSON.stringify(b), { status: 200, headers: { "content-type": "application/json" } }));
  window.fetch = async url => {
    url = String(url);
    if (url.includes("/user/installations/")) return json({ repositories: window.SHOT_REPOS.map(full_name => ({ full_name })) });
    if (url.includes("/user/installations")) return json({ installations: [{ id: 1 }] });
    return json({ permissions: { push: true } });
  };
}
