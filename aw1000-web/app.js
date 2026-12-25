(() => {
  "use strict";

  const SIGNAL_TIERS = [
    { step: 1,  pct: 10,  rsrp: -120, sinr: -2, ta: 19, color: "#DC2626", glow: "rgba(220,38,38,0.5)",   label: "Weak Signal" },
    { step: 2,  pct: 20,  rsrp: -116, sinr: 1,  ta: 16, color: "#EF4444", glow: "rgba(239,68,68,0.5)",   label: "Weak Signal" },
    { step: 3,  pct: 30,  rsrp: -113, sinr: 3,  ta: 14, color: "#F97316", glow: "rgba(249,115,22,0.5)",  label: "Weak Signal" },
    { step: 4,  pct: 40,  rsrp: -107, sinr: 6,  ta: 12, color: "#FB923C", glow: "rgba(251,146,60,0.5)",  label: "Fair Signal" },
    { step: 5,  pct: 50,  rsrp: -102, sinr: 10, ta: 10, color: "#F59E0B", glow: "rgba(245,158,11,0.5)",  label: "Fair Signal" },
    { step: 6,  pct: 60,  rsrp: -97,  sinr: 14, ta: 8,  color: "#EAB308", glow: "rgba(234,179,8,0.5)",   label: "Good Signal" },
    { step: 7,  pct: 70,  rsrp: -93,  sinr: 18, ta: 7,  color: "#A3E635", glow: "rgba(163,230,53,0.5)",  label: "Good Signal" },
    { step: 8,  pct: 80,  rsrp: -89,  sinr: 22, ta: 6,  color: "#84CC16", glow: "rgba(132,204,22,0.5)",  label: "Good Signal" },
    { step: 9,  pct: 90,  rsrp: -84,  sinr: 26, ta: 5,  color: "#22C55E", glow: "rgba(34,197,94,0.5)",   label: "Excellent Signal" },
    { step: 10, pct: 100, rsrp: -78,  sinr: 30, ta: 4,  color: "#00E676", glow: "rgba(0,230,118,0.55)",  label: "Excellent Signal" }
  ];

  const OS_INSTRUCTIONS = {
    windows: {
      title: "Windows 10 / 11 (PowerShell or Windows Terminal)",
      step1: "1. Connect your PC to the AW1000 Wi-Fi or LAN cable, open PowerShell, and log in:",
      sshCmd: "ssh root@192.168.1.1",
      step2: "2. Once logged into the router, paste this 1-command installer:"
    },
    macos: {
      title: "macOS (Terminal.app)",
      step1: "1. Connect your Mac to the AW1000 Wi-Fi or Ethernet, open Terminal, and log in:",
      sshCmd: "ssh root@192.168.1.1",
      step2: "2. Once logged into the router, paste this 1-command installer:"
    },
    linux: {
      title: "Linux (Ubuntu / Debian / Arch / Fedora)",
      step1: "1. Connect to your AW1000 LAN or overlay VPN, open your terminal, and SSH in:",
      sshCmd: "ssh root@192.168.1.1",
      step2: "2. Once logged into the router, paste this 1-command installer:"
    },
    termux: {
      title: "Android (Termux — No PC Required)",
      step1: "1. Install Termux, run `pkg install openssh`, connect to AW1000 Wi-Fi, and SSH in:",
      sshCmd: "ssh root@192.168.1.1",
      step2: "2. Once logged into the router, paste this 1-command installer:"
    }
  };

  let currentStep = 10;
  let audioCtx = null;

  function renderPreview(stepNum) {
    currentStep = Math.max(1, Math.min(10, Number(stepNum) || 10));
    const tier = SIGNAL_TIERS[currentStep - 1];

    const pctEl = document.getElementById("previewPct");
    const labelEl = document.getElementById("previewLabel");
    const rsrpEl = document.getElementById("previewRsrp");
    const sinrEl = document.getElementById("previewSinr");
    const distEl = document.getElementById("previewDist");
    const stageEl = document.getElementById("previewBars");

    if (pctEl) {
      pctEl.textContent = `${tier.pct}%`;
      pctEl.style.color = tier.step === 1 ? "#E4E4E7" : tier.color;
    }
    if (labelEl) {
      labelEl.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:${tier.color};display:inline-block;"></span> ${tier.label} · Bar ${tier.step}/10`;
    }
    if (rsrpEl) rsrpEl.textContent = `${tier.rsrp} dBm`;
    if (sinrEl) sinrEl.textContent = `${tier.sinr} dB`;
    if (distEl) distEl.textContent = `${Math.round(tier.ta * 39.06)} m (TA ${tier.ta})`;

    if (stageEl) {
      stageEl.innerHTML = SIGNAL_TIERS.map((b) => {
        const lit = b.step <= tier.step;
        const isCurrent = b.step === tier.step;
        const h = 20 + b.step * 8;
        const border = b.step === 1 ? "border-color:#52525B;" : "";
        const style = lit
          ? `height:${h}%;background:${b.color};box-shadow:0 0 12px -1px ${b.glow};opacity:1;${border}`
          : `height:${h}%;background:rgba(148,163,184,0.18);opacity:0.45;${border}`;
        return `
          <div class="bar-col">
            <div class="bar-fill ${lit ? "lit" : ""}" style="${style}"></div>
            <span class="bar-tick tabular ${isCurrent ? "current" : ""}">${b.pct}</span>
          </div>
        `;
      }).join("");
    }
  }

  function playPreviewBeep() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const score = (currentStep - 1) / 9;
      const freq = Math.round(600 + score * 800);
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
      navigator.vibrate?.(40);
    } catch (_) {}
  }

  function selectOsTab(osKey) {
    const info = OS_INSTRUCTIONS[osKey] || OS_INSTRUCTIONS.windows;
    document.querySelectorAll(".os-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-os") === osKey);
    });
    const titleEl = document.getElementById("osTitle");
    const step1El = document.getElementById("osStep1");
    const sshEl = document.getElementById("osSshCmd");
    const step2El = document.getElementById("osStep2");
    if (titleEl) titleEl.textContent = info.title;
    if (step1El) step1El.textContent = info.step1;
    if (sshEl) sshEl.textContent = info.sshCmd;
    if (step2El) step2El.textContent = info.step2;
  }

  const GH_REPO = "sky12388/aw1000-control";
  const ABACUS_NS = "sky12388-aw1000-control";
  const ABACUS_KEY = "visits";

  function fmtNum(n) {
    return typeof n === "number" && Number.isFinite(n) ? n.toLocaleString() : "—";
  }

  async function initSiteCounters() {
    const viewsEl = document.getElementById("statViews");
    const dlEl = document.getElementById("statDownloads");
    const dlBreakEl = document.getElementById("statDownloadsBreak");
    const starsEl = document.getElementById("statStars");

    // 1. Live Page View Counter (Abacus; 1 hit per browser session)
    if (viewsEl) {
      try {
        const hitKey = "aw1000_web_counted";
        const alreadyCounted = sessionStorage.getItem(hitKey) === "1";
        const endpoint = alreadyCounted
          ? `https://abacus.jasoncameron.dev/get/${ABACUS_NS}/${ABACUS_KEY}`
          : `https://abacus.jasoncameron.dev/hit/${ABACUS_NS}/${ABACUS_KEY}`;
        let res = await fetch(endpoint, { cache: "no-store" });
        if (!res.ok && alreadyCounted) {
          res = await fetch(`https://abacus.jasoncameron.dev/hit/${ABACUS_NS}/${ABACUS_KEY}`, { cache: "no-store" });
        }
        if (res.ok) {
          const data = await res.json();
          if (typeof data?.value === "number") {
            viewsEl.textContent = fmtNum(data.value);
            sessionStorage.setItem(hitKey, "1");
          }
        }
      } catch (_) {}
    }

    // 2. Live GitHub Release Downloads & Stars (cached 5 min per session)
    if (dlEl || starsEl) {
      try {
        const cacheKey = "aw1000_gh_stats_v1";
        const cachedRaw = sessionStorage.getItem(cacheKey);
        let stats = null;
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (parsed && Date.now() - parsed.ts < 5 * 60 * 1000) {
            stats = parsed;
          }
        }
        if (!stats) {
          const [repoRes, relRes] = await Promise.all([
            fetch(`https://api.github.com/repos/${GH_REPO}`),
            fetch(`https://api.github.com/repos/${GH_REPO}/releases?per_page=30`)
          ]);
          let stars = null;
          let totalDl = 0;
          let apkDl = 0;
          let routerDl = 0;
          let hasRel = false;

          if (repoRes.ok) {
            const repo = await repoRes.json();
            if (typeof repo?.stargazers_count === "number") stars = repo.stargazers_count;
          }
          if (relRes.ok) {
            const releases = await relRes.json();
            if (Array.isArray(releases)) {
              hasRel = true;
              for (const rel of releases) {
                for (const asset of rel.assets || []) {
                  const c = Number(asset.download_count) || 0;
                  totalDl += c;
                  const name = (asset.name || "").toLowerCase();
                  if (name.endsWith(".apk")) apkDl += c;
                  else if (name.endsWith(".ipk") || name.endsWith(".tar.gz")) routerDl += c;
                }
              }
            }
          }
          stats = { ts: Date.now(), stars, totalDl: hasRel ? totalDl : null, apkDl, routerDl };
          sessionStorage.setItem(cacheKey, JSON.stringify(stats));
        }

        if (starsEl && stats.stars !== null) {
          starsEl.textContent = fmtNum(stats.stars);
        }
        if (dlEl && stats.totalDl !== null) {
          dlEl.textContent = fmtNum(stats.totalDl);
          if (dlBreakEl && (stats.apkDl > 0 || stats.routerDl > 0)) {
            dlBreakEl.textContent = `(${fmtNum(stats.apkDl)} APK · ${fmtNum(stats.routerDl)} Router)`;
          }
        }
      } catch (_) {}
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderPreview(10);
    selectOsTab("windows");
    initSiteCounters();

    const slider = document.getElementById("signalSlider");
    if (slider) {
      slider.addEventListener("input", (e) => {
        renderPreview(e.target.value);
      });
    }

    const beepBtn = document.getElementById("previewBeepBtn");
    if (beepBtn) {
      beepBtn.addEventListener("click", playPreviewBeep);
    }

    document.querySelectorAll(".os-tab").forEach((btn) => {
      btn.addEventListener("click", () => selectOsTab(btn.getAttribute("data-os")));
    });

    // Interactive Hero Radio-Button Feature Selector
    const featureData = {
      telemetry: {
        title: "10-Bar Colorful Signal Telemetry",
        badge: "RSRP + SINR · 1:1 LuCI Parity",
        benefit: "Track 5G NR and LTE Carrier Aggregation in real time with unified 10-tier multi-color signal bars."
      },
      beeper: {
        title: "Acoustic Signal Finder Beeper",
        badge: "Web Audio + Native Haptics",
        benefit: "Aim your router or external antennas by ear with pitch-mapped audio feedback and vibration pulses."
      },
      failover: {
        title: "Smart Auto-Failover (5G SA / NSA / LTE / WLAN)",
        badge: "Multi-WAN · Zero-Drop",
        benefit: "Seamlessly switch between 5G SA, 5G NSA, 4G LTE, and upstream Wi-Fi when a link degrades."
      },
      repeater: {
        title: "Wi-Fi Repeater Wizard",
        badge: "Upstream Scan · ← Back Nav",
        benefit: "Bridge any nearby 2.4 GHz or 5 GHz hotspot as an upstream WAN in seconds with guided setup."
      },
      guardian: {
        title: "Auto-Recovery Guardian",
        badge: "aw1000-wan-guardian · 24/7",
        benefit: "Automatically detects dead links, bufferbloat stalls, and modem hangs to self-heal without manual reboots."
      },
      lifeline: {
        title: "1-Tap Remote Lifeline (NetBird + Tailscale + SSH)",
        badge: "Zero-Touch Overlay VPN",
        benefit: "Reach your router securely from anywhere over NetBird, Tailscale, or SSH with one tap."
      },
      bandlock: {
        title: "5G/4G Band & PCI Cell Lock",
        badge: "AT+GTACT · FG360 Direct",
        benefit: "Pin your modem to the fastest 5G NR and LTE bands or lock onto a specific tower PCI cell."
      },
      ledfx: {
        title: "15 Front-Panel LED FX Presets",
        badge: "aw1000-led-fx · Live Sync",
        benefit: "Customize the 6 front-panel LEDs with Knight Rider, Signal Bar, Traffic, Guardian, or Flight animations."
      },
      skywalkerrgb: {
        title: "SkywalkerRGB Glassmorphism UX",
        badge: "luci-theme-skywalker-rgb",
        benefit: "Replaces stock OpenWrt Bootstrap with a sleek dark glassmorphic UI and floating draggable modals."
      },
      pwa: {
        title: "76 KB Mobile PWA (/app)",
        badge: "sw v49 · Offline-Ready",
        benefit: "Instant-loading 76 KB Progressive Web App hosted directly on your router with zero cloud dependency."
      },
      apk: {
        title: "676 KB Native Android APK",
        badge: "Signed v2+v3 · LAN + VPN",
        benefit: "Lightweight native Android companion with auto-discovery, SSL handling, and backup downloads."
      },
      passwall: {
        title: "1-Click PassWall 2 & SIM Profile Switcher",
        badge: "APN + Node · Instant Toggle",
        benefit: "Swap carrier SIM profiles and PassWall 2 proxy nodes in a single click from the dashboard."
      },
      abslot: {
        title: "Dual-Slot A/B Persistence",
        badge: "/rom Baked · Hard-Reset Safe",
        benefit: "Survives factory resets and firmware upgrades with dual-slot A/B squashfs persistence."
      },
      debloated: {
        title: "Debloated & Snappy RootFS",
        badge: "RootFS 114 MB → 65 MB · +49 MB Free",
        benefit: "Slimmed from 114 MB to 65 MB (+49 MB extra free space) by stripping telco bloatware for faster boots and a zero-lag UI."
      }
    };

    const featurePills = document.getElementById("featurePills");
    const spotlightEl = document.getElementById("featureSpotlight");
    const spotlightTitle = document.getElementById("spotlightTitle");
    const spotlightBadge = document.getElementById("spotlightBadge");
    const spotlightBenefit = document.getElementById("spotlightBenefit");
    const telemetryView = document.getElementById("telemetryPreviewView");
    const dynamicView = document.getElementById("dynamicPreviewView");

    const previewTemplates = {
      beeper: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">Acoustic Alignment · Web Audio</div><div class="dyn-title">Signal Finder Beeper</div></div>
          <span class="badge">880 Hz · -78 dBm</span>
        </div>
        <div class="sonar-bars">
          <div class="sonar-bar" style="height:40%;animation-delay:0s"></div>
          <div class="sonar-bar" style="height:68%;animation-delay:.12s"></div>
          <div class="sonar-bar" style="height:92%;animation-delay:.24s"></div>
          <div class="sonar-bar" style="height:78%;animation-delay:.36s"></div>
          <div class="sonar-bar" style="height:55%;animation-delay:.48s"></div>
          <div class="sonar-bar" style="height:86%;animation-delay:.6s"></div>
        </div>
        <div class="dyn-grid">
          <div class="dyn-tile"><span>Pitch Mapping</span><strong>440 Hz → 1320 Hz</strong></div>
          <div class="dyn-tile"><span>Haptic Pulse</span><strong>Enabled (Android)</strong></div>
        </div>
        <button type="button" class="btn btn-signal" id="dynBeepBtn" style="width:100%;justify-content:center;">🔊 Play Alignment Tone</button>
      `,
      failover: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">Multi-WAN Engine</div><div class="dyn-title">Smart Auto-Failover</div></div>
          <span class="badge">Active: 5G NSA</span>
        </div>
        <div class="dyn-pill-row" data-toggle-group>
          <button type="button" class="dyn-chip is-on">5G SA</button>
          <button type="button" class="dyn-chip">5G NSA</button>
          <button type="button" class="dyn-chip">4G LTE</button>
          <button type="button" class="dyn-chip">WLAN Repeater</button>
        </div>
        <div class="dyn-grid">
          <div class="dyn-tile"><span>Failover Latency</span><strong>&lt; 1.2 s</strong></div>
          <div class="dyn-tile"><span>Probe Target</span><strong>1.1.1.1 · 0% Loss</strong></div>
        </div>
      `,
      repeater: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">Upstream Bridge</div><div class="dyn-title">Wi-Fi Repeater Wizard</div></div>
          <span class="badge">2.4 / 5 GHz</span>
        </div>
        <div class="dyn-grid">
          <div class="dyn-tile"><span>Starlink-5G</span><strong>-54 dBm · WPA2</strong></div>
          <div class="dyn-tile"><span>iPhone-Hotspot</span><strong>-61 dBm · WPA3</strong></div>
        </div>
        <div class="dyn-tile"><span>Navigation</span><strong>Guided Scan → Key → &larr; Back Safe</strong></div>
      `,
      guardian: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">aw1000-wan-guardian</div><div class="dyn-title">Auto-Recovery Guardian</div></div>
          <span class="badge">24/7 Armed</span>
        </div>
        <div class="dyn-grid">
          <div class="dyn-tile"><span>Dead-Link Watch</span><strong>3× Hysteresis OK</strong></div>
          <div class="dyn-tile"><span>Bufferbloat Guard</span><strong>Active (&gt;10 Mbps skip)</strong></div>
          <div class="dyn-tile"><span>Last Heal</span><strong>02h 14m ago</strong></div>
          <div class="dyn-tile"><span>Uptime</span><strong>99.98% Steady</strong></div>
        </div>
      `,
      lifeline: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">Zero-Touch Overlay</div><div class="dyn-title">1-Tap Remote Lifeline</div></div>
          <span class="badge">3 Tunnels Ready</span>
        </div>
        <div class="dyn-pill-row" data-toggle-group>
          <button type="button" class="dyn-chip is-on">NetBird · Connected</button>
          <button type="button" class="dyn-chip is-on">Tailscale · Ready</button>
          <button type="button" class="dyn-chip is-on">SSH :22 · Guarded</button>
        </div>
        <div class="dyn-tile"><span>Firewall Policy</span><strong>Lifeline Interfaces Never Touched</strong></div>
      `,
      bandlock: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">FG360 AT+GTACT</div><div class="dyn-title">5G/4G Band &amp; PCI Lock</div></div>
          <span class="badge">n78 + B28</span>
        </div>
        <div class="dyn-pill-row" data-toggle-multi>
          <button type="button" class="dyn-chip is-on">n78 (3500)</button>
          <button type="button" class="dyn-chip is-on">B28 (700)</button>
          <button type="button" class="dyn-chip">B1 (2100)</button>
          <button type="button" class="dyn-chip">B3 (1800)</button>
        </div>
        <div class="dyn-tile"><span>Locked PCI</span><strong>NR PCI 208 · LTE PCI 302</strong></div>
      `,
      ledfx: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">aw1000-led-fx</div><div class="dyn-title">15 Front-Panel LED FX</div></div>
          <span class="badge">6-LED Array</span>
        </div>
        <div class="dyn-led-bar" id="dynLedBar">
          <div class="dyn-led green"></div><div class="dyn-led cyan"></div><div class="dyn-led green"></div>
          <div class="dyn-led amber"></div><div class="dyn-led cyan"></div><div class="dyn-led red"></div>
        </div>
        <div class="dyn-pill-row" data-toggle-group>
          <button type="button" class="dyn-chip is-on">Knight Rider</button>
          <button type="button" class="dyn-chip">Signal Bar</button>
          <button type="button" class="dyn-chip">Traffic</button>
          <button type="button" class="dyn-chip">Flight</button>
        </div>
      `,
      skywalkerrgb: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">luci-theme-skywalker-rgb</div><div class="dyn-title">SkywalkerRGB Glass UX</div></div>
          <span class="badge">Bootstrap Replaced</span>
        </div>
        <div class="dyn-grid">
          <div class="dyn-tile"><span>Modals</span><strong>Floating &amp; Draggable</strong></div>
          <div class="dyn-tile"><span>Backdrop</span><strong>Glassmorphism Blur</strong></div>
        </div>
        <div class="dyn-tile"><span>Startup Sort</span><strong>A–Z + Boot Priority + Live Search</strong></div>
      `,
      pwa: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">Hosted on Router /app</div><div class="dyn-title">76 KB Mobile PWA</div></div>
          <span class="badge">sw v49</span>
        </div>
        <div class="dyn-grid">
          <div class="dyn-tile"><span>Bundle Size</span><strong>76.1 KB Gzipped</strong></div>
          <div class="dyn-tile"><span>Transport</span><strong>Direct ubus JSON-RPC</strong></div>
        </div>
        <div class="dyn-tile"><span>Offline Cache</span><strong>Instant Load · Zero Cloud</strong></div>
      `,
      apk: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">com.aw1000.control</div><div class="dyn-title">676 KB Android APK</div></div>
          <span class="badge">Signed v2+v3</span>
        </div>
        <div class="dyn-grid">
          <div class="dyn-tile"><span>Auto-Discovery</span><strong>LAN + NetBird Host</strong></div>
          <div class="dyn-tile"><span>Backups</span><strong>Direct .tar.gz Save</strong></div>
        </div>
        <div class="dyn-tile"><span>Native Haptics</span><strong>Vibrator + Web Audio Sync</strong></div>
      `,
      passwall: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">1-Click Switcher</div><div class="dyn-title">PassWall 2 &amp; SIM Profile</div></div>
          <span class="badge">SIM1 Active</span>
        </div>
        <div class="dyn-pill-row" data-toggle-group>
          <button type="button" class="dyn-chip is-on">SIM 1 · 5G</button>
          <button type="button" class="dyn-chip">SIM 2 · Backup</button>
          <button type="button" class="dyn-chip is-on">SG-Node-01</button>
        </div>
        <div class="dyn-tile"><span>Switch Time</span><strong>&lt; 2.0 s Instant Toggle</strong></div>
      `,
      abslot: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">MT6890 Dual-Slot</div><div class="dyn-title">Dual-Slot A/B Persistence</div></div>
          <span class="badge">/rom Baked</span>
        </div>
        <div class="dyn-grid">
          <div class="dyn-tile"><span>Slot A (Active)</span><strong>SkyOS v1.0.17 · OK</strong></div>
          <div class="dyn-tile"><span>Slot B (Standby)</span><strong>Verified Fallback</strong></div>
        </div>
        <div class="dyn-tile"><span>Factory Reset</span><strong>Survives Hard Reset Intact</strong></div>
      `,
      debloated: () => `
        <div class="dyn-head">
          <div><div class="dyn-kicker">SquashFS XZ Optimized</div><div class="dyn-title">Debloated &amp; Snappy RootFS</div></div>
          <span class="badge">+49 MB Free</span>
        </div>
        <div class="dyn-tile">
          <span>Stock RootFS: 114 MB → SkyOS Patched: 65 MB</span>
          <div class="dyn-meter"><div class="dyn-meter-fill" style="width:57%"></div></div>
        </div>
        <div class="dyn-grid">
          <div class="dyn-tile"><span>Space Reclaimed</span><strong>+49 MB Flash</strong></div>
          <div class="dyn-tile"><span>UI Responsiveness</span><strong>Zero-Lag Boot</strong></div>
        </div>
      `
    };

    function renderPreviewStage(key) {
      if (!telemetryView || !dynamicView) return;
      if (key === "telemetry" || !previewTemplates[key]) {
        dynamicView.style.display = "none";
        telemetryView.style.display = "";
        return;
      }
      telemetryView.style.display = "none";
      dynamicView.style.display = "flex";
      dynamicView.innerHTML = previewTemplates[key]();

      const dynBeep = document.getElementById("dynBeepBtn");
      if (dynBeep) {
        dynBeep.addEventListener("click", () => {
          const origBtn = document.getElementById("previewBeepBtn");
          if (origBtn) origBtn.click();
        });
      }
      dynamicView.querySelectorAll("[data-toggle-group] .dyn-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          chip.parentElement.querySelectorAll(".dyn-chip").forEach((c) => c.classList.remove("is-on"));
          chip.classList.add("is-on");
        });
      });
      dynamicView.querySelectorAll("[data-toggle-multi] .dyn-chip").forEach((chip) => {
        chip.addEventListener("click", () => chip.classList.toggle("is-on"));
      });
    }

    if (featurePills && spotlightEl && spotlightTitle && spotlightBadge && spotlightBenefit) {
      featurePills.addEventListener("change", (e) => {
        const input = e.target;
        if (!input || input.name !== "hero-feature") return;
        const item = featureData[input.value];
        if (!item) return;

        featurePills.querySelectorAll(".feature-pill").forEach((pill) => {
          pill.classList.toggle("is-active", pill.contains(input));
        });

        renderPreviewStage(input.value);

        spotlightEl.classList.add("is-updating");
        setTimeout(() => {
          spotlightTitle.textContent = item.title;
          spotlightBadge.textContent = item.badge;
          spotlightBenefit.textContent = item.benefit;
          spotlightEl.classList.remove("is-updating");
        }, 90);
      });
    }

    document.querySelectorAll("[data-copy-target]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-copy-target");
        const el = document.getElementById(id);
        if (!el) return;
        try {
          await navigator.clipboard.writeText(el.textContent.trim());
          const orig = btn.textContent;
          btn.textContent = "Copied ✓";
          btn.classList.add("copied");
          setTimeout(() => {
            btn.textContent = orig;
            btn.classList.remove("copied");
          }, 1800);
        } catch (_) {}
      });
    });
  });
})();
