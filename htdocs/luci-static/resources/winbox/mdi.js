'use strict';
'require baseclass';
'require winbox.wb as wbm';

const wb = wbm.api;
const EDGES = [ 'n', 's', 'w', 'e', 'nw', 'ne', 'se', 'sw' ];

/*
 * One MDI window. The shell uses it for page windows; page frames reuse it around LuCI's own
 * modal element (opts.el) so that edit dialogs become object windows.
 */
class Win {
	constructor(o) {
		this.o = o;
		this.host = o.host;
		this.m = { x: 0, y: 0, w: o.w || 0, h: o.h || 0 };
		this.centered = (o.x == null);
		this.expanded = false;
		this.resizable = o.resizable !== false;
		this.hiddenTabs = new Set();
		this.showAllTabs = true;
		this.build();

		if (o.x != null)
			Object.assign(this.m, { x: o.x, y: o.y });

		if (o.expanded)
			this.expanded = true;
	}

	build() {
		const o = this.o;

		this.titleEl = E('span', { 'class': 'ti' });
		this.gtEl = E('span', { 'class': 'gt', 'hidden': true }, [ '>' ]);
		this.objEl = E('span', { 'class': 'ob', 'hidden': true });
		this.tabsEl = E('div', { 'class': 'wbtabs win', 'hidden': true });
		this.iconEl = wb.legacy ? null : E('span', { 'style': 'display:contents' });
		this.newBtn = !wb.legacy && o.onnew ? wb.btn({ icon: 'newwin', cls: 'flat', title: wb.tr('Open new internal window'), click: () => o.onnew() }) : '';
		this.expIcon = 'max';
		this.expBtn = this.resizable
			? (wb.legacy
				? wb.btn({ cls: 'flat ico wbl-cap-max', title: () => wb.tr(this.expanded ? 'Restore' : 'Expand'), click: () => this.toggle() })
				: wb.btn({ icon: 'max', cls: 'flat', title: () => wb.tr(this.expanded ? 'Restore' : 'Expand'), click: () => this.toggle() }))
			: '';
		this.closeBtn = wb.legacy
			? wb.btn({ cls: 'flat ico wbl-cap-cls', title: wb.tr('Close'), click: () => this.close() })
			: wb.btn({ icon: 'close', cls: 'flat', title: wb.tr('Close'), click: () => this.close() });

		if (wb.legacy) {
			this.expBtn && this.expBtn.setAttribute('aria-label', wb.tr('Expand'));
			this.closeBtn.setAttribute('aria-label', wb.tr('Close'));
		}

		const bar = wb.legacy
			? [ this.titleEl, this.objEl, E('span', { 'class': 'sp' }), this.expBtn, this.closeBtn ]
			: [ this.iconEl, this.titleEl, this.gtEl, this.objEl, this.tabsEl, E('span', { 'class': 'sp' }), this.newBtn, this.expBtn, this.closeBtn ];

		if (o.el) {
			/* wrap an existing dialog: its <h4> becomes the title bar */
			this.el = o.el;
			this.head = o.el.querySelector(':scope > h4');
			this.head.replaceChildren(...bar.filter((n) => n));
			if (wb.legacy)
				this.head.after(this.tabsEl);
		}
		else {
			this.head = E('div', { 'class': 'hd' }, [ E('div', { 'class': 'in' }, bar) ]);
			this.body = E('div', { 'class': 'ct' });
			this.el = E('div', { 'class': 'wbw', 'role': 'dialog' }, wb.legacy ? [ this.head, this.tabsEl, this.body ] : [ this.head, this.body ]);
			this.host.appendChild(this.el);
		}

		if (this.resizable)
			EDGES.forEach((e) => this.el.appendChild(this.grip(e)));

		this.drag();
		this.el.addEventListener('pointerdown', () => o.onfocus?.(), true);
		this.setTitle(o.title, o.icon, o.obj);
	}

	setTitle(title, icon, obj) {
		if (title != null)
			this.titleEl.textContent = title;

		if (icon && this.iconEl)
			this.iconEl.replaceChildren(wb.icon(icon, 'two2'));

		if (wb.legacy) {
			this.gtEl.hidden = true;
			this.objEl.hidden = !obj;
			this.objEl.textContent = obj ? ' - ' + obj : '';
			this.el.setAttribute('aria-label', [ title, obj ].filter(Boolean).join(' - '));
		}
		else {
			this.gtEl.hidden = this.objEl.hidden = !obj;
			this.objEl.textContent = obj || '';
			this.el.setAttribute('aria-label', [ title, obj ].filter(Boolean).join(' > '));
		}
	}

	tabKey(i) {
		const t = this.tabs?.[i];

		return t ? (t.id || t.name || t.path || t.href || String(i)) : String(i);
	}

	/* tabs: [{ text, href }], active index */
	setTabs(tabs, active, onselect, onnew) {
		const hasTabs = !!(tabs && tabs.length > 1);

		this.tabs = tabs;
		this.tab = active;
		this.onselect = onselect;
		this.onnewTab = onnew;
		this.tabsEl.hidden = !hasTabs;
		this.el.classList.toggle('has-tabs', hasTabs);
		this.newBtn && (this.newBtn.hidden = !hasTabs);

		if (!hasTabs) {
			if (this.tabMore) wb.closeAnchor(this.tabMore);
			if (this.tabDrop) wb.closeAnchor(this.tabDrop);
			this.tabMore = null;
			this.tabDrop = null;
			this.tabsEl.style.maxWidth = '';
			this.tabsEl.replaceChildren();
			if (wb.legacy)
				this.o.onlayout?.(this);

			return;
		}

		const tabLinks = tabs.map((t, i) => E('a', {
			'href': t.href, 'class': i == active ? 'on' : '', 'title': t.text,
			'click': (ev) => { if (!ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); this.onselect?.(i); } }
		}, [ t.text ]));

		if (wb.legacy) {
			this.tabDrop = null;
			const more = this.tabMore = this.tabMore || E('button', {
				'type': 'button', 'class': 'drop more', 'hidden': true,
				'style': 'margin-left:auto;width:auto;min-width:18px;padding:0 4px',
				'title': wb.tr('More'),
				'click': () => {
					if (wb.closeAnchor(more))
						return;

					const curTabs = this.tabs || [];
					const pop = wb.popup({ anchor: more, align: 'right', cls: 'list', content: curTabs.map((t, i) =>
						E('div', { 'class': 'itm' + (i == this.tab ? ' sel' : ''), 'click': () => { pop.close(); this.onselect?.(i); } }, [ t.text ])
					) });
				}
			}, [ '...' ]);

			this.tabsEl.replaceChildren(...tabLinks, more);
			this.syncTabsOverflow();
			this.o.onlayout?.(this);

			return;
		}

		this.tabMore = null;
		this._tabFontKey = null;

		const drop = this.tabDrop = this.tabDrop || E('button', { 'type': 'button', 'class': 'drop', 'click': () => {
			if (wb.closeAnchor(drop))
				return;

			const curTabs = this.tabs || [];
			const cbs = [];
			const rows = curTabs.map((t, i) => {
				const key = this.tabKey(i);
				const cb = E('input', { 'type': 'checkbox', 'class': 'wbcb', 'style': 'margin-left:4px' });

				cb.checked = i == this.tab || !this.hiddenTabs.has(key);
				cb.disabled = i == this.tab;
				cb.hidden = this.showAllTabs;
				cb.addEventListener('click', (ev) => ev.stopPropagation());
				cb.addEventListener('change', () => {
					cb.checked ? this.hiddenTabs.delete(key) : this.hiddenTabs.add(key);
					this.syncTabsOverflow();
					pop.place();
				});
				cbs.push(cb);

				const row = E('div', {
					'class': 'itm' + (i == this.tab ? ' sel' : ''),
					'click': () => { pop.close(); this.onselect?.(i); }
				}, [ E('span', { 'style': 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis' }, [ t.text ]) ]);

				if (this.onnewTab)
					row.appendChild(wb.btn({ icon: 'newwin', cls: 'flat', title: wb.tr('Open new internal window'), click: (ev) => { ev.stopPropagation(); pop.close(); this.onnewTab?.(i); } }));

				row.appendChild(cb);

				return row;
			});

			const showAllCb = E('input', { 'type': 'checkbox', 'class': 'wbcb', 'style': 'margin-left:4px' });

			showAllCb.checked = this.showAllTabs;

			const applyShowAll = (v) => {
				this.showAllTabs = !!v;
				showAllCb.checked = this.showAllTabs;
				cbs.forEach((c) => { c.hidden = this.showAllTabs; });
				this.syncTabsOverflow();
				pop.place();
			};

			showAllCb.addEventListener('click', (ev) => ev.stopPropagation());
			showAllCb.addEventListener('change', () => applyShowAll(showAllCb.checked));

			const showAllRow = E('div', {
				'class': 'itm',
				'click': () => applyShowAll(!this.showAllTabs)
			}, [ E('span', { 'style': 'flex:1' }, [ wb.tr('Show All') ]), showAllCb ]);

			const pop = wb.popup({
				anchor: drop, cls: 'list',
				content: [ ...rows, E('div', { 'class': 'hl', 'style': 'margin:4px 6px' }), showAllRow ]
			});
		} }, [ wb.icon('chevs') ]);

		this.tabsEl.replaceChildren(drop, ...tabLinks);
		this.syncTabsOverflow();
	}

	syncTabsOverflow() {
		if (this.tabsEl.hidden)
			return;

		const tabs = [].filter.call(this.tabsEl.children, (n) => n.localName == 'a');

		if (wb.legacy) {
			if (!this.tabMore)
				return;

			if (!tabs.length) {
				this.tabMore.hidden = true;

				return;
			}

			const avail = this.tabsEl.clientWidth - 8;

			if (avail <= 0)
				return;

			this.tabMore.hidden = true;
			tabs.forEach((a) => { a.hidden = false; a.style.flexShrink = '0'; });

			const widths = tabs.map((a) => a.offsetWidth + 1);
			const total = widths.reduce((s, w) => s + w, 0);

			tabs.forEach((a) => { a.style.flexShrink = ''; });

			if (total <= avail)
				return;

			this.tabMore.hidden = false;

			const moreW = this.tabMore.offsetWidth || 20;
			let budget = avail - moreW - 2;

			if (tabs[this.tab])
				budget -= widths[this.tab];

			tabs.forEach((a, i) => {
				if (i === this.tab)
					return;

				if (budget >= widths[i])
					budget -= widths[i];
				else
					a.hidden = true;
			});

			return;
		}

		if (!tabs.length || !this.tabsEl.isConnected)
			return;

		const bar = this.tabsEl.parentElement;

		if (!bar || bar.clientWidth <= 0)
			return;

		const S = wb.settings;
		const fkey = [ S.uiSize, S.spacingSize, S.fontWeight, S.accFontWeightDiff, S.letterSpacing, S.fontName ].join('|');

		if (this._tabFontKey !== fkey || tabs.some((a) => !a._natW)) {
			const oldMax = this.tabsEl.style.maxWidth;

			this.tabsEl.style.maxWidth = 'none';
			tabs.forEach((a) => {
				a.style.display = '';
				a.style.flex = '0 0 auto';
				a.style.minWidth = '';
				a._natW = Math.ceil(a.getBoundingClientRect().width) || a.offsetWidth || 40;
			});
			this.tabsEl.style.maxWidth = oldMax;
			this._tabFontKey = fkey;
		}

		const barCS = getComputedStyle(bar);
		const pad = (parseFloat(barCS.paddingLeft) || 0) + (parseFloat(barCS.paddingRight) || 0);
		const gap = parseFloat(barCS.columnGap || barCS.gap) || 4;
		const marginL = parseFloat(getComputedStyle(this.tabsEl).marginLeft) || 0;
		let used = pad + marginL, itemCnt = 0;

		const visit = (n) => {
			if (!n || n.nodeType != 1 || n.hidden)
				return;

			const cs = getComputedStyle(n);

			if (cs.display == 'none')
				return;

			if (cs.display == 'contents') {
				[].forEach.call(n.children, visit);

				return;
			}

			itemCnt++;
			if (n === this.tabsEl || n.classList.contains('sp'))
				return;

			if (n === this.titleEl)
				used += Math.min(n.scrollWidth || n.offsetWidth, Math.max(48, Math.floor(bar.clientWidth * 0.45)));
			else if (n === this.objEl)
				used += Math.min(n.scrollWidth || n.offsetWidth, Math.max(40, Math.floor(bar.clientWidth * 0.25)));
			else
				used += n.offsetWidth;
		};

		[].forEach.call(bar.children, visit);

		if (itemCnt > 1)
			used += (itemCnt - 1) * gap;

		const avail = Math.floor(bar.clientWidth - used);
		const dropW = this.tabDrop?.offsetWidth || Math.round(S.uiSize + 8);
		const actTab = tabs[this.tab];
		const actW = actTab ? actTab._natW : 0;
		const visInactive = [];
		let inactiveSum = 0;

		tabs.forEach((a, i) => {
			a.classList.remove('round-r');

			if (i === this.tab)
				return;

			if (this.showAllTabs || !this.hiddenTabs.has(this.tabKey(i))) {
				visInactive.push(a);
				inactiveSum += a._natW;
			}
			else {
				a.style.display = 'none';
				a.style.flex = '';
				a.style.minWidth = '';
			}
		});

		const visibleCount = (actTab ? 1 : 0) + visInactive.length;
		const totalGaps = visibleCount;
		const naturalTotal = dropW + actW + inactiveSum + totalGaps;
		const remainingWidth = avail - dropW - actW - totalGaps;

		if (!visInactive.length || (remainingWidth / visInactive.length) <= 18) {
			visInactive.forEach((a) => {
				a.style.display = 'none';
				a.style.flex = '';
				a.style.minWidth = '';
			});

			if (actTab) {
				actTab.style.display = '';
				actTab.style.flex = '0 1 auto';
				actTab.style.minWidth = '0';
				actTab.classList.add('round-r');
			}

			this.tabsEl.style.maxWidth = Math.max(dropW + 24, avail) + 'px';
		}
		else if (naturalTotal <= avail) {
			this.tabsEl.style.maxWidth = '';

			if (actTab) {
				actTab.style.display = '';
				actTab.style.flex = '0 0 auto';
				actTab.style.minWidth = '';
			}

			visInactive.forEach((a) => {
				a.style.display = '';
				a.style.flex = '0 0 auto';
				a.style.minWidth = '';
			});

			const lastVis = tabs.slice().reverse().find((a) => a.style.display != 'none');

			lastVis?.classList.add('round-r');
		}
		else {
			this.tabsEl.style.maxWidth = Math.max(dropW + 1 + actW + visInactive.length * 18, avail) + 'px';

			if (actTab) {
				actTab.style.display = '';
				actTab.style.flex = '0 0 auto';
				actTab.style.minWidth = '';
			}

			visInactive.forEach((a) => {
				a.style.display = '';
				a.style.minWidth = '0';
				a.style.flex = '1 1 auto';
			});

			const lastVis = tabs.slice().reverse().find((a) => a.style.display != 'none');

			lastVis?.classList.add('round-r');
		}
	}

	selectNext(dir) {
		if (!this.tabs || this.tabs.length <= 1)
			return;

		const n = this.tabs.length;
		let idx = this.tab;

		for (let step = 0; step < n; step++) {
			idx = (idx + dir + n) % n;

			if (wb.legacy || this.showAllTabs || !this.hiddenTabs.has(this.tabKey(idx)))
				return this.onselect(idx);
		}
	}

	limits() { return { w: this.host.clientWidth, h: this.host.clientHeight }; }
	minW() { return Math.round((this.o.minW ?? 300) * wb.settings.uiSize / 12); }
	minH() { return Math.round((this.o.minH ?? 200) * wb.settings.uiSize / 12); }

	rect() {
		const l = this.limits(), m = this.m;

		if (this.expanded)
			return { x: 0, y: 0, w: l.w, h: l.h };

		const w = Math.max(Math.min(this.minW() + 2, l.w), Math.min(l.w, m.w || 620));
		const h = Math.max(Math.min(this.minH(), l.h), Math.min(l.h, m.h || 420));

		return {
			x: this.centered ? Math.max(0, Math.round((l.w - w) / 2)) : Math.max(0, Math.min(m.x, l.w - 30)),
			y: this.centered ? Math.max(0, Math.round((l.h - h) / 2)) : Math.max(0, Math.min(m.y, l.h - 30)),
			w, h
		};
	}

	/* area inside title bar and 1px frame, in workspace coordinates */
	client() {
		const r = this.rect(), hh = this.head.offsetHeight + (wb.legacy && !this.tabsEl.hidden ? this.tabsEl.offsetHeight : 0);

		return { x: r.x + 1, y: r.y + hh, w: r.w - 2, h: r.h - hh - 1 };
	}

	layout() {
		const r = this.rect(), s = this.el.style;

		s.left = r.x + 'px';
		s.top = r.y + 'px';
		s.width = r.w + 'px';
		s.height = r.h + 'px';
		this.el.classList.toggle('max', this.expanded);

		if (this.expBtn) {
			if (wb.legacy) {
				this.expBtn.classList.toggle('rest', this.expanded);
				this.expBtn.setAttribute('aria-label', wb.tr(this.expanded ? 'Restore' : 'Expand'));
			}
			else {
				const want = this.expanded ? 'restore' : 'max';

				if (this.expIcon != want) {
					this.expIcon = want;
					this.expBtn.querySelector('.ic')?.replaceWith(wb.icon(want));
				}
			}
		}

		this.syncTabsOverflow();
		this.o.onlayout?.(this);
	}

	fix() {
		/* turn the centred position into explicit coordinates */
		if (this.centered) {
			const r = this.rect();

			this.centered = false;
			this.m.x = r.x;
			this.m.y = r.y;
		}
	}

	/* width the title bar wants without squeezing its tabs */
	headWidth() {
		const bar = this.head.firstElementChild || this.head, old = bar.style.width;
		let oldMax = '';

		if (!wb.legacy && !this.tabsEl.hidden) {
			oldMax = this.tabsEl.style.maxWidth;
			this.tabsEl.style.maxWidth = 'none';
			[].forEach.call(this.tabsEl.children, (n, idx) => {
				if (n.localName == 'a') {
					const i = idx - (this.tabDrop ? 1 : 0);

					if (i === this.tab || this.showAllTabs || !this.hiddenTabs.has(this.tabKey(i))) {
						n.style.display = '';
						n.style.flex = '0 0 auto';
					}
				}
			});
		}

		bar.style.width = 'max-content';

		const w = bar.offsetWidth;

		bar.style.width = old;

		if (!wb.legacy && !this.tabsEl.hidden) {
			this.tabsEl.style.maxWidth = oldMax;
			this.syncTabsOverflow();
		}

		let tw = 0;

		if (wb.legacy && !this.tabsEl.hidden) {
			const to = this.tabsEl.style.width;
			const hidden = [];

			[].forEach.call(this.tabsEl.children, (n) => {
				if (n.localName == 'a' && n.hidden) { hidden.push(n); n.hidden = false; }
			});
			if (this.tabMore)
				this.tabMore.hidden = true;

			this.tabsEl.style.width = 'max-content';
			tw = this.tabsEl.offsetWidth;
			this.tabsEl.style.width = to;
			hidden.forEach((n) => { n.hidden = true; });
			this.syncTabsOverflow();
		}

		return Math.max(w, tw) + 2;
	}

	setSize(w, h) {
		if (w) this.m.w = Math.ceil(w);
		if (h) this.m.h = Math.ceil(h);
		this.layout();
	}

	toggle(v) {
		if (!this.resizable)
			return;

		this.expanded = v ?? !this.expanded;
		this.layout();
		this.o.onchange?.(this);
	}

	focus(on) { this.el.classList.toggle('focus', on); }
	close() { this.o.onclose?.(this); }
	destroy() {
		if (this.tabMore) wb.closeAnchor(this.tabMore);
		if (this.tabDrop) wb.closeAnchor(this.tabDrop);
		this.el.remove();
	}

	drag() {
		let st = null;

		this.head.addEventListener('pointerdown', (ev) => {
			if (ev.button || ev.target.closest('button, a'))
				return;

			const r = this.rect();

			st = { px: ev.clientX, py: ev.clientY, x: r.x, y: r.y, exp: this.expanded, on: false };
			this.head.setPointerCapture(ev.pointerId);
		});

		this.head.addEventListener('pointermove', (ev) => {
			if (!st)
				return;

			if (!st.on) {
				if (Math.abs(ev.clientX - st.px) + Math.abs(ev.clientY - st.py) < 4)
					return;

				st.on = true;

				/* dragging a maximized window restores it under the cursor */
				if (st.exp) {
					const hostR = this.host.getBoundingClientRect();
					const ratio = (ev.clientX - hostR.left) / Math.max(1, hostR.width);

					this.toggle(false);

					const r = this.rect();

					st.x = Math.max(0, Math.round(ev.clientX - hostR.left - r.w * ratio));
					st.y = Math.max(0, Math.round(ev.clientY - hostR.top - 12));
					st.px = ev.clientX;
					st.py = ev.clientY;
				}

				this.centered = false;
				this.o.ondrag?.(true);
			}

			this.m.x = st.x + ev.clientX - st.px;
			this.m.y = st.y + ev.clientY - st.py;
			this.layout();
		});

		const end = () => {
			if (st?.on) {
				const l = this.limits();

				this.m.x = Math.max(0, Math.min(this.m.x, l.w - 30));
				this.m.y = Math.max(0, Math.min(this.m.y, l.h - 30));
				this.o.ondrag?.(false);
				this.layout();
				this.o.onchange?.(this);
			}

			st = null;
		};

		this.head.addEventListener('pointerup', end);
		this.head.addEventListener('pointercancel', end);
		this.head.addEventListener('dblclick', (ev) => {
			if (!ev.target.closest('button, a'))
				this.toggle();
		});
	}

	grip(edge) {
		const el = E('i', { 'class': 'rz ' + edge });
		let st = null;

		el.addEventListener('pointerdown', (ev) => {
			if (ev.button)
				return;

			this.fix();
			st = { x: ev.clientX, y: ev.clientY, r: this.rect() };
			el.setPointerCapture(ev.pointerId);
			this.o.ondrag?.(true);
			ev.preventDefault();
		});

		el.addEventListener('pointermove', (ev) => {
			if (!st)
				return;

			const l = this.limits(), r = st.r, m = this.m;
			let dx = Math.floor(ev.clientX - st.x), dy = Math.floor(ev.clientY - st.y);

			if (edge.includes('w')) {
				dx = Math.max(-r.x, Math.min(dx, r.w - this.minW()));
				m.x = r.x + dx;
				m.w = r.w - dx;
			}
			else if (edge.includes('e')) {
				m.w = Math.max(this.minW(), Math.min(r.w + dx, l.w - r.x));
			}

			if (edge[0] == 'n') {
				dy = Math.max(-r.y, Math.min(dy, r.h - this.minH()));
				m.y = r.y + dy;
				m.h = r.h - dy;
			}
			else if (edge[0] == 's') {
				m.h = Math.max(this.minH(), Math.min(r.h + dy, l.h - r.y));
			}

			this.layout();
		});

		const end = () => {
			if (st) {
				st = null;
				this.o.ondrag?.(false);
				this.o.onchange?.(this);
			}
		};

		el.addEventListener('pointerup', end);
		el.addEventListener('pointercancel', end);

		return el;
	}
}

return baseclass.extend({ Win });
