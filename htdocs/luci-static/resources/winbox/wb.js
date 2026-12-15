'use strict';
'require baseclass';
'require winbox.icons as icons';
'require winbox.i18n as i18n';

/* Shared toolkit of the shell and the page frames: settings, popups, menus, tooltips, inputs. */

const KEY = 'winbox.settings';

const DEFAULTS = {
	themeMode: 0,             /* 0 auto, 1 dark, 2 light */
	uiSize: 12, spacingSize: 12,
	fontWeight: 380, accFontWeightDiff: 50, letterSpacing: 0, fontName: 'Inter',
	hidePasswords: true, confirmTableRemove: true, tableToolsInToolbar: 0,
	hasTableColumnSeparator: true, tableRowPadding: 3, resourcePanel: true
};

let settings = load();
const watchers = [];
const popups = [];
let tipEl = null, tipTimer = null, tipPos = [ 0, 0 ];

function load() {
	let s = {};

	try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}

	return Object.assign({}, DEFAULTS, s);
}

const tr = (s) => i18n.tr(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function applySettings() {
	const s = settings, st = document.documentElement.style;
	const fs = s.uiSize, sc = s.spacingSize / 12, f = fs / 12;
	const even = (n) => { const r = Math.round(n * f); return r + (r % 2); };
	const weight = (n) => Math.min(n + s.accFontWeightDiff, 800);
	const vars = {
		'--fs': fs + 'px', '--lh': (Math.round(fs * .96875) + Math.round(fs * .2412)) + 'px',
		'--f': f + 'px', '--s': sc + 'px', '--i12': even(12) + 'px', '--i20': even(20) + 'px',
		'--w': s.fontWeight, '--w4': weight(400), '--w5': weight(500), '--w6': weight(600), '--w7': weight(700), '--w8': weight(800),
		'--ls': s.letterSpacing + 'px', '--rowpad': Math.round(s.tableRowPadding * sc) + 'px'
	};

	for (const k in vars)
		st.setProperty(k, vars[k]);

	if (s.fontName && s.fontName != 'Inter')
		st.setProperty('--font', '"%s", "WB Inter", system-ui, sans-serif'.replace('%s', s.fontName.replace(/["\\;{}]/g, '')));
	else
		st.removeProperty('--font');

	const dark = s.themeMode == 1 || (s.themeMode == 0 && matchMedia('(prefers-color-scheme: dark)').matches);

	document.documentElement.setAttribute('data-darkmode', dark);
}

const changed = () => { applySettings(); watchers.forEach((fn) => fn(settings)); };

window.addEventListener('storage', (ev) => {
	if (ev.key == KEY) {
		settings = load();
		changed();
	}
});

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', changed);

/* ------------------------------------------------------------------ pop-ups */

function closePopups(upto) {
	while (popups.length && popups[popups.length - 1] !== upto)
		popups[popups.length - 1].close();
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
	const el = E('div', { 'class': 'wbpop ' + (o.cls || ''), 'tabindex': -1 });

	if (o.minWidth)
		el.style.minWidth = 'calc(%d * var(--f))'.format(o.minWidth);

	[].concat(o.content || []).forEach((c) => c && el.appendChild(c));
	document.body.appendChild(el);

	const self = {
		el, anchor: o.anchor, sticky: o.sticky, opened: true,

		place() {
			const W = innerWidth, H = innerHeight, r = o.anchor ? o.anchor.getBoundingClientRect() : null;
			const rect = r || { left: o.x, right: o.x, top: o.y, bottom: o.y, width: 0 };
			let x, y, max;

			el.style.maxHeight = '';

			if (o.align == 'sub') {
				x = rect.right - 4; y = rect.top;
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

function menu(x, y, items) {
	const el = E('div', { 'class': 'wbmenu', 'tabindex': -1 });
	const self = {
		el, opened: true,
		close() {
			if (!this.opened)
				return;

			this.opened = false;
			popups.splice(popups.indexOf(this), 1);
			el.remove();
			api.onpopup(popups.length);
		}
	};

	items.forEach((it) => {
		if (!it)
			return;

		if (it == '-')
			return el.appendChild(E('hr'));

		el.appendChild(E('div', {
			'class': it.enabled === false ? 'off' : '',
			'click': () => { self.close(); it.click(); }
		}, [ it.text ]));
	});

	document.body.appendChild(el);
	popups.push(self);
	api.onpopup(popups.length);
	el.style.left = Math.max(0, Math.min(x, innerWidth - el.offsetWidth)) + 'px';
	el.style.top = Math.max(0, Math.min(y, innerHeight - el.offsetHeight)) + 'px';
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
		else if (ev.key == 'Enter') {
			list[i]?.click();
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

/* btn({ text, icon, icls, cls, title, click, ind, badge }) */
function btn(o) {
	const iconOnly = o.icon && !o.text;
	const b = E('button', { 'type': 'button', 'class': 'wbb ' + (iconOnly ? 'ico ' : '') + (o.cls || '') });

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
	const el = E('div', { 'class': 'wbcombo ' + (o.cls || ''), 'style': o.width ? 'width:calc(%d * var(--f))'.format(o.width) : null }, [ input, o.editable ? E('span', { 'class': 'vl' }) : '', icons.icon('chevs') ]);
	let pop = null, focus = -1, list = [];

	el.input = input;
	el.items = o.items || [];
	el.value = o.value;

	const cur = () => el.items.find((i) => i.value === el.value);
	const sync = () => { input.value = cur()?.text ?? (o.editable ? (el.value ?? '') : ''); };

	el.set = (v) => { el.value = v; sync(); };
	el.setItems = (items, v) => { el.items = items; if (v !== undefined) el.value = v; sync(); };

	/* as wide as the widest entry */
	if (o.fit) {
		const cv = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(document.body);

		cv.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
		el.style.width = Math.ceil(Math.max(...el.items.map((i) => cv.measureText(i.text).width)) * 1.04 + 34) + 'px';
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
			const row = E('div', { 'class': 'itm' + (it.value === el.value ? ' sel' : ''), 'click': () => pick(it) }, [ it.icon ? icons.icon(it.icon, 's12 ' + (it.icls || '')) : icon ? E('span', { 'class': 'noic' }) : '', E('span', {}, [ it.text ]), it.desc ? E('span', { 'class': 'ds' }, [ it.desc ]) : '' ]);

			if (it.button)
				row.appendChild(btn(Object.assign({}, it.button, { cls: 'flat', click: (ev) => { ev.stopPropagation(); pop.close(); it.button.click(); } })));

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
			anchor: el, cls: 'list', focus: false, content: [ box, o.footer ? o.footer(() => pop.close()) : null ],
			onclose() { pop = null; focus = -1; if (!o.editable) sync(); }
		});
		pop.box = box;
		pop.el.style.minWidth = 'max(%dpx, calc(220 * var(--f)))'.format(el.offsetWidth);
		pop.place();
		el.classList.add('open');
		focus = list.findIndex((i) => i.value === el.value);
		mark();
	};

	el.addEventListener('click', () => {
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

/* dialog({ title, body, buttons: [{ text, cls, value, click }], sticky }) -> Promise */
function dialog(o) {
	return new Promise((resolve) => {
		const done = (v) => { ov.remove(); api.ondialog(-1); document.removeEventListener('keydown', key, true); resolve(v); };
		const buttons = o.buttons || [
			{ text: tr('Cancel'), value: false },
			{ text: o.ok || tr('OK'), cls: 'accent', value: true, focus: true }
		];
		const key = (ev) => {
			if (ev.key == 'Enter' && o.enter && ev.target.matches('input')) {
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
		const ov = E('div', { 'class': 'wbov' }, [
			E('div', { 'class': 'wbdlg', 'role': 'dialog', 'aria-modal': 'true' }, [
				E('div', { 'class': 't' }, [ o.title || tr('Confirmation needed') ]),
				E('div', { 'class': 'c' }, [].concat(o.body)),
				E('div', { 'class': 'b' }, buttons.map((b) => {
					const el = btn({ text: b.text, cls: 'w64 ' + (b.cls || ''), click: () => b.click ? b.click(done) : done(b.value) });

					if (b.focus)
						el.setAttribute('autofocus', '');

					return el;
				}))
			])
		]);

		closePopups();
		document.body.appendChild(ov);
		document.addEventListener('keydown', key, true);
		api.ondialog(1);
		ov.querySelector('[autofocus]')?.focus();
	});
}

const api = {
	tr, clamp, btn, radio, toggle, slider, combo, dialog, popup, menu, tip, showTip, hideTip, closePopups,
	icon: (n, c) => icons.icon(n, c),
	hasIcon: (n) => icons.has(n),

	defaults: DEFAULTS,
	get settings() { return settings; },

	set(key, value) {
		settings[key] = value;

		const diff = {};

		for (const k in DEFAULTS)
			if (settings[k] !== DEFAULTS[k])
				diff[k] = settings[k];

		try { localStorage.setItem(KEY, JSON.stringify(diff)); } catch (e) {}

		changed();
	},

	watch(fn) { watchers.push(fn); },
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
