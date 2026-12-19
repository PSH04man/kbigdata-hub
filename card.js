// 포털 화면 위에 뜨는 알림 카드와 '올릴까요?' 확인 창 (content.js 가 card.show / card.ask / card.theme 으로 씀)
// 화면 모양만 맡는다: 포털을 읽거나 GitHub 에 올리는 일은 하지 않음. content.js 보다 먼저 로드(manifest 순서)
// 오른쪽 아래 알림 카드 (페이지 CSS 와 섞이지 않게 shadow DOM)
const card = (() => {
  let host, root, timer;
  const css = `
    /* 색: IBM Carbon Design System (Apache-2.0), 강조색(--main)만 포털 남색 */
    :host { --bg:#fff; --text:#161616; --sub:#6f6f6f; --fill:#f4f4f4; --main:#173b80; --on:#fff; --red:#da1e28; --green:#198038; }
    :host([data-theme=dark]) { --bg:#262626; --text:#f4f4f4; --sub:#c6c6c6; --fill:#393939; --main:#78a9ff; --on:#161616; --red:#ff8389; --green:#42be65; }
    .c { position: fixed; right: 24px; bottom: 24px; z-index: 2147483647; width: 340px; padding: 20px; border-radius: 20px;
         background: var(--bg); color: var(--text); box-shadow: 0 8px 32px rgba(0,0,0,.18);
         font: 15px/1.5 "KB Hub Pretendard", -apple-system, "Malgun Gothic", sans-serif; animation: up .2s ease-out; }
    @keyframes up { from { transform: translateY(12px); opacity: 0; } }
    /* 확인 창: 화면 가운데 모달, 뒤는 어둡게 */
    .dim { position: fixed; inset: 0; z-index: 2147483647; background: rgba(0,0,0,.45); display: grid; place-items: center; animation: fade .15s; }
    @keyframes fade { from { opacity: 0; } }
    .dim .c { position: static; width: 380px; padding: 24px; animation: pop .18s ease-out; outline: none; }
    @keyframes pop { from { transform: scale(.96); opacity: 0; } }
    h3 { margin: 0 0 4px; font-size: 18px; font-weight: 700; }
    p { margin: 0; color: var(--sub); font-size: 13px; word-break: keep-all; overflow-wrap: anywhere; text-wrap: pretty; }
    p + p, fieldset + p, a.path + p { margin-top: 8px; }
    .path { margin-top: 8px; padding: 10px 12px; border-radius: 10px; background: var(--fill); }
    .path span { display: inline-block; max-width: 100%; }
    a.path { display: flex; gap: 8px; align-items: center; color: var(--sub); font-size: 13px; text-decoration: none; word-break: keep-all; overflow-wrap: anywhere; }
    a.path svg { flex: none; margin-left: auto; color: var(--sub); }
    a.path:hover { outline: 1px solid var(--main); } a.path:focus-visible { outline: 2px solid var(--main); }
    .ok h3 { color: var(--green); } .err h3 { color: var(--red); }
    fieldset { margin: 12px 0 0; padding: 0; border: 0; } legend { padding: 0; font-weight: 700; font-size: 14px; }
    label { display: flex; gap: 8px; margin-top: 6px; font-size: 13px; cursor: pointer; overflow-wrap: anywhere; }
    label small { display: block; color: var(--sub); font-size: 12px; }
    .keep { align-items: center; margin-top: 10px; color: var(--text); } .keep[hidden] { display: none; } .keep b { font-weight: 600; }
    .keep input { appearance: none; flex: none; display: grid; place-items: center; width: 20px; height: 20px; margin: 0;
                  border: 1.5px solid #c6c6c6; border-radius: 50%; background: var(--bg); cursor: pointer; }
    .keep input:checked { border-color: var(--main); background: var(--main); }
    .keep input:checked::after { content: ""; width: 5px; height: 9px; border: solid var(--on); border-width: 0 2px 2px 0; transform: translateY(-1px) rotate(45deg); }
    .keep input:focus-visible { outline: 2px solid var(--main); outline-offset: 2px; }
    .name { width: 100%; box-sizing: border-box; height: 44px; margin: 14px 0 4px; padding: 0 14px; border: 2px solid transparent;
            border-radius: 12px; background: var(--fill); color: var(--text); font: inherit; outline: none; }
    .name:focus { border-color: var(--main); }
    .btns { display: flex; gap: 8px; margin-top: 12px; }
    button { flex: 1; height: 44px; border: 0; border-radius: 12px; font: inherit; font-weight: 700; cursor: pointer; }
    .no { background: var(--fill); color: var(--text); } .yes { background: var(--main); color: var(--on); }`;

  function attach() {
    if (host) return;
    host = document.createElement("kb-hub-card");
    root = host.attachShadow({ mode: "open" });
    // 글꼴은 shadow DOM 안의 @font-face 로는 안 먹어서 페이지에 등록. 이름이 Pretendard 면 포털 글꼴까지 바뀌므로 따로 붙임
    document.fonts.add(new FontFace("KB Hub Pretendard", `url(${chrome.runtime.getURL("fonts/PretendardVariable.woff2")})`, { weight: "45 920" }));
    document.documentElement.append(host);
  }
  function mount(html, cls = "", modal = false) {
    attach();
    clearTimeout(timer);
    const box = modal
      // tabindex: 창 안의 글자를 눌러도 초점이 창에 남게 (뒤 화면으로 가면 Esc·Tab 이 안 먹음)
      ? `<div class="dim"><div class="c" role="dialog" aria-modal="true" aria-labelledby="kbh" tabindex="-1">${html}</div></div>`
      : `<div class="c ${cls}" role="status">${html}</div>`;
    root.innerHTML = `<style>${css}</style>${box}`;
  }
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const lines = s => esc(s).replace(/\. +/g, ".<br>").replace(/'다시 올리기'|확장 프로그램/g, m => m.replace(" ", "&nbsp;"));
  // 경로는 '/' 단위로 묶어 폴더 이름 중간에서 줄이 끊기지 않게
  const segments = s => String(s).split("/").map((part, i, all) => `<span>${esc(part)}${i < all.length - 1 ? "/" : ""}</span>`).join("");
  const close = () => { if (root) root.innerHTML = ""; };

  return {
    theme(t) {
      attach(); // 빈 카드를 그리지 않음
      host.dataset.theme = t || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    },
    // action: [버튼 이름, 할 일]. 있으면 누를 때까지 카드를 닫지 않음
    show({ head = "", text = "", path = "", url = "", tone = "", keep = false, action }) {
      const where = url ? `<a class="path" href="${esc(url)}" target="_blank" rel="noopener" title="GitHub에서 보기"><span>${segments(path)}</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>` : "";
      mount((head ? `<h3>${esc(head)}</h3>` : "") + where + (text || !url ? `<p>${lines(text)}</p>` : "")
        + (action ? `<div class="btns"><button class="no">닫기</button><button class="yes">${esc(action[0])}</button></div>` : ""), tone);
      if (action) {
        root.querySelector(".no").onclick = close;
        root.querySelector(".yes").onclick = action[1];
      } else if (!keep) {
        const box = root.querySelector(".c"), wait = tone === "err" || url ? 10000 : 5000;
        const start = () => { clearTimeout(timer); timer = setTimeout(close, wait); };
        // 마우스를 올리거나 링크에 초점이 있는 동안은 닫지 않음
        box.onmouseenter = box.onfocusin = () => clearTimeout(timer);
        box.onmouseleave = box.onfocusout = start;
        start();
      }
    },
    ask({ id, title, folder, name, ext = "java", old, note, rule }) {
      mount(`<h3 id="kbh">GitHub에 올릴까요?</h3><p>[${esc(id)}] ${esc(title)}</p>
        <p class="path">${segments(folder + "/")}<br>${segments(KB.dirName(id, title) + "/(이름)." + ext)}</p>
        ${old ? `<fieldset><legend>이미 올린 풀이가 있어요</legend>
          <label><input type="radio" name="how" value="add" checked> 예전 풀이는 두고 새 파일로 올리기</label>
          <label><input type="radio" name="how" value="replace"> <span>${esc(old)}.${ext}에 덮어쓰기<small>덮어쓸 때 이름을 바꾸면 ${esc(old)}.${ext}는 지워져요</small></span></label></fieldset>` : ""}
        ${note ? `<p>${lines(note)}</p>` : ""}
        <input class="name" aria-label="파일 이름" value="${esc(name)}" spellcheck="false">
        <label class="keep" hidden><input type="checkbox"> <span>다음 문제도 <b></b>처럼</span></label>
        <div class="btns"><button class="no">취소</button><button class="yes">올리기</button></div>`, "", true);
      const input = root.querySelector(".name");
      input.focus(); input.select();
      // 이름을 '글자 + 문제 번호' 꼴로 고치면 '다음 문제도 Java022처럼'이 나옴. 지금 규칙과 같으면 안 나옴
      const keep = root.querySelector(".keep"), keepBox = keep.querySelector("input");
      const showKeep = () => {
        const r = KB.nameRule(input.value.trim().replace(new RegExp(`\\.${ext}$`, "i"), ""), id), nextId = KB.nextId(id);
        keep.hidden = !r || KB.idName(nextId, ext, r) === KB.idName(nextId, ext, rule);
        if (r) keep.querySelector("b").textContent = KB.idName(nextId, ext, r);
      };
      input.addEventListener("input", showKeep);
      for (const radio of root.querySelectorAll("[name=how]")) radio.onchange = () => { input.value = radio.value === "add" ? name : old; showKeep(); };
      const answer = () => ({ name: input.value, replace: root.querySelector("[value=replace]:checked") ? old : undefined, keep: !keep.hidden && keepBox.checked });
      return new Promise(done => {
        const finish = v => { close(); done(v); };
        root.querySelector(".no").onclick = () => finish(null);
        root.querySelector(".yes").onclick = () => finish(answer());
        input.onkeydown = ev => { if (ev.key === "Enter") finish(answer()); };
        const dim = root.querySelector(".dim");
        dim.onkeydown = ev => {
          if (ev.key === "Escape") return finish(null); // 선택지·버튼에 초점이 있어도 닫힘
          if (ev.key !== "Tab") return;
          // 처음·끝에서 Tab 이 뒤 화면으로 나가지 않게 창 안에서 돌림 (고르지 않은 선택지는 Tab 으로 못 가므로 뺌)
          const items = [...root.querySelectorAll("input:not([type=radio]:not(:checked)), button")].filter(e => e.offsetParent), at = items.indexOf(root.activeElement);
          if (ev.shiftKey ? at <= 0 : at === items.length - 1) { ev.preventDefault(); items.at(ev.shiftKey ? -1 : 0).focus(); }
        };
        // 창 바깥(어두운 곳) 클릭이면 닫음. 창 안에서 글자를 끌다 밖에서 놓은 것은 제외
        let pressedOutside = false;
        dim.onmousedown = ev => { pressedOutside = ev.target === dim; };
        dim.onclick = ev => { if (pressedOutside && ev.target === dim) finish(null); };
      });
    },
  };
})();
