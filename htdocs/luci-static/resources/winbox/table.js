'use strict';
'require baseclass';
'require winbox.wb as wbm';

const wb = wbm.api;
const tr = wb.tr;
const SEL = '__select', ORD = '__order';
const ruler = document.createElement('canvas').getContext('2d');

/* canvas text ignores the "tnum" feature, so digits and separators are measured in the document once */
const FIXED = '0123456789.,:;/-+%() ';
let advance = {}, advanceKey = null;

function advances() {
	const cs = getComputedStyle(document.body), key = [ cs.fontFamily, cs.fontSize, cs.fontWeight, cs.letterSpacing, document.fonts?.status ].join('|');

	if (key != advanceKey) {
		const box = E('div', { 'style': 'position:absolute;visibility:hidden;white-space:pre;left:-9999px;top:0' }, FIXED.split('').map((c) => E('span', { 'style': 'display:inline-block' }, [ c.repeat(20) ])));

		document.body.appendChild(box);
		advance = {};
		FIXED.split('').forEach((c, i) => { advance[c] = box.children[i].getBoundingClientRect().width / 20; });
		box.remove();
		advanceKey = key;
	}

	return advance;
}

function textWidth(s) {
	const adv = advances();
	let sum = 0;

	const rest = String(s).replace(/[\d.,:;\/\-+%() ]/g, (c) => { sum += adv[c]; return ''; });

	return sum + (rest ? ruler.measureText(rest).width : 0);
}

/* natural order: numbers, addresses and durations compare by value */
function sortKey(text) {
	const s = String(text ?? '').trim();
	let m;

	if ((m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d+))?/.exec(s)))
		return [ 0, (+m[1] * 16777216 + +m[2] * 65536 + +m[3] * 256 + +m[4]) * 64 + +(m[5] ?? 32), s ];

	if ((m = /^(?:(\d+)d\s*)?(?:(\d+)h\s*)?(?:(\d+)m(?:in)?\s*)?(?:(\d+)s)?$/.exec(s)) && s && /[dhms]/.test(s))
		return [ 0, (+(m[1] ?? 0)) * 86400 + (+(m[2] ?? 0)) * 3600 + (+(m[3] ?? 0)) * 60 + +(m[4] ?? 0), s ];

	if ((m = /^(-?\d+(?:\.\d+)?)\s*([KMGT]?)(i?)(?:B|bit|Bit)?(?:\/s)?\b/.exec(s)))
		return [ 0, +m[1] * Math.pow(m[3] ? 1024 : 1000, ' KMGT'.indexOf(m[2] || ' ')), s ];

	return [ 1, 0, s.toLowerCase() ];
}

function cmp(a, b) {
	return (a[0] - b[0]) || (a[1] - b[1]) || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0);
}

function inList(text, list) {
	return list.split(/[,;\s]+/).filter(Boolean).some((v) => {
		const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/.exec(v), t = /(\d+)\.(\d+)\.(\d+)\.(\d+)/.exec(text);

		if (m && t) {
			const ip = (x) => ((+x[1] << 24) | (+x[2] << 16) | (+x[3] << 8) | +x[4]) >>> 0;
			const mask = +m[5] ? (~0 << (32 - +m[5])) >>> 0 : 0;

			return (ip(m) & mask) == (ip(t) & mask);
		}

		return text.toLowerCase() == v.toLowerCase();
	});
}

const OPS = [
	[ 'contains', (t, v) => t.toLowerCase().includes(v.toLowerCase()) ],
	[ 'contains not', (t, v) => !t.toLowerCase().includes(v.toLowerCase()) ],
	[ 'is', (t, v) => t.toLowerCase() == v.toLowerCase() ],
	[ 'is not', (t, v) => t.toLowerCase() != v.toLowerCase() ],
	[ 'in', inList ],
	[ 'not in', (t, v) => !inList(t, v) ]
];

/*
 * opts: {
 *   key, add: { text, click, popup() }, canToggle, onToggle(rows, on), canRemove(rows), onRemove(rows),
 *   onOpen(row), actions(rows) -> [{ text, click, enabled, config }], canReorder, onMove(rows, target, after),
 *   onLive(on), names(rows), status, alwaysConfirm
 * }
 */
class Table {
	constructor(o) {
		this.o = o;
		this.columns = [];
		this.rows = [];
		this.view = [];
		this.sel = new Set();
		this.cur = null;
		this.pool = new Map();
		this.hits = [];
		this.hit = -1;
		this.filters = null;
		this.live = true;
		this.st = Object.assign({ order: null, hidden: {}, widths: {}, sort: [], tools: 0 }, o.key ? wb.store('tbl.' + o.key) : null);
		this.build();
	}

	save() {
		if (this.o.key)
			wb.store('tbl.' + this.o.key, this.st);
	}

	/* ------------------------------------------------------------- structure */

	build() {
		const o = this.o;

		this.bar = E('div', { 'class': 'bar' });
		this.flt = E('div', { 'class': 'flt', 'hidden': true });
		this.hrow = E('div', { 'class': 'rw' });
		this.hclip = E('div', { 'class': 'cl' }, [ this.hrow ]);
		this.setBtn = wb.btn({ icon: 'menu', cls: 'flat set', title: tr('Table settings'), click: () => this.settingsPopup(this.setBtn) });
		this.th = E('div', { 'class': 'hb' }, [ this.hclip, this.setBtn ]);
		this.cv = E('div', { 'class': 'cv' });
		this.cu = E('div', { 'class': 'cu' });
		this.em = E('div', { 'class': 'em', 'hidden': true });
		this.cv.appendChild(this.cu);
		this.bd = E('div', { 'class': 'bd' }, [ this.cv ]);
		this.ft = E('div', { 'class': 'ft' });
		this.rt = E('div', { 'class': 'rt', 'hidden': true });
		this.mn = E('div', { 'class': 'mn' }, [ this.bar, this.flt, this.th, this.bd, this.em, this.ft ]);
		this.el = E('div', { 'class': 'wbt ' + (o.cls || ''), 'tabindex': 0 }, [ this.mn, this.rt ]);

		this.bd.addEventListener('scroll', () => {
			this.hrow.style.transform = 'translateX(%dpx)'.format(-this.bd.scrollLeft);
			this.paint();
		}, { passive: true });

		/* little room: the tools move from the side into the toolbar */
		this.ro = new ResizeObserver(() => {
			const n = this.el.clientWidth > 0 && this.el.clientWidth < 440 * wb.settings.uiSize / 12;

			if (n != !!this.narrow) {
				this.narrow = n;
				this.buildTools();
			}

			this.layoutBar();
			this.paint();
		});
		this.ro.observe(this.el);
		this.ro.observe(this.mn);
		this.el.addEventListener('keydown', (ev) => this.onkey(ev));
		this.mouse();
		this.buildBar();
		this.buildFoot();
		this.seps();

		/* widths measured before the web font arrived are off */
		if (document.fonts?.status == 'loading')
			document.fonts.ready.then(() => { this.auto = {}; this.el.isConnected && this.refresh(); });

		wb.watch(this.watcher = () => {
			if (this.el.isConnected) {
				this.seps();
				this.pool.forEach((r) => r.el.remove());
				this.pool.clear();
				this.refresh();
				this.buildTools();
			}
		});
	}

	seps() { this.el.classList.toggle('seps', wb.settings.hasTableColumnSeparator); }

	destroy() {
		this.ro.disconnect();
		this.el.remove();
	}

	rh() { return Math.round(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lh')) + 2 * Math.round(wb.settings.tableRowPadding * wb.settings.spacingSize / 12)); }

	buildBar() {
		const o = this.o, b = this.bar, vl = () => E('span', { 'class': 'vl' });

		b.replaceChildren();

		if (o.add) {
			this.newBtn = wb.btn({ icon: 'add', text: o.add.text || tr('New'), cls: 'flat', ind: o.add.menu ? 'chevs' : null, click: () => this.doAdd() });
			b.append(this.newBtn, vl());
		}

		const act = (text, icon, badge, click) => wb.btn({ icon, badge, text, cls: 'flat act', title: () => this.compact ? text : null, click });

		if (o.canToggle) {
			this.enBtn = act(tr('Enable'), 'play', 'g', () => this.doToggle(true));
			this.disBtn = act(tr('Disable'), 'pause', 'd', () => this.doToggle(false));
			b.append(this.enBtn, this.disBtn);
		}

		if (o.onRemove) {
			this.remBtn = act(tr('Remove'), 'close', 'r', () => this.doRemove());
			b.append(this.remBtn);
		}

		if (o.onComment) {
			this.comBtn = act(tr('Comment'), 'comment', null, () => this.doComment());
			b.append(this.comBtn);
		}

		this.tools = E('span', { 'style': 'display:contents' });
		this.findBtn = wb.btn({ icon: 'find', text: tr('Find'), cls: 'flat', icls: 's12', title: tr('Find text') + ' (Ctrl+F)\n' + tr('Open row') + ' (Ctrl+Enter)', click: () => this.openFind() });
		this.fltBtn = wb.btn({ icon: 'filter', text: tr('Filter'), cls: 'flat', click: () => this.toggleFilter() });
		this.panBtn = wb.btn({ icon: 'panel', cls: 'flat', title: () => tr(this.toolsRight() ? 'Collapse tools' : 'Expand tools'), click: () => { this.st.tools = this.toolsRight() ? 2 : 1; this.save(); this.buildTools(); } });
		this.panBtn.hidden = true;
		b.append(this.tools, E('span', { 'class': 'sp' }), this.findBtn, this.fltBtn, this.panBtn);
	}

	toolsRight() { return this.st.tools ? this.st.tools == 1 : !wb.settings.tableToolsInToolbar && !this.narrow; }

	/* Actions / Configuration groups, in the right panel or in the toolbar */
	buildTools() {
		const rows = this.selected();
		const list = this.o.actions ? this.o.actions(rows) : [];
		const groups = [
			{ key: 'a', title: tr('Actions'), icon: 'acts', list: list.filter((a) => !a.config) },
			{ key: 'c', title: tr('Configuration'), icon: 'wrench', list: list.filter((a) => a.config) }
		].filter((g) => g.list.length);
		const right = this.toolsRight();
		const sig = JSON.stringify([ right, groups.map((g) => g.list.map((a) => [ a.text, a.enabled ])) ]);

		this.actionList = list;

		if (sig == this.toolSig)
			return;

		this.toolSig = sig;
		this.panBtn.hidden = !groups.length;
		this.rt.hidden = !(right && groups.length);
		this.rt.replaceChildren();
		this.tools.replaceChildren();

		const run = (a) => () => this.actionList.find((x) => x.text == a.text)?.click();

		groups.forEach((g, i) => {
			if (right) {
				this.rt.appendChild(E('div', { 'class': 'wbrm' }, [
					E('div', { 'class': 'hh' }, [ wb.icon(g.icon), g.title ]),
					...g.list.map((a) => {
						const b = wb.btn({ text: a.text, cls: 'flat', click: run(a) });

						b.disabled = a.enabled === false;

						return b;
					})
				]));
			}
			else {
				const c = wb.icon('chevs', 'fade');

				c.classList.add('c');

				const tg = E('span', { 'class': 'tg' + (i == groups.length - 1 ? ' last' : '') }, [
					E('span', { 'class': 'gi' }, [ wb.icon(g.icon), c ]),
					...g.list.map((a) => {
						const b = wb.btn({ text: a.text, cls: 'flat', click: run(a) });

						b.disabled = a.enabled === false;

						return b;
					})
				]);
				const more = wb.btn({ icon: 'chevs', cls: 'flat more', title: tr('More') + ' ' + g.title, click: () => {
					const hidden = g.list.filter((a, n) => tg.children[n + 1].hidden);
					const r = more.getBoundingClientRect();

					wb.menu(r.left, r.bottom, hidden.map((a) => ({ text: a.text, enabled: a.enabled, click: run(a) })));
				} });

				more.hidden = true;
				tg.append(more);
				this.tools.append(tg);
			}
		});

		this.layoutBar();
	}

	/* collapse action buttons to icons first, then move tool buttons into overflow menus */
	layoutBar() {
		const b = this.bar, acts = b.querySelectorAll('.act');
		const over = () => b.scrollWidth > b.clientWidth + 1;

		if (!b.clientWidth)
			return;

		this.compact = false;
		acts.forEach((n) => n.querySelector('.tx').hidden = false);

		const groups = [].slice.call(this.tools.querySelectorAll('.tg')), text = [ this.findBtn, this.fltBtn ].map((n) => n.querySelector('.tx'));

		text.forEach((n) => { n.hidden = false; });

		groups.forEach((g) => [].forEach.call(g.children, (n) => { n.hidden = n.classList.contains('more'); }));

		if (over()) {
			this.compact = true;
			acts.forEach((n) => n.querySelector('.tx').hidden = true);
		}

		for (let guard = 0; over() && guard < 60; guard++) {
			const g = groups.filter((x) => x.querySelector('.wbb:not(.more):not([hidden])')).sort((x, y) => y.offsetWidth - x.offsetWidth)[0];

			if (!g)
				break;

			const list = g.querySelectorAll('.wbb:not(.more):not([hidden])');

			list[list.length - 1].hidden = true;
			g.querySelector('.more').hidden = false;
		}

		if (over())
			text.forEach((n) => { n.hidden = true; });
	}

	buildFoot() {
		this.cnt = E('span', { 'class': 'n' }, [ '0' ]);
		this.fcnt = E('span');
		this.scnt = E('span');
		this.ficon = wb.icon('filter');
		this.sicon = wb.icon('check');
		this.stat = E('span', { 'class': 'st' });
		this.liveBtn = wb.btn({ icon: 'play', text: tr('Live'), cls: 'flat', click: () => {
			this.live = !this.live;
			this.liveBtn.querySelector('.ic').replaceWith(wb.icon(this.live ? 'play' : 'pause'));
			this.liveBtn.querySelector('.tx').textContent = tr(this.live ? 'Live' : 'Paused');
			this.o.onLive(this.live);
		} });
		this.ft.append(this.cnt, this.ficon, this.fcnt, this.sicon, this.scnt);

		if (this.o.onLive)
			this.ft.append(E('span', { 'class': 'vl' }), this.liveBtn, E('span', { 'class': 'vl' }));

		this.ft.append(E('span', { 'class': 'sp' }), this.stat);
	}

	foot() {
		const f = this.view.length != this.rows.length, s = this.sel.size;

		this.cnt.textContent = this.rows.length;
		this.ficon.style.display = this.fcnt.style.display = f ? '' : 'none';
		this.fcnt.textContent = this.view.length;
		this.sicon.style.display = this.scnt.style.display = s ? '' : 'none';
		this.scnt.textContent = s;
		this.stat.textContent = this.o.status?.() || '';

		[ this.enBtn, this.disBtn, this.comBtn ].forEach((b) => b && (b.disabled = !s || (this.o.canRemove && this.selected().every((r) => r.fixed && !this.o.canRemove([ r ])))));

		if (this.remBtn)
			this.remBtn.disabled = !s || (this.o.canRemove && !this.o.canRemove(this.selected()));

		this.em.hidden = this.view.length > 0;
		this.em.textContent = this.rows.length ? tr('no item found...') : (this.placeholder || tr('No entries'));
	}

	/* ------------------------------------------------------------------ data */

	setModel(columns, rows, placeholder) {
		const colSig = columns.map((c) => c.id + '\u0001' + c.text).join('\u0002');

		this.placeholder = placeholder;
		this.rows = rows;

		if (colSig != this.colSig) {
			this.colSig = colSig;
			this.columns = columns;
			this.pool.forEach((r) => r.el.remove());
			this.pool.clear();
		}
		else {
			this.columns = columns;
		}

		/* a log stays at its end while the user looks at the end */
		const stick = this.o.stick && this.bd.scrollTop + this.bd.clientHeight >= this.cv.offsetHeight - 4;
		const ids = new Set(rows.map((r) => r.id));

		this.sel.forEach((id) => { if (!ids.has(id)) this.sel.delete(id); });

		if (this.cur != null && !ids.has(this.cur))
			this.cur = null;

		this.refresh();

		if (stick && !this.st.sort.length)
			this.bd.scrollTop = this.cv.offsetHeight;
	}

	refresh() {
		this.recalcView();
		this.drawHead();
		this.paint(true);
		this.foot();
		this.buildTools();
	}

	cols() {
		const all = [ { id: SEL, text: '', fixed: true } ];

		if (this.o.canReorder)
			all.push({ id: ORD, text: '#', fixed: true });

		const order = this.st.order || [];
		const pos = (c, i) => { const p = order.indexOf(c.id); return p < 0 ? 1000 + i : p; };

		return all.concat(this.columns.map((c, i) => [ pos(c, i), c ]).sort((a, b) => a[0] - b[0]).map((x) => x[1])).filter((c) => !this.st.hidden[c.id] && !(c.autohide && this.st.hidden[c.id] === undefined));
	}

	font(w) { const cs = getComputedStyle(document.body); return '%s %s %s'.format(w || cs.fontWeight, cs.fontSize, cs.fontFamily); }

	natural(c, full) {
		const pad = 12 * wb.settings.spacingSize / 12, fs = wb.settings.uiSize;

		if (c.id == SEL)
			return Math.round(fs * 1.17 + pad);

		ruler.font = this.font(550);

		let w = textWidth(c.text) + pad + 4 + fs;

		ruler.font = this.font();
		(full ? this.rows.slice(0, 4000) : this.rows.length > 120 ? this.rows.slice(0, 80).concat(this.rows.slice(-40)) : this.rows).forEach((r) => {
			const x = r.cells[c.id];
			let cw;

			if (c.id == ORD)
				cw = textWidth(this.rows.length);
			else if (x)
				cw = (x.w ?? textWidth(x.t || '')) + (x.icon ? fs : 0) + (x.pct != null ? 56 * fs / 12 : 0);

			if (cw)
				w = Math.max(w, cw + pad + 2);
		});

		return Math.ceil(full ? w : Math.min(w, (c.max || 260) * fs / 12));
	}

	width(c) {
		const min = 3 * wb.settings.uiSize * .55 + 12;

		if (c.id == SEL)
			return this.natural(c);

		if (this.st.widths[c.id])
			return Math.max(min, this.st.widths[c.id] * wb.settings.uiSize / 12);

		const key = c.id + '|' + wb.settings.uiSize;

		this.auto = this.auto || {};

		/* grow automatically while the user has not set a width, never shrink */
		return (this.auto[key] = Math.max(this.auto[key] || 0, this.natural(c), min));
	}

	cellText(r, id) {
		if (id == ORD)
			return String(this.rows.indexOf(r));

		return r.cells[id]?.t ?? '';
	}

	recalcView() {
		let v = this.rows;
		const f = this.filters?.filter((x) => x.value !== '');

		if (f?.length)
			v = v.filter((r) => f.every((x) => {
				const fn = OPS[x.op][1], neg = /not/.test(OPS[x.op][0]);

				if (x.col)
					return fn(this.cellText(r, x.col), x.value);

				return neg ? this.columns.every((c) => fn(this.cellText(r, c.id), x.value)) : this.columns.some((c) => fn(this.cellText(r, c.id), x.value));
			}));

		const sort = this.st.sort.filter((s) => s.id == ORD || this.columns.some((c) => c.id == s.id));

		if (sort.length) {
			const keys = new Map(v.map((r) => [ r, sort.map((s) => s.id == ORD ? [ 0, this.rows.indexOf(r), '' ] : r.cells[s.id]?.k ? [ 1, 0, r.cells[s.id].k ] : sortKey(this.cellText(r, s.id))) ]));

			v = v.slice().sort((a, b) => {
				const ka = keys.get(a), kb = keys.get(b);

				for (let i = 0; i < sort.length; i++) {
					const c = cmp(ka[i], kb[i]);

					if (c)
						return sort[i].desc ? -c : c;
				}

				return 0;
			});
		}

		this.view = v;

		if (this.findText)
			this.findAll();
	}

	/* ---------------------------------------------------------------- header */

	drawHead() {
		const cols = this.cols();
		let x = 0;

		this.layout = cols.map((c) => { const w = Math.round(this.width(c)), r = { c, x, w }; x += w; return r; });
		this.total = x;

		/* live updates leave an unchanged header alone */
		const sig = JSON.stringify([ this.layout.map((l) => [ l.c.id, l.c.text, l.x, l.w ]), this.st.sort, this.view.length > 0 && this.view.every((r) => this.sel.has(r.id)), this.sel.size > 0 ]);

		if (sig == this.headSig && !this.headDirty)
			return;

		this.headSig = sig;
		this.headDirty = false;
		this.hrow.style.width = x + 'px';
		this.hrow.replaceChildren(...this.layout.map((l, i) => {
			const c = l.c, s = this.st.sort.findIndex((q) => q.id == c.id);
			const el = E('div', { 'class': 'hc' + (c.id == SEL ? ' sc' : ''), 'style': 'left:%dpx;width:%dpx'.format(l.x, l.w), 'data-i': i });

			if (c.id == SEL) {
				const n = this.view.length && this.view.every((r) => this.sel.has(r.id));

				this.allBox = E('i', { 'class': 'wbcb' + (n ? ' on' : this.sel.size ? ' part' : '') });
				el.appendChild(this.allBox);

				return el;
			}

			const t = E('span', {}, [ c.text ]);

			wb.tip(t, () => t.scrollWidth > t.clientWidth ? c.text : null);
			el.appendChild(t);

			if (s >= 0)
				el.appendChild(wb.icon('chevs', (this.st.sort[s].desc ? '' : 'up') + (s ? ' s2' : '')));

			el.appendChild(E('i', { 'class': 'gr' }));

			return el;
		}));
	}

	/* ------------------------------------------------------------------ body */

	paint(force) {
		if (!this.layout)
			return;

		const rh = this.rh(), H = this.bd.clientHeight, top = this.bd.scrollTop;
		const a = Math.max(0, Math.floor(top / rh) - 6), b = Math.min(this.view.length, Math.ceil((top + H) / rh) + 6);
		const used = new Set();

		this.cv.style.height = (this.view.length * rh) + 'px';
		this.cv.style.width = Math.max(this.total, this.bd.clientWidth) + 'px';

		for (let i = a; i < b; i++) {
			const r = this.view[i];
			let p = this.pool.get(r.id);

			used.add(r.id);

			if (!p) {
				p = { el: E('div', { 'class': 'ro' }), sig: null };
				this.pool.set(r.id, p);
				this.cv.insertBefore(p.el, this.cu);
				force = force || true;
			}

			p.el.style.top = (i * rh) + 'px';
			p.el.style.height = rh + 'px';
			p.el.style.width = '100%';
			p.el.dataset.i = i;
			p.el.className = 'ro' + (this.sel.has(r.id) ? ' se' : '') + (r.disabled ? ' dis' : '') + (r.cls ? ' ' + r.cls : '');

			if (force || !p.sig)
				this.fillRow(p, r, i);
		}

		this.pool.forEach((p, id) => {
			if (!used.has(id)) {
				p.el.remove();
				this.pool.delete(id);
			}
		});

		const ci = this.cur == null ? -1 : this.view.findIndex((r) => r.id == this.cur);

		this.cu.classList.toggle('on', ci >= 0);
		this.cu.style.top = (ci * rh - (ci ? 1 : 0)) + 'px';
		this.cu.style.height = (rh + (ci ? 1 : 0)) + 'px';
	}

	fillRow(p, r, i) {
		const hit = this.hits[this.hit];
		const sig = this.layout.map((l) => {
			const x = r.cells[l.c.id];

			return l.c.id + l.x + '.' + l.w + (l.c.id == SEL ? this.sel.has(r.id) : l.c.id == ORD ? this.rows.indexOf(r) : x ? (x.sig ?? x.t) + (x.icon || '') + (x.pct ?? '') : '');
		}).join('\u0001') + (this.findText || '') + (hit && hit.r === r ? hit.c + hit.s : '');

		if (p.sig === sig)
			return;

		p.sig = sig;
		p.el.replaceChildren(...this.layout.map((l) => {
			const c = l.c, x = r.cells[c.id];
			const el = E('div', { 'class': 'ce' + (c.align == 'right' ? ' ra' : ''), 'style': 'left:%dpx;width:%dpx'.format(l.x, l.w), 'data-c': c.id });

			if (c.id == SEL) {
				el.classList.add('sc');
				el.appendChild(E('i', { 'class': 'wbcb' + (this.sel.has(r.id) ? ' on' : '') }));

				return el;
			}

			if (c.id == ORD) {
				el.append(this.rows.indexOf(r));

				return el;
			}

			if (!x)
				return el;

			if (x.icon)
				el.appendChild(wb.icon(x.icon, 's12 ' + (r.disabled ? 'fade' : x.icls || '')));

			if (x.box != null) {
				el.appendChild(E('i', { 'class': 'wbcb' + (x.box ? ' on' : '') }));
			}
			else if (x.flag != null) {
				if (x.t)
					el.appendChild(E('span', { 'class': 'fl' }, [ x.t ]));
			}
			else if (x.n) {
				const n = E('span', { 'class': 'tx' });

				x.n.forEach((y) => n.appendChild(y.cloneNode(true)));
				el.appendChild(n);
			}
			else {
				const n = E('span', { 'class': 'tx' });

				this.mark(n, x.t ?? '', r, c.id);
				el.appendChild(n);
			}

			if (x.pct != null)
				el.appendChild(E('span', { 'class': 'pb' }, [ E('i', { 'style': 'width:%d%%'.format(wb.clamp(x.pct, 0, 100)) }) ]));

			if (x.title || x.t)
				wb.tip(el, () => {
					const n = el.querySelector('.tx'), cut = n && n.scrollWidth > n.clientWidth;

					return [ cut ? x.t : null, x.title ].filter(Boolean).join('\n') || null;
				});

			return el;
		}));
	}

	mark(n, text, r, id) {
		const q = this.findText?.toLowerCase();

		if (!q || !text.toLowerCase().includes(q))
			return n.append(text);

		const hit = this.hits[this.hit];

		for (let p = 0; ;) {
			const i = text.toLowerCase().indexOf(q, p);

			if (i < 0)
				return n.append(text.slice(p));

			n.append(text.slice(p, i), E('mark', { 'class': hit && hit.r === r && hit.c == id && hit.s == i ? 'cur' : '' }, [ text.slice(i, i + q.length) ]));
			p = i + q.length;
		}
	}

	scrollTo(i, mode) {
		const rh = this.rh(), H = this.bd.clientHeight, t = i * rh;

		if (mode == 'center')
			this.bd.scrollTop = t - (H - rh) / 2;
		else if (t < this.bd.scrollTop)
			this.bd.scrollTop = t;
		else if (t + rh > this.bd.scrollTop + H)
			this.bd.scrollTop = t + rh - H;
	}

	/* ------------------------------------------------------------- selection */

	selected() { return this.rows.filter((r) => this.sel.has(r.id)); }
	index(id) { return this.view.findIndex((r) => r.id == id); }

	select(ids, cur) {
		this.sel = new Set(ids);

		if (cur !== undefined)
			this.cur = cur;

		this.selChanged();
	}

	range(a, b) {
		const i = this.index(a), j = this.index(b);

		return this.view.slice(Math.min(i, j), Math.max(i, j) + 1).map((r) => r.id);
	}

	selChanged() {
		this.drawHead();
		this.paint(true);
		this.foot();
		this.buildTools();
		this.o.onSelect?.(this.selected());
	}

	click(ev, r, right) {
		const on = this.sel.has(r.id);

		if (right) {
			if (!on)
				this.select([ r.id ], r.id);

			return;
		}

		if (ev.ctrlKey || ev.metaKey) {
			const s = new Set(this.sel);

			on ? s.delete(r.id) : s.add(r.id);
			this.select(s, r.id);
		}
		else if (ev.shiftKey) {
			this.select(this.range(this.cur ?? r.id, r.id), r.id);
		}
		else {
			this.select([ r.id ], r.id);
		}
	}

	mouse() {
		let press = null;
		const rowAt = (ev) => { const el = ev.target.closest('.ro'); return el && this.view[+el.dataset.i]; };

		this.bd.addEventListener('pointerdown', (ev) => {
			const r = rowAt(ev);

			if (!r || ev.button == 1)
				return;

			this.el.focus({ preventScroll: true });

			/* the check box column toggles single rows */
			if (ev.target.closest('.ce')?.dataset.c == SEL && !ev.button) {
				const s = new Set(this.sel);

				s.has(r.id) ? s.delete(r.id) : s.add(r.id);

				return this.select(s, r.id);
			}

			if (ev.target.closest('a[href]') && !ev.button)
				return;

			const box = ev.target.closest('.wbcb') && r.cells[ev.target.closest('.ce').dataset.c];

			if (box?.toggle && !ev.button)
				return box.toggle();

			/* selected rows react on release so that they can be dragged */
			if (this.sel.has(r.id) && !ev.button)
				press = { r, x: ev.clientX, y: ev.clientY, id: ev.pointerId };
			else
				this.click(ev, r, ev.button == 2);

			if (!ev.button && this.o.canReorder && !press)
				press = { r, x: ev.clientX, y: ev.clientY, id: ev.pointerId, fresh: true };
		});

		this.bd.addEventListener('pointermove', (ev) => {
			if (!press || !this.o.canReorder || this.st.sort.length)
				return;

			if (!press.drag) {
				if (Math.abs(ev.clientY - press.y) < 4)
					return;

				press.drag = E('div', { 'class': 'drag' });
				this.el.appendChild(press.drag);
				this.bd.setPointerCapture(press.id);
			}

			const box = this.bd.getBoundingClientRect(), rh = this.rh();

			if (ev.clientY < box.top)
				this.bd.scrollTop -= rh;
			else if (ev.clientY > box.bottom)
				this.bd.scrollTop += rh;

			press.drag.style.left = ev.clientX + 'px';
			press.drag.style.top = ev.clientY + 'px';

			const y = ev.clientY - box.top + this.bd.scrollTop, i = Math.floor(y / rh) - ((y % rh) < rh / 2 ? 1 : 0);

			press.to = wb.clamp(i, -1, this.view.length - 1);
			this.pool.forEach((p) => p.el.classList.toggle('dt', +p.el.dataset.i == press.to));
			this.th.style.borderBottomColor = press.to == -1 ? 'var(--tcell)' : '';
		});

		const end = (ev) => {
			if (!press)
				return;

			const p = press;

			press = null;
			this.th.style.borderBottomColor = '';

			if (p.drag) {
				p.drag.remove();
				this.pool.forEach((x) => x.el.classList.remove('dt'));

				const target = p.to == -1 ? this.view[0] : this.view[p.to];

				if (ev.type == 'pointerup' && target && !this.sel.has(target.id))
					this.o.onMove(this.selected(), target, p.to != -1);
			}
			else if (!p.fresh && ev.type == 'pointerup') {
				this.click(ev, p.r);
			}
		};

		this.bd.addEventListener('pointerup', end);
		this.bd.addEventListener('pointercancel', end);
		this.bd.addEventListener('dblclick', (ev) => {
			const r = rowAt(ev);

			if (r && ev.target.closest('.ce')?.dataset.c != SEL)
				this.o.onOpen?.(r);
		});
		this.bd.addEventListener('contextmenu', (ev) => {
			ev.preventDefault();
			this.context(ev.clientX, ev.clientY);
		});

		/* header: sort, resize, reorder */
		let h = null, last = 0;

		this.hclip.addEventListener('pointerdown', (ev) => {
			const hc = ev.target.closest('.hc');

			if (!hc || ev.button)
				return;

			const l = this.layout[+hc.dataset.i];

			h = { l, x: ev.clientX, w: l.w, size: ev.target.classList.contains('gr') };
			this.hclip.setPointerCapture(ev.pointerId);
		});

		this.hclip.addEventListener('pointermove', (ev) => {
			if (!h)
				return;

			const dx = ev.clientX - h.x;

			if (h.size) {
				this.st.widths[h.l.c.id] = Math.max(3 * wb.settings.uiSize * .55 + 12, Math.ceil(h.w + dx)) * 12 / wb.settings.uiSize;
				h.moved = true;
				this.drawHead();
				this.paint(true);

				return;
			}

			if (!h.moved && Math.abs(dx) < 4 || h.l.c.fixed)
				return;

			h.moved = true;

			const x = ev.clientX - this.hclip.getBoundingClientRect().left + this.bd.scrollLeft;
			let t = this.layout.find((l) => x < l.x + l.w) || this.layout[this.layout.length - 1];
			let before = x < t.x + t.w / 2;

			if (t.c.fixed) {
				t = this.layout.find((l) => !l.c.fixed);
				before = true;
			}

			this.headDirty = true;
			h.to = t;
			h.before = before;
			[].forEach.call(this.hrow.children, (n, i) => {
				n.classList.toggle('dl', this.layout[i] === t && before);
				n.classList.toggle('dr', this.layout[i] === t && !before);
			});
		});

		const hend = (ev) => {
			if (!h)
				return;

			const p = h;

			h = null;

			if (ev.type != 'pointerup')
				return this.drawHead();

			if (p.size) {
				const now = Date.now();

				if (!p.moved && now - last < 500) {
					this.st.widths[p.l.c.id] = this.natural(p.l.c, true) * 12 / wb.settings.uiSize;
					this.drawHead();
					this.paint(true);
				}

				last = now;
				this.save();
			}
			else if (p.moved && p.to) {
				const ids = this.columns.map((c) => c.id);
				const order = (this.st.order || ids).filter((i) => ids.includes(i));

				ids.forEach((i) => order.includes(i) || order.push(i));

				if (p.to.c.id != p.l.c.id) {
					order.splice(order.indexOf(p.l.c.id), 1);
					order.splice(order.indexOf(p.to.c.id) + (p.before ? 0 : 1), 0, p.l.c.id);
					this.st.order = order;
					this.save();
				}

				this.drawHead();
				this.paint(true);
			}
			else if (p.l.c.id == SEL) {
				this.select(this.view.every((r) => this.sel.has(r.id)) ? [] : this.view.map((r) => r.id));
			}
			else {
				this.sortBy(p.l.c.id, ev.shiftKey);
			}
		};

		this.hclip.addEventListener('pointerup', hend);
		this.hclip.addEventListener('pointercancel', hend);
	}

	/* ascending -> descending -> unsorted; shift adds secondary keys */
	sortBy(id, multi) {
		const s = this.st.sort, i = s.findIndex((x) => x.id == id), old = s[i];

		if (!multi)
			this.st.sort = [];

		if (!old)
			this.st.sort.push({ id, desc: false });
		else if (!old.desc)
			multi ? old.desc = true : this.st.sort = [ { id, desc: true } ];
		else if (multi)
			s.splice(i, 1);

		this.save();
		this.refresh();
	}

	/* --------------------------------------------------------------- actions */

	doAdd() {
		const a = this.o.add;

		if (a.menu) {
			const r = this.newBtn.getBoundingClientRect();

			return wb.menu(r.left, r.bottom, a.menu());
		}

		if (a.popup) {
			const p = a.popup(() => pop.close());
			const pop = wb.popup({ anchor: this.newBtn, content: E('div', { 'style': 'padding:8px' }, [ p.el ]), onclose: p.onclose });

			pop.el.querySelector('input, select, .cbi-dropdown')?.focus();

			return;
		}

		a.click();
	}

	async doComment() {
		const rows = this.selected();

		if (!rows.length)
			return;

		const i = E('input', { 'type': 'text', 'class': 'wbf', 'autofocus': true, 'style': 'width:calc(320 * var(--f))' });

		i.value = this.o.comment?.(rows[0]) || '';

		if (await wb.dialog({ title: tr('Comment'), body: i, enter: true }))
			this.o.onComment(rows, i.value.trim());
	}

	doToggle(on) {
		if (this.sel.size)
			this.o.onToggle(this.selected(), on);
	}

	async doRemove() {
		const rows = this.selected();

		if (!rows.length || !this.o.onRemove || (this.o.canRemove && !this.o.canRemove(rows)))
			return;

		if (wb.settings.confirmTableRemove || this.o.alwaysConfirm) {
			const names = rows.slice(0, 8).map((r) => this.o.name ? this.o.name(r) : r.name || this.cellText(r, this.columns[0]?.id)).join(', ') + (rows.length > 8 ? ', …' : '');
			const no = E('input', { 'type': 'checkbox' });

			if (!await wb.dialog({ body: [
				E('div', { 'style': 'margin-bottom:10px;min-width:calc(300 * var(--f))' }, [ tr('Do you want to delete "%s" ?').replace('%s', names) ]),
				this.o.alwaysConfirm ? '' : E('label', { 'class': 'wbc' }, [ no, tr('Do not ask again') ])
			] }))
				return;

			if (no.checked)
				wb.set('confirmTableRemove', false);
		}

		this.o.onRemove(rows);
	}

	context(x, y) {
		const list = this.actionList || [], o = this.o, n = this.sel.size;

		wb.menu(x, y, [
			{ text: tr('Table settings'), click: () => this.settingsPopup(null, x, y) },
			n && o.onOpen && (!o.canOpen || o.canOpen(this.selected()[0])) ? { text: tr('Open'), click: () => o.onOpen(this.selected()[0]) } : null,
			n && o.canToggle ? { text: tr('Enable'), click: () => this.doToggle(true) } : null,
			n && o.canToggle ? { text: tr('Disable'), click: () => this.doToggle(false) } : null,
			n && o.onRemove ? { text: tr('Remove'), enabled: !this.remBtn.disabled, click: () => this.doRemove() } : null,
			n && o.onComment ? { text: tr('Comment'), enabled: !this.comBtn.disabled, click: () => this.doComment() } : null,
			list.length ? '-' : null
		].concat(list.map((a) => ({ text: a.text, enabled: a.enabled, click: a.click }))));
	}

	settingsPopup(anchor, x, y) {
		const body = E('div', { 'class': 'p' });
		const tabs = E('div', { 'class': 'wbtabs' });
		const box = (text, on, fn) => {
			const i = E('input', { 'type': 'checkbox', 'change': () => fn(i.checked) });

			i.checked = on;

			return E('label', { 'class': 'wbc' }, [ i, text ]);
		};
		const show = (n) => {
			[].forEach.call(tabs.children, (t, i) => t.classList.toggle('on', i == n));

			if (n == 0) {
				const all = [ { id: SEL, text: '[ ]' } ].concat(this.o.canReorder ? [ { id: ORD, text: '#' } ] : [], this.columns);

				body.replaceChildren(...all.map((c) => box(c.text || c.id, !(this.st.hidden[c.id] ?? c.autohide), (on) => { this.st.hidden[c.id] = !on; this.save(); this.refresh(); })),
					wb.btn({ text: tr('Reset column widths'), cls: 'left', click: () => { this.st.widths = {}; this.st.order = null; this.auto = {}; this.save(); this.refresh(); } }));
				body.lastChild.style.marginTop = '8px';
			}
			else {
				body.replaceChildren(E('div', { 'class': 'h' }, [ tr('Table tools position') ]),
					wb.radio([ tr('Auto'), tr('Right panel'), tr('Toolbar') ], this.st.tools, (i) => { this.st.tools = i; this.save(); this.toolSig = null; this.buildTools(); }));
			}

			pop?.place();
		};
		let pop = null;

		[ 'Columns', 'Settings' ].forEach((t, i) => tabs.appendChild(E('button', { 'type': 'button', 'click': () => show(i) }, [ tr(t) ])));
		show(0);
		pop = wb.popup({ anchor, x, y, align: anchor ? 'midleft' : null, content: E('div', { 'class': 'wbts' }, [ tabs, body ]) });
	}

	/* ---------------------------------------------------------- find, filter */

	openFind() {
		if (this.fnd)
			return this.fnd.querySelector('input').select();

		const input = E('input', { 'type': 'text', 'class': 'wbx', 'spellcheck': 'false' });
		const b = (icon, title, click, rot) => {
			const x = wb.btn({ icon, cls: 'flat', title, click });

			if (rot)
				x.querySelector('.ic').style.transform = 'rotate(180deg)';

			x.tabIndex = -1;

			return x;
		};

		this.fnd = E('span', { 'class': 'fnd' }, [
			b('close', tr('Close') + ' (Esc)', () => this.closeFind()), input,
			b('chev', tr('Next') + ' (Enter)', () => this.findStep(1)),
			b('chev', tr('Previous') + ' (Shift+Enter)', () => this.findStep(-1), true)
		]);
		input.addEventListener('input', () => {
			this.findText = input.value;
			this.hit = -1;
			this.findAll();
			this.findStep(1);
		});
		input.addEventListener('keydown', (ev) => {
			if (ev.key == 'Escape') {
				this.closeFind();
			}
			else if (ev.key == 'Enter' && !ev.ctrlKey) {
				this.findStep(ev.shiftKey ? -1 : 1);
			}
			else if (ev.key == 'Enter') {
				const r = this.view.find((v) => v.id == this.cur);

				if (r)
					this.o.onOpen?.(r);
			}
			else if (/^(ArrowUp|ArrowDown|PageUp|PageDown)$/.test(ev.key)) {
				return;
			}
			else {
				return ev.stopPropagation();
			}

			ev.preventDefault();
			ev.stopPropagation();
		});
		this.findBtn.replaceWith(this.fnd);
		this.layoutBar();
		input.focus();
	}

	closeFind() {
		this.fnd?.replaceWith(this.findBtn);
		this.fnd = null;
		this.findText = null;
		this.hits = [];
		this.hit = -1;
		this.paint(true);
		this.layoutBar();
		this.el.focus({ preventScroll: true });
	}

	findAll() {
		const q = this.findText?.toLowerCase();

		this.hits = [];

		if (!q)
			return;

		const cols = this.cols().filter((c) => c.id != SEL && c.id != ORD);

		this.view.forEach((r, i) => cols.forEach((c) => {
			const t = this.cellText(r, c.id).toLowerCase();

			for (let p = t.indexOf(q); p >= 0; p = t.indexOf(q, p + q.length))
				this.hits.push({ r, i, c: c.id, s: p });
		}));
	}

	findStep(d) {
		if (this.hits.length) {
			this.hit = (this.hit + d + this.hits.length) % this.hits.length;

			const h = this.hits[this.hit];

			this.select([ h.r.id ], h.r.id);
			this.scrollTo(h.i, 'center');
		}

		this.paint(true);
	}

	toggleFilter() {
		const open = this.flt.hidden;

		this.flt.hidden = !open;
		this.fltBtn.classList.toggle('chk', open);

		if (open && !this.frows) {
			this.frows = [ { col: '', op: 0, value: '' } ];
		}

		if (open) {
			this.drawFilter();
			this.flt.querySelector('.fr > input')?.focus();
		}
		else if (this.filters) {
			this.filters = null;
			this.refresh();
		}
	}

	drawFilter() {
		const rows = E('div', { 'class': 'rows' });
		const dirty = () => { this.fdirty = true; state(); };
		const go = wb.btn({ text: tr('Apply'), icon: 'check', click: () => {
			if (!this.filters || this.fdirty)
				this.filters = this.frows.map((f) => Object.assign({}, f));
			else
				this.filters = null;

			this.fdirty = false;
			state();
			this.refresh();
		} });
		const state = () => {
			const on = !!this.filters, t = on ? (this.fdirty ? 'Update' : 'Disable') : 'Apply';

			go.querySelector('.tx').textContent = tr(t);
			go.querySelector('.ic').replaceWith(wb.icon(on ? (this.fdirty ? 'reset' : 'close') : 'check', on ? (this.fdirty ? 'cyan' : 'red') : 'green'));
		};

		this.frows.forEach((f, i) => {
			const v = E('input', { 'type': 'text', 'class': 'wbf', 'spellcheck': 'false', 'input': () => { f.value = v.value; dirty(); } });

			v.value = f.value;
			rows.appendChild(E('div', { 'class': 'fr' }, [
				wb.combo({ items: [ { value: '', text: tr('Any column') } ].concat(this.columns.map((c) => ({ value: c.id, text: c.text || c.id }))), value: f.col, fit: true, onchange: (x) => { f.col = x; dirty(); } }),
				wb.combo({ items: OPS.map((x, n) => ({ value: n, text: tr(x[0]) })), value: f.op, fit: true, onchange: (x) => { f.op = x; dirty(); } }),
				v,
				wb.btn({ icon: 'plus', title: tr('Add'), click: () => { this.frows.splice(i + 1, 0, { col: '', op: 0, value: '' }); dirty(); this.drawFilter(); } }),
				wb.btn({ icon: 'minus', title: tr('Remove'), click: () => { this.frows.splice(i, 1); this.frows.length || this.frows.push({ col: '', op: 0, value: '' }); dirty(); this.drawFilter(); } })
			]));
		});

		this.flt.onkeydown = (ev) => {
			if (ev.key == 'Enter' && !ev.defaultPrevented)
				go.click();

			ev.stopPropagation();
		};
		state();
		this.flt.replaceChildren(rows, go);
	}

	/* -------------------------------------------------------------- keyboard */

	onkey(ev) {
		const ctrl = ev.ctrlKey || ev.metaKey, k = ev.key, n = this.view.length;
		const i = this.index(this.cur), page = Math.max(1, Math.floor(this.bd.clientHeight / this.rh()) - 1);
		let to = null;

		if (ev.altKey || (ev.target !== this.el && !ev.target.closest('.bd, .fnd')))
			return;

		if (k == 'ArrowDown' || k == 'ArrowUp') to = i < 0 ? 0 : wb.clamp(i + (k == 'ArrowDown' ? 1 : -1), 0, n - 1);
		else if (k == 'PageDown') to = Math.min(n - 1, i + page);
		else if (k == 'PageUp') to = Math.max(0, i - page);
		else if (k == 'Home') to = 0;
		else if (k == 'End') to = n - 1;

		if (to != null) {
			if (n) {
				const id = this.view[to].id;

				if (ev.shiftKey) {
					this.anchor = this.anchor ?? this.cur ?? id;

					const a = this.anchor;

					this.select(this.range(a, id), id);
					this.anchor = a;
				}
				else if (ctrl) {
					this.cur = id;
					this.paint();
				}
				else {
					this.anchor = null;
					this.select([ id ], id);
				}

				this.scrollTo(to);
			}
		}
		else if (k == ' ') {
			if (this.cur != null) {
				const s = new Set(this.sel), on = s.has(this.cur);

				on ? s.delete(this.cur) : (ctrl || s.clear(), s.add(this.cur));
				this.select(s);
			}
		}
		else if (k == 'Delete') this.doRemove();
		else if (k == 'Insert' || (k.toLowerCase() == 'n' && ctrl && !ev.shiftKey)) this.newBtn?.click();
		else if (k == 'Enter') { const r = this.view[i]; r && this.o.onOpen?.(r); }
		else if (k.toLowerCase() == 'a' && ctrl) this.select(this.view.map((r) => r.id));
		else if (k.toLowerCase() == 'e' && ctrl && this.o.canToggle) this.doToggle(!ev.shiftKey);
		else if (k.toLowerCase() == 'f' && ctrl) this.openFind();
		else if (k.toLowerCase() == 'm' && ctrl && this.comBtn) this.doComment();
		else return;

		ev.preventDefault();
		ev.stopPropagation();
	}

	/* preferred size, used when the window has no stored geometry */
	implicit() {
		const n = wb.clamp(this.rows.length, 8, 16);

		return {
			w: (this.total || 300) + 16 * wb.settings.uiSize / 12 + (this.rt.hidden ? 0 : this.rt.offsetWidth) + 2,
			h: n * this.rh() + this.bar.offsetHeight + this.th.offsetHeight + this.ft.offsetHeight + 18
		};
	}
}

return baseclass.extend({ Table, sortKey, textWidth, ruler });
