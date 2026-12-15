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

let objWin = null, objKey = null, dragging = false, popCount = 0, dirty = false, readySent = false, booted = false;

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [].slice.call((r || document).querySelectorAll(s));
const rootEl = () => $('#view') || $('#maincontent');
const inRoot = (s) => { const r = rootEl(); return r ? $$(s, r) : []; };
const isShown = (el) => !!el && getComputedStyle(el).display != 'none' && getComputedStyle(el).visibility != 'hidden';

function injectLegacySplitCss() {
	if ($('#wbl-cbi-split-css'))
		return;

	const st = E('style', { 'id': 'wbl-cbi-split-css' }, [
		'#wb-client.wbl-cbi-split { flex-direction: row; }',
		'#wb-client.wbl-cbi-split > #maincontent { flex: 1 1 0; min-width: 0; min-height: 0; }',
		'body.wb-obj > #modal_overlay > .modal.wbl-cbi-split { display: grid; grid-template-columns: minmax(0, 1fr) 86px; grid-template-rows: 21px minmax(0, 1fr); }',
		'body.wb-obj > #modal_overlay > .modal.wbl-cbi-split > h4:first-child { grid-column: 1 / -1; grid-row: 1; }',
		'body.wb-obj > #modal_overlay > .modal.wbl-cbi-split > :not(h4):not(.wbl-act-col):not(.rz):not(.wb-src) { grid-column: 1; min-width: 0; min-height: 0; overflow: auto; }',
		'body.wb-obj > #modal_overlay > .modal.wbl-cbi-split > .wbl-act-col { grid-column: 2; grid-row: 2; min-height: 0; }',
		'.wbl-act-col { flex: none; width: 86px; min-width: 86px; border-left: 1px solid #A0A0A0; box-shadow: inset 1px 0 0 #FFFFFF; background: #F0F0F0; overflow-y: auto; padding: 6px 5px; display: flex; flex-direction: column; gap: 3px; }',
		'.wbl-act-col > .wbb { display: flex; width: 100%; min-width: 0; height: 22px; min-height: 22px; justify-content: center; padding: 0 5px; }',
		'.wbl-act-col > .hl { height: 2px; border-top: 1px solid #A0A0A0; border-bottom: 1px solid #FFFFFF; margin: 2px 0; flex: none; }'
	].join('\n'));

	(document.head || document.documentElement).prepend(st);
}

function syncTheme() {
	root.setAttribute('data-theme', root.getAttribute('data-darkmode') == 'true' ? 'dark' : 'light');
}

syncTheme();

/* ----------------------------------------------------------------- regions */

function updateClip() {
	const generic = document.body.classList.contains('modal-overlay-active') && !document.body.classList.contains('wb-obj');
	const extOverlay = document.body.classList.contains('dialog-format-active') ||
		isShown($('#tasks_detail_container:not([hidden])')) ||
		isShown($('.quickinstalled-dialog'));
	const open = dragging || popCount > 0 || generic || extOverlay || $('.cbi-dropdown[open]') || $('.wbov');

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

function modalLegacyActions(dlg) {
	if (!wb.legacy)
		return;

	$(':scope > .wbl-act-col', dlg)?.remove();
	dlg.style.gridTemplateRows = '';

	const btnRow = $(':scope > .button-row, :scope > .right:last-of-type', dlg);

	if (!btnRow)
		return;

	const okSrc = $('.cbi-button-positive, .cbi-button-save, .important', btnRow);
	const applySrc = $('.cbi-button-apply', btnRow);
	const resetSrc = $('.cbi-button-reset', btnRow);
	const allBtns = $$('button, .btn', btnRow);
	const cancelSrc = allBtns.find((b) => b !== okSrc && b !== applySrc && b !== resetSrc);

	if (!okSrc && !applySrc && !cancelSrc)
		return;

	const extraBtns = allBtns.filter((b) => ![ okSrc, applySrc, resetSrc, cancelSrc ].includes(b) && b.style.display != 'none');

	btnRow.classList.add('wb-src');
	dlg.classList.add('wbl-cbi-split');

	const colBtns = [
		wb.btn({ text: tr('OK'), cls: 'def accent', click: () => (okSrc || applySrc)?.click() }),
		wb.btn({ text: tr('Cancel'), click: () => cancelSrc ? cancelSrc.click() : closeObject() }),
		wb.btn({ text: tr('Apply'), click: () => (applySrc || okSrc)?.click() })
	];

	if (resetSrc && resetSrc.style.display != 'none')
		colBtns.push(E('div', { 'class': 'hl' }), wb.btn({ text: tr('Reset'), click: () => resetSrc.click() }));

	if (extraBtns.length) {
		colBtns.push(E('div', { 'class': 'hl' }));
		extraBtns.forEach((eb) => {
			colBtns.push(wb.btn({ text: (eb.textContent || '').trim() || tr('Action'), click: () => eb.click() }));
		});
	}

	const col = E('div', { 'class': 'wbl-act-col' }, colBtns);
	const contentNodes = $$(':scope > :not(h4):not(.rz):not(.wb-src)', dlg);

	if (contentNodes.length > 1) {
		dlg.style.gridTemplateRows = '21px ' + 'auto '.repeat(contentNodes.length - 1) + 'minmax(0, 1fr)';
		col.style.gridRow = '2 / ' + (contentNodes.length + 2);
	}

	dlg.appendChild(col);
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
	modalLegacyActions(dlg);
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
		const splitW = dlg.classList.contains('wbl-cbi-split') ? 86 : 0;
		const actCol = $(':scope > .wbl-act-col', dlg);

		dlg.style.width = Math.min(innerWidth - 40, 600 * wb.settings.uiSize / 12 + splitW) + 'px';

		const map = $(':scope > .cbi-map', dlg);
		const rest = $$(':scope > h4, :scope > .button-row:not(.wb-src), :scope > .right:not(.wb-src)', dlg).reduce((h, n) => h + n.offsetHeight, 2);
		const inner = map ? map.scrollHeight : $$(':scope > :not(h4):not(.rz):not(.button-row):not(.wbl-act-col):not(.wb-src)', dlg).reduce((h, n) => h + n.offsetHeight, 0);
		const colH = actCol ? actCol.scrollHeight + 28 : 0;

		objWin.m.w = dlg.offsetWidth;
		objWin.m.h = Math.min(innerHeight - 24, Math.max(240, colH, rest + inner + 4));
	}

	objWin.layout();
	syncDirty();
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
const changes = ui.changes && Object.getPrototypeOf(ui.changes);
const setIndicator = changes?.setIndicator;
let staged = null, applying = null;

const applyNow = () => applying = applying || host.apply().then(() => {
	applying = null;
	staged = 0;
	dirty = false;
	$$('.wb-changed').forEach((n) => n.classList.remove('wb-changed'));
	syncDirty();
	document.dispatchEvent(new CustomEvent('uci-applied'));
});

if (changes && setIndicator) {
	changes.setIndicator = function(n) {
		const more = staged != null && n > staged;

		staged = n;
		setIndicator.call(this, n);
		syncDirty();

		/* the first report only tells what was there before */
		more ? applyNow() : host.indicator(n);
	};

	changes.apply = applyNow;
}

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
	let needClip = false;

	list.forEach((m) => {
		if (m.attributeName == 'open') {
			needClip = true;

			if (!m.target.hasAttribute('open')) {
				const ul = $('ul', m.target);

				[ 'position', 'left', 'right', 'minWidth' ].forEach((p) => ul && (ul.style[p] = ''));
			}
			else if (m.target.matches('.cbi-dropdown')) {
				if (booted)
					replaceIfaceIcons(m.target);
				requestAnimationFrame(() => requestAnimationFrame(() => placeDropdown(m.target)));
			}
		}
		else if (m.target.id == 'tasks_detail_container' || m.target.classList?.contains('quickinstalled-dialog')) {
			needClip = true;
		}
	});

	if (needClip)
		updateClip();
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: [ 'open', 'hidden' ] });

new MutationObserver(updateClip).observe(document.body, { childList: true, attributes: true, attributeFilter: [ 'class' ] });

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
					opts.add.click = () => { b.click(); dirty = true; syncDirty(); };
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
			opts.onToggle = (rows, on) => {
				rows.forEach((r) => {
					const box = r.toggle;

					if (box && box.checked != (m.toggle.inverse ? !on : on))
						box.click();
				});
				dirty = true;
				syncDirty();
			};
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
		if (src.matches('.nft-rules'))
			return false;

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

		dirty = true;
		syncDirty();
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
		syncDirty();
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

const actBars = [];
const isFormDirty = () => dirty || (staged != null && staged > 0) || !!inRoot('.wb-changed').length;

function syncDirty() {
	const d = isFormDirty();

	for (let i = actBars.length - 1; i >= 0; i--) {
		const entry = actBars[i];

		if (!entry.bar.isConnected) {
			actBars.splice(i, 1);
			continue;
		}

		if (!wb.legacy) {
			entry.applyBtn.disabled = !d;
			entry.applyBtn.classList.toggle('accent', d);
			entry.okBtn.classList.toggle('accent', d);
		}
	}

	if (!wb.legacy && objWin) {
		const md = !!$('.modal .wb-changed');

		$$('.modal .button-row > .cbi-button-positive, .modal .button-row > .important, .modal .right > .cbi-button-positive, .modal .right > .important').forEach((b) => {
			b.classList.toggle('accent', md);
		});
	}
}

async function triggerApply(apply, close) {
	if (apply && !apply.disabled) {
		apply.click();

		/* the page validates and stages first, errors keep the window open */
		for (let i = 0; i < 60; i++) {
			await new Promise((ok) => setTimeout(ok, 100));

			if ($('.cbi-input-invalid', rootEl()) || document.body.classList.contains('modal-overlay-active'))
				return;

			if (i > 3 && !applying && !apply.classList.contains('spinning') && !apply.disabled)
				break;
		}
	}

	if (close)
		host.close();
}

function eligibleActionBar(bar) {
	if (bar.closest('form[name="cbi"]') || (bar.closest('form') && $('input[type="submit"], button[type="submit"]', bar)))
		return false;

	return !!($('.cbi-button-apply', bar) || $('.cbi-button-save', bar));
}

function syncLegacyPageActions() {
	const client = $('#wb-client');
	const bars = inRoot('.cbi-page-actions').filter(eligibleActionBar);
	const activeBar = bars.find((b) => !b.closest('[data-tab-title]:not([data-tab-active="true"])')) || bars[0];

	if (!client) {
		bars.forEach(actions);

		return;
	}

	if (!activeBar) {
		client.classList.remove('wbl-cbi-split');
		$(':scope > .wbl-act-col', client)?.remove();

		return;
	}

	bars.forEach((b) => b.classList.add('wb-src'));
	client.classList.add('wbl-cbi-split');

	const resetBtn = $('.cbi-button-reset', activeBar);
	const hasReset = !!(resetBtn && resetBtn.style.display != 'none');
	const sig = hasReset ? 'reset' : 'std';
	let col = $(':scope > .wbl-act-col', client);

	if (col && col.dataset.sig == sig)
		return;

	col?.remove();

	const getCurBar = () => {
		const curBars = inRoot('.cbi-page-actions').filter(eligibleActionBar);

		return curBars.find((b) => !b.closest('[data-tab-title]:not([data-tab-active="true"])')) || curBars[0];
	};
	const run = (close) => {
		const b = getCurBar();
		const apply = b && ($('.cbi-button-apply', b) || $('.cbi-button-save', b));

		return triggerApply(apply, close);
	};

	const colBtns = [
		wb.btn({ text: tr('OK'), cls: 'def accent', click: () => run(true) }),
		wb.btn({ text: tr('Cancel'), click: () => host.close() }),
		wb.btn({ text: tr('Apply'), click: () => run(false) })
	];

	if (hasReset)
		colBtns.push(E('div', { 'class': 'hl' }), wb.btn({ text: tr('Reset'), click: () => $('.cbi-button-reset', getCurBar())?.click() }));

	col = E('div', { 'class': 'wbl-act-col', 'data-sig': sig }, colBtns);
	client.appendChild(col);
}

/* Reset | Save | Save & Apply -> Cancel | Apply | OK */
function actions(bar) {
	/* keep native Lua CBI <form name="cbi"> submit/reset buttons intact */
	if (!eligibleActionBar(bar))
		return;

	const apply = $('.cbi-button-apply', bar) || $('.cbi-button-save', bar);

	if (!apply || $(':scope > .wb-acts', bar))
		return;

	bar.querySelectorAll('.cbi-button-apply, .cbi-button-save, .cbi-button-reset').forEach((b) => b.classList.add('wb-src'));

	const cancelBtn = wb.btn({ text: tr('Cancel'), cls: 'w64', click: () => host.close() });
	const applyBtn = wb.btn({ text: tr('Apply'), cls: 'w64', click: () => triggerApply(apply, false) });
	const okBtn = wb.btn({ text: tr('OK'), cls: 'w64', click: () => triggerApply(apply, true) });

	bar.appendChild(E('span', { 'class': 'wb-acts' }, [ cancelBtn, applyBtn, okBtn ]));
	actBars.push({ bar, applyBtn, okBtn });
	syncDirty();
}

const visible = (n) => {
	if (!n)
		return false;

	if ('offsetWidth' in n) {
		if (!(n.offsetWidth > 0 && n.offsetHeight > 0))
			return false;
	}
	else {
		const r = n.getBoundingClientRect();

		if (!(r.width > 0 && r.height > 0))
			return false;
	}

	return getComputedStyle(n).visibility != 'hidden';
};

/* Crisp vector icons for LuCI .ifacebadge Tango icons */
const IFACE_ICONS = {
	bridge: 'brdg', ethernet: 'eth', wifi: 'wifi', vlan: 'vlan',
	switch: 'sw', tunnel: 'tun', wireguard: 'wg', alias: 'link'
};
const IFACE_ICON_RE = /\/icons\/(bridge|ethernet|wifi|vlan|switch|tunnel|wireguard|alias)(_disabled)?\.(?:svg|png)(?:[?#].*)?$/i;

function replaceIfaceIcons(scope) {
	$$('.ifacebadge img', scope || document).forEach((img) => {
		const src = img.getAttribute('src') || img.src || '';
		const m = IFACE_ICON_RE.exec(src);

		if (!m)
			return;

		const kind = IFACE_ICONS[m[1].toLowerCase()];
		const dis = !!m[2];
		const svg = wb.icon(kind, dis ? 's12 fade' : 's12');

		svg.classList.add('s12');
		if (dis) {
			svg.classList.add('fade');
			if (wb.legacy)
				svg.style.opacity = '0.45';
		}

		const title = img.getAttribute('title') || img.getAttribute('alt') || '';

		if (title) {
			svg.setAttribute('title', title);
			svg.setAttribute('aria-label', title);
			svg.removeAttribute('aria-hidden');

			const badge = img.closest('.ifacebadge');

			if (badge && !badge.getAttribute('title'))
				badge.setAttribute('title', title);
		}

		img.replaceWith(svg);
	});
}

/* Responsive viewBox scaling for LuCI spectrum & realtime SVG graphs */
const svgState = new WeakMap();
const svgObserved = new WeakSet();

function syncSvg(svg) {
	if (!svg || !svg.isConnected || !visible(svg))
		return;

	let st = svgState.get(svg);
	const r = svg.getBoundingClientRect();

	if (!st) {
		if (svg.hasAttribute('viewBox') || !svg.children.length)
			return;

		const attrW = svg.getAttribute('width'), attrH = svg.getAttribute('height');
		const drawnW = (attrW && !/%/.test(attrW) && parseFloat(attrW) > 0) ? Math.round(parseFloat(attrW)) : Math.round(r.width);
		const drawnH = (attrH && !/%/.test(attrH) && parseFloat(attrH) > 0) ? Math.round(parseFloat(attrH)) : Math.round(r.height);

		if (!(drawnW > 0 && drawnH > 0))
			return;

		st = { w: drawnW, h: drawnH };
		svgState.set(svg, st);
		svg.setAttribute('viewBox', '0 0 %d %d'.format(st.w, st.h));
		svg.setAttribute('preserveAspectRatio', 'none');
		svg.setAttribute('width', '100%');
		svg.setAttribute('height', '100%');

		if (svg.style.width && !/%$/.test(svg.style.width))
			svg.style.width = '100%';
	}

	const curW = r.width, curH = r.height;

	if (!(curW > 0 && curH > 0))
		return;

	try {
		const bb = svg.getBBox();

		if (bb && curW > st.w + 4 && bb.x + bb.width > st.w + 4 && curW >= bb.x + bb.width - 4) {
			st.w = Math.round(curW);
			st.h = Math.round(curH);
			svg.setAttribute('viewBox', '0 0 %d %d'.format(st.w, st.h));
		}
	}
	catch (e) {}

	const invX = (st.w / curW) * (curH / st.h);
	const unit = Math.abs(invX - 1) < 0.005;

	svg.querySelectorAll('text').forEach((t) => {
		if (t.dataset.wbOrigTf === undefined)
			t.dataset.wbOrigTf = t.getAttribute('transform') || '';

		const orig = t.dataset.wbOrigTf;

		if (unit) {
			orig ? t.setAttribute('transform', orig) : t.removeAttribute('transform');

			return;
		}

		const rawX = t.getAttribute('x');
		let tx = 0;

		if (rawX != null && rawX !== '') {
			tx = /%$/.test(rawX.trim()) ? (parseFloat(rawX) / 100) * st.w : (parseFloat(rawX) || 0);
		}
		else {
			try { tx = t.getBBox().x; } catch (e) {}
		}

		const comp = 'translate(%s,0) scale(%s,1) translate(%s,0)'.format(tx.toFixed(1), invX.toFixed(4), (-tx).toFixed(1));

		t.setAttribute('transform', orig ? comp + ' ' + orig : comp);
	});
}

const svgRO = new ResizeObserver((entries) => {
	entries.forEach((en) => {
		const t = en.target;

		if (t.localName == 'svg')
			syncSvg(t);
		else
			$$(':scope > svg:not(.ic)', t).forEach(syncSvg);
	});
});

function watchSvgs() {
	$$('#view div[style] > svg:not(.ic), #channel_graph > svg:not(.ic)').forEach((svg) => {
		if (!svgObserved.has(svg)) {
			svgObserved.add(svg);
			svgRO.observe(svg);

			if (svg.parentElement && !svgObserved.has(svg.parentElement)) {
				svgObserved.add(svg.parentElement);
				svgRO.observe(svg.parentElement);
			}
		}

		syncSvg(svg);
	});
}

/* explanations move into the tooltip of the label and into the help button of the window */
function quiet() {
	inRoot('.cbi-value').concat($$('.modal .cbi-value')).forEach((v) => {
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

	$$('.modal .button-row > button, .modal .button-row > .btn, .modal .right > button, .modal .right > .btn').forEach((b) => {
		const m = { [_('Dismiss')]: 'Cancel', [_('Save')]: 'OK' }[flat(b)];

		if (m && document.body.classList.contains('wb-obj'))
			b.textContent = tr(m);
	});

	/* the first heading of a page needs no separator above it */
	const first = inRoot('h3, legend').find((n) => visible(n) && !n.closest('#app'));

	$$('.wb-first').forEach((n) => n !== first && n.classList.remove('wb-first'));
	first?.classList.toggle('wb-first', !inRoot('.cbi-value, .wbt, .table, .cbi-tabmenu').some((n) => visible(n) && (n.compareDocumentPosition(first) & 4)));

	const texts = [];

	inRoot('.cbi-map-descr, .cbi-section-descr, .cbi-tab-descr, .cbi-page-descr').forEach((d) => {
		if (d.closest('.wbt, #app') || $('a[href], button, .btn, input, select, pre, table, .table, iframe, .alert-message, .spinning, img, svg', d))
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

	if (wb.legacy)
		syncLegacyPageActions();
	else
		inRoot('.cbi-page-actions').forEach(actions);

	syncDirty();
}

/* ------------------------------------------------------------ page analysis */

/* a page that is essentially one table, log, terminal iframe, or SPA lets it fill the window */
function chain() {
	const r = rootEl(), main = $('#maincontent');

	$$('.wb-chain').forEach((n) => n.classList.remove('wb-chain'));
	$$('.wbt.luci.fill').forEach((n) => n.classList.remove('fill'));

	if (!r || !main)
		return;

	/* full-height embedded containers: iStore (#maincontent > #app) and ttyd (#view > iframe) */
	const app = $(':scope > #app', main) || (r !== main && $(':scope > #app', r));
	const frame = !app && $(':scope > iframe', r);

	if (app && visible(app)) {
		for (let n = app; n && n !== main; n = n.parentNode)
			n.classList.add('wb-chain');

		main.classList.add('wb-chain');

		return;
	}

	if (frame && visible(frame) && !$$('.cbi-section, .cbi-value, .table', r).some(visible)) {
		for (let n = frame; n && n !== main; n = n.parentNode)
			n.classList.add('wb-chain');

		main.classList.add('wb-chain');

		return;
	}

	const hosts = $$('.wbt.luci', r).filter(visible);
	const logs = $$('textarea[readonly], textarea', r).filter((t) => visible(t) && (+t.getAttribute('rows') > 8 || /syslog|dmesg/.test(t.id)));
	const other = $$('.cbi-section, .cbi-value, .table, #channel_graph, svg:not(.ic), canvas, pre, .cbi-title-section', r).filter((n) => visible(n) && !hosts.some((h) => n.contains(h) || h.contains(n)) && !logs.some((l) => n.contains(l)));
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

function syncPasswords() {
	inRoot('input[data-wb-pw]').concat($$('.modal input[data-wb-pw]')).forEach((i) => {
		i.type = wb.settings.hidePasswords ? 'password' : 'text';
	});
}

function scan() {
	scanTimer = null;

	const r = rootEl();

	mirrors.forEach((m, src) => { if (!src.isConnected) { m.obs.disconnect(); m.table.destroy(); mirrors.delete(src); } });

	replaceIfaceIcons();

	inRoot('.table').concat($$('#modal_overlay .table')).forEach((t) => {
		if (mirrors.has(t) || t.matches('.nft-rules') || t.closest('.wbt, .cbi-dropdown, form[name="cbi"], #app') || t.closest('.table .table') || !Mirror.usable(t))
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
	inRoot('.table:not(.wb-src)').concat($$('.modal .table:not(.wb-src)')).forEach((t) => {
		if (t.closest('#app') || t.matches('.nft-rules') || ($('.th', t) && Mirror.head(t)))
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
	const maps = inRoot('.cbi-map').concat($$('.modal > .cbi-map'));

	(maps.length ? maps : (r && $('.cbi-value > .cbi-value-title', r) ? [ r ] : [])).forEach((m) => {
		const cs = getComputedStyle(document.body);
		let w = 0;

		ruler.font = '550 ' + cs.fontSize + ' ' + cs.fontFamily;
		$$('.cbi-value > .cbi-value-title', m).forEach((l) => { w = Math.max(w, ruler.measureText(flat(l)).width); });

		if (w)
			m.style.setProperty('--lw', 'min(%dpx, 42%%)'.format(Math.ceil(w * 1.03) + 2));
	});

	/* headings that only repeat the window or tab title */
	const titles = [ host.title(), host.tab?.() ].concat($$('li.cbi-tab').map((l) => l.textContent)).map((x) => (x || '').trim());

	inRoot('h2, .cbi-section > h3, .cbi-section > legend').concat($$('.modal .cbi-section > h3')).forEach((h) => {
		if (!h.closest('#app'))
			h.classList.toggle('wb-dup', titles.includes(h.textContent.trim()));
	});

	inRoot('input[type="password"]').concat($$('.modal input[type="password"]')).forEach((i) => { i.dataset.wbPw = '1'; });
	syncPasswords();

	quiet();
	watchSvgs();
	chain();
	updateClip();
	clearTimeout(settled);
	settled = setTimeout(ready, 90);
}

const queue = () => {
	if (!booted)
		return;

	scanTimer = scanTimer || requestAnimationFrame(scan);
};

/* report the natural size once the view has rendered */
function ready() {
	const view = $('#view'), main = $('#maincontent'), r = rootEl();

	if (readySent || !r)
		return;

	if (view) {
		if ($(':scope > .spinning', view) || !view.children.length)
			return;
	}
	else {
		const populated = $(':scope > form[name="cbi"], :scope > #app, :scope > .cbi-map, :scope > iframe', main) ||
			[].some.call(main.children, (c) => !/^(NOSCRIPT|SCRIPT|STYLE)$/.test(c.nodeName) && !c.classList.contains('spinning'));

		if (!populated || $(':scope > .spinning', main))
			return;
	}

	readySent = true;

	const f = wb.settings.uiSize / 12, fill = $('.wbt.luci.fill', r);
	const splitW = $('#wb-client.wbl-cbi-split') ? 86 : 0;
	const imp = [];
	let w = 620 * f, h;

	$$('ul.cbi-tabmenu', r).filter(visible).slice(0, 1).forEach((u) => { w = Math.max(w, [].reduce.call(u.children, (a, li) => a + (visible(li) && li.firstElementChild ? li.firstElementChild.scrollWidth + 1 : 0), 34 * f)); });
	mirrors.forEach((m) => { if (visible(m.table.el)) imp.push(m.table.implicit()); });
	imp.forEach((i) => { w = Math.max(w, i.w + (fill ? 0 : 50 * f)); });

	if (fill && imp[0]) {
		w = Math.max(400 * f, imp[0].w, w > 620 * f && !imp.some((i) => i.w == w) ? w : 0);
		h = imp[0].h + [].reduce.call($$('.cbi-map-descr, .cbi-section-descr, .cbi-page-actions, .cbi-tabmenu, .alert-message', main), (a, n) => a + (visible(n) ? n.offsetHeight + 4 : 0), 0);
	}
	else if ($(':scope > iframe.wb-chain', r) || $(':scope > #app.wb-chain', main) || (r !== main && $(':scope > #app.wb-chain', r))) {
		w = Math.max(w, 820 * f);
		h = Math.max(main.scrollHeight, 520 * f);
	}
	else {
		h = main.scrollHeight;
	}

	host.ready({ w: w + splitW, h });
}

new MutationObserver((list) => {
	if (list.some((m) => !m.target.closest?.('.wbt, .wbpop, .wbmenu, .wbtip') && ([].some.call(m.addedNodes, (n) => n.nodeType == 1) || [].some.call(m.removedNodes, (n) => n.nodeType == 1))))
		queue();
}).observe(rootEl() || document.body, { childList: true, subtree: true });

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
	const t = ev.target;

	if (!t || !t.closest || t.closest('.wbt'))
		return;

	const v = t.closest('.cbi-value'), sb = t.closest('.cbi-dropdown');

	/* closing a list without picking something else is not a change */
	if (sb && ev.type == 'cbi-dropdown-change' && values.get(sb) === dropValue(sb))
		return;

	if (v) {
		v.classList.add('wb-changed');

		if (!t.closest('.modal'))
			dirty = true;

		syncDirty();
	}
	else if (sb || t.matches?.('input, textarea, select') || t.closest('.cbi-dynlist')) {
		if (!t.closest('.modal') && rootEl()?.contains(t)) {
			(sb || t).classList.add('wb-changed');
			dirty = true;
		}
		else if (t.closest('.modal')) {
			(sb || t).classList.add('wb-changed');
		}

		syncDirty();
	}
};

document.addEventListener('input', markChanged, true);
document.addEventListener('change', markChanged, true);
document.addEventListener('cbi-dropdown-change', markChanged, true);
document.addEventListener('cbi-dynlist-change', markChanged, true);
document.addEventListener('uci-loaded', () => { dirty = false; syncDirty(); });
document.addEventListener('uci-applied', () => { dirty = false; syncDirty(); });
document.addEventListener('submit', () => { dirty = false; syncDirty(); }, true);
document.addEventListener('reset', () => { dirty = false; $$('.wb-changed').forEach((n) => n.classList.remove('wb-changed')); syncDirty(); }, true);

window.WB.isDirty = isFormDirty;

document.addEventListener('pointerdown', (ev) => {
	host.raise();

	if (objWin)
		focusObject(!!ev.target.closest('#modal_overlay, .cbi-dropdown[open]'));
}, true);

document.addEventListener('click', (ev) => {
	const a = ev.target.closest?.('a[href]');

	if (!a || ev.defaultPrevented || ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey || (a.target && a.target != '_self') || a.hasAttribute('download'))
		return;

	const u = new URL(a.href, location.href), base = (L.env?.scriptname || '').replace(/\/$/, '') + '/';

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

		return $('.modal .button-row > .important, .modal .button-row > .cbi-button-positive, .modal .right > .important, .modal .right > .cbi-button-positive')?.click();
	}

	if (host.key(ev))
		ev.preventDefault();
});

document.addEventListener('keyup', (ev) => host.keyup?.(ev));

return baseclass.extend({
	async __init__() {
		if (wb.legacy) {
			injectLegacySplitCss();
			await L.require('winbox.icons_legacy').catch(() => {});
		}

		booted = true;
		syncTheme();
		window.WB.setClient(host.client());
		wb.watch(() => { syncTheme(); syncPasswords(); });

		if (ui.menu?.load)
			ui.menu.load().then(() => {});

		queue();

		/* fallback for slow or unusual server-rendered pages */
		setTimeout(() => { if (!readySent && !$('#view > .spinning')) { readySent = true; host.ready({ w: 620 * wb.settings.uiSize / 12 + ($('#wb-client.wbl-cbi-split') ? 86 : 0), h: $('#maincontent')?.scrollHeight || 400 }); } }, 1500);
	}
});
