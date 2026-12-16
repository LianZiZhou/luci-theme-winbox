'use strict';
'require baseclass';
'require winbox.wb as wbm';
'require winbox.table as tbl';

/*
 * Dual-flavour LoginView:
 *  - WinBox 4 Modern Login (LoginView.qml 1:1)
 *  - WinBox 3.43 Legacy Loader (winbox64.exe ConnectWindow / wWinMain 1:1)
 * SPDX-License-Identifier: Apache-2.0
 */

const wb = wbm.api, tr = wb.tr;
const $ = (s) => document.querySelector(s);

const MONO_MARK_PATH = 'M28 3.3a8 8 0 0 1 8 0l18.6 10.7a8 8 0 0 1 4 6.9v22.2a8 8 0 0 1-4 6.9L36 60.7a8 8 0 0 1-8 0L9.4 50a8 8 0 0 1-4-6.9V20.9a8 8 0 0 1 4-6.9ZM14.61 26.61a24.6 24.6 0 0 1 34.78 0 2.1 2.1 0 0 1-2.97 2.97 20.4 20.4 0 0 0-28.84 0 2.1 2.1 0 0 1-2.97-2.97ZM21.68 33.68a14.6 14.6 0 0 1 20.64 0 2.1 2.1 0 0 1-2.97 2.97 10.4 10.4 0 0 0-14.7 0 2.1 2.1 0 0 1-2.97-2.97ZM28 44a4 4 0 1 1 8 0 4 4 0 1 1-8 0Z';

function monoMarkSvg() {
	const d = E('div');

	d.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="' + MONO_MARK_PATH + '"/></svg>';

	return d.firstChild;
}

const CREDITS_TEXT = [
	'OpenWrt WinBox Theme (luci-theme-winbox / luci-theme-winbox-legacy)',
	'Licensed under the Apache License, Version 2.0.',
	'https://www.apache.org/licenses/LICENSE-2.0',
	'',
	'------------------------------------------------------------------------',
	'OpenWrt Project & LuCI Web Interface',
	'Copyright (C) OpenWrt.org contributors',
	'Licensed under the Apache License, Version 2.0 and GPL-2.0.',
	'https://openwrt.org/  |  https://github.com/openwrt/luci',
	'',
	'------------------------------------------------------------------------',
	'Inter Typeface',
	'Copyright (c) The Inter Project Authors (Rasmus Andersson)',
	'Licensed under the SIL Open Font License, Version 1.1.',
	'',
	'------------------------------------------------------------------------',
	'JetBrains Mono Typeface',
	'Copyright (c) JetBrains s.r.o.',
	'Licensed under the SIL Open Font License, Version 1.1.',
	'',
	'------------------------------------------------------------------------',
	'Inspiration & UI Layout Reference',
	'Inspired by MikroTik WinBox desktop management utility.',
	'MikroTik and WinBox are trademarks of Mikrotikls SIA.'
].join('\n');

const APACHE_LICENSE_TEXT = [
	'Apache License',
	'Version 2.0, January 2004',
	'http://www.apache.org/licenses/',
	'',
	'Licensed under the Apache License, Version 2.0 (the "License");',
	'you may not use this file except in compliance with the License.',
	'You may obtain a copy of the License at',
	'',
	'    http://www.apache.org/licenses/LICENSE-2.0',
	'',
	'Unless required by applicable law or agreed to in writing, software',
	'distributed under the License is distributed on an "AS IS" BASIS,',
	'WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.',
	'See the License for the specific language governing permissions and',
	'limitations under the License.'
].join('\n');

function fmtDate(ms) {
	if (!ms)
		return '';

	const d = new Date(ms), p = (n) => String(n).padStart(2, '0');

	return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

function fmtUptime(sec) {
	const u = parseInt(sec, 10);

	if (!(u >= 0))
		return '';

	const p = (n) => String(n).padStart(2, '0');
	const days = Math.floor(u / 86400);
	const hms = p(Math.floor(u / 3600) % 24) + ':' + p(Math.floor(u / 60) % 60) + ':' + p(u % 60);

	return days > 0 ? days + 'd ' + hms : hms;
}

function cleanHost(raw) {
	return String(raw || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
}

function isMacAddr(s) {
	return /^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/.test(String(s || '').trim());
}

function hostUrl(raw) {
	const trimmed = String(raw || '').trim();
	const h = cleanHost(trimmed);

	if (!h || isMacAddr(h) || !/^[\w.:\-\[\]]+$/.test(h))
		return null;

	const proto = /^https:/i.test(trimmed) ? 'https:' : /^http:/i.test(trimmed) ? 'http:' : location.protocol;

	return proto + '//' + h + location.pathname;
}

function recordMru(addr) {
	const h = String(addr || '').trim();

	if (!h)
		return;

	const cur = (wb.store('login.mru') || []).filter((x) => x && x != h);

	cur.unshift(h);
	wb.store('login.mru', cur.slice(0, 20));
}

function switchLoginLang(code) {
	wb.set('lang', code);
	try {
		sessionStorage.removeItem('winbox.lang.synced');
		sessionStorage.setItem('winbox.lang.pending', code);
	}
	catch (e) {}
	location.reload();
}

function zoomLogin(d) {
	if (d === 0) {
		wb.set('uiSize', wb.defaults.uiSize);
		wb.set('spacingSize', wb.defaults.spacingSize);

		return;
	}

	wb.set('uiSize', wb.clamp(wb.settings.uiSize + d, 8, 30));
	wb.set('spacingSize', wb.clamp(wb.settings.spacingSize + d, 8, 30));
}

/* Simple reversible obfuscation/cipher keyed by master password so exported/stored passwords respect Master Password */
function xorCodec(str, key) {
	if (!str)
		return '';
	if (!key)
		return str;

	const s = String(str), k = String(key);
	const out = [];

	for (let i = 0; i < s.length; i++)
		out.push(s.charCodeAt(i) ^ k.charCodeAt(i % k.length));

	return 'enc:' + btoa(String.fromCharCode(...out));
}

function xorDecode(val, key) {
	const s = String(val || '');

	if (!s.startsWith('enc:'))
		return s;
	if (!key)
		return '';

	try {
		const raw = atob(s.slice(4)), k = String(key);
		let out = '';

		for (let i = 0; i < raw.length; i++)
			out += String.fromCharCode(raw.charCodeAt(i) ^ k.charCodeAt(i % k.length));

		return out;
	}
	catch (e) {
		return '';
	}
}

function hashMaster(pw) {
	let h1 = 0x811c9dc5, h2 = 0x01000193;
	const s = String(pw || '');

	for (let i = 0; i < s.length; i++) {
		const c = s.charCodeAt(i);

		h1 ^= c;
		h1 = Math.imul(h1, 0x01000193) >>> 0;
		h2 ^= (c + i);
		h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
	}

	return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

/* ----------------------------------------------------- WinBox 4 Top Popups */

function loginSettingsPopup() {
	const S = wb.settings, h = (t) => E('div', { 'class': 'h' }, [ tr(t) ]), m = (t) => E('span', { 'class': 'm' }, [ tr(t) ]);
	const reset = (key, sync) => wb.btn({ icon: 'reset', cls: 'flat edge', title: tr('Reset'), click: () => { wb.set(key, wb.defaults[key]); sync(); } });
	const font = wb.combo({ width: 150, value: S.fontName, editable: true, items: [ 'Inter', 'system-ui', 'Segoe UI', 'Roboto', 'Noto Sans', 'Microsoft YaHei UI', 'PingFang SC' ].map((f) => ({ value: f, text: f })), onchange: (v) => wb.set('fontName', v.trim() || 'Inter') });
	const langItems = [ { value: 'auto', text: tr('Auto') } ].concat(wb.i18n.locales().map((l) => ({ value: l.code, text: l.nativeName, desc: l.code })));
	const langSel = wb.combo({ width: 170, value: S.lang || 'auto', items: langItems, onchange: switchLoginLang });
	const pct = (v) => Math.round(v / 12 * 100) + '%';
	const zval = E('span', { 'style': 'min-width:36px;text-align:right' }, [ pct(S.uiSize) ]);
	const zsl = wb.slider(8, 30, 1, S.uiSize, (v) => { wb.set('uiSize', v); wb.set('spacingSize', v); zval.textContent = pct(v); });

	wb.popup({ key: 'login.settings', x: innerWidth - 6, y: 34, align: 'right', cls: 'form edge', content: E('div', { 'class': 'wbset' }, [
		E('div', { 'class': 'sh' }, [ tr('Display & panels') ]),
		E('div', { 'class': 'bd' }, [
			h('Theme'), wb.radio([ tr('Auto'), tr('Dark'), tr('Light') ], S.themeMode, (i) => wb.set('themeMode', i))
		]),
		E('div', { 'class': 'sh' }, [ tr('User interface') ]),
		E('div', { 'class': 'bd' }, [
			h('Language'),
			E('div', { 'class': 'r', 'style': 'margin-top:4px' }, [ langSel ]),
			h('GUI font'), E('div', {}, [ m('Font used in interface') ]),
			E('div', { 'class': 'r', 'style': 'margin-top:4px' }, [ font, reset('fontName', () => font.set('Inter')) ]),
			h('Global zoom'),
			E('div', { 'class': 'r', 'style': 'margin-top:4px' }, [ zsl, zval, reset('uiSize', () => { wb.set('spacingSize', 12); zsl.set(12); zval.textContent = '100%'; }) ])
		])
	]) });
}

function loginShortcutsPopup() {
	const g = E('div', { 'class': 'wbkeys' });
	const group = (t) => g.appendChild(E('div', { 'class': 'gh' }, [ tr(t) ]));
	const key = (t, ...k) => {
		if (t)
			g.appendChild(E('div', { 'class': 'ln' }));

		g.append(
			E('span', { 'class': 'm', 'style': 'color:var(--fade)' }, [ t ? tr(t) : '' ]),
			E('span', { 'style': 'text-align:right' }, k.map((x) => E('kbd', {}, [ x ])))
		);
	};

	group('Application');
	key('Connect', 'Enter');
	key('Cancel connection', 'Esc');
	key('Zoom in', 'Ctrl', '+');
	key('Zoom out', 'Ctrl', '-');
	key('Zoom reset', 'Ctrl', '0');
	key('Toggle fullscreen', 'F11');
	group('Table');
	key('Find text', 'Ctrl', 'F');
	key('Open row', 'Enter');
	key('Select all rows', 'Ctrl', 'A');
	key('Copy Row', 'Ctrl', 'C');
	key('Remove selected rows', 'Delete');

	wb.popup({ key: 'login.shortcuts', x: innerWidth - 6, y: 34, align: 'right', cls: 'form edge', content: E('div', { 'class': 'wbset' }, [
		E('div', { 'class': 'sh' }, [ tr('Keyboard shortcuts') ]),
		E('div', { 'class': 'bd' }, [ g ])
	]) });
}

function loginAboutPopup(root) {
	const b = window.WB?.board || {};
	const rel = b.release?.description || root?.dataset?.release || 'OpenWrt';
	const model = b.model || root?.dataset?.board || '';
	const link = (t, u) => E('a', { 'href': u, 'target': '_blank', 'rel': 'noopener' }, [ tr(t) ]);

	const paneAbout = E('div', { 'class': 'bd' }, [
		E('div', { 'class': 'hero' }, [
			monoMarkSvg(),
			E('div', {}, [
				E('b', { 'style': 'font-size:calc(var(--fs) + 2px)' }, [ 'OpenWrt WinBox' ]),
				E('div', {}, [ rel ]),
				model ? E('div', { 'style': 'color:var(--fade)' }, [ model ]) : ''
			])
		]),
		E('div', {}, [ tr('A WinBox 4 style desktop for OpenWrt.') ]),
		E('div', { 'class': 'links' }, [
			link('Documentation', 'https://openwrt.org/docs/start'),
			link('Forum', 'https://forum.openwrt.org/'),
			link('LuCI', 'https://github.com/openwrt/luci')
		]),
		E('hr', { 'style': 'margin:2px 0' }),
		E('div', { 'style': 'color:var(--fade);font-size:calc(var(--fs) - 1px)' }, [ 'Licensed under Apache License 2.0.' ])
	]);

	const mkLicPane = (txt) => {
		const ta = E('textarea', { 'class': 'wbf', 'readonly': true, 'spellcheck': 'false' });

		ta.value = txt;

		return E('div', { 'class': 'bd', 'hidden': true }, [ ta ]);
	};

	const paneLic = mkLicPane(APACHE_LICENSE_TEXT);
	const pane3rd = mkLicPane(CREDITS_TEXT);
	const panes = [ paneAbout, paneLic, pane3rd ];
	const tabBtns = [ tr('About'), tr('License'), tr('Third-Party Licenses') ].map((lbl, idx) => E('button', {
		'type': 'button',
		'class': idx === 0 ? 'on' : '',
		'click': () => {
			tabBtns.forEach((bt, j) => bt.classList.toggle('on', j === idx));
			panes.forEach((pn, j) => { pn.hidden = j !== idx; });
		}
	}, [ lbl ]));

	const close = () => {
		ov.remove();
		document.removeEventListener('keydown', onKey, true);
	};
	const onKey = (ev) => {
		if (ev.key == 'Escape') {
			ev.preventDefault();
			ev.stopPropagation();
			close();
		}
	};

	const box = E('div', { 'class': 'wbabout', 'role': 'dialog', 'aria-modal': 'true' }, [
		E('div', { 'class': 'hd' }, [
			wb.icon('about'),
			E('span', {}, [ tr('About WinBox') ]),
			E('span', { 'class': 'sp' }),
			wb.btn({ icon: 'close', cls: 'flat', title: tr('Close'), click: close })
		]),
		E('div', { 'class': 'wbtabs' }, tabBtns),
		...panes
	]);
	const ov = E('div', { 'class': 'wbov', 'click': (ev) => { if (ev.target === ov) close(); } }, [ box ]);

	wb.closePopups();
	document.body.appendChild(ov);
	document.addEventListener('keydown', onKey, true);
}

/* ---------------------------------------------------- Neighbor Discovery */

function parseProbeHtml(html, fallbackIp) {
	const getAttr = (name) => {
		const m = new RegExp('data-' + name + '="([^"]*)"', 'i').exec(html);

		return m ? m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim() : '';
	};

	let ident = getAttr('hostname');

	if (!ident) {
		const tm = /<title>([^<]*)<\/title>/i.exec(html);

		if (tm)
			ident = tm[1].split(/\s*[|\-—]\s*/)[0].trim();
	}

	return {
		ip: fallbackIp,
		mac: getAttr('mac').toUpperCase(),
		ident: ident && ident != '?' ? ident : fallbackIp,
		ver: getAttr('release') || 'OpenWrt',
		board: getAttr('board') || '',
		uptime: getAttr('uptime')
	};
}

function localRouterNeighbor(root) {
	const b = window.WB?.board || {};
	const titleHost = (document.title || '').split(/\s*[|\-—]\s*/)[0].trim();
	const ident = root?.dataset?.hostname || b.hostname || (titleHost && titleHost != '?' && !/^WinBox/i.test(titleHost) ? titleHost : location.hostname);
	const board = root?.dataset?.board || b.model || location.protocol.replace(':', '').toUpperCase();
	const ver = root?.dataset?.release || b.release?.version || b.release?.description || 'OpenWrt';
	const mac = (root?.dataset?.mac || '').toUpperCase();
	const upRaw = root?.dataset?.uptime || '';

	return {
		ip: location.host,
		mac: mac || '',
		ident,
		ver,
		board,
		uptime: fmtUptime(upRaw)
	};
}

async function probeNeighbors(root, savedList, forceLocal) {
	const map = new Map();
	const base = localRouterNeighbor(root);

	map.set(base.ip, base);

	const tasks = [];

	/* Live refresh of current router HTML metadata when explicitly requested */
	if (forceLocal) {
		tasks.push((async () => {
			const ctl = new AbortController();
			const t = setTimeout(() => ctl.abort(), 2500);

			try {
				const res = await fetch(location.pathname + location.search, {
					method: 'GET',
					cache: 'no-store',
					credentials: 'omit',
					signal: ctl.signal
				});
				const txt = await res.text();

				if (txt) {
					const info = parseProbeHtml(txt, location.host);

					if (root) {
						if (info.ident) root.dataset.hostname = info.ident;
						if (info.board) root.dataset.board = info.board;
						if (info.ver) root.dataset.release = info.ver;
						if (info.mac) root.dataset.mac = info.mac;
						if (info.uptime) root.dataset.uptime = info.uptime;
					}

					map.set(location.host, {
						ip: location.host,
						mac: info.mac || base.mac,
						ident: info.ident || base.ident,
						ver: info.ver || base.ver,
						board: info.board || base.board,
						uptime: fmtUptime(info.uptime) || base.uptime
					});
				}
			}
			catch (e) {}
			finally {
				clearTimeout(t);
			}
		})());
	}

	/* Also probe any saved LAN hosts if reachable over CORS/same-network */
	const peers = [ ...new Set((savedList || []).map((x) => cleanHost(x.h)).filter((h) => h && h != location.host && !isMacAddr(h))) ].slice(0, 6);

	peers.forEach((peer) => {
		tasks.push((async () => {
			const url = hostUrl(peer);

			if (!url)
				return;

			const ctl = new AbortController();
			const t = setTimeout(() => ctl.abort(), 2000);

			try {
				const res = await fetch(url, { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store', signal: ctl.signal });
				const txt = await res.text();

				if (txt) {
					const info = parseProbeHtml(txt, peer);

					map.set(peer, {
						ip: peer,
						mac: info.mac || '',
						ident: info.ident || peer,
						ver: info.ver || 'OpenWrt',
						board: info.board || '',
						uptime: fmtUptime(info.uptime)
					});
				}
			}
			catch (e) {}
			finally {
				clearTimeout(t);
			}
		})());
	});

	await Promise.allSettled(tasks);

	return Array.from(map.values());
}

/* ----------------------------------------------- Shared Form Submit / Auth */

function attachSubmit(opts) {
	const {
		form, host, user, pwd, go, statusEl, getWsValue, loadHosts,
		openNewEl, getSelectedDevices, getDefaultGoText, onBeforeConnect, onStateChange
	} = opts;
	let busy = false, aborter = null;

	const setGoLabel = (txt) => {
		const tx = go.querySelector('.tx');

		if (tx)
			tx.textContent = txt;
		else
			go.textContent = txt;
	};

	const syncIdleGo = () => {
		setGoLabel(getDefaultGoText ? getDefaultGoText() : tr('Connect'));
	};

	const setInputsDisabled = (dis) => {
		[ user, pwd ].forEach((el) => { if (el) el.disabled = dis; });
		if (host && !(getSelectedDevices && getSelectedDevices().length >= 2))
			host.disabled = dis;
		onStateChange?.(dis);
	};

	const cancelConnect = () => {
		if (!busy)
			return false;

		try { aborter?.abort(); } catch (e) {}
		aborter = null;
		busy = false;
		go.disabled = false;
		setInputsDisabled(false);
		syncIdleGo();
		if (statusEl) {
			statusEl.className = 'st';
			statusEl.textContent = '';
		}

		return true;
	};

	/* Clicking #wbl-go while busy cancels immediately instead of re-submitting */
	go.addEventListener('click', (ev) => {
		if (busy) {
			ev.preventDefault();
			ev.stopPropagation();
			cancelConnect();
		}
	});

	/* Escape key aborts in-flight XHR/fetch */
	document.addEventListener('keydown', (ev) => {
		if (ev.key == 'Escape' && busy) {
			ev.preventDefault();
			ev.stopPropagation();
			cancelConnect();
		}
	});

	form.addEventListener('submit', async (ev) => {
		if (busy) {
			ev.preventDefault();
			cancelConnect();

			return;
		}

		/* Multi-device batch open when >= 2 rows are selected */
		const selDevs = getSelectedDevices ? getSelectedDevices() : [];

		if (selDevs.length >= 2) {
			ev.preventDefault();
			selDevs.forEach((dev) => {
				const targetHost = dev.h || dev.ip || '';
				const u = hostUrl(targetHost);

				if (u) {
					recordMru(targetHost);
					window.open(u, '_blank');
				}
			});

			return;
		}

		const rawHost = host.value.trim();
		const h = cleanHost(rawHost);

		if (isMacAddr(h)) {
			ev.preventDefault();
			if (statusEl) {
				statusEl.className = 'st err';
				statusEl.textContent = tr('Layer-2 MAC WinBox sessions require IP/HTTP in browser; select IP Address.');
			}

			return;
		}

		onBeforeConnect?.();
		if (h)
			recordMru(rawHost);

		/* Record last connected timestamp for saved hosts */
		const list = loadHosts(), hit = list.find((x) => x.h == rawHost && x.u == user.value.trim());
		const wsVal = getWsValue ? getWsValue() : '<own>';

		if (hit) {
			hit.t = Date.now();
			hit.w = wsVal;
			wb.store('hosts', list);
		}

		wb.store('wsname', wsVal);

		if (h && h != location.host) {
			ev.preventDefault();
			const url = hostUrl(rawHost);

			if (url) {
				if (openNewEl?.checked)
					window.open(url, '_blank') || (location.href = url);
				else
					location.href = url;
			}

			return;
		}

		ev.preventDefault();

		/* Ensure form submits to a valid LuCI auth endpoint (prefer /admin over root stub or /admin/logout) */
		let target = form.getAttribute('action') || (location.pathname + location.search);
		const adminUrl = (typeof(L) != 'undefined' && L.url) ? L.url('admin') : '/cgi-bin/luci/admin';

		if (!target || /\/logout(\/|\?|$)/.test(target) || /\/cgi-bin\/luci\/?(\?|$)/.test(target))
			target = adminUrl;

		const st = statusEl;
		const body = new URLSearchParams();

		for (const [ k, v ] of new FormData(form).entries())
			if (typeof(v) == 'string')
				body.append(k, v);

		if (!body.has('luci_username'))
			body.set('luci_username', user.value);
		if (!body.has('luci_password'))
			body.set('luci_password', pwd.value);

		busy = true;
		aborter = new AbortController();
		go.disabled = false;
		setGoLabel(tr('Cancel'));
		setInputsDisabled(true);

		if (st) {
			st.className = 'st';
			st.textContent = tr('Connecting...');
		}

		const finishNav = (dest, fallbackHtml) => {
			if (openNewEl?.checked) {
				busy = false;
				aborter = null;
				setInputsDisabled(false);
				syncIdleGo();
				if (st) {
					st.className = 'st';
					st.textContent = tr('Connected');
				}
				window.open(dest, '_blank') || location.replace(dest);

				return;
			}

			try {
				const a = E('a', { 'href': dest, 'style': 'display:none' });

				document.body.appendChild(a);
				a.click();
				a.remove();
			}
			catch (e) {}

			try { location.assign(dest); } catch (e) { location.href = dest; }

			if (fallbackHtml) {
				setTimeout(() => {
					if (document.getElementById('wbl-form')) {
						const safeHtml = typeof(window.cbi_init) == 'function'
							? fallbackHtml.replace(/<script\b[^>]*\/cbi\.js[^>]*><\/script>/gi, '')
							: fallbackHtml;

						try { history.replaceState(null, '', dest); } catch (e) {}
						document.open();
						document.write(safeHtml);
						document.close();
					}
				}, 350);
			}
		};

		try {
			const res = await fetch(target, {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: body.toString(),
				signal: aborter.signal
			});

			if (res.type == 'opaqueredirect' || (res.status >= 300 && res.status < 400))
				return finishNav(adminUrl);

			if (res.status == 403 || res.headers.get('X-LuCI-Login-Required') == 'yes') {
				const html = await res.text();

				/* Hand off to LuCI auth plugins (e.g. 2FA/TOTP challenge) when present */
				if (html.includes('data-auth-plugin="1"') || html.includes('data-auth-field="1"')) {
					document.open();
					document.write(html);
					document.close();

					return;
				}

				busy = false;
				aborter = null;
				setInputsDisabled(false);
				syncIdleGo();
				if (st) {
					st.className = 'st err';
					st.textContent = tr('wrong username or password');
				}
				pwd.focus();
				pwd.select();

				return;
			}

			if (res.ok) {
				const html = await res.text();

				if (html.includes('data-auth-plugin="1"') || html.includes('data-auth-field="1"')) {
					document.open();
					document.write(html);
					document.close();

					return;
				}

				if (html.includes('id="wbl-status"') && (html.includes('data-error="1"') || html.includes('id="wbl-form"'))) {
					busy = false;
					aborter = null;
					setInputsDisabled(false);
					syncIdleGo();
					if (st) {
						st.className = 'st err';
						st.textContent = tr('wrong username or password');
					}
					pwd.focus();
					pwd.select();

					return;
				}

				const dest = (res.url && !/\/cgi-bin\/luci\/?(\?|$)/.test(res.url)) ? res.url : adminUrl;

				return finishNav(dest, html);
			}

			busy = false;
			aborter = null;
			setInputsDisabled(false);
			syncIdleGo();
			if (st) {
				st.className = 'st err';
				st.textContent = tr('Connection failed') + ' (HTTP ' + res.status + ')';
			}
		}
		catch (e) {
			if (aborter?.signal?.aborted)
				return;

			busy = false;
			aborter = null;
			setInputsDisabled(false);
			syncIdleGo();
			if (st) {
				st.className = 'st err';
				st.textContent = tr('Connection failed');
			}
		}
	});

	return { cancelConnect, syncIdleGo, isBusy: () => busy };
}

/* ====================================================== WinBox 4 Modern */

function initModern() {
	const root = $('#wbl-modern') || $('.wbl') || document.body;
	const mediaBase = (root?.dataset?.media || window.WB?.media || '/luci-static/winbox').replace(/\/$/, '');

	document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = tr(n.dataset.t); });

	/* Top-left flat monochrome brand emblem + OpenWrt wordmark */
	const brand = $('#wbl-brand');

	if (brand && !brand.querySelector('svg'))
		brand.replaceChildren(monoMarkSvg(), E('b', {}, [ 'OpenWrt' ]));

	/* Hero illustration switching between login-dark.png and login-light.png */
	const logoWrap = $('#wbl-logo');
	let hero = $('#wbl-hero');

	if (logoWrap && !hero) {
		hero = E('img', { 'class': 'wbl-hero', 'id': 'wbl-hero', 'alt': '' });
		logoWrap.replaceChildren(hero);
	}

	const syncHero = () => {
		if (!hero)
			return;

		const dark = document.documentElement.getAttribute('data-darkmode') == 'true';
		const want = mediaBase + (dark ? '/login-dark.png' : '/login-light.png');

		if (hero.getAttribute('src') != want)
			hero.setAttribute('src', want);
	};

	syncHero();
	wb.watch(syncHero);
	new MutationObserver(syncHero).observe(document.documentElement, { attributes: true, attributeFilter: [ 'data-darkmode' ] });

	/* Top-right bar: New WinBox button + vertical divider + SettingsButton gear menu */
	const topRight = $('#wbl-set');
	const newWinBtn = wb.btn({
		icon: 'newapp', cls: 'flat p3',
		title: tr('Open new WinBox app window'),
		click: () => window.open(location.href, '_blank')
	});
	const setBtn = wb.btn({
		icon: 'system', cls: 'flat p3',
		title: tr('Settings'),
		click: () => {
			if (wb.closeAnchor(setBtn))
				return;

			const isDark = () => document.documentElement.getAttribute('data-darkmode') == 'true';
			const darkSw = wb.toggle(tr('Dark Mode'), isDark(), (on) => wb.set('themeMode', on ? 1 : 2));
			const darkRow = E('div', { 'style': 'padding:4px 8px;display:flex;align-items:center' }, [ darkSw ]);
			const langBtn = wb.btn({
				text: tr('Language'), ind: 'chevr', cls: 'flat left',
				click: () => {
					if (wb.closeAnchor(langBtn))
						return;

					const cur = wb.settings.lang || 'auto';
					const langs = [ { code: 'auto', label: tr('Auto') } ].concat(
						wb.i18n.locales().map((l) => ({ code: l.code, label: l.nativeName + ' (' + l.code + ')' }))
					);
					const r = langBtn.getBoundingClientRect();

					wb.menu(Math.max(4, r.left - 190), r.top, langs.map((l) => ({
						text: (cur == l.code ? '✓ ' : '   ') + l.label,
						click: () => { pop.close(); switchLoginLang(l.code); }
					})), null, langBtn);
				}
			});
			const it = (t, fn) => wb.btn({ text: tr(t), cls: 'flat left', click: () => { pop.close(); fn(); } });
			const pop = wb.popup({
				anchor: setBtn, align: 'right', minWidth: 165,
				content: E('div', { 'style': 'display:flex;flex-direction:column;gap:4px;padding:4px' }, [
					darkRow,
					langBtn,
					E('div', { 'class': 'hl', 'style': 'margin:0 -4px' }),
					it('Settings', loginSettingsPopup),
					it('Shortcuts', loginShortcutsPopup),
					E('div', { 'class': 'hl', 'style': 'margin:0 -4px' }),
					it('About', () => loginAboutPopup(root))
				])
			});
		}
	});

	if (topRight)
		topRight.replaceChildren(newWinBtn, E('span', { 'class': 'vl', 'aria-hidden': 'true' }), setBtn);

	const host = $('#wbl-host'), user = $('#luci_username'), pwd = $('#luci_password');
	const grpInput = $('#wbl-group'), note = $('#wbl-note'), openNewEl = $('#wbl-opennew');
	const form = $('#wbl-form'), go = $('#wbl-go'), saveBtn = $('#wbl-save'), statusEl = $('#wbl-status');

	/* WinBox 4 LoginView.qml: Password field is always masked, NO inline eye toggle button */
	pwd.type = 'password';

	if (openNewEl) {
		openNewEl.checked = !!wb.store('login.opennew');
		openNewEl.addEventListener('change', () => {
			if (!openNewEl.disabled)
				wb.store('login.opennew', openNewEl.checked);
		});
	}

	/* Workspace selector (100% width) populated from localStorage + "New Workspace" */
	const getWsItems = () => {
		const names = [ '<own>', '<none>' ].concat(Object.keys(wb.store('wslist') || {}).sort());

		return names.map((n) => ({ value: n, text: n }));
	};

	const promptNewWorkspace = async () => {
		const inp = E('input', { 'type': 'text', 'class': 'wbf', 'style': 'width:100%', 'autofocus': true, 'placeholder': tr('Workspace name') });

		if (await wb.dialog({ title: tr('New Workspace'), ok: tr('Create'), enter: true, body: inp })) {
			const name = inp.value.trim();

			if (name && name[0] != '<') {
				const l = wb.store('wslist') || {};

				if (!l[name])
					l[name] = [];
				wb.store('wslist', l);
				wb.store('wsname', name);
				wsCombo.setItems(getWsItems(), name);
			}
		}
	};

	const wsCombo = wb.combo({
		items: getWsItems(),
		reload: getWsItems,
		value: wb.store('wsname') || '<own>',
		onchange: (v) => {
			if (v == '__new__') {
				wsCombo.set(wb.store('wsname') || '<own>');
				promptNewWorkspace();

				return;
			}

			wb.store('wsname', v);
		},
		footer: (close) => E('div', { 'style': 'border-top:1px solid var(--border);margin-top:4px;padding:8px 10px 4px;display:flex;gap:4px' }, [
			wb.btn({ text: tr('New Workspace'), click: () => { close(); promptNewWorkspace(); } })
		])
	});

	$('#wbl-ws')?.replaceWith(wsCombo);

	const load = () => wb.store('hosts') || [];

	/* Editable Group combo (#wbl-group-combo) backed by synced hidden #wbl-group */
	const uniqueGroupItems = () => [ ...new Set(load().map((x) => x.g).filter(Boolean)) ].sort().map((g) => ({ value: g, text: g }));
	const grpCombo = wb.combo({
		editable: true,
		items: uniqueGroupItems(),
		reload: uniqueGroupItems,
		value: grpInput?.value || '',
		onchange: (v) => { if (grpInput) grpInput.value = v; }
	});

	grpCombo.id = 'wbl-group-combo';
	if (grpInput) {
		grpInput.type = 'hidden';
		grpInput.after(grpCombo);
	}

	const setGroupVal = (v) => {
		const s = String(v || '');

		if (grpInput)
			grpInput.value = s;
		grpCombo.set(s);
	};
	const getGroupVal = () => String(grpCombo.input ? grpCombo.input.value : (grpCombo.value || grpInput?.value || '')).trim();

	if (statusEl?.dataset.error == 1 && !statusEl.dataset.authMsg)
		statusEl.textContent = tr('wrong username or password');

	host.value = location.host;

	/* Multi-device selection state */
	let selectedDevices = [], savedSingleHost = location.host;

	const updateSelectionState = (devs) => {
		const wasMulti = selectedDevices.length >= 2;

		selectedDevices = devs || [];

		if (selectedDevices.length >= 2) {
			if (!wasMulti)
				savedSingleHost = host.value;

			host.value = tr('%d devices selected').replace('%d', selectedDevices.length);
			host.readOnly = true;
			if (openNewEl) {
				openNewEl.checked = true;
				openNewEl.disabled = true;
			}
		}
		else {
			if (wasMulti)
				host.value = savedSingleHost || location.host;

			host.readOnly = false;
			if (openNewEl) {
				openNewEl.disabled = false;
				openNewEl.checked = !!wb.store('login.opennew');
			}
		}
	};

	const saveEntry = () => {
		if (selectedDevices.length >= 2)
			return;

		const h = host.value.trim(), u = user.value.trim(), g = getGroupVal(), c = note ? note.value.trim() : '';

		if (!h)
			return;

		const prev = load().find((x) => x.h == h && x.u == u);
		const list = load().filter((x) => !(x.h == h && x.u == u));

		list.push(Object.assign({}, prev || {}, { h, u, g, c, w: wsCombo.value, t: prev?.t || 0 }));
		wb.store('hosts', list);
		grpCombo.setItems(uniqueGroupItems(), g);
		drawSaved();
	};

	saveBtn?.addEventListener('click', saveEntry);

	const submitCtl = attachSubmit({
		form, host, user, pwd, go, statusEl,
		getWsValue: () => wsCombo.value || '<own>',
		loadHosts: load,
		openNewEl,
		getSelectedDevices: () => selectedDevices,
		onStateChange: (dis) => {
			[ grpCombo.input, note, saveBtn ].forEach((el) => { if (el) el.disabled = dis; });
		}
	});

	/* Saved Routers Table */
	const savedTable = new tbl.Table({
		key: 'login', alwaysConfirm: true,
		add: { text: tr('Save to list'), click: saveEntry },
		quickFilter: {
			id: 'g', width: 100, title: 'Group',
			items: (rows) => [ { value: '', text: tr('All groups') } ].concat([ ...new Set(rows.map((r) => r.x.g).filter(Boolean)) ].sort().map((g) => ({ value: g, text: g }))),
			match: (r, v) => r.x.g == v
		},
		onRemove: (rows) => {
			const ids = rows.map((r) => r.id);

			wb.store('hosts', load().filter((x) => !ids.includes(x.h + '|' + x.u)));
			updateSelectionState([]);
			drawSaved();
		},
		onSelect: (rows) => {
			updateSelectionState(rows.map((r) => r.x));

			if (rows.length == 1) {
				const x = rows[0].x;

				host.value = x.h;
				savedSingleHost = x.h;
				user.value = x.u;
				setGroupVal(x.g || '');
				if (note)
					note.value = x.c || '';
				if (x.w && getWsItems().some((i) => i.value == x.w))
					wsCombo.set(x.w);
				pwd.focus();
			}
		},
		onOpen: (r) => {
			updateSelectionState([ r.x ]);
			host.value = r.x.h;
			user.value = r.x.u;
			form.requestSubmit ? form.requestSubmit() : go.click();
		},
		onComment: (rows, text) => {
			const ids = rows.map((r) => r.id);

			wb.store('hosts', load().map((x) => ids.includes(x.h + '|' + x.u) ? Object.assign(x, { c: text }) : x));
			if (rows.length == 1 && note)
				note.value = text;
			drawSaved();
		},
		comment: (r) => r.x.c || '',
		commentCol: 'c',
		actions: (rows) => [
			{ text: tr('Group'), enabled: rows.length >= 1, config: true, click: async () => {
				const i = E('input', { 'type': 'text', 'class': 'wbf', 'style': 'width:100%', 'autofocus': true });

				i.value = rows[0].x.g || '';

				if (await wb.dialog({ title: tr('Group'), body: i, enter: true })) {
					const ids = rows.map((r) => r.id), gval = i.value.trim();

					wb.store('hosts', load().map((x) => ids.includes(x.h + '|' + x.u) ? Object.assign(x, { g: gval }) : x));
					grpCombo.setItems(uniqueGroupItems(), getGroupVal());
					drawSaved();
				}
			} },
			{ text: tr('Export'), config: true, click: () => wb.downloadText('winbox-hosts.json', JSON.stringify(load(), null, 2), 'application/json') },
			{ text: tr('Import'), config: true, click: async () => {
				const f = await wb.pickFile('.json');

				if (!f)
					return;

				try {
					const arr = JSON.parse(await f.text());

					if (Array.isArray(arr)) {
						const cur = load();

						arr.filter((x) => x && x.h).forEach((x) => {
							if (!cur.some((y) => y.h == x.h && y.u == (x.u || 'root')))
								cur.push({ h: String(x.h), u: String(x.u || 'root'), g: String(x.g || ''), c: String(x.c || ''), w: x.w || '<own>', r: String(x.r || ''), t: +x.t || 0 });
						});
						wb.store('hosts', cur);
						grpCombo.setItems(uniqueGroupItems(), getGroupVal());
						drawSaved();
					}
				}
				catch (e) {}
			} }
		]
	});

	const drawSaved = () => savedTable.setModel(
		[ { id: 'h', text: tr('Address') }, { id: 'u', text: tr('User') }, { id: 'g', text: tr('Group') }, { id: 'c', text: tr('Comment') }, { id: 't', text: tr('Last Connected'), autohide: true } ],
		load().map((x) => ({
			id: x.h + '|' + x.u, name: x.h, comment: x.c || '', x,
			cells: { h: { t: x.h, icon: 'eth', icls: 'cyan' }, u: { t: x.u }, g: { t: x.g || '' }, c: { t: x.c || '' }, t: { t: fmtDate(x.t) } }
		}))
	);

	savedTable.st.widths = Object.assign({ h: 170, u: 80, g: 90, c: 160, t: 130 }, savedTable.st.widths);

	/* Neighbors Discovery Table (Identity, IP Address, MAC Address, Version, Board) */
	let neighRows = [ localRouterNeighbor(root) ];

	const renderNeighbors = (list) => {
		neighRows = list;
		neighborsTable.setModel(
			[
				{ id: 'id', text: tr('Identity') },
				{ id: 'ip', text: tr('IP Address') },
				{ id: 'mac', text: tr('MAC Address') },
				{ id: 'ver', text: tr('Version') },
				{ id: 'board', text: tr('Board') }
			],
			neighRows.map((n) => ({
				id: n.ip + '|' + (n.mac || ''),
				name: n.ident || n.ip,
				x: n,
				cells: {
					id: { t: n.ident || '' },
					ip: { t: n.ip || '', icon: 'eth', icls: 'cyan' },
					mac: { t: n.mac || '—' },
					ver: { t: n.ver || '' },
					board: { t: n.board || '' }
				}
			}))
		);
	};

	const refreshNeighbors = async (forceLocal) => {
		renderNeighbors(neighRows);
		const list = await probeNeighbors(root, load(), forceLocal);

		renderNeighbors(list);
	};

	const neighborsTable = new tbl.Table({
		key: 'login.neighbors.v4',
		onSelect: (rows) => {
			updateSelectionState(rows.map((r) => ({ h: r.x.ip })));
			if (rows.length == 1) {
				host.value = rows[0].x.ip;
				savedSingleHost = rows[0].x.ip;
			}
		},
		onOpen: (r) => {
			updateSelectionState([ { h: r.x.ip } ]);
			host.value = r.x.ip;
			if (!submitCtl.isBusy())
				form.requestSubmit ? form.requestSubmit() : go.click();
		},
		actions: () => [
			{ text: tr('Refresh'), click: () => refreshNeighbors(true) }
		]
	});

	neighborsTable.st.widths = Object.assign({ id: 130, ip: 145, mac: 135, ver: 120, board: 160 }, neighborsTable.st.widths);
	neighborsTable.el.hidden = true;

	/* Mount Right-Side Tabs (Saved | Neighbors) */
	const side = $('.wbl-side');

	if (side) {
		side.append(savedTable.el, neighborsTable.el);

		const savedTab = side.querySelector('[data-wbtab="saved"]') || side.querySelector('.wbtabs button:first-child');
		const neighTab = side.querySelector('[data-wbtab="neighbors"]') || side.querySelector('.wbtabs button:nth-child(2)');
		const showTab = (which) => {
			const isN = which == 'neighbors';

			savedTab?.classList.toggle('on', !isN);
			neighTab?.classList.toggle('on', isN);
			savedTable.el.hidden = isN;
			neighborsTable.el.hidden = !isN;
			updateSelectionState([]);
			if (isN) {
				refreshNeighbors();
				neighborsTable.refresh();
			}
			else {
				savedTable.refresh();
			}
		};

		savedTab?.addEventListener('click', () => showTab('saved'));
		neighTab?.addEventListener('click', () => showTab('neighbors'));
	}

	/* Keyboard zoom shortcuts on Login */
	document.addEventListener('keydown', (ev) => {
		if ((ev.ctrlKey || ev.metaKey) && !ev.altKey) {
			if (ev.key == '=' || ev.key == '+') { ev.preventDefault(); zoomLogin(1); }
			else if (ev.key == '-') { ev.preventDefault(); zoomLogin(-1); }
			else if (ev.key == '0') { ev.preventDefault(); zoomLogin(0); }
		}
	});

	drawSaved();
	renderNeighbors(neighRows);
	pwd.focus();
}

/* ================================================= WinBox 3.43 Legacy */

function initLegacy() {
	const root = $('#wbl-legacy') || $('.wbl-win') || $('.wbl-shell') || document.body;

	document.title = 'WinBox (64bit) v3.43';
	document.querySelectorAll('[data-t]').forEach((n) => {
		const colon = n.localName == 'label' && /:\s*$/.test(n.textContent);

		n.textContent = tr(n.dataset.t) + (colon ? ':' : '');
	});

	const host = $('#wbl-host'), hostCombo = $('#wbl-host-combo'), hostDrop = $('#wbl-host-drop');
	const user = $('#luci_username'), pwd = $('#luci_password');
	const grpInput = $('#wbl-group'), note = $('#wbl-note'), romonInput = $('#wbl-romon');
	const sessBrowseBtn = $('#wbl-sess-browse'), romonBtn = $('#wbl-romon-btn');
	const form = $('#wbl-form'), go = $('#wbl-go'), saveBtn = $('#wbl-save');
	const keepEl = $('#wbl-keep');
	const autosaveEl = $('#wbl-autosave') || $('#wbl-loadprev');
	const openNewEl = $('#wbl-opennew') || $('#wbl-newwin');
	const autoRecEl = $('#wbl-autorec') || $('#wbl-reconnect');
	const statusEl = $('#wbl-status');
	const deckTabs = $('#wbl-deck-tabs') || root.querySelector('.wbl-side');
	const deckCredits = $('#wbl-deck-credits');
	const creditsTa = $('#wbl-credits');

	if (!form || !host || !user || !pwd)
		return initModern();

	if (creditsTa)
		creditsTa.value = CREDITS_TEXT;

	/* WinBox 3.43: Password field is masked, NO eye button */
	pwd.type = 'password';

	const load = () => wb.store('hosts') || [];
	let masterKeySession = '';

	const hasMasterPwd = () => !!wb.store('login.mpw');

	/* Checkboxes persistence */
	if (keepEl) {
		keepEl.disabled = false;
		const savedKeep = wb.store('login.keep');

		keepEl.checked = savedKeep == null ? true : !!savedKeep;
		keepEl.addEventListener('change', () => wb.store('login.keep', keepEl.checked));
	}

	if (openNewEl) {
		openNewEl.checked = !!wb.store('login.opennew');
		openNewEl.addEventListener('change', () => wb.store('login.opennew', openNewEl.checked));
	}

	if (autosaveEl) {
		const savedAutosave = wb.store('login.autosave') ?? wb.store('login.loadprev');

		autosaveEl.checked = savedAutosave == null ? false : !!savedAutosave;
		autosaveEl.addEventListener('change', () => wb.store('login.autosave', autosaveEl.checked));
	}

	if (autoRecEl) {
		const savedAutoRec = wb.store('login.autorec');

		autoRecEl.checked = savedAutoRec == null ? true : !!savedAutoRec;
		autoRecEl.addEventListener('change', () => wb.store('login.autorec', autoRecEl.checked));
	}

	/* Editable Session ComboBox (<own> default) + Browse... */
	const getWsItems = () => [ '<own>', '<none>' ].concat(Object.keys(wb.store('wslist') || {}).sort()).map((n) => ({ value: n, text: n }));
	const wsCombo = wb.combo({
		editable: true,
		items: getWsItems(),
		reload: getWsItems,
		value: wb.store('wsname') || '<own>',
		onchange: (v) => wb.store('wsname', v || '<own>')
	});

	$('#wbl-ws')?.replaceWith(wsCombo);

	sessBrowseBtn?.addEventListener('click', async () => {
		const f = await wb.pickFile('.json,.viw');

		if (!f)
			return;

		try {
			const name = f.name.replace(/\.(json|viw)$/i, '').trim() || 'imported';
			const parsed = JSON.parse(await f.text());
			const l = wb.store('wslist') || {};

			l[name] = Array.isArray(parsed) ? parsed : (parsed?.windows || []);
			wb.store('wslist', l);
			wb.store('wsname', name);
			wsCombo.setItems(getWsItems(), name);
			if (statusEl) {
				statusEl.className = 'st';
				statusEl.textContent = tr('Session') + ': ' + name;
			}
		}
		catch (e) {
			const name = f.name.replace(/\.(json|viw)$/i, '').trim();

			if (name) {
				wsCombo.set(name);
				wb.store('wsname', name);
			}
		}
	});

	/* Editable Group ComboBox */
	const uniqueGroups = () => [ ...new Set(load().map((x) => x.g).filter(Boolean)) ].sort().map((g) => ({ value: g, text: g }));
	const grpCombo = wb.combo({
		editable: true,
		cls: 'wbl-adv',
		items: uniqueGroups(),
		reload: uniqueGroups,
		value: grpInput?.value || '',
		onchange: (v) => { if (grpInput) grpInput.value = v; }
	});

	grpCombo.id = 'wbl-group-combo';
	if (grpInput) {
		grpInput.type = 'hidden';
		grpInput.classList.remove('wbl-adv');
		grpInput.after(grpCombo);
	}

	const setGroupVal = (v) => {
		const s = String(v || '');

		if (grpInput) grpInput.value = s;
		grpCombo.set(s);
	};
	const getGroupVal = () => String(grpCombo.input ? grpCombo.input.value : (grpCombo.value || grpInput?.value || '')).trim();

	/* Editable RoMON Agent ComboBox */
	const uniqueRomonItems = () => {
		const agents = new Set();

		load().forEach((x) => {
			if (x.r) agents.add(x.r);
			if (x.h) agents.add(x.h);
		});

		return [ ...agents ].sort().map((a) => ({ value: a, text: a }));
	};

	const romonCombo = wb.combo({
		editable: true,
		cls: 'wbl-adv',
		items: uniqueRomonItems(),
		reload: uniqueRomonItems,
		value: romonInput?.value || '',
		onchange: (v) => { if (romonInput) romonInput.value = v; }
	});

	romonCombo.id = 'wbl-romon-combo';
	if (romonInput) {
		romonInput.type = 'hidden';
		romonInput.classList.remove('wbl-adv');
		romonInput.after(romonCombo);
	}

	const setRomonVal = (v) => {
		const s = String(v || '');

		if (romonInput) romonInput.value = s;
		romonCombo.set(s);
	};
	const getRomonVal = () => String(romonCombo.input ? romonCombo.input.value : (romonCombo.value || romonInput?.value || '')).trim();

	/* MRU Connect To: ComboBox dropdown */
	if (hostCombo && hostDrop) {
		let mruPop = null;
		const getMruList = () => {
			const seen = new Set();
			const out = [];
			const push = (h, desc) => {
				const k = String(h || '').trim();

				if (k && !seen.has(k)) {
					seen.add(k);
					out.push({ h: k, desc: desc || '' });
				}
			};

			(wb.store('login.mru') || []).forEach((h) => push(h));
			load().slice().sort((a, b) => (b.t || 0) - (a.t || 0)).forEach((x) => push(x.h, x.c || x.u || ''));
			push(location.host);

			return out;
		};

		const openMru = () => {
			if (mruPop) {
				mruPop.close();

				return;
			}

			const items = getMruList();
			const box = E('div');

			items.forEach((it) => {
				box.appendChild(E('div', {
					'class': 'itm' + (it.h == host.value.trim() ? ' sel' : ''),
					'click': () => {
						mruPop?.close();
						host.value = it.h;
						const hit = load().find((x) => x.h == it.h);

						if (hit) {
							user.value = hit.u || user.value;
							if (note) note.value = hit.c || '';
							setGroupVal(hit.g || '');
							setRomonVal(hit.r || '');
							if (hit.w) wsCombo.set(hit.w);
						}
						host.focus();
					}
				}, [
					E('span', {}, [ it.h ]),
					it.desc ? E('span', { 'class': 'ds' }, [ it.desc ]) : ''
				]));
			});

			hostCombo.classList.add('open');
			mruPop = wb.popup({
				anchor: hostCombo, cls: 'list', focus: false, content: box,
				onclose: () => { mruPop = null; hostCombo.classList.remove('open'); }
			});
			mruPop.el.style.minWidth = hostCombo.offsetWidth + 'px';
			mruPop.place();
		};

		hostDrop.addEventListener('click', (ev) => {
			ev.stopPropagation();
			host.focus();
			openMru();
		});
		host.addEventListener('keydown', (ev) => {
			if (ev.altKey && ev.key == 'ArrowDown') {
				ev.preventDefault();
				openMru();
			}
		});
	}

	if (statusEl?.dataset.error == 1 && !statusEl.dataset.authMsg)
		statusEl.textContent = tr('wrong username or password');

	if (!host.value)
		host.value = location.host;

	/* Advanced Mode state */
	let advMode = wb.store('login.adv');

	if (advMode == null)
		advMode = false;

	const collectAdvNodes = () => Array.from(root.querySelectorAll('.wbl-adv, [data-adv]'));

	/* Show Credits DeckPane state (Card 0: TabbedPane, Card 1: Sunken Credits TextArea) */
	let showCredits = false;
	const applyCredits = (on) => {
		showCredits = !!on;
		if (deckTabs) deckTabs.hidden = showCredits;
		if (deckCredits) deckCredits.hidden = !showCredits;
		if (!showCredits) {
			if (!neighborsTable.el.hidden)
				neighborsTable.refresh();
			else
				managedTable.refresh();
		}
	};

	/* RoMON mode toggle on Connect To RoMON button */
	let romonConnected = false;
	romonBtn?.addEventListener('click', () => {
		if (romonConnected) {
			romonConnected = false;
			const tx = romonBtn.querySelector('.tx') || romonBtn;

			tx.textContent = tr('Connect To RoMON');
			setRomonVal('');
			if (statusEl) {
				statusEl.className = 'st';
				statusEl.textContent = tr('Disconnected from RoMON');
			}

			return;
		}

		const agent = getRomonVal() || host.value.trim() || location.host;

		romonConnected = true;
		if (!advMode)
			applyAdv(true);
		setRomonVal(agent);
		const tx = romonBtn.querySelector('.tx') || romonBtn;

		tx.textContent = tr('Disconnect From RoMON');
		if (statusEl) {
			statusEl.className = 'st';
			statusEl.textContent = tr('RoMON Agent') + ': ' + agent;
		}
	});

	/* Master Password dialog */
	const setMasterPassword = async () => {
		const p1 = E('input', { 'type': 'password', 'class': 'wbf', 'style': 'width:100%', 'autofocus': true, 'autocomplete': 'new-password' });
		const p2 = E('input', { 'type': 'password', 'class': 'wbf', 'style': 'width:100%', 'autocomplete': 'new-password' });
		const err = E('div', { 'style': 'grid-column:1/-1;color:#CC0000;font-weight:700;min-height:14px' });
		const body = E('div', { 'class': 'wbl-grid', 'style': 'min-width:260px' }, [
			E('label', {}, [ tr('Password') + ':' ]), p1,
			E('label', {}, [ tr('Confirm') + ':' ]), p2,
			err
		]);

		await wb.dialog({
			title: tr('Set Master Password'),
			buttons: [
				{ text: tr('OK'), cls: 'def accent', focus: true, click: (done) => {
					if (p1.value !== p2.value) {
						err.textContent = tr('Passwords do not match!');
						p2.focus();

						return;
					}

					if (!p1.value) {
						wb.store('login.mpw', null);
						masterKeySession = '';
					}
					else {
						masterKeySession = p1.value;
						wb.store('login.mpw', hashMaster(p1.value));
						const updated = load().map((x) => {
							if (x.p && !String(x.p).startsWith('enc:'))
								return Object.assign({}, x, { p: xorCodec(x.p, masterKeySession) });

							return x;
						});

						wb.store('hosts', updated);
					}

					managedTable.foot();
					done(true);
				} },
				{ text: tr('Cancel'), value: false }
			],
			body
		});
	};

	/* Export / Import / Save As helpers */
	const serializeHosts = (withPasswords) => {
		const items = load().map((x) => {
			const copy = Object.assign({}, x);

			if (!withPasswords) {
				delete copy.p;
				delete copy.k;
			}

			return copy;
		});

		return JSON.stringify(items, null, 2);
	};

	const exportHosts = () => wb.downloadText('winbox-addresses.wbx.json', serializeHosts(true), 'application/json');
	const exportWithoutPasswords = () => wb.downloadText('winbox-addresses-nopw.wbx.json', serializeHosts(false), 'application/json');

	const saveAsHosts = async () => {
		const inp = E('input', { 'type': 'text', 'class': 'wbf', 'autofocus': true, 'style': 'width:100%' });

		inp.value = 'addresses.wbx.json';
		if (await wb.dialog({ title: tr('Save As...'), ok: tr('Save'), enter: true, body: E('div', { 'class': 'wbl-grid' }, [ E('label', {}, [ tr('Name') + ':' ]), inp ]) })) {
			const fname = (inp.value.trim() || 'addresses.wbx.json').replace(/[<>:"/\\|?*]/g, '');

			wb.downloadText(/\.(json|wbx)$/i.test(fname) ? fname : fname + '.json', serializeHosts(true), 'application/json');
		}
	};

	const importHosts = async (replaceAll) => {
		const f = await wb.pickFile('.json,.wbx');

		if (!f)
			return;

		try {
			const arr = JSON.parse(await f.text());

			if (Array.isArray(arr)) {
				const cur = replaceAll ? [] : load();

				arr.filter((x) => x && x.h).forEach((x) => {
					const u = String(x.u || 'root');

					if (!cur.some((y) => y.h == x.h && y.u == u)) {
						cur.push({
							h: String(x.h), u,
							g: String(x.g || ''),
							c: String(x.c || ''),
							w: String(x.w || '<own>'),
							r: String(x.r || ''),
							k: !!x.k,
							p: x.p ? String(x.p) : '',
							t: +x.t || 0
						});
					}
				});
				wb.store('hosts', cur);
				grpCombo.setItems(uniqueGroups(), getGroupVal());
				romonCombo.setItems(uniqueRomonItems(), getRomonVal());
				drawManaged();
			}
		}
		catch (e) {}
	};

	const saveEntry = () => {
		const h = host.value.trim(), u = user.value.trim();

		if (!h)
			return;

		const g = getGroupVal();
		const c = note ? note.value.trim() : '';
		const w = String(wsCombo.input ? wsCombo.input.value : (wsCombo.value || '<own>')).trim() || '<own>';
		const r = getRomonVal();
		const keep = !!(keepEl && keepEl.checked);
		const prev = load().find((x) => x.h == h && x.u == u);
		const list = load().filter((x) => !(x.h == h && x.u == u));
		const storedPw = keep ? (pwd.value ? (masterKeySession ? xorCodec(pwd.value, masterKeySession) : pwd.value) : (prev?.p || '')) : '';

		list.push({ h, u, g, c, w, r, k: keep, p: storedPw, t: prev?.t || 0 });
		wb.store('hosts', list);
		recordMru(h);
		grpCombo.setItems(uniqueGroups(), g);
		romonCombo.setItems(uniqueRomonItems(), r);
		drawManaged();
	};

	saveBtn?.addEventListener('click', saveEntry);

	/* Multi-row selection in Managed switches Connect -> Connect To All */
	let managedSel = [];

	const submitCtl = attachSubmit({
		form, host, user, pwd, go, statusEl,
		getWsValue: () => {
			if (autosaveEl && !autosaveEl.checked && !advMode)
				return wb.store('wsname') || '<own>';

			return String(wsCombo.input ? wsCombo.input.value : (wsCombo.value || '<own>')).trim() || '<own>';
		},
		loadHosts: load,
		openNewEl,
		getSelectedDevices: () => managedSel,
		getDefaultGoText: () => managedSel.length >= 2 ? tr('Connect To All') : tr('Connect')
	});

	/* Suppress checkbox selection column and Copy button even if table.js has not yet handled noSelectCol */
	const configureLegacyTable = (t) => {
		const origCols = t.cols.bind(t);

		t.cols = () => origCols().filter((c) => c.id != '__select');
		if (t.copyBtn)
			t.copyBtn.hidden = true;

		return t;
	};

	/*
	 * Managed Table:
	 *  - Toolbar: [-] (Remove) | [Filter] | [Set Master Password] <spacer> [Find]
	 *  - Columns: Address (250), User (100), plus in Advanced Mode: Session (120), Group (80), RoMON Agent (100), Note (200)
	 *  - Bottom status pane: "Encrypted" when Master Password is set
	 */
	const managedTable = configureLegacyTable(new tbl.Table({
		key: 'login.managed.v3',
		noSelectCol: true,
		legacyStatus: true,
		alwaysConfirm: true,
		status: () => hasMasterPwd() ? tr('Encrypted') : '',
		onRemove: (rows) => {
			const ids = rows.map((r) => r.id);

			wb.store('hosts', load().filter((x) => !ids.includes(x.h + '|' + x.u)));
			managedSel = [];
			submitCtl.syncIdleGo();
			drawManaged();
		},
		onSelect: (rows) => {
			managedSel = rows.map((r) => r.x);
			submitCtl.syncIdleGo();

			if (rows.length == 1) {
				const x = rows[0].x;

				host.value = x.h;
				user.value = x.u;
				setGroupVal(x.g || '');
				if (note) note.value = x.c || '';
				setRomonVal(x.r || '');
				if (x.w) wsCombo.set(x.w);
				if (keepEl && x.k !== undefined) keepEl.checked = !!x.k;
				if (x.k && x.p) {
					const dec = String(x.p).startsWith('enc:') ? xorDecode(x.p, masterKeySession) : x.p;

					if (dec) pwd.value = dec;
				}
				pwd.focus();
			}
		},
		onOpen: (r) => {
			managedSel = [ r.x ];
			submitCtl.syncIdleGo();
			host.value = r.x.h;
			user.value = r.x.u;
			if (!submitCtl.isBusy())
				form.requestSubmit ? form.requestSubmit() : go.click();
		},
		actions: () => [
			{ text: tr('Set Master Password'), click: setMasterPassword }
		]
	}));

	managedTable.st.widths = { h: 250, u: 100, w: 120, g: 80, r: 100, c: 200 };

	const drawManaged = () => {
		const cols = advMode
			? [
				{ id: 'h', text: tr('Address') },
				{ id: 'u', text: tr('User') },
				{ id: 'w', text: tr('Session') },
				{ id: 'g', text: tr('Group') },
				{ id: 'r', text: tr('RoMON Agent') },
				{ id: 'c', text: tr('Note') }
			]
			: [
				{ id: 'h', text: tr('Address') },
				{ id: 'u', text: tr('User') }
			];

		managedTable.st.hidden = {};
		managedTable.headDirty = true;
		managedTable.setModel(
			cols,
			load().map((x) => ({
				id: x.h + '|' + x.u,
				name: x.h,
				x,
				cells: {
					h: { t: x.h },
					u: { t: x.u },
					w: { t: x.w || '<own>' },
					g: { t: x.g || '' },
					r: { t: x.r || '' },
					c: { t: x.c || '' }
				}
			}))
		);
	};

	const applyAdv = (on) => {
		advMode = !!on;
		wb.store('login.adv', advMode);
		root.classList.toggle('adv', advMode);
		collectAdvNodes().forEach((n) => { n.hidden = !advMode; });
		drawManaged();
	};

	/*
	 * Neighbors Table:
	 *  - Toolbar: [Filter] [Refresh] <spacer> [Find]
	 *  - Columns: MAC Address (120), IP Address (120), Identity (100), Version (60), Board (100), Uptime (80)
	 */
	let neighRows = [ localRouterNeighbor(root) ];
	let lastNeighCol = 'ip';

	const renderNeighbors = (list) => {
		neighRows = list;
		neighborsTable.setModel(
			[
				{ id: 'mac', text: tr('MAC Address') },
				{ id: 'ip', text: tr('IP Address') },
				{ id: 'id', text: tr('Identity') },
				{ id: 'ver', text: tr('Version') },
				{ id: 'board', text: tr('Board') },
				{ id: 'up', text: tr('Uptime') }
			],
			neighRows.map((n) => ({
				id: n.ip + '|' + (n.mac || ''),
				name: n.ident || n.ip,
				x: n,
				cells: {
					mac: { t: n.mac || '00:00:00:00:00:00' },
					ip: { t: n.ip || '' },
					id: { t: n.ident || '' },
					ver: { t: n.ver || '' },
					board: { t: n.board || '' },
					up: { t: n.uptime || '' }
				}
			}))
		);
	};

	const refreshNeighbors = async (forceLocal) => {
		renderNeighbors(neighRows);
		const list = await probeNeighbors(root, load(), forceLocal);

		renderNeighbors(list);
	};

	const neighborsTable = configureLegacyTable(new tbl.Table({
		key: 'login.neighbors.v3',
		noSelectCol: true,
		legacyStatus: true,
		onSelect: (rows) => {
			if (rows.length == 1) {
				const n = rows[0].x;
				const col = neighborsTable.lastCol || lastNeighCol;

				if (col == 'mac' && n.mac && n.mac != '00:00:00:00:00:00')
					host.value = n.mac;
				else
					host.value = n.ip;
			}
		},
		onOpen: (r) => {
			const col = neighborsTable.lastCol || lastNeighCol;

			host.value = (col == 'mac' && r.x.mac && r.x.mac != '00:00:00:00:00:00' && isMacAddr(host.value)) ? r.x.mac : r.x.ip;
			if (!submitCtl.isBusy())
				form.requestSubmit ? form.requestSubmit() : go.click();
		},
		actions: () => [
			{ text: tr('Refresh'), click: () => refreshNeighbors(true) }
		]
	}));

	neighborsTable.bd.addEventListener('pointerdown', (ev) => {
		const col = ev.target.closest('.ce')?.dataset.c;

		if (col)
			lastNeighCol = col;
	}, true);

	neighborsTable.st.widths = { mac: 120, ip: 120, id: 100, ver: 60, board: 100, up: 80 };
	neighborsTable.el.hidden = true;

	/* Mount bottom TabbedPane (Managed | Neighbors) */
	if (deckTabs) {
		deckTabs.append(managedTable.el, neighborsTable.el);

		const managedTab = deckTabs.querySelector('[data-wbtab="managed"]') || deckTabs.querySelector('.wbtabs button:first-child');
		const neighborsTab = deckTabs.querySelector('[data-wbtab="neighbors"]') || deckTabs.querySelector('.wbtabs button:nth-child(2)');
		const showTab = (which) => {
			const isN = which == 'neighbors';

			managedTab?.classList.toggle('on', !isN);
			neighborsTab?.classList.toggle('on', isN);
			managedTable.el.hidden = isN;
			neighborsTable.el.hidden = !isN;
			if (isN) {
				managedSel = [];
				submitCtl.syncIdleGo();
				refreshNeighbors();
				neighborsTable.refresh();
			}
			else {
				managedTable.refresh();
			}
		};

		managedTab?.addEventListener('click', () => showTab('managed'));
		neighborsTab?.addEventListener('click', () => showTab('neighbors'));
		showTab('managed');
	}

	/* Lazily probe whether WinBox 4 sibling theme is installed only when requested */
	let hasWinbox4 = null;
	const checkWinbox4 = async () => {
		if (hasWinbox4 !== null)
			return hasWinbox4;

		try {
			const r = await fetch('/luci-static/winbox/cascade.css', { method: 'HEAD', cache: 'no-store' });

			hasWinbox4 = !!r.ok;
		}
		catch (e) {
			hasWinbox4 = false;
		}

		return hasWinbox4;
	};

	/* Wire File & Tools menubar popups (ONLY File and Tools) */
	const fileBtn = $('#wbl-m-file') || root.querySelector('[data-menu="file"]');
	const toolsBtn = $('#wbl-m-tools') || root.querySelector('[data-menu="tools"]');
	let activeBar = null;

	const closeBar = () => {
		if (activeBar) {
			const prev = activeBar;

			activeBar = null;
			prev.btn.classList.remove('on');
			prev.pop.close();
		}
	};

	const openLangMenu = (anchor) => {
		const cur = wb.settings.lang || 'auto';
		const r = anchor.getBoundingClientRect();
		const langs = [ { code: 'auto', label: tr('Auto') } ].concat(
			wb.i18n.locales().map((l) => ({ code: l.code, label: l.nativeName + ' (' + l.code + ')' }))
		);

		wb.menu(r.left, r.bottom, langs.map((l) => ({
			text: (cur == l.code ? '✓ ' : '   ') + l.label,
			click: () => switchLoginLang(l.code)
		})));
	};

	const openBar = (kind, btn) => {
		if (activeBar?.kind == kind && activeBar.pop.opened)
			return closeBar();

		closeBar();
		btn.classList.add('on');

		const r = btn.getBoundingClientRect();
		const items = kind == 'file' ? [
			{ text: tr('New...'), click: () => {
				if (!window.open(location.href, '_blank')) {
					host.value = '';
					user.value = '';
					pwd.value = '';
					if (note) note.value = '';
					setGroupVal('');
					setRomonVal('');
					wsCombo.set('<own>');
					host.focus();
				}
			} },
			{ text: tr('Open...'), click: () => importHosts(true) },
			{ text: tr('Save As...'), click: saveAsHosts },
			'-',
			{ text: tr('Exit'), click: () => window.close() }
		] : [
			{ text: (advMode ? '✓ ' : '   ') + tr('Advanced Mode'), click: () => applyAdv(!advMode) },
			{ text: '✓ ' + tr('Legacy Mode'), click: async () => {
				const msg = (await checkWinbox4())
					? tr('WinBox 3.43 Legacy Mode is active. Log in and select Session → Switch to WinBox 4 (or System → Language & Style) to switch theme.')
					: tr('WinBox 3.43 Legacy Mode is active.');

				wb.dialog({ title: 'WinBox v3.43', buttons: [ { text: tr('OK'), cls: 'def accent', focus: true } ], body: E('span', {}, [ msg ]) });
			} },
			'-',
			{ text: tr('Zoom In'), shortcut: 'Ctrl+=', click: () => zoomLogin(1) },
			{ text: tr('Zoom Out'), shortcut: 'Ctrl+-', click: () => zoomLogin(-1) },
			'-',
			{ text: tr('Language') + ' ▸', click: () => openLangMenu(btn) },
			'-',
			{ text: tr('Import...'), click: () => importHosts(false) },
			{ text: tr('Export...'), click: exportHosts },
			{ text: tr('Export Without Passwords...'), click: exportWithoutPasswords },
			'-',
			{ text: tr('Clear Cache'), click: () => {
				[ 'login.mru', 'tbl.login.managed.v3', 'tbl.login.neighbors.v3' ].forEach((k) => wb.store(k, null));
				try { sessionStorage.clear(); } catch (e) {}
				managedTable.st.widths = { h: 250, u: 100, w: 120, g: 80, r: 100, c: 200 };
				neighborsTable.st.widths = { mac: 120, ip: 120, id: 100, ver: 60, board: 100, up: 80 };
				drawManaged();
				renderNeighbors(neighRows);
				if (statusEl) {
					statusEl.className = 'st';
					statusEl.textContent = tr('Cache cleared');
				}
			} },
			'-',
			{ text: tr('Check For Updates'), click: () => {
				const rel = root?.dataset?.release || 'OpenWrt';

				wb.dialog({
					title: tr('Check For Updates'),
					buttons: [ { text: tr('Close'), cls: 'def accent', focus: true } ],
					body: E('div', { 'style': 'display:flex;flex-direction:column;gap:4px' }, [
						E('b', {}, [ 'WinBox (64bit) v3.43' ]),
						E('span', {}, [ tr('Router firmware') + ': ' + rel ]),
						E('span', {}, [ tr('You are running the latest version.') ])
					])
				});
			} },
			'-',
			{ text: (showCredits ? '✓ ' : '   ') + tr('Show Credits'), click: () => applyCredits(!showCredits) }
		];

		const pop = wb.menu(r.left, r.bottom, items);
		const origClose = pop.close.bind(pop);

		pop.close = () => {
			origClose();
			btn.classList.remove('on');
			if (activeBar?.pop === pop)
				activeBar = null;
		};
		activeBar = { kind, btn, pop };
	};

	const wireMenu = (kind, btn) => {
		if (!btn)
			return;

		btn.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); openBar(kind, btn); });
		btn.addEventListener('pointerenter', () => {
			if (activeBar?.pop?.opened && activeBar.kind != kind)
				openBar(kind, btn);
		});
	};

	wireMenu('file', fileBtn);
	wireMenu('tools', toolsBtn);

	document.addEventListener('keydown', (ev) => {
		if ((ev.ctrlKey || ev.metaKey) && !ev.altKey) {
			if (ev.key == '=' || ev.key == '+') { ev.preventDefault(); zoomLogin(1); }
			else if (ev.key == '-') { ev.preventDefault(); zoomLogin(-1); }
			else if (ev.key == '0') { ev.preventDefault(); zoomLogin(0); }
		}
	});

	applyAdv(advMode);
	renderNeighbors(neighRows);
	pwd.focus();
}

return baseclass.extend({
	__init__() {
		const run = () => (wb.legacy ? initLegacy() : initModern());

		if (wb.legacy)
			L.require('winbox.icons_legacy').catch(() => {}).then(run);
		else
			run();
	}
});
