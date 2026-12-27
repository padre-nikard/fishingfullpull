(function () {
  const STATIONS = [
    {
      id: "power",
      label: "POWER",
      name: "Power FM",
      url: "https://a1.vizitec.com:8001/powerfm.mp3"
    },
    {
      id: "auto",
      label: "AUTO",
      name: "Авторадио",
      url: "https://listen.radioking.com/radio/454916/stream/524027"
    },
    {
      id: "mixx",
      label: "MIXX",
      name: "Радио Микс",
      url: "https://radio.comnet.bg:12301/radio-mixx.mp3"
    },
    {
      id: "maya",
      label: "MAYA",
      name: "Радио Maya",
      url: "https://radio.rn-tv.com:8000/listen.pls?sid=1",
      fallbackUrls: [
        "https://radio.rn-tv.com:8000/;stream.mp3",
        "https://radio.rn-tv.com:8000/stream"
      ]
    }
  ];

  const VOL_KEY = "ffp_radio_vol";
  const STATION_KEY = "ffp_radio_station";

  const savedVol = Number(localStorage.getItem(VOL_KEY));
  const initialVol = Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1 ? savedVol : 0.7;

  const savedStationId = localStorage.getItem(STATION_KEY);
  let currentStation = STATIONS.find((s) => s.id === savedStationId) || STATIONS[0];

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
        width: 245px;
        background: rgba(20, 22, 27, 0.95);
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
        width: 68px;
        accent-color: #f97316;
        cursor: pointer;
        margin-left: auto;
      }
      .ffp-radio-stations {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 4px;
        margin-top: 6px;
      }
      .ffp-st-btn {
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: #1a1d24;
        color: #d1d5db;
        border-radius: 6px;
        padding: 4px 4px;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.3px;
        cursor: pointer;
        transition: background 0.15s, border-color 0.15s, color 0.15s;
      }
      .ffp-st-btn.active {
        background: rgba(249, 115, 22, 0.22);
        border-color: #f97316;
        color: #fb923c;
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
    <div class="ffp-radio-stations" id="ffp-stations">
      ${STATIONS.map(
        (s) => `<button type="button" class="ffp-st-btn" data-station="${s.id}">${s.label}</button>`
      ).join("")}
    </div>
    <div class="ffp-radio-marquee">
      <span class="ffp-radio-track" id="ffp-track">${currentStation.name} • Готов за пускане</span>
    </div>
  `;

  async function resolveStreamUrls(station) {
    const candidates = [];
    if (station.url.includes(".pls")) {
      try {
        const res = await fetch(station.url, { cache: "no-store" });
        if (res.ok) {
          const text = await res.text();
          const match = text.match(/^File\d+\s*=\s*(.+)$/im);
          if (match && match[1]) {
            const parsed = match[1].trim();
            candidates.push(parsed.startsWith("http://") ? parsed.replace(/^http:\/\//i, "https://") : parsed);
          }
        }
      } catch (_) {}
      if (Array.isArray(station.fallbackUrls)) {
        candidates.push(...station.fallbackUrls);
      }
    } else {
      candidates.push(station.url);
    }
    return [...new Set(candidates)];
  }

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
    const stationBtns = Array.from(document.querySelectorAll("#ffp-stations .ffp-st-btn"));

    function syncStationButtons() {
      stationBtns.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.station === currentStation.id);
      });
    }

    function setState(playing, label) {
      toggleBtn.textContent = playing ? "⏸" : "▶";
      dot.classList.toggle("live", playing);
      track.textContent = `${currentStation.name} • ${label}`;
      syncStationButtons();
    }

    async function playStation(station) {
      currentStation = station;
      localStorage.setItem(STATION_KEY, station.id);
      syncStationButtons();
      audio.pause();
      setState(false, "Свързване...");

      const urls = await resolveStreamUrls(station);
      for (const url of urls) {
        audio.src = url;
        audio.load();
        try {
          await audio.play();
          setState(true, "В ефир");
          return;
        } catch (_) {}
      }
      setState(false, "Стриймът е блокиран или недостъпен");
    }

    if (!toggleBtn || toggleBtn.dataset.bound) {
      syncStationButtons();
      return;
    }
    toggleBtn.dataset.bound = "1";
    syncStationButtons();

    toggleBtn.addEventListener("click", async () => {
      if (!audio.paused) {
        audio.pause();
        setState(false, "Пауза");
        return;
      }
      if (!audio.src) {
        await playStation(currentStation);
        return;
      }
      setState(false, "Свързване...");
      try {
        await audio.play();
        setState(true, "В ефир");
      } catch (_) {
        await playStation(currentStation);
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

    stationBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = STATIONS.find((s) => s.id === btn.dataset.station);
        if (picked) playStation(picked);
      });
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

      curMain.querySelectorAll("script").forEach((oldScript) => {
        const s = document.createElement("script");
        for (const attr of oldScript.attributes) s.setAttribute(attr.name, attr.value);
        s.textContent = oldScript.textContent;
        oldScript.replaceWith(s);
      });

      doc.querySelectorAll("script[data-spa-reload]").forEach((oldScript) => {
  const s = document.createElement("script");
  for (const attr of oldScript.attributes) {
    s.setAttribute(attr.name, attr.value);
  }
  s.textContent = oldScript.textContent;
  document.body.appendChild(s);
});

document.dispatchEvent(new CustomEvent("ffp:pagechange", {
  detail: { pathname: targetUrl.pathname }
}));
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
