'use strict';
'require baseclass';
'require winbox.wb as wbm';
'require winbox.mdi as mdi';
'require winbox.table as tbl';
'require winbox.data as dm';
'require winbox.form as fm';

/*
 * Native windows: tables, objects and tools that talk to the router directly instead of showing a
 * LuCI page. What they contain is described in net.js, ip.js and sys.js.
 */

const wb = wbm.api, data = dm.api;
const tr = wb.tr;
const defs = {};

let sh = null;                   /* set by the shell: { host, apps, raise, remove, save, event, open } */
let seq = 0;

/* ------------------------------------------------------------- window basics */

/* everything the shell expects from a window, page windows extend it too */
class Pane {
	constructor(o) {
		const mem = wb.store('geo')?.[o.geokey] || {}, g = o.geo || {};

		this.id = 'n' + (++seq);
		this.key = o.key;
		this.path = o.path;
		this.geokey = o.geokey;
		this.geo = g;
		this.known = !!(g.w || mem.w);
		this.win = new mdi.Win({
			host: sh.host, title: o.title, icon: o.icon, obj: o.obj,
			x: g.x, y: g.y, w: g.w || mem.w, h: g.h || mem.h, expanded: g.e ?? (innerWidth <= 760 && !o.small),
			minW: o.minW ?? 300, minH: o.minH ?? 150,
			onclose: () => this.close(), onnew: o.onnew,
			onfocus: () => sh.raise(this),
			onlayout: () => this.sync?.(),
			ondrag: (on) => sh.host.classList.toggle('drag', on),
			onchange: () => { this.remember(); sh.save(); }
		});
		this.r = { title: o.title, icon: o.icon, obj: o.obj, tabs: [], tab: 0 };
	}

	z(n) { this.win.el.style.zIndex = n; }
	focused(on) { this.win.focus(on); }
	guard() { return Promise.resolve(true); }

	/* centre, then step by 20px while another window sits on the same corner */
	cascade() {
		if (this.win.expanded)
			return;

		if (this.geo.x != null) {
			const l = this.win.limits(), r = this.win.rect();

			if (l.w > 0 && l.h > 0) {
				this.win.centered = false;
				this.win.m.x = Math.max(0, Math.min(this.win.m.x, Math.max(0, l.w - r.w)));
				this.win.m.y = Math.max(0, Math.min(this.win.m.y, Math.max(0, l.h - r.h)));
				this.win.layout();
			}

			return;
		}

		this.win.centered = true;

		const l = this.win.limits(), r = this.win.rect();
		let d = 0;

		const near = (a) => { const q = a.win.rect(); return Math.abs(q.x - r.x - d) < 16 && Math.abs(q.y - r.y - d) < 16; };

		while (d < 400 && sh.apps.some((a) => a !== this && !a.win.expanded && near(a)))
			d += 20;

		this.win.centered = false;
		this.win.m.x = Math.max(0, Math.min(r.x + d, l.w - r.w));
		this.win.m.y = Math.max(0, Math.min(r.y + d, l.h - r.h));
		this.win.layout();
	}

	/* the size counts as chosen by the user once it differs from the one the content asked for */
	remember() {
		const r = this.win.rect();

		if (this.win.expanded || !this.geokey || (this.auto && r.w == this.auto.w && r.h == this.auto.h))
			return;

		const geo = wb.store('geo') || {};

		this.auto = null;

		geo[this.geokey] = { w: r.w, h: r.h };
		wb.store('geo', geo);
	}

	/* size from the content unless the user resized this kind of window before */
	fit(w, h) {
		if (this.key == '@terminal' && w == 760 && h == 440) {
			w = 600;
			h = 380;
		}

		if (!this.known) {
			const l = this.win.limits(), th = wb.legacy && !this.win.tabsEl.hidden ? this.win.tabsEl.offsetHeight : 0;

			this.win.setSize(Math.min(Math.max(w + 2, this.win.headWidth()), l.w - 24), wb.clamp(h + this.win.head.offsetHeight + th + 1, this.win.minH(), l.h - 24));
			this.auto = this.win.rect();
		}

		this.win.layout();
		this.cascade();
	}

	async close(force) {
		if (!force && !await this.guard())
			return;

		if (!sh.apps.includes(this))
			return;

		this.dispose();
		this.win.destroy();
		sh.remove(this);
	}

	dispose() {}
}

/* ------------------------------------------------------------------- tables */

class TableWin extends Pane {
	constructor(def, tab, geo) {
		const wTitle = typeof(def.winTitle) == 'function' ? def.winTitle() : (def.winTitle || def.title);

		super({ key: '@' + def.id, path: '@' + def.id, geokey: '@' + def.id, geo, title: tr(wTitle), icon: def.icon, minW: def.minW ?? 400, minH: def.minH ?? 150, onnew: () => open('@' + def.id + '/' + this.tab.id, { fresh: true }) });

		/* a provisional size, so that the table does not take itself for a narrow one */
		this.win.layout();
		this.def = def;
		this.tabs = def.tabs.filter((t) => !t.need || t.need());
		this.views = {};
		this.r.tabs = this.tabs.map((t) => ({ text: tr(t.title), path: '@' + def.id + '/' + t.id, href: '#' + def.id + '/' + t.id }));
		this.show(Math.max(0, this.tabs.findIndex((t) => t.id == tab)), true);
	}

	view(t) {
		const v = this.views[t.id];

		if (v)
			return v;

		const menu = t.add && typeof(t.add) == 'object';
		let known = null;

		/* a new entry is selected and scrolled into view as soon as it shows up */
		const create = (d) => openObject(d, { added: () => { known = new Set(table.rows.map((r) => r.id)); } });
		const o = {
			key: 'n.' + this.def.id + '.' + t.id, alwaysConfirm: t.alwaysConfirm,
			add: t.add && { text: t.addText ? tr(t.addText) : tr('New'), menu: menu ? () => t.add.map((a) => ({ text: tr(a.text), click: () => create(a.make()) })) : null, click: menu ? null : () => create(t.add()) },
			onOpen: t.open && ((r) => { const d = t.open(r); d && openObject(d); }),
			canOpen: (r) => !t.canOpen || t.canOpen(r),
			canToggle: !!t.toggle, onToggle: (rows, on) => run(() => t.toggle(rows, on)),
			onRemove: t.remove && ((rows) => run(() => t.remove(rows))),
			canRemove: (rows) => rows.every((r) => !r.fixed),
			actions: (rows) => (t.actions ? t.actions(rows) : []).concat(t.config ? t.config() : []).filter(Boolean).map((a) => Object.assign({}, a, { text: tr(a.text) })),
			canReorder: !!t.move, onMove: (rows, target, after) => run(() => t.move(rows, target, after)),
			onComment: t.comment && ((rows, text) => run(() => t.comment(rows, text))),
			comment: t.comment && ((r) => r.comment || ''),
			commentCol: t.commentCol,
			categoryCol: t.categoryCol,
			showCategories: t.showCategories,
			legacyIcons: t.legacyIcons,
			noSelectCol: t.noSelectCol,
			quickFilter: t.quickFilter,
			oncopy: () => sh.event(tr('Copied to clipboard'), 'ok', null, 1800),
			onLive: t.live === false ? null : (on) => w.pause(!on),
			status: t.status, stick: t.stick
		};
		const table = new tbl.Table(o);
		const topBar = t.top ? t.top({ table, win: this.win, pane: this }) : null;
		let host = table.el;

		if (topBar) {
			table.el.style.position = 'relative';
			table.el.style.flex = '1 1 0';
			host = E('div', { 'class': 'wbt-host', 'style': 'position:absolute;inset:0;display:flex;flex-direction:column;min-width:0;min-height:0' }, [ topBar, table.el ]);
		}

		const cols = t.cols.map((c) => Object.assign({}, c, { text: tr(c.text) }));
		const draw = () => {
			const e = (t.wait || t.src).map((n) => data.error(n)).find((x) => x);

			if (t.onDraw)
				t.onDraw({ table, topBar, win: this.win, pane: this });

			table.setModel(cols, t.rows().map(norm), e && !t.quiet ? clean(e) : t.empty ? tr(t.empty) : null);

			const fresh = known && table.rows.find((r) => !known.has(r.id));

			if (fresh) {
				known = null;
				table.select([ fresh.id ], fresh.id);
				table.scrollTo(table.index(fresh.id));
			}

			if (this.waiting) {
				this.waiting = false;

				const i = table.implicit();

				this.fit(i.w, i.h);
				this.win.el.style.visibility = '';
			}
		};
		const w = data.watch(t.src, draw, t.wait);

		table.el.addEventListener('dragover', (ev) => { if (t.drop && ev.dataTransfer?.types.includes('Files')) { ev.preventDefault(); table.el.classList.add('drop'); } });
		table.el.addEventListener('dragleave', (ev) => { if (!table.el.contains(ev.relatedTarget)) table.el.classList.remove('drop'); });
		table.el.addEventListener('drop', (ev) => { table.el.classList.remove('drop'); if (t.drop && ev.dataTransfer?.files.length) { ev.preventDefault(); t.drop(ev.dataTransfer.files); } });

		return (this.views[t.id] = { table, host, w, draw });
	}

	show(i, first) {
		const t = this.tabs[i];

		if (this.tab && this.tab !== t)
			this.views[this.tab.id].w.pause(true);

		this.tab = t;
		this.path = '@' + this.def.id + '/' + t.id;
		this.r.tab = i;

		if (first) {
			this.waiting = true;
			this.win.el.style.visibility = 'hidden';
			setTimeout(() => { if (this.waiting) { this.waiting = false; this.fit(620, 340); this.win.el.style.visibility = ''; } }, 600);
		}

		const v = this.view(t);

		if (!first && v.table.live)
			v.w.pause(false);

		this.win.setTabs(this.r.tabs, i, (n) => this.show(n), (n) => open(this.r.tabs[n].path, { fresh: true }));
		this.win.body.replaceChildren(v.host);

		if (first && this.known)
			this.fit();

		if (!first) {
			v.table.refresh();
			this.focusIn();
			sh.raise(this);
			sh.save();
		}
	}

	getState() { return this.views[this.tab?.id]?.table.getState(); }
	setState(s) { this.views[this.tab?.id]?.table.setState(s); }
	go(path) { const i = this.tabs.findIndex((t) => t.id == path.split('/')[1]); if (i >= 0 && this.tabs[i] !== this.tab) this.show(i); }
	next(d) { if (this.tabs.length > 1) this.show((this.r.tab + d + this.tabs.length) % this.tabs.length); }
	focusIn() { if (!this.win.el.contains(document.activeElement)) this.views[this.tab.id].table.el.focus({ preventScroll: true }); }
	reload() { data.refresh(...this.tab.src); }
	dispose() { for (const k in this.views) { this.views[k].w.stop(); this.views[k].table.destroy(); } }
}

/* { id, v: { col: value } } -> table row */
function norm(r) {
	const cells = {};

	for (const k in r.v) {
		const x = r.v[k];

		if (x != null && x !== '')
			cells[k] = typeof(x) == 'object' ? x : { t: String(x) };
	}

	return Object.assign({}, r, { cells });
}

/* failures of direct actions show up as an event */
function run(fn) {
	return Promise.resolve().then(fn).catch((e) => sh.event(tr('Action failed') + ': ' + clean(e), 'bad'));
}

const clean = (e) => String(e?.message || e).replace(/^RPC call to \S+ failed with (error|ubus code) -?\d+: /, '').replace(/\n[\s\S]*$/, '');

/* ------------------------------------------------------------------ objects */

class ObjWin extends Pane {
	constructor(d, geo) {
		super({ key: d.path || 'new' + seq, path: d.path, geokey: 'o.' + d.kind, geo, title: tr(d.title), icon: d.icon, obj: d.isNew ? tr('new') : d.name, minW: d.minW ?? 240, minH: d.minH ?? 150, small: true });

		this.d = d;
		this.err = E('div', { 'class': 'err', 'hidden': true });
		this.cmbar = E('div', { 'class': 'cmbar', 'hidden': true, 'click': () => this.editComment() });
		this.flags = E('div', { 'class': 'flg' });
		this.form = new fm.Form({ tabs: d.tabs, values: d.read(), ro: d.ro, onchange: () => { this.state(); this.grow(); }, onshow: () => this.grow() });
		this.side = E('div', { 'class': 'rt', 'hidden': true });

		const ro = d.ro || !d.save;

		this.cancel = wb.btn({ text: tr(ro ? 'Close' : 'Cancel'), cls: 'w64', click: () => this.close(true) });
		this.apply = ro || d.only ? '' : wb.btn({ text: tr('Apply'), cls: 'w64', click: () => this.save(false) });
		this.ok = ro ? '' : wb.btn({ text: tr(d.ok || 'OK'), cls: wb.legacy ? 'w64 def' : 'w64', click: () => this.save(true) });

		if (wb.legacy) {
			this.err.setAttribute('style', 'color:#FF0000;font-weight:700;padding:0 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60%');
			this.left = E('div', { 'class': 'lt', 'style': 'flex:1 1 0;min-width:0;min-height:0;display:flex;flex-direction:column' }, [ this.cmbar, this.form.top, this.form.box ]);
			this.win.body.replaceChildren(E('div', { 'class': 'wbobj legacy' }, [
				E('div', { 'class': 'md' }, [ this.left, this.side ]),
				E('div', { 'class': 'bt' }, [ this.flags, this.err ])
			]));
		}
		else {
			this.win.body.replaceChildren(E('div', { 'class': 'wbobj' }, [
				this.cmbar, this.form.top, E('div', { 'class': 'md' }, [ this.form.box, this.side ]), this.err,
				E('div', { 'class': 'bt' }, [ this.flags, this.cancel, this.apply, this.ok ])
			]));
		}
		this.win.setTabs([], 0);
		this.buildSide();
		this.state();

		this.w = data.watch(d.src || [], () => this.refresh());
		this.win.el.addEventListener('keydown', (ev) => {
			if (ev.key == 'Enter' && !ev.defaultPrevented && !ev.target.matches('textarea, button') && !ev.target.closest('.wbt')) {
				ev.preventDefault();
				ro ? this.close(true) : this.save(true);
			}
		});

		const m = this.form.measure(), sw = this.side.hidden ? 0 : this.side.offsetWidth;
		const minAutoW = d.width ? Math.round(d.width * wb.settings.uiSize / (wb.legacy ? 11 : 12)) : (wb.legacy ? 460 : 0);
		const wantW = Math.max(minAutoW, Math.max(m.w, m.t + 8) + sw + (wb.legacy ? 14 : 2));
		const wantH = Math.max(d.height || 0, this.want(), (this.side.hidden ? 0 : this.side.scrollHeight + (wb.legacy ? 32 : 70)), 200 * wb.settings.uiSize / 12);

		this.fit(wantW, wantH);
	}

	/* height that shows the open tab completely */
	want() {
		let btH;

		if (wb.legacy) {
			const ltCS = this.left ? getComputedStyle(this.left) : null;
			const ltPad = ltCS ? (parseFloat(ltCS.paddingTop) || 0) + (parseFloat(ltCS.paddingBottom) || 0) : 6;
			const btEl = this.flags?.parentElement;

			btH = (btEl?.offsetHeight || 20) + ltPad + 6;
		}
		else {
			btH = this.cancel.offsetHeight + 11 + (this.err.hidden ? 0 : this.err.offsetHeight);
		}

		return this.form.content() + this.form.top.offsetHeight + (this.cmbar.hidden ? 0 : this.cmbar.offsetHeight) + btH;
	}

	/* a taller tab or multi-panel Shift+click makes room for itself as long as the user has not chosen a size */
	grow() {
		if (!this.auto || this.win.expanded)
			return;

		const l = this.win.limits(), m = this.win.m, openCnt = this.form.openTabs().length;
		const wantW = openCnt > 1 ? Math.min(l.w - 24, Math.max(m.w, openCnt * 300 * wb.settings.uiSize / 12 + (this.side.hidden ? 0 : this.side.offsetWidth))) : m.w;
		const h = Math.min(this.want() + this.win.head.offsetHeight + 1, l.h - 24);

		if (h <= m.h && wantW <= m.w)
			return;

		m.x = Math.max(0, Math.min(m.x, l.w - Math.max(m.w, wantW) - 8));
		m.y = Math.max(0, Math.min(m.y, l.h - Math.max(m.h, h) - 8));
		this.win.setSize(Math.max(m.w, wantW), Math.max(m.h, h));
		this.auto = this.win.rect();
	}

	commentFieldId() {
		return this.d.commentField || this.form.fields.find((x) => x.f.comment || x.f.id == 'comment')?.f.id || null;
	}

	async editComment() {
		const cid = this.commentFieldId();

		if (!cid || this.d.ro)
			return;

		const i = E('input', { 'type': 'text', 'class': 'wbf', 'autofocus': true, 'style': 'width:calc(320 * var(--f))' });

		i.value = this.form.values[cid] || '';

		if (await wb.dialog({ title: tr('Comment'), body: i, enter: true }))
			this.form.put(cid, i.value.trim());
	}

	buildSide() {
		const d = this.d, g = [];
		const flat = (text, icon, click) => wb.legacy ? wb.btn({ text: tr(text), cls: 'w64', click }) : wb.btn({ text: tr(text), icon, cls: 'flat', click });

		if (wb.legacy) {
			const pri = [ this.ok, this.cancel, this.apply ].filter(Boolean);

			if (pri.length)
				g.push(E('div', { 'class': 'st pri' }, pri));
		}

		const std = [];

		if (d.toggle) {
			if (wb.legacy) {
				const tbtn = wb.btn({ text: '', cls: 'w64', click: () => {
					const next = !this.form.values['.on'];

					this.form.values['.on'] = next;
					next === this.form.orig['.on'] ? this.form.dirty.delete('.on') : this.form.dirty.add('.on');
					tbtn.set(next);
					this.state();
				} });

				tbtn.set = (on) => {
					tbtn.on = !!on;
					tbtn.querySelector('.tx').textContent = tr(on ? 'Disable' : 'Enable');
				};
				tbtn.set(this.form.values['.on']);
				this.sw = tbtn;
				std.push(tbtn);
			}
			else {
				this.sw = wb.toggle(tr('Enabled'), this.form.values['.on'], (on) => { this.form.values['.on'] = on; on === this.form.orig['.on'] ? this.form.dirty.delete('.on') : this.form.dirty.add('.on'); this.state(); });
				g.push(E('div', { 'class': 'tg' }, [ this.sw ]));
			}
		}

		if (wb.legacy && this.commentFieldId() && !d.ro)
			std.push(flat('Comment', 'comment', () => this.editComment()));

		if (d.copy && !d.isNew)
			std.push(flat('Copy', 'copy', () => openObject(d.copy(this.form.values))));

		if (d.remove && !d.isNew)
			std.push(flat('Remove', 'close', async () => {
				if (await wb.dialog({ body: E('span', {}, [ tr('Do you want to delete "%s" ?').replace('%s', d.name) ]) }))
					this.act(() => d.remove().then(() => this.close(true)));
			}));

		if (!d.ro && d.save) {
			this.resetBtn = flat('Reset', 'reset', async () => {
				if (!wb.legacy) {
					const objName = d.name || tr(d.title);

					if (!await wb.dialog({ body: E('span', {}, [ tr('Reset "%s" to its default values?').replace('%s', objName) ]) }))
						return;
				}

				this.form.reset();
				if (this.sw) this.sw.set(this.form.values['.on']);
				this.fail('');
				this.state();
			});
			std.push(this.resetBtn);
		}

		if (std.length)
			g.push(E('div', { 'class': 'st' }, std));

		if (wb.legacy) {
			const extra = [].concat(d.actions || [], d.config || []).filter((a) => a && (!a.show || a.show()));

			if (extra.length && !d.isNew)
				g.push(E('div', { 'class': 'wbrm' }, extra.map((a) => flat(a.text, null, () => this.act(() => a.click(this))))));
		}
		else {
			const group = (title, icon, list) => {
				list = (list || []).filter((a) => a && (!a.show || a.show()));

				if (list.length && !d.isNew)
					g.push(E('div', { 'class': 'wbrm' }, [ E('div', { 'class': 'hh' }, [ wb.icon(icon), tr(title) ]), ...list.map((a) => flat(a.text, a.icon || null, () => this.act(() => a.click(this)))) ]));
			};

			group('Actions', 'acts', d.actions);
			group('Configuration', 'wrench', d.config);
		}

		this.side.replaceChildren(...g);
		this.side.hidden = !g.length;
	}

	act(fn) {
		this.fail('');

		return Promise.resolve().then(fn).catch((e) => this.fail(clean(e)));
	}

	fail(text) {
		this.err.hidden = !text;
		this.err.textContent = text;
	}

	refresh() {
		const d = this.d;

		if (!d.isNew && d.gone?.())
			return this.close(true);

		if (!this.saving)
			this.form.load(d.read());

		if (this.sw && !this.form.dirty.has('.on'))
			this.sw.set(this.form.values['.on']);

		this.state();
	}

	state() {
		const dirty = this.form.dirty.size > 0, on = dirty || this.d.isNew;

		[ this.apply, this.ok ].forEach((b) => b && b.classList.toggle('accent', on));

		if (this.apply)
			this.apply.disabled = !on || !!this.saving;

		if (this.ok)
			this.ok.disabled = !!this.saving;

		if (this.resetBtn)
			this.resetBtn.disabled = !dirty || !!this.saving;

		const cid = this.commentFieldId(), ctext = cid ? String(this.form.values[cid] || '').trim() : '';

		if (wb.legacy) {
			this.cmbar.hidden = !ctext;
			if (ctext)
				this.cmbar.replaceChildren(E('b', {}, [ ';;;' ]), E('span', {}, [ ctext ]));
		}
		else {
			this.cmbar.hidden = true;
		}

		this.flags.replaceChildren(...(this.d.flags && !this.d.isNew ? this.d.flags(this.form.values) : []).filter((f) => f && f[1]).map((f) => E('span', { 'class': f[2] || '' }, [ tr(f[0]) ])));
	}

	guard() {
		if (!wb.settings.confirmCloseDirty || this.d.ro || !this.d.save || !this.form.dirty.size)
			return Promise.resolve(true);

		return wb.dialog({ title: tr('Confirmation needed'), ok: tr('Discard'), body: E('span', {}, [ tr('Discard unsaved changes in this window?') ]) });
	}

	async save(close) {
		const f = this.form;

		if (this.saving)
			return;

		if (!f.validate(true))
			return;

		if (!f.dirty.size && !this.d.isNew)
			return close && this.close(true);

		this.fail('');
		this.saving = true;
		this.state();

		try {
			if (this.d.isNew)
				this.added?.();

			const sid = await this.d.save(f.values, f.dirty, this);

			this.saving = false;

			if (close || this.d.isNew)
				this.close(true);

			/* Apply on a new object keeps it open as an existing one */
			if (!close && this.d.isNew && this.d.reopen)
				openObject(this.d.reopen(sid, f.values));

			if (!close && !this.d.isNew) {
				f.accept();
				this.refresh();
			}
		}
		catch (e) {
			this.saving = false;
			this.fail(clean(e));
			this.state();
		}
	}

	getState() { return { tabs: this.form.openTabs() }; }
	setState(s) { if (s?.tabs) this.form.setOpenTabs(s.tabs); }
	go() {}
	next(d) { this.form.next(d); }
	focusIn() { if (!this.win.el.contains(document.activeElement)) this.win.el.focus({ preventScroll: true }); }
	reload() { data.refresh(...this.d.src || []); }
	dispose() { this.w.stop(); this.form.destroy(); }
}

/* -------------------------------------------------------------------- tools */

/* QueryPanel: parameters on top, live results below, Start / Stop */
class ToolWin extends Pane {
	constructor(def, arg, geo) {
		super({ key: '@' + def.id, path: '@' + def.id, geokey: '@' + def.id, geo, title: tr(def.title), icon: def.icon, minW: 360, minH: 240, onnew: () => open('@' + def.id, { fresh: true }) });

		const d = this.def = def.tool(arg);

		this.rows = [];
		this.err = E('div', { 'class': 'err', 'hidden': true });
		this.form = new fm.Form({ tabs: [ { fields: d.fields } ], values: Object.assign({}, d.values) });
		this.table = new tbl.Table({
			key: 'n.' + def.id, cls: 'sub',
			actions: wb.legacy ? null : d.actions,
			onSelect: wb.legacy ? () => this.syncSideActions() : null,
			status: () => this.text || '', stick: d.stick,
			onOpen: d.open && ((r) => d.open(r)),
			oncopy: () => sh.event(tr('Copied to clipboard'), 'ok', null, 1800)
		});
		this.cols = d.cols.map((c) => Object.assign({}, c, { text: tr(c.text) }));

		if (wb.legacy) {
			this.startBtn = wb.btn({ text: tr('Start'), cls: 'w64 def', click: () => !this.job && this.toggle() });
			this.stopBtn = wb.btn({ text: tr('Stop'), cls: 'w64', click: () => this.job && this.toggle() });
			this.closeBtn = wb.btn({ text: tr('Close'), cls: 'w64', click: () => this.close() });
			this.extraBox = E('div', { 'class': 'wbrm', 'hidden': true });
			this.side = E('div', { 'class': 'rt' }, [
				E('div', { 'class': 'st pri' }, [ this.startBtn, this.stopBtn, this.closeBtn ]),
				this.extraBox
			]);
			this.table.el.style.flex = '1 1 0';
			this.left = E('div', { 'class': 'lt', 'style': 'flex:1 1 0;min-width:0;min-height:0;display:flex;flex-direction:column' }, [
				E('div', { 'class': 'tform', 'style': 'flex:none' }, [ this.form.box ]),
				this.err,
				this.table.el
			]);
			this.win.body.replaceChildren(E('div', { 'class': 'wbobj tool legacy' }, [
				E('div', { 'class': 'md', 'style': 'flex:1 1 0;min-height:0;display:flex' }, [ this.left, this.side ])
			]));
		}
		else {
			this.go1 = wb.btn({ text: tr('Start'), icon: 'play', icls: 's12 white', cls: 'w64 green', click: () => this.toggle() });
			this.win.body.replaceChildren(E('div', { 'class': 'wbobj tool' }, [
				E('div', { 'class': 'md' }, [ this.form.box ]), this.err, this.table.el,
				E('div', { 'class': 'bt' }, [
					wb.btn({ text: tr('Cancel'), cls: 'w64', click: () => this.close() }),
					E('div', { 'class': 'flg' }),
					this.go1
				])
			]));
		}

		this.win.setTabs([], 0);
		this.draw();
		this.state();
		this.win.el.addEventListener('keydown', (ev) => {
			if (ev.key == 'Enter' && !ev.defaultPrevented && ev.target.closest('.wbform')) {
				ev.preventDefault();
				this.toggle();
			}
		});

		const m = this.form.measure(), t = this.table.implicit(), sw = wb.legacy ? 90 : 0;

		this.fit(Math.max(m.w + sw, t.w + sw, wb.legacy ? 480 : 420), m.h + t.h + (wb.legacy ? 12 : 40));

		if (arg)
			this.toggle();
		else
			setTimeout(() => this.form.focus(), 0);
	}

	syncSideActions() {
		if (!wb.legacy || !this.extraBox)
			return;

		const list = (this.def.actions ? this.def.actions(this.table.selected()) : []).filter(Boolean);

		this.extraBox.hidden = !list.length;
		this.extraBox.replaceChildren(...list.map((a) => {
			const b = wb.btn({ text: tr(a.text), cls: 'w64', click: () => a.click() });

			b.disabled = a.enabled === false;

			return b;
		}));
	}

	draw() {
		this.table.setModel(this.cols, this.rows.map(norm));
		if (wb.legacy)
			this.syncSideActions();
	}

	state() {
		const on = !!this.job;

		if (wb.legacy) {
			this.startBtn.disabled = on;
			this.stopBtn.disabled = !on;
			this.startBtn.classList.toggle('def', !on);
			this.stopBtn.classList.toggle('def', on);
			this.syncSideActions();

			return;
		}

		this.go1.querySelector('.tx').textContent = tr(on ? 'Stop' : 'Start');
		this.go1.querySelector('.ic').replaceWith(wb.icon(on ? 'pause' : 'play', 's12 white'));
		this.go1.classList.toggle('green', !on);
		this.go1.classList.toggle('red', on);
	}

	async toggle() {
		if (this.job) {
			this.job.stopped = true;
			this.job = null;

			return this.state();
		}

		if (!this.form.validate(true))
			return;

		const job = this.job = { stopped: false };

		this.err.hidden = true;
		this.rows = [];
		this.text = '';
		this.draw();
		this.state();

		try {
			await this.def.run(this.form.values, {
				get stopped() { return job.stopped; },
				put: (row) => { if (job.stopped) return; const i = this.rows.findIndex((r) => r.id == row.id); i < 0 ? this.rows.push(row) : this.rows[i] = row; this.draw(); },
				text: (t) => { if (!job.stopped) { this.text = t; this.table.foot(); } }
			});
		}
		catch (e) {
			this.err.hidden = false;
			this.err.textContent = clean(e);
		}

		if (this.job === job) {
			this.job = null;
			this.state();
		}
	}

	go() {}
	next() {}
	focusIn() { if (!this.win.el.contains(document.activeElement)) this.form.focus(); }
	reload() { this.job || this.toggle(); }
	dispose() { if (this.job) this.job.stopped = true; this.form.destroy(); this.table.destroy(); }
}

/* ----------------------------------------------------------- custom windows */

/* Rich addon MDI window: Pattern A (tabbed) or Pattern B (single-body) */
class CustomWin extends Pane {
	constructor(def, arg, geo) {
		super({
			key: '@' + def.id, path: '@' + def.id, geokey: '@' + def.id, geo,
			title: tr(def.title), icon: def.icon,
			minW: def.minW ?? 420, minH: def.minH ?? 240,
			onnew: () => open('@' + def.id + (this.tab ? '/' + this.tab.id : ''), { fresh: true })
		});

		this.def = def;
		this.arg = arg || '';
		this.tabs = Array.isArray(def.tabs) ? def.tabs.filter((t) => !t.need || t.need()) : [];
		this.views = {};
		this.single = null;
		this._disposed = false;

		const defW = def.width || def.w || 780, defH = def.height || def.h || 500;

		if (this.tabs.length || (Array.isArray(def.tabs) && def.tabs.length)) {
			this.syncTabs(true);
			this.fit(defW, defH);
			if (this.tabs.length)
				this.show(Math.max(0, this.tabs.findIndex((t) => t.id == this.arg || t.id == this.arg.split('/')[0])), true);
		}
		else {
			this.win.setTabs([], 0);
			this.fit(defW, defH);
			this.mountSingle();
		}

		if (Array.isArray(def.src) && def.src.length && Array.isArray(def.tabs) && def.tabs.some((t) => t.need))
			this._tabWatch = data.watch(def.src, () => this.syncTabs(false));
	}

	syncTabs(initial) {
		if (!Array.isArray(this.def.tabs))
			return;

		const next = this.def.tabs.filter((t) => !t.need || t.need());
		const same = next.length === this.tabs.length && next.every((t, i) => t.id === this.tabs[i]?.id);

		if (!initial && same)
			return;

		const curId = this.tab?.id;

		this.tabs = next;
		this.r.tabs = this.tabs.map((t) => ({ text: tr(t.title), path: '@' + this.def.id + '/' + t.id, href: '#' + this.def.id + '/' + t.id }));

		const idx = Math.max(0, curId ? this.tabs.findIndex((t) => t.id === curId) : this.tabs.findIndex((t) => t.id == this.arg || t.id == this.arg.split('/')[0]));

		this.r.tab = idx;
		this.win.setTabs(this.r.tabs, idx, (n) => this.show(n), (n) => open(this.r.tabs[n].path, { fresh: true }));

		if (!initial && this.tabs[idx] && this.tabs[idx] !== this.tab)
			this.show(idx, true);
	}

	makeCtx(el, tab, view) {
		const onDispose = (fn) => { if (typeof(fn) == 'function') view.disposers.push(fn); };
		const onRefresh = (fn) => { if (typeof(fn) == 'function') view.refreshers.push(fn); };

		return {
			win: this.win,
			pane: this,
			body: el,
			def: this.def,
			tab: tab || null,
			arg: this.arg,
			event: (...a) => sh.event(...a),
			open: (p, o) => sh.open(p, o),
			openObject: (d, o) => openObject(d, o),
			close: (force) => this.close(force),
			setTab: (idOrIdx) => {
				const idx = typeof(idOrIdx) == 'number' ? idOrIdx : this.tabs.findIndex((t) => t.id == idOrIdx);

				if (idx >= 0)
					this.show(idx);
			},
			setTitle: (title, icon, obj) => {
				if (title != null) this.r.title = title;
				if (icon) this.r.icon = icon;
				if (obj !== undefined) this.r.obj = obj;
				this.win.setTitle(title, icon, obj);
			},
			onDispose,
			onDestroy: onDispose,
			onRefresh,
			fit: (w, h) => this.fit(w, h)
		};
	}

	attachHandle(view, res) {
		if (res && typeof(res.then) == 'function') {
			res.then((h) => {
				if (this._disposed) {
					try { h?.dispose?.(); } catch (e) {}

					return;
				}

				if (h instanceof Node && !view.el.contains(h))
					view.el.appendChild(h);
				else if (h && typeof(h) == 'object')
					view.handle = h;
			}).catch((e) => sh.event(tr('Action failed') + ': ' + clean(e), 'bad'));
		}
		else if (res instanceof Node && !view.el.contains(res)) {
			view.el.appendChild(res);
		}
		else if (res && typeof(res) == 'object') {
			view.handle = res;
		}
	}

	makeContainer() {
		return E('div', { 'class': 'wbcustom', 'style': 'position:absolute;inset:0;display:flex;flex-direction:column;min-width:0;min-height:0;overflow:auto' });
	}

	mountSingle() {
		const el = this.makeContainer();
		const view = this.single = { el, handle: null, disposers: [], refreshers: [] };

		this.win.body.replaceChildren(el);

		const fn = typeof(this.def.custom) == 'function' ? this.def.custom : this.def.render;

		if (typeof(fn) == 'function')
			this.attachHandle(view, fn(el, this.makeCtx(el, null, view)));
	}

	view(t) {
		if (this.views[t.id])
			return { v: this.views[t.id], fresh: false };

		const el = this.makeContainer();
		const v = this.views[t.id] = { el, handle: null, disposers: [], refreshers: [] };

		this.win.body.replaceChildren(el);

		const fn = t.render || this.def.render;

		if (typeof(fn) == 'function')
			this.attachHandle(v, fn(el, this.makeCtx(el, t, v)));

		return { v, fresh: true };
	}

	show(i, first) {
		const t = this.tabs[i];

		if (!t)
			return;

		this.tab = t;
		this.path = '@' + this.def.id + '/' + t.id;
		this.r.tab = i;
		this.win.setTabs(this.r.tabs, i, (n) => this.show(n), (n) => open(this.r.tabs[n].path, { fresh: true }));

		const { v, fresh } = this.view(t);

		if (!fresh) {
			this.win.body.replaceChildren(v.el);
			v.handle?.show?.();
		}

		if (!first) {
			this.focusIn();
			sh.raise(this);
			sh.save();
		}
	}

	go(path) {
		const sub = String(path || '').replace(/^@[^\/]+\/?/, '');

		this.arg = sub;

		if (this.tabs.length) {
			const i = this.tabs.findIndex((t) => t.id == sub || t.id == sub.split('/')[0]);

			if (i >= 0 && this.tabs[i] !== this.tab)
				return this.show(i);
		}

		this.single?.handle?.go?.(path, sub);
	}

	next(d) {
		if (this.tabs.length > 1)
			this.show((this.r.tab + d + this.tabs.length) % this.tabs.length);
	}

	focusIn() {
		if (!this.win.el.contains(document.activeElement))
			this.win.el.focus({ preventScroll: true });
	}

	reload() {
		const v = this.tab ? this.views[this.tab.id] : this.single;

		if (!v)
			return;

		v.handle?.refresh?.();
		v.refreshers.forEach((fn) => { try { fn(); } catch (e) {} });
	}

	dispose() {
		this._disposed = true;
		this._tabWatch?.stop();

		const drop = (v) => {
			if (!v)
				return;

			try { v.handle?.dispose?.(); } catch (e) {}
			v.disposers.splice(0).forEach((fn) => { try { fn(); } catch (e) {} });
		};

		for (const k in this.views)
			drop(this.views[k]);

		drop(this.single);
	}
}

/* ------------------------------------------------------------- UCI helpers */

const isOn = (v, def) => v == null ? !!def : /^(1|on|true|yes|enabled)$/.test(v);
const opt = (f) => f.o === undefined ? f.id : f.o;

/*
 * Object backed by one UCI section. o: { cfg, type, sid, kind, title, icon, name, tabs, src, toggle: { o, inv, def },
 *   make(values) -> section name, preset, after(tx, sid, values, isNew, dirty), drop(tx), path, reopen, ... }
 * With "virtual" the object exists even without a section: sid is a function then and the section is
 * created, with the values in "virtual", when something is changed.
 */
function uciObject(o) {
	const cur = () => typeof(o.sid) == 'function' ? o.sid() : o.sid;
	const sec = () => cur() != null ? data.section(o.cfg, cur()) : null;
	const fields = fm.flatFields(o.tabs).filter((f) => f && f.id && !f.live);
	const isNew = o.sid == null && !o.virtual;

	const read = () => {
		const s = sec() || {}, v = {};

		fields.forEach((f) => {
			const raw = s[opt(f)];

			if (f.get)
				v[f.id] = f.get(s, cur());
			else if (f.type == 'check')
				v[f.id] = f.inv ? !isOn(raw, !f.def) : isOn(raw, f.def);
			else if (f.multi)
				v[f.id] = data.list(raw);
			else
				v[f.id] = raw == null ? (f.def ?? '') : Array.isArray(raw) ? raw.join(' ') : String(raw);
		});

		if (o.toggle)
			v['.on'] = o.toggle.inv ? !isOn(s[o.toggle.o], !(o.toggle.def ?? true)) : isOn(s[o.toggle.o], o.toggle.def ?? true);

		return isNew ? Object.assign(v, o.preset) : v;
	};

	/* option values for UCI, null removes the option */
	const write = (values, only) => {
		const out = {};

		fields.forEach((f) => {
			const k = opt(f), v = values[f.id];

			if (!k || f.put || (only && !only.has(f.id)))
				return;

			/* options of hidden fields do not apply to this object any more */
			if (f.show && !f.show(values))
				out[k] = out[k] ?? null;
			else if (f.type == 'check')
				out[k] = v === !!f.def ? null : (v !== !!f.inv ? '1' : '0');
			else
				out[k] = data.empty(v) || (f.def != null && v === f.def && !f.keep) ? null : f.multi && f.join ? v.join(' ') : v;
		});

		if (o.toggle && (!only || only.has('.on')))
			out[o.toggle.o] = values['.on'] === (o.toggle.def ?? true) ? null : o.toggle.inv ? (values['.on'] ? '0' : '1') : (values['.on'] ? '1' : '0');

		return out;
	};

	const label = (verb, name) => tr(verb) + ': ' + tr(o.title) + (name ? ' ' + name : '');

	return Object.assign({
		isNew, read, src: [ 'uci:' + o.cfg ], gone: () => !sec(),
		save: async (values, dirty) => {
			let sid = cur();

			await data.commit(label(isNew ? 'add' : 'change', isNew ? o.namer?.(values) : o.name), (tx) => {
				/* switching a type field changes which options are valid */
				const all = isNew || fields.some((f) => f.type && f.reset && dirty.has(f.id));

				if (sid == null) {
					const name = o.make?.(values), h = tx.add(o.cfg, o.type, name, Object.assign(write(values, isNew ? null : dirty), o.virtual));

					sid = name || h;
				}
				else {
					const ch = write(values, all ? null : dirty);

					if (Object.keys(ch).length)
						tx.set(o.cfg, sid, ch);
				}

				fields.forEach((f) => { if (f.put && (isNew || dirty.has(f.id))) f.put(tx, sid, values[f.id], values, isNew); });
				o.after?.(tx, sid, values, isNew, dirty);
			});

			return sid?.sid ?? sid;
		},
		remove: isNew || o.fixed ? null : () => data.commit(label('remove', o.name), (tx) => { tx.del(o.cfg, cur()); o.drop?.(tx); })
	}, o, o.src ? { src: [ 'uci:' + o.cfg ].concat(o.src) } : {});
}

/* common table operations on UCI rows; a row carries its section name in .sid */
const uci = {
	toggle: (cfg, rows, on, o) => data.commit(tr(on ? 'enable' : 'disable') + ': ' + rows.map((r) => r.name || r.id).join(', '), (tx) => rows.forEach((r) => {
		const def = o?.def ?? true;

		if (r.sid)
			tx.set(cfg, r.sid, { [o?.o || 'enabled']: on === def ? null : o?.inv ? (on ? '0' : '1') : (on ? '1' : '0') });
	})),
	remove: (cfg, rows, extra) => data.commit(tr('remove') + ': ' + rows.map((r) => r.name || r.id).join(', '), (tx) => rows.forEach((r) => { if (r.sid) { tx.del(cfg, r.sid); extra?.(tx, r); } })),
	comment: (cfg, rows, text, o) => data.commit(tr('comment') + ': ' + (text || rows[0].name || ''), (tx) => rows.forEach((r) => r.sid && tx.set(cfg, r.sid, { [o || 'name']: text || null }))),
	move: (cfg, rows, target, after) => data.commit(tr('move') + ': ' + rows.map((r) => r.name || r.id).join(', '), (tx) => {
		const ids = rows.map((r) => r.sid), all = data.sections(cfg).map((s) => s['.name']).filter((s) => !ids.includes(s));

		all.splice(all.indexOf(target.sid) + (after ? 1 : 0), 0, ...ids);
		tx.order(cfg, all);
	})
};

/* ---------------------------------------------------------------- registry */

function openObject(d, o) {
	const old = d.path && sh.apps.find((a) => a.key == d.path);

	if (old) {
		sh.raise(old);

		return old;
	}

	const a = new ObjWin(d, o?.geo);

	a.added = o?.added;
	if (o?.geo?.s)
		a.setState?.(o.geo.s);
	sh.push(a);

	if (d.isNew || d.focus)
		setTimeout(() => a.form.focus(), 0);

	return a;
}

/* open("@interfaces/iface:lan") */
function open(path, o) {
	const [ , id, arg ] = /^@([^\/]+)\/?(.*)$/.exec(path) || [], def = defs[id];

	if (!def)
		return false;

	const old = !o?.fresh && sh.apps.slice().reverse().find((a) => a.key == '@' + id);

	if (arg && arg.includes(':') && def.objects) {
		const k = arg.slice(0, arg.indexOf(':')), name = arg.slice(k.length + 1);
		const ready = data.load(...(def.objects[k].src || []));

		ready.then(() => { const d = def.objects[k].make(name); if (d && !d.gone?.()) openObject(d, o); }).catch(() => {});

		return true;
	}

	if (old && !def.object) {
		sh.raise(old);

		if (arg && !def.tool)
			old.go(path);

		if (!def.tool || !o?.arg)
			return true;

		old.close();
	}

	if (def.object) {
		data.load(...(def.src || [])).then(() => openObject(Object.assign(def.object(), { path: '@' + id }), o)).catch((e) => sh.event(tr('Action failed') + ': ' + clean(e), 'bad'));

		return true;
	}

	if (def.run) {
		def.run();

		return true;
	}

	const w = def.custom ? new CustomWin(def, arg || o?.arg, o?.geo) : def.tool ? new ToolWin(def, o?.arg, o?.geo) : new TableWin(def, arg, o?.geo);

	if (o?.geo?.s)
		w.setState?.(o.geo.s);
	sh.push(w);

	return true;
}

const api = {
	Pane, CustomWin, open, openObject, uciObject, uci, isOn, run, clean,
	init: (shell) => { sh = shell; },
	event: (...a) => sh.event(...a),
	openPage: (p) => sh.open(p),
	hasPage: (p) => sh.has(p),
	redraw: (key) => sh.apps.forEach((a) => { if (a.key == key && a.views) a.views[a.tab?.id]?.draw(); }),
	define: (...list) => list.forEach((d) => { defs[d.id] = d; }),
	register: (id, def) => {
		if (id && typeof(id) == 'object')
			defs[id.id] = id;
		else if (id && def)
			defs[id] = Object.assign({ id }, def);
	},
	defs,
	/* native window that replaces a LuCI page */
	replaces(path) {
		for (const id in defs) {
			const m = defs[id].pages && Object.keys(defs[id].pages).find((p) => path == p || path.startsWith(p + '/'));

			if (m && (!defs[id].need || defs[id].need()))
				return '@' + id + (defs[id].pages[path] || defs[id].pages[m] ? '/' + (defs[id].pages[path] || defs[id].pages[m]) : '');
		}

		return null;
	}
};

return baseclass.extend({ __init__() { this.api = api; } });
