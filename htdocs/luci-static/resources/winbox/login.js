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

return baseclass.extend({
	__init__() {
		document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = tr(n.dataset.t); });

		$('#wbl-logo').innerHTML = EMBLEM;
		$('#wbl-brand').append(E('b', { 'style': 'font-size:calc(17 * var(--f));line-height:24px;color:var(--laccent)' }, [ 'OpenWrt' ]));
		$('#wbl-set').append(wb.btn({ icon: 'system', cls: 'flat p3', title: tr('Theme'), click: (ev) => {
			const anchor = ev.currentTarget;

			wb.popup({ anchor, align: 'right', content: E('div', { 'style': 'padding:10px' }, [ wb.radio([ tr('Auto'), tr('Dark'), tr('Light') ], wb.settings.themeMode, (i) => wb.set('themeMode', i)) ]) });
		} }));

		const host = $('#wbl-host'), user = $('#luci_username'), pwd = $('#luci_password'), form = $('#wbl-form'), go = $('#wbl-go');

		if ($('#wbl-status').dataset.error == 1)
			$('#wbl-status').textContent = tr('wrong username or password');

		host.value = location.host;

		/* another address: continue on that router's own login page */
		form.addEventListener('submit', (ev) => {
			const h = host.value.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');

			if (h && h != location.host) {
				ev.preventDefault();

				if (/^[\w.:\-\[\]]+$/.test(h))
					location.href = (/^https:/.test(host.value.trim()) ? 'https:' : location.protocol) + '//' + h + location.pathname;

				return;
			}

			go.disabled = true;
			$('#wbl-status').className = 'st';
			$('#wbl-status').textContent = tr('Loading...');
		});

		const load = () => wb.store('hosts') || [];
		const table = new tbl.Table({
			key: 'login', alwaysConfirm: true,
			add: { text: tr('Save to list'), click: () => {
				const list = load().filter((x) => !(x.h == host.value && x.u == user.value));

				list.push({ h: host.value.trim(), u: user.value.trim(), c: '' });
				wb.store('hosts', list);
				draw();
			} },
			onRemove: (rows) => { const ids = rows.map((r) => r.id); wb.store('hosts', load().filter((x) => !ids.includes(x.h + '|' + x.u))); draw(); },
			onSelect: (rows) => { if (rows.length == 1) { host.value = rows[0].x.h; user.value = rows[0].x.u; pwd.focus(); } },
			onOpen: (r) => { host.value = r.x.h; user.value = r.x.u; form.requestSubmit(); },
			actions: (rows) => [ { text: tr('Comment'), enabled: rows.length == 1, config: true, click: async () => {
				const i = E('input', { 'type': 'text', 'class': 'wbf', 'style': 'width:100%', 'autofocus': true });

				i.value = rows[0].x.c || '';

				if (await wb.dialog({ title: tr('Comment'), body: i })) {
					wb.store('hosts', load().map((x) => x.h + '|' + x.u == rows[0].id ? Object.assign(x, { c: i.value }) : x));
					draw();
				}
			} } ]
		});
		const draw = () => table.setModel([ { id: 'h', text: tr('Address') }, { id: 'u', text: tr('User') }, { id: 'c', text: tr('Comment') } ],
			load().map((x) => ({ id: x.h + '|' + x.u, name: x.h, x, cells: { h: { t: x.h, icon: 'eth', icls: 'cyan' }, u: { t: x.u }, c: { t: x.c } } })));

		table.st.widths = Object.assign({ h: 180, u: 90, c: 200 }, table.st.widths);
		$('.wbl-side').append(table.el);
		draw();
		pwd.focus();
	}
});
