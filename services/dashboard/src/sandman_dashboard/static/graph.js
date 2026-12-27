(function () {
  "use strict";
  var root = document.getElementById("graph-app");
  var csrf = root.dataset.csrf;
  var scheme = window.matchMedia("(prefers-color-scheme: dark)");
  var theme = {};
  var pendingRequests = 0;

  function $(id) { return document.getElementById(id); }

  function readTheme() {
    var cs = getComputedStyle(document.documentElement);
    function v(name) { return cs.getPropertyValue("--" + name).trim(); }
    ["surface", "bg", "border", "fg", "muted", "accent", "bad", "warn"].forEach(function (k) {
      theme[k] = v(k);
    });
    theme.found = v("layer-arch") || "#7c3aed";
    theme.dark = scheme.matches;
  }
  function fill(hue) { return "hsl(" + hue + ", " + (theme.dark ? "55%, 52%" : "60%, 78%") + ")"; }
  function styleSheet() {
    return [
      { selector: "node", style: { label: "data(label)", "font-size": 10, "background-color": function (n) { return fill(n.data("hue")); }, color: theme.fg, "text-valign": "bottom", "text-margin-y": 3, "text-wrap": "ellipsis", "text-max-width": 90 } },
      { selector: "edge", style: { label: "data(label)", "font-size": 8, "text-wrap": "ellipsis", "text-max-width": 80, width: 1.2, "curve-style": "bezier", "target-arrow-shape": "triangle", "line-color": theme.muted, "target-arrow-color": theme.muted, color: theme.muted } },
      { selector: "node[status = 'rejected']", style: { "border-width": 3, "border-style": "dashed", "border-color": theme.bad, opacity: 0.7 } },
      { selector: "node[status = 'OPEN'], node[status = 'REOPENED']", style: { "border-width": 3, "border-color": theme.bad } },
      { selector: "node[status = 'candidate']", style: { "border-width": 2, "border-style": "dotted", "border-color": theme.warn } },
      { selector: ".found", style: { "border-width": 4, "border-color": theme.found } },
      { selector: ".path", style: { "line-color": theme.bad, "target-arrow-color": theme.bad, "border-width": 3, "border-color": theme.bad } },
      { selector: ":selected", style: { "border-width": 3, "border-color": theme.accent, "line-color": theme.accent, "target-arrow-color": theme.accent } }
    ];
  }
  readTheme();
  var cy = cytoscape({
    container: document.getElementById("cy"),
    userZoomingEnabled: true,
    userPanningEnabled: true,
    minZoom: 0.1,
    maxZoom: 3,
    wheelSensitivity: 0.3,
    style: styleSheet()
  });
  var selected = null;
  var pathEnds = { source: null, target: null };
  var lastCypher = [];

  function status(text, error) {
    var el = $("status");
    el.textContent = text || "";
    el.className = error ? "error" : "";
  }
  function setLoading(delta) {
    pendingRequests = Math.max(0, pendingRequests + delta);
    $("graph-loading").hidden = pendingRequests === 0;
  }
  function updateEmptyAndLegend() {
    var empty = cy.nodes().length === 0;
    $("graph-empty").hidden = !empty;

    var wrap = $("legend-labels-wrap");
    var list = $("legend-labels");
    list.textContent = "";
    var seen = {};
    cy.nodes().forEach(function (n) {
      var labels = n.data("labels") || [];
      var primary = labels.length ? labels[labels.length - 1] : "Node";
      if (!Object.prototype.hasOwnProperty.call(seen, primary)) {
        seen[primary] = n.data("hue");
      }
    });
    var keys = Object.keys(seen).sort();
    wrap.hidden = keys.length === 0;
    keys.forEach(function (label) {
      var li = document.createElement("li");
      var dot = document.createElement("span");
      dot.className = "legend-dot";
      dot.style.backgroundColor = fill(seen[label]);
      dot.style.borderColor = fill(seen[label]);
      li.appendChild(dot);
      li.appendChild(document.createTextNode(label));
      list.appendChild(li);
    });
  }
  function hue(labels) {
    var key = (labels && labels[labels.length - 1]) || "";
    var h = 0;
    for (var i = 0; i < key.length; i++) { h = (h * 31 + key.charCodeAt(i)) % 360; }
    return h;
  }
  function checked(cls) {
    return Array.prototype.map.call(document.querySelectorAll("input." + cls + ":checked"), function (e) { return e.value; });
  }
  function query(params) {
    var q = new URLSearchParams();
    Object.keys(params).forEach(function (k) {
      var v = params[k];
      if (Array.isArray(v)) { v.forEach(function (x) { q.append(k, x); }); }
      else if (v !== null && v !== undefined && v !== "") { q.append(k, v); }
    });
    return q.toString();
  }
  function get(path, params) {
    setLoading(1);
    return fetch(path + "?" + query(params), { credentials: "same-origin" }).then(function (r) {
      if (r.status === 401) { window.location.href = "/login"; throw new Error("session expired"); }
      return r.json().then(function (body) {
        if (!r.ok) { throw new Error(body.error || "request failed"); }
        return body;
      });
    }).then(function (res) {
      setLoading(-1);
      return res;
    }, function (err) {
      setLoading(-1);
      throw err;
    });
  }
  function add(resp) {
    var fresh = resp.elements.filter(function (e) { return cy.getElementById(e.data.id).empty(); });
    fresh.forEach(function (e) { if (e.group === "nodes") { e.data.hue = hue(e.data.labels); } });
    cy.add(fresh);
    applyFilters();
    if (fresh.length) {
      cy.layout({ name: "cose", animate: false, fit: true, padding: 40, nodeRepulsion: function () { return 40000; }, idealEdgeLength: function () { return 120; }, nodeOverlap: 30 }).run();
    }
    updateEmptyAndLegend();
    status(cy.nodes().length + " nodes, " + cy.edges().length + " edges" + (resp.truncated ? " (truncated at 500 nodes)" : ""));
  }
  function fail(e) { status(e.message, true); }
  function filters() { return { project: $("project").value, labels: checked("filter-label") }; }

  function applyFilters() {
    var labels = checked("filter-label");
    var types = checked("filter-type");
    cy.nodes().forEach(function (n) {
      var ok = !labels.length || n.data("labels").some(function (l) { return labels.indexOf(l) >= 0; });
      n.style("display", ok ? "element" : "none");
    });
    cy.edges().forEach(function (e) {
      var ok = !types.length || types.indexOf(e.data("label")) >= 0;
      e.style("display", ok ? "element" : "none");
    });
  }

  function show(ele) {
    var dl = $("props");
    dl.textContent = "";
    $("props-empty").hidden = true;
    $("properties").hidden = false;
    var data = ele.data();
    var rows = [];
    if (ele.isNode()) { rows.push(["labels", data.labels.join(", ")]); } else { rows.push(["type", data.label]); }
    Object.keys(data.props).forEach(function (k) {
      var v = data.props[k];
      rows.push([k, typeof v === "string" ? v : JSON.stringify(v)]);
    });
    rows.forEach(function (r) {
      var dt = document.createElement("dt");
      var dd = document.createElement("dd");
      dt.textContent = r[0];
      dd.textContent = r[1];
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
    var isNode = ele.isNode();
    $("props-hint").hidden = !isNode;
    $("expand-node").hidden = !isNode;
    $("set-source").hidden = !isNode;
    $("set-target").hidden = !isNode;
  }

  function expandNode(node) {
    if (!node) { return; }
    get("/api/graph/expand", {
      id: node.data("nid"),
      project: $("project").value,
      labels: checked("filter-label"),
      types: checked("filter-type")
    }).then(add).catch(fail);
  }

  // Single-click inspects properties; double-click or button expands neighbors
  cy.on("tap", "node", function (evt) {
    selected = evt.target;
    show(selected);
  });
  cy.on("dbltap", "node", function (evt) {
    selected = evt.target;
    show(selected);
    expandNode(selected);
  });
  cy.on("tap", function (evt) { if (evt.target === cy) { selected = null; $("properties").hidden = true; } });
  cy.on("tap", "edge", function (evt) { selected = null; show(evt.target); });

  $("expand-node").addEventListener("click", function () { expandNode(selected); });

  function setEnd(which) {
    if (!selected) { return; }
    pathEnds[which] = selected.data("nid");
    $("path-" + which).textContent = selected.data("label");
  }
  $("set-source").addEventListener("click", function () { setEnd("source"); });
  $("set-target").addEventListener("click", function () { setEnd("target"); });

  $("start").addEventListener("click", function () {
    var f = filters();
    get("/api/graph/start", { project: f.project, label: $("start-label").value, labels: f.labels }).then(add).catch(fail);
  });
  $("search").addEventListener("click", function () {
    var f = filters();
    get("/api/graph/search", { project: f.project, q: $("search-text").value, labels: f.labels }).then(function (resp) {
      add(resp);
      cy.elements(".found").removeClass("found");
      resp.elements.forEach(function (e) {
        if (e.group === "nodes") { cy.getElementById(e.data.id).addClass("found"); }
      });
    }).catch(fail);
  });
  $("search-text").addEventListener("keydown", function (e) { if (e.key === "Enter") { $("search").click(); } });
  Array.prototype.forEach.call(document.querySelectorAll("input.filter-label, input.filter-type"), function (el) {
    el.addEventListener("change", applyFilters);
  });
  $("path").addEventListener("click", function () {
    if (pathEnds.source === null || pathEnds.target === null) { status("Choose a start and an end node first.", true); return; }
    get("/api/graph/path", { source: pathEnds.source, target: pathEnds.target, hops: $("path-hops").value }).then(function (resp) {
      add(resp);
      cy.elements(".path").removeClass("path");
      resp.elements.forEach(function (e) { cy.getElementById(e.data.id).addClass("path"); });
      if (!resp.found) { status("No path within the hop limit.", true); }
    }).catch(fail);
  });
  function zoom(factor) {
    cy.zoom({ level: Math.min(cy.maxZoom(), Math.max(cy.minZoom(), cy.zoom() * factor)), renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
  }
  $("zoom-in").addEventListener("click", function () { zoom(1.25); });
  $("zoom-out").addEventListener("click", function () { zoom(0.8); });
  $("zoom-fit").addEventListener("click", function () { cy.fit(undefined, 40); });
  $("zoom-selected").addEventListener("click", function () {
    var sel = cy.elements(":selected");
    if (sel.empty()) { status("Select a node or edge first.", true); return; }
    cy.fit(sel, 80);
    if (cy.zoom() > 1.5) { cy.zoom({ level: 1.5, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } }); }
  });
  $("zoom-reset").addEventListener("click", function () { cy.zoom(1); cy.center(); });
  $("toggle-controls").addEventListener("click", function () {
    var ctrl = $("controls");
    ctrl.hidden = !ctrl.hidden;
    $("toggle-controls").setAttribute("aria-expanded", String(!ctrl.hidden));
    cy.resize();
  });
  $("fullscreen").addEventListener("click", function () {
    if (document.fullscreenElement) { document.exitFullscreen(); } else if ($("workspace").requestFullscreen) { $("workspace").requestFullscreen(); }
  });
  document.addEventListener("fullscreenchange", function () {
    $("fullscreen").setAttribute("aria-pressed", String(Boolean(document.fullscreenElement)));
    cy.resize();
    cy.fit(undefined, 40);
  });
  window.addEventListener("resize", function () { cy.resize(); });
  scheme.addEventListener("change", function () {
    readTheme();
    cy.style(styleSheet());
    updateEmptyAndLegend();
  });
  $("clear").addEventListener("click", function () {
    cy.elements().remove();
    selected = null;
    $("properties").hidden = true;
    updateEmptyAndLegend();
    status("");
  });

  function download(href, name) {
    var a = document.createElement("a");
    a.href = href;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  $("export-png").addEventListener("click", function () {
    download(cy.png({ full: true, bg: theme.surface, output: "base64uri" }), "subgraph.png");
  });
  $("export-json").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify(cy.json().elements, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    download(url, "subgraph.json");
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  function table(columns, rows) {
    var wrap = document.createElement("div");
    wrap.className = "scroll";
    var t = document.createElement("table");
    var head = t.createTHead().insertRow();
    columns.forEach(function (c) { var th = document.createElement("th"); th.textContent = c; head.appendChild(th); });
    var body = t.createTBody();
    rows.forEach(function (row) {
      var tr = body.insertRow();
      row.forEach(function (v) { tr.insertCell().textContent = typeof v === "string" ? v : JSON.stringify(v); });
    });
    wrap.appendChild(t);
    return wrap;
  }
  $("cypher-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var out = $("cypher-result");
    out.textContent = "";
    $("cypher-add").hidden = true;
    $("cypher-status").className = "";
    $("cypher-status").textContent = "Running...";
    setLoading(1);
    fetch("/api/cypher", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
      body: JSON.stringify({ cypher: $("cypher").value })
    }).then(function (r) {
      if (r.status === 401) { window.location.href = "/login"; throw new Error("session expired"); }
      return r.json().then(function (body) {
        if (!r.ok) { throw new Error(body.error || "request failed"); }
        return body;
      });
    }).then(function (resp) {
      setLoading(-1);
      $("cypher-status").textContent = resp.rows.length + " rows" + (resp.truncated ? " (truncated)" : "");
      out.appendChild(table(resp.columns, resp.rows));
      lastCypher = resp.elements;
      $("cypher-add").hidden = !lastCypher.length;
    }).catch(function (e) {
      setLoading(-1);
      $("cypher-status").textContent = e.message;
      $("cypher-status").className = "error";
    });
  });
  $("cypher-add").addEventListener("click", function () { add({ elements: lastCypher, truncated: false }); });
})();
