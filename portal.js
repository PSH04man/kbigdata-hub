// 확장이 기대는 학교 포털의 약속을 한 곳에 모음.
// content.js(화면 읽기)와 watch/portal-check.mjs(매일 감시)가 같이 쓴다 → 포털이 바뀌면 여기만 고친다.
const PORTAL = {
  LANGS: ["java", "c", "python", "sql"], // 자동 채점 언어: 실행 버튼 #<언어>-run, 결과 칸 #<언어>-status[data-result]
  ID: {
    id: "#coding-id", title: "#coding-title", editor: "#coding-editor", statement: "#coding-statement",
    input: "#coding-input", output: "#coding-output", inputLabel: "#coding-input-label", outputLabel: "#coding-output-label",
    level: "#coding-level", topic: "#coding-topic", extra: "#coding-extra-examples", answer: "#coding-answer-button",
  },
  EXTRA_BOX: ".coding-extra-example", // 추가 예제 상자 (안의 pre 두 개 = 입력·출력)
  REVIEW: ".study-review", // '내 풀이 결과' 상자 (Ubuntu 직접 채점)
  CORRECT: '[data-grade="correct"]', // 직접 채점 '맞혔어요' 버튼 (눌린 상태는 aria-pressed="true")
  CORRECT_TEXT: "맞혔어요",
  RETRY_TEXT: "다시 풀기",
  DRAFT_KEY: "kbigdata:coding:draft:v1:", // 포털이 localStorage 에 둔 임시 답안 이름 + 문제 번호
  // 자동 채점 결과 값 (포털 python-judge-ui 의 labels). 이 밖의 값이 오면 포털이 바뀐 것
  RESULTS: ["correct", "incorrect", "syntax", "runtime", "condition", "timeout", "output_limit", "engine_error", "empty", "too_long"],
  COUNTS: { JAVA: 100, C: 100, PY: 100, SQL: 100, LINUX: 50 }, // 언어별 문제 수 (lib.js problemBit 범위와 같아야 함)
};
globalThis.PORTAL = PORTAL;
