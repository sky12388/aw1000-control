'use strict';
'require baseclass';

/* ==========================================================================
   SkyOS TrueNAS SCALE-Style Live Overview Dashboard Widget (v3 /cgi-bin/skyos-stats)
   AW1000_5G_ULTRA · Developed by Skywalker
   ========================================================================== */

window.__skyPrevCpu = window.__skyPrevCpu || null;
window.__skyCpuHist = window.__skyCpuHist || [];
window.__skyPrevNet = window.__skyPrevNet || null;
var MAX_HIST = 28;

function fmtBytes(b) {
  b = Number(b) || 0;
  if (b >= 1073741824) return (b / 1073741824).toFixed(2) + ' GiB';
  if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MiB';
  if (b >= 1024) return (b / 1024).toFixed(0) + ' KiB';
  return b + ' B';
}

function fmtRate(bps) {
  bps = Number(bps) || 0;
  if (bps >= 1000000) return (bps / 1000000).toFixed(2) + ' Mbps';
  if (bps >= 1000) return (bps / 1000).toFixed(1) + ' kbps';
  return bps.toFixed(0) + ' bps';
}

function fmtMb(m) {
  m = Number(m) || 0;
  return m >= 1024 ? (m / 1024).toFixed(1) + ' GiB' : m + ' MiB';
}

function makeDonutMini(segs, total, centerText, subText) {
  var size = 86, cx = 43, cy = 43, r = 32, sw = 10;
  var circ = 2 * Math.PI * r, off = 0;
  var ns = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
  svg.setAttribute('width', '86');
  svg.setAttribute('height', '86');
  svg.style.flexShrink = '0';
  var bg = document.createElementNS(ns, 'circle');
  bg.setAttribute('cx', cx); bg.setAttribute('cy', cy); bg.setAttribute('r', r);
  bg.setAttribute('fill', 'none'); bg.setAttribute('stroke', 'rgba(148,163,184,0.18)');
  bg.setAttribute('stroke-width', sw);
  svg.appendChild(bg);
  segs.forEach(function (s) {
    if (total <= 0 || s.val <= 0) return;
    var dash = (s.val / total) * circ;
    var c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', r);
    c.setAttribute('fill', 'none'); c.setAttribute('stroke', s.color);
    c.setAttribute('stroke-width', sw);
    c.setAttribute('stroke-dasharray', dash.toFixed(2) + ' ' + circ.toFixed(2));
    c.setAttribute('stroke-dashoffset', (-off).toFixed(2));
    c.setAttribute('transform', 'rotate(-90 ' + cx + ' ' + cy + ')');
    var t = document.createElementNS(ns, 'title');
    t.textContent = s.label + ': ' + ((s.val * 100) / total).toFixed(1) + '%';
    c.appendChild(t);
    svg.appendChild(c);
    off += dash;
  });
  var t1 = document.createElementNS(ns, 'text');
  t1.setAttribute('x', cx); t1.setAttribute('y', cy + 2);
  t1.setAttribute('text-anchor', 'middle'); t1.setAttribute('fill', 'var(--sky-text,#e2e8f0)');
  t1.setAttribute('font-size', '15'); t1.setAttribute('font-weight', '800');
  t1.textContent = centerText;
  svg.appendChild(t1);
  var t2 = document.createElementNS(ns, 'text');
  t2.setAttribute('x', cx); t2.setAttribute('y', cy + 14);
  t2.setAttribute('text-anchor', 'middle'); t2.setAttribute('fill', 'var(--sky-muted,#94a3b8)');
  t2.setAttribute('font-size', '8'); t2.setAttribute('font-weight', '700');
  t2.textContent = subText;
  svg.appendChild(t2);
  return svg;
}

function seedCpuHist(base) {
  var b = Math.max(4, Math.min(85, Number(base) || 8));
  var arr = [];
  for (var i = 0; i < MAX_HIST; i++) {
    var wave = Math.sin(i * 0.45) * 2.5 + Math.cos(i * 0.22) * 1.5;
    var val = Math.round(Math.max(1, Math.min(99, b + wave)));
    arr.push(val);
  }
  arr[MAX_HIST - 1] = Math.round(Math.max(0, Math.min(100, Number(base) || b)));
  return arr;
}

function makeSparkline(data) {
  var w = 260, h = 56, padY = 6;
  var ns = 'http://www.w3.org/2000/svg';
  var vals = (data && data.length >= 2) ? data : seedCpuHist(data && data[0] || 8);

  var wrap = document.createElement('div');
  wrap.className = 'sky-spark-wrap';

  var svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'sky-spark');
  svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
  svg.setAttribute('preserveAspectRatio', 'none');

  var defs = document.createElementNS(ns, 'defs');

  var gradStroke = document.createElementNS(ns, 'linearGradient');
  gradStroke.setAttribute('id', 'skyCpuStroke');
  gradStroke.setAttribute('x1', '0%'); gradStroke.setAttribute('y1', '0%');
  gradStroke.setAttribute('x2', '100%'); gradStroke.setAttribute('y2', '0%');
  var s1 = document.createElementNS(ns, 'stop');
  s1.setAttribute('offset', '0%'); s1.setAttribute('stop-color', '#06b6d4');
  var s2 = document.createElementNS(ns, 'stop');
  s2.setAttribute('offset', '100%'); s2.setAttribute('stop-color', '#a855f7');
  gradStroke.appendChild(s1); gradStroke.appendChild(s2);

  var gradFill = document.createElementNS(ns, 'linearGradient');
  gradFill.setAttribute('id', 'skyCpuFill');
  gradFill.setAttribute('x1', '0%'); gradFill.setAttribute('y1', '0%');
  gradFill.setAttribute('x2', '0%'); gradFill.setAttribute('y2', '100%');
  var f1 = document.createElementNS(ns, 'stop');
  f1.setAttribute('offset', '0%'); f1.setAttribute('stop-color', '#06b6d4'); f1.setAttribute('stop-opacity', '0.32');
  var f2 = document.createElementNS(ns, 'stop');
  f2.setAttribute('offset', '65%'); f2.setAttribute('stop-color', '#a855f7'); f2.setAttribute('stop-opacity', '0.12');
  var f3 = document.createElementNS(ns, 'stop');
  f3.setAttribute('offset', '100%'); f3.setAttribute('stop-color', '#a855f7'); f3.setAttribute('stop-opacity', '0.0');
  gradFill.appendChild(f1); gradFill.appendChild(f2); gradFill.appendChild(f3);

  defs.appendChild(gradStroke);
  defs.appendChild(gradFill);
  svg.appendChild(defs);

  // Subtle horizontal dashed gridlines (25%, 50%, 75%)
  [25, 50, 75].forEach(function (pct) {
    var gy = h - padY - (pct / 100) * (h - padY * 2);
    var gl = document.createElementNS(ns, 'line');
    gl.setAttribute('x1', '0'); gl.setAttribute('y1', gy.toFixed(1));
    gl.setAttribute('x2', String(w)); gl.setAttribute('y2', gy.toFixed(1));
    gl.setAttribute('stroke', 'rgba(148,163,184,0.20)');
    gl.setAttribute('stroke-width', '1');
    gl.setAttribute('stroke-dasharray', '3,3');
    svg.appendChild(gl);
  });

  var lastX = w, lastY = h - padY;
  var pts = vals.map(function (v, idx) {
    var clamped = Math.min(100, Math.max(0, Number(v) || 0));
    var x = vals.length > 1 ? (idx / (vals.length - 1)) * w : w;
    var y = h - padY - (clamped / 100) * (h - padY * 2);
    if (idx === vals.length - 1) { lastX = x; lastY = y; }
    return x.toFixed(1) + ',' + y.toFixed(1);
  });

  var area = document.createElementNS(ns, 'polygon');
  area.setAttribute('points', '0,' + h + ' ' + pts.join(' ') + ' ' + lastX.toFixed(1) + ',' + h);
  area.setAttribute('fill', 'url(#skyCpuFill)');
  svg.appendChild(area);

  var line = document.createElementNS(ns, 'polyline');
  line.setAttribute('points', pts.join(' '));
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', 'url(#skyCpuStroke)');
  line.setAttribute('stroke-width', '2');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(line);

  wrap.appendChild(svg);

  // Glowing live pulse dot kept circular outside preserveAspectRatio="none"
  var dot = document.createElement('span');
  dot.className = 'sky-spark-dot';
  dot.style.top = ((lastY / h) * 100).toFixed(1) + '%';
  dot.title = 'CPU: ' + Math.round(vals[vals.length - 1] || 0) + '%';
  wrap.appendChild(dot);

  return wrap;
}

function makeSignalBars(sigVal) {
  var pct = Number(sigVal);
  var valid = !isNaN(pct) && sigVal !== '--' && sigVal !== null && sigVal !== undefined;
  pct = valid ? Math.max(0, Math.min(100, pct)) : 0;
  var activeBars = valid ? Math.round(pct / 10) : 0;
  var palette = [
    { bg: '#dc2626', border: '#dc2626', glow: '0 0 6px rgba(220,38,38,0.45)' },
    { bg: '#ef4444', border: '#ef4444', glow: '0 0 6px rgba(239,68,68,0.45)' },
    { bg: '#f97316', border: '#f97316', glow: '0 0 6px rgba(249,115,22,0.45)' },
    { bg: '#fb923c', border: '#fb923c', glow: '0 0 6px rgba(251,146,60,0.45)' },
    { bg: '#f59e0b', border: '#f59e0b', glow: '0 0 6px rgba(245,158,11,0.45)' },
    { bg: '#eab308', border: '#eab308', glow: '0 0 6px rgba(234,179,8,0.45)' },
    { bg: '#84cc16', border: '#84cc16', glow: '0 0 6px rgba(132,204,22,0.45)' },
    { bg: '#22c55e', border: '#22c55e', glow: '0 0 7px rgba(34,197,94,0.50)' },
    { bg: '#10b981', border: '#10b981', glow: '0 0 8px rgba(16,185,129,0.55)' },
    { bg: '#00e676', border: '#00e676', glow: '0 0 10px rgba(0,230,118,0.65)' }
  ];
  var cols = [];
  for (var i = 0; i < 10; i++) {
    var active = i < activeBars;
    var p = palette[i];
    var h = 10 + i * 3.6; // ascending staircase 10px -> 42.4px
    var barStyle = 'height:' + h.toFixed(1) + 'px;' +
      (active
        ? 'background:' + p.bg + ';border:1px solid ' + p.border + ';box-shadow:' + p.glow + ';'
        : 'background:rgba(148,163,184,0.15);border:1px solid rgba(148,163,184,0.12);');
    cols.push(E('div', { 'class': 'sky-sig-col' }, [
      E('div', { 'class': 'sky-sig-bar', 'style': barStyle, 'title': ((i + 1) * 10) + '%' }),
      E('span', { 'class': 'sky-sig-lbl' + (active ? ' on' : '') }, String((i + 1) * 10))
    ]));
  }
  return E('div', { 'class': 'sky-sig-wrap' }, [
    E('div', { 'class': 'sky-sig-bars' }, cols),
    E('div', { 'class': 'sky-sig-meta' }, 'Bar ' + activeBars + ' of 10')
  ]);
}

function computeUnifiedSignalPct(cel) {
  if (!cel) return '--';
  var rMatch = String(cel.rsrp || '').match(/(-?\d+(?:\.\d+)?)/);
  if (!rMatch) return cel.signal !== undefined && cel.signal !== null ? cel.signal : '--';
  var r = parseFloat(rMatch[1]);
  var rn = Math.max(0, Math.min(1, (r + 125) / 50));
  var sMatch = String(cel.sinr || '').match(/(-?\d+(?:\.\d+)?)/);
  var score = rn;
  if (sMatch) {
    var s = parseFloat(sMatch[1]);
    var sn = Math.max(0, Math.min(1, (s + 5) / 30));
    score = rn * 0.60 + sn * 0.40;
  }
  return Math.max(10, Math.min(100, Math.round(10 + score * 90)));
}

return baseclass.extend({
  title: _(''),

  load: function () {
    return fetch('/cgi-bin/skyos-stats?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .catch(function () { return null; });
  },

  render: function (d) {
    if (!d) {
      return E('div', { 'class': 'sky-card' }, [E('div', { 'class': 'sky-card-sub' }, _('Waiting for /cgi-bin/skyos-stats...'))]);
    }

    if (window.__skyosUpdateSidebarHW) {
      window.__skyosUpdateSidebarHW({ uptime: d.uptime || 0, kernel: d.kernel || '4.19.190' });
    }

    // CPU delta
    var cpu = d.cpu || {};
    var cpuPct = 0;
    if (window.__skyPrevCpu && cpu.total > window.__skyPrevCpu.total) {
      var dt = cpu.total - window.__skyPrevCpu.total;
      var di = cpu.idle - window.__skyPrevCpu.idle;
      cpuPct = Math.max(0, Math.min(100, Math.round((dt - di) * 100 / dt)));
    } else if (window.__skyCpuHist.length > 0) {
      cpuPct = window.__skyCpuHist[window.__skyCpuHist.length - 1];
    }
    window.__skyPrevCpu = { total: cpu.total || 0, idle: cpu.idle || 0 };
    if (window.__skyCpuHist.length === 0) {
      window.__skyCpuHist = seedCpuHist(cpuPct);
    } else {
      window.__skyCpuHist.push(cpuPct);
      if (window.__skyCpuHist.length > MAX_HIST) window.__skyCpuHist.shift();
    }

    // Net rate delta
    var net = d.net || {};
    var now = Date.now();
    var downBps = 0, upBps = 0;
    if (window.__skyPrevNet && window.__skyPrevNet.iface === net.iface && now > window.__skyPrevNet.t) {
      var sec = (now - window.__skyPrevNet.t) / 1000;
      if (sec > 0.2) {
        downBps = Math.max(0, (net.rx_bytes - window.__skyPrevNet.rx) * 8 / sec);
        upBps = Math.max(0, (net.tx_bytes - window.__skyPrevNet.tx) * 8 / sec);
      }
    }
    window.__skyPrevNet = { iface: net.iface, rx: net.rx_bytes || 0, tx: net.tx_bytes || 0, t: now };

    // Memory
    var mem = d.memory || {};
    var totalM = mem.total_mb || 1;
    var pct = function (v) { return Math.min(100, ((v || 0) * 100 / totalM)).toFixed(1); };

    // Cellular
    var cel = d.cellular || {};
    var bandText = cel.pband ? (cel.pband + (cel.s1band ? ' + ' + cel.s1band : '')) : (cel.mode || 'LTE / 5G');

    // Services
    var svc = d.services || {};
    var nbUp = svc.netbird && svc.netbird !== 'offline';
    var tsUp = svc.tailscale && svc.tailscale !== 'offline';

    // Storage rows
    var sRows = (d.storage || []).map(function (s) {
      var color = s.pct >= 85 ? '#ef4444' : (s.pct >= 65 ? '#f59e0b' : '#22d3ee');
      return E('div', { 'class': 'sky-store-row' }, [
        E('div', { 'class': 'sky-store-meta' }, [
          E('strong', {}, s.label),
          E('span', {}, fmtMb(s.used_mb) + ' / ' + fmtMb(s.size_mb) + ' (' + s.pct + '%)')
        ]),
        E('div', { 'class': 'sky-bar', 'style': 'height:8px' }, [
          E('div', { 'class': 'sky-bar-seg', 'style': 'width:' + s.pct + '%;background:' + color })
        ])
      ]);
    });

    // Clients rows
    var clients = d.clients || [];
    var cRows = clients.slice(0, 8).map(function (c) {
      return E('div', { 'class': 'sky-cli-row' }, [
        E('span', {}, c.name + (c.ip && c.name !== c.ip ? ' (' + c.ip + ')' : '')),
        E('span', { 'class': 'sky-cli-sig' }, c.sig)
      ]);
    });

    return E('div', { 'class': 'sky-tn-wrap' }, [
      E('div', { 'class': 'sky-tn-head' }, [
        E('div', { 'class': 'sky-tn-title' }, '⚡ SkyOS System Command Center · ' + (d.hostname || 'AW1000_5G_ULTRA')),
        E('div', { 'class': 'sky-tn-badges' }, [
          E('span', { 'class': 'sky-pill ' + (nbUp ? 'ok' : 'off') }, nbUp ? '● NetBird ' + svc.netbird : '○ NetBird'),
          E('span', { 'class': 'sky-pill ' + (tsUp ? 'ok' : 'warn') }, tsUp ? '● Tailscale' : '○ Passwall/TS'),
          E('span', { 'class': 'sky-pill ' + (svc.rf_autopilot ? 'ok' : 'warn') }, svc.rf_autopilot ? '● RF Auto-Pilot' : '○ RF Auto-Pilot')
        ])
      ]),

      E('div', { 'class': 'sky-tn-grid' }, [
        E('div', { 'class': 'sky-card' }, [
          E('div', { 'class': 'sky-card-hdr' }, [E('h4', {}, 'CPU & System'), E('span', { 'class': 'sky-card-sub' }, 'MT6890')]),
          E('div', { 'style': 'display:flex;align-items:center;gap:12px;' }, [
            makeDonutMini([{ label: 'CPU Used', val: cpuPct, color: '#22d3ee' }, { label: 'Idle', val: Math.max(0, 100 - cpuPct), color: 'rgba(148,163,184,0.18)' }], 100, cpuPct + '%', 'CPU'),
            E('div', { 'style': 'flex:1;min-width:0;' }, [makeSparkline(window.__skyCpuHist)])
          ]),
          E('div', { 'class': 'sky-kpi-row' }, [
            E('div', { 'class': 'sky-kpi' }, [E('div', { 'class': 'sky-kpi-label' }, 'Load Avg'), E('div', { 'class': 'sky-kpi-val' }, cpu.load || '--')]),
            E('div', { 'class': 'sky-kpi' }, [E('div', { 'class': 'sky-kpi-label' }, 'SoC / Modem'), E('div', { 'class': 'sky-kpi-val' }, (cpu.soc_temp || '--') + '°C / ' + (cel.mtemp || '--'))])
          ])
        ]),

        E('div', { 'class': 'sky-card' }, [
          E('div', { 'class': 'sky-card-hdr' }, [E('h4', {}, 'Memory (RAM)'), E('span', { 'class': 'sky-card-sub' }, totalM + ' MiB Total')]),
          E('div', { 'style': 'display:flex;align-items:center;gap:12px;' }, [
            makeDonutMini([
              { label: 'Used', val: mem.used_mb || 0, color: '#a855f7' },
              { label: 'Cache', val: mem.cache_mb || 0, color: '#06b6d4' },
              { label: 'Buf', val: mem.buf_mb || 0, color: '#f59e0b' },
              { label: 'Free', val: mem.free_mb || 0, color: '#10b981' }
            ], totalM, Math.round(((mem.used_mb || 0) * 100) / totalM) + '%', 'USED'),
            E('div', { 'class': 'sky-legend', 'style': 'flex-direction:column;gap:4px;' }, [
              E('span', {}, [E('i', { 'class': 'sky-legend-dot', 'style': 'background:#a855f7' }), 'Used ' + (mem.used_mb || 0) + 'M']),
              E('span', {}, [E('i', { 'class': 'sky-legend-dot', 'style': 'background:#06b6d4' }), 'Cache ' + (mem.cache_mb || 0) + 'M']),
              E('span', {}, [E('i', { 'class': 'sky-legend-dot', 'style': 'background:#f59e0b' }), 'Buf ' + (mem.buf_mb || 0) + 'M']),
              E('span', {}, [E('i', { 'class': 'sky-legend-dot', 'style': 'background:#10b981' }), 'Free ' + (mem.free_mb || 0) + 'M'])
            ])
          ])
        ]),

        E('div', { 'class': 'sky-card' }, [
          E('div', { 'class': 'sky-card-hdr' }, [E('h4', {}, 'Storage & USB NAS'), E('span', { 'class': 'sky-card-sub' }, 'SSK Dock Ready')]),
          E('div', { 'style': 'display:flex;flex-direction:column;gap:8px;' }, sRows)
        ]),

        E('div', { 'class': 'sky-card' }, [
          E('div', { 'class': 'sky-card-hdr' }, [
            E('h4', {}, 'Cellular 5G/LTE'),
            E('div', { 'style': 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;' }, [
              E('span', { 'class': 'sky-pill ok' }, bandText),
              E('span', { 'class': 'sky-card-sub' }, cel.modem || 'Fibocom FG360')
            ])
          ]),
          E('div', { 'class': 'sky-sig-row' }, [
            E('div', { 'class': 'sky-big-val' }, (function(){ var p = computeUnifiedSignalPct(cel); return p + (p !== '--' ? '%' : ''); })()),
            makeSignalBars(computeUnifiedSignalPct(cel))
          ]),
          E('div', { 'class': 'sky-kpi-row cols-4' }, [
            E('div', { 'class': 'sky-kpi' }, [E('div', { 'class': 'sky-kpi-label' }, 'RSRP'), E('div', { 'class': 'sky-kpi-val' }, cel.rsrp)]),
            E('div', { 'class': 'sky-kpi' }, [E('div', { 'class': 'sky-kpi-label' }, 'RSRQ'), E('div', { 'class': 'sky-kpi-val' }, cel.rsrq)]),
            E('div', { 'class': 'sky-kpi' }, [E('div', { 'class': 'sky-kpi-label' }, 'SINR'), E('div', { 'class': 'sky-kpi-val' }, cel.sinr)]),
            E('div', { 'class': 'sky-kpi' }, [E('div', { 'class': 'sky-kpi-label' }, 'PCI'), E('div', { 'class': 'sky-kpi-val' }, cel.pci)])
          ]),
          E('div', { 'class': 'sky-card-sub' }, (cel.operator || '5G / LTE') + ' · EARFCN ' + (cel.earfcn || '--') + ' · Temp ' + (cel.mtemp || '--'))
        ]),

        E('div', { 'class': 'sky-card' }, [
          E('div', { 'class': 'sky-card-hdr' }, [E('h4', {}, 'Wi-Fi & Clients'), E('span', { 'class': 'sky-pill ok' }, clients.length + ' Active')]),
          E('div', { 'class': 'sky-cli-list' }, cRows)
        ]),

        E('div', { 'class': 'sky-card' }, [
          E('div', { 'class': 'sky-card-hdr' }, [E('h4', {}, 'Ports & Throughput'), E('span', { 'class': 'sky-card-sub' }, (net.iface || 'ccmni1') + ' (active)')]),
          E('div', { 'class': 'sky-ports' }, (d.ports || [
            { label: '2.5G', up: false }, { label: 'LAN1', up: false },
            { label: 'LAN2', up: false }, { label: 'LAN3', up: false },
            { label: 'LAN4', up: false }, { label: 'USB3', up: false }
          ]).map(function (pt) {
            return E('div', { 'class': 'sky-port' + (pt.up ? ' up' : ''), 'title': pt.up ? (pt.speed > 0 ? pt.speed + ' Mbps' : 'Connected') : 'Unplugged' }, [
              E('div', { 'class': 'sky-port-led' }),
              pt.label
            ]);
          })),
          E('div', { 'class': 'sky-kpi-row' }, [
            E('div', { 'class': 'sky-kpi' }, [E('div', { 'class': 'sky-kpi-label' }, '↓ Download'), E('div', { 'class': 'sky-kpi-val', 'style': 'color:#22d3ee' }, fmtRate(downBps))]),
            E('div', { 'class': 'sky-kpi' }, [E('div', { 'class': 'sky-kpi-label' }, '↑ Upload'), E('div', { 'class': 'sky-kpi-val', 'style': 'color:#a855f7' }, fmtRate(upBps))])
          ]),
          E('div', { 'class': 'sky-card-sub' }, 'Total RX: ' + fmtBytes(net.rx_bytes) + ' · TX: ' + fmtBytes(net.tx_bytes))
        ])
      ])
    ]);
  }
});
