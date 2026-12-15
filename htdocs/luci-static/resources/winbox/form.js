'use strict';
'require baseclass';
'require winbox.wb as wbm';
'require winbox.data as dm';
'require winbox.table as tbl';

/*
 * WWidgetPanel: a two column form. Optional values collapse to a "+" button, lists grow with
 * attached "-" "+" buttons, labels turn blue when changed and red when invalid.
 *
 * Field: { id, label, type, items, opt, multi, valid, req, show(v), ro, post, help, def, placeholder, live() }
 * Types: text, secret, combo, check, area, sep, live, bar, graph, table, button
 */

const wb = wbm.api, data = dm.api;
const tr = wb.tr;

/* -------------------------------------------------------------- validators */

const uint = (s) => /^\d+$/.test(s);
const isIp4 = (s) => data.ip4(s) != null;
const isIp6 = (s) => /^[0-9a-f:.]+$/i.test(s) && s.includes(':') && !/:::/.test(s) && (s.match(/::/g) || []).length < 2 && s.split(':').length <= 8 && (s.includes('::') || s.split(':').length == 8 || /\./.test(s)) && s.split(':').every((p) => p.length <= 4 || isIp4(p));
const bits = (s, max) => uint(s) && +s <= max;
const net4 = (s, need) => { const [ a, m ] = s.split('/'); return isIp4(a) && (m == null ? !need : bits(m, 32) || data.maskbits(m) != null); };
const net6 = (s, need) => { const [ a, m ] = s.split('/'); return isIp6(a) && (m == null ? !need : bits(m, 128)); };
const isMac = (s) => /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(s);
const port = (s) => uint(s) && +s >= 1 && +s <= 65535;

const VALID = {
	ip4: [ isIp4, 'IPv4 address' ],
	ip6: [ isIp6, 'IPv6 address' ],
	ip: [ (s) => isIp4(s) || isIp6(s), 'IP address' ],
	cidr4: [ (s) => net4(s, true), 'address/prefix, for example 192.168.1.1/24' ],
	cidr6: [ (s) => net6(s, true), 'address/prefix, for example fd00::1/64' ],
	cidr: [ (s) => net4(s, true) || net6(s, true), 'address/prefix' ],
	net4: [ (s) => net4(s), 'IPv4 address or network' ],
	net: [ (s) => net4(s) || net6(s), 'IP address or network' ],
	notnet: [ (s) => { const x = s.replace(/^!\s*/, ''); return net4(x) || net6(x) || /^[^-]+-[^-]+$/.test(x) && x.split('-').every((y) => isIp4(y) || isIp6(y)); }, 'IP address, network or range, "!" negates' ],
	mac: [ isMac, 'MAC address' ],
	notmac: [ (s) => isMac(s.replace(/^!\s*/, '')), 'MAC address' ],
	port: [ port, 'port number' ],
	ports: [ (s) => s.replace(/^!\s*/, '').split(/[-:]/).every(port) && s.split(/[-:]/).length <= 2, 'port or range, for example 8000-8080' ],
	host: [ (s) => /^[a-z0-9_]([a-z0-9_.-]*[a-z0-9_])?$/i.test(s) || isIp4(s) || isIp6(s), 'host name or address' ],
	hostname: [ (s) => /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/i.test(s) && s.length < 64, 'letters, digits and "-"' ],
	uint: [ uint, 'number' ],
	id: [ (s) => /^[a-z0-9_]+$/i.test(s) && s.length <= 15, 'up to 15 letters, digits and "_"' ],
	dev: [ (s) => /^[^\s\/:]{1,15}$/.test(s), 'interface name, up to 15 characters' ],
	key: [ (s) => /^[a-z0-9+\/]{43}=$/i.test(s), 'base64 key' ],
	lease: [ (s) => /^(\d+[smhdw]?|infinite)$/.test(s), 'time, for example 12h' ]
};

/* valid: name, [ min, max ] or function returning an error text */
function check(f, v, all) {
	if (data.empty(v))
		return f.req ? tr('required') : null;

	if (!f.valid)
		return null;

	if (typeof(f.valid) == 'function')
		return f.valid(v, all);

	if (Array.isArray(f.valid))
		return uint(v) && +v >= f.valid[0] && +v <= f.valid[1] ? null : tr('number') + ' ' + f.valid[0] + '..' + f.valid[1];

	const r = VALID[f.valid];

	return r[0](String(v)) ? null : tr(r[1]);
}

/* ---------------------------------------------------------------- controls */

const ibtn = (icon, title, click, cls) => wb.btn({ icon, title: tr(title), cls: 'flat edge ' + (cls || ''), click });

/* single control: { el, get, set, focus, error(on) } */
function control(f, onchange, form) {
	const items = () => {
		const l = typeof(f.items) == 'function' ? f.items(form.values) : f.items;

		return (l || []).map((i) => typeof(i) == 'object' ? i : { value: i, text: i });
	};

	if (f.type == 'combo') {
		const c = wb.combo({ items: items(), value: '', editable: f.custom, placeholder: f.placeholder, onchange: (v) => onchange(v), reload: () => items() });

		return { el: c, get: () => c.value ?? '', set: (v) => { c.setItems(items(), v ?? ''); }, focus: () => c.input.focus(), error: (on) => c.classList.toggle('err', on), ro: (on) => c.classList.toggle('ro', on) };
	}

	if (f.type == 'area') {
		const t = E('textarea', { 'rows': f.rows || 6, 'spellcheck': 'false', 'wrap': 'off', 'input': () => onchange(t.value) });

		return { el: t, get: () => t.value, set: (v) => { t.value = v ?? ''; }, focus: () => t.focus(), error: (on) => t.classList.toggle('err', on), ro: (on) => { t.readOnly = on; } };
	}

	const i = E('input', { 'type': f.type == 'secret' && wb.settings.hidePasswords ? 'password' : 'text', 'class': 'wbf', 'spellcheck': 'false', 'autocomplete': f.type == 'secret' ? 'new-password' : 'off', 'placeholder': f.placeholder || null });

	i.addEventListener('input', () => onchange(i.value.trim()));
	/* tabbing into a field selects its content */
	i.addEventListener('focus', () => { if (!i.matches(':active')) i.select(); });

	let el = i;

	if (f.post || f.gen) {
		el = E('div', { 'class': 'wbpost' }, [ i, f.post ? E('span', {}, [ f.post ]) : '', f.gen ? ibtn('reload', 'Generate', async (ev) => { const b = ev.currentTarget; b.disabled = true; try { i.value = await f.gen(form); onchange(i.value); } finally { b.disabled = false; } }) : '' ]);
	}

	return { el, get: () => i.value.trim(), set: (v) => { if (i !== document.activeElement || i.value.trim() != (v ?? '')) i.value = v ?? ''; }, focus: () => { i.focus(); i.select(); }, error: (on) => i.classList.toggle('err', on), ro: (on) => { i.readOnly = on; } };
}

/* -------------------------------------------------------------------- graph */

const COLORS = [ 'var(--cyan)', 'var(--green)' ];
const NS = 'http://www.w3.org/2000/svg';
const S = (n, a, c) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); (c || []).forEach((x) => e.appendChild(x)); return e; };

/* WGraph: newest sample at the right, 2 px per point, five grid lines, legend below */
function graph(f) {
	const area = E('div', { 'class': 'ga' }), ys = E('div', { 'class': 'gy' }), lg = E('div', { 'class': 'gl' });
	const el = E('div', { 'class': 'wbgraph' }, [ E('div', { 'class': 'gm' }, [ area, ys ]), lg ]);
	const line = E('i', { 'class': 'gx', 'hidden': true });
	const legend = f.series.map((s, i) => {
		const v = E('b', {}, [ ' ' ]);

		lg.appendChild(E('div', {}, [ E('i', { 'style': 'background:' + COLORS[i] }), E('span', {}, [ v, E('small', {}, [ tr(s.name) ]) ]) ]));

		return v;
	});
	let rows = [], frozen = false;

	const draw = () => {
		const w = area.clientWidth, h = area.clientHeight;

		if (!w || !h)
			return;

		const n = Math.ceil(w / 2) + 1, view = rows.slice(-n), off = w - (view.length - 1) * 2;
		const top = Math.max(f.min || 1, ...view.map((r) => Math.max(...f.series.map((s) => r[s.i]))));
		const mag = Math.pow(10, Math.floor(Math.log10(top))), max = [ 1, 2, 2.5, 5, 10 ].map((k) => k * mag).find((k) => k >= top) || top;
		const svg = S('svg', { width: w, height: h });

		for (let i = 0; i <= 5; i++)
			svg.appendChild(S('path', { d: 'M0 %dH%d'.format(Math.min(h - 1, Math.round(h * i / 5)), w), 'class': 'gg', 'transform': 'translate(0 .5)' }));

		f.series.forEach((s, k) => {
			if (view.length > 1)
				svg.appendChild(S('path', { 'class': 'gs', 'style': 'stroke:' + COLORS[k], d: view.map((r, i) => (i ? 'L' : 'M') + (off + i * 2) + ' ' + (h - 1.5 - (h - 3) * r[s.i] / max).toFixed(1)).join('') }));

			legend[k].textContent = view.length ? f.fmt(view[view.length - 1][s.i]) : '';
		});

		area.replaceChildren(svg, line);
		ys.replaceChildren(...[ 5, 4, 3, 2, 1, 0 ].map((i) => E('span', {}, [ f.fmt(max * i / 5) ])));
	};

	area.addEventListener('pointerdown', () => { frozen = true; });
	window.addEventListener('pointerup', () => { frozen = false; });
	area.addEventListener('pointermove', (ev) => {
		const b = area.getBoundingClientRect(), ago = Math.round((b.right - ev.clientX) / 2), r = rows[rows.length - 1 - ago];

		line.hidden = !r;
		line.style.left = (ev.clientX - b.left) + 'px';

		if (r)
			wb.showTip([ E('b', {}, [ '-' + ago * (f.step || 1) + ' s' ]), f.series.map((s) => f.fmt(r[s.i]) + ' (' + tr(s.name) + ')').join('\n') ], true, [ ev.clientX, ev.clientY ]);
		else
			wb.hideTip();
	});
	area.addEventListener('pointerleave', () => { line.hidden = true; wb.hideTip(); });
	new ResizeObserver(draw).observe(area);

	return { el, update() { if (!frozen) { rows = f.live() || []; draw(); } } };
}

/* -------------------------------------------------------------------- field */

class Field {
	constructor(f, form) {
		this.f = f;
		this.form = form;
		this.touched = false;
		this.wide = /^(area|graph|table|sep)$/.test(f.type);
		this.lb = E('label', { 'class': 'fl' + (this.wide ? ' w' : '') }, [ f.label ? tr(f.label) : '' ]);
		this.ct = E('div', { 'class': 'fv' + (this.wide ? ' w' : '') + (f.type == 'combo' || f.multi ? ' c' : f.type == 'area' ? ' a' : '') });
		this.er = E('div', { 'class': 'fe', 'hidden': true });

		if (f.help) {
			this.lb.classList.add('h');
			wb.tip(this.lb, () => [ E('b', {}, [ tr(f.label) + ':' ]), tr(f.help) ]);
		}

		this.lb.addEventListener('click', () => this.focus());
		this.build();
	}

	get live() { return !!(this.f.live || this.f.type == 'sep' || this.f.type == 'button'); }
	ro() { return !!(this.form.ro || (typeof(this.f.ro) == 'function' ? this.f.ro(this.form.values) : this.f.ro)); }

	build() {
		const f = this.f;

		if (f.type == 'sep')
			return this.ct.append(E('div', { 'class': 'sep' }));

		if (f.type == 'graph') {
			this.g = graph(f);

			return this.ct.append(this.g.el);
		}

		if (f.type == 'table') {
			this.t = new tbl.Table(Object.assign({ cls: 'infrm', key: null }, f.table));

			return this.ct.append(this.t.el);
		}

		if (f.type == 'button')
			return this.ct.append(wb.btn({ text: tr(f.text), click: () => f.click(this.form.values, this.form) }));

		if (f.live) {
			this.out = E('input', { 'type': 'text', 'class': 'wbf', 'readonly': true, 'tabindex': -1 });

			if (f.type == 'bar') {
				this.bar = E('i');
				this.ct.append(E('div', { 'class': 'wbbar' }, [ this.out, E('span', {}, [ this.bar ]) ]));
			}
			else {
				this.ct.append(this.out);
			}

			return;
		}

		if (f.type == 'check') {
			this.box = E('input', { 'type': 'checkbox', 'change': () => this.form.change(this, this.box.checked) });
			this.ct.append(E('div', { 'class': 'ck' }, [ this.box, f.text ? E('span', { 'click': () => this.box.click() }, [ tr(f.text) ]) : '' ]));

			return;
		}

		this.ct.append(this.area = E('div', { 'class': 'fa' }), this.er);
	}

	/* redraw the control for the current value */
	draw(v) {
		const f = this.f, ro = this.ro();

		if (this.live)
			return;

		if (this.box) {
			this.box.checked = !!v;
			this.box.disabled = ro;

			return;
		}

		if (f.multi)
			return this.drawMulti(v || [], ro);

		if (f.opt && data.empty(v) && !this.open) {
			const b = ibtn('plus', 'Set', () => { this.open = true; this.draw(v); this.c?.focus(); });

			b.disabled = ro;
			this.c = null;
			this.area.className = 'fa no';
			this.area.replaceChildren(b, E('span', { 'class': 'fx', 'click': () => ro || b.click() }, [ f.placeholder ? tr(f.placeholder) : '' ]));

			return;
		}

		if (!this.c) {
			this.c = control(f, (x) => this.form.change(this, x), this.form);
			this.area.className = 'fa' + (f.opt ? ' op' : '');
			this.area.replaceChildren(this.c.el, f.opt ? ibtn('minus', 'Unset', () => { this.open = false; this.c = null; this.form.change(this, ''); this.draw(''); this.area.querySelector('button')?.focus(); }) : '');

			if (f.opt)
				this.c.el.addEventListener('keydown', (ev) => { if (ev.key == 'Backspace' && data.empty(this.c.get()) && ev.target.selectionStart === 0) { ev.preventDefault(); this.area.lastChild.click(); } });
		}

		this.c.set(v);
		this.c.ro(ro);

		if (f.opt)
			this.area.lastChild.hidden = ro;
	}

	drawMulti(v, ro) {
		const f = this.f, add = (i) => { const n = this.rows.map((r) => r.get()); n.splice(i, 0, ''); this.drawMulti(n, false); this.rows[i].focus(); };

		/* keep the controls while the user types */
		if (this.rows && this.rows.length == v.length && v.length) {
			this.rows.forEach((r, i) => { if (r.get() !== v[i]) r.set(v[i]); r.ro(ro); });

			return;
		}

		const push = () => this.form.change(this, this.rows.map((r) => r.get()).filter((x) => !data.empty(x)));

		this.rows = v.map((x) => { const c = control(f, push, this.form); c.set(x); c.ro(ro); return c; });
		this.area.className = 'fa mu' + (v.length ? '' : ' no');

		if (!v.length) {
			const b = ibtn('plus', 'Add', () => add(0));

			b.disabled = ro;

			return this.area.replaceChildren(b, E('span', { 'class': 'fx', 'click': () => ro || b.click() }, [ f.placeholder ? tr(f.placeholder) : '' ]));
		}

		this.area.replaceChildren(...this.rows.map((c, i) => E('div', { 'class': 'mr' }, [ c.el, ro ? '' : E('span', { 'class': 'pm' }, [
			ibtn('minus', 'Remove', () => { const n = this.rows.map((r) => r.get()); n.splice(i, 1); this.rows = null; this.drawMulti(n, false); push(); }),
			ibtn('plus', 'Add', () => add(i + 1))
		]) ])));
	}

	update() {
		const f = this.f;

		if (this.g)
			return this.g.update();

		if (this.t) {
			const m = f.live(this.form.values);

			return this.t.setModel(f.cols.map((c) => Object.assign({}, c, { text: tr(c.text) })), m);
		}

		if (f.live && this.out) {
			const v = f.live(this.form.values), t = Array.isArray(v) ? v[0] : v;

			if (this.out.value != (t ?? ''))
				this.out.value = t ?? '';

			if (this.bar)
				this.bar.style.width = wb.clamp(v[1] || 0, 0, 100) + '%';
		}
	}

	focus() { this.box ? this.box.focus() : this.c ? this.c.focus() : this.rows?.length ? this.rows[0].focus() : this.area?.querySelector('button')?.click(); }

	/* returns true when the value is acceptable */
	validate(force) {
		const f = this.f, v = this.form.values[f.id];

		if (this.live || this.box || !this.visible || this.ro())
			return this.mark(null), true;

		let err = null;

		if (f.multi) {
			if (f.req && !(v || []).length)
				err = tr('required');

			(this.rows || []).forEach((r) => {
				const x = r.get(), e = data.empty(x) ? null : check(Object.assign({}, f, { req: false }), x, this.form.values);

				r.error(!!e);
				err = err || e;
			});
		}
		else {
			err = this.open && data.empty(v) ? tr('required') : check(f, v, this.form.values);
			this.c?.error(!!err && (force || this.touched || !data.empty(v)));
		}

		const quiet = err && !force && !this.touched && data.empty(v);

		this.mark(quiet ? null : err);

		return !err;
	}

	mark(err) {
		this.er.hidden = !err;
		this.er.textContent = err || '';
		this.lb.classList.toggle('bad', !!err);
	}
}

/* --------------------------------------------------------------------- form */

class Form {
	/* o: { tabs: [ { title, show(v), fields } ], values, ro, onchange } */
	constructor(o) {
		this.o = o;
		this.ro = o.ro;
		this.values = Object.assign({}, o.values);
		this.orig = Object.assign({}, o.values);
		this.dirty = new Set();
		this.bar = E('div', { 'class': 'wbtabs' });
		this.top = E('div', { 'class': 'ftabs' }, [ this.bar ]);
		this.box = E('div', { 'class': 'wbform' });
		this.tabs = o.tabs.map((t, i) => {
			const tab = { def: t, on: i == 0, el: E('div', { 'class': 'fp' }), hd: E('div', { 'class': 'fh' }, [ tr(t.title || '') ]) };

			tab.btn = E('button', { 'type': 'button', 'click': (ev) => this.show(i, ev.shiftKey) }, [ tr(t.title || '') ]);
			tab.fields = t.fields.filter(Boolean).map((f) => new Field(f, this));
			tab.el.append(tab.hd, ...[].concat(...tab.fields.map((x) => [ x.lb, x.ct ])));
			this.bar.appendChild(tab.btn);
			this.box.appendChild(tab.el);

			return tab;
		});
		this.fields = [].concat(...this.tabs.map((t) => t.fields));
		this.sync(true);
	}

	show(i, keep) {
		const t = this.tabs[i];

		if (keep) {
			t.on = !t.on || this.tabs.filter((x) => x.on).length < 2;
		}
		else {
			this.tabs.forEach((x, k) => { x.on = k == i; });
			this.box.scrollTop = 0;
		}

		this.layout();
		this.update();
		this.o.onshow?.();
	}

	/* height of the visible tabs including the padding */
	content() {
		const cs = getComputedStyle(this.box);

		return this.tabs.reduce((h, t) => { if (t.el.hidden) return h; t.el.style.minHeight = '0'; const x = t.el.offsetHeight; t.el.style.minHeight = ''; return h + x; }, parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom));
	}

	next(d) {
		const l = this.tabs.filter((t) => !t.btn.hidden), i = l.findIndex((t) => t.on);

		this.show(this.tabs.indexOf(l[(i + d + l.length) % l.length]));
	}

	layout() {
		const vis = this.tabs.filter((t) => !t.btn.hidden);

		if (vis.length && !vis.some((t) => t.on))
			vis[0].on = true;

		const open = vis.filter((t) => t.on);

		this.tabs.forEach((t) => {
			t.btn.classList.toggle('on', t.on);
			t.el.hidden = !open.includes(t);
			t.hd.hidden = open.length < 2 || open[0] === t;
		});
		this.top.hidden = vis.length < 2;
	}

	/* visibility, values and errors */
	sync(all) {
		const v = this.values;

		this.tabs.forEach((t) => {
			const on = !t.def.show || !!t.def.show(v);

			t.btn.hidden = !on;
			t.fields.forEach((f) => {
				const was = f.visible;

				f.visible = on && (!f.f.show || !!f.f.show(v));
				f.lb.hidden = !f.visible || (f.wide && !f.f.label);
				f.ct.hidden = !f.visible;

				if (all || (f.visible && !was) || typeof(f.f.items) == 'function' && f.visible && !f.ct.contains(document.activeElement) || typeof(f.f.ro) == 'function')
					f.draw(v[f.f.id]);
			});
		});
		this.layout();
		this.update();

		return this.validate();
	}

	change(f, v) {
		const id = f.f.id;

		f.touched = true;
		this.values[id] = v;
		this.track(f);
		f.f.onchange?.(v, this);
		this.sync();
		this.o.onchange?.();
	}

	track(f) {
		const id = f.f.id, ch = !data.same(this.values[id] === '' ? null : this.values[id], this.orig[id] === '' ? null : this.orig[id]);

		ch ? this.dirty.add(id) : this.dirty.delete(id);
		f.lb.classList.toggle('chg', ch);
	}

	/* set a value from code, as if the user had typed it */
	put(id, v) {
		const f = this.fields.find((x) => x.f.id == id);

		this.values[id] = v;

		if (f) {
			f.touched = true;
			f.open = f.open || !data.empty(v);
			this.track(f);
			f.draw(v);
		}

		this.sync();
		this.o.onchange?.();
	}

	/* new values from the router; what the user edited stays */
	load(values) {
		let any = false;

		for (const k in values) {
			if (data.same(values[k], this.orig[k]))
				continue;

			this.orig[k] = values[k];

			if (!this.dirty.has(k)) {
				this.values[k] = values[k];
				any = true;
			}
		}

		this.fields.forEach((f) => { if (f.f.id) this.track(f); });

		if (any)
			this.fields.forEach((f) => { if (f.f.id && !f.ct.contains(document.activeElement)) f.draw(this.values[f.f.id]); });

		this.sync();
	}

	accept() {
		this.orig = Object.assign({}, this.values);
		this.dirty.clear();
		this.fields.forEach((f) => { f.lb.classList.remove('chg'); f.touched = false; });
	}

	update() { this.tabs.forEach((t) => t.on && t.fields.forEach((f) => f.visible && f.update())); }

	validate(force) {
		let first = null;

		this.fields.forEach((f) => { if (!f.validate(force) && !first) first = f; });
		this.tabs.forEach((t) => t.btn.classList.toggle('bad', t.fields.some((f) => f.lb.classList.contains('bad'))));

		if (first && force) {
			const i = this.tabs.findIndex((t) => t.fields.includes(first));

			if (!this.tabs[i].on)
				this.show(i);

			first.focus();
		}

		return !first;
	}

	focus() {
		const f = this.fields.find((x) => x.visible && !x.live && !x.ro() && (x.c || x.box || x.rows?.length) && this.tabs.some((t) => t.on && t.fields.includes(x)));

		f?.focus();
	}

	/* natural size over all tabs */
	measure() {
		const s = this.box.style, old = this.tabs.map((t) => t.el.hidden);
		let w = 0, h = 0;

		s.position = 'absolute';
		s.width = 'max-content';
		s.height = 'auto';
		s.flex = 'none';
		this.tabs.forEach((t) => { t.el.hidden = true; });
		this.tabs.forEach((t) => {
			if (t.btn.hidden)
				return;

			t.el.hidden = false;
			w = Math.max(w, this.box.offsetWidth);
			h = Math.max(h, this.box.offsetHeight);
			t.el.hidden = true;
		});
		this.tabs.forEach((t, i) => { t.el.hidden = old[i]; });
		[ 'position', 'width', 'height', 'flex' ].forEach((k) => { s[k] = ''; });

		return { w, h, t: this.top.hidden ? 0 : [].reduce.call(this.bar.children, (a, b) => a + (b.hidden ? 0 : b.scrollWidth + 1), 18) };
	}
}

return baseclass.extend({ Form, graph, VALID, check });
