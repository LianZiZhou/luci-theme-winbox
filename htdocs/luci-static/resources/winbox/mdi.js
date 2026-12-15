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
		this.iconEl = E('span', { 'style': 'display:contents' });
		this.newBtn = o.onnew ? wb.btn({ icon: 'newwin', cls: 'flat', title: wb.tr('Open new internal window'), click: () => o.onnew() }) : '';
		this.expBtn = this.resizable ? wb.btn({ icon: 'max', cls: 'flat', title: () => wb.tr(this.expanded ? 'Restore' : 'Expand'), click: () => this.toggle() }) : '';
		this.closeBtn = wb.btn({ icon: 'close', cls: 'flat', title: wb.tr('Close'), click: () => this.close() });

		const bar = [ this.iconEl, this.titleEl, this.gtEl, this.objEl, this.tabsEl, E('span', { 'class': 'sp' }), this.newBtn, this.expBtn, this.closeBtn ];

		if (o.el) {
			/* wrap an existing dialog: its <h4> becomes the title bar */
			this.el = o.el;
			this.head = o.el.querySelector(':scope > h4');
			this.head.replaceChildren(...bar.filter((n) => n));
		}
		else {
			this.head = E('div', { 'class': 'hd' }, [ E('div', { 'class': 'in' }, bar) ]);
			this.body = E('div', { 'class': 'ct' });
			this.el = E('div', { 'class': 'wbw', 'role': 'dialog' }, [ this.head, this.body ]);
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

		if (icon)
			this.iconEl.replaceChildren(wb.icon(icon, 'two2'));

		this.gtEl.hidden = this.objEl.hidden = !obj;
		this.objEl.textContent = obj || '';
		this.el.setAttribute('aria-label', [ title, obj ].filter(Boolean).join(' > '));
	}

	/* tabs: [{ text, href }], active index */
	setTabs(tabs, active, onselect, onnew) {
		this.tabs = tabs;
		this.tab = active;
		this.onselect = onselect;
		this.tabsEl.hidden = !(tabs && tabs.length > 1);
		this.newBtn && (this.newBtn.hidden = !this.tabsEl.hidden);

		if (this.tabsEl.hidden)
			return this.tabsEl.replaceChildren();

		const drop = E('button', { 'type': 'button', 'class': 'drop', 'click': () => {
			const pop = wb.popup({ anchor: drop, cls: 'list', content: tabs.map((t, i) => {
				const row = E('div', { 'class': 'itm' + (i == this.tab ? ' sel' : ''), 'click': () => { pop.close(); onselect(i); } }, [ t.text ]);

				if (onnew)
					row.appendChild(wb.btn({ icon: 'newwin', cls: 'flat', title: wb.tr('Open new internal window'), click: (ev) => { ev.stopPropagation(); pop.close(); onnew(i); } }));

				return row;
			}) });
		} }, [ wb.icon('chevs') ]);

		this.tabsEl.replaceChildren(drop, ...tabs.map((t, i) => E('a', {
			'href': t.href, 'class': i == active ? 'on' : '', 'title': t.text,
			'click': (ev) => { if (!ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); onselect(i); } }
		}, [ t.text ])));
	}

	selectNext(dir) {
		if (this.tabs && this.tabs.length > 1)
			this.onselect((this.tab + dir + this.tabs.length) % this.tabs.length);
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
		const r = this.rect(), hh = this.head.offsetHeight;

		return { x: r.x + 1, y: r.y + hh, w: r.w - 2, h: r.h - hh - 1 };
	}

	layout() {
		const r = this.rect(), s = this.el.style;

		s.left = r.x + 'px';
		s.top = r.y + 'px';
		s.width = r.w + 'px';
		s.height = r.h + 'px';
		this.el.classList.toggle('max', this.expanded);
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
		const bar = this.head.firstElementChild, old = bar.style.width;

		bar.style.width = 'max-content';

		const w = bar.offsetWidth;

		bar.style.width = old;

		return w + 2;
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
		this.expBtn.querySelector('.ic').replaceWith(wb.icon(this.expanded ? 'restore' : 'max'));
		this.layout();
		this.o.onchange?.(this);
	}

	focus(on) { this.el.classList.toggle('focus', on); }
	close() { this.o.onclose?.(this); }
	destroy() { this.el.remove(); }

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
