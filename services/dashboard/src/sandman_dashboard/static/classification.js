(function () {
  "use strict";
  var root = document.getElementById("cl-app");
  var project = root.dataset.project;
  var csrf = root.dataset.csrf;
  var data = null;
  var edits = {};
  var timer = null;
  var lastBlock = null;
  var KNOWN_KINDS = {
    requirements: true,
    documentation: true,
    "architecture-doc": true,
    "architecture-model": true,
    code: true,
    test: true,
    build: true,
    other: true,
    ignored: true
  };

  function $(id) { return document.getElementById(id); }
  function el(tag, text, cls) {
    var e = document.createElement(tag);
    if (text !== undefined && text !== null) { e.textContent = text; }
    if (cls) { e.className = cls; }
    return e;
  }
  function kindClass(kind) {
    return KNOWN_KINDS[kind] ? "cl-kind-" + kind : "cl-kind-other";
  }
  function status(text, error) {
    var s = $("cl-status");
    s.textContent = text || "";
    s.className = error ? "error" : "";
  }
  function request(method, path, body) {
    var headers = {};
    var init = { method: method, credentials: "same-origin", headers: headers };
    if (body) { headers["Content-Type"] = "application/json"; headers["X-CSRF-Token"] = csrf; init.body = JSON.stringify(body); }
    return fetch(path, init).then(function (r) {
      if (r.status === 401) { window.location.href = "/login"; throw new Error("session expired"); }
      return r.json().then(function (j) {
        if (!r.ok) { throw new Error(j.error || "request failed"); }
        return j;
      });
    });
  }

  function effective(node, inherited) {
    if (Object.prototype.hasOwnProperty.call(edits, node.path)) { return edits[node.path]; }
    if (inherited) { return inherited; }
    return null;
  }
  function kindOf(node, inherited) {
    var e = effective(node, inherited);
    if (e) { return e; }
    var ks = Object.keys(node.kinds);
    return ks.length === 1 ? ks[0] : "mixed";
  }
  function touched(node) {
    if (Object.prototype.hasOwnProperty.call(edits, node.path)) { return true; }
    return node.type === "dir" && node.children.some(touched);
  }
  function visible(node, inherited, f) {
    var inh = effective(node, inherited);
    if (node.type === "file") {
      var k = inh || node.kind;
      if (f.kind && k !== f.kind) { return false; }
      if (f.weak && !node.weak) { return false; }
      if (f.changed && !touched(node)) { return false; }
      if (f.search && node.path.toLowerCase().indexOf(f.search) < 0) { return false; }
      return true;
    }
    return node.children.some(function (c) { return visible(c, inh, f); });
  }

  function select(node, inherited) {
    var s = el("select");
    s.dataset.path = node.path;
    var ruleKinds = data.ruleKinds;
    var cur = kindOf(node, inherited);
    if (cur === "mixed") { var m = el("option", "mixed"); m.value = ""; s.appendChild(m); }
    ruleKinds.forEach(function (k) { var o = el("option", k); o.value = k; s.appendChild(o); });
    s.value = cur === "mixed" ? "" : cur;
    s.setAttribute("aria-label", "Kind of " + node.path);
    // Prevent <select> inside <summary> from toggling <details> open/closed
    s.addEventListener("click", function (ev) { ev.stopPropagation(); });
    s.addEventListener("keydown", function (ev) {
      if (ev.key === " " || ev.key === "Enter") { ev.stopPropagation(); }
    });
    s.addEventListener("change", function () {
      if (s.value) {
        Object.keys(edits).forEach(function (p) { if (p.indexOf(node.path + "/") === 0) { delete edits[p]; } });
        edits[node.path] = s.value;
      }
      refresh();
    });
    return s;
  }

  function row(node, inherited, leaf) {
    var r = el("div", null, "cl-row" + (leaf ? " cl-leaf" : ""));
    var nameCls = "cl-name" + (touched(node) ? " cl-edited" : "");
    r.appendChild(el("span", node.name + (node.type === "dir" ? "/" : ""), nameCls));
    if (node.weak) {
      var w = el("span", "Needs review", "cl-weak");
      w.title = "Heuristic classification has low confidence — please review";
      r.appendChild(w);
    }
    r.appendChild(select(node, inherited));
    if (node.type === "dir") {
      r.appendChild(el("span", node.files + (node.files === 1 ? " file" : " files"), "cl-note"));
    } else {
      r.appendChild(el("span", touched(node) ? "edited by you" : (node.source + ": " + node.reason), "cl-note"));
    }
    return r;
  }

  function render(node, inherited, f) {
    if (!visible(node, inherited, f)) { return null; }
    if (node.type === "file") { return row(node, inherited, true); }
    var inh = effective(node, inherited);
    var d = el("details");
    d.dataset.path = node.path;
    var s = el("summary");
    s.appendChild(row(node, inherited, false));
    d.appendChild(s);
    var filtered = f.kind || f.weak || f.changed || f.search;
    d.open = filtered ? true : Object.keys(node.kinds).length > 1 && !inh;
    node.children.forEach(function (c) {
      var e = render(c, inh, f);
      if (e) { d.appendChild(e); }
    });
    return d;
  }

  function filters() {
    return { kind: $("cl-kind").value, weak: $("cl-weak").checked, changed: $("cl-changed").checked, search: $("cl-search").value.toLowerCase() };
  }

  function drawTree() {
    var host = $("cl-tree");
    var scrollX = window.scrollX;
    var scrollY = window.scrollY;
    var active = document.activeElement;
    var activePath = active && host.contains(active) && active.dataset && active.dataset.path ? active.dataset.path : null;

    var openState = {};
    Array.prototype.forEach.call(host.querySelectorAll("details"), function (d) {
      if (d.dataset.path) { openState[d.dataset.path] = d.open; }
    });

    host.textContent = "";
    var f = filters();
    data.tree.children.forEach(function (c) {
      var e = render(c, null, f);
      if (e) { host.appendChild(e); }
    });

    if (!host.childNodes.length) {
      host.appendChild(el("p", "No files match the current filters.", "muted"));
    }

    Array.prototype.forEach.call(host.querySelectorAll("details"), function (d) {
      if (d.dataset.path && Object.prototype.hasOwnProperty.call(openState, d.dataset.path)) {
        d.open = openState[d.dataset.path];
      }
    });

    if (activePath) {
      var selects = host.querySelectorAll("select");
      for (var i = 0; i < selects.length; i++) {
        if (selects[i].dataset.path === activePath) {
          try { selects[i].focus({ preventScroll: true }); } catch (_e) { selects[i].focus(); }
          break;
        }
      }
    }
    window.scrollTo(scrollX, scrollY);
  }

  function drawSummary() {
    var box = $("cl-summary");
    box.textContent = "";
    var ing = data.ingestion;
    var head = "Last ingestion " + (ing ? "#" + ing.seq + (ing.createdAt ? " (" + ing.createdAt + ")" : "") : "none") +
      " · " + data.files + " files · classifier " + (data.classifierVersions.length ? "v" + data.classifierVersions.join(", v") : "unknown");
    box.appendChild(el("div", head, "cl-meta"));

    var kinds = Object.keys(data.kinds);
    if (kinds.length) {
      var bar = el("div");
      bar.id = "cl-bar";
      bar.setAttribute("role", "img");
      bar.setAttribute("aria-label", "Artifact kind distribution");
      var legend = el("ul");
      legend.id = "cl-legend";
      var total = data.files || 1;
      kinds.forEach(function (k) {
        var count = data.kinds[k];
        var pct = Math.round((count / total) * 100);
        var cls = kindClass(k);
        var seg = el("span", null, cls);
        seg.style.flex = String(count);
        seg.title = k + ": " + count + " (" + pct + "%)";
        bar.appendChild(seg);

        var li = el("li");
        li.appendChild(el("span", null, "cl-swatch " + cls));
        li.appendChild(el("span", k));
        li.appendChild(el("span", count + " (" + pct + "%)", "muted"));
        legend.appendChild(li);
      });
      box.appendChild(bar);
      box.appendChild(legend);
    }

    if (data.outdated) { box.appendChild(el("div", "Warning: some artifacts were classified by another classifier version than v" + data.currentClassifierVersion + ". Ingest again to update them.", "cl-warn-msg")); }
    if (data.weak) { box.appendChild(el("div", data.weak + (data.weak === 1 ? " file flagged for review." : " files flagged for review."), "cl-note")); }
    if (data.truncated) { box.appendChild(el("div", "Warning: the file list is truncated.", "cl-warn-msg")); }
    (ing ? ing.warnings : []).forEach(function (w) { box.appendChild(el("div", "Warning: " + w, "cl-warn-msg")); });
    box.hidden = false;
  }

  function currentEdits() {
    return Object.keys(edits).map(function (p) { return { path: p, kind: edits[p] }; });
  }

  function updateBlock() {
    request("POST", "/api/classification/rules", { project: project, edits: currentEdits(), yaml: $("cl-yaml").value })
      .then(function (r) {
        lastBlock = r;
        $("cl-text").textContent = r.block;
        $("cl-diff").textContent = r.diff || "No changes.";
        status("");
      })
      .catch(function (e) { status(e.message, true); });
  }

  function refresh() {
    drawTree();
    clearTimeout(timer);
    timer = setTimeout(updateBlock, 200);
  }

  function copy() {
    if (!lastBlock) { return; }
    var text = $("cl-yaml").value ? lastBlock.fileText : lastBlock.block;
    if (navigator.clipboard) { navigator.clipboard.writeText(text).then(function () { status("Copied to clipboard."); }, function () { status("Copy failed.", true); }); }
  }
  function download() {
    if (!lastBlock) { return; }
    var blob = new Blob([lastBlock.fileText], { type: "text/yaml" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sandman.yaml";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
  }

  var pending = null;
  function closeConfirm() { pending = null; $("cl-confirm").hidden = true; }
  function pickAndPreview() {
    if (!lastBlock) { return; }
    closeConfirm();
    var handle;
    window.showOpenFilePicker({ multiple: false, types: [{ description: "YAML", accept: { "text/yaml": [".yaml", ".yml"] } }] })
      .then(function (hs) {
        handle = hs[0];
        return handle.requestPermission({ mode: "readwrite" });
      })
      .then(function (perm) {
        if (perm !== "granted") { throw new Error("Write permission denied. Nothing was written."); }
        return handle.getFile();
      })
      .then(function (f) { return f.text(); })
      .then(function (text) {
        return request("POST", "/api/classification/rules", { project: project, edits: currentEdits(), yaml: text })
          .then(function (r) { pending = { handle: handle, fileText: r.fileText }; $("cl-confirm-diff").textContent = r.diff || "No changes."; $("cl-confirm").hidden = false; status(""); });
      })
      .catch(function (e) {
        if (e && e.name === "AbortError") { status("Cancelled. Nothing was written."); } else { status(e.message || "Could not read the file.", true); }
      });
  }
  function confirmWrite() {
    if (!pending) { return; }
    var p = pending;
    closeConfirm();
    p.handle.createWritable()
      .then(function (w) { return w.write(p.fileText).then(function () { return w.close(); }); })
      .then(function () { return p.handle.getFile(); })
      .then(function (f) { return f.text(); })
      .then(function (back) {
        if (back === p.fileText) { status("Written and verified."); } else { status("Verification failed: the file differs from the expected text.", true); }
      })
      .catch(function (e) { status("Write failed: " + (e.message || "unknown error"), true); });
  }

  function load() {
    status("Loading...");
    request("GET", "/api/classification?project=" + encodeURIComponent(project)).then(function (d) {
      data = d;
      var sel = $("cl-kind");
      Object.keys(d.kinds).forEach(function (k) { var o = el("option", k); o.value = k; sel.appendChild(o); });
      drawSummary();
      var emptyEl = $("cl-empty");
      if (emptyEl) { emptyEl.hidden = true; }
      $("cl-filters").hidden = false;
      $("cl-tree-wrap").hidden = false;
      $("cl-block").hidden = false;
      status(d.files ? "" : "No current artifacts for this project.");
      refresh();
    }).catch(function (e) { status(e.message, true); });
  }

  if (project) {
    ["cl-kind", "cl-weak", "cl-changed", "cl-search"].forEach(function (id) {
      $(id).addEventListener("input", function () { if (data) { drawTree(); } });
    });
    $("cl-yaml").addEventListener("input", function () { if (data) { refresh(); } });
    $("cl-diff-btn").addEventListener("click", function () { var d = $("cl-diff"); d.hidden = !d.hidden; });
    $("cl-copy").addEventListener("click", copy);
    $("cl-download").addEventListener("click", download);
    if (window.showOpenFilePicker) {
      $("cl-write").hidden = false;
      $("cl-write").addEventListener("click", pickAndPreview);
      $("cl-confirm-ok").addEventListener("click", confirmWrite);
      $("cl-confirm-cancel").addEventListener("click", function () { closeConfirm(); status("Cancelled. Nothing was written."); });
    }
    load();
  }
})();
