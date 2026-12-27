/* SkyOS Simple UX / Classic View for /admin/modem/3ginfo-lite */
(function () {
  if (window.location.pathname.indexOf('3ginfo-lite') === -1) return;

  var LS_KEY = 'skyos_3g_ux';
  function getMode() { return localStorage.getItem(LS_KEY) || 'simple'; }
  function setMode(m) { localStorage.setItem(LS_KEY, m); applyMode(); }

  function txt(id) {
    var el = document.getElementById(id);
    return el ? (el.textContent || '').trim() : '';
  }

  function buildVerdict() {
    var pctStr = txt('signal') || '0%';
    var pct = parseInt(pctStr, 10) || 0;
    var mode = txt('mode') || 'LTE';
    var band = txt('pband') || txt('band') || '';
    var rsrp = txt('rsrp') || '--';
    var sinr = txt('sinr') || '--';
    var is5g = /5G|NR/i.test(mode);

    var quality = pct >= 80 ? 'Very Strong & Stable' : pct >= 55 ? 'Good & Reliable' : pct >= 30 ? 'Moderate' : 'Weak Signal';
    var useCase = pct >= 70 ? 'Ready for 4K & Gaming' : pct >= 45 ? 'Good for HD Streaming & Calls' : 'Basic Browsing';
    var color = pct >= 70 ? '#34d399' : pct >= 45 ? '#fbbf24' : '#f87171';
    var nrNote = is5g
      ? '5G NR is active on this tower.'
      : 'No 5G NR cell detected nearby — LTE is currently preferred for stability.';

    return {
      headline: pctStr + ' · ' + quality + (band ? ' (' + mode + ' ' + band + ')' : ' (' + mode + ')') + ' — ' + useCase,
      color: color,
      nrNote: nrNote,
      meta: 'RSRP: ' + rsrp + ' · SINR: ' + sinr
    };
  }

  function ensureUI() {
    var main = document.getElementById('maincontent') || document.querySelector('.main-right') || document.body;
    if (!main || document.getElementById('skyos-ux-bar')) return;

    var bar = document.createElement('div');
    bar.id = 'skyos-ux-bar';
    bar.style.cssText = 'display:flex;justify-content:flex-end;align-items:center;gap:8px;margin-bottom:12px;';
    bar.innerHTML =
      '<div style="display:inline-flex;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.28);border-radius:999px;padding:3px;">' +
      '<button id="uxBtnSimple" style="padding:6px 14px;border-radius:999px;border:none;font-size:12px;font-weight:700;cursor:pointer;">Simple UX</button>' +
      '<button id="uxBtnClassic" style="padding:6px 14px;border-radius:999px;border:none;font-size:12px;font-weight:700;cursor:pointer;">Classic View</button>' +
      '</div>';

    var simpleWrap = document.createElement('div');
    simpleWrap.id = 'skyos-simple-wrap';
    simpleWrap.innerHTML =
      '<div id="skyos-verdict-card" style="background:rgba(15,23,42,0.82);border:1px solid rgba(52,211,153,0.35);border-radius:14px;padding:16px 18px;margin-bottom:14px;">' +
      '  <div id="skyos-verdict-title" style="font-size:1.05rem;font-weight:800;margin-bottom:6px;">Analyzing signal...</div>' +
      '  <div id="skyos-verdict-nr" style="font-size:0.86rem;color:#cbd5e1;margin-bottom:4px;"></div>' +
      '  <div id="skyos-verdict-meta" style="font-size:0.78rem;color:#94a3b8;font-family:monospace;"></div>' +
      '</div>' +
      '<div style="background:rgba(15,23,42,0.75);border:1px solid rgba(148,163,184,0.22);border-radius:14px;padding:14px 18px;margin-bottom:14px;">' +
      '  <div style="font-size:0.9rem;font-weight:800;margin-bottom:8px;">1-Click Smart Tower &amp; Band Mode</div>' +
      '  <div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      '    <a href="/cgi-bin/sky/admin/modem/lockband" style="padding:7px 12px;border-radius:10px;background:rgba(16,185,129,0.18);border:1px solid rgba(16,185,129,0.45);color:#34d399;text-decoration:none;font-size:12px;font-weight:700;">Recommended (Auto / 5G+LTE)</a>' +
      '    <a href="/cgi-bin/sky/admin/modem/cellscan" style="padding:7px 12px;border-radius:10px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.38);color:#38bdf8;text-decoration:none;font-size:12px;font-weight:700;">Scan Neighbor Towers</a>' +
      '  </div>' +
      '</div>' +
      '<details id="skyos-adv-drawer" style="margin-bottom:14px;">' +
      '  <summary style="cursor:pointer;padding:10px 14px;border-radius:12px;background:rgba(30,41,59,0.75);border:1px solid rgba(148,163,184,0.24);font-weight:700;font-size:0.88rem;color:#e2e8f0;">Advanced RF Telemetry (RX0-RX3, MIMO, MCS)</summary>' +
      '  <div id="skyos-adv-slot" style="margin-top:10px;"></div>' +
      '</details>';

    main.insertBefore(simpleWrap, main.firstChild);
    main.insertBefore(bar, simpleWrap);

    document.getElementById('uxBtnSimple').onclick = function () { setMode('simple'); };
    document.getElementById('uxBtnClassic').onclick = function () { setMode('classic'); };
  }

  function applyMode() {
    ensureUI();
    var m = getMode();
    var simpleWrap = document.getElementById('skyos-simple-wrap');
    var btnS = document.getElementById('uxBtnSimple');
    var btnC = document.getElementById('uxBtnClassic');
    var advSlot = document.getElementById('skyos-adv-slot');
    var main = document.getElementById('maincontent') || document.querySelector('.main-right') || document.body;
    if (!simpleWrap || !btnS || !btnC) return;

    if (m === 'simple') {
      simpleWrap.style.display = 'block';
      btnS.style.background = 'linear-gradient(135deg,#10b981,#34d399)';
      btnS.style.color = '#042f2e';
      btnC.style.background = 'transparent';
      btnC.style.color = '#94a3b8';
      Array.prototype.slice.call(main.children).forEach(function (ch) {
        if (ch.id !== 'skyos-ux-bar' && ch.id !== 'skyos-simple-wrap' && advSlot && ch.parentNode === main) {
          advSlot.appendChild(ch);
        }
      });
    } else {
      simpleWrap.style.display = 'none';
      btnC.style.background = 'linear-gradient(135deg,#10b981,#34d399)';
      btnC.style.color = '#042f2e';
      btnS.style.background = 'transparent';
      btnS.style.color = '#94a3b8';
      if (advSlot) {
        Array.prototype.slice.call(advSlot.children).forEach(function (ch) {
          main.appendChild(ch);
        });
      }
    }
  }

  function refreshVerdict() {
    var v = buildVerdict();
    var t = document.getElementById('skyos-verdict-title');
    var n = document.getElementById('skyos-verdict-nr');
    var m = document.getElementById('skyos-verdict-meta');
    if (t) { t.textContent = v.headline; t.style.color = v.color; }
    if (n) n.textContent = v.nrNote;
    if (m) m.textContent = v.meta;
  }

  setTimeout(function () { applyMode(); refreshVerdict(); }, 600);
  setInterval(refreshVerdict, 2000);
})();
