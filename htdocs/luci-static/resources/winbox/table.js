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

/* natural order: numbers, addresses, sizes, rates and durations compare by value */
function sortKey(text) {
	const s = String(text ?? '').trim();
	let m;

	if ((m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d+))?/.exec(s)))
		return [ 0, (+m[1] * 16777216 + +m[2] * 65536 + +m[3] * 256 + +m[4]) * 64 + +(m[5] ?? 32), s ];

	if ((m = /^(?:(\d+)d\s*)?(?:(\d+)h\s*)?(?:(\d+)m(?:in)?\s*)?(?:(\d+)s)?$/.exec(s)) && s && /[dhms]/.test(s))
		return [ 0, (+(m[1] ?? 0)) * 86400 + (+(m[2] ?? 0)) * 3600 + (+(m[3] ?? 0)) * 60 + +(m[4] ?? 0), s ];

	if ((m = /^(\d+)d\s+(\d+):(\d+):(\d+)$/.exec(s)))
		return [ 0, +m[1] * 86400 + +m[2] * 3600 + +m[3] * 60 + +m[4], s ];

	if ((m = /^(-?\d+(?:\.\d+)?)\s*([kKMGT]?)(i?)(?:B|bps|bit|Bit|p\/s|dBm|ms|°C|RPM|V|%)?\b/.exec(s))) {
		const u = (m[2] || ' ').toUpperCase();
		const idx = ' KMGT'.indexOf(u);

		return [ 0, +m[1] * Math.pow(m[3] ? 1024 : 1000, idx < 0 ? 0 : idx), s ];
	}

	return [ 1, 0, s.toLowerCase() ];
}

function cmp(a, b) {
	return (a[0] - b[0]) || (a[1] - b[1]) || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0);
}

function parseIp6(s) {
	if (!s || !s.includes(':'))
		return null;

	const halves = s.split('::');

	if (halves.length > 2)
		return null;

	const left = halves[0] ? halves[0].split(':') : [], right = halves[1] ? halves[1].split(':') : [];
	const miss = 8 - left.length - right.length;

	if (miss < 0 || (halves.length == 1 && miss != 0))
		return null;

	const parts = left.concat(new Array(miss).fill('0'), right);
	let v = 0n;

	for (const p of parts) {
		if (!/^[0-9a-f]{1,4}$/i.test(p))
			return null;

		v = (v << 16n) | BigInt(parseInt(p, 16));
	}

	return v;
}

function inList(text, list) {
	return list.split(/[,;\s]+/).filter(Boolean).some((v) => {
		const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/.exec(v), t = /(\d+)\.(\d+)\.(\d+)\.(\d+)/.exec(text);

		if (m && t) {
			const ip = (x) => ((+x[1] << 24) | (+x[2] << 16) | (+x[3] << 8) | +x[4]) >>> 0;
			const mask = +m[5] ? (~0 << (32 - +m[5])) >>> 0 : 0;

			return (ip(m) & mask) == (ip(t) & mask);
		}

		const m6 = /^([0-9a-f:]+)\/(\d+)$/i.exec(v), t6 = /([0-9a-f:]*:[0-9a-f:]+)/i.exec(text);

		if (m6 && t6) {
			const a = parseIp6(m6[1]), b = parseIp6(t6[1]), bits = +m6[2];

			if (a != null && b != null && bits >= 0 && bits <= 128) {
				const shift = BigInt(128 - bits);

				return bits == 0 || (a >> shift) == (b >> shift);
			}
		}

		return text.toLowerCase() == v.toLowerCase();
	});
}

const numCmp = (t, v) => {
	const a = sortKey(t), b = sortKey(v);

	return a[0] == 0 && b[0] == 0 ? a[1] - b[1] : null;
};

const OPS = [
	[ 'contains', (t, v) => t.toLowerCase().includes(v.toLowerCase()) ],
	[ 'contains not', (t, v) => !t.toLowerCase().includes(v.toLowerCase()) ],
	[ 'is', (t, v) => t.toLowerCase() == v.toLowerCase() ],
	[ 'is not', (t, v) => t.toLowerCase() != v.toLowerCase() ],
	[ 'in', inList ],
	[ 'not in', (t, v) => !inList(t, v) ],
	[ '>', (t, v) => { const d = numCmp(t, v); return d != null && d > 0; } ],
	[ '>=', (t, v) => { const d = numCmp(t, v); return d != null && d >= 0; } ],
	[ '<', (t, v) => { const d = numCmp(t, v); return d != null && d < 0; } ],
	[ '<=', (t, v) => { const d = numCmp(t, v); return d != null && d <= 0; } ]
];

const OPS_LEGACY = [
	[ 'contains', (t, v) => t.toLowerCase().includes(v.toLowerCase()) ],
	[ 'contains not', (t, v) => !t.toLowerCase().includes(v.toLowerCase()) ],
	[ 'is', (t, v) => t.toLowerCase() == v.toLowerCase() ],
	[ 'is not', (t, v) => t.toLowerCase() != v.toLowerCase() ],
	[ 'in', inList ],
	[ 'not in', (t, v) => !inList(t, v) ],
	[ '<', (t, v) => { const d = numCmp(t, v); return d != null && d < 0; } ],
	[ '<=', (t, v) => { const d = numCmp(t, v); return d != null && d <= 0; } ],
	[ '>', (t, v) => { const d = numCmp(t, v); return d != null && d > 0; } ],
	[ '>=', (t, v) => { const d = numCmp(t, v); return d != null && d >= 0; } ]
];

const FLAG_INFO = {
	'R': 'R - running',
	'X': 'X - disabled',
	'D': 'D - dynamic',
	'I': 'I - invalid',
	'S': 'S - slave/static',
	'A': 'A - active',
	'*': '* - default',
	'C': 'C - connected',
	'L': 'L - local',
	'E': 'E - external',
	'H': 'H - hw-offload',
	'F': 'F - fasttrack',
	'P': 'P - permanent',
	'B': 'B - broadcast',
	'G': 'G - global',
	'U': 'U - unreachable'
};

function flagTip(s) {
	const seen = new Set(), out = [];

	for (const ch of String(s || '')) {
		if (FLAG_INFO[ch] && !seen.has(ch)) {
			seen.add(ch);
			out.push(FLAG_INFO[ch]);
		}
	}

	return out.join('\n');
}

/*
 * opts: {
 *   key, add: { text, click, popup(), menu() }, canToggle, onToggle(rows, on), canRemove(rows), onRemove(rows),
 *   onOpen(row), actions(rows) -> [{ text, click, enabled, config }], canReorder, onMove(rows, target, after),
 *   onComment(rows, text), comment(row), commentCol, quickFilter: { items(rows), match(row, val), value },
 *   onLive(on), names(rows), status, alwaysConfirm, oncopy(text)
 * }
 */
class Table {
	constructor(o) {
		this.o = this.opt = o;
		this.columns = [];
		this.rows = [];
		this.view = [];
		this.offs = new Float64Array(1);
		this.sel = new Set();
		this.cur = null;
		this.lastCol = null;
		this.pool = new Map();
		this.hits = [];
		this.hit = -1;
		this.filters = null;
		this.qvals = {};
		this.live = true;
		this.st = Object.assign({
			order: null, hidden: {}, widths: {}, sort: [], tools: 0,
			inlineComments: 0, commentType: null, wrapComment: false,
			detailMode: false, showCategories: false, seps: 0
		}, o.key ? wb.store('tbl.' + o.key) : null);
		this.detailMode = wb.legacy ? !!this.st.detailMode : false;
		this.showCategories = wb.legacy ? !!(this.st.showCategories || o.showCategories) : false;
		this.build();
	}

	save() {
		if (this.o.key)
			wb.store('tbl.' + this.o.key, this.st);
	}

	getState() {
		return { qvals: Object.assign({}, this.qvals), filters: this.filters ? this.filters.map((f) => Object.assign({}, f)) : null, find: this.findText || '' };
	}

	setState(s) {
		if (!s)
			return;

		if (s.qvals) {
			Object.assign(this.qvals, s.qvals);
			(this.qcombos || []).forEach((q) => { if (q.def.id in s.qvals) q.el.set(s.qvals[q.def.id]); });
		}

		if (s.filters?.length) {
			this.frows = s.filters.map((f) => Object.assign({}, f));
			this.filters = s.filters.map((f) => Object.assign({}, f));
			this.flt.hidden = false;
			this.fltBtn.classList.add('chk');
			this.drawFilter();
		}

		if (s.find) {
			this.openFind();
			const inp = this.fnd?.querySelector('input');

			if (inp) {
				inp.value = s.find;
				this.findText = s.find;
				if (this.fndClear)
					this.fndClear.hidden = !s.find;
			}
		}

		this.refresh();
	}

	/* ------------------------------------------------------------- structure */

	build() {
		const o = this.o;

		this.bar = E('div', { 'class': 'bar' });
		this.flt = E('div', { 'class': 'flt', 'hidden': true });
		this.hrow = E('div', { 'class': 'rw' });
		this.hclip = E('div', { 'class': 'cl' }, [ this.hrow ]);
		const setIcon = wb.legacy ? (wb.hasIcon('tridn') ? 'tridn' : (wb.hasIcon('colmenu') ? 'colmenu' : 'chevs')) : 'menutbl';

		this.setBtn = wb.btn({ icon: setIcon, icls: 's12', cls: 'flat set', title: tr(wb.legacy ? 'Show Columns' : 'Table settings'), click: () => wb.legacy ? this.showColumnsMenu(this.setBtn) : this.settingsPopup(this.setBtn) });
		this.th = E('div', { 'class': 'hb', 'hidden': this.detailMode }, [ this.hclip, this.setBtn ]);
		this.cv = E('div', { 'class': 'cv' });
		this.cu = E('div', { 'class': 'cu' });
		this.em = E('div', { 'class': 'em', 'hidden': true });
		this.cv.appendChild(this.cu);
		this.bd = E('div', { 'class': 'bd' }, [ this.cv ]);
		this.ft = E('div', { 'class': 'ft' });
		this.rt = E('div', { 'class': 'rt', 'hidden': true });
		this.mn = E('div', { 'class': 'mn' }, [ this.bar, this.flt, this.th, this.bd, this.em, this.ft ]);
		this.el = E('div', { 'class': 'wbt ' + (this.detailMode ? 'detail ' : '') + (o.cls || ''), 'tabindex': 0 }, [ this.mn, this.rt ]);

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

			const cw = this.hclip.clientWidth;

			if (this.o.fill && cw > 0 && cw !== this.lastClipW) {
				this.lastClipW = cw;
				this.drawHead();
			}

			this.layoutBar();
			this.paint(true);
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
				this.headDirty = true;
				this.refresh();
				this.buildTools();
			}
		});
	}

	showSeps() { return this.st.seps ? this.st.seps == 1 : wb.settings.hasTableColumnSeparator; }
	seps() { this.el.classList.toggle('seps', this.showSeps()); }
	hasSelectCol() { return !wb.legacy && !this.opt.noSelectCol; }
	showCellIcons() { return !wb.legacy || !!this.opt.legacyIcons; }

	commentType() {
		if (this.st.commentType != null)
			return this.st.commentType;

		if (this.st.inlineComments == 1)
			return 2;

		if (this.st.inlineComments == 2)
			return 1;

		return 0;
	}

	inlineComments() {
		const ct = this.commentType();

		return ct ? ct == 2 : !!wb.settings.inlineComments;
	}

	commentColId() {
		if (this.o.commentCol)
			return this.o.commentCol;

		if (this.columns.some((c) => c.id == 'comment'))
			return 'comment';

		if (this.o.onComment || this.rows.some((r) => r.comment))
			return '__comment';

		return null;
	}

	categoryColId() {
		return this.o.categoryCol || this.columns.find((c) => c.category || c.id == 'category' || c.id == 'cat' || (c.id == 'c' && c.text == tr('Section')))?.id || null;
	}

	allDataCols() {
		const cmId = this.commentColId();

		if (cmId == '__comment' && !this.columns.some((c) => c.id == '__comment'))
			return this.columns.concat([ { id: '__comment', text: tr('Comment') } ]);

		return this.columns;
	}

	isColVisible(c) {
		const cmId = this.commentColId();

		if (cmId && c.id == cmId && !this.inlineComments())
			return false;

		return !this.st.hidden[c.id] && !(c.autohide && this.st.hidden[c.id] === undefined);
	}

	hasCommentRows() { return !this.inlineComments() && (this.o.onComment || this.o.commentCol) && this.rows.some((r) => r.comment); }

	destroy() {
		this.ro.disconnect();
		wb.unwatch(this.watcher);
		this.el.remove();
	}

	rh() { return Math.round(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lh')) + 2 * Math.round(wb.settings.tableRowPadding * wb.settings.spacingSize / 12)); }

	buildBar() {
		const o = this.o, b = this.bar, vl = () => E('span', { 'class': 'vl' });

		b.replaceChildren();
		this.copyBtn = null;

		/* static / quick filter combo boxes in toolbar */
		this.qcombos = [];
		const qfs = o.quickFilter ? [].concat(o.quickFilter) : [];
		const qels = qfs.map((qf, idx) => {
			const def = Object.assign({ id: qf.id || 'q' + idx }, qf);
			const init = def.value ?? '';

			this.qvals[def.id] = init;

			const items = () => (typeof(def.items) == 'function' ? def.items(this.rows) : def.items) || [];
			const c = wb.combo({
				cls: 'qf', width: def.width || 110, value: init, items: items(),
				alignRight: true,
				reload: items,
				onchange: (v) => { this.qvals[def.id] = v; this.refresh(); }
			});

			if (!wb.legacy)
				c.prepend(wb.icon('flist', 's12'));

			if (def.title)
				wb.tip(c, tr(def.title));

			this.qcombos.push({ def, el: c, items });

			return c;
		});

		if (wb.legacy) {
			const addSep = () => { if (b.lastChild && !b.lastChild.classList?.contains('vl')) b.append(vl()); };

			if (o.add) {
				this.newBtn = wb.btn({ icon: 'plus', icls: 's12 cyan', cls: 'flat ico', title: (o.add.text || tr('New')) + ' (Ins)', ind: o.add.menu ? 'chevs' : null, click: () => this.doAdd() });
				b.append(this.newBtn);
			}

			if (o.onRemove) {
				this.remBtn = wb.btn({ icon: 'minus', icls: 's12 red', cls: 'flat ico', title: tr('Remove') + ' (Del)', click: () => this.doRemove() });
				b.append(this.remBtn);
			}

			if (o.canToggle) {
				addSep();
				this.enBtn = wb.btn({ icon: 'check', icls: 's12 green', cls: 'flat ico', title: tr('Enable') + ' (Ctrl+E)', click: () => this.doToggle(true) });
				this.disBtn = wb.btn({ icon: 'close', icls: 's12 red', cls: 'flat ico', title: tr('Disable') + ' (Ctrl+D)', click: () => this.doToggle(false) });
				b.append(this.enBtn, this.disBtn);
			}

			if (o.onComment) {
				addSep();
				this.comBtn = wb.btn({ icon: 'comment', icls: 's12', cls: 'flat ico', title: tr('Comment') + ' (Ctrl+M)', click: () => this.doComment() });
				b.append(this.comBtn);
			}

			addSep();
			this.fltBtn = wb.btn({ icon: 'filter', icls: 's12', cls: 'flat ico', title: tr('Filter'), click: () => this.toggleFilter() });
			this.copyBtn = wb.btn({ icon: 'copy', icls: 's12', cls: 'flat ico', title: tr('Copy Row') + ' (Ctrl+C)', click: () => this.copyRows() });
			this.copyBtn.disabled = true;
			this.tools = E('span', { 'style': 'display:contents' });
			this.panBtn = E('span', { 'hidden': true });
			this.findBtn = E('span', { 'hidden': true });

			const finp = E('input', { 'type': 'text', 'class': 'wbx', 'placeholder': tr('Find'), 'spellcheck': 'false' });
			const fcnt = E('span', { 'class': 'fc' });
			const fclr = wb.btn({ icon: 'close', icls: 's12', cls: 'flat clr', title: tr('Clear') + ' (Esc)', click: () => this.closeFind() });

			fclr.hidden = true;
			fclr.tabIndex = -1;

			this.fnd = E('span', { 'class': 'fnd wb-find-inline' }, [ finp, fcnt, fclr ]);
			this.fndInput = finp;
			this.fndCnt = fcnt;
			this.fndClear = fclr;

			finp.addEventListener('input', () => {
				this.findText = finp.value;
				fclr.hidden = !this.findText;
				this.hit = -1;
				this.findAll();
				if (this.hits.length)
					this.findStep(1);
				else
					this.paint(true);
			});
			finp.addEventListener('keydown', (ev) => {
				if (ev.key == 'Escape') {
					this.closeFind();
				}
				else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() == 'g') {
					this.findStep(ev.shiftKey ? -1 : 1);
				}
				else if (ev.key == 'Enter' && !ev.ctrlKey) {
					this.findStep(ev.shiftKey ? -1 : 1);
				}
				else if (ev.key == 'Enter') {
					const r = this.view.find((v) => !v.isCat && v.id == this.cur);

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

			b.append(this.fltBtn, this.copyBtn, this.tools, ...qels, E('span', { 'class': 'sp' }), this.fnd);

			return;
		}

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
		b.append(this.tools, E('span', { 'class': 'sp' }), this.findBtn, this.fltBtn, ...qels, this.panBtn);
	}

	toolsRight() { return wb.legacy ? false : (this.st.tools ? this.st.tools == 1 : !wb.settings.tableToolsInToolbar && !this.narrow); }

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
		this.panBtn.hidden = wb.legacy || !groups.length;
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
				const lead = wb.legacy ? E('span', { 'class': 'vl' }) : (() => {
					const c = wb.icon('chevs', 'fade');

					c.classList.add('c');

					return E('span', { 'class': 'gi' }, [ wb.icon(g.icon), c ]);
				})();

				const tg = E('span', { 'class': 'tg' + (i == groups.length - 1 ? ' last' : '') }, [
					lead,
					...g.list.map((a) => {
						const b = wb.btn({ text: a.text, cls: 'flat', click: run(a) });

						b.disabled = a.enabled === false;

						return b;
					})
				]);
				const more = wb.btn({ icon: 'chevs', cls: 'flat more', title: tr('More') + ' ' + g.title, click: () => {
					if (wb.closeAnchor(more))
						return;

					const hidden = g.list.filter((a, n) => tg.children[n + 1].hidden);
					const r = more.getBoundingClientRect();

					wb.menu(r.left, r.bottom, hidden.map((a) => ({ text: a.text, enabled: a.enabled, click: run(a) })), null, more);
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
		acts.forEach((n) => { const tx = n.querySelector('.tx'); if (tx) tx.hidden = false; });

		const groups = [].slice.call(this.tools.querySelectorAll('.tg')), text = [ this.findBtn, this.fltBtn ].map((n) => n?.querySelector('.tx')).filter(Boolean);

		text.forEach((n) => { n.hidden = false; });

		groups.forEach((g) => [].forEach.call(g.children, (n) => { n.hidden = n.classList.contains('more'); }));

		if (over()) {
			this.compact = true;
			acts.forEach((n) => { const tx = n.querySelector('.tx'); if (tx) tx.hidden = true; });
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
		if (wb.legacy) {
			this.ft.classList.add('wbl-sb');
			this.sbMain = E('span', { 'class': 'sb-pane main n' });
			this.sbAux = E('span', { 'class': 'sb-pane aux st', 'hidden': true });
			this.ft.append(this.sbMain, this.sbAux);

			return;
		}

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

	dataView() { return this.view.filter((r) => !r.isCat); }

	foot() {
		const dv = this.dataView(), vis = dv.length, total = this.rows.length, f = vis != total, s = this.sel.size;
		const statusText = this.o.status?.() || '';

		if (wb.legacy) {
			const cntTxt = vis === 1 ? tr('1 item') : tr('%d items').replace('%d', vis);
			const outTxt = vis !== total ? ' ' + tr('out of %d').replace('%d', total) : '';
			const selTxt = s > 0 ? ' (' + tr('%d selected').replace('%d', s) + ')' : '';

			this.sbMain.textContent = cntTxt + outTxt + selTxt;
			this.sbAux.textContent = statusText;
			this.sbAux.hidden = !statusText;
		}
		else {
			this.cnt.textContent = total;
			this.ficon.style.display = this.fcnt.style.display = f ? '' : 'none';
			this.fcnt.textContent = vis;
			this.sicon.style.display = this.scnt.style.display = s ? '' : 'none';
			this.scnt.textContent = s;
			this.stat.textContent = statusText;
		}

		[ this.enBtn, this.disBtn, this.comBtn ].forEach((b) => b && (b.disabled = !s || (this.o.canRemove && this.selected().every((r) => r.fixed && !this.o.canRemove([ r ])))));

		if (this.remBtn)
			this.remBtn.disabled = !s || (this.o.canRemove && !this.o.canRemove(this.selected()));

		if (this.copyBtn)
			this.copyBtn.disabled = !s;

		this.em.hidden = dv.length > 0;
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

		/* refresh quick filter items if dynamic */
		(this.qcombos || []).forEach((q) => {
			if (typeof(q.def.items) == 'function')
				q.el.setItems(q.items(), this.qvals[q.def.id]);
		});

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

	colLabel(c) {
		if (c.id == SEL) return tr('Selection');
		if (c.id == ORD) return '#';
		if ((c.id == 'f' || c.id == 'flags') && !c.text) return tr('Flags');
		if (c.id == '__comment') return tr('Comment');

		return c.text || c.id;
	}

	cols() {
		const all = this.hasSelectCol() ? [ { id: SEL, text: '', fixed: true } ] : [];

		if (this.o.canReorder)
			all.push({ id: ORD, text: '#', fixed: true });

		const dataCols = this.allDataCols();
		const cmId = this.commentColId();
		const frontCm = this.inlineComments() && !!wb.settings.commentColFront && !this.st.order && cmId;
		const order = this.st.order || [];
		const pos = (c, i) => {
			const p = order.indexOf(c.id);

			if (p >= 0)
				return p;

			if (frontCm) {
				if (c.id == 'f' || c.id == 'flags')
					return 500 + i;
				if (c.id == cmId)
					return 501;
			}

			return 1000 + i;
		};

		return all.concat(dataCols.map((c, i) => [ pos(c, i), c ]).sort((a, b) => a[0] - b[0]).map((x) => x[1])).filter((c) => c.fixed || this.isColVisible(c));
	}

	detailCols() {
		return this.cols().filter((c) => c.id != SEL);
	}

	font(w) {
		const target = document.body || document.documentElement;

		if (!target)
			return '%s 12px sans-serif'.format(w || 400);

		const cs = getComputedStyle(target);

		return '%s %s %s'.format(w || cs.fontWeight, cs.fontSize, cs.fontFamily);
	}

	natural(c, full) {
		const pad = 12 * wb.settings.spacingSize / 12, fs = wb.settings.uiSize;
		const showIc = this.showCellIcons();
		const cmId = this.commentColId();

		if (c.id == SEL)
			return Math.round(fs * 1.17 + pad);

		ruler.font = this.font(550);

		let w = textWidth(c.text) + pad + 4 + fs + (!wb.legacy && cmId && c.id == cmId ? fs + 4 : 0);

		ruler.font = this.font();
		(full ? this.rows.slice(0, 4000) : this.rows.length > 120 ? this.rows.slice(0, 80).concat(this.rows.slice(-40)) : this.rows).forEach((r) => {
			const x = r.cells?.[c.id];
			let cw;

			if (c.id == ORD)
				cw = textWidth(this.rows.length);
			else if (c.id == '__comment' || (!x && cmId && c.id == cmId))
				cw = textWidth(r.comment || '');
			else if (x)
				cw = (x.w ?? textWidth(x.t || '')) + (x.icon && showIc ? (wb.legacy ? 18 : fs) : 0) + (x.pct != null ? 56 * fs / 12 : 0);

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

		if (c.w && !this.auto?.[c.id + '|' + wb.settings.uiSize])
			return Math.max(min, c.w * wb.settings.uiSize / 12);

		const key = c.id + '|' + wb.settings.uiSize;

		this.auto = this.auto || {};

		/* grow automatically while the user has not set a width, never shrink */
		return (this.auto[key] = Math.max(this.auto[key] || 0, this.natural(c), min));
	}

	cellText(r, id) {
		if (r.isCat)
			return r.text || '';

		if (id == ORD)
			return String(this.rows.indexOf(r));

		if (id == '__comment')
			return r.comment || '';

		if (r.cells?.[id] !== undefined)
			return r.cells[id]?.t ?? '';

		if (id == this.o.commentCol)
			return r.comment || '';

		return '';
	}

	recalcView() {
		const ops = wb.legacy ? OPS_LEGACY : OPS;
		let v = this.rows;

		/* static / quick toolbar filters */
		(this.qcombos || []).forEach((q) => {
			const val = this.qvals[q.def.id];

			if (val !== '' && val != null)
				v = v.filter((r) => q.def.match(r, val));
		});

		const f = this.filters?.filter((x) => x.value !== '');

		if (f?.length)
			v = v.filter((r) => f.every((x) => {
				const fn = ops[x.op]?.[1], neg = /not/.test(ops[x.op]?.[0] || '');

				if (!fn)
					return true;

				if (x.col)
					return fn(this.cellText(r, x.col), x.value);

				return neg ? this.columns.every((c) => fn(this.cellText(r, c.id), x.value)) : this.columns.some((c) => fn(this.cellText(r, c.id), x.value)) || (r.comment && fn(r.comment, x.value));
			}));

		const dataCols = this.allDataCols();
		const sort = this.st.sort.filter((s) => s.id == ORD || dataCols.some((c) => c.id == s.id));

		if (sort.length) {
			const keys = new Map(v.map((r) => [ r, sort.map((s) => s.id == ORD ? [ 0, this.rows.indexOf(r), '' ] : r.cells?.[s.id]?.k ? [ 1, 0, r.cells[s.id].k ] : sortKey(this.cellText(r, s.id))) ]));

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

		/* optional WinBox 3.43 category grouping */
		const catId = wb.legacy && this.showCategories ? this.categoryColId() : null;

		if (catId && v.length) {
			const groups = new Map();

			v.forEach((r) => {
				const cat = this.cellText(r, catId) || tr('General');

				if (!groups.has(cat))
					groups.set(cat, []);

				groups.get(cat).push(r);
			});

			const out = [];
			let gi = 0;

			groups.forEach((list, cat) => {
				out.push({ id: '__cat_' + (gi++) + '_' + cat, isCat: true, text: cat });
				list.forEach((r) => out.push(r));
			});
			v = out;
		}

		this.view = v;

		if (this.findText)
			this.findAll();
	}

	/* ---------------------------------------------------------------- header */

	drawHead() {
		const cols = this.cols();
		const cmId = this.commentColId();
		let x = 0;

		this.layout = cols.map((c) => { const w = Math.round(this.width(c)), r = { c, x, w }; x += w; return r; });

		if (this.o.fill) {
			const avail = this.hclip.clientWidth || 0;

			this.lastClipW = avail;

			if (avail > x + 1 && this.layout.length) {
				const growable = this.layout.filter((l) => l.c.id != SEL && !l.c.noFill && !this.st.widths[l.c.id]);
				const targets = growable.length ? growable : this.layout.filter((l) => l.c.id != SEL);

				if (targets.length) {
					const extra = avail - x;
					const baseSum = targets.reduce((s, l) => s + l.w, 0) || 1;
					let rem = extra;

					targets.forEach((l, idx) => {
						const add = idx == targets.length - 1 ? rem : Math.max(0, Math.floor(extra * l.w / baseSum));

						l.w += add;
						rem -= add;
					});

					let nx = 0;

					this.layout.forEach((l) => { l.x = nx; nx += l.w; });
					x = nx;
				}
			}
		}

		this.total = x;
		this.th.hidden = !!this.detailMode;
		this.computeOffsets();

		const dv = this.dataView();
		/* live updates leave an unchanged header alone */
		const sig = JSON.stringify([ this.layout.map((l) => [ l.c.id, l.c.text, l.x, l.w ]), this.st.sort, !!this.st.wrapComment, dv.length > 0 && dv.every((r) => this.sel.has(r.id)), this.sel.size > 0 ]);

		if (sig == this.headSig && !this.headDirty)
			return;

		this.headSig = sig;
		this.headDirty = false;
		this.hrow.style.width = x + 'px';
		this.hrow.replaceChildren(...this.layout.map((l, i) => {
			const c = l.c, s = this.st.sort.findIndex((q) => q.id == c.id);
			const isFlags = !wb.legacy && c.id != SEL && (c.id === 'flags' || c.id === 'f' || (c.text === '' && ((c.w != null && c.w <= 44) || l.w <= 44)));
			const isCmCol = !wb.legacy && cmId && (c.id === cmId || c.id === 'comment');
			const el = E('div', { 'class': 'hc' + (c.id == SEL ? ' sc' : '') + (isFlags ? ' flg' : ''), 'style': 'left:%dpx;width:%dpx'.format(l.x, l.w), 'data-i': i });

			if (c.id == SEL) {
				const n = dv.length && dv.every((r) => this.sel.has(r.id));

				this.allBox = E('i', { 'class': 'wbcb' + (n ? ' on' : this.sel.size ? ' part' : '') });
				el.appendChild(this.allBox);

				return el;
			}

			if (isCmCol) {
				const wr = E('span', {
					'class': 'cwrap',
					'style': 'display:inline-flex;align-items:center;justify-content:center;cursor:pointer;margin-right:4px;flex:none',
					'title': tr(this.st.wrapComment ? 'Unwrap comment' : 'Wrap comment')
				}, [ wb.icon(this.st.wrapComment ? 'wrap' : 'nowrap', 's12') ]);

				el.appendChild(wr);
			}

			if (isFlags)
				el.appendChild(wb.icon('flag', 's12'));

			const t = E('span', {}, [ c.text ]);

			wb.tip(t, () => t.scrollWidth > t.clientWidth ? c.text : null);
			el.appendChild(t);

			if (s >= 0) {
				if (wb.legacy && wb.hasIcon('sortdn'))
					el.appendChild(wb.icon((this.st.sort[s].desc ? 'sortdn' : 'sortup') + (s ? '2' : ''), 's12'));
				else
					el.appendChild(wb.icon('chevs', (this.st.sort[s].desc ? '' : 'up') + (s ? ' s2' : '')));
			}

			el.appendChild(E('i', { 'class': 'gr' }));

			return el;
		}));
	}

	computeOffsets() {
		const n = this.view.length, rh = this.rh(), offs = new Float64Array(n + 1);
		const showHdrCm = !this.inlineComments() && !!(this.o.onComment || this.o.commentCol);
		const cmId = this.commentColId();
		const cmColL = (!wb.legacy && this.inlineComments() && this.st.wrapComment && cmId && this.layout) ? this.layout.find((l) => l.c.id == cmId) : null;
		const dcols = this.detailMode ? this.detailCols() : null;
		const dlh = wb.legacy ? 15 : Math.max(15, rh - 3);
		const wrapLh = Math.max(14, Math.round(wb.settings.uiSize * 1.25));

		if (cmColL)
			ruler.font = this.font();

		for (let i = 0; i < n; i++) {
			const r = this.view[i];
			let h = rh;

			if (r.isCat) {
				h = rh;
			}
			else if (this.detailMode) {
				h = (showHdrCm && r.comment ? rh : 0) + Math.max(1, dcols.length) * dlh + 6;
			}
			else {
				let cellsH = rh;

				if (cmColL) {
					const txt = this.cellText(r, cmId);

					if (txt) {
						const avail = Math.max(36, cmColL.w - 14);
						const lines = String(txt).split('\n').reduce((acc, part) => acc + Math.max(1, Math.ceil(textWidth(part) / avail)), 0);

						if (lines > 1)
							cellsH = rh + (lines - 1) * wrapLh;
					}
				}

				h = (showHdrCm && r.comment ? rh : 0) + cellsH;
			}

			offs[i + 1] = offs[i] + h;
		}

		this.offs = offs;
	}

	rowIndexAtY(y) {
		const offs = this.offs, n = this.view.length;

		if (!n || y <= 0)
			return 0;

		if (y >= offs[n])
			return n - 1;

		let lo = 0, hi = n - 1;

		while (lo <= hi) {
			const mid = (lo + hi) >> 1;

			if (y < offs[mid])
				hi = mid - 1;
			else if (y >= offs[mid + 1])
				lo = mid + 1;
			else
				return mid;
		}

		return wb.clamp(lo, 0, n - 1);
	}

	/* ------------------------------------------------------------------ body */

	rowClasses(r, hasCm) {
		const clsSet = new Set((r.cls || '').split(/\s+/).filter(Boolean));

		if (wb.legacy) {
			const fl = String(r.cells?.f?.t ?? r.cells?.flags?.t ?? '');

			if (fl.includes('R'))
				clsSet.add('run');
			if (fl.includes('I'))
				clsSet.add('inv');
			if (fl.includes('D') && !r.disabled)
				clsSet.add('dyn');
		}

		const extra = Array.from(clsSet).join(' ');

		return 'ro'
			+ (hasCm ? ' has-cm' : '')
			+ (this.detailMode ? ' drow' : '')
			+ (this.sel.has(r.id) ? ' se' : '')
			+ (r.disabled ? ' dis' : '')
			+ (extra ? ' ' + extra : '');
	}

	paint(force) {
		if (!this.layout)
			return;

		const n = this.view.length;

		if (!this.offs || this.offs.length != n + 1)
			this.computeOffsets();

		const offs = this.offs, H = this.bd.clientHeight, top = this.bd.scrollTop;
		const a = n ? Math.max(0, this.rowIndexAtY(top) - 6) : 0;
		const b = n ? Math.min(n, this.rowIndexAtY(top + H) + 7) : 0;
		const showHdrCm = !this.inlineComments() && !!(this.o.onComment || this.o.commentCol);
		const used = new Set();

		this.cv.style.height = offs[n] + 'px';
		this.cv.style.width = Math.max(this.detailMode ? 0 : this.total, this.bd.clientWidth) + 'px';

		for (let i = a; i < b; i++) {
			const r = this.view[i];
			const rTop = offs[i], rH = offs[i + 1] - rTop;
			let p = this.pool.get(r.id);

			used.add(r.id);

			if (!p) {
				p = { el: E('div', { 'class': 'ro' }), sig: null };
				this.pool.set(r.id, p);
				this.cv.insertBefore(p.el, this.cu);
				force = true;
			}

			p.el.style.top = rTop + 'px';
			p.el.style.height = rH + 'px';
			p.el.style.width = '100%';
			p.el.dataset.i = i;

			if (r.isCat) {
				p.el.className = 'ro cat';
				if (force || p.sig !== 'cat:' + r.text) {
					p.sig = 'cat:' + r.text;
					p.el.replaceChildren(E('div', { 'class': 'cathd', 'style': 'height:100%;display:flex;align-items:center;padding:0 6px;font-weight:700;background:#E8E8E8' }, [ r.text ]));
				}
			}
			else {
				const hasCm = showHdrCm && !!r.comment;

				p.el.className = this.rowClasses(r, hasCm);
				if (force || !p.sig)
					this.detailMode ? this.fillDetailRow(p, r, i, hasCm, rH) : this.fillRow(p, r, i, hasCm, rH);
			}
		}

		this.pool.forEach((p, id) => {
			if (!used.has(id)) {
				p.el.remove();
				this.pool.delete(id);
			}
		});

		const ci = this.cur == null ? -1 : this.view.findIndex((r) => !r.isCat && r.id == this.cur);

		this.cu.classList.toggle('on', ci >= 0);
		if (ci >= 0) {
			const cTop = offs[ci], cH = offs[ci + 1] - cTop;

			this.cu.style.top = (cTop - (ci ? 1 : 0)) + 'px';
			this.cu.style.height = (cH + (ci ? 1 : 0)) + 'px';
		}
	}

	buildCmHeader(r, rh) {
		const tx = E('span', { 'class': 'cmtx', 'style': 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, wb.legacy ? [ E('b', {}, [ ';;; ' ]) ] : []);

		this.mark(tx, r.comment, r, '__cm');

		return E('div', {
			'class': 'cmhd',
			'style': 'height:%dpx;display:flex;align-items:center;position:sticky;left:0;padding:%s;overflow:hidden;border-bottom:0'.format(rh, wb.legacy ? '0 8px 0 14px' : '0 calc(6 * var(--s))')
		}, [ tx ]);
	}

	fillDetailRow(p, r, i, hasCm, rowH) {
		const hit = this.hits[this.hit];
		const dcols = this.detailCols(), rh = this.rh(), dlh = wb.legacy ? 15 : Math.max(15, rh - 3);
		const sig = 'det:' + (hasCm ? r.comment : '') + '\u0002' + dcols.map((c) => c.id + '=' + this.cellText(r, c.id)).join('\u0001') + '|' + (this.findText || '') + (hit && hit.r === r ? hit.c + hit.s : '');

		if (p.sig === sig)
			return;

		p.sig = sig;
		const rec = E('div', {
			'class': 'drec',
			'style': 'padding:3px 6px;display:grid;grid-template-columns:max-content minmax(0,1fr);column-gap:8px;line-height:%dpx'.format(dlh)
		});

		dcols.forEach((c) => {
			const val = this.cellText(r, c.id);
			const vs = E('span', { 'class': 'dv', 'style': 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap' });

			this.mark(vs, val, r, c.id);
			rec.append(
				E('span', { 'class': 'dk', 'style': 'text-align:right;color:var(--fade,#696969)' }, [ this.colLabel(c) + ':' ]),
				vs
			);
		});

		const nodes = [];

		if (hasCm)
			nodes.push(this.buildCmHeader(r, rh));

		nodes.push(rec);
		p.el.replaceChildren(...nodes);
	}

	fillRow(p, r, i, hasCm, rowH) {
		const hit = this.hits[this.hit], rh = this.rh();
		const showIc = this.showCellIcons(), cmId = this.commentColId();
		const wrapCm = !wb.legacy && this.inlineComments() && !!this.st.wrapComment;
		const sig = (hasCm ? 'cm:' + r.comment + '\u0002' : '') + (wrapCm ? 'w1:' : '') + this.layout.map((l) => {
			const c = l.c, x = r.cells?.[c.id];

			return c.id + l.x + '.' + l.w + (c.id == SEL ? this.sel.has(r.id) : c.id == ORD ? this.rows.indexOf(r) : x ? (x.sig ?? x.t) + (showIc ? (x.icon || '') : '') + (x.pct ?? '') : (c.id == cmId ? (r.comment || '') : ''));
		}).join('\u0001') + (this.findText || '') + (hit && hit.r === r ? hit.c + hit.s : '');

		if (p.sig === sig)
			return;

		p.sig = sig;
		const cellEls = this.layout.map((l) => {
			const c = l.c;
			let x = r.cells?.[c.id];

			if (!x && cmId && c.id == cmId)
				x = { t: r.comment || '' };

			const isWrapCell = wrapCm && cmId && c.id == cmId;
			const el = E('div', {
				'class': 'ce' + (c.align == 'right' ? ' ra' : '') + (isWrapCell ? ' wrap' : ''),
				'style': 'left:%dpx;width:%dpx'.format(l.x, l.w) + (isWrapCell ? ';align-items:flex-start;padding-top:var(--rowpad,3px);white-space:normal' : ''),
				'data-c': c.id
			});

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

			if (x.icon && showIc)
				el.appendChild(wb.icon(x.icon, 's12 ' + (r.disabled ? 'fade' : x.icls || '')));

			const isFlag = x.flag != null || c.id == 'f' || c.id == 'flags';

			if (x.box != null) {
				el.appendChild(E('i', { 'class': 'wbcb' + (x.box ? ' on' : '') }));
			}
			else if (isFlag) {
				if (x.t)
					el.appendChild(E('span', { 'class': 'fl' }, [ x.t ]));
			}
			else if (x.n) {
				const n = E('span', { 'class': 'tx' });

				x.n.forEach((y) => n.appendChild(y.cloneNode(true)));
				el.appendChild(n);
			}
			else {
				const n = E('span', { 'class': 'tx', 'style': isWrapCell ? 'white-space:pre-wrap;overflow-wrap:anywhere;text-overflow:clip' : null });

				this.mark(n, x.t ?? '', r, c.id);
				el.appendChild(n);
			}

			if (x.pct != null)
				el.appendChild(E('span', { 'class': 'pb' }, [ E('i', { 'style': 'width:%d%%'.format(wb.clamp(x.pct, 0, 100)) }) ]));

			if (isFlag) {
				if (x.t || x.title)
					wb.tip(el, () => flagTip(x.t) || x.title || null);
			}
			else if (x.title || x.t) {
				wb.tip(el, () => {
					const n = el.querySelector('.tx'), cut = !isWrapCell && n && n.scrollWidth > n.clientWidth;

					return [ cut ? x.t : null, x.title ].filter(Boolean).join('\n') || null;
				});
			}

			return el;
		});

		if (hasCm) {
			const cellsBox = E('div', { 'class': 'cells', 'style': 'position:relative;height:%dpx;width:100%'.format(Math.max(rh, rowH - rh)) }, cellEls);

			p.el.replaceChildren(this.buildCmHeader(r, rh), cellsBox);
		}
		else {
			p.el.replaceChildren(...cellEls);
		}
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

			const isCur = hit && hit.r === r && hit.c == id && hit.s == i;

			n.append(text.slice(p, i), E('mark', { 'class': 'wb-find-hit' + (isCur ? ' cur' : '') }, [ text.slice(i, i + q.length) ]));
			p = i + q.length;
		}
	}

	scrollTo(i, mode) {
		if (i < 0 || i >= this.view.length)
			return;

		if (!this.offs || this.offs.length != this.view.length + 1)
			this.computeOffsets();

		const t = this.offs[i], rh = this.offs[i + 1] - t, H = this.bd.clientHeight;

		if (mode == 'center')
			this.bd.scrollTop = t - (H - rh) / 2;
		else if (t < this.bd.scrollTop)
			this.bd.scrollTop = t;
		else if (t + rh > this.bd.scrollTop + H)
			this.bd.scrollTop = t + rh - H;
	}

	/* ------------------------------------------------------------- selection */

	selected() { return this.rows.filter((r) => this.sel.has(r.id)); }
	index(id) { return this.view.findIndex((r) => !r.isCat && r.id == id); }

	select(ids, cur) {
		this.sel = new Set(ids);

		if (cur !== undefined)
			this.cur = cur;

		this.selChanged();
	}

	range(a, b) {
		const i = this.index(a), j = this.index(b);

		if (i < 0 || j < 0)
			return [];

		return this.view.slice(Math.min(i, j), Math.max(i, j) + 1).filter((r) => !r.isCat).map((r) => r.id);
	}

	selChanged() {
		this.drawHead();
		this.paint(true);
		this.foot();
		this.buildTools();
		this.o.onSelect?.(this.selected());
	}

	click(ev, r, right) {
		if (!r || r.isCat)
			return;

		const target = r;
		const on = this.sel.has(target.id);

		if (right) {
			if (!on)
				this.select([ target.id ], target.id);

			return;
		}

		if (ev.ctrlKey || ev.metaKey) {
			const s = new Set(this.sel);

			on ? s.delete(target.id) : s.add(target.id);
			this.select(s, target.id);
		}
		else if (ev.shiftKey) {
			this.select(this.range(this.cur ?? target.id, target.id), target.id);
		}
		else {
			this.select([ target.id ], target.id);
		}
	}

	/* ------------------------------------------------------------- clipboard */

	copyValue() {
		const rows = this.selected();

		if (!rows.length || !this.lastCol || this.lastCol == SEL)
			return false;

		const text = rows.map((r) => this.cellText(r, this.lastCol)).filter(Boolean).join('\n');

		if (!text)
			return false;

		wb.copyText(text);
		this.o.oncopy?.(text);

		return true;
	}

	copyRows() {
		const rows = this.selected();

		if (!rows.length)
			return false;

		const cols = this.cols().filter((c) => c.id != SEL);
		const text = rows.map((r) => cols.map((c) => this.cellText(r, c.id)).join('\t')).join('\n');

		wb.copyText(text);
		this.o.oncopy?.(text);

		return true;
	}

	/* ----------------------------------------------------------------- mouse */

	mouse() {
		let press = null;
		const rowAt = (ev) => { const el = ev.target.closest('.ro'); return el && this.view[+el.dataset.i]; };

		this.bd.addEventListener('pointerdown', (ev) => {
			const r = rowAt(ev);
			const ce = ev.target.closest('.ce');

			this.lastCol = ce?.dataset.c || null;

			if (!r || r.isCat || ev.button == 1)
				return;

			this.el.focus({ preventScroll: true });

			/* the check box column toggles single rows */
			if (ce?.dataset.c == SEL && !ev.button) {
				const s = new Set(this.sel);

				s.has(r.id) ? s.delete(r.id) : s.add(r.id);

				return this.select(s, r.id);
			}

			if (ev.target.closest('a[href]') && !ev.button)
				return;

			const box = ce && ev.target.closest('.wbcb') && r.cells?.[ce.dataset.c];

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

				const sel = this.selected(), lbl = sel.length == 1 ? (sel[0].name || '#' + this.rows.indexOf(sel[0])) : tr('%d items').replace('%d', sel.length);

				press.drag = E('div', { 'class': 'drag' }, [ tr('Move') + ': ' + lbl ]);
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

			const y = ev.clientY - box.top + this.bd.scrollTop;
			const idx = this.rowIndexAtY(y), rTop = this.offs[idx] || 0, rH = (this.offs[idx + 1] || rh) - rTop;
			const i = idx - ((y - rTop) < rH / 2 ? 1 : 0);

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

				const target = p.to == -1 ? this.dataView()[0] : this.view[p.to];

				if (ev.type == 'pointerup' && target && !target.isCat && !this.sel.has(target.id))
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

			if (!r || r.isCat)
				return;

			if (ev.target.closest('.cmhd')) {
				this.select([ r.id ], r.id);

				return this.comBtn ? this.doComment() : this.o.onOpen?.(r);
			}

			if (ev.target.closest('.ce')?.dataset.c != SEL)
				this.o.onOpen?.(r);
		});
		this.bd.addEventListener('contextmenu', (ev) => {
			ev.preventDefault();
			this.lastCol = ev.target.closest('.ce')?.dataset.c || this.lastCol;
			this.context(ev.clientX, ev.clientY);
		});

		/* header: sort, resize, reorder, context menu */
		let h = null, last = 0;

		this.hclip.addEventListener('contextmenu', (ev) => {
			const hc = ev.target.closest('.hc');

			ev.preventDefault();
			if (!hc)
				return wb.legacy ? this.showColumnsMenu(null, ev.clientX, ev.clientY) : this.settingsPopup(null, ev.clientX, ev.clientY);

			if (wb.legacy)
				return this.showColumnsMenu(null, ev.clientX, ev.clientY);

			const l = this.layout[+hc.dataset.i], c = l?.c;

			if (!c)
				return;

			wb.menu(ev.clientX, ev.clientY, [
				!c.fixed ? { text: tr('Sort Ascending'), click: () => { this.st.sort = [ { id: c.id, desc: false } ]; this.save(); this.refresh(); } } : null,
				!c.fixed ? { text: tr('Sort Descending'), click: () => { this.st.sort = [ { id: c.id, desc: true } ]; this.save(); this.refresh(); } } : null,
				this.st.sort.length ? { text: tr('Clear Sort'), click: () => { this.st.sort = []; this.save(); this.refresh(); } } : null,
				'-',
				c.id != SEL ? { text: tr('Auto-fit Column'), click: () => { this.st.widths[c.id] = this.natural(c, true) * 12 / wb.settings.uiSize; this.save(); this.drawHead(); this.paint(true); } } : null,
				{ text: tr('Reset column widths'), click: () => { this.st.widths = {}; this.auto = {}; this.save(); this.refresh(); } },
				c.id != SEL ? { text: tr('Hide Column'), click: () => { this.st.hidden[c.id] = true; this.save(); this.refresh(); } } : null,
				'-',
				{ text: tr('Table settings'), click: () => this.settingsPopup(null, ev.clientX, ev.clientY) }
			]);
		});

		this.hclip.addEventListener('pointerdown', (ev) => {
			if (ev.target.closest('.cwrap') && !ev.button) {
				ev.preventDefault();
				ev.stopPropagation();
				this.st.wrapComment = !this.st.wrapComment;
				this.save();
				this.pool.forEach((p) => p.el.remove());
				this.pool.clear();
				this.headDirty = true;
				this.refresh();

				return;
			}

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
				const dv = this.dataView();

				this.select(dv.every((r) => this.sel.has(r.id)) ? [] : dv.map((r) => r.id));
			}
			else {
				this.sortBy(p.l.c.id, ev.shiftKey);
			}
		};

		this.hclip.addEventListener('pointerup', hend);
		this.hclip.addEventListener('pointercancel', hend);
	}

	/* ascending -> descending -> unsorted; shift adds secondary keys (2-level in Legacy) */
	sortBy(id, multi) {
		const s = this.st.sort, i = s.findIndex((x) => x.id == id), old = s[i];

		if (!multi)
			this.st.sort = [];

		if (!old) {
			if (multi && wb.legacy && this.st.sort.length >= 2)
				this.st.sort[1] = { id, desc: false };
			else
				this.st.sort.push({ id, desc: false });
		}
		else if (!old.desc) {
			multi ? old.desc = true : this.st.sort = [ { id, desc: true } ];
		}
		else if (multi) {
			s.splice(i, 1);
		}

		this.save();
		this.refresh();
	}

	/* --------------------------------------------------------------- actions */

	doAdd() {
		if (this.newBtn && wb.closeAnchor(this.newBtn))
			return;

		const a = this.o.add;

		if (a.menu) {
			const r = this.newBtn.getBoundingClientRect();

			return wb.menu(r.left, r.bottom, a.menu(), null, this.newBtn);
		}

		if (a.popup) {
			const p = a.popup(() => pop.close());
			const pop = wb.popup({ anchor: this.newBtn, content: E('div', { 'style': 'padding:8px' }, [ p.el ]), onclose: p.onclose });

			pop.el.querySelector('input, select, .cbi-dropdown')?.focus();

			return;
		}

		a.click();
	}

	objectNames(rows, max = 8) {
		const firstCol = this.columns.find((c) => c.id != 'f' && c.id != 'flags')?.id || this.columns[0]?.id;

		return rows.slice(0, max).map((r) => this.o.name ? this.o.name(r) : r.name || this.cellText(r, firstCol)).filter(Boolean).join(', ') + (rows.length > max ? ', …' : '');
	}

	async doComment() {
		if (!wb.legacy && this.comBtn && wb.closeAnchor(this.comBtn))
			return;

		const rows = this.selected();

		if (!rows.length || !this.o.onComment)
			return;

		if (!wb.legacy) {
			const inp = E('input', { 'type': 'text', 'class': 'wbf', 'autofocus': true, 'style': 'width:calc(300 * var(--f))' });

			inp.value = this.o.comment ? (this.o.comment(rows[0]) || '') : (rows[0].comment || '');

			let pop = null;
			const submit = () => {
				const v = inp.value.trim();

				pop?.close();
				this.o.onComment(rows, v);
			};

			inp.addEventListener('keydown', (ev) => {
				if (ev.key == 'Enter') {
					ev.preventDefault();
					ev.stopPropagation();
					submit();
				}
			});

			const content = E('div', { 'class': 'wb-cmpop', 'style': 'padding:10px 8px;display:flex;flex-direction:column;gap:6px' }, [
				E('div', { 'class': 'cm-top', 'style': 'display:flex;align-items:center;gap:6px;min-width:0' }, [
					E('span', {}, [ tr('Comment items:') ]),
					E('span', { 'class': 'obj-pill' }, [ this.objectNames(rows) ])
				]),
				E('div', { 'class': 'cm-row', 'style': 'display:flex;align-items:center;gap:6px' }, [
					inp,
					wb.btn({ text: tr('OK'), cls: 'accent', click: submit })
				])
			]);
			const hasAnchor = this.comBtn && this.comBtn.isConnected && this.comBtn.offsetWidth > 0;
			const rect = !hasAnchor ? this.el.getBoundingClientRect() : null;

			pop = wb.popup(hasAnchor ? { anchor: this.comBtn, cls: 'form', content } : { x: rect.left + 8, y: rect.top + 8, cls: 'form', content });
			inp.focus({ preventScroll: true });
			inp.select();

			return;
		}

		const i = E('input', { 'type': 'text', 'class': 'wbf', 'autofocus': true, 'style': 'width:calc(320 * var(--f))' });

		i.value = this.o.comment ? (this.o.comment(rows[0]) || '') : (rows[0].comment || '');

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

	columnMenuItems() {
		const all = (this.o.canReorder ? [ { id: ORD, text: '#' } ] : []).concat(this.allDataCols()).filter((c) => c.id != '__comment' || this.inlineComments());
		const visCount = all.filter((c) => this.isColVisible(c)).length;
		const nativeChk = /\bchecked\b/.test(wb.menu.toString());

		return all.map((c) => {
			const vis = this.isColVisible(c);
			const lbl = this.colLabel(c);

			return {
				text: nativeChk ? lbl : (vis ? '✓ ' : '   ') + lbl,
				checked: vis,
				enabled: !vis || visCount > 1,
				click: () => {
					this.st.hidden[c.id] = vis;
					this.save();
					this.refresh();
				}
			};
		});
	}

	showColumnsMenu(anchor, x, y) {
		if (anchor && wb.closeAnchor(anchor))
			return;

		if (anchor) {
			const r = anchor.getBoundingClientRect();

			x = r.right;
			y = r.bottom;
		}

		return wb.menu(x ?? 0, y ?? 0, this.columnMenuItems(), null, anchor || null);
	}

	context(x, y) {
		const list = this.actionList || [], o = this.o, n = this.sel.size, sel = this.selected();
		const cellVal = n && this.lastCol && this.lastCol != SEL ? this.cellText(sel[0], this.lastCol) : '';

		if (wb.legacy) {
			const dv = this.dataView();
			const catId = this.categoryColId();
			const nativeChk = /\bchecked\b/.test(wb.menu.toString());
			const nativeSub = /\b(items|sub|submenu)\b/.test(wb.menu.toString());
			const chk = (label, on, click) => ({
				text: nativeChk ? label : (on ? '✓ ' : '   ') + label,
				checked: !!on,
				click
			});
			const toggleInline = () => {
				this.st.commentType = this.inlineComments() ? 1 : 2;
				this.save();
				this.pool.forEach((r) => r.el.remove());
				this.pool.clear();
				this.headDirty = true;
				this.refresh();
			};
			const toggleDetail = () => {
				this.detailMode = this.st.detailMode = !this.detailMode;
				this.el.classList.toggle('detail', this.detailMode);
				this.th.hidden = this.detailMode;
				this.save();
				this.pool.forEach((r) => r.el.remove());
				this.pool.clear();
				this.headDirty = true;
				this.refresh();
			};
			const toggleCats = () => {
				this.showCategories = this.st.showCategories = !this.showCategories;
				this.save();
				this.pool.forEach((r) => r.el.remove());
				this.pool.clear();
				this.refresh();
			};
			const colItems = this.columnMenuItems();
			const showColsLabel = nativeChk ? tr('Show Columns') : '   ' + tr('Show Columns');
			const crud = [
				n && o.onOpen && (!o.canOpen || o.canOpen(sel[0])) ? { text: (nativeChk ? '' : '   ') + tr('Open'), shortcut: 'Enter', click: () => o.onOpen(sel[0]) } : null,
				o.add ? { text: (nativeChk ? '' : '   ') + (o.add.text || tr('Add')), shortcut: 'INS', click: () => this.doAdd() } : null,
				o.onRemove ? { text: (nativeChk ? '' : '   ') + tr('Remove'), shortcut: 'DEL', enabled: n > 0 && !this.remBtn?.disabled, click: () => this.doRemove() } : null,
				o.canToggle ? { text: (nativeChk ? '' : '   ') + tr('Enable'), shortcut: 'Ctrl+E', enabled: n > 0 && !this.enBtn?.disabled, click: () => this.doToggle(true) } : null,
				o.canToggle ? { text: (nativeChk ? '' : '   ') + tr('Disable'), shortcut: 'Ctrl+D', enabled: n > 0 && !this.disBtn?.disabled, click: () => this.doToggle(false) } : null,
				o.onComment ? { text: (nativeChk ? '' : '   ') + tr('Comment'), shortcut: 'Ctrl+M', enabled: n > 0 && !this.comBtn?.disabled, click: () => this.doComment() } : null,
				cellVal ? { text: (nativeChk ? '' : '   ') + tr('Copy Value'), click: () => this.copyValue() } : null,
				n ? { text: (nativeChk ? '' : '   ') + tr(n > 1 ? 'Copy Rows' : 'Copy Row'), shortcut: 'Ctrl+C', click: () => this.copyRows() } : null
			].filter(Boolean);

			const menuItems = [
				catId ? chk(tr('Show Categories'), this.showCategories, toggleCats) : null,
				chk(tr('Detail Mode'), this.detailMode, toggleDetail),
				{ text: (nativeChk ? '' : '   ') + tr(this.inlineComments() ? "Don't Inline Comments" : 'Inline Comments'), click: toggleInline },
				'-',
				{ text: showColsLabel, items: colItems, sub: colItems, click: () => this.showColumnsMenu(null, x, y) },
				'-',
				{ text: (nativeChk ? '' : '   ') + tr('Find'), shortcut: 'Ctrl+F', click: () => this.openFind() },
				{ text: (nativeChk ? '' : '   ') + tr('Find Next'), shortcut: 'Ctrl+G', enabled: !!this.findText && this.hits.length > 0, click: () => this.findStep(1) },
				'-',
				{ text: (nativeChk ? '' : '   ') + tr('Select All'), shortcut: 'Ctrl+A', enabled: dv.length > 0, click: () => this.select(dv.map((r) => r.id)) },
				crud.length ? '-' : null,
				...crud,
				list.length ? '-' : null,
				...list.map((a) => ({ text: (nativeChk ? '' : '   ') + a.text, enabled: a.enabled, click: a.click }))
			];

			const m = wb.menu(x, y, menuItems);

			/* fallback cascading submenu when wb.menu does not render nested items natively */
			if (!nativeSub && m?.el) {
				const rows = [].filter.call(m.el.children, (el) => el.localName == 'div');
				const scRow = rows.find((el) => el.textContent.trim() == tr('Show Columns'));

				if (scRow) {
					scRow.appendChild(E('span', { 'class': 'sc' }, [ '▸' ]));
					let subEl = null;
					const closeSub = () => { if (subEl) { subEl.remove(); subEl = null; } };
					const origClose = m.close.bind(m);

					m.close = () => { closeSub(); origClose(); };
					scRow.onclick = (ev) => { ev.stopPropagation(); };
					rows.forEach((row) => {
						if (row !== scRow)
							row.addEventListener('pointerenter', closeSub);
					});
					scRow.addEventListener('pointerenter', () => {
						if (subEl)
							return;

						subEl = E('div', { 'class': 'wbmenu', 'style': 'z-index:125;max-height:70vh;overflow-y:auto' }, colItems.map((it) => E('div', {
							'class': it.enabled === false ? 'off' : '',
							'pointerdown': (ev) => ev.stopPropagation(),
							'click': (ev) => { ev.stopPropagation(); m.close(); it.click(); }
						}, [ E('span', {}, [ it.text ]) ])));
						document.body.appendChild(subEl);

						const rr = scRow.getBoundingClientRect();
						const sx = rr.right + subEl.offsetWidth > innerWidth ? Math.max(0, rr.left - subEl.offsetWidth + 2) : rr.right - 2;
						const sy = Math.max(0, Math.min(rr.top - 2, innerHeight - subEl.offsetHeight - 4));

						subEl.style.left = sx + 'px';
						subEl.style.top = sy + 'px';
					});
				}
			}

			return m;
		}

		wb.menu(x, y, [
			{ text: tr('Table settings'), icon: 'wrench', click: () => this.settingsPopup(null, x, y) },
			n && o.onOpen && (!o.canOpen || o.canOpen(sel[0])) ? { text: tr('Open'), icon: 'edit', shortcut: 'Enter', click: () => o.onOpen(sel[0]) } : null,
			n && o.canToggle ? { text: tr('Enable'), icon: 'play', icls: 'green', shortcut: 'Ctrl+E', click: () => this.doToggle(true) } : null,
			n && o.canToggle ? { text: tr('Disable'), icon: 'pause', shortcut: 'Ctrl+Shift+E', click: () => this.doToggle(false) } : null,
			n && o.onRemove ? { text: tr('Remove'), icon: 'close', icls: 'red', shortcut: 'Del', enabled: !this.remBtn.disabled, click: () => this.doRemove() } : null,
			n && o.onComment ? { text: tr('Comment'), icon: 'comment', shortcut: 'Ctrl+M', enabled: !this.comBtn.disabled, click: () => this.doComment() } : null,
			n ? '-' : null,
			cellVal ? { text: tr('Copy Value'), icon: 'copy', click: () => this.copyValue() } : null,
			n ? { text: tr(n > 1 ? 'Copy Rows' : 'Copy Row'), icon: 'copy', shortcut: 'Ctrl+C', click: () => this.copyRows() } : null,
			list.length ? '-' : null
		].concat(list.map((a) => ({ text: a.text, enabled: a.enabled, click: a.click }))));
	}

	settingsPopup(anchor, x, y) {
		if (anchor && wb.closeAnchor(anchor))
			return;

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
				const all = (this.hasSelectCol() ? [ { id: SEL, text: '' } ] : []).concat(this.o.canReorder ? [ { id: ORD, text: '#' } ] : [], this.allDataCols()).filter((c) => c.id != '__comment' || this.inlineComments());
				const search = E('input', { 'type': 'text', 'class': 'wbf fsearch', 'placeholder': tr('Find') + '...', 'spellcheck': 'false' });
				const list = E('div', { 'style': 'display:flex;flex-direction:column' });
				const drawList = () => {
					const q = search.value.trim().toLowerCase();

					list.replaceChildren(...all.filter((c) => !q || this.colLabel(c).toLowerCase().includes(q)).map((c) => {
						const vis = c.id == SEL ? !this.st.hidden[SEL] : this.isColVisible(c);

						return box(this.colLabel(c), vis, (on) => { this.st.hidden[c.id] = !on; this.save(); this.refresh(); });
					}));
				};

				search.addEventListener('input', drawList);
				drawList();
				body.replaceChildren(
					all.length > 8 ? search : '',
					list,
					E('div', { 'class': 'cacts' }, [
						wb.btn({ text: tr('Show All'), click: () => { all.forEach((c) => { this.st.hidden[c.id] = false; }); this.save(); this.refresh(); drawList(); } }),
						wb.btn({ text: tr('Reset'), click: () => { this.st.widths = {}; this.st.order = null; this.st.hidden = {}; this.st.sort = []; this.auto = {}; this.save(); this.refresh(); drawList(); } })
					])
				);
			}
			else {
				body.replaceChildren(...(wb.legacy ? [] : [
					E('div', { 'class': 'h' }, [ tr('Table tools position') ]),
					wb.radio([ tr('Auto'), tr('Right panel'), tr('Toolbar') ], this.st.tools, (i) => { this.st.tools = i; this.save(); this.toolSig = null; this.buildTools(); })
				]).concat([
					E('div', { 'class': 'h' }, [ tr('Comment Type') ]),
					wb.radio([ tr('Auto'), tr('Header'), tr('Column') ], this.commentType(), (i) => { this.st.commentType = i; this.save(); this.pool.forEach((r) => r.el.remove()); this.pool.clear(); this.headDirty = true; this.refresh(); }),
					E('div', { 'class': 'h' }, [ tr('Table column separator') ]),
					wb.radio([ tr('Auto'), tr('Show'), tr('Hide') ], this.st.seps || 0, (i) => { this.st.seps = i; this.save(); this.seps(); })
				]));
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
		if (wb.legacy && this.fndInput) {
			this.fndInput.focus();
			this.fndInput.select();

			return;
		}

		if (this.fnd)
			return this.fnd.querySelector('input').select();

		const input = E('input', { 'type': 'text', 'class': 'wbx', 'spellcheck': 'false' });
		const cnt = E('span', { 'class': 'fc' });
		const b = (icon, title, click, rot) => {
			const x = wb.btn({ icon, cls: 'flat', title, click });

			if (rot)
				x.querySelector('.ic').style.transform = 'rotate(180deg)';

			x.tabIndex = -1;

			return x;
		};

		this.fnd = E('span', { 'class': 'fnd' }, [
			b('close', tr('Close') + ' (Esc)', () => this.closeFind()), input, cnt,
			b('chev', tr('Next') + ' (Enter)', () => this.findStep(1)),
			b('chev', tr('Previous') + ' (Shift+Enter)', () => this.findStep(-1), true)
		]);
		this.fndCnt = cnt;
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
			else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() == 'g') {
				this.findStep(ev.shiftKey ? -1 : 1);
			}
			else if (ev.key == 'Enter' && !ev.ctrlKey) {
				this.findStep(ev.shiftKey ? -1 : 1);
			}
			else if (ev.key == 'Enter') {
				const r = this.view.find((v) => !v.isCat && v.id == this.cur);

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
		if (wb.legacy) {
			if (this.fndInput)
				this.fndInput.value = '';

			if (this.fndClear)
				this.fndClear.hidden = true;

			this.findText = null;
			this.hits = [];
			this.hit = -1;
			this.updateFindCount();
			this.refresh();
			this.el.focus({ preventScroll: true });

			return;
		}

		this.fnd?.replaceWith(this.findBtn);
		this.fnd = null;
		this.fndCnt = null;
		this.findText = null;
		this.hits = [];
		this.hit = -1;
		this.paint(true);
		this.layoutBar();
		this.el.focus({ preventScroll: true });
	}

	updateFindCount() {
		if (!this.fnd || !this.fndCnt)
			return;

		const q = this.findText;

		this.fnd.classList.toggle('none', !!q && !this.hits.length);
		this.fndCnt.textContent = q ? (this.hits.length ? (this.hit + 1) + '/' + this.hits.length : '0/0') : '';
	}

	findAll() {
		const q = this.findText?.toLowerCase();

		this.hits = [];

		if (!q)
			return this.updateFindCount();

		const cols = this.cols().filter((c) => c.id != SEL && c.id != ORD);
		const showHdrCm = !this.inlineComments() && !!(this.o.onComment || this.o.commentCol);

		this.view.forEach((r, i) => {
			if (r.isCat)
				return;

			if (showHdrCm && r.comment) {
				const t = (r.comment || '').toLowerCase();

				for (let p = t.indexOf(q); p >= 0; p = t.indexOf(q, p + q.length))
					this.hits.push({ r, i, c: '__cm', s: p });
			}

			cols.forEach((c) => {
				const t = this.cellText(r, c.id).toLowerCase();

				for (let p = t.indexOf(q); p >= 0; p = t.indexOf(q, p + q.length))
					this.hits.push({ r, i, c: c.id, s: p });
			});
		});
		this.updateFindCount();
	}

	findStep(d) {
		if (this.hits.length) {
			this.hit = (this.hit + d + this.hits.length) % this.hits.length;

			const h = this.hits[this.hit], target = h.r;

			this.select([ target.id ], target.id);
			this.scrollTo(h.i, 'center');
		}

		this.updateFindCount();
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
			(this.flt.querySelector('.flt-val input') || this.flt.querySelectorAll('.fr input')[2])?.focus();
		}
		else if (this.filters) {
			this.filters = null;
			this.fdirty = false;
			this.refresh();
		}
	}

	colSuggestions(colId) {
		if (!colId)
			return [];

		const set = new Set();

		for (const r of this.rows) {
			const t = this.cellText(r, colId).trim();

			if (t) {
				set.add(t);
				if (set.size > 40)
					return [];
			}
		}

		return Array.from(set).sort().map((v) => ({ value: v, text: v }));
	}

	drawFilter() {
		const ops = wb.legacy ? OPS_LEGACY : OPS;
		const rows = E('div', { 'class': 'rows' });
		const dirty = () => { this.fdirty = true; state(); };
		const go = wb.legacy
			? wb.btn({ text: tr('Filter'), cls: 'flt-go', click: () => {
				this.filters = this.frows.some((f) => f.value !== '') ? this.frows.map((f) => Object.assign({}, f)) : null;
				this.fdirty = false;
				state();
				this.refresh();
			} })
			: wb.btn({ text: tr('Apply'), icon: 'check', click: () => {
				if (!this.filters || this.fdirty)
					this.filters = this.frows.map((f) => Object.assign({}, f));
				else
					this.filters = null;

				this.fdirty = false;
				state();
				this.refresh();
			} });
		const state = () => {
			const on = !!this.filters;

			if (wb.legacy) {
				go.classList.toggle('chk', on && !this.fdirty);

				return;
			}

			const t = on ? (this.fdirty ? 'Update' : 'Disable') : 'Apply';

			go.querySelector('.tx').textContent = tr(t);
			go.querySelector('.ic').replaceWith(wb.icon(on ? (this.fdirty ? 'reset' : 'close') : 'check', on ? (this.fdirty ? 'cyan' : 'red') : 'green'));
		};

		this.frows.forEach((f, i) => {
			const val = wb.combo({
				cls: 'flt-val',
				editable: true, value: f.value, items: this.colSuggestions(f.col),
				reload: () => this.colSuggestions(f.col),
				onchange: (x) => { f.value = x; dirty(); }
			});

			val.style.flex = '1';
			val.style.minWidth = '60px';

			const colCombo = wb.combo({
				cls: 'flt-col' + (f.col ? ' has-field' : ''),
				items: [ { value: '', text: tr('Any column') } ].concat(this.allDataCols().map((c) => ({ value: c.id, text: this.colLabel(c) }))),
				value: f.col, fit: true,
				onchange: (x) => {
					f.col = x;
					colCombo.classList.toggle('has-field', !!x);
					val.setItems(this.colSuggestions(x), f.value);
					dirty();
				}
			});

			rows.appendChild(E('div', { 'class': 'fr' }, [
				colCombo,
				wb.combo({ cls: 'flt-op', items: ops.map((x, n) => ({ value: n, text: tr(x[0]) })), value: f.op, fit: true, onchange: (x) => { f.op = x; dirty(); } }),
				val,
				wb.btn({ icon: wb.legacy && wb.hasIcon('fltplus') ? 'fltplus' : 'plus', icls: 's12', title: tr('Add'), click: () => { this.frows.splice(i + 1, 0, { col: '', op: 0, value: '' }); dirty(); this.drawFilter(); } }),
				wb.btn({ icon: wb.legacy && wb.hasIcon('fltminus') ? 'fltminus' : 'minus', icls: 's12', title: tr('Remove'), click: () => { this.frows.splice(i, 1); this.frows.length || this.frows.push({ col: '', op: 0, value: '' }); dirty(); this.drawFilter(); } })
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
		const ctrl = ev.ctrlKey || ev.metaKey, k = ev.key, dv = this.dataView(), n = dv.length;
		const i = dv.findIndex((r) => r.id == this.cur), page = Math.max(1, Math.floor(this.bd.clientHeight / this.rh()) - 1);
		let to = null;

		if (ev.altKey || (ev.target !== this.el && !ev.target.closest('.bd, .fnd')))
			return;

		if (k == 'ArrowDown' || k == 'ArrowUp') to = i < 0 ? 0 : wb.clamp(i + (k == 'ArrowDown' ? 1 : -1), 0, n - 1);
		else if (k == 'PageDown') to = Math.min(n - 1, Math.max(0, i) + page);
		else if (k == 'PageUp') to = Math.max(0, Math.max(0, i) - page);
		else if (k == 'Home') to = 0;
		else if (k == 'End') to = n - 1;

		if (to != null) {
			if (n) {
				const id = dv[to].id;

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

				this.scrollTo(this.index(id));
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
		else if (k == 'Enter') { const r = dv[i]; r && this.o.onOpen?.(r); }
		else if (k.toLowerCase() == 'a' && ctrl) this.select(dv.map((r) => r.id));
		else if (k.toLowerCase() == 'c' && ctrl && !ev.shiftKey && ev.target === this.el) this.copyRows();
		else if (k.toLowerCase() == 'e' && ctrl && this.o.canToggle) this.doToggle(!ev.shiftKey);
		else if (k.toLowerCase() == 'd' && ctrl && !ev.shiftKey && wb.legacy && this.o.canToggle) this.doToggle(false);
		else if (k.toLowerCase() == 'f' && ctrl) this.openFind();
		else if (k.toLowerCase() == 'g' && ctrl) this.findStep(ev.shiftKey ? -1 : 1);
		else if (k.toLowerCase() == 'm' && ctrl && this.comBtn) this.doComment();
		else return;

		ev.preventDefault();
		ev.stopPropagation();
	}

	/* preferred size, used when the window has no stored geometry */
	implicit() {
		const n = wb.clamp(this.view.length || this.rows.length, 8, 16);

		return {
			w: (this.total || 300) + 16 * wb.settings.uiSize / 12 + (this.rt.hidden ? 0 : this.rt.offsetWidth) + 2,
			h: n * this.rh() + this.bar.offsetHeight + this.th.offsetHeight + this.ft.offsetHeight + 18
		};
	}
}

return baseclass.extend({ Table, sortKey, textWidth, ruler });
