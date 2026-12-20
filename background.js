importScripts("lib.js", "auth.js");

// 처음 설치하면 안내 사이트를 한 번 엶 (업데이트 때는 열지 않음). tabs.create 는 권한이 필요 없음
const GUIDE = "https://psh04man.github.io/kbigdata-hub-site/?installed=1";
// 확장을 지우면 크롬이 여는 익명 설문(안내 사이트의 goodbye.html, 답은 구글 폼으로).
// 푼 문제 비트맵·첫/마지막 날짜만 '#' 뒤(서버로 전송 안 됨)에 붙여 마무리 요약에 씀
const GOODBYE = "https://psh04man.github.io/kbigdata-hub-site/goodbye.html";
async function syncUninstallUrl(solved) {
  const data = solved !== undefined ? solved : (await chrome.storage.local.get({ solved: null })).solved;
  chrome.runtime.setUninstallURL(KB.uninstallUrl(GOODBYE, data, chrome.runtime.getManifest().version));
}
chrome.runtime.onInstalled.addListener(({ reason }) => {
  syncUninstallUrl(); // 업데이트 때 기존 푼 기록 해시가 지워지지 않게 저장된 값으로 설정
  if (reason === "install") chrome.tabs.create({ url: GUIDE });
  chrome.contextMenus.create({ id: "feedback", title: "개발자에게 의견 보내기", contexts: ["action"] }); // 아이콘 우클릭 메뉴 (크롬이 기억해서 설치·업데이트 때만 만듦)
  chrome.contextMenus.create({ id: "version", title: "버전 " + chrome.runtime.getManifest().version, contexts: ["action"], enabled: false }); // 누를 수 없는 회색 줄: 지금 깔린 버전
});
chrome.contextMenus.onClicked.addListener(({ menuItemId }) => {
  if (menuItemId === "feedback") chrome.tabs.create({ url: KB.feedbackUrl(chrome.runtime.getManifest().version, navigator.userAgent) });
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  // 설정 창(확장 화면)은 로그인 토큰을 여기서 받아 감: 열쇠로 새로 받는 일은 이 워커 한 곳에서만 (동시에 쓰면 하나가 끊김)
  if (sender.url?.startsWith(chrome.runtime.getURL("")) && msg.type === "freshToken") {
    AUTH.fresh().then(token => reply({ token }), err => reply({ error: err.message }));
    return true;
  }
  // 그 밖에는 이 확장의 포털 탭(content.js)에서 온 것만 받음. 다른 곳이면 토큰을 쓰는 일은 하지 않음
  if (sender.origin !== "https://portal.k-bigdata.kr") return;
  if (msg.type === "existingNames") { // 다른 PC에서 올린 것까지, 이 문제의 풀이 파일 이름. same: 지금 코드와 똑같은 파일
    existing(msg).then(reply, async err => { err = await forLogin(err); reply({ names: [], setup: err.setup && err.message }); });
    return true;
  }
  if (msg.type === "openOptions") return void chrome.tabs.create({ url: chrome.runtime.getURL("options.html") }); // 옵션 메뉴는 두지 않음(아이콘 창과 겹침) → 설정 화면을 탭으로 엶
  upload(msg).then(done => reply({ ok: true, ...done }), async err => reply({ ok: false, error: KB.friendly((await forLogin(err)).message) }));
  return true; // 비동기 응답
});

// 로그인 토큰이면 GitHub 401·403·404 를 로그인에 맞는 말로 ('토큰을 새로 넣어 주세요'는 토큰 칸이 숨겨져 있어 틀린 안내)
async function forLogin(err) {
  const status = +(/^GitHub (\d{3}):/.exec(err.message)?.[1]);
  const { refreshToken } = await chrome.storage.local.get({ refreshToken: "" });
  const text = refreshToken && status && AUTH.explain(status);
  return text ? need(text) : err;
}

const branches = {}; // 저장소별 기본 브랜치 (한 번만 물어봄)
const picked = {}; // 앱을 깐 것을 확인한 저장소 → 확인한 시각 (로그인 토큰, 1분 동안만 믿음: 그사이 앱을 지울 수 있음)
const need = text => Object.assign(new Error(text), { setup: true }); // 설정 창에서 고칠 수 있는 오류

async function existing({ code, ...msg }) {
  const cfg = await config(), dir = problemDir(cfg, msg), list = await filesIn(cfg, dir, msg.ext);
  let same = null;
  for (const f of list) if (f.sha === await KB.blobSha(msg.ext === "java" ? KB.renameClass(code, f.name) : code)) {
    const path = `${dir}/${f.name}.${msg.ext}`;
    same = { path, url: KB.webUrl(cfg.repo, cfg.branch, path) };
  }
  return { names: list.map(f => f.name), same };
}

async function config() {
  const cfg = await chrome.storage.local.get({ token: "", refreshToken: "", repo: "", branch: "", folder: KB.FOLDER });
  if (!cfg.token) throw need("GitHub에 로그인하고 저장소를 골라 주세요.");
  cfg.token = await AUTH.fresh(); // 로그인 토큰이면 끝나기 전에 새로 받음
  if (!KB.isKey(cfg.token)) throw need("토큰에 한글이나 빈칸이 섞였어요. 설정에서 토큰만 다시 붙여 넣어 주세요.");
  cfg.repo = KB.normRepo(cfg.repo); // 예전에 주소째 저장한 값도 받아 줌
  if (!cfg.repo) throw need("설정에서 저장소를 hong/codingTest처럼 적어 주세요.");
  // 로그인 토큰은 앱을 깐 저장소에만 쓸 수 있음 → 저장소를 읽기 전에 먼저 확인 (안 깐 비공개 저장소는 404 라 엉뚱한 안내가 나감)
  if (cfg.refreshToken && !(Date.now() - (picked[cfg.repo.toLowerCase()] || 0) < 60000)) {
    const list = await AUTH.repos(cfg.token).catch(e => { if (e.status === 401) throw need(AUTH.RELOGIN); throw e; }); // 목록을 못 읽으면 통과시키지 않음
    if (!AUTH.has(list, cfg.repo)) throw need(AUTH.NOT_PICKED);
    picked[cfg.repo.toLowerCase()] = Date.now();
  }
  if (!cfg.branch && !branches[cfg.repo]) {
    const res = await api(cfg, "");
    // 토큰이 틀렸거나 저장소를 못 찾으면 이름을 적기 전에 '설정이 필요해요'로 알림
    if ([401, 403, 404].includes(res.status)) throw need(KB.explain("GitHub", res.status));
    branches[cfg.repo] = (await ok(res)).default_branch;
  }
  cfg.branch ||= branches[cfg.repo];
  return cfg;
}

// 문제마다 폴더 하나라 다른 문제와 이름이 안 겹침
const problemDir = (cfg, { id, title, ext }) => `${KB.folderFor(cfg.folder, id, ext)}/${KB.dirName(id, title)}`;

// 문제 폴더에 이미 있는 풀이 파일들 (확장자 뗀 이름과 sha). 번호순이라 마지막이 가장 최근 풀이
// shortcut: 직접 지은 이름이 섞이면 '마지막'은 이름순일 뿐, 날짜순이 필요해지면 커밋 기록을 읽을 것
async function filesIn(cfg, dir, ext) {
  const res = await gh(cfg, dir);
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(KB.explain("GitHub", res.status));
  const list = await res.json();
  return (Array.isArray(list) ? list : []).filter(f => f.type === "file" && f.name.endsWith("." + ext))
    .map(f => ({ name: f.name.slice(0, -ext.length - 1), sha: f.sha }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

// replace: 덮어쓸 파일 이름. 없으면 새 파일로 추가 (있는 파일은 건드리지 않음)
async function upload({ id, title, code, url, name, ext, problem, replace }) {
  const cfg = await config();
  const dir = problemDir(cfg, { id, title, ext });
  const found = await filesIn(cfg, dir, ext);
  const names = found.map(f => f.name);
  const old = names.includes(replace) ? replace : null;
  name = KB.fileName(name, ext) || old || KB.idName(id, ext); // 사람이 적은 이름이 우선
  if (KB.clash(name, old, names)) throw new Error(`${name}.${ext}라는 다른 풀이가 이미 있어요. 다른 이름으로 올려 주세요.`);
  const text = n => ext === "java" ? KB.renameClass(code, n) : code;
  const done = (path, note) => ({ path, note, url: KB.webUrl(cfg.repo, cfg.branch, path) });
  if (!old) {
    for (const f of found) if (f.sha === await KB.blobSha(text(f.name))) return done(`${dir}/${f.name}.${ext}`, "같은 코드가 이미 있어서 올리지 않았어요");
    name = KB.freeName(name, names);
  }
  // 덮어쓰며 새 이름을 주면 예전 파일은 지움
  const drop = old && old !== name ? old : null;
  const message = `${id} ${title} (${name})\n\n${url}`;
  const date = new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD (내 PC 시간대)

  const path = `${dir}/${name}.${ext}`;
  const all = [...new Set([...names.filter(n => n !== drop), name])];
  const files = { [`${dir}/README.md`]: KB.readme({ id, title, url, name, date, ext, problem, names: all }), [path]: text(name) };
  if (drop) files[`${dir}/${drop}.${ext}`] = null;
  const same = (await commit(cfg, files, message)) === false;
  await rememberSolved(id, date);
  return done(path, same ? "바뀐 내용이 없어서 올리지 않았어요" : "");
}

// 푼 문제 번호·날짜만 브라우저에 남겨 삭제 시 마무리 화면에 표시 (코드·저장소 정보는 저장 안 함)
async function rememberSolved(id, date) {
  try {
    const prev = (await chrome.storage.local.get({ solved: null })).solved;
    const next = KB.recordSolved(prev, id, date);
    if (!next) return;
    await chrome.storage.local.set({ solved: next });
    await syncUninstallUrl(next);
  } catch {}
}

// 여러 파일을 커밋 하나로 올리기 (Git Data API). 빈 저장소는 이 API가 안 돼서 파일별로 올림
async function commit(cfg, files, message) {
  const head = await api(cfg, `commits/${cfg.branch}`); // 마지막 커밋과 트리를 한 번에
  if ([404, 409, 422].includes(head.status)) { // 409: 빈 저장소, 404·422: 브랜치 없음
    for (const [path, text] of Object.entries(files)) if (text !== null) await put(cfg, path, text, message, head.status === 409);
    return;
  }
  const { sha: parent, commit: { tree: { sha: baseTree } } } = await ok(head);
  const tree = await ok(await api(cfg, "git/trees", { method: "POST", body: JSON.stringify({
    base_tree: baseTree, tree: Object.entries(files).map(([path, content]) => ({ path, mode: "100644", type: "blob", ...(content === null ? { sha: null } : { content }) })),
  }) }));
  if (tree.sha === baseTree) return false; // 파일 내용이 지금과 똑같으면 빈 커밋을 만들지 않음
  const made = await ok(await api(cfg, "git/commits", { method: "POST", body: JSON.stringify({ message, tree: tree.sha, parents: [parent] }) }));
  const moved = await api(cfg, `git/refs/heads/${cfg.branch}`, { method: "PATCH", body: JSON.stringify({ sha: made.sha }) });
  if (moved.status === 422) throw new Error(KB.explain("GitHub", 409)); // 그사이 다른 커밋이 올라옴 → 다시 누르면 됨
  await ok(moved);
}

// 파일 하나 올리기 (있으면 덮어쓰기). empty: 빈 저장소면 브랜치를 안 적어야 첫 커밋이 만들어짐
async function put(cfg, path, text, message, empty) {
  const found = empty ? null : await gh(cfg, path);
  const existing = found && found.status !== 404 ? await ok(found) : null;
  const body = { message, content: KB.base64(text) };
  if (!empty) body.branch = cfg.branch;
  if (existing) body.sha = existing.sha; // 같은 문제 다시 풀면 덮어쓰기
  await ok(await gh(cfg, path, { method: "PUT", body: JSON.stringify(body) }));
}

async function ok(res) {
  if (!res.ok) throw new Error(KB.explain("GitHub", res.status));
  return res.json();
}

function api(cfg, path, init = {}) {
  return fetch(`https://api.github.com/repos/${cfg.repo}${path && "/" + path}`, {
    cache: "no-store", // 캐시된 예전 커밋 sha 를 쓰면 연달아 올릴 때 409
    ...init,
    headers: { Authorization: `Bearer ${cfg.token}`, Accept: "application/vnd.github+json" },
  });
}

const gh = (cfg, path, init) => api(cfg, `contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${cfg.branch}`, init);
