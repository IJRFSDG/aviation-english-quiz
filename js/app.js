/* 民航维修英语 · 共享数据层
   600 题存在 data/questions.js（window.QDATA），学习记录存 localStorage。 */
(function () {
  "use strict";

  var KEY = "mve.v1";
  var Q = window.QDATA || [];
  var CJK = /[\u3400-\u9fff]/;

  /* 三种考试题型：英译汉 / 汉译英 / 英英释义 */
  var TYPES = [
    { k: "en-zh", name: "英译汉", desc: "英文题干，选中文释义", exam: 20 },
    { k: "zh-en", name: "汉译英", desc: "中文题干，选英文表达", exam: 15 },
    { k: "en-en", name: "英英释义", desc: "英文题干，选英文同义转述", exam: 15 }
  ];

  function typeOf(q) {
    if (CJK.test(q[1])) return "zh-en";
    if (CJK.test(q[2]) || CJK.test(q[3]) || CJK.test(q[4])) return "en-zh";
    return "en-en";
  }

  function typeMeta(k) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].k === k) return TYPES[i];
    return TYPES[0];
  }

  /* 每天答题量：YYYY-MM-DD -> { a: 做题数, c: 答对数 } */
  function dayKey(d) {
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
  }

  function weekdayZh(d) {
    return "日一二三四五六".charAt(d.getDay());
  }

  function seedDaily() {
    var vals = [18, 26, 14, 32, 22, 16, 28];
    var out = {};
    for (var i = 0; i < vals.length; i++) {
      var d = new Date();
      d.setDate(d.getDate() - (vals.length - 1 - i));
      out[dayKey(d)] = { a: vals[i], c: Math.round(vals[i] * 0.83) };
    }
    return out;
  }

  function isZh(q) {
    return CJK.test(q[1]);
  }

  function pickEvery(arr, n) {
    if (!n || !arr.length) return [];
    if (n >= arr.length) return arr.slice();
    if (n === 1) return [arr[0]];
    var out = [];
    for (var i = 0; i < n; i++) {
      out.push(arr[Math.round((i * (arr.length - 1)) / (n - 1))]);
    }
    return out;
  }

  function seed() {
    var enZh = Q.filter(function (q) {
      return typeOf(q) === "en-zh";
    });
    var zhEn = Q.filter(function (q) {
      return typeOf(q) === "zh-en";
    });
    var enEn = Q.filter(function (q) {
      return typeOf(q) === "en-en";
    });

    /* 演示进度：372 题已答 = 英译汉 300 + 汉译英 40 + 英英释义 32
       错 63 = 52 + 7 + 4，对 309。 */
    var ansEnZh = enZh.slice(0, 300);
    var ansZhEn = zhEn.slice(0, 40);
    var ansEnEn = enEn.slice(0, 32);
    var wrongIds = {};
    var wrongQs = pickEvery(ansEnZh, 52).concat(pickEvery(ansZhEn, 7)).concat(pickEvery(ansEnEn, 4));
    wrongQs.forEach(function (q) {
      wrongIds[q[0]] = true;
    });

    var answers = {};
    var answered = ansEnZh.concat(ansZhEn).concat(ansEnEn);
    answered.forEach(function (q, i) {
      var ok = !wrongIds[q[0]];
      answers[q[0]] = {
        p: ok ? q[5] : (q[5] + 1) % 3,
        c: ok ? 1 : 0,
        n: ok ? 0 : 1 + (i % 3),
        t: Date.now() - ((i * 7) % 21) * 864e5 - (i % 11) * 36e5
      };
    });

    var fav = pickEvery(Q, 26).map(function (q) {
      return q[0];
    });

    var lastOpen = Q.filter(function (q) {
      return !answers[q[0]];
    })[0];

    return {
      v: 3,
      answers: answers,
      fav: fav,
      daily: seedDaily(),
      streak: 6,
      today: 28,
      goal: 40,
      last: lastOpen ? lastOpen[0] : Q[0] && Q[0][0],
      settings: { font: "md", dark: false, shuffle: false, auto: true }
    };
  }

  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (raw && (raw.v === 2 || raw.v === 3) && raw.answers) {
        if (raw.v === 2) {
          raw.v = 3;
          raw.settings = raw.settings || {};
          raw.settings.auto = true;
          try {
            localStorage.setItem(KEY, JSON.stringify(raw));
          } catch (e) {}
        }
        raw.settings = Object.assign({ font: "md", dark: false, shuffle: false, auto: true }, raw.settings || {});
        raw.fav = raw.fav || [];
        raw.goal = raw.goal || 40;
        raw.last = raw.last || 476;
        raw.today = typeof raw.today === "number" ? raw.today : 0;
        raw.streak = typeof raw.streak === "number" ? raw.streak : 0;
        if (!raw.daily || typeof raw.daily !== "object") {
          raw.daily = {};
          Object.keys(raw.answers).forEach(function (id) {
            var a = raw.answers[id];
            if (!a || !a.t) return;
            var k = dayKey(new Date(a.t));
            if (!raw.daily[k]) raw.daily[k] = { a: 0, c: 0 };
            raw.daily[k].a++;
            if (a.c) raw.daily[k].c++;
          });
        }
        var todayKey = dayKey(new Date());
        if (!raw.daily[todayKey]) raw.daily[todayKey] = { a: 0, c: 0 };
        if (raw.today > raw.daily[todayKey].a) {
          var totalA = 0, totalC = 0;
          Object.keys(raw.daily).forEach(function (k) {
            totalA += raw.daily[k].a || 0;
            totalC += raw.daily[k].c || 0;
          });
          var rate = totalA ? totalC / totalA : 0.83;
          raw.daily[todayKey].a = raw.today;
          raw.daily[todayKey].c = Math.round(raw.today * rate);
        }
        return raw;
      }
    } catch (e) {
      /* 坏数据直接重种 */
    }
    var s = seed();
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) {}
    return s;
  }

  var state = load();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function applyChrome() {
    var s = state.settings || {};
    if (s.dark) document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    document.documentElement.dataset.font = s.font || "md";
  }

  function byId(id) {
    id = Number(id);
    for (var i = 0; i < Q.length; i++) {
      if (Q[i][0] === id) return Q[i];
    }
    return null;
  }

  function indexOf(id) {
    id = Number(id);
    for (var i = 0; i < Q.length; i++) {
      if (Q[i][0] === id) return i;
    }
    return -1;
  }

  function firstUnanswered() {
    for (var i = 0; i < Q.length; i++) {
      if (!state.answers[Q[i][0]]) return Q[i][0];
    }
    return Q.length ? Q[0][0] : null;
  }

  function answerOf(id) {
    return state.answers[Number(id)] || null;
  }

  function answer(id, picked, persist) {
    var q = byId(id);
    if (!q) return false;
    var prev = state.answers[q[0]];
    var ok = picked === q[5];
    var now = Date.now();
    var key = dayKey(new Date(now));
    if (!state.daily) state.daily = {};
    var d = state.daily[key] || (state.daily[key] = { a: 0, c: 0 });
    if (!prev) {
      d.a++;
      if (ok) d.c++;
    } else if (!!prev.c !== !!ok) {
      d.c = Math.max(0, d.c + (ok ? 1 : -1));
    }
    state.today = d.a;
    if (!prev && d.a === 1) {
      var yKey = dayKey(new Date(now - 864e5));
      var y = state.daily[yKey];
      state.streak = y && y.a > 0 ? (state.streak || 0) + 1 : 1;
    }
    state.answers[q[0]] = {
      p: picked,
      c: ok ? 1 : 0,
      n: ok ? 0 : (prev ? prev.n + 1 : 1),
      t: now
    };
    state.last = q[0];
    if (persist !== false) save();
    return ok;
  }

  function isFav(id) {
    return state.fav.indexOf(Number(id)) !== -1;
  }

  function toggleFav(id) {
    id = Number(id);
    var i = state.fav.indexOf(id);
    if (i === -1) state.fav.push(id);
    else state.fav.splice(i, 1);
    save();
    return i === -1;
  }

  function stats() {
    var answered = 0,
      correct = 0,
      wrong = 0,
      byType = {};

    TYPES.forEach(function (t) {
      byType[t.k] = { k: t.k, name: t.name, exam: t.exam, total: 0, a: 0, c: 0, rate: 0 };
    });

    Q.forEach(function (q) {
      var t = byType[typeOf(q)];
      t.total++;
      var a = state.answers[q[0]];
      if (!a) return;
      answered++;
      t.a++;
      if (a.c) {
        correct++;
        t.c++;
      } else {
        wrong++;
      }
    });

    TYPES.forEach(function (t) {
      var b = byType[t.k];
      b.rate = b.a ? Math.round((b.c / b.a) * 100) : 0;
    });

    var week = [];
    var weekTotal = 0;
    for (var w = 6; w >= 0; w--) {
      var wd = new Date();
      wd.setDate(wd.getDate() - w);
      var wk = dayKey(wd);
      var wc = (state.daily && state.daily[wk] && state.daily[wk].a) || 0;
      weekTotal += wc;
      week.push({ key: wk, label: w === 0 ? "今" : weekdayZh(wd), n: wc, today: w === 0 });
    }

    return {
      total: Q.length,
      answered: answered,
      correct: correct,
      wrong: wrong,
      unseen: Q.length - answered,
      rate: answered ? Math.round((correct / answered) * 100) : 0,
      week: week,
      weekTotal: weekTotal,
      types: TYPES.map(function (t) {
        return byType[t.k];
      }),
      byType: byType,
      fav: state.fav.length
    };
  }

  function wrongList(type) {
    return Q.filter(function (q) {
      var a = state.answers[q[0]];
      return a && !a.c && (!type || typeOf(q) === type);
    })
      .map(function (q) {
        var a = state.answers[q[0]];
        return { q: q, n: a.n, t: a.t };
      })
      .sort(function (a, b) {
        return b.n - a.n || b.t - a.t;
      });
  }

  function nextId(id) {
    var i = indexOf(id);
    if (i === -1 || i === Q.length - 1) return null;
    return Q[i + 1][0];
  }

  function prevId(id) {
    var i = indexOf(id);
    if (i <= 0) return null;
    return Q[i - 1][0];
  }

  function setSetting(k, v) {
    state.settings[k] = v;
    save();
    applyChrome();
  }

  function reset() {
    state = {
      v: 3,
      answers: {},
      fav: [],
      streak: 0,
      today: 0,
      goal: 40,
      last: Q.length ? Q[0][0] : null,
      settings: state.settings
    };
    save();
    applyChrome();
  }

  function exportData() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "维修英语-学习数据.json";
    document.body.appendChild(a);
    a.click();
    URL.revokeObjectURL(a.href);
    a.remove();
  }

  var toastTimer = null;
  function toast(msg) {
    var el = document.querySelector(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    window.clearTimeout(toastTimer);
    requestAnimationFrame(function () {
      el.classList.add("show");
    });
    toastTimer = window.setTimeout(function () {
      el.classList.remove("show");
    }, 1800);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function fmtDate(ts) {
    var d = new Date(ts || Date.now());
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return m + "-" + day;
  }

  function fmt(n) {
    return Number(n).toLocaleString("en-US");
  }

  applyChrome();

  window.MVE = {
    Q: Q,
    state: state,
    TYPES: TYPES,
    typeOf: typeOf,
    typeMeta: typeMeta,
    isZh: isZh,
    byId: byId,
    indexOf: indexOf,
    firstUnanswered: firstUnanswered,
    answerOf: answerOf,
    answer: answer,
    isFav: isFav,
    toggleFav: toggleFav,
    stats: stats,
    wrongList: wrongList,
    nextId: nextId,
    prevId: prevId,
    setSetting: setSetting,
    applyChrome: applyChrome,
    reset: reset,
    exportData: exportData,
    toast: toast,
    esc: esc,
    fmtDate: fmtDate,
    fmt: fmt
  };
})();
