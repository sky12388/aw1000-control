'use strict';
'require view';
'require rpc';
'require ui';

var callStatus = rpc.declare({ object: 'aw1000', method: 'wwan_status', expect: {} });
var callScan = rpc.declare({ object: 'aw1000', method: 'wwan_scan', params: [ 'band' ], expect: {} });
var callConnect = rpc.declare({ object: 'aw1000', method: 'wwan_connect', params: [ 'band', 'ssid', 'password', 'bssid', 'channel', 'security' ], expect: {} });
var callSave = rpc.declare({ object: 'aw1000', method: 'wwan_save', params: [ 'band', 'ssid', 'password', 'bssid', 'security' ], expect: {} });
var callToggle = rpc.declare({ object: 'aw1000', method: 'wwan_toggle', params: [ 'target' ], expect: {} });
var callResolve = rpc.declare({ object: 'aw1000', method: 'wwan_resolve_conflict', expect: {} });

function fmtTypeProvider(ap) {
	var t = (ap.ap_type || 'Fiber / Router').trim();
	var p = (ap.provider || '').trim();
	var normT = t.toLowerCase().replace(/[\s\/]+/g, '');
	var normP = p.toLowerCase().replace(/[\s\/]+/g, '');
	if (!p || normP === 'unknown' || normP === normT) return t;
	return t + ' · ' + p;
}

function copyText(txt, doneCb) {
	if (navigator.clipboard && navigator.clipboard.writeText) {
		navigator.clipboard.writeText(txt).then(doneCb).catch(doneCb);
	} else {
		var ta = document.createElement('textarea');
		ta.value = txt;
		document.body.appendChild(ta);
		ta.select();
		try { document.execCommand('copy'); } catch (e) {}
		document.body.removeChild(ta);
		if (doneCb) doneCb();
	}
}

function downloadCsv(rows) {
	var cols = ['ssid', 'bssid', 'oui_vendor', 'ap_type', 'provider', 'band', 'channel', 'bandwidth', 'signal_pct', 'rssi_dbm', 'encryption', 'cipher', 'pmf', 'wps', 'transition'];
	var csv = cols.join(',') + '\n';
	rows.forEach(function(r) {
		csv += cols.map(function(k) {
			var v = r[k] == null ? '' : String(r[k]);
			return '"' + v.replace(/"/g, '""') + '"';
		}).join(',') + '\n';
	});
	var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
	var url = URL.createObjectURL(blob);
	var a = document.createElement('a');
	a.href = url;
	a.download = 'aw1000-wifi-recon.csv';
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
	setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
}

return view.extend({
	load: function() {
		return callStatus();
	},

	render: function(st) {
		st = st || {};
		var isWwan = st.mode === 'wwan';
		var lastResults = [];
		var bandSel = E('select', { 'class': 'cbi-input-select', 'style': 'width:auto;margin-right:4px' }, [
			E('option', { 'value': '2.4g' }, '2.4 GHz (apcli0)'),
			E('option', { 'value': '5g' }, '5 GHz (apclii0)')
		]);
		var apContainer = E('div', { 'style': 'margin-top:10px;width:100%' }, 'Click "Scan APs" to run an on-demand SiteSurvey.');
		var ssidInput = E('input', { 'class': 'cbi-input-text', 'type': 'text', 'placeholder': 'Target SSID', 'value': st.saved_ssid || '' });
		var passInput = E('input', { 'class': 'cbi-input-text', 'type': 'password', 'placeholder': 'Wi-Fi Password' });
		var connectSection = null;
		var msgBox = E('div', { 'style': 'margin:10px 0' });
		var progWrap = E('div', { 'style': 'display:none;margin:10px 0;padding:10px 12px;border-radius:8px;background:rgba(15,23,42,.8);border:1px solid rgba(34,211,238,.35)' });
		var progLabel = E('div', { 'style': 'font-size:12px;color:#67e8f9;font-weight:600;margin-bottom:6px' }, 'Initializing radio survey...');
		var progTrack = E('div', { 'style': 'width:100%;height:8px;border-radius:999px;background:rgba(148,163,184,.2);overflow:hidden' });
		var progBar = E('div', { 'style': 'width:0%;height:100%;background:linear-gradient(90deg,#06b6d4,#22d3ee,#34d399);transition:width .25s ease' });
		progTrack.appendChild(progBar);
		progWrap.appendChild(progLabel);
		progWrap.appendChild(progTrack);
		var selectedAp = { bssid: '', channel: '', security: 'WPA2PSK/AES' };
		var scanTimer = null;

		function showMsg(text, isErr) {
			msgBox.innerHTML = '';
			msgBox.appendChild(E('div', { 'class': 'alert-message ' + (isErr ? 'warning' : 'notice') }, text));
		}

		function startProgress(band) {
			var pct = 8;
			progWrap.style.display = 'block';
			progBar.style.width = pct + '%';
			progLabel.textContent = 'Initializing radio survey... (' + pct + '%)';
			if (scanTimer) clearInterval(scanTimer);
			scanTimer = setInterval(function() {
				pct = Math.min(92, pct + 14);
				progBar.style.width = pct + '%';
				if (pct < 40) progLabel.textContent = 'Initializing radio survey... (' + pct + '%)';
				else if (pct < 75) progLabel.textContent = 'Scanning ' + (band === '5g' ? '5 GHz' : '2.4 GHz') + ' channels... (' + pct + '%)';
				else progLabel.textContent = 'Parsing beacons & recon telemetry... (' + pct + '%)';
			}, 380);
		}

		function finishProgress() {
			if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
			progBar.style.width = '100%';
			progLabel.textContent = 'Scan complete (100%)';
			setTimeout(function() { progWrap.style.display = 'none'; }, 900);
		}

		var toggleBtn = st.profile_saved ? E('button', {
			'class': 'cbi-button cbi-button-action',
			'click': function() {
				var target = isWwan ? '5g' : 'wwan';
				showMsg('Switching to ' + (target === '5g' ? '5G SIM Mode' : 'Wi-Fi Repeater Mode') + '...');
				callToggle(target).then(function(r) {
					if (r && r.ok) window.location.reload();
					else showMsg((r && r.error) || 'Toggle failed', true);
				});
			}
		}, isWwan ? 'Switch to 5G SIM Mode' : 'Switch to Wi-Fi Repeater (' + st.saved_ssid + ')') : E('span', {}, '');

		var copyJsonBtn = E('button', {
			'class': 'cbi-button',
			'style': 'font-size:11px',
			'click': function() {
				if (!lastResults.length) { showMsg('Run Scan APs first.', true); return; }
				copyText(JSON.stringify(lastResults, null, 2), function() {
					showMsg('Copied ' + lastResults.length + ' AP recon records as JSON.');
				});
			}
		}, 'Copy Recon JSON');

		var exportCsvBtn = E('button', {
			'class': 'cbi-button',
			'style': 'font-size:11px',
			'click': function() {
				if (!lastResults.length) { showMsg('Run Scan APs first.', true); return; }
				downloadCsv(lastResults);
				showMsg('Exported aw1000-wifi-recon.csv (' + lastResults.length + ' rows).');
			}
		}, 'Export CSV');

		var scanBtn = E('button', {
			'class': 'cbi-button cbi-button-apply',
			'click': function() {
				scanBtn.disabled = true;
				var band = bandSel.value;
				startProgress(band);
				callScan(band).then(function(r) {
					finishProgress();
					scanBtn.disabled = false;
					var list = (r && r.networks) || [];
					lastResults = list;
					apContainer.innerHTML = '';
					if (!list.length) {
						apContainer.textContent = 'No networks found.';
						return;
					}
					var tbl = E('table', {
						'class': 'table cbi-section-table',
						'style': 'width:100%;table-layout:fixed;border-collapse:collapse;font-size:12px'
					}, [
						E('tr', { 'class': 'tr table-titles' }, [
							E('th', { 'class': 'th', 'style': 'width:34%;padding:6px 4px' }, 'AP Identity'),
							E('th', { 'class': 'th', 'style': 'width:20%;padding:6px 4px' }, 'RF & Signal'),
							E('th', { 'class': 'th', 'style': 'width:34%;padding:6px 4px' }, 'Security Posture'),
							E('th', { 'class': 'th', 'style': 'width:12%;padding:6px 4px;text-align:right' }, 'Action')
						])
					]);
					list.forEach(function(ap) {
						var sig = Number(ap.signal_pct || 0);
						var wpsOn = ap.wps === 'YES';
						var bssidBtn = E('span', {
							'title': 'Click to copy BSSID',
							'style': 'font-family:monospace;font-size:10px;color:#67e8f9;cursor:pointer;text-decoration:underline dotted',
							'click': function() {
								copyText(ap.bssid, function() { showMsg('Copied BSSID: ' + ap.bssid); });
							}
						}, ap.bssid);
						var secBadges = [
							E('span', {
								'style': 'display:inline-block;padding:2px 5px;border-radius:4px;font-size:10px;font-weight:700;margin:0 4px 3px 0;background:rgba(56,189,248,.16);color:#7dd3fc'
							}, (ap.encryption || ap.security) + (ap.cipher && ap.cipher !== 'NONE' ? ' (' + ap.cipher + ')' : '')),
							E('span', {
								'style': 'display:inline-block;padding:2px 5px;border-radius:4px;font-size:10px;font-weight:700;margin:0 4px 3px 0;' +
									(wpsOn ? 'background:rgba(245,158,11,.22);color:#f59e0b;border:1px solid rgba(245,158,11,.45)' : 'background:rgba(148,163,184,.15);color:#94a3b8')
							}, wpsOn ? 'WPS: ON' : 'WPS: OFF')
						];
						if (ap.transition) {
							secBadges.push(E('span', {
								'style': 'display:inline-block;padding:2px 5px;border-radius:4px;font-size:10px;font-weight:700;margin:0 4px 3px 0;background:rgba(244,63,94,.18);color:#fda4af'
							}, 'Transition'));
						}
						if (ap.pmf && ap.pmf !== 'Off') {
							secBadges.push(E('span', {
								'style': 'display:inline-block;padding:2px 5px;border-radius:4px;font-size:10px;margin:0 4px 3px 0;background:rgba(16,185,129,.15);color:#6ee7b7'
							}, 'PMF: ' + ap.pmf));
						}
						tbl.appendChild(E('tr', { 'class': 'tr' }, [
							E('td', { 'class': 'td', 'style': 'padding:6px 4px;word-break:break-word' }, [
								E('strong', {}, ap.ssid),
								ap.channel_mismatch ? E('span', { 'style': 'color:#f59e0b;margin-left:5px;font-size:10px' }, '(Ch shift)') : '',
								E('div', { 'style': 'margin-top:2px' }, [ bssidBtn ]),
								E('div', { 'style': 'font-size:10px;color:#94a3b8' }, (ap.oui_vendor && ap.oui_vendor !== 'Unknown' ? ap.oui_vendor + ' · ' : '') + fmtTypeProvider(ap))
							]),
							E('td', { 'class': 'td', 'style': 'padding:6px 4px' }, [
								E('div', { 'style': 'font-size:11px;font-weight:700' }, 'Ch ' + String(ap.channel) + ' · ' + (ap.bandwidth || '20 MHz')),
								E('div', { 'style': 'font-size:10px;color:#cbd5e1' }, sig + '% (' + (ap.rssi_dbm != null ? ap.rssi_dbm : -95) + ' dBm)'),
								E('div', { 'style': 'width:100%;max-width:90px;height:5px;background:rgba(148,163,184,.2);border-radius:3px;margin-top:3px;overflow:hidden' }, [
									E('div', { 'style': 'width:' + Math.max(4, sig) + '%;height:100%;background:linear-gradient(90deg,#ef4444,#f59e0b,#10b981)' })
								])
							]),
							E('td', { 'class': 'td', 'style': 'padding:6px 4px;word-break:break-word' }, secBadges),
							E('td', { 'class': 'td', 'style': 'padding:6px 4px;text-align:right' }, E('button', {
								'class': 'cbi-button cbi-button-action',
								'style': 'padding:4px 8px;font-size:11px',
								'click': function() {
									ssidInput.value = ap.ssid === '<HIDDEN>' ? '' : ap.ssid;
									selectedAp = { bssid: ap.bssid, channel: String(ap.channel), security: ap.security };
									showMsg('Selected ' + ap.ssid + ' (Ch ' + ap.channel + '). Enter password and click Connect.');
									if (connectSection) connectSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
									setTimeout(function() { passInput.focus(); }, 200);
								}
							}, 'Select'))
						]));
					});
					apContainer.appendChild(tbl);
					showMsg('Scanned ' + list.length + ' AP(s), sorted highest signal first.');
				}).catch(function(err) {
					finishProgress();
					scanBtn.disabled = false;
					showMsg('Scan failed: ' + (err && err.message ? err.message : err), true);
				});
			}
		}, 'Scan APs');

		var connectBtn = E('button', {
			'class': 'cbi-button cbi-button-apply',
			'style': 'margin-right:8px',
			'click': function() {
				showMsg('Connecting to ' + ssidInput.value + ' (18s timeout with auto-rollback)...');
				callConnect(bandSel.value, ssidInput.value, passInput.value, selectedAp.bssid, selectedAp.channel, selectedAp.security).then(function(r) {
					if (r && r.ok) window.location.reload();
					else showMsg((r && r.error) || 'Connection failed', true);
				});
			}
		}, 'Connect');

		var saveBtn = E('button', {
			'class': 'cbi-button cbi-button-save',
			'click': function() {
				callSave(bandSel.value, ssidInput.value, passInput.value, selectedAp.bssid, selectedAp.security).then(function(r) {
					if (r && r.ok) showMsg('Profile saved for ' + ssidInput.value + '. Refresh to use the 1-Click toggle.');
					else showMsg((r && r.error) || 'Save failed', true);
				});
			}
		}, 'Save Profile');

		var children = [
			E('h2', {}, 'SkyOS — Wi-Fi Repeater & Recon'),
			E('div', { 'class': 'cbi-map-descr' }, 'On-demand wireless survey (apcli0/apclii0) with BSSID/OUI/WPS/PMF audit telemetry and 1-click 5G SIM fallback.'),
			msgBox,
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, 'Current Status'),
				E('p', {}, [
					E('strong', {}, 'Mode: '), isWwan ? 'Wi-Fi Repeater (WWAN)' : '5G SIM Mode', ' | ',
					E('strong', {}, 'IP: '), st.ip || '--', ' | ',
					E('strong', {}, 'Gateway: '), st.gateway || '--', ' | ',
					E('strong', {}, 'RSSI: '), (st.rssi || 0) + ' dBm', ' | ',
					E('strong', {}, 'Channel: '), String(st.channel || '--')
				]),
				toggleBtn
			])
		];

		if (st.conflict_detected) {
			children.push(E('div', { 'class': 'alert-message warning' }, [
				'Subnet conflict: upstream overlaps ' + (st.lan_ip || '192.168.1.1') + '. ',
				E('button', {
					'class': 'cbi-button cbi-button-negative',
					'click': function() {
						callResolve().then(function(r) {
							showMsg('Shifting LAN IP to ' + (r.new_lan_ip || '192.168.10.1') + '.');
						});
					}
				}, 'Shift LAN to 192.168.10.1')
			]));
		}

		children.push(E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '1. Scan & Select AP'),
			E('div', { 'style': 'display:flex;align-items:center;flex-wrap:wrap;gap:6px' }, [ bandSel, scanBtn, copyJsonBtn, exportCsvBtn ]),
			progWrap,
			apContainer
		]));

		connectSection = E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '2. Connect & Save Profile'),
			E('div', { 'class': 'cbi-value' }, [ E('label', { 'class': 'cbi-value-title' }, 'SSID'), E('div', { 'class': 'cbi-value-field' }, ssidInput) ]),
			E('div', { 'class': 'cbi-value' }, [ E('label', { 'class': 'cbi-value-title' }, 'Password'), E('div', { 'class': 'cbi-value-field' }, passInput) ]),
			E('div', { 'class': 'cbi-page-actions' }, [ connectBtn, saveBtn ])
		]);
		children.push(connectSection);

		return E('div', { 'style': 'max-width:100%;overflow-x:hidden' }, children);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
