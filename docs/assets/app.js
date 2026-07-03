/* ============================================================
   JavaScript Pro Guide, shared runtime.
   Renders the sidebar from NAV, powers search over SEARCH_DATA,
   highlights code, adds copy buttons, and runs playgrounds in
   sandboxed iframes.
   ============================================================ */

(function () {
  "use strict";

  // Pages live either at docs root (index.html) or in modules/.
  var IN_MODULES = /\/modules\//.test(location.pathname);
  var BASE = IN_MODULES ? "../" : "";
  var CURRENT_SLUG = IN_MODULES
    ? location.pathname.split("/").pop().replace(/\.html$/, "")
    : null;

  var NAV = window.NAV || [];
  var SEARCH_DATA = window.SEARCH_DATA || [];

  /* ---------- Theme ---------- */

  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem("jsguide-theme"); } catch (e) {}
    if (saved === "light") document.documentElement.setAttribute("data-theme", "light");
    updateThemeBtn();
  }

  function toggleTheme() {
    var root = document.documentElement;
    var light = root.getAttribute("data-theme") === "light";
    if (light) root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", "light");
    try { localStorage.setItem("jsguide-theme", light ? "dark" : "light"); } catch (e) {}
    updateThemeBtn();
  }

  function updateThemeBtn() {
    var btn = document.querySelector(".theme-btn");
    if (!btn) return;
    var light = document.documentElement.getAttribute("data-theme") === "light";
    btn.textContent = light ? "🌙 Dark" : "☀️ Light";
  }

  /* ---------- Sidebar ---------- */

  function buildSidebar() {
    var el = document.querySelector(".sidebar");
    if (!el) return;

    var html = "";
    html += '<a class="brand" href="' + BASE + 'index.html">';
    html += '<span class="brand-badge">JS</span>';
    html += '<span><span class="brand-title">JavaScript Pro</span><br>';
    html += '<span class="brand-sub">The interactive study guide</span></span></a>';

    html += '<div class="search-wrap">';
    html += '<span class="search-icon">🔎</span>';
    html += '<input class="search-input" type="text" placeholder="Search topics, tags..." ';
    html += 'autocomplete="off" spellcheck="false" aria-label="Search">';
    html += '<span class="search-kbd">/</span>';
    html += '<div class="search-results" role="listbox"></div>';
    html += "</div>";

    html += '<nav class="nav-scroll">';
    html += '<a class="nav-home' + (CURRENT_SLUG ? "" : " current") + '" href="' + BASE + 'index.html">🏠 Home &amp; course map</a>';

    NAV.forEach(function (m, i) {
      var isCurrent = m.slug === CURRENT_SLUG;
      html += '<div class="nav-module' + (isCurrent ? " current open" : "") + '" data-slug="' + m.slug + '">';
      html += '<button class="nav-module-head" type="button">';
      html += '<span class="nav-module-num">' + String(i + 1).padStart(2, "0") + "</span>";
      html += '<span class="nav-module-title">' + m.title + "</span>";
      html += '<span class="nav-caret">▶</span></button>';
      html += '<div class="nav-topics">';
      html += '<a class="nav-topic" href="' + BASE + "modules/" + m.slug + '.html">Overview</a>';
      (m.topics || []).forEach(function (t) {
        html += '<a class="nav-topic" data-target="' + t.id + '" href="' + BASE + "modules/" + m.slug + ".html#" + t.id + '">' + t.title + "</a>";
      });
      html += "</div></div>";
    });
    html += "</nav>";

    html += '<div class="sidebar-foot">';
    html += '<a href="https://github.com/Captain-Price-1/Javascript-Pro-UDEMY" target="_blank" rel="noopener">Source notes ↗</a>';
    html += '<button class="theme-btn" type="button"></button></div>';

    el.innerHTML = html;

    el.querySelectorAll(".nav-module-head").forEach(function (head) {
      head.addEventListener("click", function () {
        var mod = head.parentElement;
        var wasOpen = mod.classList.contains("open");
        if (wasOpen) {
          mod.classList.remove("open");
        } else {
          mod.classList.add("open");
          // Clicking a closed module header also navigates to that page,
          // unless it is the current page (then it just expands).
          var slug = mod.getAttribute("data-slug");
          if (slug !== CURRENT_SLUG) {
            location.href = BASE + "modules/" + slug + ".html";
          }
        }
      });
    });

    el.querySelector(".theme-btn").addEventListener("click", toggleTheme);

    // Same-page topic links close the mobile sidebar.
    el.querySelectorAll(".nav-topic").forEach(function (a) {
      a.addEventListener("click", function () {
        document.body.classList.remove("sidebar-open");
      });
    });
  }

  /* ---------- Mobile ---------- */

  function initMobile() {
    var burger = document.querySelector(".hamburger");
    var scrim = document.querySelector(".scrim");
    if (burger) burger.addEventListener("click", function () {
      document.body.classList.add("sidebar-open");
    });
    if (scrim) scrim.addEventListener("click", function () {
      document.body.classList.remove("sidebar-open");
    });
  }

  /* ---------- Scrollspy ---------- */

  function initScrollspy() {
    if (!CURRENT_SLUG || !("IntersectionObserver" in window)) return;
    var links = {};
    document.querySelectorAll('.nav-module.current .nav-topic[data-target]').forEach(function (a) {
      links[a.getAttribute("data-target")] = a;
    });
    var topics = document.querySelectorAll("section.topic[id]");
    if (!topics.length) return;

    var activeId = null;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) activeId = en.target.id;
      });
      if (activeId && links[activeId]) {
        Object.keys(links).forEach(function (k) { links[k].classList.remove("active"); });
        links[activeId].classList.add("active");
      }
    }, { rootMargin: "-15% 0px -70% 0px" });

    topics.forEach(function (t) { io.observe(t); });
  }

  /* ---------- Search ---------- */

  function initSearch() {
    var input = document.querySelector(".search-input");
    var box = document.querySelector(".search-results");
    if (!input || !box) return;
    var results = [];
    var sel = -1;

    function score(item, q) {
      var title = item.t.toLowerCase();
      var tags = (item.tags || "").toLowerCase();
      var mod = item.mt.toLowerCase();
      var s = -1;
      if (title === q) s = 100;
      else if (title.indexOf(q) === 0) s = 80;
      else if (title.indexOf(q) >= 0) s = 60;
      else if (tags.indexOf(q) >= 0) s = 40;
      else if (mod.indexOf(q) >= 0) s = 20;
      // Multi-word: every word must appear somewhere.
      if (s < 0 && q.indexOf(" ") > 0) {
        var words = q.split(/\s+/).filter(Boolean);
        var hay = title + " " + tags + " " + mod;
        if (words.every(function (w) { return hay.indexOf(w) >= 0; })) s = 30;
      }
      return s;
    }

    function highlightMatch(text, q) {
      var i = text.toLowerCase().indexOf(q);
      if (i < 0) return text;
      return text.slice(0, i) + "<mark>" + text.slice(i, i + q.length) + "</mark>" + text.slice(i + q.length);
    }

    function render(q) {
      if (!results.length) {
        box.innerHTML = '<div class="sr-empty">No matches for "' + q.replace(/</g, "&lt;") + '"</div>';
        box.classList.add("open");
        return;
      }
      box.innerHTML = results.map(function (r, i) {
        return '<a class="sr-item' + (i === sel ? " active" : "") + '" href="' + BASE + r.h + '">' +
          '<div class="sr-title">' + highlightMatch(r.t, q) + "</div>" +
          '<div class="sr-meta">' + r.mt + "</div></a>";
      }).join("");
      box.classList.add("open");
    }

    function close() { box.classList.remove("open"); sel = -1; }

    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase();
      if (q.length < 2) { close(); return; }
      results = SEARCH_DATA
        .map(function (it) { return { it: it, s: score(it, q) }; })
        .filter(function (x) { return x.s >= 0; })
        .sort(function (a, b) { return b.s - a.s; })
        .slice(0, 12)
        .map(function (x) { return x.it; });
      sel = -1;
      render(q);
    });

    input.addEventListener("keydown", function (e) {
      if (!box.classList.contains("open")) return;
      var items = box.querySelectorAll(".sr-item");
      if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(sel + 1, items.length - 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(sel - 1, 0); }
      else if (e.key === "Enter") {
        e.preventDefault();
        var target = items[Math.max(sel, 0)];
        if (target) location.href = target.getAttribute("href");
        return;
      } else if (e.key === "Escape") { close(); input.blur(); return; }
      else return;
      items.forEach(function (it, i) { it.classList.toggle("active", i === sel); });
      if (items[sel]) items[sel].scrollIntoView({ block: "nearest" });
    });

    document.addEventListener("click", function (e) {
      if (!e.target.closest(".search-wrap")) close();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
        e.preventDefault();
        document.body.classList.add("sidebar-open");
        input.focus();
      }
    });
  }

  /* ---------- Syntax highlighting ---------- */

  var TOKEN_RE = new RegExp(
    [
      "(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)",                                   // 1 comment
      "(`(?:\\\\[\\s\\S]|\\$\\{[^}]*\\}|[^`\\\\])*`|\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*')", // 2 string
      "\\b(0[xXbBoO][0-9a-fA-F_]+n?|\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?n?)\\b", // 3 number
      "\\b(new|class|extends|super|function|return|if|else|for|while|do|switch|case|break|continue|const|let|var|typeof|instanceof|in|of|this|async|await|yield|try|catch|finally|throw|delete|void|static|get|set|import|export|from|default|debugger)\\b", // 4 keyword
      "\\b(true|false|null|undefined|NaN|Infinity)\\b",                            // 5 literal
      "([A-Za-z_$][\\w$]*)(?=\\s*\\()"                                             // 6 function call
    ].join("|"),
    "g"
  );

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function highlightJS(src) {
    var out = "";
    var last = 0;
    var m;
    TOKEN_RE.lastIndex = 0;
    while ((m = TOKEN_RE.exec(src)) !== null) {
      out += escapeHtml(src.slice(last, m.index));
      var cls = m[1] ? "tok-com" : m[2] ? "tok-str" : m[3] ? "tok-num"
        : m[4] ? "tok-key" : m[5] ? "tok-lit" : "tok-fn";
      out += '<span class="' + cls + '">' + escapeHtml(m[0]) + "</span>";
      last = m.index + m[0].length;
    }
    out += escapeHtml(src.slice(last));
    return out;
  }

  function initCodeBlocks() {
    document.querySelectorAll(".code-block").forEach(function (block) {
      var pre = block.querySelector("pre");
      var code = block.querySelector("pre code");
      if (!pre || !code) return;
      var raw = code.textContent.replace(/^\n+|\s+$/g, "");
      code.innerHTML = highlightJS(raw);

      var head = document.createElement("div");
      head.className = "code-block-head";
      var label = block.getAttribute("data-label") || "javascript";
      head.innerHTML = "<span>" + escapeHtml(label) + "</span>";
      var btn = document.createElement("button");
      btn.className = "copy-btn";
      btn.type = "button";
      btn.textContent = "Copy";
      btn.addEventListener("click", function () {
        navigator.clipboard.writeText(raw).then(function () {
          btn.textContent = "Copied ✓";
          btn.classList.add("copied");
          setTimeout(function () {
            btn.textContent = "Copy";
            btn.classList.remove("copied");
          }, 1600);
        });
      });
      head.appendChild(btn);
      block.insertBefore(head, pre);
    });
  }

  /* ---------- Anchors on topic headings ---------- */

  function initAnchors() {
    document.querySelectorAll("section.topic[id] > h2").forEach(function (h2) {
      var id = h2.parentElement.id;
      var a = document.createElement("a");
      a.className = "anchor";
      a.href = "#" + id;
      a.innerHTML = h2.innerHTML;
      h2.innerHTML = "";
      h2.appendChild(a);
    });
  }

  /* ---------- Playground ---------- */

  var PG_SEQ = 0;

  function fmtValue(v) {
    return v;
  }

  function buildPlayground(el) {
    var srcEl = el.querySelector(".playground-src");
    if (!srcEl) return;
    var initial = srcEl.textContent.replace(/^\n+|\s+$/g, "");
    var title = el.getAttribute("data-title") || "Playground, edit and run";
    var id = "pg" + (++PG_SEQ);
    el.innerHTML = "";

    var head = document.createElement("div");
    head.className = "playground-head";
    head.innerHTML = '<span class="playground-title">' + escapeHtml(title) + "</span>";
    var actions = document.createElement("div");
    actions.className = "playground-actions";
    var resetBtn = document.createElement("button");
    resetBtn.className = "pg-btn";
    resetBtn.type = "button";
    resetBtn.textContent = "Reset";
    var runBtn = document.createElement("button");
    runBtn.className = "pg-btn run";
    runBtn.type = "button";
    runBtn.textContent = "Run ▸";
    actions.appendChild(resetBtn);
    actions.appendChild(runBtn);
    head.appendChild(actions);

    var ta = document.createElement("textarea");
    ta.value = initial;
    ta.spellcheck = false;
    ta.rows = Math.min(Math.max(initial.split("\n").length + 1, 5), 22);

    // Tab inserts two spaces instead of leaving the editor.
    ta.addEventListener("keydown", function (e) {
      if (e.key === "Tab") {
        e.preventDefault();
        var s = ta.selectionStart, epos = ta.selectionEnd;
        ta.value = ta.value.slice(0, s) + "  " + ta.value.slice(epos);
        ta.selectionStart = ta.selectionEnd = s + 2;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); run(); }
    });

    var out = document.createElement("div");
    out.className = "playground-out";

    el.appendChild(head);
    el.appendChild(ta);
    el.appendChild(out);

    var iframe = null;

    function line(kind, text) {
      var d = document.createElement("div");
      d.className = "pg-line " + kind;
      d.textContent = text;
      out.appendChild(d);
      out.scrollTop = out.scrollHeight;
    }

    function run() {
      out.innerHTML = "";
      out.classList.add("open");
      if (iframe) { iframe.remove(); iframe = null; }
      iframe = document.createElement("iframe");
      iframe.setAttribute("sandbox", "allow-scripts");
      iframe.style.display = "none";

      var userCode = ta.value.replace(/<\/script/gi, "<\\/script");
      var boot = "<scr" + "ipt>\n" +
        "(function(){\n" +
        "var fmt=function(v){\n" +
        " try{\n" +
        "  if(typeof v==='string')return v;\n" +
        "  if(typeof v==='function')return v.toString().split('\\n')[0].slice(0,80)+' ...';\n" +
        "  if(typeof v==='symbol')return v.toString();\n" +
        "  if(typeof v==='bigint')return v.toString()+'n';\n" +
        "  if(v instanceof Error)return v.name+': '+v.message;\n" +
        "  if(typeof v==='object'&&v!==null&&typeof v.then==='function'&&Object.prototype.toString.call(v)==='[object Promise]')return 'Promise { ... }';\n" +
        "  var seen=[];\n" +
        "  return JSON.stringify(v,function(k,val){\n" +
        "   if(typeof val==='object'&&val!==null){if(seen.indexOf(val)>=0)return '[Circular]';seen.push(val);}\n" +
        "   if(typeof val==='function')return '[Function: '+(val.name||'anonymous')+']';\n" +
        "   if(typeof val==='undefined')return '[undefined]';\n" +
        "   if(typeof val==='bigint')return val.toString()+'n';\n" +
        "   return val;\n" +
        "  },2);\n" +
        " }catch(e){return String(v);}\n" +
        "};\n" +
        "var send=function(kind,args){parent.postMessage({__pg:'" + id + "',kind:kind,text:Array.prototype.map.call(args,fmt).join(' ')},'*');};\n" +
        "['log','info','warn','error'].forEach(function(k){\n" +
        " var kind=k==='log'?'plain':k;\n" +
        " console[k]=function(){send(kind,arguments);};\n" +
        "});\n" +
        "window.onerror=function(msg,src,ln){send('error',['\\u26D4 '+msg+(ln?' (line '+ln+')':'')]);};\n" +
        "window.addEventListener('unhandledrejection',function(e){send('error',['\\u26D4 Unhandled promise rejection: '+(e.reason&&e.reason.message?e.reason.message:String(e.reason))]);});\n" +
        "})();\n" +
        "</scr" + "ipt>\n" +
        "<scr" + "ipt>\n" + userCode + "\n</scr" + "ipt>";

      iframe.srcdoc = boot;
      document.body.appendChild(iframe);
      line("sys", "▸ running...");
    }

    window.addEventListener("message", function (e) {
      if (!e.data || e.data.__pg !== id) return;
      // Remove the "running..." marker on first real output.
      var sys = out.querySelector(".pg-line.sys");
      if (sys) sys.remove();
      line(e.data.kind === "plain" ? "" : e.data.kind, e.data.text);
    });

    runBtn.addEventListener("click", run);
    resetBtn.addEventListener("click", function () {
      ta.value = initial;
      out.innerHTML = "";
      out.classList.remove("open");
      if (iframe) { iframe.remove(); iframe = null; }
    });
  }

  function initPlaygrounds() {
    document.querySelectorAll(".playground").forEach(buildPlayground);
  }

  /* ---------- Prev / next ---------- */

  function initPageNav() {
    if (!CURRENT_SLUG) return;
    var main = document.querySelector("main");
    if (!main || main.querySelector(".page-nav")) return;
    var idx = NAV.findIndex(function (m) { return m.slug === CURRENT_SLUG; });
    if (idx < 0) return;
    var prev = NAV[idx - 1];
    var next = NAV[idx + 1];
    var nav = document.createElement("div");
    nav.className = "page-nav";
    var html = "";
    if (prev) {
      html += '<a class="prev" href="' + BASE + "modules/" + prev.slug + '.html">' +
        '<div class="dir">← Previous</div><div class="dest">' + prev.title + "</div></a>";
    }
    if (next) {
      html += '<a class="next" href="' + BASE + "modules/" + next.slug + '.html">' +
        '<div class="dir">Next →</div><div class="dest">' + next.title + "</div></a>";
    }
    nav.innerHTML = html;
    main.appendChild(nav);
  }

  /* ---------- Home page module grid ---------- */

  function initHome() {
    var grid = document.querySelector(".module-grid");
    if (!grid) return;
    grid.innerHTML = NAV.map(function (m, i) {
      return '<a class="module-card" href="modules/' + m.slug + '.html">' +
        '<div class="module-card-top">' +
        '<span class="module-card-num">' + String(i + 1).padStart(2, "0") + "</span>" +
        '<span class="module-card-icon">' + (m.icon || "📘") + "</span></div>" +
        "<h3>" + m.title + "</h3>" +
        "<p>" + (m.desc || "") + "</p>" +
        '<div class="module-card-count">' + (m.topics ? m.topics.length : 0) + " topics</div></a>";
    }).join("");
  }

  /* ---------- Boot ---------- */

  initTheme();
  document.addEventListener("DOMContentLoaded", function () {
    buildSidebar();
    initMobile();
    initSearch();
    initCodeBlocks();
    initAnchors();
    initPlaygrounds();
    initScrollspy();
    initPageNav();
    initHome();
  });
})();
