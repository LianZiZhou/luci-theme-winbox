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

function loginSettingsPopup() {
	const S = wb.settings, h = (t) => E('div', { 'class': 'h' }, [ tr(t) ]), m = (t) => E('span', { 'class': 'm' }, [ tr(t) ]);
	const reset = (key, sync) => wb.btn({ icon: 'reset', cls: 'flat edge', title: tr('Reset'), click: () => { wb.set(key, wb.defaults[key]); sync(); } });
	const font = wb.combo({ width: 150, value: S.fontName, editable: true, items: [ 'Inter', 'system-ui', 'Segoe UI', 'Roboto', 'Noto Sans', 'Microsoft YaHei UI', 'PingFang SC' ].map((f) => ({ value: f, text: f })), onchange: (v) => wb.set('fontName', v.trim() || 'Inter') });
	const langItems = [ { value: 'auto', text: tr('Auto') } ].concat(wb.i18n.locales().map((l) => ({ value: l.code, text: l.nativeName, desc: l.code })));
	const langSel = wb.combo({ width: 170, value: S.lang || 'auto', items: langItems, onchange: (v) => { wb.set('lang', v); location.reload(); } });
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

return baseclass.extend({
	__init__() {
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

		if ($('#wbl-status').dataset.error == 1)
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

		let busy = false;

		/* another address: continue on that router's own login page */
		form.addEventListener('submit', async (ev) => {
			if (busy) {
				ev.preventDefault();

				return;
			}

			const h = host.value.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');

			/* record last connected timestamp for saved hosts */
			const list = load(), hit = list.find((x) => x.h == host.value.trim() && x.u == user.value.trim());

			if (hit) {
				hit.t = Date.now();
				hit.w = wsCombo.value;
				wb.store('hosts', list);
			}

			wb.store('wsname', wsCombo.value);

			if (h && h != location.host) {
				ev.preventDefault();

				if (/^[\w.:\-\[\]]+$/.test(h))
					location.href = (/^https:/.test(host.value.trim()) ? 'https:' : location.protocol) + '//' + h + location.pathname;

				return;
			}

			ev.preventDefault();
			busy = true;
			go.disabled = true;

			const st = $('#wbl-status');

			st.className = 'st';
			st.textContent = tr('Loading...');

			const target = form.getAttribute('action') || (location.pathname + location.search);
			const body = new URLSearchParams();

			body.set('luci_username', user.value);
			body.set('luci_password', pwd.value);

			try {
				const res = await fetch(target, {
					method: 'POST',
					credentials: 'same-origin',
					headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
					body: body.toString()
				});

				if (res.status == 403 || res.headers.get('X-LuCI-Login-Required') == 'yes') {
					const html = await res.text();

					/* hand off to LuCI auth plugins (e.g. 2FA/TOTP challenge) when present */
					if (html.includes('auth-plugin') || html.includes('auth_fields')) {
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
					location.replace(res.url || target);

					return;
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
			onOpen: (r) => { host.value = r.x.h; user.value = r.x.u; form.requestSubmit(); },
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
});
