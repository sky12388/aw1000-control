/* ==========================================================================
   SkyOS Dark Collapsible Sidebar + Quick Jump (Ctrl+K)
   AW1000_5G_ULTRA · Developed by Skywalker
   ========================================================================== */
(function () {
  'use strict';

  var SB_COLLAPSED_KEY = 'skyos-sb-collapsed';
  var THEME_KEY = 'rgb-theme';
  var qjItems = [];
  var qjSelIdx = 0;

  function iconFor(label) {
    var s = (label || '').toLowerCase();
    if (s.indexOf('overview') !== -1) return '📊';
    if (s.indexOf('status') !== -1) return '📈';
    if (s.indexOf('cellular') !== -1 || s.indexOf('modem') !== -1 || s.indexOf('3g') !== -1) return '📶';
    if (s.indexOf('network') !== -1) return '🌐';
    if (s.indexOf('wireless') !== -1 || s.indexOf('wifi') !== -1) return '📡';
    if (s.indexOf('system') !== -1) return '⚙️';
    if (s.indexOf('service') !== -1) return '🧩';
    if (s.indexOf('firewall') !== -1) return '🛡️';
    if (s.indexOf('diagnostic') !== -1) return '🩺';
    if (s.indexOf('log') !== -1) return '📜';
    if (s.indexOf('reboot') !== -1) return '🔄';
    if (s.indexOf('logout') !== -1) return '🚪';
    if (s.indexOf('software') !== -1) return '📦';
    if (s.indexOf('backup') !== -1 || s.indexOf('flash') !== -1) return '💾';
    if (s.indexOf('passwall') !== -1 || s.indexOf('clash') !== -1 || s.indexOf('vpn') !== -1) return '🚀';
    if (s.indexOf('netbird') !== -1) return '🕊️';
    return '▸';
  }

  function formatUptime(sec) {
    sec = parseInt(sec, 10) || 0;
    if (sec <= 0) return '--';
    var d = Math.floor(sec / 86400);
    var h = Math.floor((sec % 86400) / 3600);
    var m = Math.floor((sec % 3600) / 60);
    if (d > 0) return d + 'd ' + h + 'h ' + m + 'm';
    if (h > 0) return h + 'h ' + m + 'm';
    return m + 'm';
  }

  function buildSidebar() {
    if (document.getElementById('skyos-sidebar')) return;
    var topmenu = document.getElementById('topmenu');
    if (!topmenu) return;

    document.body.classList.add('skyos-has-sidebar');
    try {
      if (localStorage.getItem(SB_COLLAPSED_KEY) === '1') {
        document.body.classList.add('skyos-sb-collapsed');
      }
    } catch (e) {}

    // Mobile hamburger button inside header
    var headerContainer = document.querySelector('header .fill .container');
    if (headerContainer && !document.getElementById('skyos-mobile-menu-btn')) {
      var mBtn = document.createElement('button');
      mBtn.id = 'skyos-mobile-menu-btn';
      mBtn.type = 'button';
      mBtn.title = 'Toggle Menu';
      mBtn.textContent = '☰';
      mBtn.addEventListener('click', function () {
        document.body.classList.toggle('skyos-sb-mobile-open');
      });
      headerContainer.insertBefore(mBtn, headerContainer.firstChild);
    }

    var backdrop = document.createElement('div');
    backdrop.id = 'skyos-sb-backdrop';
    backdrop.addEventListener('click', function () {
      document.body.classList.remove('skyos-sb-mobile-open');
    });
    document.body.appendChild(backdrop);

    var sb = document.createElement('aside');
    sb.id = 'skyos-sidebar';

    var hostname = document.body.getAttribute('data-hostname') || 'AW1000_5G_ULTRA';
    var kernel = document.body.getAttribute('data-kernel') || '4.19.190';
    var uptimeSec = document.body.getAttribute('data-uptime') || '0';

    sb.innerHTML =
      '<div class="sky-sb-brand">' +
        '<a class="sky-sb-brand-left" href="' + (window.L && L.url ? L.url('admin/status/overview') : '/cgi-bin/luci/admin/status/overview') + '">' +
          '<div class="sky-sb-logo">SK</div>' +
          '<div class="sky-sb-title sky-sb-hide-col">SkyOS<small>' + hostname + '</small></div>' +
        '</a>' +
        '<button type="button" class="sky-sb-toggle-btn" id="skyos-sb-collapse-btn" title="Collapse Sidebar">⇄</button>' +
      '</div>' +
      '<div class="sky-sb-actions">' +
        '<button type="button" class="sky-sb-search-btn" id="skyos-qj-trigger" title="Quick Jump (Ctrl+K)">' +
          '<span>🔍 <span class="sky-sb-hide-col">Quick Jump...</span></span>' +
          '<span class="sky-sb-kbd sky-sb-hide-col">Ctrl+K</span>' +
        '</button>' +
      '</div>' +
      '<nav class="sky-sb-nav" id="skyos-sb-nav"></nav>' +
      '<div class="sky-sb-footer sky-sb-hide-col">' +
        '<div class="sky-sb-hw-row"><span>Device</span><strong>AW1000 MT6890</strong></div>' +
        '<div class="sky-sb-hw-row"><span>Kernel</span><strong id="sky-sb-kernel">' + kernel + '</strong></div>' +
        '<div class="sky-sb-hw-row"><span>Uptime</span><strong id="sky-sb-uptime">' + formatUptime(uptimeSec) + '</strong></div>' +
        '<div class="sky-sb-theme-row">' +
          '<button type="button" class="sky-sb-theme-btn" id="skyos-sb-theme-btn">🌓 Dark / Light</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(sb);

    document.getElementById('skyos-sb-collapse-btn').addEventListener('click', function () {
      var col = document.body.classList.toggle('skyos-sb-collapsed');
      try { localStorage.setItem(SB_COLLAPSED_KEY, col ? '1' : '0'); } catch (e) {}
    });

    document.getElementById('skyos-qj-trigger').addEventListener('click', openQuickJump);

    document.getElementById('skyos-sb-theme-btn').addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      if (window.__rgbContrastReset) window.__rgbContrastReset();
    });

    populateNav(topmenu);
    buildQuickJumpModal();
  }

  function normPath(p) {
    return (p || '').replace(/^\/cgi-bin\/(sky|luci)/, '').replace(/\/+$/, '') || '/';
  }

  function populateNav(topmenu) {
    var nav = document.getElementById('skyos-sb-nav');
    if (!nav) return;
    if (!nav.getAttribute('data-scroll-bound')) {
      nav.setAttribute('data-scroll-bound', '1');
      nav.addEventListener('scroll', function () {
        try { sessionStorage.setItem('skyos_sidebar_scroll', String(nav.scrollTop)); } catch (e) {}
      });
    }
    nav.innerHTML = '';
    qjItems = [];
    var curNorm = normPath(window.location.pathname);
    var activeEl = null;

    var topLis = topmenu.children;
    for (var i = 0; i < topLis.length; i++) {
      var li = topLis[i];
      var a = li.querySelector(':scope > a');
      if (!a) continue;
      var groupTitle = a.textContent.trim();
      var groupDiv = document.createElement('div');
      groupDiv.className = 'sky-sb-group';

      var subUl = li.querySelector(':scope > ul');
      if (subUl && subUl.children.length > 0) {
        var hdr = document.createElement('div');
        hdr.className = 'sky-sb-group-title';
        hdr.textContent = groupTitle;
        groupDiv.appendChild(hdr);

        for (var j = 0; j < subUl.children.length; j++) {
          var subA = subUl.children[j].querySelector(':scope > a');
          if (!subA) continue;
          var sTitle = subA.textContent.trim();
          var sHref = subA.getAttribute('href') || '#';
          var sNorm = normPath(sHref);
          var item = document.createElement('a');
          item.className = 'sky-sb-item';
          item.href = sHref;
          item.title = sTitle;
          if (sHref !== '#' && (curNorm === sNorm || (sNorm !== '/' && curNorm.indexOf(sNorm + '/') === 0))) {
            item.classList.add('active');
            activeEl = item;
          }
          item.addEventListener('click', function () {
            try { sessionStorage.setItem('skyos_sidebar_scroll', String(nav.scrollTop)); } catch (e) {}
          });
          item.innerHTML = '<span class="sky-sb-ico">' + iconFor(sTitle) + '</span><span class="sky-sb-hide-col">' + sTitle + '</span>';
          groupDiv.appendChild(item);
          qjItems.push({ title: sTitle, group: groupTitle, href: sHref, icon: iconFor(sTitle) });
        }
      } else {
        var href = a.getAttribute('href') || '#';
        var hNorm = normPath(href);
        var single = document.createElement('a');
        single.className = 'sky-sb-item';
        single.href = href;
        single.title = groupTitle;
        if (href !== '#' && curNorm === hNorm) {
          single.classList.add('active');
          activeEl = single;
        }
        single.addEventListener('click', function () {
          try { sessionStorage.setItem('skyos_sidebar_scroll', String(nav.scrollTop)); } catch (e) {}
        });
        single.innerHTML = '<span class="sky-sb-ico">' + iconFor(groupTitle) + '</span><span class="sky-sb-hide-col">' + groupTitle + '</span>';
        groupDiv.appendChild(single);
        qjItems.push({ title: groupTitle, group: 'SkyOS', href: href, icon: iconFor(groupTitle) });
      }
      nav.appendChild(groupDiv);
    }

    // Add quick links in sidebar
    var pwaGroup = document.createElement('div');
    pwaGroup.className = 'sky-sb-group';
    var ledsActive = curNorm === '/admin/system/leds' ? ' active' : '';
    pwaGroup.innerHTML =
      '<div class="sky-sb-group-title">Quick Apps</div>' +
      '<a class="sky-sb-item' + ledsActive + '" href="/cgi-bin/sky/admin/system/leds" title="LED FX Presets (15 Modes)"><span class="sky-sb-ico">💡</span><span class="sky-sb-hide-col">LED FX Presets (15)</span></a>' +
      '<a class="sky-sb-item" href="/app/" target="_blank" rel="noopener noreferrer" title="AW1000 Control PWA (New Tab)"><span class="sky-sb-ico">📱</span><span class="sky-sb-hide-col">AW1000 Control PWA ↗</span></a>';
    nav.appendChild(pwaGroup);
    qjItems.push({ title: 'LED FX Presets (15)', group: 'Quick Apps', href: '/cgi-bin/sky/admin/system/leds', icon: '💡' });
    qjItems.push({ title: 'AW1000 Control PWA', group: 'Quick Apps', href: '/app/', icon: '📱' });

    // Restore saved scroll position immediately, then ensure active item is visible
    try {
      var saved = sessionStorage.getItem('skyos_sidebar_scroll');
      if (saved !== null) {
        nav.scrollTop = parseInt(saved, 10) || 0;
      }
    } catch (e) {}
    if (activeEl && activeEl.scrollIntoView) {
      var nr = nav.getBoundingClientRect();
      var ar = activeEl.getBoundingClientRect();
      if (ar.top < nr.top || ar.bottom > nr.bottom) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  function buildQuickJumpModal() {
    if (document.getElementById('skyos-qj-modal')) return;
    var modal = document.createElement('div');
    modal.id = 'skyos-qj-modal';
    modal.innerHTML =
      '<div class="sky-qj-box">' +
        '<input type="text" id="skyos-qj-input" class="sky-qj-input" placeholder="Search SkyOS pages, Cellular Info, Network, System... (Esc to close)" autocomplete="off">' +
        '<div id="skyos-qj-list" class="sky-qj-list"></div>' +
      '</div>';
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeQuickJump();
    });
    document.body.appendChild(modal);

    var inp = document.getElementById('skyos-qj-input');
    inp.addEventListener('input', function () {
      qjSelIdx = 0;
      renderQuickJumpList(inp.value);
    });
    inp.addEventListener('keydown', function (e) {
      var list = document.getElementById('skyos-qj-list').children;
      if (e.key === 'Escape') {
        closeQuickJump();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (list.length) { qjSelIdx = (qjSelIdx + 1) % list.length; highlightQJ(list); }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (list.length) { qjSelIdx = (qjSelIdx - 1 + list.length) % list.length; highlightQJ(list); }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (list[qjSelIdx]) window.location.href = list[qjSelIdx].getAttribute('href');
      }
    });
  }

  function highlightQJ(list) {
    for (var i = 0; i < list.length; i++) {
      list[i].classList.toggle('sel', i === qjSelIdx);
    }
  }

  function renderQuickJumpList(q) {
    var box = document.getElementById('skyos-qj-list');
    if (!box) return;
    box.innerHTML = '';
    var needle = (q || '').toLowerCase().trim();
    var matches = qjItems.filter(function (it) {
      if (!needle) return true;
      return it.title.toLowerCase().indexOf(needle) !== -1 || it.group.toLowerCase().indexOf(needle) !== -1;
    });
    matches.slice(0, 24).forEach(function (it, idx) {
      var a = document.createElement('a');
      a.className = 'sky-qj-item' + (idx === 0 ? ' sel' : '');
      a.href = it.href;
      a.innerHTML = '<span>' + it.icon + ' ' + it.title + '</span><span class="sky-qj-group">' + it.group + '</span>';
      box.appendChild(a);
    });
    if (matches.length === 0) {
      box.innerHTML = '<div style="padding:12px;color:var(--sky-muted);font-size:12px;">No matching pages found.</div>';
    }
  }

  function openQuickJump() {
    var modal = document.getElementById('skyos-qj-modal');
    var inp = document.getElementById('skyos-qj-input');
    if (!modal || !inp) return;
    modal.classList.add('open');
    inp.value = '';
    qjSelIdx = 0;
    renderQuickJumpList('');
    setTimeout(function () { inp.focus(); }, 20);
  }

  function closeQuickJump() {
    var modal = document.getElementById('skyos-qj-modal');
    if (modal) modal.classList.remove('open');
  }

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      var modal = document.getElementById('skyos-qj-modal');
      if (modal && modal.classList.contains('open')) closeQuickJump();
      else openQuickJump();
    } else if (e.key === 'Escape') {
      closeQuickJump();
      document.body.classList.remove('skyos-sb-mobile-open');
    }
  });

  // Expose helper so Overview widget can keep sidebar uptime fresh
  window.__skyosUpdateSidebarHW = function (info) {
    if (!info) return;
    var uEl = document.getElementById('sky-sb-uptime');
    var kEl = document.getElementById('sky-sb-kernel');
    if (uEl && info.uptime) uEl.textContent = formatUptime(info.uptime);
    if (kEl && info.kernel) kEl.textContent = info.kernel;
  };

  /* Enhance Software (opkg) Free space horizontal bar into a SkyOS SVG Donut chart */
  function enhanceOpkgSpaceDonut() {
    var bars = document.querySelectorAll('.cbi-progressbar');
    for (var i = 0; i < bars.length; i++) {
      var bar = bars[i];
      if (bar.getAttribute('data-skyos-donut') === '1') continue;
      var ttl = bar.getAttribute('title') || '';
      var m = ttl.match(/Free space:\s*([\d.]+)%\s*\(([\d.]+)\s*([KMGT]?B)\)/i);
      if (!m) continue;
      bar.setAttribute('data-skyos-donut', '1');
      var freePct = parseFloat(m[1]) || 0;
      var freeVal = m[2] + ' ' + m[3];
      var usedPct = Math.max(0, 100 - freePct);
      var r = 34, cx = 44, cy = 44, circ = 2 * Math.PI * r;
      var freeDash = (freePct / 100) * circ;
      var usedDash = (usedPct / 100) * circ;

      var card = document.createElement('div');
      card.style.cssText = 'display:inline-flex;align-items:center;gap:14px;padding:10px 14px;margin:4px 0;background:var(--sky-surface,#0e1629);border:1px solid var(--sky-border,rgba(56,189,248,0.28));border-radius:12px;';
      card.innerHTML =
        '<svg viewBox="0 0 88 88" width="88" height="88" style="flex-shrink:0;">' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="10"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#22d3ee" stroke-width="10" stroke-dasharray="' + freeDash.toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"><title>Free: ' + freePct.toFixed(0) + '% (' + freeVal + ')</title></circle>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#a855f7" stroke-width="10" stroke-dasharray="' + usedDash.toFixed(1) + ' ' + circ.toFixed(1) + '" stroke-dashoffset="' + (-freeDash).toFixed(1) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"><title>Used: ' + usedPct.toFixed(0) + '%</title></circle>' +
          '<text x="' + cx + '" y="' + (cy + 2) + '" text-anchor="middle" fill="var(--sky-text,#e2e8f0)" font-size="15" font-weight="800">' + freePct.toFixed(0) + '%</text>' +
          '<text x="' + cx + '" y="' + (cy + 14) + '" text-anchor="middle" fill="var(--sky-muted,#94a3b8)" font-size="8" font-weight="700">FREE</text>' +
        '</svg>' +
        '<div style="display:flex;flex-direction:column;gap:4px;font-size:12px;">' +
          '<strong style="color:var(--sky-cyan,#22d3ee);font-size:13px;">Overlay Storage</strong>' +
          '<span style="color:var(--sky-text,#e2e8f0);"><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#22d3ee;margin-right:6px;"></i>Free: <strong>' + freeVal + '</strong> (' + freePct.toFixed(0) + '%)</span>' +
          '<span style="color:var(--sky-muted,#94a3b8);"><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#a855f7;margin-right:6px;"></i>Used: ' + usedPct.toFixed(0) + '%</span>' +
        '</div>';
      bar.style.display = 'none';
      bar.parentNode.insertBefore(card, bar);
    }
  }

  /* Inject Front-Panel LED Control (15 FX Presets) on /admin/system/leds */
  function mountLedFxPanel() {
    if (window.location.pathname.indexOf('/admin/system/leds') === -1) return;
    if (document.getElementById('skyos-led-fx-panel')) return;
    var main = document.getElementById('maincontent');
    if (!main) return;

    var presets = [
      ['stock', 'Stock Status'],
      ['off', 'Lights Off'],
      ['knight', '1. Knight Chase'],
      ['comet', '2. Comet Drop'],
      ['ripple', '3. Center Ripple'],
      ['strobe', '4. Strobe'],
      ['matrix', '5. Matrix Rain'],
      ['stack', '6. Stack Fill'],
      ['heartbeat', '7. Heartbeat'],
      ['traffic', '8. WAN VU-Meter'],
      ['signal', '9. 5G Signal Bar'],
      ['guardian', '10. Ping Guardian'],
      ['mix', '11. Mix Cycle'],
      ['random', '12. Random FX'],
      ['heartbeat3', '13. Heartbeat 3×'],
      ['wingtip', '14. Flight'],
      ['smart5g', '15. Smart 5G & Signal']
    ];

    var panel = document.createElement('div');
    panel.id = 'skyos-led-fx-panel';
    panel.className = 'sky-card';
    panel.style.marginBottom = '16px';
    panel.innerHTML =
      '<div class="sky-card-hdr" style="flex-wrap:wrap;gap:10px;">' +
        '<div>' +
          '<h4 style="margin:0;color:var(--sky-cyan,#22d3ee);">💡 Front-Panel LED Control (15 FX Presets)</h4>' +
          '<span class="sky-card-sub" id="skyos-led-status">Synced 1:1 with AW1000 Control PWA</span>' +
        '</div>' +
        '<button type="button" id="skyos-led-master" style="padding:7px 14px;border-radius:999px;border:1px solid rgba(56,189,248,0.5);background:linear-gradient(90deg,#0891b2,#7c3aed);color:#fff;font-weight:700;font-size:12px;cursor:pointer;">LEDs: ON</button>' +
      '</div>' +
      '<div id="skyos-led-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:8px;margin-top:6px;"></div>';

    var tabmenu = document.getElementById('tabmenu');
    if (tabmenu && tabmenu.parentNode === main) {
      main.insertBefore(panel, tabmenu.nextSibling);
    } else {
      main.insertBefore(panel, main.firstChild);
    }

    var grid = document.getElementById('skyos-led-grid');
    var statusEl = document.getElementById('skyos-led-status');
    var masterBtn = document.getElementById('skyos-led-master');
    var lastMode = 'smart5g';
    var currentMode = 'smart5g';
    var enabled = true;

    function syncUI() {
      masterBtn.textContent = enabled ? 'LEDs: ON' : 'LEDs: OFF';
      masterBtn.className = 'sky-led-master ' + (enabled ? 'is-on' : 'is-off');
      statusEl.textContent = 'Active: ' + currentMode + (enabled ? ' · ON' : ' · OFF') + ' (synced with PWA)';
      var btns = grid.querySelectorAll('button[data-preset]');
      for (var i = 0; i < btns.length; i++) {
        var isActive = btns[i].getAttribute('data-preset') === currentMode;
        btns[i].classList.toggle('active', isActive);
      }
    }

    function setLedMode(m) {
      statusEl.textContent = 'Applying ' + m + '...';
      fetch('/cgi-bin/skyos-led?mode=' + encodeURIComponent(m) + '&t=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d) {
            currentMode = d.mode || m;
            enabled = (currentMode !== 'off');
            if (d.last_mode && d.last_mode !== 'off') lastMode = d.last_mode;
            else if (enabled) lastMode = currentMode;
          }
          syncUI();
        })
        .catch(function () { statusEl.textContent = 'Error calling /cgi-bin/skyos-led'; });
    }

    presets.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sky-led-btn';
      b.setAttribute('data-preset', p[0]);
      b.textContent = p[1];
      b.addEventListener('click', function () { setLedMode(p[0]); });
      grid.appendChild(b);
    });

    masterBtn.addEventListener('click', function () {
      setLedMode(enabled ? 'off' : (lastMode || 'smart5g'));
    });

    fetch('/cgi-bin/skyos-led?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d) {
          currentMode = d.mode || 'smart5g';
          enabled = (d.enabled !== false && currentMode !== 'off');
          if (d.last_mode && d.last_mode !== 'off') lastMode = d.last_mode;
        }
        syncUI();
      });
  }

  function watchTopmenu() {
    var topmenu = document.getElementById('topmenu');
    if (!topmenu) return;
    var timer = null;
    var sync = function () {
      if (topmenu.children.length === 0) return;
      if (!document.getElementById('skyos-sidebar')) {
        buildSidebar();
      } else {
        populateNav(topmenu);
      }
    };
    if (topmenu.children.length > 0) sync();
    var obs = new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(sync, 120);
    });
    obs.observe(topmenu, { childList: true, subtree: true });
    setTimeout(sync, 500);
    setTimeout(sync, 1500);
    setInterval(enhanceOpkgSpaceDonut, 1200);
    mountLedFxPanel();
    setTimeout(mountLedFxPanel, 600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', watchTopmenu);
  } else {
    watchTopmenu();
  }
})();

/* SKYOS_LUCI_SANITIZER: Rebrand visible LuCI text, title, and URL bar to SkyOS */
(function () {
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, INPUT: 1, TEXTAREA: 1, SELECT: 1, OPTION: 1 };
  var RE_LUCI = /\bLuCI\b/gi;

  function enforceSkyUrl() {
    try {
      if (window.location.pathname.indexOf("/cgi-bin/luci") === 0 && window.history && window.history.replaceState) {
        var next = window.location.pathname.replace(/^\/cgi-bin\/luci/, "/cgi-bin/sky") + window.location.search + window.location.hash;
        window.history.replaceState(null, "", next);
      }
    } catch (e) {}
  }

  function sanitizeTitle() {
    try {
      if (document.title && RE_LUCI.test(document.title)) {
        document.title = document.title.replace(RE_LUCI, "SkyOS");
      }
    } catch (e) {}
  }

  function sanitizeNode(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      var val = node.nodeValue;
      if (val && RE_LUCI.test(val)) {
        var p = node.parentNode;
        if (p && !SKIP_TAGS[p.tagName]) {
          node.nodeValue = val.replace(RE_LUCI, "SkyOS");
        }
      }
      return;
    }
    if (node.nodeType !== 1 || SKIP_TAGS[node.tagName]) return;
    var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null, false);
    var cur;
    while ((cur = walker.nextNode())) {
      var t = cur.nodeValue;
      if (t && RE_LUCI.test(t) && cur.parentNode && !SKIP_TAGS[cur.parentNode.tagName]) {
        cur.nodeValue = t.replace(RE_LUCI, "SkyOS");
      }
    }
  }

  function startSanitizer() {
    enforceSkyUrl();
    sanitizeTitle();
    sanitizeNode(document.body);
    try {
      var mo = new MutationObserver(function (muts) {
        sanitizeTitle();
        for (var i = 0; i < muts.length; i++) {
          var m = muts[i];
          if (m.type === "characterData") {
            sanitizeNode(m.target);
          } else if (m.addedNodes) {
            for (var j = 0; j < m.addedNodes.length; j++) {
              sanitizeNode(m.addedNodes[j]);
            }
          }
        }
      });
      mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startSanitizer);
  } else {
    startSanitizer();
  }
})();

/* SKYOS_3GINFO_10BAR: Zero-flicker MutationObserver replacing legacy 5 green bars with unified 10-bar rainbow meter & % */
(function () {
  var COLORS = ["#dc2626","#ef4444","#f97316","#fb923c","#f59e0b","#eab308","#84cc16","#22c55e","#10b981","#00e676"];
  var isApplying = false;
  function ensureHideStyle() {
    if (document.getElementById("skyos-3ginfo-hide-legacy")) return;
    var st = document.createElement("style");
    st.id = "skyos-3ginfo-hide-legacy";
    st.textContent = "#signal > img, #signal > svg, #signal .signal-bars { display: none !important; }";
    (document.head || document.documentElement).appendChild(st);
  }
  function computeUnifiedPct(rsrp, sinr, fallback) {
    if (rsrp === null || isNaN(rsrp)) return fallback;
    var rn = Math.max(0, Math.min(1, (rsrp + 125) / 50));
    var score = (sinr !== null && !isNaN(sinr)) ? (rn * 0.60 + Math.max(0, Math.min(1, (sinr + 5) / 30)) * 0.40) : rn;
    return Math.max(10, Math.min(100, Math.round(10 + score * 90)));
  }
  function render10Bar(pct) {
    var filled = Math.max(0, Math.min(10, Math.round((pct || 0) / 10)));
    var wrap = document.createElement("span");
    wrap.className = "skyos-10bar-meter";
    wrap.style.cssText = "display:inline-flex;align-items:flex-end;gap:2px;height:18px;margin-right:8px;vertical-align:middle";
    for (var i = 0; i < 10; i++) {
      var b = document.createElement("span");
      var h = 5 + i * 1.4;
      b.style.cssText = "width:4px;height:" + h + "px;border-radius:1.5px;background:" + (i < filled ? COLORS[i] : "rgba(148,163,184,0.22)");
      wrap.appendChild(b);
    }
    return wrap;
  }
  function upgrade() {
    if (isApplying || window.location.pathname.indexOf("3ginfo") === -1) return;
    ensureHideStyle();
    var valCell = document.getElementById("signal");
    var rsrp = null, sinr = null, rawPct = 0;
    var rows = document.querySelectorAll("tr, .tr");
    for (var r = 0; r < rows.length; r++) {
      var txt = rows[r].textContent || "";
      if (/\bRSRP\b/i.test(txt)) {
        var rm = txt.match(/(-?\d+(?:\.\d+)?)\s*dBm/i);
        if (rm) rsrp = parseFloat(rm[1]);
      } else if (/\bSINR\b/i.test(txt)) {
        var sm = txt.match(/(-?\d+(?:\.\d+)?)\s*dB/i);
        if (sm) sinr = parseFloat(sm[1]);
      } else if (/Signal strength/i.test(txt)) {
        if (!valCell) valCell = rows[r].children[1];
        var m = txt.match(/(\d{1,3})\s*%/);
        if (m) rawPct = parseInt(m[1], 10);
      }
    }
    if (!valCell) return;
    var pct = computeUnifiedPct(rsrp, sinr, rawPct);
    var filled = Math.max(0, Math.min(10, Math.round(pct / 10)));
    var expected = pct + "% (Bar " + filled + " of 10)";
    if (valCell.getAttribute("data-skyos-pct") === String(pct) &&
        valCell.querySelector(".skyos-10bar-meter") &&
        valCell.textContent.indexOf(expected) !== -1) {
      return;
    }
    isApplying = true;
    try {
      valCell.setAttribute("data-skyos-pct", String(pct));
      valCell.innerHTML = "";
      valCell.appendChild(render10Bar(pct));
      var lbl = document.createElement("span");
      lbl.textContent = expected;
      valCell.appendChild(lbl);
    } finally {
      isApplying = false;
    }
  }
  function boot() {
    if (window.location.pathname.indexOf("3ginfo") === -1) return;
    ensureHideStyle();
    upgrade();
    if (window.MutationObserver && !window.__skyos3gObserver) {
      window.__skyos3gObserver = new MutationObserver(function () { upgrade(); });
      window.__skyos3gObserver.observe(document.body || document.documentElement, { childList: true, subtree: true, characterData: true });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

/* SKYOS_WIFI_FRIENDLY: User-friendly Quick Wi-Fi Hotspots overlay on /mtk/wifi */
(function () {
  function mountWifiCards() {
    if (window.location.pathname.indexOf("/mtk/wifi") === -1) return;
    if (document.getElementById("skyos-wifi-quick")) return;
    var host = document.querySelector("#maincontent, .cbi-map, main");
    if (!host) return;

    var wrap = document.createElement("div");
    wrap.id = "skyos-wifi-quick";
    wrap.style.cssText = "margin:0 0 16px;padding:14px;border-radius:14px;background:rgba(15,23,42,.82);border:1px solid rgba(56,189,248,.28);color:#e2e8f0";
    wrap.innerHTML = [
      "<div style=\"display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px\">",
      "  <div><strong style=\"font-size:15px;color:#f8fafc\">Quick Wi-Fi Hotspots</strong><div style=\"font-size:11px;color:#94a3b8\">Simple controls for your home &amp; CCTV networks</div></div>",
      "  <a href=\"/cgi-bin/sky/admin/network/repeater\" style=\"padding:6px 12px;border-radius:8px;background:rgba(14,116,144,.35);border:1px solid rgba(34,211,238,.45);color:#67e8f9;font-size:12px;font-weight:700;text-decoration:none\">Open Wi-Fi Repeater Wizard &rarr;</a>",
      "</div>",
      "<div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px\">",
      "  <div style=\"padding:12px;border-radius:10px;background:rgba(30,41,59,.75);border:1px solid rgba(148,163,184,.2)\">",
      "    <div style=\"display:flex;justify-content:space-between;align-items:center;margin-bottom:6px\"><strong>5 GHz High-Speed Wi-Fi</strong><span style=\"font-size:10px;padding:2px 7px;border-radius:999px;background:rgba(16,185,129,.18);color:#6ee7b7;font-weight:700\">Active</span></div>",
      "    <div style=\"font-size:12px;color:#cbd5e1;margin-bottom:10px\">Network: <strong>AW1000_5G</strong> &middot; Channel 36</div>",
      "    <button type=\"button\" data-if=\"rai0\" class=\"cbi-button cbi-button-action skyos-wifi-edit\" style=\"font-size:11px;padding:5px 10px\">Edit Name &amp; Password</button>",
      "  </div>",
      "  <div style=\"padding:12px;border-radius:10px;background:rgba(30,41,59,.75);border:1px solid rgba(148,163,184,.2)\">",
      "    <div style=\"display:flex;justify-content:space-between;align-items:center;margin-bottom:6px\"><strong>2.4 GHz Long-Range / CCTV</strong><span style=\"font-size:10px;padding:2px 7px;border-radius:999px;background:rgba(16,185,129,.18);color:#6ee7b7;font-weight:700\">Active</span></div>",
      "    <div style=\"font-size:12px;color:#cbd5e1;margin-bottom:10px\">Network: <strong>Nightwish</strong> &middot; Channel 6</div>",
      "    <button type=\"button\" data-if=\"ra0\" class=\"cbi-button cbi-button-action skyos-wifi-edit\" style=\"font-size:11px;padding:5px 10px\">Edit Name &amp; Password</button>",
      "  </div>",
      "</div>"
    ].join("");

    host.insertBefore(wrap, host.firstChild);

    Array.prototype.forEach.call(wrap.querySelectorAll(".skyos-wifi-edit"), function (btn) {
      btn.onclick = function () {
        var iface = btn.getAttribute("data-if");
        var rows = document.querySelectorAll("tr, .tr");
        for (var i = 0; i < rows.length; i++) {
          if ((rows[i].textContent || "").indexOf(iface) !== -1) {
            var cfg = rows[i].querySelector("input[value*=\"Config\"], button, a");
            if (cfg) { cfg.click(); return; }
          }
        }
      };
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountWifiCards);
  else mountWifiCards();
  setTimeout(mountWifiCards, 600);
})();
