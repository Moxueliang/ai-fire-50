(function (global) {
  "use strict";

  var REPO_GITHUB = "https://github.com/Moxueliang/ai-fire-50";
  var REPO_GITEE = "https://gitee.com/paulmark/ai-fire-50";
  var BOOTSTRAP_PROMPT =
    "去读这个仓库 " + REPO_GITHUB + " ，并且按照它说的方法，帮我实现 50 岁退休的目标。";

  function getMetaScheme() {
    var m = document.querySelector('meta[name="color-scheme"]');
    return m ? m.getAttribute("content") : "light dark";
  }

  function setMetaScheme(val) {
    var m = document.querySelector('meta[name="color-scheme"]');
    if (m) m.setAttribute("content", val);
  }

  function getSystemScheme() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function getRenderedScheme() {
    var cur = getMetaScheme();
    if (cur === "dark" || cur === "light") return cur;
    return getSystemScheme();
  }

  function notifyThemeChange() {
    window.dispatchEvent(
      new CustomEvent("aifire:themechange", { detail: { theme: getRenderedScheme() } })
    );
  }

  function toggleTheme() {
    var currentRendered = getRenderedScheme();
    var target = currentRendered === "dark" ? "light" : "dark";
    var sys = getSystemScheme();
    var nextMeta = target === sys ? "light dark" : target;

    setMetaScheme(nextMeta);
    try {
      if (nextMeta === "light dark") {
        localStorage.removeItem("color-scheme");
      } else {
        localStorage.setItem("color-scheme", target);
      }
    } catch (_) {
      /* ignore blocked storage */
    }
    notifyThemeChange();
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch (_) {}
    document.body.removeChild(ta);
  }

  function copyText(text, btn, doneLabel) {
    var label = doneLabel || "已复制 ✓";
    function markDone() {
      if (!btn) return;
      var old = btn.dataset.origText || btn.textContent;
      btn.dataset.origText = old;
      btn.textContent = label;
      btn.classList.add("is-done");
      clearTimeout(btn._copyTimer);
      btn._copyTimer = setTimeout(function () {
        btn.textContent = old;
        btn.classList.remove("is-done");
      }, 2000);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(markDone, function () {
        fallbackCopy(text);
        markDone();
      });
    } else {
      fallbackCopy(text);
      markDone();
    }
  }

  function initLightbox() {
    var triggers = document.querySelectorAll("[data-lightbox-trigger]");
    if (!triggers.length) return;

    var dialog = null;
    var titleEl = null;
    var bodyEl = null;
    var capEl = null;

    function ensureDialog() {
      if (dialog) return dialog;
      dialog = document.getElementById("aifireLightbox");
      if (!dialog) {
        dialog = document.createElement("dialog");
        dialog.id = "aifireLightbox";
        dialog.className = "lightbox";
        dialog.setAttribute("closedby", "any");
        dialog.setAttribute("aria-labelledby", "aifireLightboxTitle");
        dialog.innerHTML =
          '<div class="lightbox__bar">' +
            '<h1 class="lightbox__title" id="aifireLightboxTitle"></h1>' +
            '<form method="dialog"><button class="lightbox__close" type="submit" autofocus aria-label="关闭放大视图">关闭 ✕</button></form>' +
          '</div>' +
          '<div class="lightbox__body" id="aifireLightboxBody"></div>' +
          '<div class="lightbox__caption" id="aifireLightboxCaption"></div>';
        document.body.appendChild(dialog);
      }

      titleEl = dialog.querySelector("#aifireLightboxTitle");
      bodyEl = dialog.querySelector("#aifireLightboxBody");
      capEl = dialog.querySelector("#aifireLightboxCaption");

      // Fallback for browsers without native dialog closedby="any" (e.g. Safari)
      if (!("closedBy" in HTMLDialogElement.prototype)) {
        var isOutside = function (ev) {
          var r = dialog.getBoundingClientRect();
          return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
        };
        var pressedOutside = false;
        dialog.addEventListener("pointerdown", function (ev) {
          pressedOutside = isOutside(ev);
        });
        dialog.addEventListener("pointerup", function (ev) {
          if (pressedOutside && isOutside(ev)) dialog.close();
          pressedOutside = false;
        });
      }

      dialog.addEventListener("close", function () {
        dialog.returnValue = "";
        if (bodyEl) bodyEl.innerHTML = "";
      });

      return dialog;
    }

    triggers.forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        var img = trigger.querySelector("img");
        var src = trigger.getAttribute("data-lightbox-src") || (img && (img.currentSrc || img.src)) || "";
        var title = trigger.getAttribute("data-lightbox-title") || (img && img.alt) || "图片预览";
        var caption = trigger.getAttribute("data-lightbox-caption") || "";
        if (!src) return;
        ensureDialog();
        bodyEl.innerHTML = "";
        var lbImg = document.createElement("img");
        lbImg.className = "lightbox__img";
        lbImg.id = "aifireLightboxImg";
        lbImg.src = src;
        lbImg.alt = (img && img.alt) || title;
        bodyEl.appendChild(lbImg);
        titleEl.textContent = title;
        capEl.textContent = caption;
        capEl.hidden = !caption;
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      });
    });
  }

  function init() {
    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.addEventListener("click", toggleTheme);
    });

    initLightbox();

    window.addEventListener("storage", function (ev) {
      if (ev.key === "color-scheme") {
        setMetaScheme(ev.newValue || "light dark");
        notifyThemeChange();
      }
    });

    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var onChange = function () {
        if (getMetaScheme() === "light dark") notifyThemeChange();
      };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  global.AiFireSite = {
    REPO_GITHUB: REPO_GITHUB,
    REPO_GITEE: REPO_GITEE,
    BOOTSTRAP_PROMPT: BOOTSTRAP_PROMPT,
    getRenderedScheme: getRenderedScheme,
    toggleTheme: toggleTheme,
    copyText: copyText,
  };
})(window);
