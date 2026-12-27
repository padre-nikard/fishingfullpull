(function () {
  const STATIONS = [
    { id: "power", label: "POWER", name: "Power FM", url: "https://a1.vizitec.com:8001/powerfm.mp3" },
    { id: "auto", label: "AUTO", name: "Авторадио", url: "https://listen.radioking.com/radio/454916/stream/524027" },
    { id: "mixx", label: "MIXX", name: "Радио Микс", url: "https://radio.comnet.bg:12301/radio-mixx.mp3" },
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
  const COLLAPSED_KEY = "ffp_radio_collapsed";

  function isHomePage() {
    const p = window.location.pathname.toLowerCase();
    return p === "/" || p === "/index.html" || p.endsWith("/index.html");
  }

  const savedVol = Number(localStorage.getItem(VOL_KEY));
  const initialVol = Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1 ? savedVol : 0.7;
  const savedStationId = localStorage.getItem(STATION_KEY);
  let currentStation = STATIONS.find((s) => s.id === savedStationId) || STATIONS[0];
  let isCollapsed = localStorage.getItem(COLLAPSED_KEY) === "1";

  if (!window.__ffpRadioAudio) {
    window.__ffpRadioAudio = new Audio();
    window.__ffpRadioAudio.preload = "none";
    window.__ffpRadioAudio.volume = initialVol;
  }
  const audio = window.__ffpRadioAudio;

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
      if (Array.isArray(station.fallbackUrls)) candidates.push(...station.fallbackUrls);
    } else {
      candidates.push(station.url);
    }
    return [...new Set(candidates)];
  }

  function removePlayerBox() {
    const existing = document.getElementById("ffp-radio-wrap");
    if (existing) existing.remove();
  }

  function openRadioPopup() {
    const stationId = localStorage.getItem(STATION_KEY) || currentStation.id || "power";
    const vol = localStorage.getItem(VOL_KEY) || String(audio.volume ?? 0.7);
    const url = `${window.location.origin}/radio-popup.html?station=${encodeURIComponent(stationId)}&vol=${encodeURIComponent(vol)}&autoplay=1`;
    const win = window.open(
      url,
      "ffp_radio_popup",
      "width=330,height=230,resizable=yes,scrollbars=no,toolbar=no,menubar=no,location=no,status=no"
    );
    if (win) {
      win.focus();
      return true;
    }
    return false;
  }

  function mountPlayer() {
    if (!document.body) return;

    if (!isHomePage()) {
      removePlayerBox();
      return;
    }

    if (document.getElementById("ffp-radio-wrap")) return;

    const wrap = document.createElement("div");
    wrap.id = "ffp-radio-wrap";
    if (isCollapsed) wrap.classList.add("is-collapsed");

    wrap.innerHTML = `
      <style>
        #ffp-radio-wrap {
          position: fixed;
          top: 12px;
          left: 12px;
          z-index: 2147483647;
          width: 260px;
          background: rgba(20, 22, 27, 0.96);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(249, 115, 22, 0.55);
          border-radius: 10px;
          padding: 8px 10px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
          font-family: system-ui, -apple-system, sans-serif;
          color: #f3f4f6;
        }
        .ffp-radio-top { display: flex; align-items: center; gap: 5px; }
        .ffp-radio-dot { width: 7px; height: 7px; border-radius: 50%; background: #6b7280; flex-shrink: 0; }
        .ffp-radio-dot.live { background: #f97316; box-shadow: 0 0 8px #f97316; }
        .ffp-radio-btn {
          border: 1px solid rgba(255,255,255,0.16);
          background: #232730;
          color: #fff;
          border-radius: 6px;
          padding: 3px 7px;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          line-height: 1.2;
        }
        .ffp-radio-btn.play { background: #f97316; border-color: #f97316; }
        .ffp-radio-vol { width: 62px; accent-color: #f97316; cursor: pointer; margin-left: auto; }
        .ffp-radio-body { margin-top: 6px; }
        #ffp-radio-wrap.is-collapsed .ffp-radio-body { display: none; }
        .ffp-radio-stations { display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px; }
        .ffp-st-btn {
          border: 1px solid rgba(255,255,255,0.14);
          background: #1a1d24;
          color: #d1d5db;
          border-radius: 6px;
          padding: 4px;
          font-size: 10px;
          font-weight: 700;
          cursor: pointer;
        }
        .ffp-st-btn.active { background: rgba(249,115,22,0.22); border-color: #f97316; color: #fb923c; }
        .ffp-radio-marquee {
          margin-top: 6px;
          overflow: hidden;
          white-space: nowrap;
          font-size: 11px;
          color: #fb923c;
          border-top: 1px solid rgba(255,255,255,0.08);
          padding-top: 4px;
        }
        .ffp-radio-track { display: inline-block; padding-left: 100%; animation: ffp-marquee 14s linear infinite; }
        @keyframes ffp-marquee { 0% { transform: translateX(0); } 100% { transform: translateX(-100%); } }

        @media (max-width: 768px) {
          #ffp-radio-wrap {
            position: relative;
            top: auto;
            left: auto;
            width: calc(100% - 24px);
            margin: 8px auto 10px;
            z-index: 20;
            padding: 6px 8px;
          }
          .ffp-radio-stations { grid-template-columns: repeat(4, 1fr); }
          .ffp-radio-vol { width: 56px; }
        }
      </style>
      <div class="ffp-radio-top">
        <span class="ffp-radio-dot" id="ffp-dot"></span>
        <button type="button" class="ffp-radio-btn play" id="ffp-toggle">▶</button>
        <button type="button" class="ffp-radio-btn" id="ffp-stop">■</button>
        <button type="button" class="ffp-radio-btn" id="ffp-popout" title="Отвори в отделен прозорец">⧉</button>
        <button type="button" class="ffp-radio-btn" id="ffp-collapse" title="Свий / Разпъни">${isCollapsed ? "▸" : "▾"}</button>
        <input type="range" class="ffp-radio-vol" id="ffp-vol" min="0" max="1" step="0.05" value="${audio.volume}" title="Звук">
      </div>
      <div class="ffp-radio-body">
        <div class="ffp-radio-stations" id="ffp-stations">
          ${STATIONS.map((s) => `<button type="button" class="ffp-st-btn" data-station="${s.id}">${s.label}</button>`).join("")}
        </div>
        <div class="ffp-radio-marquee">
          <span class="ffp-radio-track" id="ffp-track">${currentStation.name} • ${audio.paused ? "Готов за пускане" : "В ефир"}</span>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const toggleBtn = document.getElementById("ffp-toggle");
    const stopBtn = document.getElementById("ffp-stop");
    const popoutBtn = document.getElementById("ffp-popout");
    const collapseBtn = document.getElementById("ffp-collapse");
    const volSlider = document.getElementById("ffp-vol");
    const dot = document.getElementById("ffp-dot");
    const track = document.getElementById("ffp-track");
    const stationBtns = Array.from(document.querySelectorAll("#ffp-stations .ffp-st-btn"));

    function syncStations() {
      stationBtns.forEach((b) => b.classList.toggle("active", b.dataset.station === currentStation.id));
    }

    function setState(playing, msg) {
      toggleBtn.textContent = playing ? "⏸" : "▶";
      dot.classList.toggle("live", playing);
      track.textContent = `${currentStation.name} • ${msg}`;
      syncStations();
    }

    async function playStation(station) {
      currentStation = station;
      localStorage.setItem(STATION_KEY, station.id);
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
      setState(false, "Недостъпен стрийм");
    }

    syncStations();
    if (!audio.paused) setState(true, "В ефир");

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

    if (popoutBtn) {
      popoutBtn.addEventListener("click", () => {
        const opened = openRadioPopup();
        if (opened) {
          audio.pause();
          setState(false, "В отделен прозорец");
        } else {
          setState(!audio.paused, "Разреши pop-up в браузъра");
        }
      });
    }

    if (collapseBtn) {
      collapseBtn.addEventListener("click", () => {
        isCollapsed = !isCollapsed;
        localStorage.setItem(COLLAPSED_KEY, isCollapsed ? "1" : "0");
        wrap.classList.toggle("is-collapsed", isCollapsed);
        collapseBtn.textContent = isCollapsed ? "▸" : "▾";
      });
    }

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

  window.addEventListener("popstate", mountPlayer);
  document.addEventListener("ffp:pagechange", mountPlayer);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountPlayer);
  } else {
    mountPlayer();
  }
})();
