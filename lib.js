// 순수 함수만 모음 (background.js 와 test.js 가 같이 씀)
const KB = {
  // 사람이 적은 파일 이름: 바꾸지 않고 그대로 쓰거나(확장자만 뗌) 안 되면 null. 자바는 클래스 이름이라 - 불가
  fileName(text, ext = "java") {
    const name = String(text || "").trim().replace(new RegExp(`\\.${ext}$`, "i"), "");
    const ok = ext === "java" ? /^[\p{L}_][\p{L}\p{N}_]{0,59}$/u : /^[\p{L}_][\p{L}\p{N}_-]{0,59}$/u;
    return ok.test(name) ? name : null;
  },
  // 네트워크 오류 같은 영어 메시지를 한국어로
  friendly(message) {
    return /failed to fetch|networkerror|load failed/i.test(message) ? "인터넷 연결이 끊겼어요. 연결한 뒤 '다시 올리기'를 눌러 주세요." : message;
  },
  // API 오류 코드 → 한국어 설명
  explain(service, status) {
    const msg = {
      GitHub: {
        401: "토큰이 틀렸거나 만료됐어요. 설정에서 토큰을 새로 넣어 주세요.",
        403: "토큰에 쓰기 권한이 없어요. 토큰의 Contents 권한을 Read and write로 바꿔 주세요.",
        404: "저장소나 브랜치를 못 찾았어요. 저장소 이름이 맞는지 확인해 주세요. 토큰을 만들 때 이 저장소를 골랐는지도 봐 주세요.",
        409: "방금 같은 파일이 바뀌었어요. '다시 올리기'를 눌러 주세요.",
        422: "GitHub에 올리지 못했어요. 폴더와 파일 이름을 확인해 주세요.",
      },
    }[service]?.[status];
    return `${service} ${status}: ${msg || "알 수 없는 오류예요."}`;
  },
  // GitHub 웹 주소 (path 를 주면 그 파일)
  webUrl(repo, branch, path) {
    const base = `https://github.com/${repo}`;
    return path ? `${base}/blob/${[...branch.split("/"), ...path.split("/")].map(encodeURIComponent).join("/")}` : base;
  },
  // 개발자에게 의견 보내기: GitHub 새 이슈 화면 (설정 창 링크·아이콘 우클릭 메뉴가 같이 씀)
  feedbackUrl(version, ua) {
    const body = `<!-- 이슈는 누구나 볼 수 있어요. GitHub 토큰은 절대 적지 마세요. -->\n\n\n---\n확장 버전: ${version}\n브라우저: ${ua}`;
    return "https://github.com/PSH04man/kbigdata-hub/issues/new?" + new URLSearchParams({ body });
  },
  FOLDER: "k-bigdataPortal/기초350/Java", // 350제 Java 기본 폴더
  // 기본 이름: JAVA-030 → Main030, SQL-030 → Query030 (Main 은 Java 클래스 이름에서 온 것이라 SQL 엔 안 맞음)
  // rule(설정의 파일 이름 규칙)이 있으면 그 앞글자·자릿수로. kind: main(Main/Query) · lang(Java, Python …) · custom(prefix)
  // width 는 번호 자릿수 (3 → 021, 1 → 21). 1.8.2까지 확인 창에서 배운 { prefix, width } 도 그대로 씀
  idName(id, ext, rule) {
    const num = String(id).match(/\d+$/)?.[0] || "", base = ext === "sql" ? "Query" : "Main";
    if (!rule || !num) return base + num;
    const kind = rule.kind || "custom";
    const front = kind === "lang" ? KB.lang(id).dir : kind === "custom" && rule.prefix ? rule.prefix : base;
    return front + String(+num).padStart(rule.width || num.length, "0");
  },
  // 적은 이름이 '글자 + 이 문제 번호' 꼴이면 그 규칙, 아니면 null (Main003_2·삼각형 같은 한 번짜리 이름은 규칙이 아님)
  nameRule(name, id) {
    const m = String(name).match(/^(\D*)(\d+)$/), num = String(id).match(/\d+$/)?.[0];
    if (!m || !num || +m[2] !== +num) return null;
    const kind = m[1] === KB.lang(id).dir ? "lang" : /^(Main|Query)$/.test(m[1]) ? "main" : "custom";
    return { kind, prefix: kind === "custom" ? m[1] : "", width: m[2] === String(+num) && m[2].length < num.length ? 1 : m[2].length };
  },
  // 다음 문제 번호: JAVA-021 → JAVA-022 (확인 창의 '예:' 보기용)
  nextId(id) {
    return String(id).replace(/\d+$/, d => String(+d + 1).padStart(d.length, "0"));
  },
  // 이미 있는 이름이면 _2, _3 … 을 붙임 (윈도우에서 clone 하므로 대소문자는 같은 이름으로 봄)
  freeName(name, names) {
    const taken = new Set(names.map(n => n.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    const base = name.replace(/_\d+$/, "");
    let n = 2;
    while (taken.has(`${base}_${n}`.toLowerCase())) n++;
    return `${base}_${n}`;
  },
  // 덮어쓰면서 적은 이름이 '다른' 풀이 파일이면 true (그 파일이 말없이 바뀜)
  clash(name, replace, names) {
    return Boolean(replace) && names.some(n => n !== replace && n.toLowerCase() === name.toLowerCase());
  },
  // GitHub 폴더 목록의 sha 와 비교하는 git blob 해시
  async blobSha(text) {
    const body = new TextEncoder().encode(text);
    const data = new Uint8Array([...new TextEncoder().encode(`blob ${body.length}\0`), ...body]);
    return [...new Uint8Array(await crypto.subtle.digest("SHA-1", data))].map(b => b.toString(16).padStart(2, "0")).join("");
  },
  // 저장소 칸: 주소를 통째로 붙여 넣어도 "아이디/저장소"로 정리, 안 되면 null
  normRepo(text) {
    const s = String(text || "").trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "").replace(/^\/+|\/+$/g, "").replace(/\.git$/i, "");
    return /^[\w.-]+\/[\w.-]+$/.test(s) ? s : null;
  },
  // 토큰·키는 HTTP 헤더로 가므로 영문·숫자·기호만 (한글이 섞이면 fetch 가 실패)
  isKey(text) {
    return /^[\x21-\x7e]+$/.test(String(text || ""));
  },
  // 문제 번호 앞부분으로 언어 판별. 처음 보는 유형은 그 이름의 폴더에 .txt (확장 수정 없이 대응)
  lang(id) {
    const prefix = String(id).replace(/[-_ ]?\d+$/, "").toUpperCase().replace(/[^A-Z0-9-]/g, "") || "OTHER";
    const known = { JAVA: ["Java", "java"], C: ["C", "c"], PY: ["Python", "py"], PYTHON: ["Python", "py"], LINUX: ["Ubuntu", "sh"], UBUNTU: ["Ubuntu", "sh"], SQL: ["SQL", "sql"] };
    const [dir, ext] = known[prefix] || [prefix, "txt"];
    return { dir, ext };
  },
  // 설정 폴더(Java 용) 옆에 언어별 폴더: …/기초350/Java → …/기초350/C
  folderFor(folder, id, ext) {
    const { dir } = KB.lang(id);
    if (dir === "Java") return folder;
    return [folder.replace(/(^|\/)Java$/i, ""), dir].filter(Boolean).join("/");
  },
  // 문제별 폴더 이름: "JAVA-030. 삼각형 성립 여부" (윈도우에서 clone 안 되는 글자는 공백으로)
  dirName(id, title) {
    const t = String(title || "").replace(/[\\/:*?"<>|\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60).replace(/[. ]+$/, "");
    return t && t !== id ? `${id}. ${t}` : id;
  },
  // 문제 폴더에 같이 올리는 README (problem 이 있으면 문제 문장·입출력 예제도)
  readme({ id, title, url, name, date, ext = "java", problem, names = [name] }) {
    const plain = t => String(t).replace(/[\\`*_<>|#[\]]/g, "\\$&"); // 문제 문장이 마크다운·HTML 로 해석되지 않게
    const block = (t, lang = "") => { const fence = String(t).includes("```") ? "````" : "```"; return `${fence}${lang}\n${t}\n${fence}`; };
    const tags = [problem?.level, problem?.topic].filter(Boolean).map(t => ` · ${plain(t)}`).join("");
    const out = [`# [${id}] ${plain(title)}`, `[문제 링크](${url})${tags}`];
    if (problem?.statement) {
      out.push("## 문제", plain(problem.statement).split("\n").join("  \n"));
      const [inName, outName] = problem.labels || ["입력", "출력"];
      // SQL 예제는 표로. 빈 줄로 나뉜 덩어리마다 [첫 줄, 열 이름 줄, 행들]이고, 모양이 다른 덩어리는 그대로 코드 블록
      const tables = text => String(text).split("\n\n").map(part => {
        const [head, cols, ...rows] = part.split("\n"), cells = line => line.split(" | ").map(plain);
        const none = rows.length === 1 && /^\(.*\)$/.test(rows[0]) ? rows[0] : ""; // "(행 없음)"
        const body = none ? [] : rows;
        if (!cols || body.some(row => cells(row).length !== cells(cols).length)) return block(part);
        const line = text => `| ${cells(text).join(" | ")} |`;
        const top = head.startsWith("CREATE TABLE") ? block(head, "sql") : head === "조회 결과" ? "" : `**${plain(head)}**`;
        return [top, [line(cols), `| ${cells(cols).map(() => "---").join(" | ")} |`, ...body.map(line)].join("\n"), plain(none)].filter(Boolean).join("\n\n");
      }).join("\n\n");
      const sql = ext === "sql", show = sql ? tables : block, many = problem.examples.length > 1;
      problem.examples.forEach(([input, output], i) => out.push(sql ? `## 예제${many ? ` ${i + 1}` : ""}` : `## 입출력 예제 ${i + 1}`, plain(inName), show(input), plain(outName), show(output)));
    }
    out.push("---", `- 풀이 파일: ${names.map(n => `\`${n}.${ext}\``).join(", ")}\n- 제출 일자: ${date}`);
    return out.join("\n\n") + "\n";
  },
  // 파일 이름과 맞도록 public class(없으면 class Main) 이름 교체. new Main()·생성자·Main.x 도 같이, 문자열·주석은 그대로
  renameClass(code, name) {
    const skip = /"""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\/[^\n]*|\/\*[\s\S]*?\*\//.source;
    const bare = code.replace(new RegExp(skip, "g"), " ");
    const old = bare.match(/public\s+(?:(?:final|abstract)\s+)?class\s+([A-Za-z_]\w*)/)?.[1] || (/\bclass\s+Main\b/.test(bare) ? "Main" : null);
    if (!old || old === name) return code;
    return code.replace(new RegExp(`(${skip})|\\b${old}\\b`, "g"), (m, kept) => kept ?? name);
  },
  base64(text) {
    let bin = "";
    for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
    return btoa(bin);
  },
  // 토큰 만료까지 남은 날 (GitHub 응답 헤더 github-authentication-token-expiration). 만료 없는 토큰이나 모르는 모양이면 null
  // 헤더 모양: "2027-01-19 09:00:00 +0900" 또는 "2027-01-19 00:00:00 UTC"
  tokenDaysLeft(header, now = Date.now()) {
    const m = String(header || "").trim().match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) (?:UTC|([+-]\d{2})(\d{2}))$/);
    if (!m) return null;
    const at = Date.parse(`${m[1]}T${m[2]}${m[3] ? `${m[3]}:${m[4]}` : "Z"}`);
    return Number.isNaN(at) ? null : Math.floor((at - now) / 86400000);
  },
  // 설정 창 '연결 확인' 결과 문장. status: GET /repos/<저장소> 응답 코드, push: 쓰기 권한, days: 토큰 남은 날
  connection({ status, push, days }) {
    if (status === 200 && !push) status = 403; // 저장소는 보이지만 쓸 수 없음
    if (status !== 200) return { ok: false, text: KB.explain("GitHub", status) };
    if (days !== null && days < 0) return { ok: false, text: KB.explain("GitHub", 401) };
    if (days !== null && days <= 7) return { ok: true, warn: true, text: `연결됐어요. 그런데 토큰이 ${days ? `${days}일 뒤` : "오늘"} 만료돼요. 새 토큰을 만들어 넣어 주세요.` };
    return { ok: true, text: `연결됐어요${days === null ? "" : ` · 토큰 ${days}일 남음`}` };
  },
  // 설정 창 진도 한 줄: "푼 문제 37/450 · Java 20 · C 5 · Python 12" (푼 언어만)
  progress(solved) {
    const bits = [...new Set(Array.isArray(solved?.bits) ? solved.bits.filter(b => Number.isInteger(b) && b >= 0 && b < 450) : [])];
    if (!bits.length) return "";
    const langs = [["Java", 0], ["C", 100], ["Python", 200], ["SQL", 300], ["Ubuntu", 400]];
    const per = langs.map(([name, start], i) => [name, bits.filter(b => b >= start && b < (langs[i + 1]?.[1] ?? 450)).length]);
    return [`푼 문제 ${bits.length}/450`, ...per.filter(([, n]) => n).map(([name, n]) => `${name} ${n}`)].join(" · ");
  },
  // 기초 450제 문제 번호 → 비트 자리(0~449). 범위 밖이면 -1
  // Java 0~99, C 100~199, Python 200~299, SQL 300~399, Ubuntu 400~449 (problems.json 순서가 바뀌어도 안 흔들림)
  problemBit(id) {
    const m = String(id || "").trim().toUpperCase().match(/^([A-Z]+)[-_ ]?(\d+)$/);
    if (!m) return -1;
    const ranges = { JAVA: [0, 100], C: [100, 100], PY: [200, 100], PYTHON: [200, 100], SQL: [300, 100], LINUX: [400, 50], UBUNTU: [400, 50] };
    const r = ranges[m[1]], n = +m[2];
    return r && n >= 1 && n <= r[1] ? r[0] + n - 1 : -1;
  },
  // 푼 문제 기록에 새 풀이를 더함 (원본 객체는 건드리지 않음)
  recordSolved(prev, id, date) {
    const bit = KB.problemBit(id);
    if (bit < 0) return prev || null;
    const set = new Set(Array.isArray(prev?.bits) ? prev.bits.filter(b => Number.isInteger(b) && b >= 0 && b < 450) : []);
    set.add(bit);
    const d = /^\d{4}-\d{2}-\d{2}$/.test(date || "") ? date : "";
    const firstDate = prev?.firstDate || d;
    const lastDate = d && (!prev?.lastDate || d >= prev.lastDate) ? d : (prev?.lastDate || d);
    const firstBit = Number.isInteger(prev?.firstBit) && prev.firstBit >= 0 && prev.firstBit < 450 ? prev.firstBit : bit;
    return { bits: [...set].sort((a, b) => a - b), firstDate, lastDate, firstBit };
  },
  // 삭제 설문 주소 만들기: 푼 문제 450비트(76자) + 첫/마지막 날짜만 '#' 뒤(서버로 안 가는 자리)에 붙임
  uninstallUrl(baseUrl, solved, version) {
    const ver = /^\d+(\.\d+){1,3}$/.test(version || "") ? version : ""; // 설문 답이 어느 버전에서 왔는지 (개인정보 아님)
    const bits = Array.isArray(solved?.bits) ? solved.bits.filter(b => Number.isInteger(b) && b >= 0 && b < 450) : [];
    if (!bits.length) return ver ? `${baseUrl}#ver=${ver}` : baseUrl;
    const bytes = new Uint8Array(57);
    for (const b of bits) bytes[b >> 3] |= 1 << (b & 7);
    let bin = "";
    for (const byte of bytes) bin += String.fromCharCode(byte);
    const b64 = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const p = new URLSearchParams({ v: "1", b: b64 });
    const compact = s => String(s || "").replace(/-/g, "");
    if (/^\d{8}$/.test(compact(solved.firstDate))) p.set("f", compact(solved.firstDate));
    if (/^\d{8}$/.test(compact(solved.lastDate))) p.set("l", compact(solved.lastDate));
    if (Number.isInteger(solved.firstBit) && solved.firstBit >= 0 && solved.firstBit < 450) p.set("a", String(solved.firstBit));
    if (ver) p.set("ver", ver);
    return `${baseUrl}#${p.toString()}`;
  },
};
globalThis.KB = KB;
