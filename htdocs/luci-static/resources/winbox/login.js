'use strict';
'require baseclass';
'require winbox.wb as wbm';
'require winbox.table as tbl';

/* LoginView: the form posts to LuCI, the list remembers routers in this browser (never passwords). */

const wb = wbm.api, tr = wb.tr;
const $ = (s) => document.querySelector(s);

const EMBLEM = '<svg viewBox="0 0 160 170" width="100%"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#58c6ea"/><stop offset=".5" stop-color="#1178c8"/><stop offset="1" stop-color="#152c5e"/></linearGradient><linearGradient id="b" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd0f0"/><stop offset="1" stop-color="#1b57b4"/></linearGradient></defs>' +
	'<path d="M72 6a16 16 0 0 1 16 0l57 33a16 16 0 0 1 8 14v64a16 16 0 0 1-8 14l-57 33a16 16 0 0 1-16 0L15 131a16 16 0 0 1-8-14V53a16 16 0 0 1 8-14z" fill="none" stroke="url(#b)" stroke-width="2.500"/><path d="M73 25a14 14 0 0 1 14 0l42 24a14 14 0 0 1 7 12v48a14 14 0 0 1-7 12l-42 24a14 14 0 0 1-14 0l-42-24a14 14 0 0 1-7-12V61a14 14 0 0 1 7-12z" fill="url(#a)"/>' +
	'<g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M50 78a43 43 0 0 1 60 0M61.500 91a26 26 0 0 1 37 0"/></g><circle cx="80" cy="107" r="6.500" fill="#fff"/></svg>';

function fmtDate(ms) {
	if (!ms)
		return '';

	const d = new Date(ms), p = (n) => String(n).padStart(2, '0');

	return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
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

function loginSettingsPopup() {
	const S = wb.settings, h = (t) => E('div', { 'class': 'h' }, [ tr(t) ]), m = (t) => E('span', { 'class': 'm' }, [ tr(t) ]);
	const reset = (key, sync) => wb.btn({ icon: 'reset', cls: 'flat edge', title: tr('Reset'), click: () => { wb.set(key, wb.defaults[key]); sync(); } });
	const font = wb.combo({ width: 150, value: S.fontName, editable: true, items: [ 'Inter', 'system-ui', 'Segoe UI', 'Roboto', 'Noto Sans', 'Microsoft YaHei UI', 'PingFang SC' ].map((f) => ({ value: f, text: f })), onchange: (v) => wb.set('fontName', v.trim() || 'Inter') });
	const langItems = [ { value: 'auto', text: tr('Auto') } ].concat(wb.i18n.locales().map((l) => ({ value: l.code, text: l.nativeName, desc: l.code })));
	const langSel = wb.combo({ width: 170, value: S.lang || 'auto', items: langItems, onchange: switchLoginLang });
	const pct = (v) => Math.round(v / 12 * 100) + '%';
	const zval = E('span', { 'style': 'min-width:36px;text-align:right' }, [ pct(S.uiSize) ]);
	const zsl = wb.slider(8, 30, 1, S.uiSize, (v) => { wb.set('uiSize', v); wb.set('spacingSize', v); zval.textContent = pct(v); });

	wb.popup({ x: innerWidth, y: 6, cls: 'form', content: E('div', { 'class': 'wbset' }, [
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

function attachSubmit(opts) {
	const { form, host, user, pwd, go, statusEl, wsCombo, loadHosts, openNewEl, loadPrevEl } = opts;
	let busy = false;

	/* another address: continue on that router's own login page; same router: fetch POST with redirect:manual (handles 302 cookie auth, 2FA & inline errors cleanly) */
	form.addEventListener('submit', async (ev) => {
		if (busy) {
			ev.preventDefault();

			return;
		}

		const h = host.value.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');

		/* record last connected timestamp for saved hosts */
		const list = loadHosts(), hit = list.find((x) => x.h == host.value.trim() && x.u == user.value.trim());
		const wsVal = loadPrevEl && !loadPrevEl.checked ? '<none>' : (wsCombo?.value || '<own>');

		if (hit) {
			hit.t = Date.now();
			hit.w = wsVal;
			wb.store('hosts', list);
		}

		wb.store('wsname', wsVal);

		if (h && h != location.host) {
			ev.preventDefault();

			if (/^[\w.:\-\[\]]+$/.test(h)) {
				const url = (/^https:/.test(host.value.trim()) ? 'https:' : location.protocol) + '//' + h + location.pathname;

				if (openNewEl?.checked)
					window.open(url, '_blank', 'popup,width=1200,height=700') || (location.href = url);
				else
					location.href = url;
			}

			return;
		}

		ev.preventDefault();

		/* Ensure form submits to a valid LuCI auth endpoint (never /admin/logout) */
		let target = form.getAttribute('action') || (location.pathname + location.search);
		const adminUrl = (typeof(L) != 'undefined' && L.url) ? L.url('admin') : target.replace(/\/admin\/logout.*$/, '/admin');

		if (!target || /\/logout(\/|\?|$)/.test(target))
			target = adminUrl;

		const st = statusEl;

		busy = true;
		go.disabled = true;
		st.className = 'st';
		st.textContent = tr('Loading...');

		const body = new URLSearchParams();

		for (const [ k, v ] of new FormData(form).entries())
			if (typeof(v) == 'string')
				body.append(k, v);

		if (!body.has('luci_username'))
			body.set('luci_username', user.value);
		if (!body.has('luci_password'))
			body.set('luci_password', pwd.value);

		const finishNav = (dest) => {
			if (openNewEl?.checked) {
				busy = false;
				go.disabled = false;
				st.className = 'st';
				st.textContent = tr('Connected');
				window.open(dest, '_blank', 'popup,width=1280,height=800') || location.replace(dest);

				return;
			}

			location.replace(dest);
		};

		try {
			const res = await fetch(target, {
				method: 'POST',
				credentials: 'same-origin',
				redirect: 'manual',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: body.toString()
			});

			/* LuCI responds with 302 + Set-Cookie on successful auth (opaqueredirect under redirect:manual) */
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
				go.disabled = false;
				st.className = 'st err';
				st.textContent = tr('wrong username or password');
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

				if (html.includes('id="wbl-status"') && html.includes('data-error="1"')) {
					busy = false;
					go.disabled = false;
					st.className = 'st err';
					st.textContent = tr('wrong username or password');
					pwd.focus();
					pwd.select();

					return;
				}

				return finishNav(res.url || adminUrl);
			}

			busy = false;
			go.disabled = false;
			st.className = 'st err';
			st.textContent = tr('Connection failed') + ' (HTTP ' + res.status + ')';
		}
		catch (e) {
			busy = false;
			go.disabled = false;
			st.className = 'st err';
			st.textContent = tr('Connection failed');
		}
	});
}

function initModern() {
	document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = tr(n.dataset.t); });

	$('#wbl-logo').innerHTML = EMBLEM;
	$('#wbl-brand').append(E('b', { 'style': 'font-size:calc(17 * var(--f));line-height:24px;color:var(--laccent)' }, [ 'OpenWrt' ]));
	const setBtn = wb.btn({ icon: 'system', cls: 'flat p3', title: tr('Settings'), click: () => {
		const it = (t, fn) => wb.btn({ text: tr(t), cls: 'flat left', click: () => { pop.close(); fn(); } });
		const pop = wb.popup({ anchor: setBtn, align: 'right', minWidth: 150, content: E('div', { 'style': 'display:flex;flex-direction:column;gap:4px;padding:4px' }, [
			it('Settings', loginSettingsPopup),
			E('div', { 'class': 'hl', 'style': 'margin:0 -4px' }),
			it('About', () => wb.dialog({ title: tr('About'), buttons: [ { text: tr('Close'), focus: true } ], body: E('div', {}, [ E('b', {}, [ 'OpenWrt WinBox' ]), E('div', { 'style': 'margin-top:6px;color:var(--fade)' }, [ tr('A WinBox 4 style desktop for OpenWrt.') ]) ]) }))
		]) });
	} });

	$('#wbl-set').append(setBtn);

	const host = $('#wbl-host'), user = $('#luci_username'), pwd = $('#luci_password'), grp = $('#wbl-group'), form = $('#wbl-form'), go = $('#wbl-go'), saveBtn = $('#wbl-save');

	/* password reveal eye button */
	let pwShow = !wb.settings.hidePasswords;
	const eye = wb.btn({ icon: pwShow ? 'eyeoff' : 'eye', cls: 'flat', title: tr('Show password'), click: () => {
		pwShow = !pwShow;
		pwd.type = pwShow ? 'text' : 'password';
		eye.querySelector('.ic').replaceWith(wb.icon(pwShow ? 'eyeoff' : 'eye', 's12'));
	} });

	eye.tabIndex = -1;
	pwd.type = pwShow ? 'text' : 'password';
	$('#wbl-pw').append(eye);

	/* workspace selector before login */
	const wsNames = [ '<own>', '<none>' ].concat(Object.keys(wb.store('wslist') || {}).sort());
	const wsCombo = wb.combo({ items: wsNames.map((n) => ({ value: n, text: n })), value: wb.store('wsname') || '<own>', onchange: (v) => wb.store('wsname', v) });

	$('#wbl-ws').replaceWith(wsCombo);

	if ($('#wbl-status').dataset.error == 1 && !$('#wbl-status').dataset.authMsg)
		$('#wbl-status').textContent = tr('wrong username or password');

	host.value = location.host;

	const load = () => wb.store('hosts') || [];
	const saveEntry = () => {
		const h = host.value.trim(), u = user.value.trim(), g = grp.value.trim();

		if (!h)
			return;

		const prev = load().find((x) => x.h == h && x.u == u);
		const list = load().filter((x) => !(x.h == h && x.u == u));

		list.push({ h, u, g, c: prev?.c || '', w: wsCombo.value, t: prev?.t || 0 });
		wb.store('hosts', list);
		draw();
	};

	saveBtn.addEventListener('click', saveEntry);
	attachSubmit({ form, host, user, pwd, go, statusEl: $('#wbl-status'), wsCombo, loadHosts: load });

	const table = new tbl.Table({
		key: 'login', alwaysConfirm: true,
		add: { text: tr('Save to list'), click: saveEntry },
		quickFilter: {
			id: 'g', width: 100, title: 'Group',
			items: (rows) => [ { value: '', text: tr('All groups') } ].concat([ ...new Set(rows.map((r) => r.x.g).filter(Boolean)) ].sort().map((g) => ({ value: g, text: g }))),
			match: (r, v) => r.x.g == v
		},
		onRemove: (rows) => { const ids = rows.map((r) => r.id); wb.store('hosts', load().filter((x) => !ids.includes(x.h + '|' + x.u))); draw(); },
		onSelect: (rows) => {
			if (rows.length == 1) {
				host.value = rows[0].x.h;
				user.value = rows[0].x.u;
				grp.value = rows[0].x.g || '';
				if (rows[0].x.w && wsNames.includes(rows[0].x.w)) wsCombo.set(rows[0].x.w);
				pwd.focus();
			}
		},
		onOpen: (r) => { host.value = r.x.h; user.value = r.x.u; form.requestSubmit ? form.requestSubmit() : go.click(); },
		onComment: (rows, text) => {
			const ids = rows.map((r) => r.id);

			wb.store('hosts', load().map((x) => ids.includes(x.h + '|' + x.u) ? Object.assign(x, { c: text }) : x));
			draw();
		},
		comment: (r) => r.x.c || '',
		commentCol: 'c',
		actions: (rows) => [
			{ text: tr('Group'), enabled: rows.length >= 1, config: true, click: async () => {
				const i = E('input', { 'type': 'text', 'class': 'wbf', 'style': 'width:100%', 'autofocus': true });

				i.value = rows[0].x.g || '';

				if (await wb.dialog({ title: tr('Group'), body: i, enter: true })) {
					const ids = rows.map((r) => r.id);

					wb.store('hosts', load().map((x) => ids.includes(x.h + '|' + x.u) ? Object.assign(x, { g: i.value.trim() }) : x));
					draw();
				}
			} },
			{ text: tr('Export'), config: true, click: () => wb.downloadText('winbox-hosts.json', JSON.stringify(load(), null, 2), 'application/json') },
			{ text: tr('Import'), config: true, click: async () => {
				const f = await wb.pickFile('.json');

				if (!f) return;

				try {
					const arr = JSON.parse(await f.text());

					if (Array.isArray(arr)) {
						const cur = load();

						arr.filter((x) => x && x.h).forEach((x) => {
							if (!cur.some((y) => y.h == x.h && y.u == (x.u || 'root')))
								cur.push({ h: String(x.h), u: String(x.u || 'root'), g: String(x.g || ''), c: String(x.c || ''), w: x.w || '<own>', t: +x.t || 0 });
						});
						wb.store('hosts', cur);
						draw();
					}
				}
				catch (e) {}
			} }
		]
	});
	const draw = () => table.setModel(
		[ { id: 'h', text: tr('Address') }, { id: 'u', text: tr('User') }, { id: 'g', text: tr('Group') }, { id: 'c', text: tr('Comment') }, { id: 't', text: tr('Last Connected'), autohide: true } ],
		load().map((x) => ({ id: x.h + '|' + x.u, name: x.h, comment: x.c || '', x, cells: { h: { t: x.h, icon: 'eth', icls: 'cyan' }, u: { t: x.u }, g: { t: x.g || '' }, c: { t: x.c || '' }, t: { t: fmtDate(x.t) } } }))
	);

	table.st.widths = Object.assign({ h: 170, u: 80, g: 90, c: 160, t: 130 }, table.st.widths);
	$('.wbl-side').append(table.el);
	draw();
	pwd.focus();
}

function initLegacy() {
	const root = $('#wbl-legacy') || $('.wbl-win') || $('.wbl-shell') || document.body;

	document.querySelectorAll('[data-t]').forEach((n) => {
		const colon = n.localName == 'label' && /:\s*$/.test(n.textContent);

		n.textContent = tr(n.dataset.t) + (colon ? ':' : '');
	});

	const brand = $('#wbl-brand');

	if (brand && !brand.textContent.trim())
		brand.textContent = 'OpenWrt';

	const logo = $('#wbl-logo');

	if (logo && !logo.children.length)
		logo.innerHTML = EMBLEM;

	const host = $('#wbl-host'), user = $('#luci_username'), pwd = $('#luci_password'), grp = $('#wbl-group'), note = $('#wbl-note');
	const form = $('#wbl-form'), go = $('#wbl-go'), saveBtn = $('#wbl-save');
	const openNewEl = $('#wbl-opennew') || $('#wbl-newwin');
	const autosaveEl = $('#wbl-autosave') || $('#wbl-loadprev');
	const autoRecEl = $('#wbl-autorec') || $('#wbl-reconnect');
	const statusEl = $('#wbl-status');

	if (!form || !host || !user || !pwd)
		return initModern();

	/* WinBox 3.43: NO eye button on password input; masking toggled via Tools -> Hide passwords */
	const syncPw = () => {
		pwd.type = wb.settings.hidePasswords ? 'password' : 'text';
	};

	syncPw();

	/* session/workspace selector */
	const wsNames = [ '<own>', '<none>' ].concat(Object.keys(wb.store('wslist') || {}).sort());
	const wsCombo = wb.combo({ items: wsNames.map((n) => ({ value: n, text: n })), value: wb.store('wsname') || '<own>', onchange: (v) => wb.store('wsname', v) });
	const wsEl = $('#wbl-ws');

	if (wsEl && (wsEl.classList.contains('wbl-adv') || wsEl.hasAttribute('data-adv')))
		wsCombo.classList.add('wbl-adv');

	wsEl?.replaceWith(wsCombo);

	if (openNewEl) {
		openNewEl.checked = !!wb.store('login.opennew');
		openNewEl.addEventListener('change', () => wb.store('login.opennew', openNewEl.checked));
	}

	if (autosaveEl) {
		const savedAutosave = wb.store('login.autosave') ?? wb.store('login.loadprev');

		if (savedAutosave != null)
			autosaveEl.checked = !!savedAutosave;

		autosaveEl.addEventListener('change', () => wb.store('login.autosave', autosaveEl.checked));
	}

	if (autoRecEl) {
		const savedAutoRec = wb.store('login.autorec');

		if (savedAutoRec != null)
			autoRecEl.checked = !!savedAutoRec;

		autoRecEl.addEventListener('change', () => wb.store('login.autorec', autoRecEl.checked));
	}

	if (statusEl?.dataset.error == 1 && !statusEl.dataset.authMsg)
		statusEl.textContent = tr('wrong username or password');

	if (!host.value)
		host.value = location.host;

	/* Advanced Mode: shows/hides Session, Note, Group rows & Autosave Session checkbox */
	let advMode = wb.store('login.adv');

	if (advMode == null)
		advMode = false;

	const advNodes = [];
	const addAdv = (n) => {
		if (n && !advNodes.includes(n))
			advNodes.push(n);
	};
	const pushFieldRow = (el) => {
		if (!el)
			return;

		const row = el.closest('.wbl-row, .wbl-adv-row');

		if (row)
			return addAdv(row);

		const prev = el.previousElementSibling;

		if (prev && prev.localName == 'label')
			addAdv(prev);

		addAdv(el);
	};

	pushFieldRow(wsCombo);
	pushFieldRow(note);
	pushFieldRow(grp);
	if (autosaveEl)
		addAdv(autosaveEl.closest('label') || autosaveEl);
	root.querySelectorAll('.wbl-adv, [data-adv]').forEach(addAdv);

	const applyAdv = (on) => {
		advMode = !!on;
		wb.store('login.adv', advMode);
		root.classList.toggle('adv', advMode);
		advNodes.forEach((n) => { n.hidden = !advMode; });
	};

	applyAdv(advMode);

	const load = () => wb.store('hosts') || [];
	const exportHosts = () => wb.downloadText('winbox-hosts.json', JSON.stringify(load(), null, 2), 'application/json');
	const saveAsHosts = async () => {
		const inp = E('input', { 'type': 'text', 'class': 'wbf', 'autofocus': true, 'style': 'width:100%' });

		inp.value = 'winbox-hosts.json';
		if (await wb.dialog({ title: tr('Save As...'), ok: tr('Save'), enter: true, body: E('div', { 'class': 'wbl-grid' }, [ E('label', {}, [ tr('Name') ]), inp ]) })) {
			const fname = (inp.value.trim() || 'winbox-hosts.json').replace(/[<>:"/\\|?*]/g, '');

			wb.downloadText(/\.json$/i.test(fname) ? fname : fname + '.json', JSON.stringify(load(), null, 2), 'application/json');
		}
	};
	const importHosts = async () => {
		const f = await wb.pickFile('.json');

		if (!f)
			return;

		try {
			const arr = JSON.parse(await f.text());

			if (Array.isArray(arr)) {
				const cur = load();

				arr.filter((x) => x && x.h).forEach((x) => {
					if (!cur.some((y) => y.h == x.h && y.u == (x.u || 'root')))
						cur.push({ h: String(x.h), u: String(x.u || 'root'), g: String(x.g || ''), c: String(x.c || ''), w: x.w || '<own>', t: +x.t || 0 });
				});
				wb.store('hosts', cur);
				drawManaged();
			}
		}
		catch (e) {}
	};

	const saveEntry = () => {
		const h = host.value.trim(), u = user.value.trim(), g = grp ? grp.value.trim() : '';

		if (!h)
			return;

		const prev = load().find((x) => x.h == h && x.u == u);
		const list = load().filter((x) => !(x.h == h && x.u == u));

		list.push({ h, u, g, c: note ? note.value.trim() : (prev?.c || ''), w: wsCombo.value, t: prev?.t || 0 });
		wb.store('hosts', list);
		drawManaged();
	};

	const zoomLogin = (d) => {
		wb.set('uiSize', wb.clamp(wb.settings.uiSize + d, 8, 30));
		wb.set('spacingSize', wb.clamp(wb.settings.spacingSize + d, 8, 30));
	};

	saveBtn?.addEventListener('click', saveEntry);
	attachSubmit({ form, host, user, pwd, go, statusEl, wsCombo, loadHosts: load, openNewEl, loadPrevEl: autosaveEl });

	/* Managed hosts table */
	const managedTable = new tbl.Table({
		key: 'login', alwaysConfirm: true,
		add: { text: tr('Add/Set'), click: saveEntry },
		quickFilter: {
			id: 'g', width: 100, title: 'Group',
			items: (rows) => [ { value: '', text: tr('All groups') } ].concat([ ...new Set(rows.map((r) => r.x.g).filter(Boolean)) ].sort().map((g) => ({ value: g, text: g }))),
			match: (r, v) => r.x.g == v
		},
		onRemove: (rows) => {
			const ids = rows.map((r) => r.id);

			wb.store('hosts', load().filter((x) => !ids.includes(x.h + '|' + x.u)));
			drawManaged();
		},
		onSelect: (rows) => {
			if (rows.length == 1) {
				host.value = rows[0].x.h;
				user.value = rows[0].x.u;
				if (grp) grp.value = rows[0].x.g || '';
				if (note) note.value = rows[0].x.c || '';
				if (rows[0].x.w && wsNames.includes(rows[0].x.w)) wsCombo.set(rows[0].x.w);
				pwd.focus();
			}
		},
		onOpen: (r) => { host.value = r.x.h; user.value = r.x.u; form.requestSubmit ? form.requestSubmit() : go.click(); },
		onComment: (rows, text) => {
			const ids = rows.map((r) => r.id);

			wb.store('hosts', load().map((x) => ids.includes(x.h + '|' + x.u) ? Object.assign(x, { c: text }) : x));
			drawManaged();
		},
		comment: (r) => r.x.c || '',
		commentCol: 'c',
		actions: (rows) => [
			{ text: tr('Group'), enabled: rows.length >= 1, config: true, click: async () => {
				const i = E('input', { 'type': 'text', 'class': 'wbf', 'style': 'width:100%', 'autofocus': true });

				i.value = rows[0].x.g || '';

				if (await wb.dialog({ title: tr('Group'), body: i, enter: true })) {
					const ids = rows.map((r) => r.id);

					wb.store('hosts', load().map((x) => ids.includes(x.h + '|' + x.u) ? Object.assign(x, { g: i.value.trim() }) : x));
					drawManaged();
				}
			} },
			{ text: tr('Export'), config: true, click: exportHosts },
			{ text: tr('Import'), config: true, click: importHosts }
		]
	});

	const drawManaged = () => {
		managedTable.setModel(
			[ { id: 'h', text: tr('Address') }, { id: 'u', text: tr('User') }, { id: 'g', text: tr('Group') }, { id: 'c', text: tr('Note') }, { id: 'w', text: tr('Session'), autohide: true }, { id: 't', text: tr('Last Connected'), autohide: true } ],
			load().map((x) => ({ id: x.h + '|' + x.u, name: x.h, comment: x.c || '', x, cells: { h: { t: x.h, icon: 'eth', icls: 'cyan' }, u: { t: x.u }, g: { t: x.g || '' }, c: { t: x.c || '' }, w: { t: x.w || '<own>' }, t: { t: fmtDate(x.t) } } }))
		);
	};

	managedTable.st.widths = Object.assign({ h: 165, u: 75, g: 85, c: 150, w: 90, t: 130 }, managedTable.st.widths);

	/* Neighbors table: shows current host/router info + Refresh */
	const drawNeighbors = () => {
		const b = window.WB?.board || {};
		const titleHost = (document.title || '').split(/\s*[|\-]\s*/)[0].trim();
		const ident = b.hostname || root.dataset.hostname || (titleHost && titleHost != '?' ? titleHost : location.hostname);
		const board = b.model || root.dataset.board || location.protocol.replace(':', '').toUpperCase();
		const ver = b.release?.description || b.release?.version || root.dataset.release || 'OpenWrt';
		const row = {
			id: location.host,
			name: location.host,
			x: { ip: location.host, ident, ver, board },
			cells: {
				ip: { t: location.host, icon: 'eth', icls: 'cyan' },
				id: { t: ident },
				ver: { t: ver },
				board: { t: board }
			}
		};

		neighborsTable.setModel(
			[ { id: 'ip', text: tr('IP Address') }, { id: 'id', text: tr('Identity') }, { id: 'ver', text: tr('Version') }, { id: 'board', text: tr('Board') } ],
			[ row ]
		);
	};

	const neighborsTable = new tbl.Table({
		key: 'login.neighbors',
		onSelect: (rows) => { if (rows.length == 1) host.value = rows[0].x.ip; },
		onOpen: (r) => { host.value = r.x.ip; form.requestSubmit ? form.requestSubmit() : go.click(); },
		actions: () => [
			{ text: tr('Refresh'), click: drawNeighbors }
		]
	});

	neighborsTable.st.widths = Object.assign({ ip: 150, id: 130, ver: 160, board: 140 }, neighborsTable.st.widths);
	neighborsTable.el.hidden = true;

	/* Mount bottom tabs (Managed / Neighbors) */
	const side = root.querySelector('.wbl-side') || $('.wbl-side');

	if (side) {
		side.append(managedTable.el, neighborsTable.el);

		const managedTab = side.querySelector('[data-wbtab="managed"]') || side.querySelector('.wbtabs button:first-child');
		const neighborsTab = side.querySelector('[data-wbtab="neighbors"]') || side.querySelector('.wbtabs button:nth-child(2)');
		const showTab = (which) => {
			const isN = which == 'neighbors';

			managedTab?.classList.toggle('on', !isN);
			neighborsTab?.classList.toggle('on', isN);
			managedTable.el.hidden = isN;
			neighborsTable.el.hidden = !isN;
			if (isN) {
				drawNeighbors();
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

	/* Wire File & Tools menubar popups */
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
			{ text: tr('New'), click: () => {
				host.value = '';
				user.value = '';
				pwd.value = '';
				if (grp) grp.value = '';
				if (note) note.value = '';
				wsCombo.set('<own>');
				host.focus();
			} },
			{ text: tr('Save As...'), click: saveAsHosts },
			'-',
			{ text: tr('Exit'), click: () => window.close() }
		] : [
			{ text: (advMode ? '✓ ' : '   ') + tr('Advanced Mode'), click: () => applyAdv(!advMode) },
			{ text: (wb.settings.hidePasswords ? '✓ ' : '   ') + tr('Hide passwords'), click: () => {
				wb.set('hidePasswords', !wb.settings.hidePasswords);
				syncPw();
			} },
			'-',
			{ text: tr('Language') + ' ▸', click: () => openLangMenu(btn) },
			'-',
			{ text: tr('Zoom In'), shortcut: 'Ctrl+=', click: () => zoomLogin(1) },
			{ text: tr('Zoom Out'), shortcut: 'Ctrl+-', click: () => zoomLogin(-1) },
			'-',
			{ text: tr('Import') + '...', click: importHosts },
			{ text: tr('Export') + '...', click: exportHosts },
			'-',
			{ text: tr('Clear Saved List'), click: async () => {
				if (await wb.dialog({ body: E('span', {}, [ tr('Clear all saved routers from this browser?') ]) })) {
					wb.store('hosts', []);
					drawManaged();
				}
			} },
			'-',
			{ text: tr('About'), click: () => wb.dialog({ title: tr('About'), buttons: [ { text: tr('Close'), focus: true } ], body: E('div', {}, [ E('b', {}, [ 'OpenWrt WinBox' ]), E('div', { 'style': 'margin-top:6px;color:var(--fade)' }, [ tr('A WinBox 3.43 style desktop for OpenWrt.') ]) ]) }) }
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

	drawManaged();
	drawNeighbors();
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
