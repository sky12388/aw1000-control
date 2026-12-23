/* AW1000 PWA 1-Tap Remote Lifeline Wizard (NetBird + Tailscale + SSH) */
(function () {
  var API = '/cgi-bin/sky-lifeline';

  function injectStyles() {
    if (document.getElementById('ll-pwa-css')) return;
    var s = document.createElement('style');
    s.id = 'll-pwa-css';
    s.textContent =
      '#ll-fab{position:fixed;right:16px;bottom:78px;z-index:9990;border:none;border-radius:999px;padding:10px 14px;font-weight:700;font-size:12px;color:#fff;background:linear-gradient(135deg,#0ea5e9,#6366f1);box-shadow:0 8px 24px rgba(14,165,233,.4);cursor:pointer}' +
      '#ll-modal{position:fixed;inset:0;z-index:9998;background:rgba(2,6,23,.82);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:14px}' +
      '#ll-modal.open{display:flex}' +
      '.ll-pbox{width:100%;max-width:520px;max-height:90vh;overflow:auto;background:#0f172a;border:1px solid rgba(56,189,248,.35);border-radius:16px;padding:16px;color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,.55)}' +
      '.ll-phdr{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}' +
      '.ll-pcard{background:rgba(2,6,23,.55);border:1px solid rgba(148,163,184,.2);border-radius:12px;padding:12px;margin-bottom:10px}' +
      '.ll-prow{display:flex;justify-content:space-between;align-items:center;gap:8px}' +
      '.ll-pbadge{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(148,163,184,.2);color:#cbd5e1}' +
      '.ll-pbadge.ok{background:rgba(16,185,129,.2);color:#34d399}.ll-pbadge.warn{background:rgba(245,158,11,.2);color:#fbbf24}.ll-pbadge.err{background:rgba(239,68,68,.2);color:#f87171}' +
      '.ll-pip{font-family:ui-monospace,monospace;font-size:12px;color:#38bdf8;margin:4px 0 8px}' +
      '.ll-pinp{width:100%;box-sizing:border-box;background:#0b1120;color:#fff;border:1px solid rgba(148,163,184,.3);border-radius:8px;padding:8px 10px;font-size:13px;margin:4px 0 8px}' +
      '.ll-pbtns{display:flex;gap:8px;flex-wrap:wrap}' +
      '.ll-pbtn{border:none;border-radius:8px;padding:7px 12px;font-size:12px;font-weight:700;cursor:pointer}' +
      '.ll-pbtn.pri{background:#0ea5e9;color:#fff}.ll-pbtn.sec{background:rgba(148,163,184,.22);color:#e2e8f0}.ll-pbtn.dan{background:rgba(239,68,68,.24);color:#fca5a5}' +
      '#ll-ptoast{margin-top:6px;font-size:12px;min-height:18px;color:#38bdf8}';
    document.head.appendChild(s);
  }

  function getSid() {
    try {
      var raw = localStorage.getItem('aw1000_session') || localStorage.getItem('ubus_session') || '';
      if (raw && raw[0] === '{') { var o = JSON.parse(raw); return o.ubus_rpc_session || o.sid || ''; }
      return raw;
    } catch (e) { return ''; }
  }

  function callApi(payload) {
    var hdrs = { 'Content-Type': 'application/json' };
    var sid = getSid();
    if (sid) hdrs['Authorization'] = 'Bearer ' + sid;
    return fetch(API, payload ? {
      method: 'POST', credentials: 'same-origin', headers: hdrs,
      body: JSON.stringify(Object.assign({}, payload, sid ? { ubus_session: sid } : {}))
    } : { credentials: 'same-origin' }).then(function (r) { return r.json(); });
  }

  function setMsg(msg, ok) {
    var t = document.getElementById('ll-ptoast');
    if (!t) return;
    t.textContent = msg || '';
    t.style.color = ok === false ? '#f87171' : '#34d399';
  }

  function render(d) {
    if (!d) return;
    var nb = d.netbird || {}, ts = d.tailscale || {}, sh = d.ssh || {};
    var nbB = document.getElementById('ll-p-nbb'), nbI = document.getElementById('ll-p-nbi');
    if (!nb.installed) { nbB.className = 'll-pbadge err'; nbB.textContent = 'Missing'; nbI.textContent = 'Install netbird first'; }
    else if (nb.connected) { nbB.className = 'll-pbadge ok'; nbB.textContent = 'Connected (' + (nb.peers || 0) + ')'; nbI.textContent = 'IP: ' + (nb.ip || '—'); }
    else { nbB.className = 'll-pbadge warn'; nbB.textContent = nb.running ? 'Running' : 'Stopped'; nbI.textContent = 'IP: ' + (nb.ip || 'Not connected'); }

    var tsB = document.getElementById('ll-p-tsb'), tsI = document.getElementById('ll-p-tsi');
    if (!ts.installed) { tsB.className = 'll-pbadge err'; tsB.textContent = 'Missing'; tsI.textContent = 'Install tailscale first'; }
    else if (ts.connected) { tsB.className = 'll-pbadge ok'; tsB.textContent = 'Connected'; tsI.textContent = 'IP: ' + (ts.ip || '—'); }
    else { tsB.className = 'll-pbadge warn'; tsB.textContent = ts.backend_state || 'Stopped'; tsI.textContent = 'IP: ' + (ts.ip || 'Not connected'); }

    var shB = document.getElementById('ll-p-shb'), shI = document.getElementById('ll-p-shi');
    shB.className = sh.running ? 'll-pbadge ok' : 'll-pbadge err';
    shB.textContent = sh.running ? 'Running' : 'Stopped';
    shI.textContent = 'Port ' + (sh.port || '22') + (sh.firewall_ok ? ' · FW OK' : ' · Click Restart for VPN FW');

    var wg = d.guardian || {};
    var wgB = document.getElementById('ll-p-wgb'), wgI = document.getElementById('ll-p-wgi'), wgT = document.getElementById('ll-p-wgt');
    window._pwaWgEn = wg.enabled === 1;
    var h = wg.health || 'Unknown';
    if (wgB) { wgB.className = h === 'Healthy' ? 'll-pbadge ok' : (h === 'Down' ? 'll-pbadge err' : 'll-pbadge warn'); wgB.textContent = h; }
    if (wgI) wgI.textContent = 'RTT: ' + (wg.rtt_ms != null ? wg.rtt_ms + ' ms' : '—') + ' · Loss: ' + (wg.loss != null ? wg.loss + '%' : '—');
    if (wgT) wgT.textContent = window._pwaWgEn ? 'Disable' : 'Enable';
    var wgL = document.getElementById('ll-p-wgl');
    if (wgL && d.guardian_log) wgL.textContent = d.guardian_log.trim() || 'No events yet';
  }

  function mount() {
    if (document.getElementById('ll-fab')) return;
    injectStyles();
    var fab = document.createElement('button');
    fab.id = 'll-fab';
    fab.type = 'button';
    fab.textContent = 'Lifeline';
    var modal = document.createElement('div');
    modal.id = 'll-modal';
    modal.innerHTML =
      '<div class="ll-pbox">' +
      '<div class="ll-phdr"><strong>Remote Lifeline Wizard</strong><button id="ll-pclose" class="ll-pbtn sec" type="button">Close</button></div>' +
      '<div class="ll-pcard"><div class="ll-prow"><b>NetBird</b><span id="ll-p-nbb" class="ll-pbadge">…</span></div>' +
      '<div id="ll-p-nbi" class="ll-pip">IP: —</div>' +
      '<input id="ll-p-nbk" class="ll-pinp" type="password" placeholder="Paste NetBird setup key" />' +
      '<input id="ll-p-nbm" class="ll-pinp" type="text" value="https://api.netbird.io" placeholder="Management URL" />' +
      '<div class="ll-pbtns"><button id="ll-p-nbc" class="ll-pbtn pri" type="button">Connect</button><button id="ll-p-nbd" class="ll-pbtn dan" type="button">Disconnect</button></div></div>' +
      '<div class="ll-pcard"><div class="ll-prow"><b>Tailscale</b><span id="ll-p-tsb" class="ll-pbadge">…</span></div>' +
      '<div id="ll-p-tsi" class="ll-pip">IP: —</div>' +
      '<input id="ll-p-tsk" class="ll-pinp" type="password" placeholder="tskey-auth-..." />' +
      '<div style="font-size:12px;margin:0 0 8px;color:#cbd5e1;display:flex;gap:12px;flex-wrap:wrap">' +
      '<label><input id="ll-p-tsr" type="checkbox"/> Accept routes</label>' +
      '<label><input id="ll-p-tse" type="checkbox"/> Exit node</label></div>' +
      '<div class="ll-pbtns"><button id="ll-p-tsc" class="ll-pbtn pri" type="button">Connect</button><button id="ll-p-tsd" class="ll-pbtn dan" type="button">Disconnect</button></div></div>' +
      '<div class="ll-pcard"><div class="ll-prow"><b>SSH (Dropbear)</b><span id="ll-p-shb" class="ll-pbadge">…</span></div>' +
      '<div id="ll-p-shi" class="ll-pip">Port 22</div>' +
      '<div class="ll-pbtns" style="margin-bottom:8px"><button id="ll-p-shr" class="ll-pbtn pri" type="button">Enable / Restart SSH</button></div>' +
      '<input id="ll-p-shpw" class="ll-pinp" type="password" placeholder="New root password (min 4 chars)" />' +
      '<button id="ll-p-shps" class="ll-pbtn sec" type="button">Update Password</button></div>' +
      '<div class="ll-pcard"><div class="ll-prow"><b>Auto-Recovery Guardian</b><span id="ll-p-wgb" class="ll-pbadge">…</span></div>' +
      '<div id="ll-p-wgi" class="ll-pip">RTT: — · Loss: —</div>' +
      '<div class="ll-pbtns" style="margin-bottom:8px"><button id="ll-p-wgt" class="ll-pbtn sec" type="button">Toggle</button><button id="ll-p-wgr" class="ll-pbtn pri" type="button">Refresh 5G Now</button></div>' +
      '<pre id="ll-p-wgl" style="margin:0;max-height:90px;overflow:auto;background:#0b1120;color:#94a3b8;border:1px solid rgba(148,163,184,.2);border-radius:8px;padding:6px;font-size:10px;white-space:pre-wrap">No events yet</pre></div>' +
      '<div id="ll-ptoast"></div></div>';
    document.body.appendChild(fab);
    document.body.appendChild(modal);

    function refresh() { callApi(null).then(render).catch(function () { setMsg('Failed to load status', false); }); }
    function act(payload) {
      setMsg('Working…', true);
      callApi(payload).then(function (d) { render(d); setMsg(d.message || (d.ok ? 'Done' : 'Error'), d.ok); })
        .catch(function () { setMsg('Request failed', false); });
    }
    fab.onclick = function () { modal.classList.add('open'); refresh(); };
    document.getElementById('ll-pclose').onclick = function () { modal.classList.remove('open'); };
    modal.onclick = function (e) { if (e.target === modal) modal.classList.remove('open'); };
    document.getElementById('ll-p-nbc').onclick = function () {
      var k = document.getElementById('ll-p-nbk').value.trim();
      var m = document.getElementById('ll-p-nbm').value.trim();
      if (!k) return setMsg('Paste a NetBird setup key', false);
      act({ action: 'netbird_connect', setup_key: k, mgmt_url: m });
      document.getElementById('ll-p-nbk').value = '';
    };
    document.getElementById('ll-p-nbd').onclick = function () { act({ action: 'netbird_disconnect' }); };
    document.getElementById('ll-p-tsc').onclick = function () {
      var k = document.getElementById('ll-p-tsk').value.trim();
      if (!k) return setMsg('Paste a Tailscale auth key', false);
      act({ action: 'tailscale_connect', auth_key: k, accept_routes: document.getElementById('ll-p-tsr').checked, advertise_exit: document.getElementById('ll-p-tse').checked });
      document.getElementById('ll-p-tsk').value = '';
    };
    document.getElementById('ll-p-tsd').onclick = function () { act({ action: 'tailscale_disconnect' }); };
    document.getElementById('ll-p-shr').onclick = function () { act({ action: 'ssh_restart' }); };
    document.getElementById('ll-p-shps').onclick = function () {
      var pw = document.getElementById('ll-p-shpw').value;
      if (!pw || pw.length < 4) return setMsg('Password must be >= 4 chars', false);
      act({ action: 'ssh_passwd', password: pw });
      document.getElementById('ll-p-shpw').value = '';
    };
    document.getElementById('ll-p-wgt').onclick = function () { act({ action: 'guardian_toggle', enabled: !window._pwaWgEn }); };
    document.getElementById('ll-p-wgr').onclick = function () { act({ action: 'guardian_refresh' }); };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
