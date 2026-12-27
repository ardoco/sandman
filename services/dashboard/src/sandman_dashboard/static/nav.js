(function () {
  "use strict";
  var btn = document.getElementById("nav-toggle-btn");
  var sidebar = document.getElementById("sidebar");
  if (!btn || !sidebar) { return; }

  var desktop = window.matchMedia("(min-width: 60.0625rem)");

  function setOpen(open) {
    sidebar.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.textContent = open ? "Close" : "Menu";
  }

  btn.addEventListener("click", function () {
    setOpen(!sidebar.classList.contains("is-open"));
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && sidebar.classList.contains("is-open")) {
      setOpen(false);
      btn.focus();
    }
  });

  document.addEventListener("click", function (ev) {
    if (!sidebar.classList.contains("is-open")) { return; }
    if (sidebar.contains(ev.target) || btn.contains(ev.target)) { return; }
    setOpen(false);
  });

  desktop.addEventListener("change", function (ev) {
    if (ev.matches && sidebar.classList.contains("is-open")) {
      setOpen(false);
    }
  });
})();
