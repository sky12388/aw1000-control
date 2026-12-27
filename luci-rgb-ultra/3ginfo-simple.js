/* SkyOS Simple UX / Classic View (SkywalkerRGB Glassmorphism) for /admin/modem/3ginfo-lite */
(function () {
  if (window.location.pathname.indexOf('3ginfo-lite') === -1) return;

  var LS_KEY = 'skyos_3g_ux';
  var BAR_COLORS = ['#ef4444','#f97316','#f59e0b','#eab308','#84cc16','#22c55e','#10b981','#14b8a6','#06b6d4','#34d399'];
  var histPct = [], histSinr = [], histTemp = [];

  function getMode() { return localStorage.getItem(LS_KEY) || 'simple'; }
  function setMode(m) { localStorage.setItem(LS_KEY, m); applyMode(); }

  function txt(id) {
    var el = document.getElementById(id);
    return el ? (el.textContent || '').trim() : '';
  }

  function findMetric(id, regex) {
    var v = txt(id);
    if (v && v !== '--' && v !== '-') return v;
    var cells = document.querySelectorAll('#skyos-adv-slot td, #skyos-adv-slot th, #maincontent td');
    for (var i = 0; i < cells.length - 1; i++) {
      if (regex.test(cells[i].textContent || '')) {
        var next = (cells[i + 1].textContent || '').trim();
        if (next && next !== '--') return next;
      }
    }
    return '--';
  }

  function parseNum(s, def) {
    var m = String(s || '').match(/-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : def;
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
      '<div id="skyos-verdict-card" style="background:linear-gradient(135deg,rgba(15,23,42,0.92),rgba(30,41,59,0.82));border:1px solid rgba(52,211,153,0.38);border-radius:16px;padding:18px 20px;margin-bottom:14px;box-shadow:0 12px 32px rgba(0,0,0,0.35);">' +
      '  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;margin-bottom:12px;">' +
      '    <div>' +
      '      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">' +
      '        <span id="skyos-pct-big" style="font-size:2rem;font-weight:900;color:#34d399;line-height:1;">--%</span>' +
      '        <span id="skyos-rat-badge" style="padding:4px 10px;border-radius:999px;font-size:0.75rem;font-weight:800;background:rgba(56,189,248,0.18);border:1px solid rgba(56,189,248,0.4);color:#38bdf8;">LTE</span>' +
      '        <span id="skyos-band-pills" style="display:inline-flex;gap:6px;flex-wrap:wrap;"></span>' +
      '      </div>' +
      '      <div id="skyos-verdict-title" style="font-size:0.98rem;font-weight:750;color:#f8fafc;">Analyzing signal...</div>' +
      '      <div id="skyos-verdict-nr" style="font-size:0.82rem;color:#cbd5e1;margin-top:3px;"></div>' +
      '    </div>' +
      '    <div id="skyos-10bars" style="display:flex;align-items:flex-end;gap:4px;height:44px;"></div>' +
      '  </div>' +
      '  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:12px;">' +
      '    <div style="background:rgba(2,6,23,0.45);padding:10px 12px;border-radius:12px;border:1px solid rgba(148,163,184,0.15);">' +
      '      <div style="display:flex;justify-content:space-between;font-size:0.78rem;margin-bottom:6px;"><span style="color:#94a3b8;">Signal Power (RSRP)</span><strong id="skyos-rsrp-lbl" style="color:#34d399;">--</strong></div>' +
      '      <div style="height:8px;background:rgba(148,163,184,0.2);border-radius:999px;overflow:hidden;"><div id="skyos-rsrp-bar" style="height:100%;width:0%;background:linear-gradient(90deg,#f59e0b,#34d399);transition:width .4s;"></div></div>' +
      '    </div>' +
      '    <div style="background:rgba(2,6,23,0.45);padding:10px 12px;border-radius:12px;border:1px solid rgba(148,163,184,0.15);">' +
      '      <div style="display:flex;justify-content:space-between;font-size:0.78rem;margin-bottom:6px;"><span style="color:#94a3b8;">Signal Purity (SINR)</span><strong id="skyos-sinr-lbl" style="color:#38bdf8;">--</strong></div>' +
      '      <div style="height:8px;background:rgba(148,163,184,0.2);border-radius:999px;overflow:hidden;"><div id="skyos-sinr-bar" style="height:100%;width:0%;background:linear-gradient(90deg,#8b5cf6,#38bdf8,#34d399);transition:width .4s;"></div></div>' +
      '    </div>' +
      '  </div>' +
      '  <div style="background:rgba(2,6,23,0.45);padding:10px 12px;border-radius:12px;border:1px solid rgba(148,163,184,0.15);">' +
      '    <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:#94a3b8;margin-bottom:4px;"><span>Live Signal, SINR &amp; Thermal °C (60 samples)</span><span id="skyos-temp-lbl" style="color:#fbbf24;">--°C · ● Live</span></div>' +
      '    <svg id="skyos-spark" viewBox="0 0 300 54" style="width:100%;height:54px;display:block;"></svg>' +
      '  </div>' +
      '  <div id="skyos-radar-card" style="display:none;margin-top:12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;">' +
      '    <div style="background:rgba(2,6,23,0.55);padding:10px 12px;border-radius:12px;border:1px solid rgba(52,211,153,0.3);">' +
      '      <div style="font-size:0.75rem;color:#94a3b8;">Current 4G LTE Strength</div>' +
      '      <div id="skyos-radar-lte" style="font-size:0.9rem;font-weight:800;color:#34d399;margin-top:3px;">--</div>' +
      '    </div>' +
      '    <div style="background:rgba(2,6,23,0.55);padding:10px 12px;border-radius:12px;border:1px solid rgba(139,92,246,0.3);">' +
      '      <div style="font-size:0.75rem;color:#94a3b8;">Best Nearby 5G NR Signal</div>' +
      '      <div id="skyos-radar-nr" style="font-size:0.9rem;font-weight:800;color:#c4b5fd;margin-top:3px;">Scanning...</div>' +
      '    </div>' +
      '  </div>' +
      '</div>' +
      '<div style="background:rgba(15,23,42,0.78);border:1px solid rgba(148,163,184,0.22);border-radius:14px;padding:14px 18px;margin-bottom:14px;">' +
      '  <div style="font-size:0.9rem;font-weight:800;margin-bottom:10px;color:#f8fafc;">Smart RAT Priority &amp; Neighbor Towers</div>' +
      '  <div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      '    <a href="/cgi-bin/sky/admin/modem/lockband" style="padding:8px 14px;border-radius:12px;background:linear-gradient(135deg,#10b981,#34d399);color:#042f2e;text-decoration:none;font-size:12px;font-weight:800;">Auto Priority (5G SA → NSA → LTE)</a>' +
      '    <a href="/cgi-bin/sky/admin/modem/lockband" style="padding:8px 14px;border-radius:12px;background:rgba(139,92,246,0.2);border:1px solid rgba(139,92,246,0.45);color:#c4b5fd;text-decoration:none;font-size:12px;font-weight:700;">Force 5G</a>' +
      '    <a href="/cgi-bin/sky/admin/modem/lockband" style="padding:8px 14px;border-radius:12px;background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.45);color:#fde68a;text-decoration:none;font-size:12px;font-weight:700;">Stable 4G LTE</a>' +
      '    <button id="skyos-scan-btn" type="button" style="padding:8px 14px;border-radius:12px;background:rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.45);color:#7dd3fc;font-size:12px;font-weight:700;cursor:pointer;">Scan Neighbor Towers ↓</button>' +
      '    <button id="skyos-sqm-btn" type="button" style="padding:8px 14px;border-radius:12px;background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.45);color:#fde68a;font-size:12px;font-weight:700;cursor:pointer;">Gaming SQM: OFF</button>' +
      '    <button id="skyos-bench-btn" type="button" style="padding:8px 14px;border-radius:12px;background:rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.45);color:#34d399;font-size:12px;font-weight:700;cursor:pointer;">Benchmark This Tower</button>' +
      '  </div>' +
      '  <div id="skyos-bench-out" style="margin-top:10px;font-size:0.78rem;color:#cbd5e1;"></div>' +
      '</div>' +
      '<details id="skyos-adv-drawer" style="margin-bottom:14px;">' +
      '  <summary style="cursor:pointer;padding:10px 14px;border-radius:12px;background:rgba(30,41,59,0.75);border:1px solid rgba(148,163,184,0.24);font-weight:700;font-size:0.88rem;color:#e2e8f0;">Advanced RF Telemetry (RX0-RX3, MIMO, MCS, Neighbor Cells)</summary>' +
      '  <div id="skyos-adv-slot" style="margin-top:10px;"></div>' +
      '</details>';

    main.insertBefore(simpleWrap, main.firstChild);
    main.insertBefore(bar, simpleWrap);

    document.getElementById('uxBtnSimple').onclick = function () { setMode('simple'); };
    document.getElementById('uxBtnClassic').onclick = function () { setMode('classic'); };
    document.getElementById('skyos-scan-btn').onclick = function () {
      runNrRadar();
      var d = document.getElementById('skyos-adv-drawer');
      if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    };
    document.getElementById('skyos-sqm-btn').onclick = function () {
      var btn = this;
      var next = btn.dataset.mode === 'gaming' ? 'max' : 'gaming';
      fetch('/cgi-bin/sky-enthusiast?action=sqm_set&mode=' + next, { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d.error) { alert(d.message || d.error); return; }
          btn.dataset.mode = d.mode;
          btn.textContent = d.mode === 'gaming' ? 'Gaming SQM (cake): ON' : 'Gaming SQM: OFF';
        }).catch(function () {});
    };
    document.getElementById('skyos-bench-btn').onclick = function () {
      var out = document.getElementById('skyos-bench-out');
      if (out) out.textContent = 'Running tower benchmark (ping + speed)...';
      fetch('/cgi-bin/sky-enthusiast?action=bench', { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d.error) { if (out) out.textContent = d.message || d.error; return; }
          if (out) out.textContent = 'Latest: ' + (d.mbps || '--') + ' Mbps · ' + (d.ping || '--') + ' ms (Saved to Leaderboard)';
        }).catch(function () { if (out) out.textContent = 'Benchmark failed'; });
    };
  }

  function runNrRadar() {
    var lteEl = document.getElementById('skyos-radar-lte');
    var nrEl = document.getElementById('skyos-radar-nr');
    if (nrEl) nrEl.textContent = 'Scanning 5G NR...';
    fetch('/cgi-bin/sky-nr-scan', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (lteEl && d.lte) {
          lteEl.textContent = (d.lte.pct || '--') + '% · ' + (d.lte.rsrp || '--') + ' dBm · SINR ' + (d.lte.sinr || '--') + ' dB';
        }
        if (nrEl && d.nr) {
          if (!d.nr.found) {
            nrEl.textContent = 'No 5G NR detected — Stay on LTE';
            nrEl.style.color = '#fbbf24';
          } else {
            var v = d.nr.pct >= 55 ? '5G Strong (' + d.nr.pct + '%) — Ready to Switch' : '5G Weak (' + d.nr.pct + '%) — Stay on LTE';
            nrEl.textContent = (d.nr.band || 'NR') + ' · ' + v;
            nrEl.style.color = d.nr.pct >= 55 ? '#34d399' : '#fbbf24';
          }
        }
      }).catch(function () { if (nrEl) nrEl.textContent = 'Scan unavailable'; });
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
      btnS.style.background = 'linear-gradient(135deg,#10b981,#34d399)'; btnS.style.color = '#042f2e';
      btnC.style.background = 'transparent'; btnC.style.color = '#94a3b8';
      Array.prototype.slice.call(main.children).forEach(function (ch) {
        if (ch.id !== 'skyos-ux-bar' && ch.id !== 'skyos-simple-wrap' && advSlot && ch.parentNode === main) advSlot.appendChild(ch);
      });
    } else {
      simpleWrap.style.display = 'none';
      btnC.style.background = 'linear-gradient(135deg,#10b981,#34d399)'; btnC.style.color = '#042f2e';
      btnS.style.background = 'transparent'; btnS.style.color = '#94a3b8';
      if (advSlot) Array.prototype.slice.call(advSlot.children).forEach(function (ch) { main.appendChild(ch); });
    }
  }

  function drawSpark() {
    var svg = document.getElementById('skyos-spark');
    if (!svg || histPct.length < 2) return;
    function pts(arr, maxV) {
      return arr.map(function (v, i) {
        var x = (i / Math.max(1, arr.length - 1)) * 300;
        var y = 50 - (Math.max(0, Math.min(maxV, v)) / maxV) * 44;
        return x.toFixed(1) + ',' + y.toFixed(1);
      }).join(' ');
    }
    svg.innerHTML =
      '<polyline fill="none" stroke="#34d399" stroke-width="2" points="' + pts(histPct, 100) + '"/>' +
      '<polyline fill="none" stroke="#38bdf8" stroke-width="2" points="' + pts(histSinr, 30) + '"/>' +
      (histTemp.length > 1 ? '<polyline fill="none" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="3,2" points="' + pts(histTemp, 95) + '"/>' : '');
  }

  function refreshVerdict() {
    var pctStr = txt('signal') || '0%';
    var pct = parseInt(pctStr, 10) || 0;
    var mode = txt('mode') || 'LTE';
    var pband = findMetric('pband', /Primary Band|Band/i);
    var rsrpStr = findMetric('rsrp', /RSRP/i);
    var sinrStr = findMetric('sinr', /SINR/i);
    var rsrpVal = parseNum(rsrpStr, -95);
    var sinrVal = parseNum(sinrStr, 10);

    var rsrpPct = Math.max(5, Math.min(100, Math.round(((rsrpVal + 130) / 70) * 100)));
    var sinrPct = Math.max(5, Math.min(100, Math.round(((sinrVal + 5) / 35) * 100)));

    var elPct = document.getElementById('skyos-pct-big');
    var elRat = document.getElementById('skyos-rat-badge');
    var elBands = document.getElementById('skyos-band-pills');
    var elTitle = document.getElementById('skyos-verdict-title');
    var elNr = document.getElementById('skyos-verdict-nr');
    var elBars = document.getElementById('skyos-10bars');

    if (elPct) elPct.textContent = pctStr;
    if (elRat) elRat.textContent = mode;
    if (elBands && pband !== '--') {
      elBands.innerHTML = '<span style="padding:3px 9px;border-radius:999px;font-size:0.72rem;font-weight:700;background:rgba(16,185,129,0.18);border:1px solid rgba(16,185,129,0.4);color:#34d399;">' + pband + '</span>';
    }
    var quality = pct >= 80 ? 'Very Strong & Stable' : pct >= 55 ? 'Good & Reliable' : pct >= 30 ? 'Moderate' : 'Weak Signal';
    var useCase = pct >= 70 ? 'Ready for 4K & Gaming' : pct >= 45 ? 'Good for HD Streaming' : 'Basic Browsing';
    if (elTitle) elTitle.textContent = quality + ' — ' + useCase;
    if (elNr) elNr.textContent = /5G|NR/i.test(mode) ? '5G NR active on this tower.' : 'No 5G NR cell detected nearby — LTE is currently preferred for stability.';

    if (elBars) {
      var activeBars = Math.round(pct / 10);
      var html = '';
      for (var i = 0; i < 10; i++) {
        var h = 10 + i * 3.4;
        var bg = i < activeBars ? BAR_COLORS[i] : 'rgba(148,163,184,0.22)';
        html += '<div style="width:6px;height:' + h + 'px;border-radius:3px;background:' + bg + ';"></div>';
      }
      elBars.innerHTML = html;
    }

    var rLbl = document.getElementById('skyos-rsrp-lbl');
    var rBar = document.getElementById('skyos-rsrp-bar');
    var sLbl = document.getElementById('skyos-sinr-lbl');
    var sBar = document.getElementById('skyos-sinr-bar');
    if (rLbl) rLbl.textContent = Math.round(rsrpVal) + ' dBm' + (rsrpVal >= -80 ? ' · Very Strong' : rsrpVal >= -95 ? ' · Good' : ' · Fair');
    if (rBar) rBar.style.width = rsrpPct + '%';
    if (sLbl) sLbl.textContent = Math.round(sinrVal) + ' dB' + (sinrVal >= 15 ? ' · Crystal Clear' : sinrVal >= 5 ? ' · Clean' : ' · Noisy');
    if (sBar) sBar.style.width = sinrPct + '%';

    histPct.push(pct); if (histPct.length > 60) histPct.shift();
    histSinr.push(Math.max(0, sinrVal)); if (histSinr.length > 60) histSinr.shift();
    fetch('/cgi-bin/sky-enthusiast?action=temp', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.temp_c) {
          histTemp.push(d.temp_c); if (histTemp.length > 60) histTemp.shift();
          var tl = document.getElementById('skyos-temp-lbl');
          if (tl) tl.textContent = d.temp_c + '°C · ● Live';
        }
      }).catch(function () {});
    drawSpark();
  }

  setTimeout(function () { applyMode(); refreshVerdict(); runNrRadar(); }, 600);
  setInterval(refreshVerdict, 2000);
})();
