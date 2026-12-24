/* AW1000 Wi-Fi Repeater (WWAN Client) Module for /www/app/ */
(function () {
  var UBUS_URL = '/cgi-bin/ubus';
  var pollTimer = null;
  var state = {
    step: 1,
    band: '2.4g',
    networks: [],
    selected: null,
    status: null,
    busy: false,
    msg: '',
    err: ''
  };

  function getSid() {
    try {
      return localStorage.getItem('aw1000_sid') ||
             localStorage.getItem('ubus_sid') ||
             sessionStorage.getItem('aw1000_sid') ||
             '00000000000000000000000000000000';
    } catch (e) {
      return '00000000000000000000000000000000';
    }
  }

  function ubusCall(fn, args) {
    return fetch(UBUS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'call',
        params: [getSid(), 'aw1000', fn, args || {}]
      })
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.result) {
        if (j.result[0] === 6) {
          throw new Error((j.result[1] && j.result[1].error) || 'Login required (unlock Edit Mode first)');
        }
        return j.result[1] || {};
      }
      throw new Error((j && j.error && j.error.message) || 'RPC error');
    });
  }

  function refreshStatus() {
    return ubusCall('wwan_status', {}).then(function (s) {
      state.status = s;
      updatePill();
      renderCard();
      return s;
    }).catch(function () {});
  }

  function ensureStyles() {
    if (document.getElementById('wwan-pwa-style')) return;
    var st = document.createElement('style');
    st.id = 'wwan-pwa-style';
    st.textContent = [
      '.wwan-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;cursor:pointer;border:1px solid rgba(34,211,238,.45);background:rgba(15,23,42,.85);color:#e2e8f0;margin-left:8px;vertical-align:middle}',
      '.wwan-pill.is-wwan{border-color:#22d3ee;color:#67e8f9;background:rgba(8,145,178,.22)}',
      '.wwan-pill.is-5g{border-color:rgba(16,185,129,.5);color:#6ee7b7;background:rgba(16,185,129,.12)}',
      '.wwan-pill.is-skyos{position:fixed;left:16px;bottom:78px;z-index:9990;display:inline-flex;align-items:center;gap:6px;padding:10px 14px;border-radius:999px;font-size:12px;font-weight:700;border:1px solid rgba(168,85,247,.65);color:#f3e8ff;background:linear-gradient(135deg,#7e22ce,#4f46e5);box-shadow:0 8px 24px rgba(126,34,206,.4);text-decoration:none;cursor:pointer}',
      '.wwan-card{margin:14px 0 88px;padding:14px;border-radius:14px;background:rgba(15,23,42,.82);border:1px solid rgba(148,163,184,.25);color:#e2e8f0}',
      '.wwan-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px}',
      '.wwan-title{font-size:15px;font-weight:700;color:#f8fafc}',
      '.wwan-steps{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}',
      '.wwan-step{padding:4px 10px;border-radius:999px;font-size:11px;background:rgba(30,41,59,.9);color:#94a3b8;border:1px solid rgba(148,163,184,.2);cursor:pointer}',
      '.wwan-step.active{background:rgba(34,211,238,.2);color:#67e8f9;border-color:#22d3ee;font-weight:700}',
      '.wwan-btn{padding:7px 12px;border-radius:8px;border:1px solid rgba(34,211,238,.45);background:rgba(14,116,144,.35);color:#ecfeff;font-size:12px;font-weight:600;cursor:pointer}',
      '.wwan-btn:disabled{opacity:.5;cursor:not-allowed}',
      '.wwan-btn.secondary{background:rgba(30,41,59,.8);border-color:rgba(148,163,184,.35);color:#cbd5e1}',
      '.wwan-btn.warn{background:rgba(217,119,6,.25);border-color:#f59e0b;color:#fde68a}',
      '.wwan-list{display:flex;flex-direction:column;gap:6px;max-height:220px;overflow:auto;margin-top:8px}',
      '.wwan-ap{display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:10px;background:rgba(30,41,59,.75);border:1px solid rgba(148,163,184,.18);cursor:pointer;font-size:12px}',
      '.wwan-ap.sel{border-color:#22d3ee;background:rgba(8,145,178,.22)}',
      '.wwan-input{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid rgba(148,163,184,.35);background:#0f172a;color:#f8fafc;margin:6px 0 10px}',
      '.wwan-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:8px 0}',
      '.wwan-kv{padding:8px;border-radius:8px;background:rgba(30,41,59,.65);font-size:12px}',
      '.wwan-kv span{display:block;font-size:10px;color:#94a3b8;text-transform:uppercase}',
      '.wwan-msg{padding:8px 10px;border-radius:8px;font-size:12px;margin:8px 0;background:rgba(16,185,129,.15);border:1px solid rgba(16,185,129,.4);color:#a7f3d0}',
      '.wwan-err{padding:8px 10px;border-radius:8px;font-size:12px;margin:8px 0;background:rgba(239,68,68,.15);border:1px solid rgba(239,68,68,.45);color:#fecaca}',
      '.wwan-warn{padding:8px 10px;border-radius:8px;font-size:12px;margin:8px 0;background:rgba(245,158,11,.15);border:1px solid rgba(245,158,11,.45);color:#fde68a}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function updatePill() {
    ensureStyles();
    var isWwan = state.status && state.status.mode === 'wwan';
    var pill = document.getElementById('wwan-hero-pill');
    if (!pill) {
      var host = document.querySelector('header, .hero, .topbar, main');
      if (!host) return;
      pill = document.createElement('button');
      pill.id = 'wwan-hero-pill';
      pill.type = 'button';
      pill.onclick = function () {
        var el = document.getElementById('wwan-repeater-card');
        if (el) {
          el.style.display = 'block';
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          renderCard(true);
          var c = document.getElementById('wwan-repeater-card');
          if (c) {
            c.style.display = 'block';
            c.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      };
      host.appendChild(pill);
    }
    pill.className = 'wwan-pill ' + (isWwan ? 'is-wwan' : 'is-5g');
    pill.textContent = isWwan ? '● Wi-Fi Repeater' : '● 5G SIM';
  }

  function ensureSkyosButton() {
    ensureStyles();
    if (document.getElementById('skyos-back-pill')) return;
    var skyBtn = document.createElement('a');
    skyBtn.id = 'skyos-back-pill';
    skyBtn.className = 'wwan-pill is-skyos';
    skyBtn.href = '/cgi-bin/luci/';
    skyBtn.textContent = '← SkyOS';
    skyBtn.title = 'Switch back to SkyOS / LuCI Web UI';
    document.body.appendChild(skyBtn);
  }

  function findCardHost() {
    var main = document.querySelector('main') || document.getElementById('app') || document.body;
    return main;
  }

  function fmtTypeProvider(ap) {
    var t = String(ap.ap_type || 'Fiber / Router').trim();
    var p = String(ap.provider || '').trim();
    var normT = t.toLowerCase().replace(/[\s\/]+/g, '');
    var normP = p.toLowerCase().replace(/[\s\/]+/g, '');
    if (!p || normP === 'unknown' || normP === normT) return t;
    return t + ' · ' + p;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function renderCard(forceShow) {
    ensureStyles();
    var card = document.getElementById('wwan-repeater-card');
    if (!card) {
      var host = findCardHost();
      if (!host) return;
      card = document.createElement('section');
      card.id = 'wwan-repeater-card';
      card.className = 'wwan-card';
      card.style.display = forceShow ? 'block' : 'none';
      host.appendChild(card);
    } else if (forceShow) {
      card.style.display = 'block';
    }
    var s = state.status || {};
    var isWwan = s.mode === 'wwan';
    var html = '';
    html += '<div class="wwan-head">';
    html += '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">';
    html += '<button type="button" class="wwan-btn secondary" id="wwan-back-home-btn" aria-label="Back to Home">&larr; Back</button>';
    html += '<div class="wwan-title">Wi-Fi Repeater (WWAN)</div>';
    html += '</div>';
    if (s.profile_saved) {
      html += '<button class="wwan-btn" id="wwan-toggle-btn" ' + (state.busy ? 'disabled' : '') + '>';
      html += isWwan ? 'Switch to 5G SIM Mode' : 'Switch to Wi-Fi Repeater (' + esc(s.saved_ssid) + ')';
      html += '</button>';
    }
    html += '</div>';

    if (state.err) html += '<div class="wwan-err">' + esc(state.err) + '</div>';
    if (state.msg) html += '<div class="wwan-msg">' + esc(state.msg) + '</div>';

    html += '<div class="wwan-steps">';
    ['1. Scan', '2. Connect', '3. Live Status', '4. Save Profile'].forEach(function (label, idx) {
      var n = idx + 1;
      html += '<button type="button" class="wwan-step ' + (state.step === n ? 'active' : '') + '" data-step="' + n + '">' + label + '</button>';
    });
    html += '</div>';

    if (state.step === 1) {
      html += '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">';
      html += '<button type="button" class="wwan-btn ' + (state.band === '2.4g' ? '' : 'secondary') + '" data-band="2.4g">2.4 GHz (apcli0)</button>';
      html += '<button type="button" class="wwan-btn ' + (state.band === '5g' ? '' : 'secondary') + '" data-band="5g">5 GHz (apclii0)</button>';
      html += '<button type="button" class="wwan-btn" id="wwan-scan-btn" ' + (state.busy ? 'disabled' : '') + '>' + (state.busy ? 'Scanning…' : 'Scan APs') + '</button>';
      html += '</div>';
      if (state.networks.length) {
        html += '<div class="wwan-list">';
        state.networks.forEach(function (ap, i) {
          var sel = state.selected && state.selected.bssid === ap.bssid;
          var sig = Number(ap.signal_pct || 0);
          var sigColor = sig >= 65 ? '#10b981' : (sig >= 35 ? '#f59e0b' : '#ef4444');
          var wpsOn = ap.wps === 'YES';
          html += '<div class="wwan-ap ' + (sel ? 'sel' : '') + '" data-ap="' + i + '" style="gap:8px;flex-wrap:wrap">';
          html += '<div style="min-width:0;flex:1 1 180px"><strong>' + esc(ap.ssid) + '</strong> ';
          html += '<span style="color:#94a3b8;font-size:11px">Ch ' + esc(ap.channel) + ' · ' + esc(ap.security_label || ap.security) + '</span><br>';
          html += '<span style="font-size:10px;color:#cbd5e1">' + esc(fmtTypeProvider(ap)) + '</span> ';
          html += '<span style="font-size:10px;padding:1px 5px;border-radius:4px;font-weight:700;' + (wpsOn ? 'background:rgba(245,158,11,.2);color:#fbbf24' : 'background:rgba(148,163,184,.15);color:#94a3b8') + '">' + (wpsOn ? 'WPS: ON' : 'WPS: OFF') + '</span>';
          if (ap.channel_mismatch) html += ' <span style="color:#fbbf24;font-size:10px" title="2.4 GHz AP will hop to this channel (brief 1-3s CCTV reconnect)">⚠ Ch shift</span>';
          html += '</div><div style="text-align:right;flex:0 0 60px"><strong style="color:' + sigColor + '">' + esc(sig) + '%</strong>';
          html += '<div style="width:56px;height:5px;background:rgba(148,163,184,.2);border-radius:3px;margin-top:3px;overflow:hidden"><div style="width:' + Math.max(4, sig) + '%;height:100%;background:' + sigColor + '"></div></div></div></div>';
        });
        html += '</div>';
      } else {
        html += '<div style="font-size:12px;color:#94a3b8;margin-top:8px">Click Scan APs to run an on-demand SiteSurvey.</div>';
      }
    } else if (state.step === 2) {
      var ap = state.selected || { ssid: s.saved_ssid || '', bssid: '', channel: '', security: 'WPA2PSK/AES' };
      html += '<div style="font-size:12px;margin-bottom:6px">Target: <strong>' + esc(ap.ssid || 'None selected') + '</strong> (' + esc(state.band) + (ap.channel ? ', Ch ' + esc(ap.channel) : '') + ')</div>';
      if (ap.channel_mismatch) {
        html += '<div class="wwan-warn">2.4 GHz uplink is on a different channel from Nightwish. Your 2.4 GHz CCTVs will reconnect briefly (~1–3s) without re-pairing.</div>';
      }
      html += '<input class="wwan-input" id="wwan-ssid" placeholder="SSID" value="' + esc(ap.ssid) + '">';
      html += '<input class="wwan-input" id="wwan-pass" type="password" placeholder="Wi-Fi password (blank for Open)">';
      html += '<div style="display:flex;gap:8px">';
      html += '<button type="button" class="wwan-btn" id="wwan-connect-btn" ' + (state.busy ? 'disabled' : '') + '>' + (state.busy ? 'Connecting (18s max)…' : 'Connect') + '</button>';
      html += '<button type="button" class="wwan-btn secondary" data-step="1">Back</button>';
      html += '</div>';
    } else if (state.step === 3) {
      html += '<div class="wwan-grid">';
      html += '<div class="wwan-kv"><span>Mode</span>' + esc(s.mode || '5g') + '</div>';
      html += '<div class="wwan-kv"><span>Link</span>' + (s.link_up ? 'Connected' : 'Down') + '</div>';
      html += '<div class="wwan-kv"><span>IP</span>' + esc(s.ip || '--') + '</div>';
      html += '<div class="wwan-kv"><span>Gateway</span>' + esc(s.gateway || '--') + '</div>';
      html += '<div class="wwan-kv"><span>RSSI</span>' + esc(s.rssi || 0) + ' dBm</div>';
      html += '<div class="wwan-kv"><span>Channel</span>' + esc(s.channel || '--') + '</div>';
      html += '</div>';
      if (s.conflict_detected) {
        html += '<div class="wwan-warn">Subnet conflict detected: upstream AP overlaps ' + esc(s.lan_ip) + '. <button type="button" class="wwan-btn warn" id="wwan-fix-conflict">Shift LAN to 192.168.10.1</button></div>';
      }
      html += '<div style="display:flex;gap:8px;margin-top:8px">';
      html += '<button type="button" class="wwan-btn secondary" id="wwan-refresh-btn">Refresh</button>';
      html += '<button type="button" class="wwan-btn" data-step="4">Next: Save Profile</button>';
      html += '</div>';
    } else if (state.step === 4) {
      var sp = state.selected || { ssid: s.ssid || s.saved_ssid || '', bssid: s.bssid || '', security: 'WPA2PSK/AES' };
      html += '<div style="font-size:12px;margin-bottom:6px">Save credentials securely to <code>/etc/aw1000-wwan.conf</code> (mode 600) for 1-click toggling later.</div>';
      html += '<input class="wwan-input" id="wwan-save-ssid" placeholder="SSID" value="' + esc(sp.ssid) + '">';
      html += '<input class="wwan-input" id="wwan-save-pass" type="password" placeholder="Wi-Fi password">';
      html += '<button type="button" class="wwan-btn" id="wwan-save-btn" ' + (state.busy ? 'disabled' : '') + '>Save Profile</button>';
    }

    card.innerHTML = html;

    Array.prototype.forEach.call(card.querySelectorAll('[data-step]'), function (el) {
      el.onclick = function () {
        state.step = parseInt(el.getAttribute('data-step'), 10);
        state.err = '';
        if (state.step === 3) startPoll(); else stopPoll();
        renderCard();
      };
    });
    Array.prototype.forEach.call(card.querySelectorAll('[data-band]'), function (el) {
      el.onclick = function () {
        state.band = el.getAttribute('data-band');
        renderCard();
      };
    });
    Array.prototype.forEach.call(card.querySelectorAll('[data-ap]'), function (el) {
      el.onclick = function () {
        state.selected = state.networks[parseInt(el.getAttribute('data-ap'), 10)];
        state.step = 2;
        state.err = '';
        renderCard();
      };
    });

    var backHomeBtn = document.getElementById('wwan-back-home-btn');
    if (backHomeBtn) backHomeBtn.onclick = function (ev) {
      if (ev && ev.preventDefault) ev.preventDefault();
      if (ev && ev.stopPropagation) ev.stopPropagation();
      stopPoll();
      var c = document.getElementById('wwan-repeater-card');
      if (c) c.style.display = 'none';
      var appEl = document.getElementById('app');
      if (appEl) appEl.style.display = '';
      Array.prototype.forEach.call(document.querySelectorAll('nav, .bottom-nav, .tab-bar, [role="tablist"]'), function (n) {
        n.style.display = '';
        n.style.visibility = 'visible';
      });
      var homeBtn = Array.prototype.find.call(document.querySelectorAll('nav button, .bottom-nav button, [role="tab"], button, a'), function (b) {
        return /^home$/i.test((b.textContent || '').trim());
      });
      if (homeBtn) homeBtn.click();
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    };

    var scanBtn = document.getElementById('wwan-scan-btn');
    if (scanBtn) scanBtn.onclick = function () {
      state.busy = true; state.err = ''; state.msg = ''; renderCard();
      ubusCall('wwan_scan', { band: state.band }).then(function (r) {
        state.networks = (r && r.networks) || [];
        state.msg = 'Found ' + state.networks.length + ' network(s) on ' + state.band;
      }).catch(function (e) { state.err = e.message; }).finally(function () { state.busy = false; renderCard(); });
    };

    var connBtn = document.getElementById('wwan-connect-btn');
    if (connBtn) connBtn.onclick = function () {
      var ssid = document.getElementById('wwan-ssid').value.trim();
      var pass = document.getElementById('wwan-pass').value;
      var ap = state.selected || {};
      state.busy = true; state.err = ''; state.msg = ''; renderCard();
      ubusCall('wwan_connect', {
        band: state.band,
        ssid: ssid,
        password: pass,
        bssid: ap.bssid || '',
        channel: ap.channel ? String(ap.channel) : '',
        security: ap.security || 'WPA2PSK/AES'
      }).then(function (r) {
        if (r && r.ok) {
          state.status = r;
          state.selected = Object.assign({}, ap, { ssid: ssid, password: pass });
          state.step = 3;
          state.msg = 'Connected to ' + ssid;
          startPoll();
          updatePill();
        } else {
          state.err = (r && r.error) || 'Connection failed (rolled back)';
        }
      }).catch(function (e) { state.err = e.message; }).finally(function () { state.busy = false; renderCard(); });
    };

    var saveBtn = document.getElementById('wwan-save-btn');
    if (saveBtn) saveBtn.onclick = function () {
      var ssid = document.getElementById('wwan-save-ssid').value.trim();
      var pass = document.getElementById('wwan-save-pass').value || (state.selected && state.selected.password) || '';
      state.busy = true; state.err = ''; state.msg = ''; renderCard();
      ubusCall('wwan_save', {
        band: state.band,
        ssid: ssid,
        password: pass,
        bssid: (state.selected && state.selected.bssid) || '',
        security: (state.selected && state.selected.security) || 'WPA2PSK/AES'
      }).then(function (r) {
        if (r && r.ok) { state.msg = 'Profile saved for ' + ssid; refreshStatus(); }
        else state.err = (r && r.error) || 'Save failed';
      }).catch(function (e) { state.err = e.message; }).finally(function () { state.busy = false; renderCard(); });
    };

    var togBtn = document.getElementById('wwan-toggle-btn');
    if (togBtn) togBtn.onclick = function () {
      var target = (state.status && state.status.mode === 'wwan') ? '5g' : 'wwan';
      state.busy = true; state.err = ''; state.msg = ''; renderCard();
      ubusCall('wwan_toggle', { target: target }).then(function (r) {
        if (r && r.ok) {
          state.status = r;
          state.msg = target === '5g' ? 'Switched back to 5G SIM Mode' : 'Switched to Wi-Fi Repeater Mode';
          updatePill();
        } else {
          state.err = (r && r.error) || 'Toggle failed';
        }
      }).catch(function (e) { state.err = e.message; }).finally(function () { state.busy = false; renderCard(); });
    };

    var refBtn = document.getElementById('wwan-refresh-btn');
    if (refBtn) refBtn.onclick = refreshStatus;

    var fixBtn = document.getElementById('wwan-fix-conflict');
    if (fixBtn) fixBtn.onclick = function () {
      ubusCall('wwan_resolve_conflict', {}).then(function (r) {
        state.msg = 'LAN shifting to ' + (r.new_lan_ip || '192.168.10.1') + ' — reconnect to the new IP.';
        renderCard();
      }).catch(function (e) { state.err = e.message; renderCard(); });
    };
  }

  function startPoll() {
    stopPoll();
    pollTimer = setInterval(refreshStatus, 2000);
  }
  function stopPoll() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  function init() {
    ensureSkyosButton();
    refreshStatus();
    setTimeout(ensureSkyosButton, 400);
    setTimeout(updatePill, 800);
    setTimeout(renderCard, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
