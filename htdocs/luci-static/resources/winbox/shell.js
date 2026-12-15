'use strict';
'require baseclass';
'require ui';
'require rpc';
'require winbox.wb as wbm';
'require winbox.data as dm';
'require winbox.native as nm';
'require winbox.net as netm';
'require winbox.ip as ipm';
'require winbox.sys as sysm';
'require winbox.pkg as pkgm';
'require winbox.term as termm';
'require winbox.pages as pages';

/* The desktop: main menu, header, MDI workspace, resource panel. */

const wb = wbm.api, data = dm.api, nat = nm.api, term = termm.api;
const tr = wb.tr;
const apps = [];             /* z-order, last one is the front window */

let tree = null, el = {}, pending = 0, active = null, switcher = null, workspace = '<own>', restoring = false;

const callChanges = rpc.declare({ object: 'uci', method: 'changes', expect: { changes: {} } });

/* ------------------------------------------------------------------- pages */

const kidsOf = (n) => pages.kids(n);

function loadMenu() {
	if (ui.menu?.load)
		return ui.menu.load();

	return L.Request.get(L.url('admin/menu')).then((res) => {
		const m = res?.json ? res.json() : null;

		if (!m || typeof(m) != 'object')
			return { children: {} };

		return m.children ? m : m.admin ? { children: m } : { children: { admin: m } };
	});
}

function nodeAt(path) {
	let n = tree;

	for (const p of path) {
		n = n?.children?.[p];

		if (!n)
			return null;
	}

	return n;
}

/* admin/network/firewall[/rules] -> window key, tabs and the active tab */
function resolve(path) {
	const q = path.indexOf('?'), query = q < 0 ? '' : path.slice(q);
	const segs = (q < 0 ? path : path.slice(0, q)).split('/').filter(Boolean);
	const base2 = segs.slice(0, 2).join('/'), pnode = segs.length >= 2 ? nodeAt(segs.slice(0, 2)) : null;

	/* keep 2-segment leaf SPA apps (e.g. admin/store/pages/...) inside the same window */
	if (segs.length >= 3 && pnode && (!kidsOf(pnode).length || base2 == 'admin/store' && segs[2] == 'pages'))
		return { key: base2, node: pnode, title: pnode.title ? tr(pnode.title) : segs[1], icon: pages.icon(base2), tabs: [], tab: 0, path: segs.join('/') + query };

	let node = nodeAt(segs.slice(0, 3));

	if (!node && segs.length >= 2) {
		/* unknown pages still open, titled by what the page reports */
		const key = segs.slice(0, 3).join('/');

		return { key, title: tr(segs[segs.length - 1]), icon: pages.icon(key), tabs: [], tab: 0, path: segs.join('/') + query };
	}

	if (segs.length < 3) {
		const first = node && kidsOf(node)[0];

		if (first)
			return resolve(segs.concat(first.name).join('/') + query);

		if (segs.length == 2 && node) {
			const base = segs.join('/');
			const target = base == 'admin/store' ? 'admin/store/pages' : base;

			return { key: base, node, title: node.title ? tr(node.title) : segs[1], icon: pages.icon(base), tabs: [], tab: 0, path: target + query };
		}

		return null;
	}

	const key = segs.slice(0, 3).join('/');
	const tabs = kidsOf(node).map((c) => ({ name: c.name, text: tr(c.title), href: L.url(key, c.name), path: key + '/' + c.name + query }));
	let tab = tabs.findIndex((t) => t.name == segs[3]);

	if (tab < 0 && tabs.length) {
		const want = node.action?.preferred || (node.action?.type == 'alias' ? String(node.action.path).split('/')[3] : null);

		tab = Math.max(0, tabs.findIndex((t) => t.name == want));
	}

	const p = segs.length > 3 ? segs.join('/') : tabs.length ? tabs[tab].path.replace(/\?.*$/, '') : key;
	const winTitle = key == 'admin/system/system' && query == '?luci' ? tr('Language & Style') : node.title ? tr(node.title) : tr(segs[segs.length - 1]);

	return { key, node, title: winTitle, icon: pages.icon(key), tabs, tab: Math.max(0, tab), path: p + query };
}

/* ----------------------------------------------------------------- windows */

/* a LuCI page without native counterpart */
class App extends nat.Pane {
	constructor(path, geo) {
		const r = resolve(path);

		super({ key: r.key, path: r.path, geokey: r.key, geo, title: r.title, icon: r.icon, onnew: () => open(this.path, { fresh: true }) });

		this.r = r;
		this.n = 0;
		this.load = E('div', { 'class': 'load' }, [ E('span', { 'class': 'spinning' }, [ tr('Loading...') ]) ]);
		this.win.body.appendChild(this.load);
		this.tabs();
		this.frame = this.makeFrame(this.path);

		if (!this.known)
			this.win.el.style.visibility = 'hidden';

		this.win.layout();
		this.cascade();
		setTimeout(() => { this.win.el.style.visibility = ''; }, 700);
	}

	guard() {
		let dirty = false;

		try { dirty = !!this.frame.contentWindow?.WB?.isDirty?.(); } catch (e) {}

		if (!wb.settings.confirmCloseDirty || !dirty)
			return Promise.resolve(true);

		return wb.dialog({ title: tr('Confirmation needed'), ok: tr('Discard'), body: E('span', {}, [ tr('Discard unsaved changes in this window?') ]) });
	}

	z(n) {
		super.z(n);

		[ this.frame, this.next ].forEach((f) => { if (f) f.style.zIndex = n + 1; });
	}

	focusIn() {
		if (!this.frame.contentDocument?.hasFocus?.())
			this.frame.contentWindow?.focus?.();
	}

	tabs() {
		this.win.setTabs(this.r.tabs, this.r.tab, (i) => this.go(this.r.tabs[i].path), (i) => open(this.r.tabs[i].path, { fresh: true }));
	}

	/* every page lives in its own frame; a new page replaces the old one once it is ready */
	makeFrame(path) {
		const f = E('iframe', { 'title': this.r.title, 'name': 'wb%s_%d'.format(this.id, ++this.n) });
		const self = this;

		f.wbHost = {
			client: () => self.win.client(),
			title: () => self.r.title,
			tab: () => self.r.tabs[self.r.tab]?.text,
			focus: (on) => self.win.focus(on && active === self),
			icon: () => self.r.icon,
			raise: () => { wb.closePopups(); wb.hideTip(); raise(self); },
			clip: (rects) => { f.style.clipPath = rects ? 'path("' + rects.map((r) => 'M%d %dh%dv%dh%dz'.format(Math.floor(r[0]), Math.floor(r[1]), Math.ceil(r[2]), Math.ceil(r[3]), -Math.ceil(r[2]))).join('') + '")' : 'none'; },
			ready: (info) => self.ready(f, info),
			help: (texts) => self.help(texts),
			dim: (on) => dim(on, self),
			open: (p) => open(p),
			close: () => self.close(true),
			indicator: (n) => setPending(n),
			apply: () => applyStaged(),
			safeMode: () => el.safe.on,
			expired, loggedout: expired,
			key: (ev) => shortcut(ev),
			keyup: (ev) => keyup(ev)
		};
		f.addEventListener('load', () => self.loaded(f));
		f.style.zIndex = this.frame?.style.zIndex || '';
		f.style.clipPath = 'inset(100%)';
		f.style.visibility = 'hidden';
		f.src = L.url(...path.replace(/\?.*$/, '').split('/')) + (path.includes('?') ? path.slice(path.indexOf('?')) : '');
		el.mdi.appendChild(f);

		return f;
	}

	/* explanations of the page, one click away instead of in the way */
	help(texts) {
		this.hbtn?.remove();
		this.hbtn = null;

		if (wb.legacy || !texts.length)
			return;

		this.hbtn = wb.btn({ icon: 'info', cls: 'flat', title: tr('Help'), click: () => wb.popup({ anchor: this.hbtn, align: 'right', cls: 'form help', content: texts.map((t) => E('p', {}, [ t ])) }) });
		this.win.closeBtn.parentNode.insertBefore(this.hbtn, this.win.newBtn || this.win.expBtn || this.win.closeBtn);
	}

	go(path) {
		const r = resolve(path), n = !/\?luci$/.test(path) && nat.replaces(path);

		if (n)
			return open(n);

		this.r = r;
		this.path = r.path;
		this.win.setTitle(r.title, r.icon);
		this.tabs();
		this.next?.remove();
		this.next = this.makeFrame(r.path);
		raise(this);
		save();
	}

	reload() {
		this.next?.remove();
		this.next = this.makeFrame(this.path);
		raise(this);
	}

	/* a page that did not load completely is requested again a few times */
	retry(f) {
		f.tries = (f.tries || 0) + 1;

		if (f.tries > 4 || !f.isConnected)
			return false;

		setTimeout(() => { if (f.isConnected) f.src = f.src; }, 500 * f.tries);

		return true;
	}

	/* the document finished loading: show it, follow in-page navigation */
	loaded(f) {
		let path;

		try {
			path = f.contentWindow.location.pathname;

			if (f.contentWindow.location.href == 'about:blank')
				return;

			if (/html/.test(f.contentDocument.contentType) && !f.contentWindow.L && this.retry(f))
				return;
		}
		catch (e) { return void this.retry(f); }

		const base = (L.env.scriptname || '').replace(/\/$/, '') + '/';

		this.swap(f);

		if (path.startsWith(base)) {
			const p = path.slice(base.length).replace(/\/+$/, ''), cur = this.path.replace(/\?.*$/, '').replace(/\/+$/, '');

			if (p && p != cur) {
				if (this.key == 'admin/store' && (p == 'admin/store' || p.startsWith('admin/store/'))) {
					this.path = p;
					save();
				}
				else {
					const r = resolve(p);

					if (r && r.path.replace(/\?.*$/, '') != cur) {
						this.r = r;
						this.path = r.path;
						this.win.setTitle(r.title, r.icon);
						this.tabs();
						save();
					}
				}
			}
		}

		setTimeout(() => { this.win.el.style.visibility = ''; }, 400);
	}

	swap(f) {
		if (f === this.next) {
			f.style.zIndex = this.frame.style.zIndex;
			this.frame.remove();
			this.frame = f;
			this.next = null;
		}

		f.style.visibility = '';
		this.load?.remove();
		this.load = null;
		this.sync();

		if (active === this)
			f.contentWindow?.focus?.();
	}

	ready(f, info) {
		if (f !== this.frame && f !== this.next)
			return;

		if (!this.known && !this.win.expanded) {
			const l = this.win.limits(), hh = this.win.head.offsetHeight + (wb.legacy && !this.win.tabsEl.hidden ? this.win.tabsEl.offsetHeight : 0) + 1;

			this.win.setSize(Math.min(Math.max(info.w + 2, this.win.headWidth()), l.w - 40), wb.clamp(info.h + hh, 220, l.h - 40));
			this.known = true;
			this.cascade();
			save();
		}

		this.win.el.style.visibility = '';
	}

	sync() {
		const c = this.win.client();

		[ this.frame, this.next ].forEach((f) => {
			try { f?.contentWindow?.WB?.setClient?.(c); } catch (e) {}
		});
	}

	dispose() {
		this.frame.remove();
		this.next?.remove();
		dim(false, this);
	}
}

/* Native ttyd WebSocket terminal window (zero iframe) */
class TermWin extends nat.Pane {
	constructor(geo) {
		super({ key: '@terminal', path: '@terminal', geokey: '@terminal', geo, title: tr('New Terminal'), icon: 'terminal', minW: 420, minH: 240, onnew: () => open('@terminal', { fresh: true }) });
		this.fit(760, 440);

		const cfgPath = [ 'admin/system/ttyd/config', 'admin/services/ttyd/config' ].find((p) => nodeAt(p.split('/')));

		this.inst = term.open(this.win, { openConfig: cfgPath ? () => open(cfgPath + '?luci') : null });
	}

	focusIn() { this.inst?.focus?.(); }
	sync() { this.inst?.fit?.(); }
	dispose() { this.inst?.destroy?.(); }
}

function push(app) {
	apps.push(app);
	raise(app);
	count();
	save();
}

function remove(app) {
	apps.splice(apps.indexOf(app), 1);

	if (active === app)
		active = null;

	if (apps.length)
		raise(apps[apps.length - 1]);

	count();
	save();
}

const address = (path) => path[0] == '@' ? L.url('admin') + '#' + path.slice(1) : L.url(...path.replace(/\?.*$/, '').split('/'));

function raise(app) {
	if (active === app && apps[apps.length - 1] === app)
		return;

	apps.splice(apps.indexOf(app), 1);
	apps.push(app);
	apps.forEach((a, i) => {
		a.z(10 + i * 2);
		a.focused(a === app);
	});
	active = app;

	if (app.path)
		history.replaceState(null, '', address(app.path));

	document.title = [ app.r.title, app.r.obj ].filter(Boolean).join(' ') + ' - ' + (el.host || 'OpenWrt');
	app.focusIn();
	el.app.classList.remove('menu');
	save();
}

/* open(path, { fresh }) activates an existing window unless a new one is requested */
function open(path, o) {
	if (path == '@terminal' || (!/\?luci$/.test(path) && /^admin\/(?:system|services)\/ttyd(?:\/ttyd)?$/.test(path))) {
		push(new TermWin(o?.geo));

		return true;
	}

	const n = path[0] == '@' ? path : !/\?luci$/.test(path) && nat.replaces(path);

	if (n)
		return nat.open(n, o);

	const r = resolve(path);

	if (!r)
		return false;

	const app = !o?.fresh && apps.slice().reverse().find((a) => a.key == r.key);

	if (!app) {
		push(new App(path, o?.geo));

		return true;
	}

	raise(app);

	if (path.replace(/\?.*$/, '').split('/').filter(Boolean).length > r.key.split('/').length && app.path != r.path)
		app.go(r.path);

	return true;
}

function count() {
	if (!el.wins)
		return;

	el.wins.hidden = !apps.length;
	el.wins.querySelector('.tx').textContent = apps.length;
}

async function closeAll() {
	for (const a of apps.slice())
		await a.close();
}

function cascadeAll() {
	const W = el.mdi.clientWidth, H = el.mdi.clientHeight;

	apps.forEach((a, i) => {
		if (a.win.expanded) a.win.toggle(false);
		a.win.centered = false;
		a.win.m.x = Math.min(20 + i * 28, Math.max(0, W - 320));
		a.win.m.y = Math.min(20 + i * 28, Math.max(0, H - 220));
		a.win.layout();
	});
	save();
}

function tileAll() {
	if (!apps.length)
		return;

	const W = el.mdi.clientWidth, H = el.mdi.clientHeight, cols = Math.ceil(Math.sqrt(apps.length)), rows = Math.ceil(apps.length / cols);

	apps.forEach((a, i) => {
		const r = Math.floor(i / cols), c = i % cols, inRow = r == rows - 1 ? apps.length - r * cols : cols;
		const cw = Math.floor(W / inRow), ch = Math.floor(H / rows);

		if (a.win.expanded) a.win.toggle(false);
		a.win.centered = false;
		a.win.m.x = c * cw;
		a.win.m.y = r * ch;
		a.win.m.w = c == inRow - 1 ? W - c * cw : cw;
		a.win.m.h = r == rows - 1 ? H - r * ch : ch;
		a.win.layout();
	});
	save();
}

/* page dialogs darken the whole application, not just the workspace */
function dim(on, app) {
	if (!on && dim.app !== app)
		return;

	dim.app = on ? app : null;
	el.dim.classList.toggle('on', !!on);

	if (on) {
		const r = el.mdi.getBoundingClientRect(), p = (n, l, t, w, h) => Object.assign(el.dim.children[n].style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px' });

		p(0, 0, 0, innerWidth, r.top + 1);
		p(1, 0, r.top + 1, r.left + 1, innerHeight - r.top - 1);
		p(2, r.left + 1, r.bottom, innerWidth - r.left - 1, innerHeight - r.bottom);
	}
}

/* --------------------------------------------------------------- workspace */

const snapshot = () => ({
	wins: apps.filter((a) => a.path).map((a) => {
		const r = a.win.m, s = a.getState?.();

		return Object.assign({ p: a.path, x: r.x, y: r.y, w: r.w, h: r.h, e: a.win.expanded }, s ? { s } : {});
	})
});

function save() {
	if (!restoring && workspace == '<own>')
		wb.store('ws', snapshot());
}

async function restore(name) {
	restoring = true;

	for (const a of apps.slice())
		await a.close(true);

	const ws = name == '<own>' ? wb.store('ws') : name == '<none>' ? null : (wb.store('wslist') || {})[name];

	(ws?.wins || []).forEach((w) => open(w.p, { fresh: true, geo: w }));
	await data.sleep(0);
	restoring = false;
}

async function renameWorkspace(old) {
	const name = E('input', { 'type': 'text', 'class': 'wbf', 'autofocus': true, 'style': 'width:100%' });

	name.value = old;

	if (!await wb.dialog({ title: tr('Rename Workspace'), ok: tr('Save'), enter: true, body: E('div', { 'class': 'wbl-grid' }, [ E('label', {}, [ tr('Workspace name') ]), name ]) }))
		return;

	const n = name.value.trim().replace(/^</, '');

	if (n && n != old) {
		const l = wb.store('wslist') || {};

		l[n] = l[old];
		delete l[old];
		wb.store('wslist', l);
		if (workspace == old) setWorkspace(n, true);
		else el.ws.setItems(workspaceItems(), workspace);
	}
}

function workspaceItems() {
	const list = wb.store('wslist') || {};

	return [ '<own>', '<none>' ].map((n) => ({ value: n, text: n })).concat(Object.keys(list).sort().map((n) => ({
		value: n, text: n,
		buttons: [
			{ icon: 'edit', title: tr('Rename'), click: () => renameWorkspace(n) },
			{ icon: 'close', title: tr('Delete'), click: () => { const l = wb.store('wslist') || {}; delete l[n]; wb.store('wslist', l); if (workspace == n) setWorkspace('<own>'); el.ws.setItems(workspaceItems(), workspace); } }
		]
	})));
}

function setWorkspace(name, keep) {
	workspace = name;
	wb.store('wsname', name);
	el.ws.setItems(workspaceItems(), name);

	if (!keep)
		restore(name);
}

async function newWorkspace() {
	const name = E('input', { 'type': 'text', 'class': 'wbf', 'autofocus': true, 'style': 'width:100%' });

	if (!await wb.dialog({ title: tr('New Workspace'), ok: tr('Save'), enter: true, body: E('div', { 'class': 'wbl-grid' }, [ E('label', {}, [ tr('Workspace name') ]), name ]) }))
		return;

	const n = name.value.trim().replace(/^</, '');

	if (n) {
		const l = wb.store('wslist') || {};

		l[n] = snapshot();
		wb.store('wslist', l);
		setWorkspace(n, true);
	}
}

function exportWorkspace() {
	const safeName = workspace.replace(/[<>:"/\\|?*]/g, '') || 'own';

	wb.downloadText('winbox-workspace-' + safeName + '.json', JSON.stringify({ name: workspace, version: 1, workspace: snapshot() }, null, 2), 'application/json');
}

async function importWorkspace() {
	const f = await wb.pickFile('.json');

	if (!f)
		return;

	try {
		const j = JSON.parse(await f.text());
		const ws = j?.workspace || j;

		if (!ws || !Array.isArray(ws.wins))
			throw new Error(tr('Invalid workspace file'));

		const n = String(j.name || f.name.replace(/\.json$/i, '')).replace(/^</, '').trim() || 'imported';
		const l = wb.store('wslist') || {};

		l[n] = ws;
		wb.store('wslist', l);
		setWorkspace(n);
		event(tr('Workspace') + ': ' + n, 'ok');
	}
	catch (e) {
		event(tr('Action failed') + ': ' + nat.clean(e), 'bad');
	}
}

/* --------------------------------------------------------------- main menu */

let sub = null, clicked = false, subTimer = null;

function closeSub() {
	sub?.close();
	sub = null;
}

function openSub(item, entry) {
	closeSub();
	item.classList.add('act');

	const raw = typeof(entry.items) == 'function' ? entry.items() : entry.items;
	const nodes = raw.filter(Boolean).map((e) => {
		if (e == '-')
			return E('div', { 'class': 'hl' });

		const btn = wb.btn({
			icon: null,
			text: e.title, cls: 'flat left',
			click: () => { clicked = false; closeSub(); e.click ? e.click() : open(e.path); }
		});

		if (e.disabled)
			btn.disabled = true;

		if (e.active)
			btn.style.fontWeight = '700';

		return btn;
	});
	const box = E('div', { 'class': 'wbsub' }, nodes);

	sub = wb.popup({ anchor: item, align: 'sub', cls: 'edge', focus: false, content: box, onclose: () => { item.classList.remove('act'); sub = null; } });

	const rows = Math.max(1, Math.floor((innerHeight - 34) / (box.firstChild?.offsetHeight || 24)));

	box.style.gridTemplateRows = 'repeat(%d, auto)'.format(Math.min(rows, Math.max(1, nodes.length)));
	sub.item = item;
	sub.place();
}

function buildMenu() {
	const scr = E('div', { 'class': 'scr' }), top = E('div', { 'class': 'fd t' }), bot = E('div', { 'class': 'fd b' });
	const fade = () => {
		top.classList.toggle('on', scr.scrollTop > 0);
		bot.classList.toggle('on', scr.scrollTop + scr.clientHeight < scr.scrollHeight - 1);
	};

	const addItem = (e, extraCls) => {
		const hasSub = !!e.items;
		const b = E('button', { 'type': 'button', 'class': 'mi' + (hasSub ? ' sub' : '') + (extraCls ? ' ' + extraCls : '') }, [ wb.icon(e.icon, 'two'), E('span', { 'class': 'tx' }, [ e.title ]) ]);

		wb.tip(b, () => el.app.classList.contains('collapsed') ? e.title : null);

		if (hasSub) {
			const i = wb.legacy ? wb.icon(wb.hasIcon('subarrow') ? 'subarrow' : 'playf', 's12 tri') : wb.icon('chevs');

			i.classList.add('ind');
			if (wb.legacy)
				i.style.transform = 'none';
			b.appendChild(i);
		}

		b.addEventListener('click', () => {
			if (!hasSub) {
				clicked = false;
				closeSub();
				wb.closePopups();

				return e.click ? e.click() : open(e.path);
			}

			if (sub?.item === b) {
				clicked = false;
				closeSub();
			}
			else {
				clicked = true;
				openSub(b, e);
			}
		});

		/* once a group was clicked, hovering switches between groups */
		b.addEventListener('pointerenter', () => {
			clearTimeout(subTimer);
			subTimer = setTimeout(() => {
				if (sub && sub.item !== b && b.matches(':hover'))
					closeSub();

				if (clicked && hasSub && !sub && b.matches(':hover'))
					openSub(b, e);
			}, sub ? 130 : 0);
		});

		scr.appendChild(b);
	};

	pages.menu(tree).forEach((e) => addItem(e));

	if (wb.legacy) {
		scr.appendChild(E('div', { 'class': 'mi-sep' }));
		addItem({
			title: tr('Windows'),
			icon: 'windows',
			items: () => {
				const list = apps.map((a) => ({
					title: [ a.r.title, a.r.obj || (a.r.tabs?.length > 1 ? a.r.tabs[a.r.tab]?.text : '') ].filter(Boolean).join(' - '),
					active: a === active,
					click: () => raise(a)
				}));

				if (list.length)
					list.push('-');

				list.push({ title: tr('Close All Windows'), disabled: !apps.length, click: closeAll });

				return list;
			}
		}, 'wins');
		addItem({
			title: tr('New WinBox'),
			icon: 'newapp',
			click: () => window.open(L.url(), '_blank', 'popup,width=1200,height=700')
		}, 'newapp');
		addItem({
			title: tr('Exit'),
			icon: 'logout',
			click: logout
		}, 'exit');
		el.menu.replaceChildren(E('div', { 'class': 'wbl-banner' }, [ E('span', {}, [ 'OpenWrt WinBox' ]) ]), scr);
	}
	else {
		scr.addEventListener('scroll', fade);
		new ResizeObserver(fade).observe(scr);
		el.menu.replaceChildren(scr, top, bot);
	}

	document.addEventListener('pointerdown', (ev) => { if (!ev.target.closest('#wb-menu, .wbsub')) clicked = false; });
}

/* Alt+F: search every page by name */
function menuSearch() {
	if (menuSearch.pop)
		return menuSearch.pop.close();

	const input = E('input', { 'type': 'text', 'class': 'wbf', 'autofocus': true, 'style': 'width:100%;padding-left:calc(24 * var(--s))', 'spellcheck': 'false' });
	const findIc = wb.icon('find', 's12');

	findIc.setAttribute('style', 'position:absolute;left:calc(8 * var(--s));top:50%;transform:translateY(-50%);pointer-events:none');

	const inpWrap = E('div', { 'class': 'wb-search-wrap', 'style': 'position:relative;margin:8px 8px 4px;width:calc(100% - 16px);display:flex;align-items:center' }, [ findIc, input ]);
	const list = E('div', { 'style': 'padding-bottom:8px' });
	const all = pages.search(tree);
	let hits = [], cur = 0;

	const draw = () => {
		const q = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);

		hits = all.filter((p) => q.every((w) => p.find.includes(w))).slice(0, 40);
		cur = 0;
		list.replaceChildren(...hits.map((p, i) => E('div', { 'class': 'itm' + (i ? '' : ' cur'), 'click': () => { pop.close(); open(p.path); } }, [ wb.icon(p.icon), p.text ])));

		if (!hits.length)
			list.appendChild(E('div', { 'class': 'none' }, [ tr('no item found...') ]));
	};

	input.addEventListener('input', draw);
	input.addEventListener('keydown', (ev) => {
		if (ev.key == 'ArrowDown' || ev.key == 'ArrowUp') {
			list.children[cur]?.classList.remove('cur');
			cur = wb.clamp(cur + (ev.key == 'ArrowDown' ? 1 : -1), 0, hits.length - 1);
			list.children[cur]?.classList.add('cur');
			list.children[cur]?.scrollIntoView({ block: 'nearest' });
			ev.preventDefault();
		}
		else if (ev.key == 'Enter') {
			list.children[cur]?.click();
		}
	});
	draw();

	const anchored = el.search?.isConnected;

	if (anchored)
		el.search.classList.add('on');

	el.veil.hidden = false;

	const pop = menuSearch.pop = wb.popup(Object.assign(
		anchored ? { anchor: el.search } : { x: 160, y: 48 },
		{ minWidth: 300, content: [ inpWrap, E('div', { 'style': 'padding:0 8px 4px;color:var(--poplight)' }, [ tr('Results:') ]), list ], onclose: () => { menuSearch.pop = null; el.veil.hidden = true; } }
	));
}

/* ---------------------------------------------------------- opened windows */

function windowList(hidden, dir) {
	if (switcher) {
		if (dir)
			switcher.move(dir);
		else
			switcher.pop.close();

		return;
	}

	if (!apps.length)
		return;

	const order = apps.slice().reverse(), box = E('div', { 'class': 'wbov-list' }), list = E('div', { 'style': 'padding:4px 0' });
	let cur = 0;

	const peek = (i) => {
		cur = i;
		[].forEach.call(list.children, (n, k) => n.classList.toggle('cur', k == i));
		apps.forEach((a) => a.z(a === order[i] ? 1000 : 10 + apps.indexOf(a) * 2));
	};
	const draw = () => {
		list.replaceChildren(...order.map((a, i) => {
			const t = E('span', { 'class': 'tx' }, [ E('b', {}, [ a.r.title ]), a.r.obj || a.r.tabs.length > 1 ? E('span', { 'class': 'on' }, [ a.r.obj || a.r.tabs[a.r.tab]?.text || '' ]) : '' ]);
			const go = wb.btn({ icon: a.r.icon, icls: 'two', cls: 'flat go', click: () => { self.pop.close(); raise(a); } });

			go.classList.remove('ico');
			go.appendChild(t);

			const x = wb.btn({ icon: 'close', cls: 'flat x', title: tr('Close'), click: async () => {
				await a.close();

				if (!apps.includes(a))
					order.splice(order.indexOf(a), 1);

				order.length ? draw() : self.pop.close();
			} });

			return E('div', { 'class': 'row', 'pointerenter': () => peek(i) }, [ go, x ]);
		}));
	};

	draw();
	box.append(list, E('div', { 'class': 'hl' }), E('div', { 'style': 'padding:6px 10px 10px' }, [ wb.btn({ icon: 'close', text: tr('Close All'), cls: 'p6', click: () => { self.pop.close(); closeAll(); } }) ]));

	const self = switcher = {
		keyed: hidden,
		move(d) { peek((cur + d + order.length) % order.length); },
		commit() { const a = order[cur]; self.pop.close(); a && raise(a); },
		pop: wb.popup(Object.assign(el.wins?.isConnected ? { anchor: el.wins } : { x: 160, y: 48 }, { content: box, onclose: () => {
			switcher = null;
			el.veil.hidden = true;

			const f = active;

			active = null;
			f && raise(f);
		} }))
	};

	if (hidden) {
		/* quick Alt+S taps switch without flashing the list */
		self.pop.el.style.visibility = 'hidden';
		setTimeout(() => { if (switcher === self) { self.pop.el.style.visibility = ''; el.veil.hidden = false; } }, 70);
		peek(0);
		self.move(dir);
	}
	else {
		el.veil.hidden = false;
		peek(0);
	}
}

/* ------------------------------------------------------------------ changes */

function setPending(n) {
	pending = n;
	el.changes.hidden = !n;
	el.changes.querySelector('.tx').textContent = tr('%d unsaved changes').replace('%d', n);
}

function setUpdates(n) {
	el.update.hidden = !n;
	el.update.querySelector('.tx').textContent = tr('Updates') + ' (' + n + ')';
}

function refreshChanges() {
	return callChanges().then((c) => {
		if (ui.changes)
			ui.changes.changes = c;
		setPending(Object.keys(c || {}).reduce((n, k) => n + c[k].length, 0));

		return c || {};
	}).catch(() => ({}));
}

/* LuCI pages stage their changes first, activate them right away */
async function applyStaged() {
	const c = await refreshChanges();

	if (!Object.keys(c).length)
		return;

	let luciLangChg = null;

	for (const chg of (c.luci || [])) {
		if (chg[1] == 'main' && chg[2] == 'lang') {
			if (chg[0] == 'set')
				luciLangChg = chg[3] || 'auto';
			else if (chg[0] == 'remove')
				luciLangChg = 'auto';
		}
	}

	let ok = true;

	try {
		await data.flush(Object.keys(c));
	}
	catch (e) {
		ok = false;
		event(tr('Action failed') + ': ' + nat.clean(e), 'bad');
	}

	await refreshChanges();

	if (ok && luciLangChg != null) {
		const nextWb = wb.i18n.fromLuciLang(luciLangChg);

		wb.set('lang', nextWb);
		try {
			sessionStorage.removeItem(LANG_PENDING_KEY);
			sessionStorage.setItem(LANG_SYNC_KEY, luciLangChg);
		}
		catch (e) {}
		try { ui.menu?.flushCache?.(); } catch (e) {}
		location.reload();
	}
}

function changesPopup() {
	const pop = wb.popup({ anchor: el.changes, align: 'right', content: E('div', { 'style': 'padding:8px;display:flex;flex-direction:column;gap:4px;max-width:calc(320 * var(--f))' }, [
		E('b', {}, [ tr('%d unsaved changes').replace('%d', pending) ]),
		E('span', { 'style': 'color:var(--fade)' }, [ tr('Pending changes are staged on the router but not active yet.') ]),
		E('div', { 'style': 'display:flex;gap:4px;margin-top:4px' }, [
			wb.btn({ text: tr('Apply'), cls: 'green', click: () => { pop.close(); applyStaged(); } }),
			wb.btn({ text: tr('Revert'), click: async () => { pop.close(); await L.Request.request(L.url('admin/uci/revert'), { method: 'post', query: { sid: L.env.sessionid, token: L.env.token } }); await refreshChanges(); apps.forEach((a) => a.frame && a.reload()); } }),
			wb.btn({ icon: 'newobj', cls: 'flat', title: tr('Review changes'), click: () => { pop.close(); refreshChanges().then(() => ui.changes?.displayChanges?.()); } })
		])
	]) });
}

function safePopup() {
	const s = data.safeState();

	if (!s?.active)
		return;

	const pop = wb.popup({ anchor: el.safeCnt, align: 'right', content: E('div', { 'style': 'padding:8px;display:flex;flex-direction:column;gap:6px;max-width:calc(320 * var(--f))' }, [
		E('b', {}, [ tr('Safe Mode') + ' (' + tr('%d changes').replace('%d', s.count || 0) + ')' ]),
		E('span', { 'style': 'color:var(--fade)' }, [ tr('Exit Safe Mode to keep changes permanently, or revert all changes made in this session.') ]),
		E('div', { 'style': 'display:flex;gap:4px' }, [
			wb.btn({ text: tr('Commit & Exit'), cls: 'green', click: () => { pop.close(); toggleSafe(false); } }),
			wb.btn({ text: tr('Revert All'), cls: 'red', click: async () => {
				pop.close();
				try {
					const n = await data.revertSafe();

					el.safe.set(false);
					event(tr('Safe Mode: reverted %d changes').replace('%d', n), 'ok');
				}
				catch (e) { event(tr('Action failed') + ': ' + nat.clean(e), 'bad'); }
			} })
		])
	]) });
}

function toggleSafe(on) {
	el.safe.set(on);

	if (on) {
		data.startSafe();
		event(tr('Safe Mode active'), 'ok', null, 2500);
	}
	else {
		const n = data.commitSafe();

		event(n ? tr('Safe Mode: committed %d changes').replace('%d', n) : tr('Safe Mode off'), 'ok', null, 2500);
	}
}

function syncSafe() {
	const s = data.safeState();

	el.safe.set(!!s?.active);
	el.safeCnt.hidden = !(s?.active && s.count > 0);
	el.safeCnt.textContent = s?.count || 0;
}

/* every committed change can be taken back, newest first */
function step(back) {
	const h = data.history(), e = h.list[back ? h.at - 1 : h.at];

	if (!e)
		return;

	data.step(back).then(() => event(tr(back ? 'Undone' : 'Redone') + ': ' + e.label, 'ok', null, 2500), (x) => event(tr('Action failed') + ': ' + nat.clean(x), 'bad'));
}

/* ------------------------------------------------------------------ events */

function event(text, cls, action, ms) {
	const n = E('div', { 'class': cls || '' }, [ text ]);

	if (action)
		n.append(' ', E('a', { 'href': '#', 'click': (ev) => { ev.preventDefault(); n.remove(); action.click(); } }, [ action.text ]));

	const x = wb.btn({ icon: 'close', icls: 'white', cls: 'flat', title: tr('Close'), click: () => n.remove() });

	n.appendChild(x);
	el.ev.appendChild(n);

	if (!action) {
		let over = false;

		n.addEventListener('pointerenter', () => over = true);
		n.addEventListener('pointerleave', () => { over = false; setTimeout(() => over || n.remove(), 1500); });
		setTimeout(() => over || n.remove(), ms || (cls == 'bad' ? 8000 : 4000));
	}
	else {
		setTimeout(() => n.matches(':hover') || n.remove(), 12000);
	}
}

/* ---------------------------------------------------------- resource panel */

let fails = 0, clock = null, rec = null, resButtons = [];

const RES_ITEMS = [
	[ 'id', 'Router' ], [ 'model', 'Board Name' ], [ 'mem', 'Memory' ], [ 'hdd', 'HDD Free' ],
	[ 'cpu', 'CPU' ], [ 'temp', 'Temperature' ], [ 'up', 'Uptime' ], [ 'time', 'Date' ]
];

const LEGACY_DASH_DEFAULTS = { time: true, date: true, cpu: true, mem: true, up: true, hdd: false, temp: false };

const LEGACY_DASH_ITEMS = [
	[ 'time', 'Add Time' ], [ 'date', 'Add Date' ], [ 'cpu', 'Add CPU' ],
	[ 'mem', 'Add Memory' ], [ 'up', 'Add Uptime' ], [ 'hdd', 'Add HDD' ], [ 'temp', 'Add Temperature' ]
];

function legacyDashState() {
	return Object.assign({}, LEGACY_DASH_DEFAULTS, wb.store('legacy.dash') || {});
}

function toggleLegacyDash(k) {
	const next = legacyDashState();

	next[k] = !next[k];
	wb.store('legacy.dash', next);
	syncResItems();
}

function updateLedMeter() {
	if (!el.ledFill)
		return;

	let bps = 0;

	for (const k in data.rates) {
		if (k == 'lo')
			continue;

		const r = data.rates[k];

		if (r)
			bps += (r.tx || 0) + (r.rx || 0);
	}

	const pct = bps > 0 ? wb.clamp(Math.round(Math.log10(Math.max(1, bps / 100)) / 7 * 100), 6, 100) : 0;

	el.ledFill.style.height = pct + '%';
	el.ledMeter.title = tr('Traffic') + ': ' + data.fmt.bps(bps);
}

function resources() {
	if (wb.legacy) {
		const dashItem = (key, label, path, cls) => {
			const val = E('span', { 'class': 'tx' });
			const box = E('span', { 'class': 'val wb-dash-val' }, [ val ]);
			const w = E('span', { 'class': 'wb-dash-item ' + (cls || ''), 'data-rk': key, 'click': () => open(path) }, [
				label ? E('span', { 'class': 'lbl' }, [ tr(label) + ':' ]) : '',
				box
			]);

			wb.tip(w, () => [ E('b', {}, [ tr(label || 'Router') ]), w.full || val.textContent ]);
			w.set = (t, full) => { if (val.textContent != t) val.textContent = t; w.full = full; };
			el.dash.appendChild(w);

			return w;
		};

		el.rid = E('span', { 'hidden': true });
		el.rid.set = () => {};
		el.rmodel = E('span', { 'class': 'sel', 'data-rk': 'model', 'hidden': true });
		el.rcpu = dashItem('cpu', 'CPU', '@processes', 'cpu');
		el.rmem = dashItem('mem', 'Memory', '@resources');
		el.rhdd = dashItem('hdd', 'HDD', '@disks');
		el.rtemp = dashItem('temp', 'Temp', '@health');
		el.rtemp.hidden = true;
		el.rup = dashItem('up', 'Uptime', '@resources');
		el.rtime = dashItem('time', 'Time', '@clock');
		el.rdate = dashItem('date', 'Date', '@clock');

		el.dash.addEventListener('contextmenu', (ev) => {
			ev.preventDefault();
			const ld = legacyDashState();

			wb.menu(ev.clientX, ev.clientY, LEGACY_DASH_ITEMS.map(([ k, lbl ]) => ({
				text: (ld[k] ? '✓ ' : '   ') + tr(lbl),
				click: () => toggleLegacyDash(k)
			})));
		});

		return;
	}

	const item = (key, icon, name, path, cls) => {
		const b = wb.btn({ icon, text: '', icls: 'two', cls: 'flat ' + (cls || ''), click: () => open(path) });

		b.dataset.rk = key;
		wb.tip(b, () => [ E('b', {}, [ tr(name) || name ]), b.full || b.querySelector('.tx').textContent ], true);
		el.res.appendChild(b);
		b.set = (t, full) => { if (b.querySelector('.tx').textContent != t) b.querySelector('.tx').textContent = t; b.full = full; b.style.minWidth = Math.max(parseFloat(b.style.minWidth) || 0, b.offsetWidth) + 'px'; };
		resButtons.push(b);

		return b;
	};

	el.rid = item('id', 'router', 'Router', '@identity', 'id');
	el.rmodel = E('span', { 'class': 'sel', 'data-rk': 'model' });
	el.res.appendChild(el.rmodel);
	el.rmem = item('mem', 'memory', 'Memory Free/Used/Total:', '@resources');
	el.rhdd = item('hdd', 'hdd', 'Free HDD Space:', '@disks');
	el.rcpu = item('cpu', 'cpu', 'CPU:', '@processes');
	el.rtemp = item('temp', 'temp', 'Temperature:', '@health');
	el.rtemp.hidden = true;
	el.rup = item('up', 'uptime', 'Uptime:', '@resources');
	el.rtime = item('time', 'time', 'Date:', '@clock');

	el.res.addEventListener('contextmenu', (ev) => {
		ev.preventDefault();
		const ri = wb.settings.resItems || {};

		wb.menu(ev.clientX, ev.clientY, RES_ITEMS.map(([ k, lbl ]) => ({
			text: (ri[k] !== false ? '✓ ' : '   ') + tr(lbl),
			click: () => { const next = Object.assign({}, ri, { [k]: ri[k] === false }); wb.set('resItems', next); }
		})));
	});
}

function syncResItems() {
	if (wb.legacy) {
		const ld = legacyDashState();

		[ el.rcpu, el.rmem, el.rhdd, el.rup, el.rtime, el.rdate ].forEach((n) => {
			if (n) n.hidden = !ld[n.dataset.rk];
		});

		if (el.rtemp)
			el.rtemp.hidden = !ld.temp || !el.hasTemp;

		return;
	}

	const ri = wb.settings.resItems || {};

	[ el.rid, el.rmodel, el.rmem, el.rhdd, el.rcpu, el.rup, el.rtime, el.rdate ].forEach((n) => {
		if (n) n.hidden = ri[n.dataset.rk] === false;
	});

	if (el.rtemp)
		el.rtemp.hidden = ri.temp === false || !el.hasTemp;
}

const p2 = (n) => String(n).padStart(2, '0');
const mib = (n) => '%.1f MiB'.format(n / 1048576);

function showClock() {
	if (!clock)
		return;

	/* no answer for a while: stop pretending that everything is live */
	if (data.stalled('info') > 5000)
		offline(true);

	if (rec)
		return;

	const t = (Date.now() - clock.at) / 1000, d = new Date((clock.time + t) * 1000), u = Math.floor(clock.up + t);

	if (wb.legacy) {
		el.rtime.set('%s:%s:%s'.format(p2(d.getUTCHours()), p2(d.getUTCMinutes()), p2(d.getUTCSeconds())));
		el.rdate?.set('%d-%s-%s'.format(d.getUTCFullYear(), p2(d.getUTCMonth() + 1), p2(d.getUTCDate())));
	}
	else {
		el.rtime.set('%d-%s-%s %s:%s:%s'.format(d.getUTCFullYear(), p2(d.getUTCMonth() + 1), p2(d.getUTCDate()), p2(d.getUTCHours()), p2(d.getUTCMinutes()), p2(d.getUTCSeconds())));
	}

	el.rup.set('%dd %s:%s:%s'.format(Math.floor(u / 86400), p2(Math.floor(u / 3600) % 24), p2(Math.floor(u / 60) % 60), p2(u % 60)));
}

function showRes() {
	const err = data.error('info'), i = data.get('info'), stat = data.get('stat'), sens = data.get('sensors');

	if (err) {
		/* the router answers but rejects the session */
		if (data.code(err) == 6 || /denied|expired/i.test(err.message))
			return expired();

		if (++fails >= 3)
			offline(true);

		return;
	}

	fails = 0;
	offline(false);

	const m = i.memory, free = m.available || (m.free + (m.buffered || 0) + (m.cached || 0));
	const memFull = '%s/%s/%s'.format(mib(free), mib(m.total - free), mib(m.total));

	clock = { time: i.localtime, up: i.uptime, at: Date.now() };
	showClock();
	el.rmem.set(wb.legacy ? mib(free) : memFull, memFull);

	if (i.root && i.root.total) {
		const hf = (i.root.avail ?? i.root.free ?? 0) * 1024, ht = i.root.total * 1024;
		const hddFull = data.fmt.bytes(hf) + '/' + data.fmt.bytes(ht);

		el.rhdd.set(wb.legacy ? data.fmt.bytes(hf) : hddFull, hddFull);
	}

	el.rcpu.set(stat ? stat.load + '%' : (i.load[0] / 65536).toFixed(2), i.load.map((x) => (x / 65536).toFixed(2)).join(', '));

	if (sens?.maxTemp != null) {
		el.hasTemp = true;
		el.rtemp.set(sens.maxTemp.toFixed(1) + ' °C', sens.list.filter((x) => x.kind == 'temperature').map((x) => x.name + ': ' + x.value).join('\n'));
		syncResItems();
	}
}

/* back to the login page; the workspace is restored after signing in again */
let leaving = false;

function expired() {
	if (!leaving) {
		leaving = true;
		save();
		location.reload();
	}
}

Object.getPrototypeOf(L).notifySessionExpiry = expired;

/* ReconnectView */

function offline(on) {
	if (!on) {
		if (rec) {
			clearInterval(rec.timer);
			rec.el.remove();
			rec = null;
			refreshChanges();
			apps.forEach((a) => a.reload?.());
		}

		return;
	}

	if (rec || document.body.classList.contains('modal-overlay-active'))
		return;

	let left = 5, busy = false;
	const st = E('div', { 'class': 's' }), n = E('div', { 'class': 'n' });
	const go = async () => {
		if (busy)
			return;

		busy = true;
		n.textContent = tr('Reconnecting...');

		if (await data.probe())
			return offline(false);

		busy = false;
		left = 5;
	};
	const tick = () => {
		const back = Math.ceil((data.restoring() - Date.now()) / 1000);

		st.textContent = back > 0 ? tr('Safe Mode: the previous configuration returns in %d sec.').replace('%d', back) : '';

		if (busy)
			return;

		n.textContent = tr('Reconnecting in %d sec.').replace('%d', left);

		if (left-- <= 0)
			go();
	};

	rec = {
		el: E('div', { 'class': 'wbov', 'style': 'background:var(--body)' }, [ E('div', { 'class': 'wbrec' }, [
			wb.icon('logout'), E('div', { 'class': 'h' }, [ tr('Connection lost!') + ' (' + location.hostname + ')' ]), st, n,
			E('div', { 'style': 'display:flex;gap:6px' }, [
				wb.btn({ text: tr('Try Now'), cls: 'accent w64', click: go }),
				wb.btn({ text: tr('Close'), cls: 'w64', click: () => { location.href = L.url('admin/logout'); } })
			])
		]) ]),
		timer: setInterval(tick, 1000)
	};
	tick();
	document.body.appendChild(rec.el);
}

/* ---------------------------------------------------------------- settings */

const LANG_SYNC_KEY = 'winbox.lang.synced';
const LANG_PENDING_KEY = 'winbox.lang.pending';
const normUciLang = (s) => String(s || '').trim().toLowerCase().replace(/-/g, '_');

let langSyncing = null;

async function syncLuciLang(wbLangCode, { reload = false, fresh = false } = {}) {
	if (langSyncing)
		return langSyncing;

	langSyncing = (async () => {
		let synced = false;

		try { sessionStorage.removeItem(LANG_PENDING_KEY); } catch (e) {}

		try {
			await (fresh ? data.refresh('uci:luci') : data.load('uci:luci'));

			const mainSec = data.section('luci', 'main');

			if (mainSec) {
				const installedLangs = data.section('luci', 'languages') || {};
				const currentNorm = normUciLang(mainSec.lang || 'auto') || 'auto';
				const wantLuci = wb.i18n.toLuciLang(wbLangCode, installedLangs);
				const wantNorm = normUciLang(wantLuci) || 'auto';

				if (currentNorm !== wantNorm) {
					await data.ubus.uciSet('luci', 'main', { lang: wantLuci });

					try {
						await data.ubus.uciApply(0, false);
					}
					catch (e) {
						if (data.code(e) != 5)
							throw e;
					}

					synced = true;

					if (!reload)
						await data.refresh('uci:luci').catch(() => {});
				}

				try { sessionStorage.setItem(LANG_SYNC_KEY, wantLuci); } catch (e) {}
			}
		}
		catch (e) {}

		if (synced || reload) {
			try { ui.menu?.flushCache?.(); } catch (e) {}
		}

		if (reload)
			location.reload();

		return synced;
	})().finally(() => { langSyncing = null; });

	return langSyncing;
}

async function checkBootLangSync() {
	const wbLang = wb.settings.lang || 'auto';
	let pendingLang = null;

	try {
		pendingLang = sessionStorage.getItem(LANG_PENDING_KEY);
		if (pendingLang != null)
			sessionStorage.removeItem(LANG_PENDING_KEY);
	}
	catch (e) {}

	if (wbLang == 'auto' && pendingLang == null) {
		try { sessionStorage.removeItem(LANG_SYNC_KEY); } catch (e) {}

		return false;
	}

	try {
		await data.load('uci:luci');

		const mainSec = data.section('luci', 'main');

		if (!mainSec)
			return false;

		const installedLangs = data.section('luci', 'languages') || {};
		const targetWb = wbLang != 'auto' ? wbLang : pendingLang;
		const wantLuci = wb.i18n.toLuciLang(targetWb, installedLangs);
		const wantNorm = normUciLang(wantLuci) || 'auto';
		const currentNorm = normUciLang(mainSec.lang || 'auto') || 'auto';
		const docNorm = normUciLang(document.documentElement.lang || '');
		const docMatches = !docNorm || wantNorm == 'auto' || docNorm === wantNorm || (wantNorm == 'en' && docNorm.startsWith('en_'));

		if (currentNorm === wantNorm && docMatches) {
			try { sessionStorage.removeItem(LANG_SYNC_KEY); } catch (e) {}

			return false;
		}

		let prevGuard = null;

		try { prevGuard = sessionStorage.getItem(LANG_SYNC_KEY); } catch (e) {}

		if (prevGuard === wantLuci)
			return false;

		try {
			sessionStorage.setItem(LANG_SYNC_KEY, wantLuci);
		}
		catch (e) {
			return false;
		}

		if (currentNorm !== wantNorm) {
			await data.ubus.uciSet('luci', 'main', { lang: wantLuci });

			try {
				await data.ubus.uciApply(0, false);
			}
			catch (e) {
				if (data.code(e) != 5)
					throw e;
			}
		}

		try { ui.menu?.flushCache?.(); } catch (e) {}

		/* Keep saved workspace intact if reloading before restore() has populated apps */
		restoring = true;
		location.reload();

		return true;
	}
	catch (e) {
		return false;
	}
}

function settingsPopup() {
	const S = wb.settings, h = (t) => E('div', { 'class': 'h' }, [ tr(t) ]), m = (t) => E('span', { 'class': 'm' }, [ tr(t) ]);
	const sw = (key, title, text) => [ h(title), E('div', { 'class': 'r' }, [ wb.toggle('', S[key], (v) => wb.set(key, v)), m(text) ]) ];
	const reset = (key, sync) => wb.btn({ icon: 'reset', cls: 'flat edge', title: tr('Reset'), click: () => { wb.set(key, wb.defaults[key]); sync(); } });
	const num = (key, min, max, width) => {
		const i = E('input', { 'type': 'text', 'class': 'wbf', 'inputmode': 'numeric', 'style': width ? 'width:calc(%d * var(--f));text-align:center'.format(width) : null });

		i.value = S[key];
		i.addEventListener('input', () => { const v = parseInt(i.value, 10), ok = /^-?\d+$/.test(i.value) && v >= min && v <= max; i.classList.toggle('err', !ok); ok && wb.set(key, v); i.oth?.(); });

		return i;
	};
	const row = (title, key, min, max, step, fmt) => {
		const s = wb.slider(min, max, step, S[key], (v) => { wb.set(key, v); n.value !== undefined ? n.value = fmt ? fmt(v) : v : 0; });
		const n = fmt ? E('span', { 'style': 'text-align:center' }, [ fmt(S[key]) ]) : num(key, min, max);
		const sync = () => { s.set(wb.settings[key]); fmt ? n.textContent = fmt(wb.settings[key]) : n.value = wb.settings[key]; };

		if (fmt)
			s.addEventListener('input', () => n.textContent = fmt(+s.value));
		else
			n.oth = () => s.set(wb.settings[key]);

		return [ E('span', {}, [ tr(title) ]), s, n, reset(key, sync) ];
	};
	const rh = num('tableRowPadding', 0, 20, 40);
	const font = wb.combo({ width: 150, value: S.fontName, editable: true, items: [ 'Inter', 'system-ui', 'Segoe UI', 'Roboto', 'Noto Sans', 'Microsoft YaHei UI', 'PingFang SC' ].map((f) => ({ value: f, text: f })), onchange: (v) => wb.set('fontName', v.trim() || 'Inter') });
	const langItems = [ { value: 'auto', text: tr('Auto') } ].concat(wb.i18n.locales().map((l) => ({ value: l.code, text: l.nativeName, desc: l.code })));
	const langSel = wb.combo({ width: 170, value: S.lang || 'auto', items: langItems, onchange: async (v) => {
		el.setpop?.close?.();
		wb.set('lang', v);
		await syncLuciLang(v, { reload: true, fresh: true });
	} });

	el.setpop = wb.popup({ x: innerWidth, y: 6, cls: 'form', content: E('div', { 'class': 'wbset' }, [
		E('div', { 'class': 'sh' }, [ tr('Table & forms') ]),
		E('div', { 'class': 'bd' }, [
			...sw('hidePasswords', 'Hide password', 'Replace characters with asterisk.'),
			h('Inline comments'), wb.radio([ tr('Above row'), tr('Column') ], S.inlineComments ? 1 : 0, (i) => wb.set('inlineComments', !!i)),
			h('Table tools position'), wb.radio([ tr('Right panel'), tr('Toolbar') ], S.tableToolsInToolbar ? 1 : 0, (i) => wb.set('tableToolsInToolbar', i)),
			...sw('hasTableColumnSeparator', 'Table column separator', 'Add border between table columns.'),
			...sw('confirmTableRemove', 'Confirm item removal', 'Ask for confirmation before removing items from tables.'),
			...sw('confirmCloseDirty', 'Confirm closing modified windows', 'Ask before discarding unsaved edits when closing a window.'),
			h('Table row height'), E('div', {}, [ m("Adjust row's vertical padding.") ]),
			E('div', { 'class': 'r', 'style': 'margin-top:4px' }, [ rh, reset('tableRowPadding', () => { rh.value = wb.settings.tableRowPadding; }) ])
		]),
		E('div', { 'class': 'sh' }, [ tr('Display & panels') ]),
		E('div', { 'class': 'bd' }, [
			h('Theme'), wb.radio([ tr('Auto'), tr('Dark'), tr('Light') ], S.themeMode, (i) => wb.set('themeMode', i)),
			...sw('menuCollapsed', 'Collapse main menu', 'Show icons only in the left navigation bar.'),
			...sw('resourcePanel', 'Resource panel', 'Router status information in footer.')
		]),
		E('div', { 'class': 'sh' }, [ tr('User interface') ]),
		E('div', { 'class': 'bd' }, [
			h('Language'),
			E('div', { 'class': 'r', 'style': 'margin-top:4px;flex-wrap:wrap' }, [
				langSel,
				wb.btn({ icon: 'import', cls: 'flat edge', title: tr('Load language pack'), click: async () => {
					const f = await wb.pickFile('.json');

					if (!f) return;
					try {
						const c = wb.i18n.importPack(JSON.parse(await f.text()));

						el.setpop?.close?.();
						wb.set('lang', c);
						await syncLuciLang(c, { reload: true, fresh: true });
					}
					catch (e) { event(tr('Action failed') + ': ' + nat.clean(e), 'bad'); }
				} }),
				wb.btn({ icon: 'export', cls: 'flat edge', title: tr('Export language template'), click: () => {
					const tpl = wb.i18n.exportTemplate();

					wb.downloadText('winbox-lang-' + tpl.code + '.json', JSON.stringify(tpl, null, 2), 'application/json');
				} })
			]),
			h('GUI font'), E('div', {}, [ m('Font used in interface') ]),
			E('div', { 'class': 'r', 'style': 'margin-top:4px' }, [ font, reset('fontName', () => font.set('Inter')) ]),
			E('div', { 'class': 'g4' }, [].concat(row('Regular', 'fontWeight', 300, 600, 10), row('Bold', 'accFontWeightDiff', -100, 300, 10), row('Spacing', 'letterSpacing', -1, 1, .05, (v) => (+v).toFixed(2)))),
			h('GUI scaling'), wb.btn({ text: tr('Open settings'), click: () => { el.setpop.close(); scalePopup(); } }),
			E('div', { 'class': 'r', 'style': 'margin-top:12px' }, [
				wb.btn({ icon: 'export', text: tr('Export'), click: () => wb.downloadText('winbox-settings.json', JSON.stringify(wb.settings, null, 2), 'application/json') }),
				wb.btn({ icon: 'import', text: tr('Import'), click: async () => {
					const f = await wb.pickFile('.json');

					if (!f) return;
					try {
						const prevLang = wb.settings.lang || 'auto';

						wb.importSettings(JSON.parse(await f.text()));
						el.setpop.close();

						if ((wb.settings.lang || 'auto') != prevLang)
							await syncLuciLang(wb.settings.lang || 'auto', { reload: true, fresh: true });
						else
							event(tr('Settings imported'), 'ok');
					}
					catch (e) { event(tr('Action failed'), 'bad'); }
				} }),
				wb.btn({ icon: 'reset', text: tr('Reset'), click: async () => {
					const prevLang = wb.settings.lang || 'auto';

					wb.resetSettings();
					el.setpop.close();

					if ((wb.settings.lang || 'auto') != prevLang)
						await syncLuciLang(wb.settings.lang || 'auto', { reload: true, fresh: true });
				} })
			])
		])
	]) });
}

function scalePopup() {
	const pct = (v) => Math.round(v / 12 * 100) + '%', S = wb.settings;
	const rows = [ [ 'Global zoom' ], [ 'UI size', 'uiSize' ], [ 'Spacing', 'spacingSize' ] ].map(([ t, key ]) => {
		const val = E('span', {}, [ pct(key ? S[key] : S.uiSize) ]);
		const s = wb.slider(8, 30, 1, key ? S[key] : S.uiSize, (v) => {
			key ? wb.set(key, v) : (wb.set('uiSize', v), wb.set('spacingSize', v));
			sync();
		});

		s.style.width = '200px';

		return { s, val, key, row: [ E('b', {}, [ tr(t) ]), s, val ] };
	});
	const sync = () => {
		const same = wb.settings.uiSize == wb.settings.spacingSize;

		rows.forEach((r) => {
			const v = wb.settings[r.key || 'uiSize'];

			r.s.set(v);
			r.val.textContent = pct(v);
			r.s.classList.toggle('dim', !!r.key == same);
		});
	};

	sync();
	wb.popup({ x: innerWidth - 400, y: innerHeight - 160, flip: false, content: E('div', { 'style': 'display:grid;grid-template-columns:auto 200px 40px;gap:10px;padding:16px;align-items:center' }, [].concat(...rows.map((r) => r.row))) });
}

function shortcutsPopup() {
	const g = E('div', { 'class': 'wbkeys' });
	const group = (t) => g.appendChild(E('div', { 'class': 'gh' }, [ tr(t) ]));
	const key = (t, ...k) => { t && g.appendChild(E('div', { 'class': 'ln' })); g.append(E('span', { 'class': 'm', 'style': 'color:var(--fade)' }, [ t ? tr(t) : '' ]), E('span', { 'style': 'text-align:right' }, k.map((x) => E('kbd', {}, [ x ])))); };

	group('Application');
	key('Zoom in', 'Ctrl', '+'); key('Zoom out', 'Ctrl', '-'); key('Zoom reset', 'Ctrl', '0'); key('', 'Ctrl', tr('Wheel')); key('Toggle fullscreen', 'F11'); key('Collapse main menu', 'Alt', 'M');
	group('Workspace');
	key('Menu search', 'Alt', 'F'); key('Undo', 'Ctrl', 'Z'); key('Redo', 'Ctrl', 'Shift', 'Z'); key('', 'Ctrl', 'Y');
	key('Close active window', 'Alt', 'W'); key('', 'Esc'); key('', 'Ctrl', 'F4');
	key('Switch active window', 'Alt', 'S'); key('Switch active window backwards', 'Alt', 'A');

	if (pages.terminal(tree))
		key('Open new terminal window', 'Alt', 'T');

	key('Next tab in active window', 'Alt', 'PgDn'); key('', 'Ctrl', 'Tab'); key('Previous tab in active window', 'Alt', 'PgUp'); key('Open multiple tabs', 'Shift', tr('Click'));
	group('Table');
	key('Find text', 'Ctrl', 'F'); key('Open row', 'Ctrl', 'Enter'); key('Select all rows', 'Ctrl', 'A'); key('Copy Row', 'Ctrl', 'C');
	key('Add new item', 'Insert'); key('', 'Ctrl', 'N'); key('Remove selected rows', 'Delete');
	key('Enable selected rows', 'Ctrl', 'E'); key('Disable selected rows', 'Ctrl', 'Shift', 'E'); key('Comment', 'Ctrl', 'M');
	key('Open current row', 'Enter'); key('Reload', 'F5'); key('Move cursor to bottom', 'End'); key('Move cursor to top', 'Home');
	key('Move cursor page down', 'Page Down'); key('Move cursor page up', 'Page Up'); key('Multi column sort', 'Shift', tr('Click'));

	wb.popup({ x: innerWidth, y: 6, cls: 'form', content: E('div', { 'class': 'wbset' }, [ E('div', { 'class': 'sh' }, [ tr('Keyboard shortcuts') ]), E('div', { 'class': 'bd' }, [ g ]) ]) });
}

function about() {
	const b = el.board || {}, link = (t, u) => E('a', { 'href': u, 'target': '_blank', 'rel': 'noopener', 'style': 'margin-right:12px' }, [ tr(t) ]);

	wb.dialog({ title: tr('About'), buttons: [ { text: tr('Close'), focus: true } ], body: E('div', { 'style': 'width:calc(440 * var(--f));max-width:100%;display:flex;flex-direction:column;gap:14px' }, [
		E('div', { 'style': 'display:flex;gap:12px;align-items:center' }, [ E('span', { 'style': 'width:64px;height:64px' }, [ mark() ]), E('div', {}, [ E('b', {}, [ 'OpenWrt WinBox' ]), E('div', {}, [ b.release?.description || '' ]), E('div', { 'style': 'color:var(--fade)' }, [ b.model || '' ]) ]) ]),
		E('div', {}, [ tr(wb.legacy ? 'A WinBox 3.43 style desktop for OpenWrt.' : 'A WinBox 4 style desktop for OpenWrt.') ]),
		E('div', {}, [ link('Documentation', 'https://openwrt.org/docs/start'), link('Forum', 'https://forum.openwrt.org/'), link('LuCI', 'https://github.com/openwrt/luci') ])
	]) });
}

/* own emblem: router waves in a rounded hexagon */
function mark() {
	const t = E('div');

	t.innerHTML = '<svg viewBox="0 0 64 64" width="100%" height="100%"><defs><linearGradient id="wbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fc0e8"/><stop offset=".5" stop-color="#1178c8"/><stop offset="1" stop-color="#152c5e"/></linearGradient></defs><path d="M28 3.300a8 8 0 0 1 8 0l18.600 10.700a8 8 0 0 1 4 6.900v22.200a8 8 0 0 1-4 6.900L36 60.700a8 8 0 0 1-8 0L9.400 50a8 8 0 0 1-4-6.900V20.900a8 8 0 0 1 4-6.900z" fill="url(#wbg)"/><g fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M17 28a21 21 0 0 1 30 0M23.500 35.500a12 12 0 0 1 17 0"/></g><circle cx="32" cy="44" r="4" fill="#fff"/></svg>';

	return t.firstChild;
}

function settingsMenu() {
	const it = (t, fn) => wb.btn({ text: tr(t), cls: 'flat left', click: () => { pop.close(); fn(); } });
	const rows = [ it('Settings', settingsPopup), it('Shortcuts', shortcutsPopup) ];

	if (hasWinboxLegacy)
		rows.push(E('div', { 'class': 'hl', 'style': 'margin:0 -4px' }), it('Switch to WinBox Legacy', () => switchWinboxEdition('winbox-legacy', 'Switch to WinBox Legacy')));

	rows.push(E('div', { 'class': 'hl', 'style': 'margin:0 -4px' }), it('About', about), it('Quit', logout));

	const pop = wb.popup({ anchor: el.set, align: 'right', minWidth: 150, content: E('div', { 'style': 'display:flex;flex-direction:column;gap:4px;padding:4px' }, rows) });
}

async function logout() {
	if (await wb.dialog({ body: E('span', {}, [ tr('Do you really want to disconnect?') ]) }))
		location.href = L.url('admin/logout');
}

/* --------------------------------------------------------------- shortcuts */

function zoom(d) {
	const v = d ? (k) => wb.clamp(wb.settings[k] + d, 8, 30) : (k) => wb.defaults[k];

	wb.set('uiSize', v('uiSize'));
	wb.set('spacingSize', v('spacingSize'));
}

const tabStep = (d) => active && (active instanceof App ? active.win.selectNext(d) : active.next(d));

function shortcut(ev) {
	const k = ev.key.toLowerCase(), ctrl = ev.ctrlKey || ev.metaKey;

	if (ev.altKey && !ctrl) {
		if (k == 'f') return menuSearch(), true;
		if (k == 'm') return wb.set('menuCollapsed', !wb.settings.menuCollapsed), true;
		if (k == 'w') return active?.close(), true;
		if (k == 's' || k == 'a') return windowList(!switcher, k == 's' ? 1 : -1), true;
		if (k == 't') { const t = pages.terminal(tree); return t && open(t, { fresh: true }), !!t; }
		if (k == 'pagedown' || k == 'pageup') return tabStep(k == 'pagedown' ? 1 : -1), true;
	}

	if (ctrl && !ev.altKey) {
		if (k == 'z' && !ev.target.closest?.('input, textarea')) return step(!ev.shiftKey), true;
		if (k == 'y' && !ev.target.closest?.('input, textarea')) return step(false), true;
		if (k == '=' || k == '+') return zoom(1), true;
		if (k == '-') return zoom(-1), true;
		if (k == '0') return zoom(0), true;
		if (k == 'f4') return active?.close(), true;
		if (k == 'tab') return tabStep(ev.shiftKey ? -1 : 1), true;
	}

	if (k == 'f5' && !ctrl) return active instanceof TermWin ? false : (active?.reload(), !!active);
	if (k == 'escape' && !document.body.classList.contains('modal-overlay-active')) return active instanceof TermWin ? false : (active?.close(), true);

	return false;
}

function keyup(ev) {
	if (ev.key == 'Alt' && switcher?.keyed)
		switcher.commit();
}

/* -------------------------------------------------------- legacy chrome */

let hasWinbox4 = false, hasWinboxLegacy = false;

function probeSiblingThemes() {
	data.load('uci:luci').then(() => {
		const themes = data.section('luci', 'themes') || {};
		const vals = Object.values(themes).map((v) => String(v || ''));

		hasWinbox4 = vals.some((v) => /\/winbox\/?$/.test(v));
		hasWinboxLegacy = vals.some((v) => /\/winbox-legacy\/?$/.test(v));
	}).catch(() => {});
}

async function switchWinboxEdition(dir, label) {
	const base = (L.env.resource || '/luci-static/resources').replace(/\/resources\/?$/, '');
	const media = base + '/' + dir;

	try {
		await data.ubus.uciSet('luci', 'main', { mediaurlbase: media });

		try {
			await data.ubus.uciApply(0, false);
		}
		catch (e) {
			if (data.code(e) != 5)
				throw e;
		}

		try { ui.menu?.flushCache?.(); } catch (e) {}
		location.reload();
	}
	catch (e) {
		event(tr('Action failed') + ': ' + nat.clean(e), 'bad');
	}
}

function buildLegacyMenubar() {
	let activeMenu = null;

	const closeBar = () => {
		if (activeMenu) {
			const prev = activeMenu;

			activeMenu = null;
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
			click: async () => { wb.set('lang', l.code); await syncLuciLang(l.code, { reload: true, fresh: true }); }
		})));
	};

	const itemsFor = (kind, btn) => {
		if (kind == 'session') {
			const list = [
				{ text: tr('New'), click: () => closeAll().then(() => setWorkspace('<none>', true)) },
				{ text: tr('Save'), click: () => {
					if (workspace[0] == '<')
						return newWorkspace();

					const l = wb.store('wslist') || {};

					l[workspace] = snapshot();
					wb.store('wslist', l);
					event(tr('Workspace') + ': ' + workspace, 'ok');
				} },
				{ text: tr('Save As...'), click: newWorkspace },
				{ text: tr('Rename...'), enabled: workspace[0] != '<', click: () => renameWorkspace(workspace) },
				{ text: tr('Export'), click: exportWorkspace },
				{ text: tr('Import'), click: importWorkspace },
				'-',
				{ text: tr('Close All Windows'), enabled: apps.length > 0, click: closeAll }
			];

			if (hasWinbox4)
				list.push('-', { text: tr('Switch to WinBox 4'), click: () => switchWinboxEdition('winbox', 'Switch to WinBox 4') });

			list.push('-', { text: tr('Disconnect'), click: logout }, { text: tr('Exit'), click: logout });

			return list;
		}

		if (kind == 'settings') {
			const S = wb.settings;

			return [
				{ text: (S.inlineComments ? '✓ ' : '   ') + tr('Inline Comments'), click: () => wb.set('inlineComments', !S.inlineComments) },
				{ text: (S.hidePasswords ? '✓ ' : '   ') + tr('Hide passwords'), click: () => wb.set('hidePasswords', !S.hidePasswords) },
				{ text: (S.confirmTableRemove ? '✓ ' : '   ') + tr('Confirm Item Removal'), click: () => wb.set('confirmTableRemove', !S.confirmTableRemove) },
				{ text: (S.confirmCloseDirty ? '✓ ' : '   ') + tr('Confirm Close Modified'), click: () => wb.set('confirmCloseDirty', !S.confirmCloseDirty) },
				'-',
				{ text: tr('Language') + ' ▸', click: () => openLangMenu(btn) },
				'-',
				{ text: tr('Zoom In'), shortcut: 'Ctrl+=', click: () => zoom(1) },
				{ text: tr('Zoom Out'), shortcut: 'Ctrl+-', click: () => zoom(-1) },
				{ text: tr('Zoom Reset'), shortcut: 'Ctrl+0', click: () => zoom(0) },
				'-',
				{ text: tr('Keyboard Shortcuts'), click: shortcutsPopup },
				{ text: tr('About'), click: about }
			];
		}

		const ld = legacyDashState();

		return LEGACY_DASH_ITEMS.map(([ k, lbl ]) => ({
			text: (ld[k] ? '✓ ' : '   ') + tr(lbl),
			click: () => toggleLegacyDash(k)
		}));
	};

	const openMenu = (kind, btn) => {
		if (activeMenu?.kind == kind && activeMenu.pop.opened)
			return closeBar();

		closeBar();
		btn.classList.add('on');

		const r = btn.getBoundingClientRect();
		const pop = wb.menu(r.left, r.bottom, itemsFor(kind, btn));
		const origClose = pop.close.bind(pop);

		pop.close = () => {
			origClose();
			btn.classList.remove('on');
			if (activeMenu?.pop === pop)
				activeMenu = null;
		};
		activeMenu = { kind, btn, pop };
	};

	const mk = (kind, label) => {
		const btn = E('button', { 'type': 'button', 'class': 'mb' }, [ tr(label) ]);

		btn.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); openMenu(kind, btn); });
		btn.addEventListener('pointerenter', () => {
			if (activeMenu?.pop?.opened && activeMenu.kind != kind)
				openMenu(kind, btn);
		});

		return btn;
	};

	return E('div', { 'class': 'wb-mbar' }, [
		mk('session', 'Session'),
		mk('settings', 'Settings'),
		mk('dashboard', 'Dashboard')
	]);
}

/* ----------------------------------------------------------- addon loader */

async function loadAddons() {
	const found = new Set();

	await Promise.all([
		fetch(L.resource('winbox/addons.json'), { cache: 'no-cache' })
			.then((r) => r.ok ? r.json() : [])
			.then((arr) => {
				if (Array.isArray(arr))
					arr.forEach((n) => {
						const name = String(n || '').replace(/\.js$/i, '').trim();

						if (/^[\w-]+$/.test(name))
							found.add(name);
					});
			})
			.catch(() => {}),
		data.ubus.fileList('/www/luci-static/resources/winbox/addons')
			.then((res) => {
				const entries = Array.isArray(res) ? res : (res?.entries || []);

				entries.forEach((e) => {
					if (e && e.type != 'directory' && typeof(e.name) == 'string' && /\.js$/i.test(e.name)) {
						const name = e.name.replace(/\.js$/i, '');

						if (/^[\w-]+$/.test(name))
							found.add(name);
					}
				});
			})
			.catch(() => {})
	]);

	const names = Array.from(found).sort();
	const results = await Promise.allSettled(names.map((n) => L.require('winbox.addons.' + n)));
	const loaded = [];

	results.forEach((r, i) => {
		if (r.status == 'fulfilled')
			loaded.push(names[i]);
	});

	if (window.WB)
		window.WB.addons = { loaded };

	return loaded;
}

/* ------------------------------------------------------------------- build */

function build() {
	const b = wb.btn, vl = () => E('span', { 'class': 'vl' });

	el.ev = E('div', { 'class': 'wbev' });
	el.veil = E('div', { 'class': 'veil', 'hidden': true, 'style': 'z-index:999' });
	el.mdi = E('main', { 'id': 'wb-mdi' }, [ el.veil, el.ev ]);
	el.menu = E('nav', { 'id': 'wb-menu' });
	el.res = E('footer', { 'id': 'wb-res' });
	el.dim = E('div', { 'id': 'wb-dim' }, [ E('div'), E('div'), E('div') ]);
	el.logo = E('a', { 'id': 'wb-logo', 'href': L.url(), 'click': (ev) => { ev.preventDefault(); open('@resources'); } }, [ mark(), E('b', { 'style': 'margin-left:6px;font-size:calc(17 * var(--f));font-weight:var(--w7);letter-spacing:-.2px' }, [ 'OpenWrt' ]) ]);

	workspace = wb.store('wsname') || '<own>';
	el.ws = wb.combo({ items: workspaceItems(), value: workspace, width: 130, onchange: (v) => setWorkspace(v), footer: (close) => E('div', { 'style': 'border-top:1px solid var(--border);margin-top:4px;padding:8px 8px 4px;display:flex;flex-wrap:wrap;gap:4px' }, [
		b({ text: tr('Save'), click: () => { close(); if (workspace[0] == '<') return newWorkspace(); const l = wb.store('wslist') || {}; l[workspace] = snapshot(); wb.store('wslist', l); event(tr('Workspace') + ': ' + workspace, 'ok'); } }),
		b({ text: tr('New Workspace'), click: () => { close(); newWorkspace(); } }),
		b({ icon: 'export', cls: 'flat', title: tr('Export'), click: () => { close(); exportWorkspace(); } }),
		b({ icon: 'import', cls: 'flat', title: tr('Import'), click: () => { close(); importWorkspace(); } })
	]) });

	el.sideBtn = b({ icon: 'sidebar', cls: 'flat p3', title: tr('Collapse main menu') + ' (Alt+M)', click: () => wb.set('menuCollapsed', !wb.settings.menuCollapsed) });
	el.wins = b({ icon: 'windows', text: '0', cls: 'flat p6', title: tr('Opened windows') + ' (Alt+S, Alt+A)', click: () => windowList() });
	el.search = b({ icon: 'find', cls: 'flat p6', title: tr('Menu search') + ' (Alt+F)', click: () => menuSearch() });
	el.update = b({ text: '', cls: 'green', title: tr('Packages'), click: () => open('@packages/installed') });
	el.update.hidden = true;
	el.changes = b({ text: '', cls: 'green', click: changesPopup });
	el.changes.hidden = true;
	const next = (back) => { const h = data.history(); return h.list[back ? h.at - 1 : h.at]?.label; };

	el.undo = b({ icon: 'undo', cls: 'flat p3', title: () => tr('Undo') + ' (Ctrl+Z)' + (next(true) ? '\n' + next(true) : ''), click: () => step(true) });
	el.redo = b({ icon: 'redo', cls: 'flat p3', title: () => tr('Redo') + ' (Ctrl+Shift+Z)' + (next(false) ? '\n' + next(false) : ''), click: () => step(false) });
	el.busy = E('span', { 'class': 'spinning busy', 'hidden': true });
	el.undo.disabled = !data.undoable();
	el.redo.disabled = !data.redoable();

	el.safe = wb.toggle(tr('Safe Mode'), !!data.safeState()?.active, (on) => toggleSafe(on), 'safe');

	el.safeCnt = E('span', { 'class': 'safe-cnt', 'hidden': true, 'click': safePopup });
	wb.tip(el.safe, () => tr(el.safe.on ? 'Safe Mode active: changes roll back on disconnect; turn off to commit.' : 'Enable Safe Mode to guard changes with automatic rollback.'));
	wb.tip(el.safeCnt, tr('Manage Safe Mode session'));

	el.out = b({ icon: 'logout', icls: 'two2', cls: 'flat p3', title: tr('Disconnect'), click: logout });
	el.newapp = b({ icon: 'newapp', cls: 'flat p3', title: tr('Open new WinBox window'), click: () => window.open(L.url(), '_blank', 'popup,width=1200,height=700') });
	el.set = b({ icon: 'system', cls: 'flat p3', title: tr('Settings'), click: settingsMenu });

	probeSiblingThemes();
	if (wb.legacy) {
		el.mbar = buildLegacyMenubar();
		el.dash = E('div', { 'class': 'wb-dash' });
		el.ledFill = E('i', { 'class': 'fill', 'style': 'height:0%' });
		el.ledMeter = E('div', { 'class': 'wbl-led-meter', 'title': tr('Traffic') }, [ el.ledFill ]);
		el.tbar = E('div', { 'class': 'wb-tbar' }, [
			b({ icon: 'menu', cls: 'flat burger', title: tr('Menu'), click: () => el.app.classList.toggle('menu') }),
			E('span', { 'class': 'safe-wrap' }, [ el.safe, el.safeCnt ]),
			vl(), el.undo, el.redo, vl(),
			E('span', { 'class': 'ws' }, [ tr('Session:') ]), el.ws,
			el.busy, el.update, el.changes,
			E('span', { 'class': 'sp' }),
			el.dash,
			el.ledMeter
		]);
		el.hdr = E('header', { 'id': 'wb-hdr', 'class': 'legacy' }, [ el.mbar, el.tbar ]);
		el.ws.classList.add('ws');
		el.res.hidden = true;
		el.res.style.display = 'none';
		el.app = E('div', { 'id': 'wb-app', 'class': 'legacy' }, [ el.hdr, E('aside', { 'id': 'wb-left' }, [ el.menu ]), el.mdi, el.res ]);
	}
	else {
		el.hdr = E('header', { 'id': 'wb-hdr' }, [
			b({ icon: 'menu', cls: 'flat burger', title: tr('Menu'), click: () => el.app.classList.toggle('menu') }),
			el.sideBtn,
			E('span', { 'class': 'ws' }, [ tr('Workspace:') ]), el.ws, el.wins, el.search, E('span', { 'class': 'sp' }),
			el.busy, el.update, el.changes, vl(), E('span', { 'class': 'wb-ur', 'style': 'display:inline-flex;gap:0' }, [ el.undo, el.redo ]),
			E('span', { 'class': 'safe-wrap' }, [ el.safe, el.safeCnt ]),
			el.out, vl(), el.newapp, el.set
		]);
		el.ws.classList.add('ws');
		el.app = E('div', { 'id': 'wb-app' }, [ E('aside', { 'id': 'wb-left' }, [ el.logo, el.menu ]), el.hdr, el.mdi, el.res ]);
	}

	document.body.prepend(el.app, el.dim);

	el.mdi.addEventListener('contextmenu', (ev) => {
		if (ev.target !== el.mdi)
			return;

		ev.preventDefault();
		wb.menu(ev.clientX, ev.clientY, [
			{ text: tr('Close All Windows'), icon: 'close', enabled: apps.length > 0, click: closeAll },
			'-',
			{ text: tr('Cascade Windows'), enabled: apps.length > 1, click: cascadeAll },
			{ text: tr('Tile Windows'), enabled: apps.length > 1, click: tileAll }
		]);
	});
	new ResizeObserver(() => apps.forEach((a) => a.win.layout())).observe(el.mdi);

	let lastZoom = wb.settings.uiSize + '|' + wb.settings.spacingSize;
	const panel = () => {
		const z = wb.settings.uiSize + '|' + wb.settings.spacingSize;

		if (z != lastZoom) {
			lastZoom = z;
			resButtons.forEach((n) => { n.style.minWidth = ''; });
		}

		el.app.classList.toggle('collapsed', !wb.legacy && !!wb.settings.menuCollapsed);
		el.res.hidden = wb.legacy || !wb.settings.resourcePanel;
		el.res.style.display = (!wb.legacy && wb.settings.resourcePanel) ? '' : 'none';
		syncResItems();
	};

	wb.watch(() => { panel(); apps.forEach((a) => a.win.layout()); });
	panel();
	syncSafe();

	document.addEventListener('keydown', (ev) => { if (!ev.defaultPrevented && !document.querySelector('.wbov') && shortcut(ev)) ev.preventDefault(); });
	document.addEventListener('keyup', keyup);
	window.addEventListener('blur', () => { if (switcher?.keyed) switcher.pop.close(); });
	document.addEventListener('wheel', (ev) => { if (ev.ctrlKey) { ev.preventDefault(); zoom(ev.deltaY < 0 ? 1 : -1); } }, { passive: false });
	window.addEventListener('beforeunload', save);

	nat.init({ host: el.mdi, apps, raise, remove, push, save, event, open, has: (p) => !!nodeAt(p.split('/')) });
	data.safe = () => el.safe.on;
	data.onsafe = syncSafe;
	data.onerror = (t) => { event(t, 'bad', null, 30000); refreshChanges(); };
	data.onwait = () => event(tr('Another session is applying changes, waiting...'), '', null, 10000);
	data.onhistory = () => { el.undo.disabled = !data.undoable(); el.redo.disabled = !data.redoable(); };
	if (pkgm.api) pkgm.api.onupdate = setUpdates;

	/* only show that something is going on when it takes a moment */
	let busy = null;

	data.onbusy = (n) => {
		clearTimeout(busy);
		n ? busy = setTimeout(() => { el.busy.hidden = false; }, 350) : el.busy.hidden = true;
	};
}

return baseclass.extend({
	__init__() {
		const boot = () => {
			build();
			resources();
			syncResItems();

			const hash = decodeURIComponent(location.hash.slice(1));
			const resumed = data.resume().catch(() => {});
			const first = resumed.then(() => data.load('board', 'protos', 'uci:wireless', 'uci:network', 'uci:firewall', 'uci:dhcp', 'uci:system', 'leds', 'ifdump', 'netdev', 'sensors')).catch(() => {});
			const langSync = resumed.then(() => checkBootLangSync()).catch(() => false);

			Promise.all([ loadMenu(), first, loadAddons(), langSync ]).then(([ t, , , reloading ]) => {
				if (reloading)
					return;

				const board = data.get('board') || {};

				tree = t;
				el.board = board;
				el.host = board.hostname || 'OpenWrt';
				el.rid.set(el.host);
				el.rmodel.textContent = [ board.model, board.release?.version ].filter(Boolean).join(' / ');
				buildMenu();

				const want = hash ? '@' + hash : (L.env.requestpath || []).join('/'), fresh = !wb.store('ws') && workspace == '<own>';
				const wantNode = !hash && want ? nodeAt(want.split('/')) : null;

				return restore(workspace).then(() => {
					if (hash ? /^@\w/.test(want) && !/^@\w+\/.*:/.test(want) : want.split('/').length > 2 || (want.split('/').length == 2 && wantNode && !kidsOf(wantNode).length))
						open(want);
					else if (fresh && !apps.length)
						open('@interfaces');
				}).then(() => window.WB.ready());
			}).catch((e) => { event(String(e.message || e), 'bad'); window.WB.retry(); });

			/* a changed host name shows up everywhere */
			data.watch([ 'board' ], () => { const n = data.get('board')?.hostname; if (n && n != el.host) { el.host = n; el.rid.set(n); } });
			data.watch([ 'info', 'stat', 'sensors' ], showRes);
			if (wb.legacy)
				data.watch([ 'netdev' ], updateLedMeter);
			refreshChanges();
			setInterval(showClock, 1000);

			if (window.WB.nopw)
				event(tr('There is no password set on this router.'), '', { text: tr('Set password'), click: () => open('@password') });
		};

		if (wb.legacy)
			L.require('winbox.icons_legacy').catch(() => {}).then(boot);
		else
			boot();
	}
});
