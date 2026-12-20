// node test.js — 이름·클래스 교체 자체 검사
require("./lib.js");
const assert = require("assert");
const { KB } = globalThis;

assert.strictEqual(KB.idName("JAVA-030"), "Main030");
assert.strictEqual(KB.idName("JAVA-031"), "Main031");
assert.strictEqual(KB.idName("X"), "Main");
assert.strictEqual(KB.idName("SQL-030", "sql"), "Query030");
assert.strictEqual(KB.idName("C-003", "c"), "Main003");
// 고쳐 적은 이름 규칙: Java03 으로 올리면 다음 문제는 Java04, 세 자리 번호는 그대로
assert.strictEqual(JSON.stringify(KB.nameRule("Java03", "JAVA-003")), '{"kind":"lang","prefix":"","width":2}');
assert.strictEqual(JSON.stringify(KB.nameRule("Q021", "JAVA-021")), '{"kind":"custom","prefix":"Q","width":3}');
// 설정의 규칙은 모든 언어에 같이: 언어 이름이면 Python021, Main 이면 SQL 은 Query
assert.strictEqual(KB.idName("PY-021", "py", { kind: "lang", prefix: "", width: 3 }), "Python021");
assert.strictEqual(KB.idName("SQL-021", "sql", { kind: "main", prefix: "", width: 1 }), "Query21");
assert.strictEqual(KB.idName("C-021", "c", { kind: "custom", prefix: "Q", width: 3 }), "Q021");
assert.strictEqual(KB.idName("C-021", "c", { kind: "custom", prefix: "", width: 3 }), "Main021"); // 앞글자를 비우면 기본
assert.strictEqual(KB.nextId("JAVA-099"), "JAVA-100");
assert.strictEqual(KB.nameRule("Q21", "JAVA-021").width, 1); // 021 문제에 21 → 0을 안 붙임
assert.strictEqual(KB.idName("JAVA-005", "java", KB.nameRule("Q21", "JAVA-021")), "Q5");
assert.strictEqual(KB.idName("JAVA-004", "java", KB.nameRule("Java03", "JAVA-003")), "Java04");
assert.strictEqual(KB.idName("JAVA-100", "java", KB.nameRule("Java03", "JAVA-003")), "Java100");
assert.strictEqual(KB.idName("JAVA-004", "java", KB.nameRule("Main003", "JAVA-003")), "Main004");
assert.strictEqual(KB.idName("X", "java", { prefix: "Java", width: 2 }), "Main");
assert.strictEqual(KB.nameRule("Main003_2", "JAVA-003"), null); // 두 번째 풀이 이름
assert.strictEqual(KB.nameRule("삼각형", "JAVA-003"), null);
assert.strictEqual(KB.nameRule("Java04", "JAVA-003"), null); // 번호가 이 문제 것이 아님
assert.strictEqual(KB.renameClass("import x;\npublic class Main {\n}", "Tri"), "import x;\npublic class Tri {\n}");
assert.strictEqual(KB.renameClass("class A {}", "Tri"), "class A {}");
assert.strictEqual(Buffer.from(KB.base64("한글 a"), "base64").toString(), "한글 a");
assert.ok(KB.explain("GitHub", 999).includes("알 수 없는"));
assert.strictEqual(KB.dirName("JAVA-030", "삼각형 성립 여부"), "JAVA-030. 삼각형 성립 여부");
assert.strictEqual(KB.dirName("JAVA-031", "a/b: c?"), "JAVA-031. a b c");
assert.strictEqual(KB.dirName("JAVA-032", "끝에 점..."), "JAVA-032. 끝에 점");
assert.strictEqual(KB.dirName("JAVA-033", "JAVA-033"), "JAVA-033");
assert.strictEqual(KB.dirName("JAVA-034", ""), "JAVA-034");
assert.ok(KB.readme({ id: "JAVA-030", title: "삼각형", url: "u", name: "Tri", date: "2026-11-25" }).includes("`Tri.java`"));
assert.strictEqual(KB.normRepo("PSH04man/Programmer"), "PSH04man/Programmer");
assert.strictEqual(KB.normRepo(" https://github.com/PSH04man/Programmer.git/ "), "PSH04man/Programmer");
assert.strictEqual(KB.normRepo("github.com/a/b"), "a/b");
assert.strictEqual(KB.normRepo("Programmer"), null);
assert.strictEqual(KB.normRepo("https://github.com/a/b/tree/main"), null);
assert.ok(KB.isKey("github_pat_ABC123"));
assert.ok(!KB.isKey("AIza키"));
assert.ok(!KB.isKey("abc def"));
assert.strictEqual(KB.renameClass("class Main{}", "Main031"), "class Main031{}");
assert.strictEqual(KB.renameClass("class MainHelper {}", "Main031"), "class MainHelper {}");
assert.strictEqual(KB.renameClass("class Main {} public class App {}", "Main031"), "class Main {} public class Main031 {}");
const md = KB.readme({ id: "JAVA-021", title: "홀짝", url: "u", name: "Main021", date: "d", problem: { level: "입문", topic: "조건문", statement: "a < b 이면 **x**", examples: [["-7", "ODD"], ["7", "ODD"]] } });
assert.ok(md.includes("[문제 링크](u) · 입문 · 조건문") && md.includes("## 문제") && md.includes("a \\< b 이면 \\*\\*x\\*\\*"));
assert.ok(md.includes("## 입출력 예제 2") && md.includes("```\n-7\n```") && md.includes("`Main021.java`"));
assert.ok(!KB.readme({ id: "i", title: "t", url: "u", name: "n", date: "d" }).includes("## 문제"));
assert.deepStrictEqual(["JAVA-001", "C-002", "PY-003", "LINUX-004", "SPRING-005", "SQL-006"].map(i => KB.lang(i).ext), ["java", "c", "py", "sh", "txt", "sql"]);
assert.strictEqual(KB.folderFor("k-bigdataPortal/기초350/Java", "SQL-001"), "k-bigdataPortal/기초350/SQL");
assert.strictEqual(KB.folderFor("k-bigdataPortal/기초350/Java", "JAVA-001"), "k-bigdataPortal/기초350/Java");
assert.strictEqual(KB.folderFor("k-bigdataPortal/기초350/Java", "PY-001"), "k-bigdataPortal/기초350/Python");
assert.strictEqual(KB.folderFor("k-bigdataPortal/기초350/Java", "SPRING-1"), "k-bigdataPortal/기초350/SPRING");
assert.strictEqual(KB.folderFor("풀이", "C-001"), "풀이/C");
assert.ok(KB.readme({ id: "LINUX-001", title: "t", url: "u", name: "n", date: "d", ext: "sh", problem: { statement: "s", labels: ["초기 실행 환경", "예상 실행 결과"], examples: [["ls", "a"]] } }).includes("초기 실행 환경"));
assert.strictEqual(KB.renameClass('public class Main {\n  Main() {}\n  public static void main(String[] a) { Main m = new Main(); Main.run(); System.out.println("Main"); } // Main\n}', "Main031"),
  'public class Main031 {\n  Main031() {}\n  public static void main(String[] a) { Main031 m = new Main031(); Main031.run(); System.out.println("Main"); } // Main\n}');
assert.strictEqual(KB.renameClass("class Main { static Main x; } class MainHelper {}", "Q"), "class Q { static Q x; } class MainHelper {}");
assert.strictEqual(KB.renameClass('// class Main\nint x;', "Q"), '// class Main\nint x;');
assert.strictEqual(KB.fileName("valid_triangle", "py"), "valid_triangle");
assert.strictEqual(KB.fileName("main031.java"), "main031");
assert.strictEqual(KB.fileName("삼각형"), "삼각형");
assert.strictEqual(KB.fileName("my-answer", "c"), "my-answer");
assert.strictEqual(KB.fileName("my-answer", "java"), null);
assert.strictEqual(KB.fileName("1abc"), null);
assert.strictEqual(KB.fileName("../x", "sh"), null);
assert.ok(KB.friendly("Failed to fetch").includes("인터넷"));
assert.strictEqual(KB.friendly("GitHub 401: x"), "GitHub 401: x");
assert.ok(KB.readme({ id: "J-1", title: "a<b>c", url: "u", name: "n", date: "d" }).startsWith("# [J-1] a\\<b\\>c"));
assert.strictEqual(KB.freeName("Main003", []), "Main003");
assert.strictEqual(KB.freeName("Main003", ["main003"]), "Main003_2");
assert.strictEqual(KB.freeName("Main003_2", ["Main003", "Main003_2"]), "Main003_3");
assert.ok(KB.readme({ id: "i", title: "t", url: "u", name: "b", date: "d", names: ["a", "b"] }).includes("`a.java`, `b.java`"));
// SQL 은 테이블을 표로, 제목은 "예제". 모양이 다른 글과 "(행 없음)"은 그대로
const sqlProblem = examples => KB.readme({ id: "SQL-031", title: "t", url: "u", name: "Main031", date: "d", ext: "sql", problem: { statement: "s", labels: ["초기 테이블", "예상 조회 결과"], examples } });
const sqlMd = sqlProblem([["CREATE TABLE a (id INTEGER)\nid | dept_id\n1 | NULL\n\nCREATE TABLE b (x TEXT)\nx\n가", "조회 결과\nname\n민준"]]);
assert.ok(sqlMd.includes("## 예제\n") && !sqlMd.includes("입출력"));
assert.ok(sqlMd.includes("```sql\nCREATE TABLE a (id INTEGER)\n```\n\n| id | dept\\_id |\n| --- | --- |\n| 1 | NULL |"));
assert.ok(sqlMd.includes("| x |\n| --- |\n| 가 |") && sqlMd.includes("예상 조회 결과\n\n| name |\n| --- |\n| 민준 |"));
const sqlOdd = sqlProblem([["그냥 글", "product\nid | name\n(행 없음)"], ["a\nb | c\n1", "x"]]);
assert.ok(sqlOdd.includes("## 예제 2") && sqlOdd.includes("```\n그냥 글\n```") && sqlOdd.includes("**product**\n\n| id | name |\n| --- | --- |\n\n(행 없음)") && sqlOdd.includes("```\na\nb | c\n1\n```"));
// "hello\n" 의 git blob sha (git hash-object 값)
assert.strictEqual(KB.webUrl("a/b"), "https://github.com/a/b");
assert.strictEqual(KB.webUrl("a/b", "dev/x", "폴더/A #1.java"), "https://github.com/a/b/blob/dev/x/%ED%8F%B4%EB%8D%94/A%20%231.java");
assert.strictEqual(KB.clash("Main003", "Main003_2", ["Main003", "Main003_2"]), true);
assert.strictEqual(KB.clash("main003", "Main003_2", ["Main003", "Main003_2"]), true);
assert.strictEqual(KB.clash("main003", "Main003", ["Main003"]), false);
assert.strictEqual(KB.clash("New", "Main003", ["Main003"]), false);
assert.strictEqual(KB.clash("Main003", undefined, ["Main003"]), false);
assert.ok(new URL(KB.feedbackUrl("1.0", "UA")).searchParams.get("body").endsWith("확장 버전: 1.0\n브라우저: UA"));
// 삭제 설문용 푼 문제 비트맵(0~449) · 날짜 · URL 생성(1023자 제한 이내, '#' 뒤에만 담김)
assert.strictEqual(KB.problemBit("JAVA-001"), 0);
assert.strictEqual(KB.problemBit("JAVA-100"), 99);
assert.strictEqual(KB.problemBit("C-001"), 100);
assert.strictEqual(KB.problemBit("PY-001"), 200);
assert.strictEqual(KB.problemBit("SQL-001"), 300);
assert.strictEqual(KB.problemBit("LINUX-001"), 400);
assert.strictEqual(KB.problemBit("LINUX-050"), 449);
assert.strictEqual(KB.problemBit("LINUX-051"), -1);
assert.strictEqual(KB.problemBit("SPRING-001"), -1);
let sv = KB.recordSolved(null, "PY-001", "2026-09-04");
sv = KB.recordSolved(sv, "C-093", "2026-10-19");
sv = KB.recordSolved(sv, "JAVA-001", "2026-12-16");
sv = KB.recordSolved(sv, "PY-001", "2026-12-16"); // 중복 풀이는 한 번만
sv = KB.recordSolved(sv, "SPRING-001", "2026-12-16"); // 450제 밖은 무시
assert.deepStrictEqual(sv, { bits: [0, 192, 200], firstDate: "2026-09-04", lastDate: "2026-12-16", firstBit: 200 });
assert.strictEqual(KB.uninstallUrl("https://ex.test/goodbye.html", null), "https://ex.test/goodbye.html");
const u = KB.uninstallUrl("https://ex.test/goodbye.html", sv);
assert.ok(u.startsWith("https://ex.test/goodbye.html#") && u.length < 255);
const hp = new URLSearchParams(u.slice(u.indexOf("#") + 1));
assert.strictEqual(hp.get("v"), "1");
assert.strictEqual(hp.get("f"), "20260904");
assert.strictEqual(hp.get("l"), "20261216");
assert.strictEqual(hp.get("a"), "200");
const rawBytes = Buffer.from(hp.get("b").replace(/-/g, "+").replace(/_/g, "/"), "base64");
assert.strictEqual(rawBytes.length, 57);
const decoded = [];
for (let i = 0; i < 450; i++) if (rawBytes[i >> 3] & (1 << (i & 7))) decoded.push(i);
assert.deepStrictEqual(decoded, [0, 192, 200]);
// 설문 답에 버전이 함께 오게: 푼 기록이 없어도 버전은 붙고, 이상한 버전 글자는 버림, 450문제를 다 풀어도 크롬 한도(255자) 안
assert.strictEqual(KB.uninstallUrl("https://ex.test/goodbye.html", null, "1.8.6"), "https://ex.test/goodbye.html#ver=1.8.6");
assert.strictEqual(KB.uninstallUrl("https://ex.test/goodbye.html", null, "1.8.6&x=<b>"), "https://ex.test/goodbye.html");
assert.strictEqual(new URLSearchParams(KB.uninstallUrl("https://ex.test/goodbye.html", sv, "1.8.6").split("#")[1]).get("ver"), "1.8.6");
const fullUrl = KB.uninstallUrl("https://psh04man.github.io/kbigdata-hub-site/goodbye.html", { bits: [...Array(450).keys()], firstDate: "2026-03-02", lastDate: "2026-12-18", firstBit: 449 }, "10.10.10.10");
assert.ok(fullUrl.length < 255, fullUrl.length);
// 토큰 남은 날: 시간대가 붙은 헤더·UTC 헤더 모두, 모르는 모양은 null
const now = Date.parse("2026-12-20T00:00:00Z");
assert.strictEqual(KB.tokenDaysLeft("2027-01-19 09:00:00 +0900", now), 30);
assert.strictEqual(KB.tokenDaysLeft("2026-12-25 00:00:00 UTC", now), 5);
assert.strictEqual(KB.tokenDaysLeft("2026-12-19 00:00:00 UTC", now), -1);
for (const bad of [undefined, "", "never", "2027-01-19"]) assert.strictEqual(KB.tokenDaysLeft(bad, now), null);
// 연결 확인 문장
assert.deepStrictEqual(KB.connection({ status: 200, push: true, days: 30 }), { ok: true, text: "연결됐어요 · 토큰 30일 남음" });
assert.deepStrictEqual(KB.connection({ status: 200, push: true, days: null }), { ok: true, text: "연결됐어요" });
assert.ok(KB.connection({ status: 200, push: true, days: 3 }).warn);
assert.ok(KB.connection({ status: 200, push: true, days: 0 }).text.includes("오늘"));
assert.ok(KB.connection({ status: 200, push: false, days: 30 }).text.startsWith("GitHub 403"));
assert.ok(KB.connection({ status: 404, push: false, days: null }).text.startsWith("GitHub 404"));
assert.strictEqual(KB.connection({ status: 200, push: true, days: -1 }).ok, false);
// 진도 한 줄: 푼 언어만, 범위 밖·중복 비트는 무시
assert.strictEqual(KB.progress(null), "");
assert.strictEqual(KB.progress({ bits: [0, 1, 99, 100, 449, 450, -1, 1] }), "푼 문제 5/450 · Java 3 · C 1 · Ubuntu 1");
// 아이콘에 마우스를 올리면 뜨는 글의 버전은 manifest 버전과 같아야 함
const manifest = require("./manifest.json");
assert.ok(manifest.action.default_title.endsWith("v" + manifest.version));
KB.blobSha("hello\n").then(sha => { assert.strictEqual(sha, "ce013625030ba8dba906f756967f9e9ca394464a"); console.log("ok"); });

// 포털 약속(portal.js)과 푼 문제 비트 범위(lib.js)가 서로 맞는지: 언어별 마지막 번호는 범위 안, 그다음 번호는 밖
require("./portal.js");
const { PORTAL } = globalThis;
for (const [prefix, n] of Object.entries(PORTAL.COUNTS)) {
  assert.ok(KB.problemBit(`${prefix}-${String(n).padStart(3, "0")}`) >= 0, prefix + " 마지막 문제");
  assert.strictEqual(KB.problemBit(`${prefix}-${String(n + 1).padStart(3, "0")}`), -1, prefix + " 범위 밖");
}
assert.strictEqual(Object.values(PORTAL.COUNTS).reduce((a, b) => a + b), 450);
console.log("portal ok");

// GitHub 로그인 토큰 새로 받기 (auth.js): 가짜 storage·fetch 로
(async () => {
  const store = {};
  globalThis.chrome = { storage: { local: {
    get: async d => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, k in store ? store[k] : v])),
    set: async o => Object.assign(store, o),
  } } };
  let calls = 0, answer;
  globalThis.fetch = async () => { calls++; await new Promise(r => setTimeout(r, 10)); return { ok: true, json: async () => answer }; };
  require("./auth.js");
  const { AUTH } = globalThis;
  const t0 = Date.parse("2026-12-20T00:00:00Z");
  assert.deepStrictEqual(AUTH.fields({ access_token: "ghu_a", refresh_token: "ghr_a", expires_in: 28800, refresh_token_expires_in: 15724800 }, t0),
    { token: "ghu_a", refreshToken: "ghr_a", tokenExpires: t0 + 28800000, refreshExpires: t0 + 15724800000 });
  // 직접 넣은 토큰(refreshToken 없음)은 그대로, 묻지 않음
  Object.assign(store, { token: "github_pat_x", refreshToken: "", tokenExpires: 0 });
  assert.strictEqual(await AUTH.fresh(), "github_pat_x"); assert.strictEqual(calls, 0);
  // 아직 넉넉하면 그대로
  Object.assign(store, { token: "ghu_old", refreshToken: "ghr_old", tokenExpires: Date.now() + 3600000 });
  assert.strictEqual(await AUTH.fresh(), "ghu_old"); assert.strictEqual(calls, 0);
  // 5분 안에 끝나면 새로 받음. 동시에 여러 번 불러도 한 번만 (열쇠가 한 번 쓰면 끝나서)
  store.tokenExpires = Date.now() + 60000;
  answer = { access_token: "ghu_new", refresh_token: "ghr_new", expires_in: 28800, refresh_token_expires_in: 15724800 };
  assert.deepStrictEqual(await Promise.all([AUTH.fresh(), AUTH.fresh(), AUTH.fresh()]), ["ghu_new", "ghu_new", "ghu_new"]);
  assert.strictEqual(calls, 1); assert.strictEqual(store.refreshToken, "ghr_new");
  // 열쇠가 끝났으면 '다시 로그인' (설정에서 고칠 오류)
  store.tokenExpires = 0; answer = { error: "bad_refresh_token" };
  await assert.rejects(AUTH.fresh(), e => e.setup && e.message === AUTH.RELOGIN);
  // 새로 받는 중에 로그아웃하면(열쇠가 지워짐) 받은 토큰을 다시 써 넣지 않음
  Object.assign(store, { token: "ghu_x", refreshToken: "ghr_x", tokenExpires: 0 });
  answer = { access_token: "ghu_late", refresh_token: "ghr_late", expires_in: 28800 };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (...a) => { Object.assign(store, { token: "", refreshToken: "" }); return realFetch(...a); };
  await assert.rejects(AUTH.fresh(), e => e.setup);
  assert.strictEqual(store.refreshToken, ""); assert.strictEqual(store.token, "");
  globalThis.fetch = realFetch;
  // github.com 이 4xx 로 오류를 줘도 본문(error)을 돌려줌 (취소·시간 초과를 알아보게)
  globalThis.fetch = async () => ({ ok: false, status: 400, json: async () => ({ error: "access_denied" }) });
  assert.deepStrictEqual(await AUTH.post("login/oauth/access_token", {}), { error: "access_denied" });
  globalThis.fetch = realFetch;
  // 로그인 토큰의 GitHub 오류 문장
  assert.strictEqual(AUTH.explain(401), AUTH.RELOGIN); assert.strictEqual(AUTH.explain(404), AUTH.NOT_PICKED); assert.strictEqual(AUTH.explain(500), null);
  assert.ok(AUTH.has(["Hong/CodingTest"], "hong/codingtest"));
  console.log("auth ok");
})().catch(e => { console.error(e); process.exitCode = 1; });
