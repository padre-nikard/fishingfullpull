(function () {
  const STREAM_URL = "https://a1.vizitec.com:8001/powerfm.mp3";
  const STATION_NAME = "Power FM";

  const audio = new Audio();
  audio.preload = "none";
  audio.volume = 0.7;

  const wrap = document.createElement("div");
  wrap.id = "ffp-radio-wrap";
  wrap.innerHTML = `
    <style>
      #ffp-radio-wrap {
        position: fixed;
        top: 12px;
        left: 12px;
        z-index: 99999;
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
      <input type="range" class="ffp-radio-vol" id="ffp-vol" min="0" max="1" step="0.05" value="0.7" title="Звук">
    </div>
    <div class="ffp-radio-marquee">
      <span class="ffp-radio-track" id="ffp-track">${STATION_NAME} • Готов за пускане</span>
    </div>
  `;

  document.addEventListener("DOMContentLoaded", () => {
    if (!document.getElementById("ffp-radio-wrap")) {
      document.body.appendChild(wrap);
    }

    const toggleBtn = document.getElementById("ffp-toggle");
    const stopBtn = document.getElementById("ffp-stop");
    const volSlider = document.getElementById("ffp-vol");
    const dot = document.getElementById("ffp-dot");
    const track = document.getElementById("ffp-track");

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
      audio.src = STREAM_URL;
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
      audio.volume = Number(volSlider.value);
    });

    document.addEventListener("click", async (e) => {
      const link = e.target.closest("a[href]");
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href || href.startsWith("http") || href.startsWith("#") || href.includes("/admin")) return;
      if (!href.endsWith(".html")) return;

      e.preventDefault();
      try {
        const res = await fetch(href);
        if (!res.ok) {
          window.location.href = href;
          return;
        }
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, "text/html");
        const newMain = doc.querySelector("main");
        const curMain = document.querySelector("main");
        if (newMain && curMain) {
          curMain.innerHTML = newMain.innerHTML;
          document.title = doc.title || document.title;
          window.history.pushState({}, "", href);
        } else {
          window.location.href = href;
        }
      } catch (_) {
        window.location.href = href;
      }
    });
  });
})();
