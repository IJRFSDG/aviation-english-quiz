/* 民航维修英语 · 交互层（仅 live 目录使用，不参与分享打包） */
(function () {
  "use strict";

  var M = window.MVE;
  if (!M) return;
  var Q = M.Q;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };

  function num(n) { return M.fmt(n); }
  function clipText(s, budget) {
    var w = 0, out = "";
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      w += c >= 0x2e80 ? 2 : 1;
      if (w > budget) return out + "…";
      out += s[i];
    }
    return out;
  }
  function pageName() {
    var p = location.pathname.split("/").pop();
    return p || "index.html";
  }
  var RANGE_KEY = "mve.range";
  function loadRangePref() {
    try {
      var v = JSON.parse(localStorage.getItem(RANGE_KEY) || "null");
      if (v && Array.isArray(v.segments)) return v.segments;
    } catch (e) {}
    return null;
  }
  function saveRangePref(segs) {
    try {
      localStorage.setItem(RANGE_KEY, JSON.stringify({ segments: segs, v: 1 }));
    } catch (e) {}
  }
  var RANGE_RESUME_KEY = "mve.range.resume";
  function rangeSig(segs) {
    return segs.map(function (p) { return p[0] + "-" + p[1]; }).join(",");
  }
  function loadRangeResume(sig) {
    try {
      var v = JSON.parse(localStorage.getItem(RANGE_RESUME_KEY) || "{}");
      return v && v[sig] ? Number(v[sig]) : 0;
    } catch (e) { return 0; }
  }
  function saveRangeResume(sig, id) {
    if (!sig || !id) return;
    try {
      var v = JSON.parse(localStorage.getItem(RANGE_RESUME_KEY) || "{}");
      v[sig] = id;
      var keys = Object.keys(v);
      if (keys.length > 12) delete v[keys[0]];
      localStorage.setItem(RANGE_RESUME_KEY, JSON.stringify(v));
    } catch (e) {}
  }
  function clearRangeResume(sig) {
    try {
      var v = JSON.parse(localStorage.getItem(RANGE_RESUME_KEY) || "{}");
      delete v[sig];
      localStorage.setItem(RANGE_RESUME_KEY, JSON.stringify(v));
    } catch (e) {}
  }
  var RANGE_SETS_KEY = "mve.range.sets";
  function loadRangeSets() {
    try {
      var v = JSON.parse(localStorage.getItem(RANGE_SETS_KEY) || "[]");
      return Array.isArray(v) ? v.filter(function (x) { return x && Array.isArray(x.segs) && x.segs.length; }).slice(0, 5) : [];
    } catch (e) { return []; }
  }
  function saveRangeSets(list) {
    try {
      localStorage.setItem(RANGE_SETS_KEY, JSON.stringify(list.slice(0, 5)));
    } catch (e) {}
  }
  function rangeSummary(segs) {
    var txt = segs.slice(0, 2).map(function (p) { return num(p[0]) + "–" + num(p[1]); }).join("、");
    if (segs.length > 2) txt += " 等" + segs.length + "段";
    return txt;
  }
  function openSheet(sheet, scrim) {
    sheet.classList.add("show");
    scrim.classList.add("show");
    document.body.style.overflow = "hidden";
  }
  function closeSheet(sheet, scrim) {
    sheet.classList.remove("show");
    scrim.classList.remove("show");
    document.body.style.overflow = "";
  }

  /* ---------------- 首页 ---------------- */
  function initHome() {
    var s = M.stats();
    var st = M.state;
    var today = st.today || 0;
    var goal = st.goal || 40;
    var ratio = Math.min(1, today / goal);

    $("#streakText").textContent = "连续 " + (st.streak || 0) + " 天";
    $("#todayDone").textContent = today;
    $("#todayGoal").textContent = goal;
    $("#todayNote").textContent = today >= goal ? "今日目标已完成" : "还差 " + (goal - today) + " 题完成今日目标";
    $("#ringPct").textContent = Math.round(ratio * 100) + "%";
    $("#ringBar").setAttribute("stroke-dashoffset", String(175.93 * (1 - ratio)));
    $(".ring").setAttribute("aria-label", "今日目标完成 " + Math.round(ratio * 100) + "%");

    var resume = st.last && M.byId(st.last) && !M.answerOf(st.last) ? st.last : M.firstUnanswered();
    var pos = M.indexOf(resume) + 1;
    $("#continueLabel").textContent = "第 " + num(pos) + " 题";
    $(".hero-cta").setAttribute("href", "quiz.html?q=" + resume);
    $("#modeSeqLink").setAttribute("href", "quiz.html?q=" + resume);
    $("#modeSeq").textContent = "继续第 " + num(pos) + " 题";
    $("#modeWrong").textContent = num(s.wrong) + " 题待复习";
    $("#modeFav").textContent = num(s.fav) + " 题";
    $("#bankMeta").textContent = num(s.total) + " 题 · 3 种题型";

    $("#progNum").innerHTML = num(s.answered) + " <span>/ " + num(s.total) + " 题</span>";
    $("#progPct").textContent = Math.round((s.answered / s.total) * 100) + "%";
    $("#progBar").style.width = (s.answered / s.total) * 100 + "%";
    $("#progLeft").textContent = "还剩 " + num(s.unseen) + " 题";
    $("#progEta").textContent = s.unseen
      ? "按每天 " + goal + " 题，还需 " + Math.ceil(s.unseen / goal) + " 天"
      : "全部题目已完成";

    document.querySelectorAll("[data-stat]").forEach(function (el) {
      var b = s.byType[el.getAttribute("data-stat")];
      if (b) el.textContent = num(b.c) + " / " + num(b.a);
    });
    document.querySelectorAll(".type-item").forEach(function (a) {
      var m = /type=([a-z-]+)/.exec(a.getAttribute("href"));
      if (!m) return;
      var b = s.byType[m[1]];
      if (b) a.querySelector(".type-side b").textContent = num(b.c) + " / " + num(b.a);
    });

    var typeSheet = $("#typeSheet"), typeScrim = $("#typeScrim");
    var rangeSheet = $("#rangeSheet"), rangeScrim = $("#rangeScrim");

    $("#typeOpen").addEventListener("click", function (e) {
      e.preventDefault();
      openSheet(typeSheet, typeScrim);
    });
    typeScrim.addEventListener("click", function () { closeSheet(typeSheet, typeScrim); });

    /* 多段范围：优先恢复上次选择 */
    var segments = [];
    function normalize(list) {
      var arr = list
        .map(function (p) { return [Math.max(1, Math.min(s.total, Number(p[0]))), Math.max(1, Math.min(s.total, Number(p[1])))]; })
        .map(function (p) { return p[0] <= p[1] ? p : [p[1], p[0]]; })
        .sort(function (a, b) { return a[0] - b[0]; });
      var out = [];
      arr.forEach(function (seg) {
        var last = out[out.length - 1];
        if (last && seg[0] <= last[1] + 1) last[1] = Math.max(last[1], seg[1]);
        else out.push(seg.slice());
      });
      return out;
    }
    var savedRange = loadRangePref();
    var hasSavedRange = !!(savedRange && savedRange.length);
    segments = normalize(savedRange && savedRange.length ? savedRange : [[pos, Math.min(s.total, pos + 99)]]);
    var heroRange = loadRangeResume(rangeSig(segments));
    if (heroRange && heroRange === st.last && segments.some(function (p) { return heroRange >= p[0] && heroRange <= p[1]; })) {
      $(".hero-cta").setAttribute("href", "quiz.html?r=" + rangeSig(segments) + "&q=" + heroRange + "&retry=1");
      $("#continueLabel").textContent = "第 " + num(heroRange) + " 题";
    }
    function updateRangeHint() {
      var el = $("#rangeHint");
      if (!el) return;
      if (!segments.length || !hasSavedRange) {
        el.textContent = "手动圈定题号 · 1–" + num(s.total);
        return;
      }
      var count = segCount();
      if (segments.length === 1) {
        el.textContent = "上次 第" + num(segments[0][0]) + "–" + num(segments[0][1]) + " 题 · 共" + num(count) + "题";
      } else {
        el.textContent = "上次 " + segments.length + " 段 · 共" + num(count) + "题";
      }
      var rid = loadRangeResume(rangeSig(segments));
      if (rid && segments.some(function (p) { return rid >= p[0] && rid <= p[1]; })) {
        el.textContent += " · 续" + num(rid);
      }
    }
    function segCount() {
      return segments.reduce(function (n, p) { return n + p[1] - p[0] + 1; }, 0);
    }
    function segAnswered() {
      var n = 0;
      segments.forEach(function (p) {
        for (var i = p[0]; i <= p[1]; i++) if (M.answerOf(Q[i - 1][0])) n++;
      });
      return n;
    }
    function pushSegment(a, b) {
      a = Math.max(1, Math.min(s.total, Number(a) || 1));
      b = Math.max(1, Math.min(s.total, Number(b) || a));
      if (segments.length >= 8) { M.toast("最多 8 段"); return; }
      var next = normalize(segments.concat([[a, b]]));
      if (next.length === segments.length && next.every(function (p, i) { return p[0] === segments[i][0] && p[1] === segments[i][1]; })) {
        M.toast("这个范围已经包含在已选段里");
        return;
      }
      segments = next;
      hasSavedRange = true;
      saveRangePref(segments);
      renderSegments();
    }
    function renderSegments() {
      var list = $("#rangeList");
      list.innerHTML = segments
        .map(function (p, i) {
          return '<div class="range-seg"><b>第 ' + num(p[0]) + "–" + num(p[1]) + " 题</b><span>" + num(p[1] - p[0] + 1) + ' 题</span><button type="button" data-i="' + i + '" aria-label="删除第 ' + (i + 1) + ' 段">×</button></div>';
        })
        .join("");
      var count = segCount(), answered = segAnswered();
      var rid = loadRangeResume(rangeSig(segments));
      var canResume = !!(rid && segments.some(function (p) { return rid >= p[0] && rid <= p[1]; }));
      $("#rangePreview").textContent = "已选 " + segments.length + " 段 · 共 " + num(count) + " 题 · 已答 " + num(answered) + " 题";
      $("#rangeGo").textContent = (canResume ? "继续练习 · " : "开始练习 · ") + num(count) + " 题";
      $("#rangeGo").setAttribute("href", count ? "quiz.html?r=" + segments.map(function (p) { return p[0] + "-" + p[1]; }).join(",") + "&retry=1" : "#");
      $("#rangeGo").classList.toggle("is-disabled", !count);
      updateRangeHint();
      renderRangeSets();
    }
    function renderRangeSets() {
      var box = $("#rangeSavedList");
      if (!box) return;
      var list = loadRangeSets();
      if (!list.length) {
        box.innerHTML = '<p class="range-saved-empty">还没有保存的范围，选好后点「+ 保存当前范围」</p>';
        return;
      }
      box.innerHTML = list.map(function (x, i) {
        var count = x.segs.reduce(function (n, p) { return n + p[1] - p[0] + 1; }, 0);
        var answered = 0;
        x.segs.forEach(function (p) {
          for (var k = p[0]; k <= p[1]; k++) {
            var q = Q[k - 1];
            if (q && M.answerOf(q[0])) answered++;
          }
        });
        var rid = loadRangeResume(rangeSig(x.segs));
        var canResume = !!(rid && x.segs.some(function (p) { return rid >= p[0] && rid <= p[1]; }));
        var sub = "已答 " + num(answered) + " / " + num(count) + (canResume ? " · 续" + num(rid) : "");
        return '<div class="range-preset"><button type="button" class="range-preset-main" data-i="' + i + '"><b>' + rangeSummary(x.segs) + '</b><span>' + sub + '</span></button><button type="button" class="range-preset-del" data-i="' + i + '" aria-label="删除这套范围">×</button></div>';
      }).join("");
    }
    $("#rangeSave").addEventListener("click", function () {
      if (!segments.length) { M.toast("先选一个范围"); return; }
      var sets = loadRangeSets();
      var key = JSON.stringify(segments);
      if (sets.some(function (x) { return JSON.stringify(x.segs) === key; })) {
        M.toast("这组范围已经保存过");
        return;
      }
      sets.unshift({ segs: segments.map(function (p) { return p.slice(); }), ts: Date.now() });
      saveRangeSets(sets);
      renderRangeSets();
      M.toast("已保存，下次可一键套用");
    });
    $("#rangeSavedList").addEventListener("click", function (e) {
      var del = e.target.closest(".range-preset-del");
      var main = e.target.closest(".range-preset-main");
      if (!del && !main) return;
      var i = Number((del || main).getAttribute("data-i"));
      var sets = loadRangeSets();
      if (!sets[i]) return;
      if (del) {
        sets.splice(i, 1);
        saveRangeSets(sets);
        renderRangeSets();
        M.toast("已删除这套范围");
        return;
      }
      segments = normalize(sets[i].segs);
      hasSavedRange = true;
      saveRangePref(segments);
      $("#rangeFrom").value = segments[0][0];
      $("#rangeTo").value = segments[0][1];
      renderSegments();
      M.toast("已套用：" + rangeSummary(segments));
    });
    $("#rangeOpen").addEventListener("click", function (e) {
      e.preventDefault();
      segments = normalize(segments.length ? segments : [[pos, Math.min(s.total, pos + 99)]]);
      $("#rangeFrom").value = segments[0][0];
      $("#rangeTo").value = segments[0][1];
      renderSegments();
      openSheet(rangeSheet, rangeScrim);
    });
    rangeScrim.addEventListener("click", function () { closeSheet(rangeSheet, rangeScrim); });
    $("#rangeAdd").addEventListener("click", function () {
      pushSegment($("#rangeFrom").value, $("#rangeTo").value);
    });
    $("#rangeFrom").addEventListener("keydown", function (e) { if (e.key === "Enter") pushSegment(this.value, $("#rangeTo").value); });
    $("#rangeTo").addEventListener("keydown", function (e) { if (e.key === "Enter") pushSegment($("#rangeFrom").value, this.value); });
    $("#rangeQuick").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-from]");
      if (!b) return;
      pushSegment(b.getAttribute("data-from"), b.getAttribute("data-to"));
    });
    $("#rangeList").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-i]");
      if (!b) return;
      segments.splice(Number(b.getAttribute("data-i")), 1);
      hasSavedRange = true;
      saveRangePref(segments);
      renderSegments();
    });
    $("#rangeGo").addEventListener("click", function (e) {
      if (!segments.length) { e.preventDefault(); M.toast("先添加一个范围"); return; }
      hasSavedRange = true;
      saveRangePref(segments);
    });
    $("#rangeRestart").addEventListener("click", function () {
      clearRangeResume(rangeSig(segments));
      hasSavedRange = true;
      saveRangePref(segments);
      renderSegments();
      M.toast("已从头开始");
    });

    updateRangeHint();

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      closeSheet(typeSheet, typeScrim);
      closeSheet(rangeSheet, rangeScrim);
    });
  }

  /* ---------------- 错题本 ---------------- */
  function initWrong() {
    var all = M.wrongList();
    var counts = { all: all.length, "en-zh": 0, "zh-en": 0, "en-en": 0 };
    all.forEach(function (x) { counts[M.typeOf(x.q)]++; });

    $("#wrongTotal").textContent = all.length;
    $("#wrongSub").textContent = "英译汉 " + counts["en-zh"] + " · 汉译英 " + counts["zh-en"] + " · 英英释义 " + counts["en-en"];
    $("#retryLabel").textContent = "错题重练 · " + all.length + " 题";

    function render(filter) {
      var list = M.wrongList(filter === "all" ? null : filter);
      var wrap = $("#wrongList");
      if (!list.length) {
        wrap.innerHTML = '<div class="wrong-empty"><svg class="icon" aria-hidden="true"><use href="icons.svg#ic-tabler-check-outline"></use></svg><div><b>' +
          (filter === "all" ? "还没有错题" : "这个题型没有错题") + "</b><p>继续保持，做错的题会自动收进这里。</p></div></div>";
        $("#retryBtn").setAttribute("href", "quiz.html");
        return;
      }
      wrap.innerHTML = list
        .map(function (x) {
          var q = x.q;
          var zh = M.isZh(q);
          return '<a class="wrong-item" href="quiz.html?q=' + q[0] + '">' +
            '<div class="wi-top"><span class="wi-id">#' + (M.indexOf(q[0]) + 1) + '</span>' +
            '<span class="wi-dir' + (zh ? " zh" : "") + '">' + M.typeMeta(M.typeOf(q)).name + '</span>' +
            '<span class="wi-err">错 ' + x.n + ' 次</span></div>' +
            '<div class="wi-stem">' + M.esc(clipText(q[1], 62)) + '</div>' +
            '<div class="wi-foot"><span>上次 ' + M.fmtDate(x.t) + '</span><span class="wi-more">查看解析' +
            '<svg class="icon" aria-hidden="true"><use href="icons.svg#ic-tabler-chevron-right-outline"></use></svg></span></div></a>';
        })
        .join("");
      $("#retryBtn").setAttribute("href", "quiz.html?q=" + list[0].q[0] + "&retry=1");
    }

    document.querySelectorAll(".filter").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".filter").forEach(function (x) {
          x.classList.toggle("on", x === b);
          x.setAttribute("aria-selected", x === b ? "true" : "false");
        });
        render(b.getAttribute("data-f"));
      });
    });
    render("all");
  }

  /* ---------------- 统计 ---------------- */
  function initStats() {
    var s = M.stats();
    var C = 251.33;
    $("#donutPct").textContent = s.rate + "%";
    $("#donutBar").setAttribute("stroke-dashoffset", String(C * (1 - s.rate / 100)));
    $("#answeredNum").textContent = num(s.answered);
    $("#totalNum").textContent = num(s.total);
    $("#statSub").textContent = "答对 " + num(s.correct) + " 题 · 错 " + num(s.wrong) + " 题";
    $("#statFoot").textContent = "统计口径：" + num(s.total) + " 题 · 已答 " + num(s.answered) + " 题";
    $("#weekTotal").textContent = "共 " + num(s.weekTotal) + " 题";

    var maxWeek = 1;
    s.week.forEach(function (w) { if (w.n > maxWeek) maxWeek = w.n; });
    $("#bars").innerHTML = s.week.map(function (w) {
      var h = Math.max(4, Math.round((w.n / maxWeek) * 64));
      return '<div class="bar-col' + (w.today ? " today" : "") + '"><span class="v">' + w.n +
        '</span><span class="b" style="height:' + h + 'px"></span></div>';
    }).join("");
    $("#barX").innerHTML = s.week.map(function (w) {
      return '<span class="' + (w.today ? "today" : "") + '">' + w.label + "</span>";
    }).join("");

    $("#typeRows").innerHTML = s.types
      .map(function (t) {
        return '<div class="type-row"><div class="type-line"><span class="type-name">' + t.name +
          '<em class="type-exam">考 ' + t.exam + '</em></span><span class="type-num"><b>' + t.rate +
          '%</b> · <span>' + num(t.c) + " / " + num(t.a) + '</span></span></div><div class="type-bar"><i style="width:' + t.rate + '%"></i></div></div>';
      })
      .join("");

    var weak = M.wrongList().slice(0, 3);
    $("#weakList").innerHTML = weak.length
      ? weak.map(function (x) {
          return '<a class="weak-row" href="quiz.html?q=' + x.q[0] + '"><span class="weak-id">#' +
            (M.indexOf(x.q[0]) + 1) + '</span><span class="weak-stem">' + M.esc(clipText(x.q[1], 34)) +
            '</span><span class="weak-n">错 ' + x.n + ' 次</span><svg class="icon" aria-hidden="true"><use href="icons.svg#ic-tabler-chevron-right-outline"></use></svg></a>';
        }).join("")
      : '<p class="weak-empty">还没有错题，继续保持。</p>';
  }

  /* ---------------- 我的 ---------------- */
  function initMe() {
    var s = M.stats();
    var st = M.state;
    $("#psAnswered").textContent = num(s.answered);
    $("#psRate").textContent = s.rate + "%";
    $("#psWrong").textContent = num(s.wrong);
    $("#streakNum").textContent = (st.streak || 0) + " 天";
    $("#bankVer").textContent = num(s.total) + " 题 · 3 种题型";

    function paintSwitch(btn, sw, on) {
      btn.setAttribute("aria-checked", on ? "true" : "false");
      sw.classList.toggle("on", !!on);
    }
    var darkCell = $("#darkCell"), shuffleCell = $("#shuffleCell"), autoCell = $("#autoCell");
    paintSwitch(darkCell, $("#darkSwitch"), st.settings.dark);
    paintSwitch(shuffleCell, $("#shuffleSwitch"), st.settings.shuffle);
    paintSwitch(autoCell, $("#autoSwitch"), st.settings.auto);

    document.querySelectorAll("#fontSeg button").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-v") === (st.settings.font || "md"));
      b.addEventListener("click", function () {
        M.setSetting("font", b.getAttribute("data-v"));
        document.querySelectorAll("#fontSeg button").forEach(function (x) { x.classList.toggle("on", x === b); });
      });
    });

    function bindToggle(btn, sw, key, msg) {
      btn.addEventListener("click", function () {
        var on = !M.state.settings[key];
        M.setSetting(key, on);
        paintSwitch(btn, sw, on);
        M.toast(msg + (on ? "已开启" : "已关闭"));
      });
    }
    bindToggle(darkCell, $("#darkSwitch"), "dark", "纯黑模式");
    bindToggle(shuffleCell, $("#shuffleSwitch"), "shuffle", "打乱选项");
    bindToggle(autoCell, $("#autoSwitch"), "auto", "答对自动下一题");

    $("#exportCell").addEventListener("click", function () {
      M.exportData();
      M.toast("已导出学习数据");
    });

    var scrim = $("#scrim"), sheet = $("#resetSheet");
    $("#resetCell").addEventListener("click", function () { openSheet(sheet, scrim); });
    $("#cancelReset").addEventListener("click", function () { closeSheet(sheet, scrim); });
    scrim.addEventListener("click", function () { closeSheet(sheet, scrim); });
    $("#confirmReset").addEventListener("click", function () {
      M.reset();
      location.reload();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeSheet(sheet, scrim);
    });
  }

  /* ---------------- 答题 ---------------- */
  function initQuiz() {
    var params = new URLSearchParams(location.search);
    var type = params.get("type");
    var retry = params.get("retry") === "1";
    var segments = parseSegments(params);
    if (segments.length) saveRangePref(segments);
    var rangeMode = segments.length > 0;
    var mode = type ? "type" : rangeMode ? "range" : params.get("fav") ? "fav" : params.get("unseen") ? "unseen" : params.get("rand") ? "rand" : "seq";
    var pool = buildPool();
    if (!pool.length) {
      M.toast("这里还没有题目");
      pool = Q.slice();
    }

    var currentId = 0;
    var reveal = false;
    var timer = null;
    var answeredId = 0;

    function parseSegments(p) {
      var raw = p.get("r");
      var arr = [];
      if (raw) {
        raw.split(",").forEach(function (part) {
          var m = /^(\d+)-(\d+)$/.exec(part.trim());
          if (m) arr.push([Number(m[1]), Number(m[2])]);
        });
      } else if (p.get("from") && p.get("to")) {
        arr.push([Number(p.get("from")), Number(p.get("to"))]);
      }
      arr = arr
        .map(function (x) { return [Math.max(1, Math.min(Q.length, x[0])), Math.max(1, Math.min(Q.length, x[1]))]; })
        .map(function (x) { return x[0] <= x[1] ? x : [x[1], x[0]]; })
        .sort(function (a, b) { return a[0] - b[0]; });
      var out = [];
      arr.forEach(function (x) {
        var last = out[out.length - 1];
        if (last && x[0] <= last[1] + 1) last[1] = Math.max(last[1], x[1]);
        else out.push(x.slice());
      });
      return out;
    }

    function buildPool() {
      var list;
      if (mode === "type") list = Q.filter(function (q) { return M.typeOf(q) === type; });
      else if (mode === "range") {
        list = [];
        segments.forEach(function (seg) {
          for (var i = seg[0]; i <= seg[1]; i++) {
            var q = Q[i - 1];
            if (q && list.indexOf(q) === -1) list.push(q);
          }
        });
      } else if (mode === "fav") list = Q.filter(function (q) { return M.isFav(q[0]); });
      else if (mode === "unseen") list = Q.filter(function (q) { return !M.answerOf(q[0]); });
      else list = Q.slice();
      if (mode === "rand") {
        for (var i = list.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var t = list[i]; list[i] = list[j]; list[j] = t;
        }
      }
      return list;
    }

    function rangeLabel() {
      if (!rangeMode) return "";
      if (segments.length === 1) return "范围 " + segments[0][0] + "–" + segments[0][1];
      return segments.length + " 段 · " + pool.length + " 题";
    }
    function chipText(q) {
      if (mode === "type") return M.typeMeta(type).name;
      if (mode === "range") return rangeLabel();
      return M.typeMeta(M.typeOf(q)).name;
    }
    function positionOf(id) {
      var q = M.byId(id);
      return q ? pool.indexOf(q) : -1;
    }
    function absoluteIndex(id) {
      return M.indexOf(id) + 1;
    }

    function nextOpenFrom(id) {
      var p = pool.indexOf(M.byId(id));
      if (p < 0) return null;
      for (var off = 1; off <= pool.length; off++) {
        var q = pool[(p + off) % pool.length];
        if (!M.answerOf(q[0])) return q;
      }
      return null;
    }

    var wanted = Number(params.get("q"));
    var wq = M.byId(wanted);
    if (wq && pool.indexOf(wq) !== -1) currentId = wq[0];
    else {
      var rid = rangeMode ? loadRangeResume(rangeSig(segments)) : 0;
      var rq = rid ? M.byId(rid) : null;
      if (rq && pool.indexOf(rq) !== -1) {
        var nextOpen = retry && M.answerOf(rq[0]) ? nextOpenFrom(rq[0]) : null;
        currentId = nextOpen ? nextOpen[0] : rq[0];
      } else {
        var firstOpen = pool.filter(function (q) { return !M.answerOf(q[0]); })[0] || pool[0];
        currentId = firstOpen[0];
      }
    }

    var qStem = $("#qStem"), qOpts = $("#qOpts"), qFb = $("#qFb");
    var idxEl = $("#qIdx"), chipEl = $("#typeChip"), barEl = $("#quizBar");
    var nextBtn = $("#nextBtn"), prevBtn = $("#prevBtn"), favBtn = $("#favBtn"), favLabel = $("#favLabel"), ttsBtn = $("#ttsBtn");
    var nextLabel = $("#nextLabel");

    function current() { return M.byId(currentId); }

    function render() {
      var q = current();
      var pos = positionOf(q[0]);
      var rec = retry ? (reveal ? M.answerOf(q[0]) : null) : M.answerOf(q[0]);
      var total = rangeMode ? Q.length : pool.length;
      var idx = rangeMode ? absoluteIndex(q[0]) : pos + 1;

      idxEl.textContent = idx;
      $(".quiz-idx .dim").textContent = "/ " + num(total);
      barEl.style.width = ((idx / total) * 100).toFixed(2) + "%";
      chipEl.textContent = chipText(q);
      chipEl.classList.toggle("is-zh", M.typeOf(q) === "zh-en");

      qStem.textContent = q[1];
      qStem.classList.toggle("is-long", q[1].length > 70 || M.typeOf(q) === "en-en");
      qStem.classList.toggle("is-zh", M.isZh(q));

      var order = [0, 1, 2];
      if (M.state.settings.shuffle) {
        for (var i = 2; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var t = order[i]; order[i] = order[j]; order[j] = t;
        }
      }
      var longOpts = M.typeOf(q) === "en-en" || [2, 3, 4].some(function (k) { return q[k].length > 60; });
      qOpts.classList.toggle("is-long", longOpts);
      qOpts.innerHTML = order
        .map(function (k, i) {
          var state = "";
          if (rec) {
            if (k === q[5]) state = "right";
            else if (k === rec.p) state = "wrong";
            else state = "dim";
          }
          return '<button class="opt" type="button" data-i="' + k + '" data-state="' + state + '"' +
            (rec ? " disabled" : "") + '><span class="opt-key">' + "ABC"[i] +
            '</span><span class="opt-text">' + M.esc(q[2 + k]) + "</span></button>";
        })
        .join("");

      if (rec) {
        var letter = "ABC"[q[5]];
        var ok = !!rec.c;
        qFb.innerHTML = '<div class="feedback ' + (ok ? "is-right" : "is-wrong") + '">' +
          '<span class="fb-ic"><svg class="icon" aria-hidden="true"><use href="icons.svg#ic-tabler-' + (ok ? "check" : "x") + '-outline"></use></svg></span>' +
          "<div><b class=\"fb-t\">" + (ok ? "答对了" : "答错了，正确答案是 " + letter) + "</b>" +
          '<p class="fb-s">' + (ok ? "答案 " + letter + " · " + M.esc(q[2 + q[5]]) : "已自动加入错题本 · 本题累计错 " + rec.n + " 次") + "</p></div></div>";
      } else {
        qFb.innerHTML = "";
      }

      favLabel.textContent = M.isFav(q[0]) ? "已收藏" : "收藏";
      favBtn.classList.toggle("on", M.isFav(q[0]));
      favBtn.setAttribute("aria-pressed", M.isFav(q[0]) ? "true" : "false");
      prevBtn.disabled = pos <= 0;
      if (rec) {
        nextLabel.textContent = pos >= pool.length - 1 ? "完成" : "下一题";
      } else {
        nextLabel.textContent = "跳过";
      }

      var p = new URLSearchParams(location.search);
      p.set("q", q[0]);
      try { history.replaceState(null, "", location.pathname + "?" + p.toString()); } catch (e) {}
    }

    function load(id) {
      currentId = id;
      reveal = false;
      window.clearTimeout(timer);
      if (rangeMode) saveRangeResume(rangeSig(segments), id);
      render();
    }

    function go(dir) {
      var pos = positionOf(currentId);
      var target = pos + dir;
      if (target < 0) return;
      if (target >= pool.length) {
        if (M.answerOf(currentId)) location.href = "index.html";
        else M.toast("已经是最后一题");
        return;
      }
      load(pool[target][0]);
    }

    qOpts.addEventListener("click", function (e) {
      var b = e.target.closest(".opt");
      if (!b || b.disabled) return;
      var q = current();
      if (!q || (!retry && M.answerOf(q[0]))) return;
      var picked = Number(b.getAttribute("data-i"));
      reveal = true;
      answeredId = q[0];
      var ok = M.answer(q[0], picked);
      render();
      if (ok && M.state.settings.auto && positionOf(q[0]) < pool.length - 1) {
        timer = window.setTimeout(function () {
          if (currentId === answeredId && !$("#cardDrawer").classList.contains("show")) go(1);
        }, 850);
      }
    });

    nextBtn.addEventListener("click", function () {
      if (M.answerOf(currentId) && positionOf(currentId) === pool.length - 1) {
        location.href = "index.html";
        return;
      }
      go(1);
    });
    prevBtn.addEventListener("click", function () { go(-1); });
    favBtn.addEventListener("click", function () {
      var on = M.toggleFav(currentId);
      M.toast(on ? "已收藏" : "已取消收藏");
      render();
    });
    ttsBtn.addEventListener("click", function () {
      var q = current();
      if (!("speechSynthesis" in window)) { M.toast("当前环境不支持语音朗读"); return; }
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(q[1]);
      u.lang = M.isZh(q) ? "zh-CN" : "en-US";
      u.rate = 0.92;
      window.speechSynthesis.speak(u);
    });

    /* 答题卡 */
    var cardBtn = $("#cardBtn"), cardDrawer = $("#cardDrawer"), cardScrim = $("#cardScrim");
    var cardGrid = $("#cardGrid"), cardScroll = $("#cardScroll"), cardSub = $("#cardSub"), cardStat = $("#cardStat");

    function buildCard() {
      cardGrid.innerHTML = "";
      var frag = document.createDocumentFragment();
      var multi = rangeMode && segments.length > 1;
      var segCursor = 0;
      var done = 0, wrong = 0;
      pool.forEach(function (q, i) {
        var n = rangeMode ? absoluteIndex(q[0]) : i + 1;
        if (multi && segCursor < segments.length && n === segments[segCursor][0]) {
          var head = document.createElement("div");
          head.className = "card-seg-head";
          head.innerHTML = "<span>第 " + num(segments[segCursor][0]) + "–" + num(segments[segCursor][1]) + " 题</span><em>" + num(segments[segCursor][1] - segments[segCursor][0] + 1) + " 题</em>";
          frag.appendChild(head);
          segCursor++;
        }
        var a = M.answerOf(q[0]);
        if (a) { if (a.c) done++; else wrong++; }
        var b = document.createElement("button");
        b.type = "button";
        b.className = "card-cell" + (a ? (a.c ? " is-done" : " is-wrong") : "") + (q[0] === currentId ? " is-cur" : "");
        b.textContent = n;
        b.setAttribute("data-id", q[0]);
        b.setAttribute("aria-label", "第 " + n + " 题，" + (a ? (a.c ? "答对" : "答错") : "未答"));
        frag.appendChild(b);
      });
      cardGrid.appendChild(frag);
      var answered = done + wrong;
      var label;
      if (mode === "range") {
        var rs = segments.slice(0, 2).map(function (p) { return num(p[0]) + "–" + num(p[1]); }).join("、");
        if (segments.length > 2) rs += " 等" + segments.length + "段";
        label = "自选范围 " + rs;
      } else {
        label = mode === "type" ? M.typeMeta(type).name : mode === "fav" ? "我的收藏" : mode === "unseen" ? "未做题目" : mode === "rand" ? "随机练习" : "全部题目";
      }
      cardSub.textContent = label + " · 已答 " + num(answered) + " / " + num(pool.length);
      cardStat.textContent = "答对 " + num(done) + " · 答错 " + num(wrong);
    }

    function openCard() {
      buildCard();
      cardDrawer.classList.add("show");
      cardScrim.classList.add("show");
      cardDrawer.setAttribute("aria-hidden", "false");
      cardBtn.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
      requestAnimationFrame(function () {
        var cur = cardGrid.querySelector(".is-cur");
        if (cur) cardScroll.scrollTop = Math.max(0, cur.offsetTop - cardScroll.clientHeight / 2 + cur.offsetHeight / 2);
      });
    }
    function closeCard() {
      cardDrawer.classList.remove("show");
      cardScrim.classList.remove("show");
      cardDrawer.setAttribute("aria-hidden", "true");
      cardBtn.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
    }
    cardBtn.addEventListener("click", function () {
      if (cardDrawer.classList.contains("show")) closeCard();
      else openCard();
    });
    cardScrim.addEventListener("click", closeCard);
    $("#cardClose").addEventListener("click", closeCard);
    cardGrid.addEventListener("click", function (e) {
      var b = e.target.closest(".card-cell");
      if (!b) return;
      load(Number(b.getAttribute("data-id")));
      closeCard();
    });
    $("#cardJump").addEventListener("click", function () {
      var q = pool.filter(function (x) { return !M.answerOf(x[0]); })[0];
      if (!q) { M.toast("这一范围已经全部答完"); return; }
      load(q[0]);
      closeCard();
    });

    document.addEventListener("keydown", function (e) {
      if (cardDrawer.classList.contains("show")) {
        if (e.key === "Escape") closeCard();
        return;
      }
      if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
      else if (e.key >= "1" && e.key <= "3") {
        var btn = qOpts.querySelector('.opt[data-i="' + (Number(e.key) - 1) + '"]');
        if (btn && !btn.disabled) btn.click();
      }
    });

    render();
  }

  var page = pageName();
  if (page === "index.html") initHome();
  else if (page === "quiz.html") initQuiz();
  else if (page === "wrong.html") initWrong();
  else if (page === "stats.html") initStats();
  else if (page === "me.html") initMe();
})();
