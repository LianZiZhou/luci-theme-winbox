'use strict';
'require baseclass';
'require uci';
'require winbox.wb as wbm';

/*
 * Native WinBox 4 terminal window speaking ttyd's WebSocket protocol directly (zero <iframe>).
 * Auto-uses xterm.js if installed on the router, otherwise falls back to the built-in pure-JS
 * VT100/Xterm-256color/TrueColor/AltScreen emulator.
 */

const wb = wbm.api;
const tr = wb.tr;

const CMD_IO = 0x30;       /* '0': client input / server output */
const CMD_RESIZE = 0x31;   /* '1': client resize / server window title */
const CMD_PREFS = 0x32;    /* '2': server preferences */

const DEFAULT_WIDTH = 600;
const DEFAULT_HEIGHT = 380;
const DEFAULT_SCROLLBACK = 1000;

/* ---------------------------------------------------------------- palettes */

const PALETTES = {
	dark: {
		background: '#1D252D',
		foreground: '#DEE0E2',
		cursor: '#1192F0',
		cursorAccent: '#1D252D',
		selectionBackground: 'rgba(10, 135, 84, 0.55)',
		selection: 'rgba(10, 135, 84, 0.55)',
		ansi: [
			'#1D252D', '#E3434D', '#42C97B', '#E5A50A', '#2B9AF3', '#C074E8', '#2CC6D4', '#C8CED4',
			'#636C74', '#FF6B73', '#6EE7A0', '#FFCA4B', '#60B9FF', '#DCA2FA', '#67E3EE', '#FFFFFF'
		]
	},
	light: {
		background: '#FFFFFF',
		foreground: '#000000',
		cursor: '#0D64BF',
		cursorAccent: '#FFFFFF',
		selectionBackground: 'rgba(10, 135, 84, 0.55)',
		selection: 'rgba(10, 135, 84, 0.55)',
		ansi: [
			'#000000', '#CB010D', '#0A8754', '#A66200', '#036EC6', '#8B30B8', '#0A7C8C', '#AEB6BE',
			'#636C74', '#E3434D', '#19A86B', '#C97A00', '#1192F0', '#A84DD4', '#129DB0', '#FFFFFF'
		]
	},
	legacy: {
		background: '#FFFFFF',
		foreground: '#000000',
		cursor: '#FF82C6',
		cursorAccent: '#000000',
		selectionBackground: '#000000',
		selectionForeground: '#FFFFFF',
		selection: '#000000',
		ansi: [
			'#000000', '#9b0000', '#009b00', '#9b9b00', '#00009b', '#9b009b', '#009b9b', '#9b9b9b',
			'#555555', '#ff5555', '#55ff55', '#ffff55', '#5555ff', '#ff55ff', '#55ffff', '#ffffff'
		]
	}
};

const XTERM_THEME_KEYS = [
	'black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white',
	'brightBlack', 'brightRed', 'brightGreen', 'brightYellow', 'brightBlue', 'brightMagenta', 'brightCyan', 'brightWhite'
];

/* Precomputed 256-color table: 0..15 map to live CSS vars so Dark/Light switching is instant */
const CUBE = [ 0, 95, 135, 175, 215, 255 ];
const PAL256 = new Array(256);

for (let i = 0; i < 16; i++)
	PAL256[i] = 'var(--wt-c' + i + ')';

for (let i = 16; i < 232; i++) {
	const v = i - 16;

	PAL256[i] = 'rgb(' + CUBE[Math.floor(v / 36)] + ',' + CUBE[Math.floor((v % 36) / 6)] + ',' + CUBE[v % 6] + ')';
}

for (let i = 232; i < 256; i++) {
	const g = 8 + (i - 232) * 10;

	PAL256[i] = 'rgb(' + g + ',' + g + ',' + g + ')';
}

/* DEC Special Graphics (ESC ( 0) box-drawing map for htop / mc / dialog / tmux */
const DEC_GRAPHICS = {
	'`': '\u25C6', 'a': '\u2592', 'b': '\u2409', 'c': '\u240C', 'd': '\u240D', 'e': '\u240A',
	'f': '\u00B0', 'g': '\u00B1', 'h': '\u2424', 'i': '\u240B', 'j': '\u2518', 'k': '\u2510',
	'l': '\u250C', 'm': '\u2514', 'n': '\u253C', 'o': '\u23BA', 'p': '\u23BB', 'q': '\u2500',
	'r': '\u23BC', 's': '\u23BD', 't': '\u251C', 'u': '\u2524', 'v': '\u2534', 'w': '\u252C',
	'x': '\u2502', 'y': '\u2264', 'z': '\u2265', '{': '\u03C0', '|': '\u2260', '}': '\u00A3', '~': '\u00B7'
};

function isDarkMode() {
	return document.documentElement.getAttribute('data-darkmode') == 'true';
}

function currentPalette() {
	if (wb.legacy)
		return PALETTES.legacy;

	return isDarkMode() ? PALETTES.dark : PALETTES.light;
}

function monoFontFamily() {
	if (wb.legacy)
		return "'Courier New', Courier, monospace";

	let v = '';

	try { v = getComputedStyle(document.documentElement).getPropertyValue('--mono').trim(); } catch (e) {}

	return v || '"WB Mono", "WB JetBrainsMono", "JetBrains Mono", ui-monospace, monospace';
}

function terminalFontSize() {
	if (wb.legacy)
		return 12;

	return Math.max(8, Math.round(+(wb.settings?.uiSize || 12)));
}

function scrollbackLimit() {
	const n = +(wb.settings?.termBufferSize || DEFAULT_SCROLLBACK);

	return Math.max(50, Math.floor(n) || DEFAULT_SCROLLBACK);
}

function trimTrailingBlankLines(lines) {
	let end = lines.length - 1;

	while (end >= 0 && !lines[end])
		end--;

	return lines.slice(0, end + 1);
}

function xtermTheme(pal) {
	const out = {
		background: pal.background,
		foreground: pal.foreground,
		cursor: pal.cursor,
		cursorAccent: pal.cursorAccent,
		selectionBackground: pal.selectionBackground,
		selection: pal.selection
	};

	if (pal.selectionForeground)
		out.selectionForeground = pal.selectionForeground;

	for (let i = 0; i < 16; i++)
		out[XTERM_THEME_KEYS[i]] = pal.ansi[i];

	return out;
}

function applyPaletteVars(el, pal, fontFamily, fontSize) {
	const st = el.style;

	st.setProperty('--wt-bg', pal.background);
	st.setProperty('--wt-fg', pal.foreground);
	st.setProperty('--wt-cur', pal.cursor);
	st.setProperty('--wt-cur-fg', pal.cursorAccent);
	st.setProperty('--wt-sel', pal.selectionBackground);

	if (pal.selectionForeground)
		st.setProperty('--wt-sel-fg', pal.selectionForeground);
	else
		st.removeProperty('--wt-sel-fg');

	st.setProperty('--wt-font', fontFamily);
	st.setProperty('--wt-fs', fontSize + 'px');

	for (let i = 0; i < 16; i++)
		st.setProperty('--wt-c' + i, pal.ansi[i]);
}

/* ----------------------------------------------------------- scoped styles */

function ensureStyle() {
	if (document.getElementById('wbterm-style'))
		return;

	/* Zero-specificity :where() rules render cleanly immediately and yield to cascade.css */
	const css = [
		':where(.wbterm){position:absolute;inset:0;display:flex;flex-direction:column;min-width:0;min-height:0;background:var(--wt-bg,#1D252D);color:var(--wt-fg,#DEE0E2);overflow:hidden}',
		':where(.wbterm-view){position:relative;flex:1 1 0;width:100%;height:100%;min-height:0;min-width:0;overflow:hidden;background:var(--wt-bg,#1D252D);color:var(--wt-fg,#DEE0E2);cursor:text}',
		':where(.wbterm-view.xterm-host){padding:2px 4px}',
		':where(.wbterm-view.xterm-host > .xterm){width:100%;height:100%}',
		':where(.wbterm-view.xterm-host .xterm-viewport){width:100%!important}',
		':where(.wbterm-scroll){position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;padding:2px 4px;font-family:var(--wt-font);font-size:var(--wt-fs,12px);line-height:var(--wt-lh,15px);font-feature-settings:"liga" 0,"calt" 0;tab-size:8;user-select:text;-webkit-user-select:text;outline:none;overscroll-behavior:contain}',
		':where(.wbterm-scroll ::selection){background:var(--wt-sel,rgba(10, 135, 84, 0.55))}',
		':where(.wbterm.legacy .wbterm-scroll ::selection),:where(.wbterm.legacy .wbterm-scroll *::selection){background:#000000;color:#FFFFFF}',
		':where(.wbterm-sb),:where(.wbterm-grid){position:relative;min-width:0}',
		':where(.wbterm-line){display:block;height:var(--wt-lh,15px);line-height:var(--wt-lh,15px);white-space:pre;overflow:hidden}',
		':where(.wbterm-cur){display:inline-block;vertical-align:top;min-width:1ch;height:var(--wt-lh,15px);background:var(--wt-cur,#1192F0);color:var(--wt-cur-fg,#1D252D);border-radius:1px}',
		':where(.wbterm:not(.legacy) .wbterm-view.focus:not(.typing) .wbterm-cur){animation:wbterm-blink 1.05s steps(1) infinite}',
		':where(.wbterm:not(.legacy) .wbterm-view:not(.focus) .wbterm-cur){background:transparent;color:inherit;box-shadow:inset 0 0 0 1px var(--wt-cur,#1192F0)}',
		':where(.wbterm.legacy .wbterm-cur){border-radius:0;background:#FF82C6!important;color:#000000;box-shadow:none!important;animation:none!important}',
		':where(.wbterm-ime){position:absolute;top:0;left:0;width:1px;height:1em;opacity:0;padding:0;margin:0;border:0;resize:none;overflow:hidden;pointer-events:none;background:transparent;color:transparent}',
		':where(.wbterm-probe){position:absolute;top:0;left:0;visibility:hidden;pointer-events:none;white-space:pre;font-family:var(--wt-font);font-size:var(--wt-fs,12px);line-height:1.25;font-feature-settings:"liga" 0,"calt" 0}',
		'@keyframes wbterm-blink{0%,49.9%{background:var(--wt-cur,#1192F0);color:var(--wt-cur-fg,#1D252D)}50%,100%{background:transparent;color:inherit}}'
	].join('\n');

	const style = E('style', { 'id': 'wbterm-style' }, [ css ]);

	document.head.appendChild(style);
}

/* ----------------------------------------------------------- ttyd UCI probe */

function encodeBase64(str) {
	if (!str)
		return '';

	try { return btoa(str); }
	catch (e) {
		const bytes = new TextEncoder().encode(str);
		let bin = '';

		for (let i = 0; i < bytes.length; i++)
			bin += String.fromCharCode(bytes[i]);

		return btoa(bin);
	}
}

function buildWsUrl(cfg) {
	if (cfg.url_override) {
		try {
			const u = new URL(cfg.url_override, location.href);

			if (u.protocol == 'http:')
				u.protocol = 'ws:';
			else if (u.protocol == 'https:')
				u.protocol = 'wss:';

			let p = u.pathname.replace(/\/+$/, '');

			if (!p.endsWith('/ws'))
				p += '/ws';

			u.pathname = p;

			return u.toString();
		}
		catch (e) {}
	}

	const proto = (cfg.ssl || location.protocol == 'https:') ? 'wss:' : 'ws:';
	const host = location.hostname.includes(':') && !location.hostname.startsWith('[') ? '[' + location.hostname + ']' : location.hostname;
	let bp = String(cfg.base_path || '').trim().replace(/\/+$/, '');

	if (bp && !bp.startsWith('/'))
		bp = '/' + bp;

	return proto + '//' + host + ':' + cfg.port + bp + '/ws';
}

async function probeConfig(overrides) {
	const cfg = {
		loaded: false,
		port: '7681',
		ssl: false,
		url_override: '',
		base_path: '',
		credential: '',
		enable: null,
		disabled: false,
		check_origin: false
	};

	try {
		try { uci.unload('ttyd'); } catch (e) {}
		await uci.load('ttyd');
		cfg.loaded = true;

		const port = uci.get_first('ttyd', 'ttyd', 'port');
		const ssl = uci.get_first('ttyd', 'ttyd', 'ssl');
		const urlOverride = uci.get_first('ttyd', 'ttyd', 'url_override');
		const basePath = uci.get_first('ttyd', 'ttyd', 'base_path');
		const credential = uci.get_first('ttyd', 'ttyd', 'credential');
		const enable = uci.get_first('ttyd', 'ttyd', 'enable');
		const checkOrigin = uci.get_first('ttyd', 'ttyd', 'check_origin');

		if (port != null && String(port).trim())
			cfg.port = String(port).trim();

		cfg.ssl = ssl == '1';
		cfg.url_override = String(urlOverride || '').trim();
		cfg.base_path = String(basePath || '').trim();
		cfg.credential = String(credential || '');
		cfg.enable = enable != null ? String(enable) : null;
		cfg.disabled = cfg.enable === '0';
		cfg.check_origin = checkOrigin == '1';
	}
	catch (e) {}

	if (overrides && typeof(overrides) == 'object')
		Object.assign(cfg, overrides);

	cfg.wsUrl = overrides?.wsUrl || buildWsUrl(cfg);
	cfg.token = overrides?.token != null ? String(overrides.token) : encodeBase64(cfg.credential);

	return cfg;
}

/* ----------------------------------------------------- xterm.js lazy loader */

let xtermProbe = null;

function resolveXtermCtor() {
	if (typeof(window.Terminal) == 'function')
		return window.Terminal;

	if (typeof(window.Terminal?.Terminal) == 'function')
		return window.Terminal.Terminal;

	return null;
}

function loadXterm() {
	const existing = resolveXtermCtor();

	if (existing)
		return Promise.resolve(existing);

	if (xtermProbe)
		return xtermProbe;

	if (typeof(L?.resource) != 'function')
		return (xtermProbe = Promise.resolve(null));

	const jsUrl = L.resource('xterm/xterm.js');
	const cssUrl = L.resource('xterm/xterm.css');

	xtermProbe = new Promise((resolve) => {
		const s = document.createElement('script');

		s.async = true;
		s.src = jsUrl;
		s.onload = () => {
			const ctor = resolveXtermCtor();

			if (ctor && !document.querySelector('link[data-wb-xterm]')) {
				const link = document.createElement('link');

				link.rel = 'stylesheet';
				link.href = cssUrl;
				link.setAttribute('data-wb-xterm', '1');
				link.onerror = () => link.remove();
				document.head.appendChild(link);
			}

			resolve(ctor);
		};
		s.onerror = () => {
			s.remove();
			resolve(null);
		};
		document.head.appendChild(s);
	});

	return xtermProbe;
}

/* ------------------------------------------------------- character utilities */

function charWidth(cp) {
	if (cp === 0 || (cp >= 0x0300 && cp <= 0x036F) || (cp >= 0xFE00 && cp <= 0xFE0F) || cp === 0x200D)
		return 0;

	if (cp >= 0x1100 && (
		cp <= 0x115F || cp === 0x2329 || cp === 0x232A ||
		(cp >= 0x2E80 && cp <= 0xA4CF && cp !== 0x303F) ||
		(cp >= 0xAC00 && cp <= 0xD7A3) ||
		(cp >= 0xF900 && cp <= 0xFAFF) ||
		(cp >= 0xFE10 && cp <= 0xFE19) ||
		(cp >= 0xFE30 && cp <= 0xFE6F) ||
		(cp >= 0xFF00 && cp <= 0xFF60) ||
		(cp >= 0xFFE0 && cp <= 0xFFE6) ||
		(cp >= 0x1F300 && cp <= 0x1FAFF) ||
		(cp >= 0x20000 && cp <= 0x3FFFD)
	))
		return 2;

	return 1;
}

function colorCss(val, def) {
	if (val < 0)
		return def;

	if (val < 256)
		return PAL256[val];

	return 'rgb(' + ((val >> 16) & 255) + ',' + ((val >> 8) & 255) + ',' + (val & 255) + ')';
}

/* ------------------------------------------- Engine A: xterm.js integration */

function createXtermEngine(Ctor, host, cb) {
	const pal = currentPalette(), fontFamily = monoFontFamily();
	let curFontSize = terminalFontSize();

	host.classList.add('xterm-host');
	applyPaletteVars(host, pal, fontFamily, curFontSize);

	const probe = E('span', { 'class': 'wbterm-probe', 'aria-hidden': 'true' }, [ 'MMMMMMMMMMMMMMMMMMMM' ]);

	host.appendChild(probe);

	const term = new Ctor({
		cursorBlink: !wb.legacy,
		fontFamily,
		fontSize: curFontSize,
		lineHeight: 1.2,
		scrollback: scrollbackLimit(),
		theme: xtermTheme(pal)
	});

	term.open(host);

	const isAltScreen = () => term.buffer?.active?.type === 'alternate';

	const d1 = term.onData((data) => cb.onData(data));
	const d2 = term.onResize(({ cols, rows }) => cb.onResize(cols, rows));
	const d3 = term.onTitleChange ? term.onTitleChange((t) => cb.onTitle(t)) : null;

	term.attachCustomKeyEventHandler((ev) => {
		if (ev.type != 'keydown')
			return true;

		const k = ev.key.toLowerCase();

		if (ev.ctrlKey && !ev.shiftKey && !ev.altKey && !ev.metaKey && ev.key == 'Insert') {
			ev.preventDefault();
			ev.stopPropagation();
			cb.onCopy();

			return false;
		}

		if (!ev.ctrlKey && ev.shiftKey && !ev.altKey && !ev.metaKey) {
			if (ev.key == 'Insert') {
				ev.preventDefault();
				ev.stopPropagation();
				cb.onPaste();

				return false;
			}

			if (!isAltScreen()) {
				if (ev.key == 'PageUp') {
					ev.preventDefault();
					ev.stopPropagation();
					try { term.scrollPages(-1); } catch (e) {}

					return false;
				}

				if (ev.key == 'PageDown') {
					ev.preventDefault();
					ev.stopPropagation();
					try { term.scrollPages(1); } catch (e) {}

					return false;
				}

				if (ev.key == 'ArrowUp') {
					ev.preventDefault();
					ev.stopPropagation();
					try { term.scrollLines(-1); } catch (e) {}

					return false;
				}

				if (ev.key == 'ArrowDown') {
					ev.preventDefault();
					ev.stopPropagation();
					try { term.scrollLines(1); } catch (e) {}

					return false;
				}
			}
		}

		if (ev.ctrlKey && ev.shiftKey && !ev.altKey && !ev.metaKey) {
			if (k == 'c') {
				ev.preventDefault();
				ev.stopPropagation();
				cb.onCopy();

				return false;
			}

			if (k == 'v') {
				ev.preventDefault();
				ev.stopPropagation();
				cb.onPaste();

				return false;
			}
		}

		/* Keep WinBox global window/zoom shortcuts working */
		if (ev.altKey && !ev.ctrlKey && !ev.metaKey && /^(t|w|s|a|m|f)$/.test(k))
			return false;

		if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && (ev.key == '=' || ev.key == '+' || ev.key == '-' || ev.key == '0'))
			return false;

		if (ev.key == 'Enter' && cb.isDisconnected?.()) {
			cb.onDisconnectedEnter?.();

			return false;
		}

		return true;
	});

	/* Prevent Escape / F5 / Ctrl+Z / Ctrl+Y from bubbling to WinBox shell shortcuts */
	const onKeyBubble = (ev) => {
		if (!ev.altKey && !ev.metaKey && (ev.key == 'Escape' || ev.key == 'F5' || (ev.ctrlKey && !ev.shiftKey && (ev.key == 'z' || ev.key == 'Z' || ev.key == 'y' || ev.key == 'Y'))))
			ev.stopPropagation();
	};
	const onContext = (ev) => { ev.preventDefault(); cb.onContextMenu(ev); };
	const onAuxClick = (ev) => {
		if (ev.button === 1) {
			ev.preventDefault();
			cb.onPaste();
		}
	};

	host.addEventListener('keydown', onKeyBubble);
	host.addEventListener('contextmenu', onContext);
	host.addEventListener('auxclick', onAuxClick);

	function measureCell() {
		const dims = term._core?._renderService?.dimensions;
		const coreCell = dims?.css?.cell;

		if (coreCell && coreCell.width > 2 && coreCell.height > 4)
			return { w: coreCell.width, h: coreCell.height };

		if (dims && dims.actualCellWidth > 2 && dims.actualCellHeight > 4)
			return { w: dims.actualCellWidth, h: dims.actualCellHeight };

		const scr = term.element?.querySelector('.xterm-screen');

		if (scr && scr.clientWidth > 20 && scr.clientHeight > 20 && term.cols > 0 && term.rows > 0)
			return { w: scr.clientWidth / term.cols, h: scr.clientHeight / term.rows };

		const r = probe.getBoundingClientRect();

		return {
			w: r.width > 20 ? r.width / 20 : curFontSize * 0.6,
			h: Math.max(Math.ceil(r.height), Math.ceil(curFontSize * 1.25))
		};
	}

	function fit() {
		const cs = getComputedStyle(host);
		const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
		const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
		const availW = host.clientWidth - padX - 14;
		const availH = host.clientHeight - padY;

		if (availW <= 20 || availH <= 20)
			return { cols: term.cols, rows: term.rows };

		const cell = measureCell();
		const cols = Math.max(20, Math.floor(availW / cell.w));
		const rows = Math.max(6, Math.floor(availH / cell.h));

		if (cols != term.cols || rows != term.rows) {
			try { term.resize(cols, rows); } catch (e) {}
		}

		return { cols: term.cols, rows: term.rows };
	}

	return {
		kind: 'xterm',
		write: (s) => term.write(s),
		clear: () => term.clear(),
		reset: () => term.reset(),
		focus: () => term.focus(),
		fit,
		getSize: () => ({ cols: term.cols, rows: term.rows }),
		getSelection: () => term.getSelection() || '',
		hasSelection: () => term.hasSelection ? term.hasSelection() : !!(term.getSelection()),
		isAltScreen,
		getScreenText() {
			const buf = term.buffer?.active;

			if (!buf)
				return '';

			const start = buf.viewportY ?? buf.baseY ?? 0;
			const end = Math.min(buf.length, start + term.rows);
			const lines = [];

			for (let i = start; i < end; i++)
				lines.push((buf.getLine(i)?.translateToString(true) || '').replace(/\s+$/, ''));

			return trimTrailingBlankLines(lines).join('\n');
		},
		getAllText() {
			const buf = term.buffer?.active;

			if (!buf)
				return '';

			const lines = [];

			for (let i = 0; i < buf.length; i++)
				lines.push((buf.getLine(i)?.translateToString(true) || '').replace(/\s+$/, ''));

			return trimTrailingBlankLines(lines).join('\n');
		},
		scrollLines(delta) {
			if (!isAltScreen()) {
				try { term.scrollLines(delta); } catch (e) {}
			}
		},
		scrollPages(delta) {
			if (!isAltScreen()) {
				try { term.scrollPages(delta); } catch (e) {}
			}
		},
		isBracketedPaste: () => !!(term.modes?.bracketedPasteMode),
		applyTheme(p, ff, fs) {
			const maxSb = scrollbackLimit();

			curFontSize = fs;
			applyPaletteVars(host, p, ff, fs);

			try {
				if (term.options) {
					term.options.theme = xtermTheme(p);
					term.options.fontFamily = ff;
					term.options.fontSize = fs;
					term.options.cursorBlink = !wb.legacy;
					term.options.scrollback = maxSb;
				}
				else if (term.setOption) {
					term.setOption('theme', xtermTheme(p));
					term.setOption('fontFamily', ff);
					term.setOption('fontSize', fs);
					term.setOption('cursorBlink', !wb.legacy);
					term.setOption('scrollback', maxSb);
				}
			}
			catch (e) {}

			fit();
		},
		destroy() {
			host.removeEventListener('keydown', onKeyBubble);
			host.removeEventListener('contextmenu', onContext);
			host.removeEventListener('auxclick', onAuxClick);
			d1?.dispose?.();
			d2?.dispose?.();
			d3?.dispose?.();
			try { term.dispose(); } catch (e) {}
			probe.remove();
		}
	};
}

/* --------------------- Engine B: Built-in Pure-JS VT100/Xterm-256/TrueColor */

const ST_NORMAL = 0;
const ST_ESC = 1;
const ST_CHARSET = 2;
const ST_CSI = 3;
const ST_OSC = 4;
const ST_OSC_ESC = 5;
const ST_STR = 6;
const ST_STR_ESC = 7;

function makeRow(cols, fillBg) {
	return {
		ch: new Array(cols).fill(' '),
		w: new Uint8Array(cols).fill(1),
		fl: new Uint8Array(cols),
		fg: new Int32Array(cols).fill(-1),
		bg: new Int32Array(cols).fill(fillBg ?? -1),
		dirty: true,
		wrapped: false
	};
}

function resizeRow(row, newCols) {
	const oldCols = row.ch.length;

	if (oldCols === newCols)
		return row;

	const out = makeRow(newCols, -1);
	const n = Math.min(oldCols, newCols);

	for (let i = 0; i < n; i++) {
		out.ch[i] = row.ch[i];
		out.w[i] = row.w[i];
		out.fl[i] = row.fl[i];
		out.fg[i] = row.fg[i];
		out.bg[i] = row.bg[i];
	}

	/* Avoid leaving a split wide char on the right edge */
	if (newCols > 0 && out.w[newCols - 1] === 2) {
		out.ch[newCols - 1] = ' ';
		out.w[newCols - 1] = 1;
	}

	out.wrapped = row.wrapped;
	out.dirty = true;

	return out;
}

function createBuiltinEngine(host, cb) {
	let cols = 80, rows = 24;
	let cx = 0, cy = 0;
	let scrollTop = 0, scrollBot = rows - 1;
	let fl = 0, fg = -1, bg = -1;
	let wrapPending = false, autoWrap = true, originMode = false;
	let cursorVisible = true, appCursor = false, bracketedPaste = false;
	let g0LineDrawing = false, charsetTarget = '(';
	let lastChar = ' ', lastCharW = 1;
	let saved = null;
	let altActive = false, primaryState = null;

	let state = ST_NORMAL, csiBuf = '', csiPriv = '', oscBuf = '';
	let grid = Array.from({ length: rows }, () => makeRow(cols, -1));
	let pendingSb = [];
	let rafId = 0, prevCurY = -1, destroyed = false;
	let cellW = 8, cellH = 16;
	let typingTimer = null, scrollPinned = true;

	const sbEl = E('div', { 'class': 'wbterm-sb' });
	const gridEl = E('div', { 'class': 'wbterm-grid' });
	const ime = E('textarea', {
		'class': 'wbterm-ime', 'rows': 1, 'cols': 1, 'aria-label': tr('Terminal'),
		'autocomplete': 'off', 'autocorrect': 'off', 'autocapitalize': 'off', 'spellcheck': 'false'
	});
	const scrollEl = E('div', { 'class': 'wbterm-scroll', 'tabindex': -1 }, [ sbEl, gridEl ]);
	const probe = E('span', { 'class': 'wbterm-probe', 'aria-hidden': 'true' }, [ 'MMMMMMMMMMMMMMMMMMMM' ]);

	gridEl.appendChild(ime);
	host.replaceChildren(scrollEl, probe);

	const pal = currentPalette(), ff = monoFontFamily(), fs = terminalFontSize();

	applyPaletteVars(host, pal, ff, fs);

	function measureCell() {
		const r = probe.getBoundingClientRect();

		cellW = r.width > 20 ? r.width / 20 : fs * 0.6;
		cellH = Math.max(Math.ceil(r.height), Math.ceil((parseFloat(host.style.getPropertyValue('--wt-fs')) || fs) * 1.25));
		host.style.setProperty('--wt-lh', cellH + 'px');
	}

	function clearCell(row, c, fillBg) {
		if (c < 0 || c >= cols)
			return;

		if (row.w[c] === 0 && c > 0) {
			row.ch[c - 1] = ' ';
			row.w[c - 1] = 1;
		}
		else if (row.w[c] === 2 && c + 1 < cols) {
			row.ch[c + 1] = ' ';
			row.w[c + 1] = 1;
		}

		row.ch[c] = ' ';
		row.w[c] = 1;
		row.fl[c] = 0;
		row.fg[c] = -1;
		row.bg[c] = fillBg;
		row.dirty = true;
	}

	function clearRange(row, from, to) {
		const a = Math.max(0, from), b = Math.min(cols - 1, to);

		if (a > b)
			return;

		if (row.w[a] === 0 && a > 0) {
			row.ch[a - 1] = ' ';
			row.w[a - 1] = 1;
		}

		if (row.w[b] === 2 && b + 1 < cols) {
			row.ch[b + 1] = ' ';
			row.w[b + 1] = 1;
		}

		for (let c = a; c <= b; c++) {
			row.ch[c] = ' ';
			row.w[c] = 1;
			row.fl[c] = 0;
			row.fg[c] = -1;
			row.bg[c] = bg;
		}

		row.dirty = true;
	}

	function scrollUp(n) {
		const count = Math.min(Math.max(1, n || 1), scrollBot - scrollTop + 1);
		const fullRegion = !altActive && scrollTop === 0 && scrollBot === rows - 1;

		for (let i = 0; i < count; i++) {
			const removed = grid.splice(scrollTop, 1)[0];

			if (fullRegion)
				pendingSb.push(removed);

			grid.splice(scrollBot, 0, makeRow(cols, bg));
		}

		for (let r = scrollTop; r <= scrollBot; r++)
			grid[r].dirty = true;
	}

	function scrollDown(n) {
		const count = Math.min(Math.max(1, n || 1), scrollBot - scrollTop + 1);

		for (let i = 0; i < count; i++) {
			grid.splice(scrollBot, 1);
			grid.splice(scrollTop, 0, makeRow(cols, bg));
		}

		for (let r = scrollTop; r <= scrollBot; r++)
			grid[r].dirty = true;
	}

	function lineFeed() {
		if (cy === scrollBot)
			scrollUp(1);
		else if (cy < rows - 1)
			cy++;
	}

	function saveCursor() {
		saved = { cx, cy, fl, fg, bg, wrapPending, originMode, g0LineDrawing };
	}

	function restoreCursor() {
		if (!saved)
			return;

		cx = wb.clamp(saved.cx, 0, cols - 1);
		cy = wb.clamp(saved.cy, 0, rows - 1);
		fl = saved.fl;
		fg = saved.fg;
		bg = saved.bg;
		wrapPending = false;
		originMode = saved.originMode;
		g0LineDrawing = saved.g0LineDrawing;
	}

	function enterAltScreen(clearAlt) {
		if (altActive) {
			if (clearAlt) {
				grid = Array.from({ length: rows }, () => makeRow(cols, -1));
				cx = 0; cy = 0; wrapPending = false;
			}

			return;
		}

		primaryState = { grid, cx, cy, scrollTop, scrollBot, wrapPending, originMode, saved };
		altActive = true;
		grid = Array.from({ length: rows }, () => makeRow(cols, -1));
		cx = 0; cy = 0; scrollTop = 0; scrollBot = rows - 1; wrapPending = false;
		sbEl.hidden = true;
		prevCurY = -1;
	}

	function leaveAltScreen() {
		if (!altActive || !primaryState)
			return;

		altActive = false;

		let pg = primaryState.grid;

		if (pg.length > rows)
			pg = pg.slice(pg.length - rows);

		while (pg.length < rows)
			pg.push(makeRow(cols, -1));

		grid = pg.map((r) => resizeRow(r, cols));
		cx = wb.clamp(primaryState.cx, 0, cols - 1);
		cy = wb.clamp(primaryState.cy, 0, rows - 1);
		scrollTop = 0;
		scrollBot = rows - 1;
		wrapPending = false;
		originMode = primaryState.originMode;
		primaryState = null;
		sbEl.hidden = false;
		prevCurY = -1;
		grid.forEach((r) => { r.dirty = true; });
	}

	function hardReset() {
		if (altActive)
			leaveAltScreen();

		grid = Array.from({ length: rows }, () => makeRow(cols, -1));
		pendingSb = [];
		sbEl.replaceChildren();
		cx = 0; cy = 0; scrollTop = 0; scrollBot = rows - 1;
		fl = 0; fg = -1; bg = -1;
		wrapPending = false; autoWrap = true; originMode = false;
		cursorVisible = true; appCursor = false; bracketedPaste = false;
		g0LineDrawing = false; saved = null;
		state = ST_NORMAL; csiBuf = ''; csiPriv = ''; oscBuf = '';
		prevCurY = -1;
	}

	function putChar(ch, cw) {
		if (g0LineDrawing && ch in DEC_GRAPHICS)
			ch = DEC_GRAPHICS[ch];

		if (cw === 0) {
			const targetCol = wrapPending ? cx : cx - 1;

			if (targetCol >= 0 && targetCol < cols) {
				const row = grid[cy];
				const col = row.w[targetCol] === 0 && targetCol > 0 ? targetCol - 1 : targetCol;

				row.ch[col] += ch;
				row.dirty = true;
			}

			return;
		}

		lastChar = ch;
		lastCharW = cw;

		if (wrapPending) {
			if (autoWrap) {
				grid[cy].wrapped = true;
				cx = 0;
				lineFeed();
			}

			wrapPending = false;
		}

		if (cw === 2 && cx === cols - 1) {
			if (autoWrap) {
				clearCell(grid[cy], cx, bg);
				grid[cy].wrapped = true;
				cx = 0;
				lineFeed();
			}
			else {
				return;
			}
		}

		const row = grid[cy];

		/* Clean up partial wide-char overlaps */
		if (row.w[cx] === 0 && cx > 0) {
			row.ch[cx - 1] = ' ';
			row.w[cx - 1] = 1;
		}
		else if (row.w[cx] === 2 && cx + 1 < cols) {
			row.ch[cx + 1] = ' ';
			row.w[cx + 1] = 1;
		}

		row.ch[cx] = ch;
		row.w[cx] = cw;
		row.fl[cx] = fl;
		row.fg[cx] = fg;
		row.bg[cx] = bg;

		if (cw === 2 && cx + 1 < cols) {
			if (row.w[cx + 1] === 2 && cx + 2 < cols) {
				row.ch[cx + 2] = ' ';
				row.w[cx + 2] = 1;
			}

			row.ch[cx + 1] = '';
			row.w[cx + 1] = 0;
			row.fl[cx + 1] = fl;
			row.fg[cx + 1] = fg;
			row.bg[cx + 1] = bg;
		}

		row.dirty = true;

		if (cx + cw >= cols) {
			cx = cols - 1;
			wrapPending = true;
		}
		else {
			cx += cw;
		}
	}

	function applySgr(raw) {
		const parts = raw ? raw.split(';') : [ '0' ];

		for (let i = 0; i < parts.length; i++) {
			const tok = parts[i];

			if (tok.includes(':')) {
				const sub = tok.split(':').map((x) => x === '' ? 0 : parseInt(x, 10) || 0);

				if (sub[0] === 38 || sub[0] === 48) {
					const isFg = sub[0] === 38;
					let col = -1;

					if (sub[1] === 5 && sub.length >= 3) {
						col = wb.clamp(sub[2], 0, 255);
					}
					else if (sub[1] === 2) {
						const off = sub.length >= 6 ? 3 : 2;
						const r = wb.clamp(sub[off] || 0, 0, 255);
						const g = wb.clamp(sub[off + 1] || 0, 0, 255);
						const b = wb.clamp(sub[off + 2] || 0, 0, 255);

						col = 0x1000000 | (r << 16) | (g << 8) | b;
					}

					if (isFg) fg = col; else bg = col;
				}
				else if (sub[0] === 4) {
					fl = sub[1] === 0 ? (fl & ~8) : (fl | 8);
				}

				continue;
			}

			const n = tok === '' ? 0 : (parseInt(tok, 10) || 0);

			if (n === 0) { fl = 0; fg = -1; bg = -1; }
			else if (n === 1) fl |= 1;
			else if (n === 2) fl |= 2;
			else if (n === 3) fl |= 4;
			else if (n === 4) fl |= 8;
			else if (n === 7) fl |= 16;
			else if (n === 8) fl |= 32;
			else if (n === 9) fl |= 64;
			else if (n === 21) fl &= ~1;
			else if (n === 22) fl &= ~(1 | 2);
			else if (n === 23) fl &= ~4;
			else if (n === 24) fl &= ~8;
			else if (n === 27) fl &= ~16;
			else if (n === 28) fl &= ~32;
			else if (n === 29) fl &= ~64;
			else if (n >= 30 && n <= 37) fg = n - 30;
			else if (n === 39) fg = -1;
			else if (n >= 40 && n <= 47) bg = n - 40;
			else if (n === 49) bg = -1;
			else if (n >= 90 && n <= 97) fg = 8 + (n - 90);
			else if (n >= 100 && n <= 107) bg = 8 + (n - 100);
			else if (n === 38 || n === 48) {
				const isFg = n === 38;
				const mode = parseInt(parts[i + 1], 10);

				if (mode === 5 && i + 2 < parts.length) {
					const col = wb.clamp(parseInt(parts[i + 2], 10) || 0, 0, 255);

					if (isFg) fg = col; else bg = col;
					i += 2;
				}
				else if (mode === 2 && i + 4 < parts.length) {
					const r = wb.clamp(parseInt(parts[i + 2], 10) || 0, 0, 255);
					const g = wb.clamp(parseInt(parts[i + 3], 10) || 0, 0, 255);
					const b = wb.clamp(parseInt(parts[i + 4], 10) || 0, 0, 255);
					const col = 0x1000000 | (r << 16) | (g << 8) | b;

					if (isFg) fg = col; else bg = col;
					i += 4;
				}
			}
		}
	}

	function handleCsi(priv, raw, fin) {
		const nums = raw ? raw.split(';').map((s) => s === '' ? 0 : (parseInt(s, 10) || 0)) : [];
		const p = (i, def) => (nums[i] > 0 ? nums[i] : def);
		const p0 = (i) => (nums[i] || 0);

		if (priv === '?') {
			if (fin === 'h' || fin === 'l') {
				const set = fin === 'h';

				for (let i = 0; i < nums.length; i++) {
					const m = nums[i];

					if (m === 1) appCursor = set;
					else if (m === 6) { originMode = set; cx = 0; cy = originMode ? scrollTop : 0; wrapPending = false; }
					else if (m === 7) autoWrap = set;
					else if (m === 25) cursorVisible = set;
					else if (m === 47 || m === 1047) set ? enterAltScreen(false) : leaveAltScreen();
					else if (m === 1048) set ? saveCursor() : restoreCursor();
					else if (m === 1049) {
						if (set) { saveCursor(); enterAltScreen(true); }
						else { leaveAltScreen(); restoreCursor(); }
					}
					else if (m === 2004) bracketedPaste = set;
				}
			}

			return;
		}

		if (priv)
			return;

		switch (fin) {
			case 'm':
				applySgr(raw);
				break;
			case 'A':
				wrapPending = false;
				cy = Math.max(cy >= scrollTop ? scrollTop : 0, cy - p(0, 1));
				break;
			case 'B':
				wrapPending = false;
				cy = Math.min(cy <= scrollBot ? scrollBot : rows - 1, cy + p(0, 1));
				break;
			case 'C':
				wrapPending = false;
				cx = Math.min(cols - 1, cx + p(0, 1));
				break;
			case 'D':
				wrapPending = false;
				cx = Math.max(0, cx - p(0, 1));
				break;
			case 'E':
				wrapPending = false;
				cy = Math.min(rows - 1, cy + p(0, 1));
				cx = 0;
				break;
			case 'F':
				wrapPending = false;
				cy = Math.max(0, cy - p(0, 1));
				cx = 0;
				break;
			case 'G':
			case '`':
				wrapPending = false;
				cx = wb.clamp(p(0, 1) - 1, 0, cols - 1);
				break;
			case 'd':
				wrapPending = false;
				cy = wb.clamp(p(0, 1) - 1, 0, rows - 1);
				break;
			case 'H':
			case 'f':
				wrapPending = false;
				cy = wb.clamp((originMode ? scrollTop : 0) + p(0, 1) - 1, 0, originMode ? scrollBot : rows - 1);
				cx = wb.clamp(p(1, 1) - 1, 0, cols - 1);
				break;
			case 's':
				saveCursor();
				break;
			case 'u':
				restoreCursor();
				break;
			case 'J': {
				wrapPending = false;
				const mode = p0(0);

				if (mode === 0) {
					clearRange(grid[cy], cx, cols - 1);

					for (let r = cy + 1; r < rows; r++)
						grid[r] = makeRow(cols, bg);
				}
				else if (mode === 1) {
					for (let r = 0; r < cy; r++)
						grid[r] = makeRow(cols, bg);

					clearRange(grid[cy], 0, cx);
				}
				else if (mode === 2) {
					for (let r = 0; r < rows; r++)
						grid[r] = makeRow(cols, bg);
				}
				else if (mode === 3) {
					pendingSb = [];
					sbEl.replaceChildren();
				}

				break;
			}
			case 'K': {
				wrapPending = false;
				const mode = p0(0);

				if (mode === 0) clearRange(grid[cy], cx, cols - 1);
				else if (mode === 1) clearRange(grid[cy], 0, cx);
				else if (mode === 2) clearRange(grid[cy], 0, cols - 1);

				break;
			}
			case 'X':
				wrapPending = false;
				clearRange(grid[cy], cx, cx + p(0, 1) - 1);
				break;
			case '@': {
				wrapPending = false;
				const n = Math.min(p(0, 1), cols - cx), row = grid[cy];

				for (let c = cols - 1; c >= cx + n; c--) {
					row.ch[c] = row.ch[c - n];
					row.w[c] = row.w[c - n];
					row.fl[c] = row.fl[c - n];
					row.fg[c] = row.fg[c - n];
					row.bg[c] = row.bg[c - n];
				}

				clearRange(row, cx, cx + n - 1);
				break;
			}
			case 'P': {
				wrapPending = false;
				const n = Math.min(p(0, 1), cols - cx), row = grid[cy];

				for (let c = cx; c < cols - n; c++) {
					row.ch[c] = row.ch[c + n];
					row.w[c] = row.w[c + n];
					row.fl[c] = row.fl[c + n];
					row.fg[c] = row.fg[c + n];
					row.bg[c] = row.bg[c + n];
				}

				clearRange(row, cols - n, cols - 1);
				break;
			}
			case 'L': {
				wrapPending = false;

				if (cy >= scrollTop && cy <= scrollBot) {
					const n = Math.min(p(0, 1), scrollBot - cy + 1);

					for (let i = 0; i < n; i++) {
						grid.splice(scrollBot, 1);
						grid.splice(cy, 0, makeRow(cols, bg));
					}

					for (let r = cy; r <= scrollBot; r++)
						grid[r].dirty = true;
				}

				break;
			}
			case 'M': {
				wrapPending = false;

				if (cy >= scrollTop && cy <= scrollBot) {
					const n = Math.min(p(0, 1), scrollBot - cy + 1);

					for (let i = 0; i < n; i++) {
						grid.splice(cy, 1);
						grid.splice(scrollBot, 0, makeRow(cols, bg));
					}

					for (let r = cy; r <= scrollBot; r++)
						grid[r].dirty = true;
				}

				break;
			}
			case 'r': {
				wrapPending = false;
				const top = wb.clamp(p(0, 1) - 1, 0, rows - 1);
				const bot = wb.clamp(p(1, rows) - 1, 0, rows - 1);

				if (top < bot) {
					scrollTop = top;
					scrollBot = bot;
				}
				else {
					scrollTop = 0;
					scrollBot = rows - 1;
				}

				cx = 0;
				cy = originMode ? scrollTop : 0;
				break;
			}
			case 'S':
				scrollUp(p(0, 1));
				break;
			case 'T':
				scrollDown(p(0, 1));
				break;
			case 'b': {
				const n = Math.min(p(0, 1), cols * 2);

				for (let i = 0; i < n; i++)
					putChar(lastChar, lastCharW);

				break;
			}
			case 'n':
				if (p0(0) === 6)
					cb.onData('\x1b[' + (cy + 1) + ';' + (cx + 1) + 'R');
				else if (p0(0) === 5)
					cb.onData('\x1b[0n');
				break;
			case 'c':
				if (p0(0) === 0)
					cb.onData('\x1b[?1;2c');
				break;
		}
	}

	function handleOsc(buf) {
		const sep = buf.indexOf(';');

		if (sep < 0)
			return;

		const code = buf.slice(0, sep), val = buf.slice(sep + 1);

		if (code === '0' || code === '2')
			cb.onTitle(val.trim());
	}

	function write(str) {
		if (!str || destroyed)
			return;

		for (let i = 0; i < str.length; ) {
			const cp = str.codePointAt(i);
			const ch = cp > 0xFFFF ? str.slice(i, i + 2) : str[i];

			i += cp > 0xFFFF ? 2 : 1;

			if (state === ST_NORMAL) {
				if (cp === 0x1B) { state = ST_ESC; }
				else if (cp === 0x0D) { wrapPending = false; cx = 0; }
				else if (cp === 0x0A || cp === 0x0B || cp === 0x0C) { wrapPending = false; lineFeed(); }
				else if (cp === 0x08) { wrapPending = false; if (cx > 0) cx--; }
				else if (cp === 0x09) { wrapPending = false; cx = Math.min(cols - 1, (Math.floor(cx / 8) + 1) * 8); }
				else if (cp === 0x07 || cp < 0x20 || cp === 0x7F) { /* bell / other C0 */ }
				else { putChar(ch, charWidth(cp)); }
			}
			else if (state === ST_ESC) {
				if (ch === '[') { state = ST_CSI; csiBuf = ''; csiPriv = ''; }
				else if (ch === ']') { state = ST_OSC; oscBuf = ''; }
				else if (ch === '(' || ch === ')' || ch === '*' || ch === '+') { state = ST_CHARSET; charsetTarget = ch; }
				else if (ch === 'P' || ch === '_' || ch === '^' || ch === 'X') { state = ST_STR; }
				else if (ch === '7') { saveCursor(); state = ST_NORMAL; }
				else if (ch === '8') { restoreCursor(); state = ST_NORMAL; }
				else if (ch === 'D') { wrapPending = false; lineFeed(); state = ST_NORMAL; }
				else if (ch === 'E') { wrapPending = false; cx = 0; lineFeed(); state = ST_NORMAL; }
				else if (ch === 'M') { wrapPending = false; cy === scrollTop ? scrollDown(1) : (cy = Math.max(0, cy - 1)); state = ST_NORMAL; }
				else if (ch === 'c') { hardReset(); }
				else { state = ST_NORMAL; }
			}
			else if (state === ST_CHARSET) {
				if (charsetTarget === '(')
					g0LineDrawing = (ch === '0');

				state = ST_NORMAL;
			}
			else if (state === ST_CSI) {
				if (cp === 0x1B) { state = ST_ESC; }
				else if (cp === 0x08) { if (cx > 0) cx--; }
				else if (cp === 0x0D) { cx = 0; }
				else if (cp === 0x0A || cp === 0x0B || cp === 0x0C) { lineFeed(); }
				else if (!csiBuf && !csiPriv && (ch === '?' || ch === '>' || ch === '<' || ch === '=')) { csiPriv = ch; }
				else if (cp >= 0x40 && cp <= 0x7E) { handleCsi(csiPriv, csiBuf, ch); state = ST_NORMAL; }
				else if (cp >= 0x20 && cp <= 0x3F) { if (csiBuf.length < 256) csiBuf += ch; }
				else { state = ST_NORMAL; }
			}
			else if (state === ST_OSC) {
				if (cp === 0x07) { handleOsc(oscBuf); state = ST_NORMAL; }
				else if (cp === 0x1B) { state = ST_OSC_ESC; }
				else if (oscBuf.length < 4096) { oscBuf += ch; }
			}
			else if (state === ST_OSC_ESC) {
				handleOsc(oscBuf);
				if (ch === '\\') {
					state = ST_NORMAL;
				}
				else {
					state = ST_ESC;
					i -= cp > 0xFFFF ? 2 : 1;
				}
			}
			else if (state === ST_STR) {
				if (cp === 0x07) state = ST_NORMAL;
				else if (cp === 0x1B) state = ST_STR_ESC;
			}
			else if (state === ST_STR_ESC) {
				state = ch === '\\' ? ST_NORMAL : (cp === 0x1B ? ST_STR_ESC : ST_STR);
			}
		}

		scheduleRender();
	}

	function renderRowInto(el, row, curCol) {
		const frag = document.createDocumentFragment();
		const n = row.ch.length;

		/* Trim trailing unstyled default-background spaces so native text copy stays clean */
		let end = n - 1;

		while (end >= 0 && end !== curCol && row.ch[end] === ' ' && row.w[end] === 1 && row.fl[end] === 0 && row.bg[end] === -1)
			end--;

		if (curCol >= 0 && curCol > end)
			end = curCol;

		let c = 0;

		while (c <= end) {
			if (row.w[c] === 0) {
				c++;
				continue;
			}

			if (c === curCol) {
				const sp = document.createElement('span');
				const rfl = row.fl[c];

				sp.className = 'wbterm-cur';
				sp.textContent = row.ch[c] || ' ';
				if (row.w[c] === 2)
					sp.style.minWidth = '2ch';
				if (rfl & 1)
					sp.style.fontWeight = '700';
				if (rfl & 4)
					sp.style.fontStyle = 'italic';
				if ((rfl & 8) && (rfl & 64))
					sp.style.textDecoration = 'underline line-through';
				else if (rfl & 8)
					sp.style.textDecoration = 'underline';
				else if (rfl & 64)
					sp.style.textDecoration = 'line-through';
				frag.appendChild(sp);
				c += row.w[c] === 2 ? 2 : 1;
				continue;
			}

			const rfl = row.fl[c], rfg = row.fg[c], rbg = row.bg[c];
			let text = '';

			while (c <= end && c !== curCol) {
				if (row.w[c] === 0) { c++; continue; }
				if (row.fl[c] !== rfl || row.fg[c] !== rfg || row.bg[c] !== rbg) break;
				text += row.ch[c];
				c += row.w[c] === 2 ? 2 : 1;
			}

			if (!rfl && rfg === -1 && rbg === -1) {
				frag.appendChild(document.createTextNode(text));
			}
			else {
				const sp = document.createElement('span');
				const inv = !!(rfl & 16);
				let fgv = inv ? rbg : rfg;
				let bgv = inv ? rfg : rbg;
				const st = sp.style;

				/* Bold with standard ANSI 0..7 promotes to bright 8..15 unless inverted */
				if ((rfl & 1) && !inv && fgv >= 0 && fgv < 8)
					fgv += 8;

				if (inv) {
					st.color = colorCss(fgv, 'var(--wt-bg)');
					st.backgroundColor = colorCss(bgv, 'var(--wt-fg)');
				}
				else {
					if (fgv !== -1) st.color = colorCss(fgv, 'var(--wt-fg)');
					if (bgv !== -1) st.backgroundColor = colorCss(bgv, 'transparent');
				}

				if (rfl & 1) st.fontWeight = '700';
				if (rfl & 2) st.opacity = '0.6';
				if (rfl & 4) st.fontStyle = 'italic';
				if ((rfl & 8) && (rfl & 64)) st.textDecoration = 'underline line-through';
				else if (rfl & 8) st.textDecoration = 'underline';
				else if (rfl & 64) st.textDecoration = 'line-through';
				if (rfl & 32) st.visibility = 'hidden';

				sp.textContent = text;
				frag.appendChild(sp);
			}
		}

		el.replaceChildren(frag);
	}

	function flush() {
		rafId = 0;

		if (destroyed)
			return;

		/* Flush scrolled-off rows into scrollback container */
		if (pendingSb.length) {
			const frag = document.createDocumentFragment();

			for (let i = 0; i < pendingSb.length; i++) {
				const line = document.createElement('div');

				line.className = 'wbterm-line';
				renderRowInto(line, pendingSb[i], -1);
				frag.appendChild(line);
			}

			pendingSb = [];
			sbEl.appendChild(frag);

			const maxSb = scrollbackLimit();

			while (sbEl.childElementCount > maxSb)
				sbEl.firstElementChild.remove();
		}

		/* Ensure exact active row DOM count (ime sits as last child of gridEl) */
		let lineCount = gridEl.childElementCount - 1;

		while (lineCount < rows) {
			const line = document.createElement('div');

			line.className = 'wbterm-line';
			gridEl.insertBefore(line, ime);
			lineCount++;
		}

		while (lineCount > rows) {
			gridEl.children[lineCount - 1].remove();
			lineCount--;
		}

		/* Mark old cursor row dirty if cursor moved */
		if (prevCurY >= 0 && prevCurY < rows && prevCurY !== cy)
			grid[prevCurY].dirty = true;

		if (cy >= 0 && cy < rows)
			grid[cy].dirty = true;

		for (let r = 0; r < rows; r++) {
			const row = grid[r];

			if (!row.dirty)
				continue;

			row.dirty = false;
			renderRowInto(gridEl.children[r], row, (cursorVisible && r === cy) ? cx : -1);
		}

		prevCurY = cy;

		/* Place hidden IME textarea right at the cursor so CJK candidate popup follows the cursor */
		ime.style.top = (cy * cellH) + 'px';
		ime.style.left = Math.round(cx * cellW) + 'px';

		if (altActive)
			scrollEl.scrollTop = 0;
		else if (scrollPinned)
			scrollEl.scrollTop = scrollEl.scrollHeight;
	}

	function scheduleRender() {
		if (!rafId && !destroyed)
			rafId = requestAnimationFrame(flush);
	}

	function resizeGrid(newCols, newRows) {
		if (newCols === cols && newRows === rows)
			return;

		if (!altActive && newRows < rows) {
			/* Push excess top lines above cursor into scrollback instead of clipping them */
			const excess = Math.min(rows - newRows, cy);

			for (let i = 0; i < excess; i++)
				pendingSb.push(grid.shift());

			cy = Math.max(0, cy - excess);
		}

		while (grid.length > newRows)
			grid.pop();

		while (grid.length < newRows)
			grid.push(makeRow(newCols, -1));

		for (let r = 0; r < grid.length; r++)
			grid[r] = resizeRow(grid[r], newCols);

		cols = newCols;
		rows = newRows;
		cx = wb.clamp(cx, 0, cols - 1);
		cy = wb.clamp(cy, 0, rows - 1);
		scrollTop = 0;
		scrollBot = rows - 1;
		wrapPending = false;
		prevCurY = -1;
		scheduleRender();
	}

	function fit() {
		measureCell();

		const cs = getComputedStyle(scrollEl);
		const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
		const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
		const availW = scrollEl.clientWidth - padX - 4;
		const availH = scrollEl.clientHeight - padY;

		if (availW <= 20 || availH <= 20)
			return { cols, rows };

		const nc = Math.max(20, Math.floor(availW / cellW));
		const nr = Math.max(6, Math.floor(availH / cellH));

		if (nc !== cols || nr !== rows) {
			resizeGrid(nc, nr);
			cb.onResize(nc, nr);
		}

		return { cols, rows };
	}

	/* Scroll pin tracking */
	const onScroll = () => {
		if (!altActive)
			scrollPinned = (scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight) <= cellH * 1.5;
	};

	scrollEl.addEventListener('scroll', onScroll, { passive: true });

	function markTyping() {
		host.classList.add('typing');
		clearTimeout(typingTimer);
		typingTimer = setTimeout(() => host.classList.remove('typing'), 450);

		if (!altActive) {
			scrollPinned = true;
			scrollEl.scrollTop = scrollEl.scrollHeight;
		}
	}

	function emitInput(str) {
		if (!str)
			return;

		markTyping();
		cb.onData(str);
	}

	/* Focus & IME management */
	let composing = false, downPos = null;

	const onFocus = () => host.classList.add('focus');
	const onBlur = () => host.classList.remove('focus');

	ime.addEventListener('focus', onFocus);
	ime.addEventListener('blur', onBlur);

	ime.addEventListener('compositionstart', () => { composing = true; });
	ime.addEventListener('compositionend', (ev) => {
		composing = false;

		const text = ev.data || ime.value;

		ime.value = '';
		if (text)
			emitInput(text);
	});
	ime.addEventListener('input', () => {
		if (composing)
			return;

		const text = ime.value;

		ime.value = '';
		if (text)
			emitInput(text);
	});

	ime.addEventListener('paste', (ev) => {
		ev.preventDefault();

		const text = ev.clipboardData?.getData('text/plain') || '';

		if (!text)
			return;

		if (bracketedPaste)
			emitInput('\x1b[200~' + text + '\x1b[201~');
		else
			emitInput(text.replace(/\r?\n/g, '\r'));
	});

	/* VT100 / Xterm keyboard encoder */
	const ARROWS = { ArrowUp: 'A', ArrowDown: 'B', ArrowRight: 'C', ArrowLeft: 'D' };
	const NAV = { Insert: 2, Delete: 3, PageUp: 5, PageDown: 6 };
	const FN1 = { F1: 'P', F2: 'Q', F3: 'R', F4: 'S' };
	const FN2 = { F5: 15, F6: 17, F7: 18, F8: 19, F9: 20, F10: 21, F11: 23, F12: 24 };

	function encodeKey(ev) {
		const k = ev.key;
		const mod = 1 + (ev.shiftKey ? 1 : 0) + (ev.altKey ? 2 : 0) + (ev.ctrlKey ? 4 : 0);

		if (k === 'Enter') return '\r';
		if (k === 'Escape') return '\x1b';
		if (k === 'Tab') return ev.shiftKey ? '\x1b[Z' : '\t';
		if (k === 'Backspace') return (ev.altKey ? '\x1b' : '') + (ev.ctrlKey ? '\x08' : '\x7f');

		if (k in ARROWS)
			return mod > 1 ? '\x1b[1;' + mod + ARROWS[k] : (appCursor ? '\x1bO' : '\x1b[') + ARROWS[k];

		if (k === 'Home' || k === 'End') {
			const c = k === 'Home' ? 'H' : 'F';

			return mod > 1 ? '\x1b[1;' + mod + c : (appCursor ? '\x1bO' : '\x1b[') + c;
		}

		if (k in NAV)
			return mod > 1 ? '\x1b[' + NAV[k] + ';' + mod + '~' : '\x1b[' + NAV[k] + '~';

		if (k in FN1)
			return mod > 1 ? '\x1b[1;' + mod + FN1[k] : '\x1bO' + FN1[k];

		if (k in FN2)
			return mod > 1 ? '\x1b[' + FN2[k] + ';' + mod + '~' : '\x1b[' + FN2[k] + '~';

		if (ev.ctrlKey && !ev.altKey && !ev.metaKey) {
			if (!ev.shiftKey && k.length === 1) {
				const up = k.toUpperCase(), code = up.charCodeAt(0);

				if (code >= 65 && code <= 90) return String.fromCharCode(code - 64);
				if (k === ' ' || k === '2') return '\x00';
				if (k === '[' || k === '3') return '\x1b';
				if (k === '\\' || k === '4') return '\x1c';
				if (k === ']' || k === '5') return '\x1d';
				if (k === '6') return '\x1e';
				if (k === '/' || k === '7') return '\x1f';
				if (k === '8') return '\x7f';
			}
			else if (ev.shiftKey && k.length === 1) {
				if (k === '@') return '\x00';
				if (k === '^') return '\x1e';
				if (k === '_') return '\x1f';
				if (k === '?') return '\x7f';
			}
		}

		if (ev.altKey && !ev.ctrlKey && !ev.metaKey && k.length === 1)
			return '\x1b' + k;

		return null;
	}

	function rowToText(row) {
		let end = row.ch.length - 1;

		while (end >= 0 && (row.ch[end] === ' ' || row.ch[end] === '') && row.w[end] <= 1)
			end--;

		let s = '';

		for (let c = 0; c <= end; c++) {
			if (row.w[c] === 0)
				continue;

			s += row.ch[c] || ' ';
		}

		return s.replace(/\s+$/, '');
	}

	function scrollLines(delta) {
		if (altActive)
			return;

		const maxTop = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);

		scrollEl.scrollTop = wb.clamp(scrollEl.scrollTop + delta * cellH, 0, maxTop);
		scrollPinned = (scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight) <= cellH * 1.5;
	}

	function scrollPages(delta) {
		if (altActive)
			return;

		const step = Math.max(1, rows - 1) * cellH;
		const maxTop = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);

		scrollEl.scrollTop = wb.clamp(scrollEl.scrollTop + delta * step, 0, maxTop);
		scrollPinned = (scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight) <= cellH * 1.5;
	}

	const onKeyDown = (ev) => {
		if (composing || ev.isComposing || ev.keyCode === 229)
			return;

		const low = ev.key.toLowerCase();

		if (ev.ctrlKey && !ev.shiftKey && !ev.altKey && !ev.metaKey && ev.key === 'Insert') {
			ev.preventDefault();
			ev.stopPropagation();
			cb.onCopy();

			return;
		}

		if (!ev.ctrlKey && ev.shiftKey && !ev.altKey && !ev.metaKey) {
			if (ev.key === 'Insert') {
				ev.preventDefault();
				ev.stopPropagation();
				cb.onPaste();

				return;
			}

			if (!altActive) {
				if (ev.key === 'PageUp') { ev.preventDefault(); ev.stopPropagation(); scrollPages(-1); return; }
				if (ev.key === 'PageDown') { ev.preventDefault(); ev.stopPropagation(); scrollPages(1); return; }
				if (ev.key === 'ArrowUp') { ev.preventDefault(); ev.stopPropagation(); scrollLines(-1); return; }
				if (ev.key === 'ArrowDown') { ev.preventDefault(); ev.stopPropagation(); scrollLines(1); return; }
			}
		}

		if (ev.ctrlKey && ev.shiftKey && !ev.altKey && !ev.metaKey) {
			if (low === 'c') { ev.preventDefault(); ev.stopPropagation(); cb.onCopy(); return; }
			if (low === 'v') { ev.preventDefault(); ev.stopPropagation(); cb.onPaste(); return; }
		}

		/* Preserve WinBox shell window-management & zoom shortcuts */
		if (ev.altKey && !ev.ctrlKey && !ev.metaKey && /^(t|w|s|a|m|f)$/.test(low))
			return;

		if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && (ev.key === '=' || ev.key === '+' || ev.key === '-' || ev.key === '0'))
			return;

		if (ev.key === 'Enter' && cb.isDisconnected?.()) {
			ev.preventDefault();
			ev.stopPropagation();
			cb.onDisconnectedEnter?.();

			return;
		}

		const seq = encodeKey(ev);

		if (seq != null) {
			ev.preventDefault();
			ev.stopPropagation();
			emitInput(seq);
		}
	};

	ime.addEventListener('keydown', onKeyDown);

	/* Clicking focuses IME unless user dragged to select text */
	const onPointerDown = (ev) => {
		if (ev.button === 0)
			downPos = [ ev.clientX, ev.clientY ];
	};
	const onPointerUp = (ev) => {
		if (ev.button !== 0 || !downPos)
			return;

		const dist = Math.abs(ev.clientX - downPos[0]) + Math.abs(ev.clientY - downPos[1]);

		downPos = null;

		if (dist < 4 && !getSelectionText())
			ime.focus({ preventScroll: true });
	};
	const onAuxClick = (ev) => {
		if (ev.button === 1) {
			ev.preventDefault();
			cb.onPaste();
		}
	};
	const onWheel = (ev) => {
		if (!altActive || ev.shiftKey || ev.ctrlKey)
			return;

		const dy = ev.deltaY || 0;

		if (!dy)
			return;

		ev.preventDefault();

		const steps = Math.max(1, Math.min(5, Math.round(Math.abs(dy) / 33)));
		const seq = (appCursor ? '\x1bO' : '\x1b[') + (dy > 0 ? 'B' : 'A');

		for (let i = 0; i < steps; i++)
			cb.onData(seq);
	};
	const onContext = (ev) => { ev.preventDefault(); cb.onContextMenu(ev); };

	scrollEl.addEventListener('pointerdown', onPointerDown);
	scrollEl.addEventListener('pointerup', onPointerUp);
	scrollEl.addEventListener('auxclick', onAuxClick);
	scrollEl.addEventListener('wheel', onWheel, { passive: false });
	scrollEl.addEventListener('contextmenu', onContext);

	function getSelectionText() {
		const sel = window.getSelection();

		if (!sel || sel.isCollapsed || !sel.rangeCount)
			return '';

		const range = sel.getRangeAt(0);

		if (!scrollEl.contains(range.commonAncestorContainer))
			return '';

		return sel.toString();
	}

	/* Initial paint */
	measureCell();
	scheduleRender();

	return {
		kind: 'builtin',
		write,
		clear() {
			pendingSb = [];
			sbEl.replaceChildren();

			if (!altActive) {
				const cur = grid[cy] || makeRow(cols, -1);

				grid = Array.from({ length: rows }, () => makeRow(cols, -1));
				grid[0] = cur;
				grid[0].dirty = true;
				cy = 0;
			}
			else {
				grid = Array.from({ length: rows }, () => makeRow(cols, -1));
				cx = 0; cy = 0;
			}

			prevCurY = -1;
			scheduleRender();
		},
		reset() {
			hardReset();
			scheduleRender();
		},
		focus() {
			ime.focus({ preventScroll: true });
		},
		fit,
		getSize: () => ({ cols, rows }),
		getSelection: getSelectionText,
		hasSelection: () => !!getSelectionText(),
		isAltScreen: () => altActive,
		getScreenText() {
			if (rafId) {
				cancelAnimationFrame(rafId);
				flush();
			}

			if (altActive || scrollPinned)
				return trimTrailingBlankLines(grid.map(rowToText)).join('\n');

			const sbCount = sbEl.childElementCount;
			const total = sbCount + rows;
			const first = wb.clamp(Math.floor(scrollEl.scrollTop / Math.max(1, cellH)), 0, Math.max(0, total - 1));
			const last = Math.min(total, first + rows);
			const lines = [];

			for (let idx = first; idx < last; idx++) {
				if (idx < sbCount)
					lines.push((sbEl.children[idx]?.textContent || '').replace(/\s+$/, ''));
				else
					lines.push(rowToText(grid[idx - sbCount]));
			}

			return trimTrailingBlankLines(lines).join('\n');
		},
		getAllText() {
			if (rafId) {
				cancelAnimationFrame(rafId);
				flush();
			}

			const lines = [];

			if (!altActive) {
				for (let i = 0; i < sbEl.childElementCount; i++)
					lines.push((sbEl.children[i]?.textContent || '').replace(/\s+$/, ''));
			}

			for (let r = 0; r < grid.length; r++)
				lines.push(rowToText(grid[r]));

			return trimTrailingBlankLines(lines).join('\n');
		},
		scrollLines,
		scrollPages,
		isBracketedPaste: () => bracketedPaste,
		applyTheme(p, fontFamily, fontSize) {
			const maxSb = scrollbackLimit();

			while (sbEl.childElementCount > maxSb)
				sbEl.firstElementChild.remove();

			applyPaletteVars(host, p, fontFamily, fontSize);
			fit();
			scheduleRender();
		},
		destroy() {
			destroyed = true;
			if (rafId) cancelAnimationFrame(rafId);
			clearTimeout(typingTimer);
			scrollEl.removeEventListener('scroll', onScroll);
			scrollEl.removeEventListener('pointerdown', onPointerDown);
			scrollEl.removeEventListener('pointerup', onPointerUp);
			scrollEl.removeEventListener('auxclick', onAuxClick);
			scrollEl.removeEventListener('wheel', onWheel);
			scrollEl.removeEventListener('contextmenu', onContext);
			ime.removeEventListener('keydown', onKeyDown);
			ime.removeEventListener('focus', onFocus);
			ime.removeEventListener('blur', onBlur);
		}
	};
}

/* ----------------------------------------------------- terminal window open */

function open(win, opts) {
	ensureStyle();

	const body = win?.body || win?.win?.body || (win instanceof HTMLElement ? win : null);

	if (!body)
		throw new Error('wb.term: missing window container');

	const mdiWin = typeof(win?.setSize) == 'function' ? win : (typeof(win?.win?.setSize) == 'function' ? win.win : null);

	if (mdiWin && !mdiWin.expanded && !wb.store('geo')?.['@terminal']) {
		const rect = typeof(mdiWin.rect) == 'function' ? mdiWin.rect() : null;

		if (rect && rect.w >= 750 && typeof(mdiWin.limits) == 'function') {
			const lim = mdiWin.limits();
			const headH = mdiWin.head?.offsetHeight || 28;
			const headW = typeof(mdiWin.headWidth) == 'function' ? mdiWin.headWidth() : 200;
			const minH = typeof(mdiWin.minH) == 'function' ? mdiWin.minH() : 240;

			mdiWin.setSize(
				Math.min(Math.max(DEFAULT_WIDTH + 2, headW), lim.w - 24),
				wb.clamp(DEFAULT_HEIGHT + headH + 1, minH, lim.h - 24)
			);
			mdiWin.layout?.();
		}
	}

	const encoder = new TextEncoder();
	let ws = null, engine = null, ro = null;
	let destroyed = false, connId = 0, statusState = 'connecting';
	let lastSentCols = 0, lastSentRows = 0, resizeTimer = null;
	let currentCfg = null, termTitle = '';

	function setWindowTitle(t) {
		termTitle = t || '';

		const sep = wb.legacy ? ' - ' : ' \u2014 ';
		const full = tr('Terminal') + (termTitle ? sep + termTitle : '');

		if (typeof(win?.setTitle) == 'function')
			win.setTitle(full);
		else if (typeof(win?.win?.setTitle) == 'function')
			win.win.setTitle(full);

		if (win?.r)
			win.r.title = full;
	}

	function setStatus(state) {
		statusState = state;
	}

	function sendInput(str) {
		if (!str || !ws || ws.readyState !== WebSocket.OPEN)
			return;

		const data = encoder.encode(str);
		const buf = new Uint8Array(data.length + 1);

		buf[0] = CMD_IO;
		buf.set(data, 1);
		ws.send(buf);
	}

	function sendResize(cols, rows, immediate) {
		if (!ws || ws.readyState !== WebSocket.OPEN || cols <= 0 || rows <= 0)
			return;

		const emit = () => {
			resizeTimer = null;

			if (!ws || ws.readyState !== WebSocket.OPEN || (cols === lastSentCols && rows === lastSentRows))
				return;

			lastSentCols = cols;
			lastSentRows = rows;
			ws.send(encoder.encode('1' + JSON.stringify({ columns: cols, rows: rows })));
		};

		clearTimeout(resizeTimer);
		if (immediate)
			emit();
		else
			resizeTimer = setTimeout(emit, 45);
	}

	function sendPasteText(text) {
		if (!text)
			return;

		if (engine?.isBracketedPaste?.())
			sendInput('\x1b[200~' + text + '\x1b[201~');
		else
			sendInput(text.replace(/\r?\n/g, '\r'));
	}

	async function doCopy() {
		const sel = engine?.getSelection?.() || window.getSelection()?.toString() || '';

		if (!sel)
			return false;

		const ok = await wb.copyText(sel);

		if (ok)
			opts?.onEvent?.(tr('Copied to clipboard'), 'ok', null, 1600);

		return ok;
	}

	async function doCopyScreen() {
		const text = engine?.getScreenText?.() || '';

		if (!text)
			return false;

		return wb.copyText(text);
	}

	async function doCopyAll() {
		const text = engine?.getAllText?.() || '';

		if (!text)
			return false;

		return wb.copyText(text);
	}

	async function doPaste() {
		if (navigator.clipboard?.readText) {
			try {
				const text = await navigator.clipboard.readText();

				if (text) {
					sendPasteText(text);
					engine?.focus();

					return;
				}
			}
			catch (e) {}
		}

		/* Graceful fallback on plain HTTP routers where navigator.clipboard.readText is blocked */
		const ta = E('textarea', {
			'class': 'wbf', 'rows': 5, 'autofocus': true, 'spellcheck': 'false',
			'style': 'width:calc(360 * var(--f));max-width:100%;height:auto;padding:6px 8px;font-family:var(--mono)'
		});

		if (await wb.dialog({ title: tr('Paste'), ok: tr('Paste'), body: ta })) {
			if (ta.value)
				sendPasteText(ta.value);
		}

		engine?.focus();
	}

	function doClear() {
		engine?.clear();
		engine?.focus();
	}

	function showContextMenu(ev) {
		const hasSel = !!(engine?.hasSelection?.() || window.getSelection()?.toString());
		const inAlt = !!(engine?.isAltScreen?.());
		const items = [];

		if (hasSel)
			items.push({ text: tr('Copy'), click: doCopy });

		items.push({ text: tr('Copy Screen'), click: doCopyScreen });

		if (!inAlt)
			items.push({ text: tr('Copy All'), click: doCopyAll });

		items.push('-', { text: tr('Paste'), click: doPaste });

		if (statusState == 'disconnected')
			items.push('-', { text: tr('Reconnect'), click: reconnect });

		wb.menu(ev.clientX, ev.clientY, items);
	}

	const viewEl = E('div', { 'class': 'wbterm-view' });
	const root = E('div', { 'class': 'wbterm' + (wb.legacy ? ' legacy' : '') }, [ viewEl ]);

	body.replaceChildren(root);

	function closeSocket() {
		clearTimeout(resizeTimer);
		resizeTimer = null;

		if (ws) {
			const old = ws;

			ws = null;
			old.onopen = old.onmessage = old.onerror = old.onclose = null;
			try { old.close(); } catch (e) {}
		}
	}

	function writeNotice(lines) {
		if (!engine)
			return;

		engine.write('\r\n' + lines.join('\r\n') + '\r\n');
	}

	async function connect() {
		if (destroyed)
			return;

		const myId = ++connId;

		closeSocket();
		setStatus('connecting', tr('Connecting...'));

		const cfg = currentCfg = await probeConfig(opts?.config || (opts?.wsUrl ? { wsUrl: opts.wsUrl, token: opts.token } : null));

		if (destroyed || myId !== connId)
			return;

		if (cfg.disabled) {
			writeNotice([
				'\x1b[33m[ttyd]\x1b[0m ' + tr('ttyd service is disabled in UCI configuration (option enable \'0\').')
			]);
		}

		const size = engine ? engine.fit() : { cols: 80, rows: 24 };

		const outDecoder = new TextDecoder('utf-8');
		const titleDecoder = new TextDecoder('utf-8');
		let sock, hadError = false, opened = false;

		try {
			sock = new WebSocket(cfg.wsUrl, [ 'tty' ]);
			sock.binaryType = 'arraybuffer';
		}
		catch (e) {
			setStatus('disconnected', tr('Disconnected'), String(e?.message || e));
			writeNotice([
				'\x1b[31m[' + tr('Connection failed') + ']\x1b[0m ' + String(e?.message || e),
				'\x1b[90mURL: ' + cfg.wsUrl + '\x1b[0m',
				'\x1b[36m[' + tr('Press Enter to reconnect') + ']\x1b[0m'
			]);

			return;
		}

		ws = sock;

		sock.onopen = () => {
			if (destroyed || myId !== connId) {
				try { sock.close(); } catch (e) {}

				return;
			}

			opened = true;

			const cur = engine ? engine.fit() : size;

			lastSentCols = cur.cols;
			lastSentRows = cur.rows;
			sock.send(JSON.stringify({ AuthToken: cfg.token, columns: cur.cols, rows: cur.rows }));
			setStatus('connected', tr('Connected'), cfg.wsUrl);
			engine?.focus();
		};

		sock.onmessage = (ev) => {
			if (destroyed || myId !== connId || !engine)
				return;

			if (ev.data instanceof ArrayBuffer || (ev.data && typeof(ev.data) == 'object' && typeof(ev.data.byteLength) == 'number')) {
				const buf = ArrayBuffer.isView(ev.data) ? ev.data.buffer : ev.data;
				const off = ArrayBuffer.isView(ev.data) ? ev.data.byteOffset : 0;
				const len = ArrayBuffer.isView(ev.data) ? ev.data.byteLength : ev.data.byteLength;
				const view = new Uint8Array(buf, off, len);

				if (!view.length)
					return;

				const cmd = view[0];
				const payload = new Uint8Array(buf, off + 1, len - 1);

				if (cmd === CMD_IO) {
					const chunk = outDecoder.decode(payload, { stream: true });

					if (chunk)
						engine.write(chunk);
				}
				else if (cmd === CMD_RESIZE) {
					const t = titleDecoder.decode(payload).trim();

					setWindowTitle(t);
					if (statusState == 'connected' && t)
						setStatus('connected', tr('Connected') + ' \u00B7 ' + t, cfg.wsUrl);
				}
				else if (cmd === CMD_PREFS) {
					/* Server preferences JSON (ignored safely) */
				}
			}
			else if (typeof(ev.data) == 'string' && ev.data.length > 0) {
				const code = ev.data.charCodeAt(0), rest = ev.data.slice(1);

				if (code === CMD_IO) engine.write(rest);
				else if (code === CMD_RESIZE) setWindowTitle(rest.trim());
			}
		};

		sock.onerror = () => {
			if (destroyed || myId !== connId)
				return;

			hadError = true;
		};

		sock.onclose = (ev) => {
			if (destroyed || myId !== connId)
				return;

			ws = null;

			const tail = outDecoder.decode();

			if (tail && engine)
				engine.write(tail);

			const code = ev?.code || 0;
			const label = tr('Disconnected') + (code ? ' (code ' + code + ')' : '');

			setStatus('disconnected', label, cfg.wsUrl);

			const hints = [ '\x1b[31m[' + label + ']\x1b[0m' ];

			if (!opened || hadError || code === 1006 || code === 1002) {
				hints.push('\x1b[90mURL: ' + cfg.wsUrl + '\x1b[0m');

				if (cfg.disabled)
					hints.push('\x1b[33m' + tr('Hint: Enable ttyd in System > Terminal settings.') + '\x1b[0m');
				else if (location.protocol == 'https:' && !cfg.ssl && !cfg.url_override)
					hints.push('\x1b[33m' + tr('Hint: HTTPS requires wss:// — enable SSL in ttyd or configure url_override.') + '\x1b[0m');
				else
					hints.push('\x1b[33m' + tr('Hint: Ensure ttyd is running on port %s and check_origin allows this host.').replace('%s', cfg.port) + '\x1b[0m');
			}

			hints.push('\x1b[36m[' + tr('Press Enter to reconnect') + ']\x1b[0m');
			writeNotice(hints);
		};
	}

	function reconnect() {
		if (destroyed)
			return;

		engine?.reset();
		connect();
	}

	/* Live theme & GUI scaling sync */
	const onSettings = () => {
		if (destroyed || !engine)
			return;

		root.classList.toggle('legacy', !!wb.legacy);
		engine.applyTheme(currentPalette(), monoFontFamily(), terminalFontSize());

		const sz = engine.getSize();

		sendResize(sz.cols, sz.rows);
	};

	wb.watch(onSettings);

	/* Mount renderer (prefer xterm.js if present, else pure-JS built-in engine) */
	let fitRaf = 0;
	const triggerFit = () => {
		if (destroyed || !engine)
			return;

		if (!fitRaf) {
			fitRaf = requestAnimationFrame(() => {
				fitRaf = 0;
				if (!destroyed && engine) {
					const sz = engine.fit();

					sendResize(sz.cols, sz.rows);
				}
			});
		}
	};

	ro = new ResizeObserver(triggerFit);
	ro.observe(viewEl);

	const engineCallbacks = {
		onData: sendInput,
		onResize: (c, r) => sendResize(c, r),
		onTitle: (t) => {
			setWindowTitle(t);
			if (statusState == 'connected' && t)
				setStatus('connected', tr('Connected') + ' \u00B7 ' + t, currentCfg?.wsUrl);
		},
		onCopy: doCopy,
		onPaste: doPaste,
		onContextMenu: showContextMenu,
		isDisconnected: () => statusState == 'disconnected',
		onDisconnectedEnter: reconnect
	};

	loadXterm().then((Ctor) => {
		if (destroyed)
			return;

		engine = Ctor ? createXtermEngine(Ctor, viewEl, engineCallbacks) : createBuiltinEngine(viewEl, engineCallbacks);
		engine.fit();

		/* Re-fit once webfont finishes loading so metrics match JetBrains Mono */
		if (document.fonts?.ready)
			document.fonts.ready.then(() => { if (!destroyed && engine) triggerFit(); }).catch(() => {});

		connect();
	});

	function destroy() {
		if (destroyed)
			return;

		destroyed = true;
		connId++;
		if (fitRaf) cancelAnimationFrame(fitRaf);
		closeSocket();
		ro?.disconnect();
		ro = null;
		wb.unwatch(onSettings);
		engine?.destroy();
		engine = null;
	}

	/* Auto-wire cleanup onto win lifecycle hooks */
	if (win && typeof(win) == 'object' && !(win instanceof HTMLElement)) {
		if (typeof(win.destroy) == 'function') {
			const origDestroy = win.destroy;

			win.destroy = function() {
				destroy();

				return origDestroy.apply(this, arguments);
			};
		}
		else if ('onclose' in win) {
			const origClose = win.onclose;

			win.onclose = function() {
				destroy();

				return typeof(origClose) == 'function' ? origClose.apply(this, arguments) : undefined;
			};
		}
	}

	return {
		el: root,
		destroy,
		reconnect,
		clear: doClear,
		copy: doCopy,
		copyScreen: doCopyScreen,
		copyAll: doCopyAll,
		paste: doPaste,
		focus: () => engine?.focus(),
		fit: triggerFit,
		send: sendInput,
		getSize: () => engine?.getSize() || { cols: 80, rows: 24 }
	};
}

const api = { open, probeConfig, DEFAULT_WIDTH, DEFAULT_HEIGHT };

return baseclass.extend({ __init__() { this.api = api; } });
