(function () {
  "use strict";
  var root = document.getElementById("history");
  var range = root.dataset.range;
  var scheme = window.matchMedia("(prefers-color-scheme: dark)");
  var CHARTS = [
    { id: "chart-health", title: "Health (0 down, 1 degraded, 2 up)", series: ["health"], step: true, unit: "health" },
    { id: "chart-tasks", title: "Active tasks", series: ["active_tasks"], unit: "count" },
    { id: "chart-requests", title: "LLM requests per interval", series: ["llm_requests"], unit: "count" },
    { id: "chart-tokens", title: "LLM tokens per interval (in + out)", series: ["llm_tokens_in", "llm_tokens_out"], sum: true, unit: "count" },
    { id: "chart-cost", title: "LLM cost per interval (USD)", series: ["llm_cost"], unit: "usd" },
    { id: "chart-errors", title: "LLM errors per interval", series: ["llm_errors"], unit: "count" },
    { id: "chart-traverse", title: "Traverse memory", series: ["traverse_memory"], unit: "bytes" }
  ];
  var CHART_HEIGHT = 220;
  var lastData = null;
  var entries = [];
  var resizeObserver = null;
  var rafResize = 0;

  function readTheme() {
    var cs = getComputedStyle(document.documentElement);
    function v(name, fallback) {
      return cs.getPropertyValue(name).trim() || fallback;
    }
    var palette = [
      v("--accent", "#1d4ed8"),
      v("--ok", "#0f766e"),
      v("--layer-arch", "#7c3aed"),
      v("--warn", "#b45309"),
      v("--bad", "#b91c1c"),
      v("--info", "#0369a1"),
      v("--layer-test", "#059669"),
      v("--muted", "#4b5568")
    ];
    return {
      fg: v("--fg", "#121826"),
      muted: v("--muted", "#4b5568"),
      border: v("--border", "#d7dde8"),
      surface: v("--surface", "#ffffff"),
      accent: v("--accent", "#1d4ed8"),
      ok: v("--ok", "#0f766e"),
      warn: v("--warn", "#b45309"),
      bad: v("--bad", "#b91c1c"),
      palette: palette
    };
  }

  function formatBytes(v) {
    if (v === null || v === undefined || isNaN(v)) { return "--"; }
    var abs = Math.abs(v);
    if (abs >= 1073741824) { return (v / 1073741824).toFixed(abs >= 10737418240 ? 1 : 2) + " GiB"; }
    if (abs >= 1048576) { return (v / 1048576).toFixed(abs >= 104857600 ? 0 : 1) + " MiB"; }
    if (abs >= 1024) { return (v / 1024).toFixed(0) + " KiB"; }
    return Math.round(v) + " B";
  }

  function formatCost(v) {
    if (v === null || v === undefined || isNaN(v)) { return "--"; }
    if (v === 0) { return "$0"; }
    return "$" + v.toFixed(v < 0.01 ? 4 : 2);
  }

  function formatHealth(v) {
    if (v === null || v === undefined || isNaN(v)) { return "--"; }
    if (v >= 1.5) { return "2 (up)"; }
    if (v >= 0.5) { return "1 (degraded)"; }
    return "0 (down)";
  }

  function formatCount(v) {
    if (v === null || v === undefined || isNaN(v)) { return "--"; }
    return Number.isInteger(v) ? v.toLocaleString() : v.toFixed(1);
  }

  function valueFormatter(unit) {
    if (unit === "bytes") { return function (_u, v) { return formatBytes(v); }; }
    if (unit === "usd") { return function (_u, v) { return formatCost(v); }; }
    if (unit === "health") { return function (_u, v) { return formatHealth(v); }; }
    return function (_u, v) { return formatCount(v); };
  }

  function axisValues(unit) {
    if (unit === "bytes") {
      return function (_u, splits) { return splits.map(formatBytes); };
    }
    if (unit === "usd") {
      return function (_u, splits) { return splits.map(formatCost); };
    }
    if (unit === "health") {
      return function (_u, splits) {
        return splits.map(function (v) { return v === 0 ? "down" : v === 1 ? "deg" : v === 2 ? "up" : ""; });
      };
    }
    return undefined;
  }

  function merge(chart, data) {
    var keys = {};
    chart.series.forEach(function (s) {
      Object.keys(data.series[s] || {}).forEach(function (k) { keys[k] = true; });
    });
    var names = Object.keys(keys).sort();
    var times = {};
    names.forEach(function (k) {
      chart.series.forEach(function (s) {
        ((data.series[s] || {})[k] || []).forEach(function (p) { times[p[0]] = true; });
      });
    });
    var xs = Object.keys(times).map(Number).sort(function (a, b) { return a - b; });
    var index = {};
    xs.forEach(function (t, i) { index[t] = i; });
    var columns = names.map(function (k) {
      var col = xs.map(function () { return null; });
      chart.series.forEach(function (s) {
        ((data.series[s] || {})[k] || []).forEach(function (p) {
          var i = index[p[0]];
          col[i] = chart.sum ? (col[i] || 0) + p[1] : p[1];
        });
      });
      return col;
    });
    return { names: names, data: [xs].concat(columns) };
  }

  function innerWidth(holder) {
    var cs = getComputedStyle(holder);
    var pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    return Math.max(Math.floor(holder.clientWidth - pad), 240);
  }

  function clearPlots() {
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    entries.forEach(function (entry) { entry.plot.destroy(); });
    entries = [];
  }

  function drawEmpty(holder, title) {
    holder.className = "chart chart-empty";
    var heading = document.createElement("div");
    heading.className = "chart-empty-title";
    heading.textContent = title;
    var note = document.createElement("div");
    note.className = "chart-empty-body";
    note.textContent = "No samples in this range yet.";
    holder.appendChild(heading);
    holder.appendChild(note);
  }

  function drawAll(data) {
    clearPlots();
    var theme = readTheme();
    var axisFont = "11px system-ui, -apple-system, sans-serif";
    var emptyCount = 0;

    CHARTS.forEach(function (chart) {
      var holder = document.getElementById(chart.id);
      holder.textContent = "";
      holder.className = "chart";
      var merged = merge(chart, data);
      if (merged.names.length === 0) {
        emptyCount += 1;
        drawEmpty(holder, chart.title);
        return;
      }
      var width = innerWidth(holder);
      var yAxis = {
        stroke: theme.muted,
        font: axisFont,
        grid: { stroke: theme.border, width: 1 },
        ticks: { stroke: theme.border, width: 1 },
        size: chart.unit === "bytes" ? 72 : 56
      };
      var fmtAxis = axisValues(chart.unit);
      if (fmtAxis) { yAxis.values = fmtAxis; }

      var xAxis = {
        stroke: theme.muted,
        font: axisFont,
        grid: { stroke: theme.border, width: 1 },
        ticks: { stroke: theme.border, width: 1 }
      };

      var scales = { x: { time: true, range: [data.from, data.to] } };
      if (chart.unit === "health") {
        scales.y = { auto: false, range: [-0.15, 2.15] };
      }

      var fmtVal = valueFormatter(chart.unit);
      var opts = {
        width: width,
        height: CHART_HEIGHT,
        title: chart.title,
        scales: scales,
        axes: [xAxis, yAxis],
        cursor: { drag: { x: true, y: false } },
        series: [{}].concat(merged.names.map(function (name, i) {
          var s = {
            label: name,
            stroke: theme.palette[i % theme.palette.length],
            width: 2,
            spanGaps: true,
            value: fmtVal
          };
          if (chart.step) { s.paths = uPlot.paths.stepped({ align: 1 }); }
          return s;
        }))
      };
      var plot = new uPlot(opts, merged.data, holder);
      entries.push({ holder: holder, plot: plot });
    });

    var statusEl = document.getElementById("history-status");
    if (statusEl) {
      if (emptyCount === CHARTS.length) {
        statusEl.className = "msg";
        statusEl.textContent = "No samples collected in this range yet. Samples are recorded every 30 s.";
      } else {
        statusEl.className = "";
        statusEl.textContent = "";
      }
    }

    if (typeof ResizeObserver !== "undefined" && entries.length) {
      resizeObserver = new ResizeObserver(function () {
        if (rafResize) { cancelAnimationFrame(rafResize); }
        rafResize = requestAnimationFrame(function () {
          entries.forEach(function (entry) {
            var w = innerWidth(entry.holder);
            if (w !== entry.plot.width) {
              entry.plot.setSize({ width: w, height: CHART_HEIGHT });
            }
          });
        });
      });
      entries.forEach(function (entry) { resizeObserver.observe(entry.holder); });
    }
  }

  scheme.addEventListener("change", function () {
    if (lastData) { drawAll(lastData); }
  });

  fetch("/api/history?range=" + encodeURIComponent(range), { credentials: "same-origin" }).then(function (r) {
    if (r.status === 401) { window.location.href = "/login"; throw new Error("session expired"); }
    if (!r.ok) { throw new Error("request failed"); }
    return r.json();
  }).then(function (data) {
    lastData = data;
    drawAll(data);
  }).catch(function (e) {
    var statusEl = document.getElementById("history-status");
    if (statusEl) {
      statusEl.className = "msg error";
      statusEl.textContent = e.message;
    }
  });
})();
