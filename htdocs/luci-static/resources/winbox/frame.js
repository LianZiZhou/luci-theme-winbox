'use strict';
'require baseclass';
'require ui';
'require dom';
'require poll';
'require winbox.wb as wbm';
'require winbox.mdi as mdi';
'require winbox.table as tbl';

/*
 * Runs inside every page frame. A frame is a transparent layer covering the whole workspace; only
 * the client area of its window (and its object windows) is visible and clickable via clip-path.
 */

const wb = wbm.api;
const tr = wb.tr;
const host = window.WB.host;
const root = document.documentElement;
const proto = Object.getPrototypeOf(ui);
const mirrors = new Map();

let objWin = null, objKey = null, dragging = false, popCount = 0, dirty = false, readySent = false;

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [].slice.call((r || document).querySelectorAll(s));

/* ----------------------------------------------------------------- regions */

function updateClip() {
	const generic = document.body.classList.contains('modal-overlay-active') && !document.body.classList.contains('wb-obj');
	const open = dragging || popCount > 0 || generic || $('.cbi-dropdown[open]') || $('.wbov');

	if (open)
		return host.clip(null);

	const c = host.client(), rects = [ [ c.x, c.y, c.w, c.h ] ];

	if (objWin) {
		const r = objWin.rect(), m = objWin.expanded ? 0 : 26;

		rects.push([ r.x - m, r.y - (m && 18), r.w + 2 * m, r.h + (m ? 18 + 34 : 0) ]);
	}

	$$('.wbtip, .cbi-tooltip[style*="opacity: 1"], .cbi-tooltip[style*="opacity:1"]').forEach((t) => {
		const r = t.getBoundingClientRect();

		rects.push([ r.left - 8, r.top - 8, r.width + 16, r.height + 16 ]);
	});

	host.clip(rects);
}

window.WB.setClient = (c) => {
	const s = root.style;

	s.setProperty('--cx', c.x + 'px');
	s.setProperty('--cy', c.y + 'px');
	s.setProperty('--cw', c.w + 'px');
	s.setProperty('--ch', c.h + 'px');
	$('#wb-client')?.classList.toggle('wb-narrow', c.w < 420 * wb.settings.uiSize / 12);
	updateClip();
};

wb.onpopup = (n) => { popCount = n; updateClip(); };
wb.ontip = updateClip;
wb.ondialog = (d) => { host.dim(d > 0); updateClip(); };

document.addEventListener('tooltip-open', () => requestAnimationFrame(updateClip));
document.addEventListener('tooltip-close', () => requestAnimationFrame(updateClip));

/* ----------------------------------------------------------------- dialogs */

/* "Interfaces » lan", "DHCP - test", "Bridge device: br-lan" -> title and object name */
function splitTitle(text) {
	const m = /^(.*?)\s*(?:»|\s-\s|:\s)\s*(.+)$/.exec(text.trim());

	return m ? [ m[1], m[2] ] : [ text.trim(), '' ];
}

function closeObject() {
	const dlg = $('#modal_overlay > .modal');
	const btn = dlg && ($('.button-row > .btn, .button-row > button', dlg) || $('.right > .btn, .right > button', dlg));

	btn ? btn.click() : ui.hideModal();
}

function presentObject(dlg) {
	const head = dlg.querySelector(':scope > h4');
	const [ title, obj ] = splitTitle(head?.textContent || '');
	const key = location.pathname + '|' + title;
	const old = (objWin && objKey == key) ? objWin.m : null;
	const geo = old || wb.store('obj')?.[key];

	if (!head)
		return;

	[ 'left', 'top', 'width', 'height' ].forEach((p) => dlg.style[p] = '');
	document.body.classList.add('wb-obj');
	objKey = key;
	objWin = new mdi.Win({
		host: $('#modal_overlay'), el: dlg, title: title || host.title(), obj, icon: host.icon(),
		x: old && !objWin.centered ? old.x : null, y: old?.y, w: geo?.w, h: geo?.h, minW: 320, minH: 150,
		onclose: closeObject,
		ondrag: (on) => { dragging = on; updateClip(); },
		onlayout: updateClip,
		onchange: (w) => {
			const all = wb.store('obj') || {};

			all[key] = { w: w.m.w, h: w.m.h };
			wb.store('obj', all);
		}
	});

	dlg.classList.add('wbw');
	objWin.host = { get clientWidth() { return innerWidth; }, get clientHeight() { return innerHeight; } };
	focusObject(true);

	if (!geo) {
		dlg.style.width = Math.min(innerWidth - 40, 600 * wb.settings.uiSize / 12) + 'px';

		const map = $(':scope > .cbi-map', dlg);
		const rest = $$(':scope > h4, :scope > .button-row, :scope > .right', dlg).reduce((h, n) => h + n.offsetHeight, 2);
		const inner = map ? map.scrollHeight : $$(':scope > :not(h4):not(.rz):not(.button-row)', dlg).reduce((h, n) => h + n.offsetHeight, 0);

		objWin.m.w = dlg.offsetWidth;
		objWin.m.h = Math.min(innerHeight - 24, Math.max(240, rest + inner + 4));
	}

	objWin.layout();
}

/* only one of the two windows of this layer looks active */
function focusObject(on) {
	objWin?.focus(on);
	host.focus(!on);
}

const showModal = proto.showModal, hideModal = proto.hideModal;

proto.showModal = function(title, children, ...classes) {
	const dlg = showModal.call(this, title, children, ...classes);

	if (classes.includes('cbi-modal')) {
		presentObject(dlg);
		host.dim(false);
	}
	else {
		objWin = null;
		document.body.classList.remove('wb-obj');
		[ 'left', 'top', 'width', 'height' ].forEach((p) => dlg.style[p] = '');
		host.dim(true);
	}

	host.raise();
	updateClip();

	return dlg;
};

proto.hideModal = function() {
	hideModal.call(this);
	objWin = null;
	document.body.classList.remove('wb-obj');
	host.dim(false);
	host.focus(true);
	updateClip();
};

L.showModal = proto.showModal;
L.hideModal = proto.hideModal;

Object.getPrototypeOf(L).notifySessionExpiry = () => host.expired();

/* ----------------------------------------------------------------- changes */

/*
 * LuCI stages changes and applies them in a second step. WinBox has no such step: whatever was
 * confirmed is activated at once, guarded by Safe Mode and without blocking the window.
 */
const changes = Object.getPrototypeOf(ui.changes);
const setIndicator = changes.setIndicator;
let staged = null, applying = null;

const applyNow = () => applying = applying || host.apply().then(() => {
	applying = null;
	staged = 0;
	dirty = false;
	$$('.wb-changed').forEach((n) => n.classList.remove('wb-changed'));
	document.dispatchEvent(new CustomEvent('uci-applied'));
});

changes.setIndicator = function(n) {
	const more = staged != null && n > staged;

	staged = n;
	setIndicator.call(this, n);

	/* the first report only tells what was there before */
	more ? applyNow() : host.indicator(n);
};

changes.apply = applyNow;

/* --------------------------------------------------------------- dropdowns */

/* LuCI limits the list to its scroll container; WinBox opens it above everything */
function placeDropdown(sb) {
	const ul = $(':scope > ul.dropdown', sb);

	if (!ul)
		return;

	const r = sb.getBoundingClientRect(), s = ul.style;

	s.position = 'fixed';
	s.minWidth = 'max(%dpx, calc(220 * var(--f)))'.format(r.width);
	s.right = 'auto';
	s.maxHeight = 'none';

	const h = ul.scrollHeight + 2, below = innerHeight - r.bottom - 6, above = r.top - 6;
	const down = h <= below || below >= above;

	s.left = Math.max(0, Math.min(r.left, innerWidth - ul.offsetWidth - 4)) + 'px';
	s.maxHeight = Math.min(h, down ? below : above) + 'px';
	s.top = down ? r.bottom + 'px' : 'auto';
	s.bottom = down ? 'auto' : (innerHeight - r.top) + 'px';
}

new MutationObserver((list) => {
	updateClip();
	list.forEach((m) => {
		if (!m.target.hasAttribute('open')) {
			const ul = $('ul', m.target);

			[ 'position', 'left', 'right', 'minWidth' ].forEach((p) => ul && (ul.style[p] = ''));
		}
		else {
			requestAnimationFrame(() => requestAnimationFrame(() => placeDropdown(m.target)));
		}
	});
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: [ 'open' ] });

document.addEventListener('scroll', (ev) => {
	if (!ev.target.closest?.('ul.dropdown'))
		$$('.cbi-dropdown[open]').forEach(placeDropdown);
}, true);

/* -------------------------------------------------------- tables: extraction */

const textOf = (node) => {
	let out = '';

	const walk = (n) => {
		if (n.nodeType == 3) {
			out += n.data;
		}
		else if (n.nodeType == 1) {
			/* inline editors are shown with their current value */
			if (n.nodeName == 'SELECT')
				return void (out += n.selectedOptions[0]?.text ?? '');

			if (n.matches('.cbi-dropdown'))
				return void (out += [].map.call(n.querySelectorAll(':scope > ul:not(.preview) > li[selected]'), (li) => textOf(li)).join(', '));

			if (n.nodeName == 'TEXTAREA' || (n.nodeName == 'INPUT' && !/^(hidden|checkbox|radio|button|submit|password)$/.test(n.type)))
				return void (out += n.value);

			if (/^(BUTTON|SCRIPT|STYLE)$/.test(n.nodeName) || n.matches('.btn, .cbi-tooltip, .hide-close, input, svg'))
				return;

			if (/^(BR|DIV|P|LI|TR)$/.test(n.nodeName))
				out += ' ';

			n.childNodes.forEach(walk);
		}
	};

	walk(node);

	return out.replace(/\s+/g, ' ').trim();
};

const flat = (n) => (n.textContent || '').replace(/\s+/g, ' ').trim();

/* LuCI tooltips list one "Label: value" pair per line */
function tipText(n) {
	const items = $$('.nowrap', n);

	return (items.length ? items : [ n ]).map(flat).join('\n');
}

/* 'Part of zone "lan"' in any language */
function zoneName(title) {
	const [ a, b ] = _('Part of zone %q').split('%q'), q = /"([^"]+)"/.exec(title);

	if (q)
		return q[1];

	return title.startsWith(a) && b !== undefined && title.endsWith(b) ? title.slice(a.length, title.length - b.length).trim() : title;
}

const EDITABLE = 'input:not([type="hidden"]):not([type="checkbox"]):not([type="button"]):not([type="submit"]), select, textarea, .cbi-dropdown';

const isAction = (td) => td.classList.contains('cbi-section-actions') || !!$(':scope > .cbi-section-actions', td);

class Mirror {
	constructor(src, section) {
		this.src = src;
		this.section = section;
		this.create = section && $(':scope > .cbi-section-create', section);
		this.uid = new WeakMap();
		this.next = 0;

		const idx = $$('.table').filter((t) => !t.closest('.wbt')).indexOf(src);
		const inst = section && dom.findClassInstance(src);

		this.inst = inst && inst.map ? inst : null;

		const opts = {
			cls: 'luci',
			key: [ (document.body.dataset.page || location.pathname), this.inst?.sectiontype || src.id || idx ].join('.'),
			actions: (rows) => this.actions(rows),
			onLive: (on) => { on ? poll.start() : poll.stop(); this.live = on; },
			canReorder: !!(this.inst && $('.drag-handle', src)),
			onMove: (rows, target, after) => this.move(rows, target, after),
			canOpen: (r) => !!(r.edit || r.open),
			onOpen: (r) => (r.edit || r.open)?.click()
		};

		this.live = true;

		if (this.create) {
			const simple = !$('input, select, .cbi-dropdown', this.create);
			const b = $('button, .btn', this.create);

			if (b) {
				opts.add = { text: (b.textContent || '').replace(/(…|\.\.\.)$/, '').trim() || tr('New') };

				if (simple)
					opts.add.click = () => b.click();
				else
					opts.add.popup = () => ({ el: this.create, onclose: () => { this.create.hidden = true; section.appendChild(this.create); } });
			}

			this.create.hidden = true;
		}

		const m = this.read();

		if (m.rows.some((r) => r.remove))
			Object.assign(opts, { onRemove: (rows) => this.remove(rows), canRemove: (rows) => rows.every((r) => r.remove && !r.remove.disabled) });

		if (m.toggle) {
			opts.canToggle = true;
			opts.onToggle = (rows, on) => rows.forEach((r) => {
				const box = r.toggle;

				if (box && box.checked != (m.toggle.inverse ? !on : on))
					box.click();
			});
		}

		this.table = new tbl.Table(opts);

		if (opts.add?.popup) {
			const popup = opts.add.popup;

			opts.add.popup = () => { this.create.hidden = false; return popup(); };
		}

		src.classList.add('wb-src');
		src.insertAdjacentElement('afterend', this.table.el);
		this.table.setModel(m.columns, m.rows, m.placeholder);

		this.obs = new MutationObserver(() => this.later());
		this.obs.observe(src, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: [ 'title', 'data-tooltip', 'disabled', 'data-sid' ] });
		src.addEventListener('change', () => this.later());
		src.addEventListener('widget-change', () => this.later());
	}

	later() {
		if (this.timer)
			return;

		this.timer = requestAnimationFrame(() => {
			this.timer = null;

			if (!this.src.isConnected)
				return;

			if (!Mirror.usable(this.src))
				return this.destroy();

			const m = this.read();

			this.table.setModel(m.columns, m.rows, m.placeholder);
		});
	}

	destroy() {
		this.obs.disconnect();
		this.table.destroy();
		this.src.classList.remove('wb-src');

		if (this.create) {
			this.create.hidden = false;
			this.section.appendChild(this.create);
		}

		mirrors.delete(this.src);
	}

	static head(src) {
		const tr0 = $('.tr', src);

		return tr0 && $(':scope > .th', tr0) && !$(':scope > .td', tr0) ? tr0 : null;
	}

	/* sections without option titles have no header row, take the cells of the first data row */
	static heads(src) {
		const head = Mirror.head(src), first = head || (src.matches('.cbi-section-table') && $('.tr[data-sid]', src));

		return first ? [].map.call(first.children, (th, i) => ({
			i, text: head ? textOf(th) : (th.dataset.title || ''), name: th.dataset.name, right: /right/.test(th.className)
		})) : null;
	}

	static rowsOf(src, head) {
		return $$('.tr', src).filter((r) => r !== head && r.closest('.table') === src && !r.matches('.cbi-section-table-descr, .cbi-section-table-titles') && !$(':scope > .th', r));
	}

	static usable(src) {
		const heads = Mirror.heads(src);

		if (!heads || heads.length < 2)
			return false;

		/* rows that can be opened for editing may contain inline editors, others stay as they are */
		return !Mirror.rowsOf(src, Mirror.head(src)).some((r) => {
			const edit = $('.cbi-button-edit', r);

			return [].some.call(r.children, (td) => isAction(td) ? $('.cbi-dropdown', td) : ((!edit && $(EDITABLE, td)) || $('.table, .cbi-section', td)));
		});
	}

	/* turn the rendered rows into columns and cells */
	read() {
		const head = Mirror.head(this.src);
		const heads = Mirror.heads(this.src) || [];
		const rows = [], extra = heads.map(() => []);
		let placeholder = null, toggle = null;

		Mirror.rowsOf(this.src, head).forEach((r) => {
			if (r.classList.contains('placeholder')) {
				placeholder = textOf(r);

				return;
			}

			const row = { id: null, cells: {}, buttons: [], src: r, disabled: false };

			[].forEach.call(r.children, (td, i) => {
				$$('button, .btn, input[type="button"], input[type="submit"]', td).forEach((b) => {
					if (b.matches('.drag-handle') || b.closest('.cbi-tooltip'))
						return;

					if (b.matches('.cbi-button-edit') && !row.edit)
						row.edit = b;
					else if (b.matches('.cbi-button-remove, .cbi-button-negative') && isAction(td) && !row.remove && b.matches('.cbi-button-remove'))
						row.remove = b;
					else if (b.style.display != 'none')
						row.buttons.push(b);
				});

				if (isAction(td) || !heads[i])
					return;

				this.cell(row, td, i, extra);

				const name = td.dataset.name || heads[i].name || '';

				if (/^_?(enabled?|disabled?)$/.test(name)) {
					const box = $('input[type="checkbox"]', td);

					if (box) {
						toggle = { inverse: /^_?disable/.test(name), col: 'c' + i };
						row.toggle = box;
						row.disabled = toggle.inverse ? box.checked : !box.checked;
					}
				}
			});

			/* "Configure…", "Install…": a single button that opens a dialog acts as Edit */
			if (!row.edit) {
				const open = row.buttons.filter((b) => /(…|\.\.\.)$/.test(textOf2(b)));

				if (open.length == 1 && isAction(open[0].closest('.td')))
					row.open = open[0];
			}

			row.name = row.cells.name?.t || row.cells['c0']?.t || row.cells['c1']?.t || r.dataset.sid || '';
			row.id = r.dataset.sid || null;
			rows.push(row);
		});

		/* stable identity for rows without a section id */
		const seen = {};

		rows.forEach((row) => {
			if (row.id)
				return;

			const base = (row.cells['c0']?.t || '') + '|' + (row.cells['c1']?.t || '') + '|' + (row.cells['c2']?.t || '');

			seen[base] = (seen[base] || 0) + 1;
			row.id = base + '#' + seen[base];
		});

		const columns = [];

		heads.forEach((h) => {
			if (extra[h.i].length) {
				extra[h.i].forEach((x) => columns.push({ id: x.id, text: x.text }));

				if (!rows.some((r) => r.cells['c' + h.i]?.t))
					return;
			}
			else if (!h.text && !rows.some((r) => r.cells['c' + h.i]?.t || r.cells['c' + h.i]?.n || r.cells['c' + h.i]?.box != null)) {
				return;
			}

			columns.push({ id: 'c' + h.i, text: h.text, align: h.right ? 'right' : null });
		});

		return { columns, rows, toggle, placeholder };
	}

	cell(row, td, i, extra) {
		const id = 'c' + i, add = (key, text, value) => {
			if (!extra[i].some((x) => x.id == key))
				extra[i].push({ id: key, text });

			const c = row.cells[key];

			row.cells[key] = { t: c ? c.t + ', ' + value : value };
		};

		/* network interface box: name, zone, device */
		const box = $('.ifacebox', td);

		if (box && $('.ifacebox-head', box)) {
			const h = $('.ifacebox-head', box), body = $('.ifacebox-body', box), zone = zoneName(h.title || '');
			const img = body && $('img', body);

			add('name', tr('Name'), textOf(h));
			row.cells.name.icon = /wifi|wireless/.test(img?.src || '') ? 'wifi' : /bridge/.test(img?.src || '') ? 'brdg' : /tunnel|vpn/.test(img?.src || '') ? 'tun' : 'eth';
			row.cells.name.icls = /disabled/.test(img?.src || '') ? 'fade' : /bridge/.test(img?.src || '') ? 'green' : 'cyan';

			if (zone || h.title)
				add('zone', tr('Zone'), zone);

			const dev = body && ($('small', body) ? textOf($('small', body)) : textOf(body));

			if (dev)
				add('device', tr('Device'), dev);

			return;
		}

		/* item list: every "Label: value" pair becomes its own column */
		const labels = $$('strong', td).filter((s) => !s.closest('.cbi-tooltip') && /:\s*$/.test(s.textContent) && s.parentNode.matches('span, div, td, p'));

		if (labels.length) {
			const used = new Set();

			labels.forEach((s) => {
				const p = s.parentNode, name = s.textContent.replace(/:\s*$/, '').trim();

				used.add(p);
				add(id + ':' + name, name, textOf(p).slice(textOf(s).length).trim());
			});

			return;
		}

		const bar = $('.cbi-progressbar', td);

		if (bar) {
			row.cells[id] = { t: bar.title || bar.getAttribute('title') || '', pct: parseFloat(bar.firstElementChild?.style.width) || 0 };

			return;
		}

		const cb = $$('input[type="checkbox"]', td);

		if (cb.length == 1 && !textOf(td)) {
			row.cells[id] = { t: cb[0].checked ? tr('yes') : tr('no'), box: cb[0].checked, toggle: () => cb[0].click(), sig: cb[0].checked + ':' + cb[0].disabled, w: 20 };

			return;
		}

		const t = textOf(td), tip = $$('.cbi-tooltip', td).map(tipText).join('\n') || td.dataset.tooltip || $('[data-tooltip]', td)?.dataset.tooltip || $('[title]', td)?.title || td.title;
		const cell = { t, title: tip && tip != t ? tip : null, k: td.dataset.value || $('[data-value]', td)?.dataset.value };

		if (!$(EDITABLE, td) && $('img, svg, .zonebadge, .ifacebadge, a[href], .label, em, ins, del', td)) {
			const wrap = td.children.length == 1 && td.childNodes.length == 1 && !td.firstElementChild.matches('a, img, svg, .zonebadge, .ifacebadge, .label') ? td.firstElementChild : td;

			cell.n = [].filter.call(wrap.childNodes, (n) => !(n.nodeType == 1 && n.matches('button, .btn'))).map((n) => {
				const c = n.cloneNode(true);

				/* table rows are a single line */
				c.querySelectorAll?.('.cbi-tooltip, button, .btn').forEach((x) => x.remove());
				c.querySelectorAll?.('br').forEach((x) => x.replaceWith(' '));

				return c.nodeName == 'BR' ? document.createTextNode(' ') : c;
			});
			cell.sig = wrap.innerHTML;
			cell.w = measureWidth(wrap, t);
		}

		row.cells[id] = cell;
	}

	/* everything but Edit and Remove becomes an action of the selected rows */
	actions(rows) {
		const all = new Map(), label = (b) => (textOf2(b) || b.title || b.value || '').trim();

		this.table?.rows.forEach((r) => r.buttons.forEach((b) => label(b) && all.set(label(b), [])));
		rows.forEach((r) => r.buttons.forEach((b) => label(b) && !b.disabled && all.get(label(b))?.push(b)));

		const list = [];

		if (this.table?.rows.some((r) => r.edit))
			list.push({ text: textOf2(rows[0]?.edit || this.table.rows.find((r) => r.edit).edit) || tr('Edit'), enabled: rows.length == 1 && !!rows[0].edit, click: () => rows[0].edit.click() });

		all.forEach((btns, text) => list.push({ text, enabled: btns.length > 0, click: () => btns.forEach((b) => b.click()) }));

		return list;
	}

	async remove(rows) {
		for (const r of rows) {
			const b = r.remove;

			b.click();

			for (let i = 0; i < 100 && b.disabled; i++)
				await new Promise((ok) => setTimeout(ok, 50));
		}
	}

	move(rows, target, after) {
		const sec = this.inst, cfg = sec.uciconfig ?? sec.map.config;
		let ref = target.src, side = after;

		rows.forEach((r) => {
			sec.map.data.move(cfg, r.src.dataset.sid, ref.dataset.sid, side);
			ref.parentNode.insertBefore(r.src, side ? ref.nextSibling : ref);
			ref = r.src;
			side = true;
		});

		dirty = true;
		this.later();
	}
}

const textOf2 = (b) => b ? b.textContent.replace(/\s+/g, ' ').trim() : '';
const ruler = tbl.ruler;

function measureWidth(node, text) {
	const cs = getComputedStyle(document.body);

	ruler.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;

	return tbl.textWidth(text) + $$('.zonebadge, .ifacebadge, .label', node).length * 18 + $$('img, svg', node).length * 18;
}

/* --------------------------------------------------------- forms and buttons */

/* Reset | Save | Save & Apply -> Cancel | Apply | OK */
function actions(bar) {
	const apply = $('.cbi-button-apply', bar) || $('.cbi-button-save', bar);

	if (!apply || $(':scope > .wb-acts', bar))
		return;

	bar.querySelectorAll('.cbi-button-apply, .cbi-button-save, .cbi-button-reset').forEach((b) => b.classList.add('wb-src'));

	const go = async (close) => {
		apply.click();

		/* the page validates and stages first, errors keep the window open */
		for (let i = 0; i < 60; i++) {
			await new Promise((ok) => setTimeout(ok, 100));

			if ($('.cbi-input-invalid', $('#view')) || document.body.classList.contains('modal-overlay-active'))
				return;

			if (i > 3 && !applying && !apply.classList.contains('spinning') && !apply.disabled)
				break;
		}

		if (close)
			host.close();
	};

	bar.appendChild(E('span', { 'class': 'wb-acts' }, [
		wb.btn({ text: tr('Cancel'), cls: 'w64', click: () => host.close() }),
		wb.btn({ text: tr('Apply'), cls: 'w64', click: () => go(false) }),
		wb.btn({ text: tr('OK'), cls: 'w64', click: () => go(true) })
	]));
}

const visible = (n) => !!n && n.getClientRects().length > 0;

/* explanations move into the tooltip of the label and into the help button of the window */
function quiet() {
	$$('#view .cbi-value, .modal .cbi-value').forEach((v) => {
		const t = $(':scope > .cbi-value-title', v), d = $('.cbi-value-description', v);

		if (!t || !d || t.dataset.help || d.closest('.cbi-value') !== v || $('a[href], button, .btn, input', d))
			return;

		const text = flat(d);

		if (!text)
			return;

		t.dataset.help = '1';
		d.classList.add('wb-src');
		wb.tip(t, () => [ E('b', {}, [ flat(t) + ':' ]), text ]);
	});

	$$('.modal .button-row > button, .modal .button-row > .btn').forEach((b) => {
		const m = { [_('Dismiss')]: 'Cancel', [_('Save')]: 'OK' }[flat(b)];

		if (m && document.body.classList.contains('wb-obj'))
			b.textContent = tr(m);
	});

	/* the first heading of a page needs no separator above it */
	const first = $$('#view h3, #view legend').find(visible);

	$$('.wb-first').forEach((n) => n !== first && n.classList.remove('wb-first'));
	first?.classList.toggle('wb-first', !$$('#view .cbi-value, #view .wbt, #view .table, #view .cbi-tabmenu').some((n) => visible(n) && (n.compareDocumentPosition(first) & 4)));

	const texts = [];

	$$('#view .cbi-map-descr, #view .cbi-section-descr, #view .cbi-tab-descr, #view .cbi-page-descr').forEach((d) => {
		if (d.closest('.wbt') || $('button, .btn, input, select, pre, .alert-message, .spinning, img, svg', d))
			return;

		const text = flat(d);

		d.classList.add('wb-src');

		if (text && !texts.includes(text))
			texts.push(text);
	});

	const sig = texts.join('|');

	if (sig != quiet.sig) {
		quiet.sig = sig;
		host.help(texts);
	}

	$$('#view .cbi-page-actions').forEach(actions);
}

/* ------------------------------------------------------------ page analysis */

/* a page that is essentially one table lets that table fill the window */
function chain() {
	const view = $('#view'), main = $('#maincontent');

	$$('.wb-chain').forEach((n) => n.classList.remove('wb-chain'));
	$$('.wbt.luci.fill').forEach((n) => n.classList.remove('fill'));

	if (!view)
		return;

	const hosts = $$('.wbt.luci', view).filter(visible);
	const logs = $$('textarea[readonly], textarea', view).filter((t) => visible(t) && +t.getAttribute('rows') > 8 || /syslog|dmesg/.test(t.id));
	const other = $$('.cbi-section, .cbi-value, .table', view).filter((n) => visible(n) && !hosts.some((h) => n.contains(h) || h.contains(n)) && !logs.some((l) => n.contains(l)));
	const el = hosts.length == 1 && !logs.length ? hosts[0] : logs.length == 1 && !hosts.length ? logs[0] : null;

	if (!el || other.length)
		return;

	if (el === hosts[0])
		el.classList.add('fill');

	for (let n = el; n && n !== main; n = n.parentNode)
		if (n !== el || el !== hosts[0])
			n.classList.add('wb-chain');

	main.classList.add('wb-chain');
	mirrors.forEach((m) => { m.table.layoutBar(); m.table.paint(); });
}

let scanTimer = null, settled = null;

function scan() {
	scanTimer = null;

	mirrors.forEach((m, src) => { if (!src.isConnected) { m.obs.disconnect(); m.table.destroy(); mirrors.delete(src); } });

	$$('#view .table, #modal_overlay .table').forEach((t) => {
		if (mirrors.has(t) || t.closest('.wbt, .cbi-dropdown') || t.closest('.table .table') || !Mirror.usable(t))
			return;

		try {
			mirrors.set(t, new Mirror(t, t.closest('.cbi-section')));
		}
		catch (e) {
			console.error('winbox: table', e);
			t.classList.remove('wb-src');
		}
	});

	/* tables without a header: "label | value" rows read as a form, "label: | value" runs as pairs */
	$$('#view .table:not(.wb-src), .modal .table:not(.wb-src)').forEach((t) => {
		if ($('.th', t) && Mirror.head(t))
			return;

		const rows = $$('.tr', t).filter((r) => r.closest('.table') === t);
		const n = Math.max(0, ...rows.map((r) => r.children.length));
		const plain = rows.every((r) => !r.children[0] || !$('input, select, textarea, button, .btn, .cbi-dropdown', r.children[0]));

		t.classList.toggle('wb-kv', n > 0 && n <= 2 && plain);
		t.classList.toggle('wb-pairs', n > 2 && n % 2 == 0 && plain && rows.every((r) => [].every.call(r.children, (c, i) => i % 2 || /:\s*$/.test(c.textContent))));
	});

	$$('.cbi-progressbar').forEach((b) => {
		const w = b.firstElementChild?.style.width;

		if (w && b.firstElementChild.style.getPropertyValue('--p') != w)
			b.firstElementChild.style.setProperty('--p', w);
	});

	/* one label column per map, as wide as its widest label */
	$$('#view .cbi-map, .modal > .cbi-map').forEach((m) => {
		const cs = getComputedStyle(document.body);
		let w = 0;

		ruler.font = '550 ' + cs.fontSize + ' ' + cs.fontFamily;
		$$('.cbi-value > .cbi-value-title', m).forEach((l) => { w = Math.max(w, ruler.measureText(flat(l)).width); });

		if (w)
			m.style.setProperty('--lw', 'min(%dpx, 42%%)'.format(Math.ceil(w * 1.03) + 2));
	});

	/* headings that only repeat the window or tab title */
	const titles = [ host.title(), host.tab?.() ].concat($$('li.cbi-tab').map((l) => l.textContent)).map((x) => (x || '').trim());

	$$('#view h2, #view .cbi-section > h3, .modal .cbi-section > h3').forEach((h) => h.classList.toggle('wb-dup', titles.includes(h.textContent.trim())));

	$$('#view input[type="password"], .modal input[type="password"]').forEach((i) => { i.dataset.wbPw = '1'; });
	$$('#view input[data-wb-pw], .modal input[data-wb-pw]').forEach((i) => { i.type = wb.settings.hidePasswords ? 'password' : 'text'; });

	quiet();
	chain();
	clearTimeout(settled);
	settled = setTimeout(ready, 90);
}

const queue = () => { scanTimer = scanTimer || requestAnimationFrame(scan); };

/* report the natural size once the view has rendered */
function ready() {
	const view = $('#view');

	if (readySent || !view || $(':scope > .spinning', view) || !view.children.length)
		return;

	readySent = true;

	const f = wb.settings.uiSize / 12, main = $('#maincontent'), fill = $('.wbt.luci.fill', view);
	const imp = [];
	let w = 620 * f, h;

	$$('ul.cbi-tabmenu', view).filter(visible).slice(0, 1).forEach((u) => { w = Math.max(w, [].reduce.call(u.children, (a, li) => a + (visible(li) ? li.firstElementChild.scrollWidth + 1 : 0), 34 * f)); });
	mirrors.forEach((m) => { if (visible(m.table.el)) imp.push(m.table.implicit()); });
	imp.forEach((i) => { w = Math.max(w, i.w + (fill ? 0 : 50 * f)); });

	if (fill) {
		w = Math.max(400 * f, imp[0].w, w > 620 * f && !imp.some((i) => i.w == w) ? w : 0);
		h = imp[0].h + [].reduce.call($$('.cbi-map-descr, .cbi-section-descr, .cbi-page-actions, .cbi-tabmenu, .alert-message', main), (a, n) => a + (visible(n) ? n.offsetHeight + 4 : 0), 0);
	}
	else {
		h = main.scrollHeight;
	}

	host.ready({ w, h });
}

new MutationObserver((list) => {
	if (list.some((m) => !m.target.closest?.('.wbt, .wbpop, .wbmenu, .wbtip') && [].some.call(m.addedNodes, (n) => n.nodeType == 1) || [].some.call(m.removedNodes, (n) => n.nodeType == 1)))
		queue();
}).observe($('#view') || document.body, { childList: true, subtree: true });

new MutationObserver(queue).observe($('#modal_overlay') || document.body, { childList: true, subtree: true });

document.addEventListener('cbi-tab-active', queue, true);
document.fonts?.ready.then(queue);
window.addEventListener('resize', () => { objWin?.layout(); updateClip(); });

/* ------------------------------------------------------------------- input */

const values = new WeakMap();
const dropValue = (sb) => $$('input[type="hidden"]', sb).map((i) => i.value).join('\n');

document.addEventListener('focusin', (ev) => {
	const sb = ev.target.closest?.('.cbi-dropdown');

	if (sb && !values.has(sb))
		values.set(sb, dropValue(sb));
}, true);

const markChanged = (ev) => {
	const v = ev.target.closest?.('.cbi-value'), sb = ev.target.closest?.('.cbi-dropdown');

	/* closing a list without picking something else is not a change */
	if (sb && ev.type == 'cbi-dropdown-change' && values.get(sb) === dropValue(sb))
		return;

	if (v && !ev.target.closest('.wbt')) {
		v.classList.add('wb-changed');

		if (!ev.target.closest('.modal'))
			dirty = true;
	}
};

document.addEventListener('input', markChanged, true);
document.addEventListener('change', markChanged, true);
document.addEventListener('cbi-dropdown-change', markChanged, true);
document.addEventListener('cbi-dynlist-change', markChanged, true);
document.addEventListener('uci-loaded', () => { dirty = false; });

window.WB.isDirty = () => dirty && !!$('.wb-changed');

document.addEventListener('pointerdown', (ev) => {
	host.raise();

	if (objWin)
		focusObject(!!ev.target.closest('#modal_overlay, .cbi-dropdown[open]'));
}, true);

document.addEventListener('click', (ev) => {
	const a = ev.target.closest?.('a[href]');

	if (!a || ev.defaultPrevented || ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey || (a.target && a.target != '_self') || a.hasAttribute('download'))
		return;

	const u = new URL(a.href, location.href), base = L.env.scriptname + '/';

	if (u.origin == location.origin && u.pathname.startsWith(base) && u.pathname != location.pathname && !/\/(logout|translations)/.test(u.pathname)) {
		if (host.open(u.pathname.slice(base.length) + u.search))
			ev.preventDefault();
	}
	else if (u.origin != location.origin && /^https?:/.test(u.protocol)) {
		ev.preventDefault();
		window.open(u.href, '_blank', 'noopener');
	}
});

/* what Escape is meant for is decided before LuCI's own handlers close it: one layer per key press */
let escLayer = null;

window.addEventListener('keydown', (ev) => {
	escLayer = $('.cbi-dropdown[open]') ? 'list' : document.body.classList.contains('modal-overlay-active') ? 'dialog' : null;
}, true);

document.addEventListener('keydown', (ev) => {
	if (ev.defaultPrevented)
		return;

	if (ev.key == 'Escape' && escLayer) {
		if (escLayer == 'dialog' && objWin && !ev.target.closest('#modal_overlay'))
			closeObject();

		return;
	}

	if ((ev.altKey && ev.key.toLowerCase() == 'w' || ev.ctrlKey && ev.key == 'F4') && objWin) {
		ev.preventDefault();

		return closeObject();
	}

	if (ev.key == 'Enter' && objWin && ev.target.closest('.modal') && ev.target.matches('input[type="text"], input[type="password"], input:not([type])') && !ev.target.closest('.cbi-dynlist, .cbi-dropdown, .wbt')) {
		ev.preventDefault();
		ev.target.blur();

		return $('.modal .button-row > .important, .modal .button-row > .cbi-button-positive')?.click();
	}

	if (host.key(ev))
		ev.preventDefault();
});

document.addEventListener('keyup', (ev) => host.keyup?.(ev));

return baseclass.extend({
	__init__() {
		window.WB.setClient(host.client());
		wb.watch(() => $$('#view input[data-wb-pw], .modal input[data-wb-pw]').forEach((i) => { i.type = wb.settings.hidePasswords ? 'password' : 'text'; }));

		ui.menu.load().then(() => {});
		queue();

		/* server rendered pages have no view class */
		setTimeout(() => { if (!readySent && !$('#view > .spinning')) { readySent = true; host.ready({ w: 620, h: $('#maincontent')?.scrollHeight || 400 }); } }, 1500);
	}
});
