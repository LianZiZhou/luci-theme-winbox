'use strict';
'require baseclass';
'require winbox.icons as icons';
'require winbox.i18n as i18n';

/* Shared toolkit of the shell and the page frames: settings, popups, menus, tooltips, inputs, QR. */

const LEGACY = !!(window.WB && window.WB.legacy);
const KEY = LEGACY ? 'winbox.legacy.settings' : 'winbox.settings';
const OTHER_KEY = LEGACY ? 'winbox.settings' : 'winbox.legacy.settings';
const LANG_KEY = 'winbox.lang';
const LEGACY_ZOOM = [ 8, 11, 14, 17, 22 ]; /* 72, 96, 120, 144, 192 DPI (75%..200% of 11px Tahoma) */

const DEFAULTS = {
	themeMode: LEGACY ? 2 : 0, /* 0 auto, 1 dark, 2 light */
	lang: 'auto',             /* 'auto' | 'en' | 'zh-CN' | 'zh-TW' | 'fr' | 'es' | 'ru' | custom */
	uiSize: LEGACY ? 11 : 12, spacingSize: LEGACY ? 11 : 12,
	fontWeight: 380, accFontWeightDiff: 50, letterSpacing: 0,
	fontName: LEGACY ? 'Tahoma' : 'Inter', monoFontName: LEGACY ? 'Consolas' : 'JetBrains Mono',
	hidePasswords: true, confirmTableRemove: true, confirmCloseDirty: true,
	tableToolsInToolbar: LEGACY ? 1 : 0, hasTableColumnSeparator: true, tableRowPadding: LEGACY ? 1 : 3,
	commentType: 'header',    /* 'header' | 'column' */
	inlineComments: false,    /* false = WinBox ;;; comment row above item, true = Comment column */
	commentColFront: false,
	termBufferSize: 1000,
	resourcePanel: true, menuCollapsed: false, menuSections: false, autosaveOnClose: true,
	resItems: LEGACY
		? { id: true, model: true, mem: true, hdd: true, cpu: true, temp: true, up: true, time: true, date: true }
		: { id: true, model: true, mem: true, hdd: true, cpu: true, temp: true, up: true, time: true }
};

let settings = load();
const watchers = [];
const popups = [];
let tipEl = null, tipTimer = null, tipPos = [ 0, 0 ];

function readSharedLang() {
	try {
		const raw = localStorage.getItem(LANG_KEY);

		if (!raw)
			return null;

		return raw[0] == '"' ? JSON.parse(raw) : raw;
	}
	catch (e) {
		return null;
	}
}

function syncLangStorage(lang) {
	const val = lang || 'auto';

	try { localStorage.setItem(LANG_KEY, val); } catch (e) {}

	try {
		const raw = localStorage.getItem(OTHER_KEY);
		const other = raw ? (JSON.parse(raw) || {}) : (LEGACY ? {} : null);

		if (other && typeof(other) == 'object') {
			if (val == 'auto')
				delete other.lang;
			else
				other.lang = val;

			localStorage.setItem(OTHER_KEY, JSON.stringify(other));
		}
	}
	catch (e) {}
}

function syncCommentPair(out, src) {
	if (src && 'commentType' in src && !('inlineComments' in src))
		out.inlineComments = (out.commentType === 'column');
	else if (src && 'inlineComments' in src && !('commentType' in src))
		out.commentType = out.inlineComments ? 'column' : 'header';
	else {
		out.commentType = out.commentType === 'column' ? 'column' : 'header';
		out.inlineComments = (out.commentType === 'column');
	}
}

function emitComments() {
	try {
		window.dispatchEvent(new CustomEvent('wb-comments', { detail: settings }));
		document.dispatchEvent(new CustomEvent('wb-comments', { detail: settings }));
	}
	catch (e) {}
}

function load() {
	let s = {};

	try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}

	const sharedLang = readSharedLang();
	const out = Object.assign({}, DEFAULTS, sharedLang ? { lang: sharedLang } : null, s);

	if (sharedLang && !s.lang)
		out.lang = sharedLang;

	syncCommentPair(out, s);
	out.resItems = Object.assign({}, DEFAULTS.resItems, s.resItems || {});

	return out;
}

const tr = (s) => i18n.tr(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function applySettings() {
	const s = settings, st = document.documentElement.style;
	const base = LEGACY ? 11 : 12;
	const fs = s.uiSize, sc = s.spacingSize / base, f = fs / base;
	const even = (n) => { const r = Math.round(n * f); return r + (r % 2); };
	const weight = (n) => Math.min(n + s.accFontWeightDiff, 800);
	const lh = LEGACY ? Math.round(14 * f) : (Math.round(fs * .96875) + Math.round(fs * .2412));
	const swh = (lh + 2) - ((lh + 2) % 2), swo = Math.floor(swh / 5), swk = swh - swo * 2;
	const swso = Math.floor(swh / 6), swsk = swh - swso * 2;
	const vars = {
		'--fs': fs + 'px', '--lh': lh + 'px', '--zoom': String(f),
		'--f': f + 'px', '--s': sc + 'px', '--i12': even(12) + 'px', '--i20': even(LEGACY ? 16 : 20) + 'px',
		'--swh': swh + 'px', '--swo': swo + 'px', '--swk': swk + 'px',
		'--swso': swso + 'px', '--swsk': swsk + 'px',
		'--w': s.fontWeight, '--w4': weight(400), '--w5': weight(500), '--w6': weight(600), '--w7': weight(700), '--w8': weight(800),
		'--ls': s.letterSpacing + 'px', '--rowpad': Math.round(s.tableRowPadding * sc) + 'px'
	};

	for (const k in vars)
		st.setProperty(k, vars[k]);

	if (LEGACY) {
		if (s.fontName && s.fontName != 'Tahoma' && s.fontName != 'Inter')
			st.setProperty('--font', '"%s", Tahoma, "Microsoft Sans Serif", system-ui, sans-serif'.replace('%s', s.fontName.replace(/["\\;{}]/g, '')));
		else
			st.removeProperty('--font');

		document.documentElement.setAttribute('data-darkmode', 'false');
		document.documentElement.setAttribute('data-legacy', 'true');
	}
	else {
		if (s.fontName && s.fontName != 'Inter')
			st.setProperty('--font', '"%s", "WB Inter", system-ui, sans-serif'.replace('%s', s.fontName.replace(/["\\;{}]/g, '')));
		else
			st.removeProperty('--font');

		const dark = s.themeMode == 1 || (s.themeMode == 0 && matchMedia('(prefers-color-scheme: dark)').matches);

		document.documentElement.setAttribute('data-darkmode', dark);
	}
}

const changed = () => { applySettings(); watchers.slice().forEach((fn) => fn(settings)); };

window.addEventListener('storage', (ev) => {
	if (ev.key == KEY || ev.key == LANG_KEY) {
		const prevComments = settings.commentType + '|' + settings.commentColFront;

		settings = load();
		changed();

		if ((settings.commentType + '|' + settings.commentColFront) != prevComments)
			emitComments();
	}
});

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', changed);

/* ----------------------------------------------------------- clipboard / IO */

async function copyText(text) {
	const s = String(text ?? '');

	if (navigator.clipboard?.writeText) {
		try {
			await navigator.clipboard.writeText(s);

			return true;
		}
		catch (e) {}
	}

	const ta = E('textarea', { 'style': 'position:fixed;left:-9999px;top:0;opacity:0' });

	ta.value = s;
	document.body.appendChild(ta);
	ta.select();

	let ok = false;

	try { ok = document.execCommand('copy'); } catch (e) {}

	ta.remove();

	return ok;
}

function downloadText(filename, text, mime) {
	const blob = new Blob([ text ], { type: mime || 'text/plain;charset=utf-8' });
	const u = URL.createObjectURL(blob), a = E('a', { 'href': u, 'download': filename });

	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(u), 2000);
}

function pickFile(accept) {
	return new Promise((resolve) => {
		const i = E('input', { 'type': 'file', 'accept': accept || null });

		i.addEventListener('change', () => resolve(i.files[0] || null));
		i.click();
	});
}

/* -------------------------------------------------------- minimal QR SVG */

/* Byte-mode QR code generator (ECC Level L, versions 1..14) for WireGuard export */
const QR_EC = [
	null,
	[ 19, 7, 1 ], [ 34, 10, 1 ], [ 55, 15, 1 ], [ 80, 20, 1 ], [ 108, 26, 1 ],
	[ 136, 18, 2 ], [ 156, 20, 2 ], [ 194, 24, 2 ], [ 232, 30, 2 ], [ 274, 18, 4 ],
	[ 324, 20, 4 ], [ 370, 24, 4 ], [ 428, 26, 4 ], [ 461, 30, 4 ]
];
const QR_ALIGN = [
	null, [], [ 6, 18 ], [ 6, 22 ], [ 6, 26 ], [ 6, 30 ], [ 6, 34 ],
	[ 6, 22, 38 ], [ 6, 24, 42 ], [ 6, 26, 46 ], [ 6, 28, 50 ],
	[ 6, 30, 54 ], [ 6, 32, 58 ], [ 6, 34, 62 ], [ 6, 26, 46, 66 ]
];

function gfMul(a, b) {
	let r = 0;

	for (let i = 0; i < 8; i++) {
		if (b & 1) r ^= a;

		const hi = a & 0x80;

		a = (a << 1) & 0xff;
		if (hi) a ^= 0x1d;
		b >>= 1;
	}

	return r;
}

function rsPoly(deg) {
	let p = [ 1 ];

	for (let i = 0, root = 1; i < deg; i++) {
		const next = new Array(p.length + 1).fill(0);

		for (let j = 0; j < p.length; j++) {
			next[j] ^= p[j];
			next[j + 1] ^= gfMul(p[j], root);
		}

		p = next;
		root = gfMul(root, 2);
	}

	return p;
}

function rsRem(data, deg) {
	const poly = rsPoly(deg), rem = new Array(deg).fill(0);

	for (const b of data) {
		const f = b ^ rem.shift();

		rem.push(0);

		for (let i = 0; i < deg; i++)
			rem[i] ^= gfMul(poly[i + 1], f);
	}

	return rem;
}

function qrMatrix(text) {
	const bytes = Array.from(new TextEncoder().encode(String(text)));
	let ver = 1;

	while (ver < QR_EC.length && bytes.length > QR_EC[ver][0] - (ver < 10 ? 2 : 3))
		ver++;

	if (ver >= QR_EC.length)
		return null;

	const [ dataTotal, ecPerBlk, blkCnt ] = QR_EC[ver], size = ver * 4 + 17;
	const bits = [];
	const push = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };

	push(4, 4);
	push(bytes.length, ver < 10 ? 8 : 16);
	bytes.forEach((b) => push(b, 8));
	push(0, Math.min(4, dataTotal * 8 - bits.length));
	while (bits.length % 8) bits.push(0);

	const cw = [];

	for (let i = 0; i < bits.length; i += 8) {
		let v = 0;

		for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
		cw.push(v);
	}

	for (let p = 0; cw.length < dataTotal; p++) cw.push(p & 1 ? 0x11 : 0xec);

	const shortCnt = blkCnt - (dataTotal % blkCnt), shortLen = Math.floor(dataTotal / blkCnt);
	const blocks = [], ecs = [];

	for (let i = 0, off = 0; i < blkCnt; i++) {
		const len = shortLen + (i >= shortCnt ? 1 : 0), blk = cw.slice(off, off + len);

		off += len;
		blocks.push(blk);
		ecs.push(rsRem(blk, ecPerBlk));
	}

	const stream = [];

	for (let i = 0; i <= shortLen; i++)
		for (let b = 0; b < blkCnt; b++)
			if (i < blocks[b].length) stream.push(blocks[b][i]);

	for (let i = 0; i < ecPerBlk; i++)
		for (let b = 0; b < blkCnt; b++)
			stream.push(ecs[b][i]);

	const mod = Array.from({ length: size }, () => new Uint8Array(size));
	const func = Array.from({ length: size }, () => new Uint8Array(size));
	const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < size && c < size) { mod[r][c] = v ? 1 : 0; func[r][c] = 1; } };

	const finder = (r, c) => {
		for (let dy = -1; dy <= 7; dy++)
			for (let dx = -1; dx <= 7; dx++)
				set(r + dy, c + dx, dy >= 0 && dy <= 6 && dx >= 0 && dx <= 6 && (dy == 0 || dy == 6 || dx == 0 || dx == 6 || (dy >= 2 && dy <= 4 && dx >= 2 && dx <= 4)));
	};

	finder(0, 0);
	finder(0, size - 7);
	finder(size - 7, 0);

	for (let i = 8; i < size - 8; i++) {
		set(6, i, (i & 1) == 0);
		set(i, 6, (i & 1) == 0);
	}

	const al = QR_ALIGN[ver];

	for (const r of al)
		for (const c of al)
			if (!func[r][c])
				for (let dy = -2; dy <= 2; dy++)
					for (let dx = -2; dx <= 2; dx++)
						set(r + dy, c + dx, Math.max(Math.abs(dx), Math.abs(dy)) != 1);

	/* reserve format info & dark module */
	for (let i = 0; i <= 8; i++) {
		if (i != 6) { set(8, i, 0); set(i, 8, 0); }
		if (i < 8) { set(8, size - 1 - i, 0); set(size - 1 - i, 8, 0); }
	}
	set(size - 8, 8, 1);

	/* version info for v >= 7 (BCH 18,6) */
	if (ver >= 7) {
		let rem = ver << 12;

		for (let i = 5; i >= 0; i--)
			if (rem & (1 << (i + 12)))
				rem ^= 0x1f25 << i;

		const vbits = (ver << 12) | rem;

		for (let i = 0; i < 18; i++) {
			const b = (vbits >> i) & 1, a = Math.floor(i / 3), d = size - 11 + (i % 3);

			set(a, d, b);
			set(d, a, b);
		}
	}

	/* place data bits */
	let bitIdx = 0;

	for (let right = size - 1; right >= 1; right -= 2) {
		if (right == 6) right = 5;

		const up = (((size - 1 - right) >> 1) & 1) == 0;

		for (let s = 0; s < size; s++) {
			const r = up ? size - 1 - s : s;

			for (let j = 0; j < 2; j++) {
				const c = right - j;

				if (!func[r][c]) {
					const b = bitIdx < stream.length * 8 ? (stream[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1 : 0;

					mod[r][c] = b;
					bitIdx++;
				}
			}
		}
	}

	/* apply mask 0: (r + c) % 2 == 0, format bits for ECC-L (01) + mask 0 (000) */
	const maskFn = [
		(r, c) => (r + c) % 2 == 0, (r) => r % 2 == 0, (r, c) => c % 3 == 0, (r, c) => (r + c) % 3 == 0,
		(r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 == 0,
		(r, c) => (r * c) % 2 + (r * c) % 3 == 0,
		(r, c) => ((r * c) % 2 + (r * c) % 3) % 2 == 0,
		(r, c) => ((r + c) % 2 + (r * c) % 3) % 2 == 0
	];
	let bestMask = 0, bestPen = 1e9;

	for (let m = 0; m < 8; m++) {
		let pen = 0, dark = 0;

		for (let r = 0; r < size; r++) {
			let run = 1, prev = -1;

			for (let c = 0; c < size; c++) {
				const v = func[r][c] ? mod[r][c] : (mod[r][c] ^ (maskFn[m](r, c) ? 1 : 0));

				dark += v;
				if (v == prev) { if (++run == 5) pen += 3; else if (run > 5) pen++; }
				else { run = 1; prev = v; }
			}
		}

		pen += Math.abs(Math.round(dark * 100 / (size * size)) - 50) * 2;
		if (pen < bestPen) { bestPen = pen; bestMask = m; }
	}

	for (let r = 0; r < size; r++)
		for (let c = 0; c < size; c++)
			if (!func[r][c] && maskFn[bestMask](r, c))
				mod[r][c] ^= 1;

	/* format info (ECC L = 01, BCH 15,5) */
	const dataFmt = (1 << 3) | bestMask;
	let rem = dataFmt << 10;

	for (let i = 4; i >= 0; i--)
		if (rem & (1 << (i + 10)))
			rem ^= 0x537 << i;

	const fbits = ((dataFmt << 10) | rem) ^ 0x5412;

	for (let i = 0; i <= 5; i++) set(8, i, (fbits >> (14 - i)) & 1);
	set(8, 7, (fbits >> 8) & 1);
	set(8, 8, (fbits >> 7) & 1);
	set(7, 8, (fbits >> 6) & 1);
	for (let i = 9; i < 15; i++) set(14 - i, 8, (fbits >> (14 - i)) & 1);
	for (let i = 0; i < 8; i++) set(8, size - 1 - i, (fbits >> i) & 1);
	for (let i = 8; i < 15; i++) set(size - 15 + i, 8, (fbits >> i) & 1);

	return mod;
}

function qrSvg(text, px) {
	const m = qrMatrix(text);

	if (!m)
		return null;

	const n = m.length, q = 3, full = n + q * 2, NS = 'http://www.w3.org/2000/svg';
	let d = '';

	for (let r = 0; r < n; r++)
		for (let c = 0; c < n; c++)
			if (m[r][c])
				d += 'M%d %dh1v1h-1z'.format(c + q, r + q);

	const svg = document.createElementNS(NS, 'svg');

	svg.setAttribute('viewBox', '0 0 %d %d'.format(full, full));
	svg.setAttribute('width', px || 200);
	svg.setAttribute('height', px || 200);
	svg.setAttribute('shape-rendering', 'crispEdges');

	const bg = document.createElementNS(NS, 'rect');

	bg.setAttribute('width', full);
	bg.setAttribute('height', full);
	bg.setAttribute('fill', '#fff');

	const p = document.createElementNS(NS, 'path');

	p.setAttribute('d', d);
	p.setAttribute('fill', '#000');
	svg.append(bg, p);

	return svg;
}

/* ------------------------------------------------------------------ pop-ups */

function closePopups(upto) {
	while (popups.length && popups[popups.length - 1] !== upto)
		popups[popups.length - 1].close();
}

function closeAnchor(anchor) {
	if (!anchor)
		return false;

	const idx = popups.findIndex((p) => p.opened && (p.anchor === anchor || (typeof(anchor) == 'string' && p.key === anchor)));

	if (idx < 0)
		return false;

	while (popups.length > idx)
		popups[popups.length - 1].close();

	return true;
}

document.addEventListener('pointerdown', (ev) => {
	hideTip();

	for (let i = popups.length - 1; i >= 0; i--) {
		const p = popups[i];

		if (p.el.contains(ev.target) || (p.anchor && p.anchor.contains && p.anchor.contains(ev.target)))
			return;

		if (p.sticky)
			return;

		p.close();
	}
}, true);

document.addEventListener('keydown', (ev) => {
	if (ev.key == 'Escape' && popups.length && !popups[popups.length - 1].sticky) {
		ev.preventDefault();
		ev.stopPropagation();
		popups[popups.length - 1].close();
	}
}, true);

/*
 * popup({ anchor|x,y, content, cls, minWidth, align: 'left'|'right'|'midleft'|'sub', onclose })
 */
function popup(o) {
	if (o.anchor && o.toggle !== false && closeAnchor(o.anchor))
		return { el: E('div'), anchor: o.anchor, opened: false, toggledOff: true, place() {}, close() {} };

	if (o.key) {
		const prevIdx = popups.findIndex((p) => p.opened && p.key === o.key);

		if (prevIdx >= 0) {
			while (popups.length > prevIdx)
				popups[popups.length - 1].close();

			if (o.toggle)
				return { el: E('div'), key: o.key, opened: false, toggledOff: true, place() {}, close() {} };
		}
	}

	const el = E('div', { 'class': 'wbpop ' + (o.cls || ''), 'tabindex': -1 });

	if (o.minWidth)
		el.style.minWidth = 'calc(%d * var(--f))'.format(o.minWidth);

	[].concat(o.content || []).forEach((c) => c && el.appendChild(c));
	document.body.appendChild(el);
	o.anchor?.classList?.add('open');
	if (o.anchor?.classList?.contains('wbb'))
		o.anchor.classList.add('on');

	const self = {
		el, anchor: o.anchor, key: o.key || null, sticky: o.sticky, opened: true,

		place() {
			const W = innerWidth, H = innerHeight, r = o.anchor ? o.anchor.getBoundingClientRect() : null;
			const rect = r || { left: o.x, right: o.x, top: o.y, bottom: o.y, width: 0 };
			let x, y, max;

			el.style.maxHeight = '';

			if (o.align == 'sub') {
				x = LEGACY ? rect.right : rect.right - 4; y = rect.top;
				el.style.maxHeight = (H - 24) + 'px';
				y = Math.max(12, Math.min(y, H - 12 - el.offsetHeight));
			}
			else if (o.align == 'midleft') {
				x = rect.left - el.offsetWidth; y = rect.top; max = H - y;
			}
			else {
				x = (o.align == 'right') ? rect.right - el.offsetWidth : rect.left;
				y = rect.bottom; max = H - y;

				if (o.flip !== false && el.offsetHeight > max && rect.top > max) {
					max = rect.top;
					y = rect.top - Math.min(el.offsetHeight, max);
				}
			}

			if (max != null)
				el.style.maxHeight = Math.max(60, max - 4) + 'px';

			el.style.left = clamp(x, 0, Math.max(0, W - el.offsetWidth)) + 'px';
			el.style.top = Math.max(0, y) + 'px';
		},

		close() {
			if (!this.opened)
				return;

			this.opened = false;
			popups.splice(popups.indexOf(this), 1);
			el.remove();
			o.anchor?.classList?.remove('on', 'open');
			api.onpopup(popups.length);
			o.onclose?.();
		}
	};

	popups.push(self);
	api.onpopup(popups.length);
	self.place();

	if (o.focus !== false)
		(el.querySelector('[autofocus]') || el).focus({ preventScroll: true });

	return self;
}

function menu(x, y, items, parentMenu, anchor) {
	if (anchor && closeAnchor(anchor))
		return { el: E('div'), anchor, opened: false, toggledOff: true, closeRoot() {}, close() {} };

	if (!parentMenu) {
		for (let i = popups.length - 1; i >= 0; i--) {
			const p = popups[i];

			if (p.sticky || (anchor && p.el?.contains?.(anchor)))
				break;

			p.close();
		}
	}

	const el = E('div', { 'class': 'wbmenu', 'tabindex': -1 });
	let childSub = null, subTimer = null;
	const closeChild = () => {
		clearTimeout(subTimer);
		if (childSub) {
			const c = childSub;

			childSub = null;
			c.close();
		}
	};
	const closeRoot = () => {
		if (parentMenu)
			parentMenu.closeRoot();
		else
			self.close();
	};

	anchor?.classList?.add('open');
	if (anchor?.classList?.contains('wbb'))
		anchor.classList.add('on');

	const self = {
		el, anchor: anchor || null, opened: true, closeRoot,
		close() {
			if (!this.opened)
				return;

			this.opened = false;
			closeChild();
			const idx = popups.indexOf(this);

			if (idx >= 0)
				popups.splice(idx, 1);
			el.remove();
			anchor?.classList?.remove('on', 'open');
			api.onpopup(popups.length);
		}
	};

	items.forEach((it) => {
		if (!it)
			return;

		if (it == '-')
			return el.appendChild(E('hr'));

		const raw = String(it.text ?? '');
		const tabIdx = raw.indexOf('\t');
		let label = tabIdx >= 0 ? raw.slice(0, tabIdx) : raw;
		const accel = (tabIdx >= 0 ? raw.slice(tabIdx + 1).trim() : '') || it.key || it.shortcut || '';
		const subItems = typeof(it.items) == 'function' ? it.items : Array.isArray(it.items) ? () => it.items : null;
		let checked = it.checked;

		if (checked === undefined) {
			if (/^✓\s*/.test(label)) {
				checked = true;
				label = label.replace(/^✓\s*/, '');
			}
			else if (/^\s{2,}/.test(label)) {
				checked = false;
				label = label.replace(/^\s+/, '');
			}
		}

		if (subItems)
			label = label.replace(/\s*[▸►>]\s*$/, '');

		let children;

		if (LEGACY) {
			const gutter = E('span', { 'class': 'mc chk', 'style': 'display:inline-grid;place-items:center' }, [
				checked ? '✓' : (it.icon ? icons.icon(it.icon, 's12 ' + (it.icls || '')) : '')
			]);
			const rightCol = (accel || subItems) ? E('span', { 'class': 'mk sc' }, [ accel || '▸' ]) : '';

			children = [ gutter, E('span', { 'class': 'ml' }, [ label ]), rightCol ];
		}
		else {
			const prefix = checked ? '✓ ' : '';

			children = [
				(it.keepIcon && it.icon) ? icons.icon(it.icon, 's12 ' + (it.icls || '')) : '',
				E('span', {}, [ prefix + label ]),
				subItems ? E('span', { 'class': 'sc' }, [ '▸' ]) : ((it.keepIcon && accel) ? E('span', { 'class': 'sc' }, [ accel ]) : '')
			];
		}

		const openSubMenu = (row) => {
			closeChild();
			const list = subItems();

			if (!list || !list.length)
				return;

			const r = row.getBoundingClientRect();

			childSub = menu(r.right, r.top, list, self);

			if (r.right + childSub.el.offsetWidth > innerWidth && r.left >= childSub.el.offsetWidth)
				childSub.el.style.left = Math.max(0, r.left - childSub.el.offsetWidth) + 'px';
		};

		const row = E('div', {
			'class': (it.enabled === false ? 'off' : '') + (checked ? ' chk' : '') + (subItems ? ' sub' : ''),
			'pointerenter': () => {
				clearTimeout(subTimer);
				if (subItems && it.enabled !== false)
					subTimer = setTimeout(() => self.opened && openSubMenu(row), 160);
				else if (childSub)
					subTimer = setTimeout(closeChild, 160);
			},
			'click': (ev) => {
				if (subItems) {
					ev.stopPropagation();

					return openSubMenu(row);
				}

				closeRoot();
				it.click?.();
			}
		}, children);

		el.appendChild(row);
	});

	document.body.appendChild(el);
	popups.push(self);
	api.onpopup(popups.length);
	el.style.left = Math.max(0, Math.min(x, innerWidth - el.offsetWidth)) + 'px';
	el.style.top = Math.max(0, Math.min(y, innerHeight - el.offsetHeight)) + 'px';
	if (!parentMenu)
		el.focus({ preventScroll: true });
	el.addEventListener('keydown', (ev) => {
		const list = [].filter.call(el.children, (n) => n.localName == 'div' && !n.classList.contains('off'));
		let i = list.findIndex((n) => n.classList.contains('cur'));

		if (ev.key == 'ArrowDown' || ev.key == 'ArrowUp') {
			list[i]?.classList.remove('cur');
			i = (i + (ev.key == 'ArrowDown' ? 1 : list.length - (i < 0 ? 0 : 1))) % list.length;
			list[i]?.classList.add('cur');
			ev.preventDefault();
		}
		else if (ev.key == 'Enter' || (ev.key == 'ArrowRight' && list[i]?.classList.contains('sub'))) {
			list[i]?.click();
			ev.preventDefault();
		}
		else if (ev.key == 'ArrowLeft' && parentMenu) {
			self.close();
			parentMenu.el.focus({ preventScroll: true });
			ev.preventDefault();
		}
	});

	return self;
}

/* ----------------------------------------------------------------- tooltips */

function hideTip() {
	clearTimeout(tipTimer);

	if (tipEl) {
		tipEl.remove();
		tipEl = null;
		api.ontip();
	}
}

function showTip(content, above, pos) {
	hideTip();

	if (pos)
		tipPos = pos;

	if (!content)
		return;

	tipEl = E('div', { 'class': 'wbtip' });
	Array.isArray(content) ? content.forEach((c) => tipEl.append(c)) : tipEl.textContent = content;
	document.body.appendChild(tipEl);

	const w = tipEl.offsetWidth, h = tipEl.offsetHeight;

	tipEl.style.left = Math.max(0, (tipPos[0] + w + 10 > innerWidth) ? innerWidth - w - 10 : tipPos[0]) + 'px';
	tipEl.style.top = Math.max(0, above ? tipPos[1] - h - 10 : Math.min(tipPos[1] + 20, innerHeight - h - 10)) + 'px';
	api.ontip(tipEl);
}

function showRichTip(el, main, accent, sub) {
	hideTip();

	const m = typeof(main) == 'function' ? main() : main;
	const a = typeof(accent) == 'function' ? accent() : accent;
	const s = typeof(sub) == 'function' ? sub() : sub;

	if (!m && !a && !s)
		return null;

	const nodes = [];

	if (m) nodes.push(E('span', { 'class': 'tt-main' }, [ m ]));
	if (a) nodes.push(E('span', { 'class': 'tt-acc' }, [ a ]));
	if (s) nodes.push(E('span', { 'class': 'tt-sub' }, [ s ]));

	tipEl = E('div', { 'class': 'wbtip rich' }, nodes);
	document.body.appendChild(tipEl);

	const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
	let x = tipPos[0], y = tipPos[1] + 20;

	if (Array.isArray(el) && el.length >= 2) {
		x = el[0];
		y = el[1] + 20;
	}
	else if (el && el.getBoundingClientRect) {
		const r = el.getBoundingClientRect();

		x = r.left;
		y = (r.bottom + h + 10 > innerHeight && r.top > h + 6) ? r.top - h - 4 : r.bottom + 4;
	}

	tipEl.style.left = Math.max(0, (x + w + 10 > innerWidth) ? innerWidth - w - 10 : x) + 'px';
	tipEl.style.top = Math.max(0, Math.min(y, innerHeight - h - 6)) + 'px';
	api.ontip(tipEl);

	return tipEl;
}

function tip(el, content, above, delay) {
	el.addEventListener('pointermove', (ev) => { tipPos = [ ev.clientX, ev.clientY ]; });
	el.addEventListener('pointerenter', (ev) => {
		if (ev.pointerType == 'touch')
			return;

		tipPos = [ ev.clientX, ev.clientY ];
		clearTimeout(tipTimer);
		tipTimer = setTimeout(() => el.isConnected && showTip(typeof(content) == 'function' ? content() : content, above), delay ?? 500);
	});
	el.addEventListener('pointerleave', hideTip);

	return el;
}

/* ------------------------------------------------------------------ widgets */

/* btn({ text, icon, icls, cls, title, click, ind, badge, href }) */
function btn(o) {
	const iconOnly = o.icon && !o.text;
	const b = o.href
		? E('a', { 'href': o.href, 'role': 'button', 'class': 'wbb ' + (iconOnly ? 'ico ' : '') + (o.cls || ''), 'style': 'text-decoration:none' })
		: E('button', { 'type': 'button', 'class': 'wbb ' + (iconOnly ? 'ico ' : '') + (o.cls || '') });

	if (o.icon) {
		const ic = icons.icon(o.icon, o.icls);

		b.appendChild(o.badge ? E('span', { 'class': 'bg ' + o.badge }, [ ic ]) : ic);
	}

	if (o.text != null)
		b.appendChild(E('span', { 'class': 'tx' }, [ o.text ]));

	if (o.ind) {
		const i = icons.icon(o.ind, 's12 ' + (o.indcls || ''));

		i.classList.add('ind');
		b.appendChild(i);
	}

	if (o.click)
		b.addEventListener('click', o.click);

	if (o.title) {
		tip(b, o.title, o.above);

		if (iconOnly)
			b.setAttribute('aria-label', typeof(o.title) == 'string' ? o.title.split('\n')[0] : '');
	}

	return b;
}

function radio(items, idx, onchange) {
	const el = E('div', { 'class': 'wbrg', 'role': 'radiogroup' });

	el.select = (i) => [].forEach.call(el.children, (b, n) => {
		b.classList.toggle('on', n == i);
		b.setAttribute('aria-checked', n == i);
	});

	items.forEach((t, i) => el.appendChild(E('button', {
		'type': 'button', 'role': 'radio', 'click': () => { el.select(i); onchange(i); }
	}, [ t ])));
	el.select(idx);

	return el;
}

function toggle(text, on, onchange, cls) {
	const knob = E('b');
	const el = E('button', { 'type': 'button', 'role': 'switch', 'class': 'wbsw ' + (cls || ''), 'click': () => { el.set(!el.on); onchange(el.on); } }, [ E('i', {}, [ knob ]), text ? E('span', {}, [ text ]) : '' ]);

	el.set = (v) => {
		el.on = !!v;
		el.setAttribute('aria-checked', el.on);

		if (cls == 'safe')
			knob.replaceChildren(icons.icon(el.on ? 'check' : 'close'));
	};
	el.set(on);

	return el;
}

function slider(min, max, step, value, oninput, cls) {
	const el = E('input', { 'type': 'range', 'class': 'wbsl ' + (cls || ''), 'min': min, 'max': max, 'step': step });
	const fill = () => el.style.setProperty('--p', ((el.value - min) / (max - min) * 100) + '%');

	el.value = value;
	el.set = (v) => { el.value = v; fill(); };
	el.addEventListener('input', () => { fill(); oninput(+el.value); });
	fill();

	return el;
}

/*
 * combo({ items: [{ value, text, hint, action }], value, editable, width, onchange, footer })
 * WComboBox2: opens on click, type-ahead filters, arrows move focus, Enter selects.
 */
function combo(o) {
	const input = E('input', { 'type': 'text', 'class': 'wbx', 'readonly': o.editable ? null : true, 'spellcheck': 'false', 'autocomplete': 'off', 'placeholder': o.placeholder || null });
	const drop = LEGACY ? icons.icon('chevs') : E('span', { 'class': 'drop' }, [ icons.icon('chevs') ]);
	const el = E('div', { 'class': 'wbcombo' + (o.editable ? ' edit' : '') + (o.cls ? ' ' + o.cls : ''), 'style': o.width ? 'width:calc(%d * var(--f))'.format(o.width) : null }, [ input, o.editable ? E('span', { 'class': 'vl' }) : '', drop ]);
	let pop = null, focus = -1, list = [];

	el.input = input;
	el.items = o.items || [];
	el.value = o.value;

	const cur = () => el.items.find((i) => i.value === el.value);
	const sync = () => { input.value = cur()?.text ?? (el.value != null && el.value !== '' ? String(el.value) : ''); };

	el.set = (v) => { el.value = v; sync(); };
	el.setItems = (items, v) => { el.items = items; if (v !== undefined) el.value = v; sync(); };

	/* as wide as the widest entry */
	if (o.fit) {
		const cv = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(document.body || document.documentElement);

		cv.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
		el.style.width = Math.ceil(Math.max(40, ...el.items.map((i) => cv.measureText(i.text).width)) * 1.04 + 34) + 'px';
	}

	const pick = (it) => {
		pop?.close();
		el.value = it.value;
		sync();
		o.onchange?.(el.value);
	};

	const mark = () => [].forEach.call(pop.el.querySelectorAll('.itm'), (n, i) => {
		n.classList.toggle('cur', i == focus);

		if (i == focus)
			n.scrollIntoView({ block: 'nearest' });
	});

	const fill = (filter) => {
		const box = E('div');
		const icon = el.items.some((i) => i.icon);

		list = el.items.filter((i) => !filter || (i.text + ' ' + (i.desc || '')).toLowerCase().includes(filter.toLowerCase()));
		list.forEach((it) => {
			const isSel = it.value === el.value;
			let lblStyle = null;

			if (o.fontPreview) {
				const fn = String(it.text || '').replace(/["\\;{}]/g, '');
				const fam = /^(system-ui|sans-serif|serif|monospace|ui-sans-serif|ui-monospace)$/i.test(fn) ? fn : '"' + fn + '", system-ui, sans-serif';

				lblStyle = 'font-family:' + fam + (isSel ? ';text-decoration:underline' : '');
			}

			const row = E('div', { 'class': 'itm' + (isSel ? ' sel' : ''), 'click': () => pick(it) }, [ it.icon ? icons.icon(it.icon, 's12 ' + (it.icls || '')) : icon ? E('span', { 'class': 'noic' }) : '', E('span', lblStyle ? { 'style': lblStyle } : {}, [ it.text ]), it.desc ? E('span', { 'class': 'ds' }, [ it.desc ]) : '' ]);

			if (it.buttons || it.button) {
				const bs = E('span', { 'class': 'bs' });

				[].concat(it.buttons || it.button).forEach((bt) => bt && bs.appendChild(btn(Object.assign({}, bt, { cls: 'flat', click: (ev) => { ev.stopPropagation(); pop.close(); bt.click(); } }))));
				row.appendChild(bs);
			}

			box.appendChild(row);
		});

		if (!list.length && !o.editable)
			box.appendChild(E('div', { 'class': 'none' }, [ tr('no item found...') ]));

		return box;
	};

	const open = () => {
		if (el.classList.contains('ro'))
			return;

		if (o.reload)
			el.items = o.reload();

		if (pop || (o.editable && !el.items.length))
			return;

		const box = fill();

		pop = popup({
			anchor: el, align: o.alignRight ? 'right' : 'left', cls: 'list', focus: false, content: [ box, o.footer ? o.footer(() => pop.close()) : null ],
			onclose() { pop = null; focus = -1; if (!o.editable) sync(); }
		});
		pop.box = box;
		pop.el.style.minWidth = 'max(%dpx, calc(220 * var(--f)))'.format(el.offsetWidth);
		pop.place();
		el.classList.add('open');
		focus = list.findIndex((i) => i.value === el.value);
		mark();
	};

	el.addEventListener('click', (ev) => {
		if (o.editable && ev.target === input)
			return;

		input.focus();
		pop ? pop.close() : open();

		if (!o.editable)
			input.select();
	});

	input.addEventListener('input', () => {
		if (!o.editable)
			return;

		el.value = input.value.trim();
		o.onchange?.(el.value, true);

		/* typing narrows the list */
		if (pop) {
			const box = fill(input.value.trim());

			pop.box.replaceWith(box);
			pop.box = box;
			focus = -1;
			list.length ? pop.place() : pop.close();
		}
	});

	/* the first letters jump to an entry */
	let typed = '', typedAt = 0;

	el.addEventListener('keydown', (ev) => {
		if (o.editable || ev.key.length != 1 || ev.ctrlKey || ev.altKey || ev.metaKey || ev.key == ' ')
			return;

		typed = (Date.now() - typedAt > 800 ? '' : typed) + ev.key.toLowerCase();
		typedAt = Date.now();

		const i = el.items.findIndex((x) => x.text.toLowerCase().startsWith(typed));

		if (i < 0)
			return;

		if (pop) {
			focus = list.indexOf(el.items[i]);
			mark();
		}
		else if (!el.classList.contains('ro')) {
			pick(el.items[i]);
		}

		ev.preventDefault();
		ev.stopPropagation();
	});

	el.addEventListener('keydown', (ev) => {
		if (ev.key == 'ArrowDown' || ev.key == 'ArrowUp') {
			if (pop) {
				focus = clamp(focus + (ev.key == 'ArrowDown' ? 1 : -1), 0, list.length - 1);
				mark();
			}
			else {
				open();
			}

			ev.preventDefault();
			ev.stopPropagation();
		}
		else if (ev.key == 'Enter' && pop) {
			if (list[focus])
				pick(list[focus]);

			ev.preventDefault();
			ev.stopPropagation();
		}
	});

	sync();

	return el;
}

/* dialog({ title, body, buttons: [{ text, cls, value, click }], enter, sticky }) -> Promise */
function dialog(o) {
	return new Promise((resolve) => {
		const done = (v) => { ov.remove(); api.ondialog(-1); document.removeEventListener('keydown', key, true); resolve(v); };
		const buttons = o.buttons || (LEGACY
			? [
				{ text: o.ok || tr('OK'), cls: 'accent def', value: true, focus: true },
				{ text: tr('Cancel'), value: false }
			]
			: [
				{ text: tr('Cancel'), value: false },
				{ text: o.ok || tr('OK'), cls: 'accent', value: true, focus: true }
			]);
		const key = (ev) => {
			if (ev.key == 'Enter' && o.enter && ev.target.matches('input') && !ev.defaultPrevented) {
				ev.preventDefault();
				ev.stopPropagation();
				done(true);
			}

			if (ev.key == 'Escape') {
				ev.preventDefault();
				ev.stopPropagation();
				done(false);
			}
		};
		const closeBtn = LEGACY ? btn({ cls: 'ico flat wbl-cap-cls', title: tr('Close'), click: () => done(false) }) : null;

		if (closeBtn)
			closeBtn.setAttribute('aria-label', tr('Close'));

		const title = E('div', { 'class': 'dh t' }, LEGACY
			? [ E('span', {}, [ o.title || tr('Confirmation needed') ]), closeBtn ]
			: [ E('span', {}, [ o.title || tr('Confirmation needed') ]) ]);
		const dlg = E('div', { 'class': 'wbdlg', 'role': 'dialog', 'aria-modal': 'true' }, [
			title,
			E('div', { 'class': 'c' }, [].concat(o.body)),
			E('div', { 'class': 'b' }, buttons.map((b) => {
				const el = btn({ text: b.text, cls: 'w64 ' + (b.cls || ''), click: () => b.click ? b.click(done) : done(b.value) });

				if (b.focus)
					el.setAttribute('autofocus', '');

				return el;
			}))
		]);

		/* Legacy Win32 dialogs can be moved by dragging their caption bar; WinBox 4 WDialog is centered & non-draggable */
		if (LEGACY) {
			let drag = null;

			title.addEventListener('pointerdown', (ev) => {
				if (ev.button || ev.target.closest('button'))
					return;

				const r = dlg.getBoundingClientRect();

				drag = { px: ev.clientX, py: ev.clientY, x: r.left, y: r.top };
				title.setPointerCapture(ev.pointerId);
			});
			title.addEventListener('pointermove', (ev) => {
				if (!drag)
					return;

				dlg.style.position = 'fixed';
				dlg.style.left = clamp(drag.x + ev.clientX - drag.px, 0, Math.max(0, innerWidth - dlg.offsetWidth)) + 'px';
				dlg.style.top = clamp(drag.y + ev.clientY - drag.py, 0, Math.max(0, innerHeight - dlg.offsetHeight)) + 'px';
			});
			title.addEventListener('pointerup', () => { drag = null; });
			title.addEventListener('pointercancel', () => { drag = null; });
		}

		const ov = E('div', { 'class': 'wbov' }, [ dlg ]);

		closePopups();
		document.body.appendChild(ov);
		document.addEventListener('keydown', key, true);
		api.ondialog(1);
		ov.querySelector('[autofocus]')?.focus();
	});
}

function saveSettings() {
	const diff = {};

	for (const k in DEFAULTS)
		if (JSON.stringify(settings[k]) !== JSON.stringify(DEFAULTS[k]))
			diff[k] = settings[k];

	try { localStorage.setItem(KEY, JSON.stringify(diff)); } catch (e) {}

	changed();
}

function zoom(d) {
	if (LEGACY) {
		if (!d) {
			settings.uiSize = DEFAULTS.uiSize;
			settings.spacingSize = DEFAULTS.spacingSize;
		}
		else {
			let idx = 0, best = 1e9;

			LEGACY_ZOOM.forEach((z, i) => {
				const dist = Math.abs(settings.uiSize - z);

				if (dist < best) { best = dist; idx = i; }
			});
			const next = LEGACY_ZOOM[clamp(idx + (d > 0 ? 1 : -1), 0, LEGACY_ZOOM.length - 1)];

			settings.uiSize = next;
			settings.spacingSize = next;
		}
	}
	else {
		if (!d) {
			settings.uiSize = DEFAULTS.uiSize;
			settings.spacingSize = DEFAULTS.spacingSize;
		}
		else {
			settings.uiSize = clamp(settings.uiSize + d, 8, 30);
			settings.spacingSize = clamp(settings.spacingSize + d, 8, 30);
		}
	}

	saveSettings();
}

const canZoomIn = () => LEGACY ? settings.uiSize < LEGACY_ZOOM[LEGACY_ZOOM.length - 1] : settings.uiSize < 30;
const canZoomOut = () => LEGACY ? settings.uiSize > LEGACY_ZOOM[0] : settings.uiSize > 8;

const api = {
	legacy: LEGACY, icons, zoomSteps: LEGACY_ZOOM, zoom, canZoomIn, canZoomOut,
	tr, i18n, clamp, btn, radio, toggle, slider, combo, dialog, popup, menu, tip, showTip, showRichTip, hideTip, closePopups, closeAnchor,
	copyText, downloadText, pickFile, qrSvg, qrMatrix,
	icon: (n, c) => icons.icon(n, c),
	hasIcon: (n) => icons.has(n),

	defaults: DEFAULTS,
	get settings() { return settings; },

	set(key, value) {
		const prevLang = settings.lang;
		const isCommentKey = key == 'commentType' || key == 'inlineComments' || key == 'commentColFront';

		if (key == 'commentType') {
			settings.commentType = value === 'column' ? 'column' : 'header';
			settings.inlineComments = (settings.commentType === 'column');
		}
		else if (key == 'inlineComments') {
			settings.inlineComments = !!value;
			settings.commentType = settings.inlineComments ? 'column' : 'header';
		}
		else {
			settings[key] = value;
		}

		if (key == 'lang' || settings.lang !== prevLang)
			syncLangStorage(settings.lang);

		saveSettings();

		if (isCommentKey)
			emitComments();
	},

	resetSettings() {
		const prevLang = settings.lang;
		const prevComments = settings.commentType + '|' + settings.commentColFront;

		settings = Object.assign({}, DEFAULTS, { resItems: Object.assign({}, DEFAULTS.resItems) });

		if (settings.lang !== prevLang)
			syncLangStorage(settings.lang);

		saveSettings();

		if ((settings.commentType + '|' + settings.commentColFront) != prevComments)
			emitComments();
	},

	importSettings(obj) {
		if (!obj || typeof(obj) != 'object')
			return;

		const prevLang = settings.lang;
		const prevComments = settings.commentType + '|' + settings.commentColFront;

		for (const k in DEFAULTS)
			if (k in obj)
				settings[k] = k == 'resItems' ? Object.assign({}, DEFAULTS.resItems, obj[k]) : obj[k];

		syncCommentPair(settings, obj);

		if (settings.lang !== prevLang)
			syncLangStorage(settings.lang);

		saveSettings();

		if ((settings.commentType + '|' + settings.commentColFront) != prevComments)
			emitComments();
	},

	watch(fn) { watchers.push(fn); },
	unwatch(fn) { const i = watchers.indexOf(fn); if (i >= 0) watchers.splice(i, 1); },
	apply: applySettings,

	store(key, value) {
		try {
			if (value === undefined)
				return JSON.parse(localStorage.getItem('winbox.' + key));

			value === null ? localStorage.removeItem('winbox.' + key) : localStorage.setItem('winbox.' + key, JSON.stringify(value));
		}
		catch (e) {}

		return null;
	},

	/* hooks overridden by the page frames */
	onpopup() {}, ontip() {}, ondialog() {}
};

applySettings();

return baseclass.extend({ __init__() { this.api = api; } });
