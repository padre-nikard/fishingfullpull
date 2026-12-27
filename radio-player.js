(function () {
  const STREAM_URL = "https://a1.vizitec.com:8001/powerfm.mp3";
  const STATION_NAME = "Power FM";
  const VOL_KEY = "ffp_radio_vol";

  const savedVol = Number(localStorage.getItem(VOL_KEY));
  const initialVol = Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1 ? savedVol : 0.7;

  const audio = new Audio();
  audio.preload = "none";
  audio.volume = initialVol;

  const wrap = document.createElement("div");
  wrap.id = "ffp-radio-wrap";
  wrap.innerHTML = `
    <style>
      #ffp-radio-wrap {
        position: fixed;
        top: 12px;
        left: 12px;
        z-index: 2147483647;
        width: 235px;
        background: rgba(20, 22, 27, 0.94);
        backdrop-filter: blur(8px);
        border: 1px solid rgba(249, 115, 22, 0.55);
        border-radius: 10px;
        padding: 8px 10px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
        font-family: system-ui, -apple-system, sans-serif;
        color: #f3f4f6;
      }
      .ffp-radio-top {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .ffp-radio-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #6b7280;
        flex-shrink: 0;
      }
      .ffp-radio-dot.live {
        background: #f97316;
        box-shadow: 0 0 8px #f97316;
      }
      .ffp-radio-btn {
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: #232730;
        color: #fff;
        border-radius: 6px;
        padding: 3px 8px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
      }
      .ffp-radio-btn.play {
        background: #f97316;
        border-color: #f97316;
      }
      .ffp-radio-vol {
        width: 64px;
        accent-color: #f97316;
        cursor: pointer;
        margin-left: auto;
      }
      .ffp-radio-marquee {
        margin-top: 6px;
        overflow: hidden;
        white-space: nowrap;
        font-size: 11px;
        color: #fb923c;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        padding-top: 4px;
      }
      .ffp-radio-track {
        display: inline-block;
        padding-left: 100%;
        animation: ffp-marquee 14s linear infinite;
      }
      @keyframes ffp-marquee {
        0% { transform: translateX(0); }
        100% { transform: translateX(-100%); }
      }
    </style>
    <div class="ffp-radio-top">
      <span class="ffp-radio-dot" id="ffp-dot"></span>
      <button type="button" class="ffp-radio-btn play" id="ffp-toggle">▶</button>
      <button type="button" class="ffp-radio-btn" id="ffp-stop">■</button>
      <input type="range" class="ffp-radio-vol" id="ffp-vol" min="0" max="1" step="0.05" value="${initialVol}" title="Звук">
    </div>
    <div class="ffp-radio-marquee">
      <span class="ffp-radio-track" id="ffp-track">${STATION_NAME} • Готов за пускане</span>
    </div>
  `;

  function mountPlayer() {
    if (!document.body) return;
    if (!document.getElementById("ffp-radio-wrap")) {
      document.body.appendChild(wrap);
    }

    const toggleBtn = document.getElementById("ffp-toggle");
    const stopBtn = document.getElementById("ffp-stop");
    const volSlider = document.getElementById("ffp-vol");
    const dot = document.getElementById("ffp-dot");
    const track = document.getElementById("ffp-track");

    if (!toggleBtn || toggleBtn.dataset.bound) return;
    toggleBtn.dataset.bound = "1";

    function setState(playing, label) {
      toggleBtn.textContent = playing ? "⏸" : "▶";
      dot.classList.toggle("live", playing);
      track.textContent = `${STATION_NAME} • ${label}`;
    }

    toggleBtn.addEventListener("click", async () => {
      if (!audio.paused) {
        audio.pause();
        setState(false, "Пауза");
        return;
      }
      if (!audio.src) audio.src = STREAM_URL;
      setState(false, "Свързване...");
      try {
        await audio.play();
        setState(true, "В ефир");
      } catch (_) {
        setState(false, "Стриймът е блокиран или недостъпен");
      }
    });

    stopBtn.addEventListener("click", () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      setState(false, "Спряно");
    });

    volSlider.addEventListener("input", () => {
      const val = Number(volSlider.value);
      audio.volume = val;
      localStorage.setItem(VOL_KEY, String(val));
    });
  }

  async function navigateSpa(targetUrl, push = true) {
    try {
      const res = await fetch(targetUrl.toString(), { cache: "no-store" });
      if (!res.ok) {
        window.location.href = targetUrl.toString();
        return;
      }
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      const newMain = doc.querySelector("main");
      const curMain = document.querySelector("main");
      if (!newMain || !curMain) {
        window.location.href = targetUrl.toString();
        return;
      }

      curMain.innerHTML = newMain.innerHTML;
      document.title = doc.title || document.title;

      // Преизпълнява inline скриптовете вътре в <main> (ако има такива, напр. за галерия/видеа)
      curMain.querySelectorAll("script").forEach((oldScript) => {
        const s = document.createElement("script");
        for (const attr of oldScript.attributes) s.setAttribute(attr.name, attr.value);
        s.textContent = oldScript.textContent;
        oldScript.replaceWith(s);
      });

      if (push) {
        window.history.pushState({}, "", targetUrl.pathname + targetUrl.search + targetUrl.hash);
      }
      mountPlayer();
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (_) {
      window.location.href = targetUrl.toString();
    }
  }

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest("a[href]");
    if (!link) return;
    if (link.hasAttribute("download") || link.getAttribute("target") === "_blank") return;

    const rawHref = link.getAttribute("href");
    if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) return;

    const url = new URL(link.href, window.location.origin);
    if (url.origin !== window.location.origin) return;
    if (url.pathname.startsWith("/admin")) return;

    e.preventDefault();
    navigateSpa(url, true);
  });

  window.addEventListener("popstate", () => {
    navigateSpa(new URL(window.location.href), false);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountPlayer);
  } else {
    mountPlayer();
  }
})();
