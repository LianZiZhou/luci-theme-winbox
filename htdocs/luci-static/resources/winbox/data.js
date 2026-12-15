'use strict';
'require baseclass';
'require rpc';
'require fs';
'require winbox.wb as wbm';

/*
 * Live data for the native windows. A source is polled only while a window watches it. Changes are
 * committed the moment the user confirms them and every commit can be undone.
 */

const wb = wbm.api;
const tr = wb.tr;
/* a dead connection should not block the few connections of the browser for long */
L.env.rpctimeout = Math.min(L.env.rpctimeout || 20, 12);

const call = (object, method, params, expect) => rpc.declare({ object, method, params, expect, reject: true });

/* error texts are translated, the ubus status code is not: 4 not found, 5 no data, 6 denied */
const code = (e) => +(/ubus code (\d+)/.exec(e?.message)?.[1] ?? -1);

const ubus = {
	uciGet: call('uci', 'get', [ 'config' ], { values: {} }),
	uciAdd: call('uci', 'add', [ 'config', 'type', 'name', 'values' ], { section: '' }),
	uciSet: call('uci', 'set', [ 'config', 'section', 'values' ]),
	uciUnset: call('uci', 'delete', [ 'config', 'section', 'options' ]),
	uciDel: call('uci', 'delete', [ 'config', 'section' ]),
	uciOrder: call('uci', 'order', [ 'config', 'sections' ]),
	uciApply: call('uci', 'apply', [ 'timeout', 'rollback' ]),
	ifdump: call('network.interface', 'dump', [], { 'interface': [] }),
	devstat: call('network.device', 'status'),
	protos: call('network', 'get_proto_handlers'),
	netdev: call('luci-rpc', 'getNetworkDevices'),
	wifi: call('luci-rpc', 'getWirelessDevices'),
	leases: call('luci-rpc', 'getDHCPLeases'),
	hints: call('luci-rpc', 'getHostHints'),
	boardjson: call('luci-rpc', 'getBoardJSON'),
	conntrack: call('luci', 'getConntrackList', [], { result: [] }),
	procs: call('luci', 'getProcessList', [], { result: [] }),
	mounts: call('luci', 'getMountPoints', [], { result: [] }),
	leds: call('luci', 'getLEDs'),
	timezones: call('luci', 'getTimezones'),
	setLocaltime: call('luci', 'setLocaltime', [ 'localtime' ]),
	setPassword: call('luci', 'setPassword', [ 'username', 'password' ], { result: false }),
	assoc: call('iwinfo', 'assoclist', [ 'device' ], { results: [] }),
	scan: call('iwinfo', 'scan', [ 'device' ], { results: [] }),
	freqs: call('iwinfo', 'freqlist', [ 'device' ], { results: [] }),
	countries: call('iwinfo', 'countrylist', [ 'device' ], { results: [] }),
	rcList: call('rc', 'list'),
	rcInit: call('rc', 'init', [ 'name', 'action' ]),
	log: call('log', 'read', [ 'lines', 'stream', 'oneshot' ], { log: [] }),
	info: call('system', 'info'),
	board: call('system', 'board'),
	reboot: call('system', 'reboot'),
	wg: call('luci.wireguard', 'getWgInstances'),
	wgKeys: call('luci.wireguard', 'generateKeyPair', [], { keys: {} }),
	wgPsk: call('luci.wireguard', 'generatePsk', [], { psk: '' }),
	fileList: call('file', 'list', [ 'path' ], { entries: [] }),
	fileRead: call('file', 'read', [ 'path', 'base64' ], { data: '' })
};

async function exec(cmd, args) {
	const r = await fs.exec(cmd, args);

	if (r.code && !r.stdout)
		throw new Error((r.stderr || '').trim() || tr('Action failed'));

	return r.stdout || '';
}

const ipj = (fam, ...args) => exec('/sbin/ip', [ fam, '-j' ].concat(args)).then((s) => JSON.parse(s.trim() || '[]'));

/* ------------------------------------------------------------------ sources */

const rates = {};                /* device -> { tx, rx, txp, rxp, hist: [ [ tx, rx, txp, rxp ] ] } */
const HIST = 400;

/* counters -> rates per second, with a short history for the graphs */
function measure(key, now, c) {
	const r = rates[key] = rates[key] || { hist: [], tx: 0, rx: 0, txp: 0, rxp: 0 };

	if (r.at && now > r.at) {
		const dt = (now - r.at) / 1000, d = (a, b) => Math.max(0, (a - b) / dt);

		r.tx = d(c.tx, r.c.tx) * 8;
		r.rx = d(c.rx, r.c.rx) * 8;
		r.txp = d(c.txp, r.c.txp);
		r.rxp = d(c.rxp, r.c.rxp);
		r.hist.push([ r.tx, r.rx, r.txp, r.rxp ]);

		if (r.hist.length > HIST)
			r.hist.shift();
	}

	r.at = now;
	r.c = c;

	return r;
}

const SOURCES = {
	ifdump: [ () => ubus.ifdump(), 2000 ],
	netdev: [ () => ubus.netdev().then((l) => {
		const now = Date.now();

		for (const n in l)
			l[n].rate = measure(n, now, { tx: l[n].stats.tx_bytes, rx: l[n].stats.rx_bytes, txp: l[n].stats.tx_packets, rxp: l[n].stats.rx_packets });

		return l;
	}), 1000 ],
	devstat: [ () => ubus.devstat(), 3000 ],
	protos: [ () => ubus.protos(), 60000 ],
	wifi: [ () => ubus.wifi(), 3000 ],
	assoc: [ async () => {
		const w = await ubus.wifi(), out = [];

		for (const r in w)
			for (const i of w[r].interfaces || [])
				if (i.ifname)
					(await ubus.assoc(i.ifname).catch(() => [])).forEach((a) => out.push(Object.assign({ ifname: i.ifname, ssid: i.iwinfo?.ssid || i.config?.ssid }, a)));

		return out;
	}, 2000 ],
	leases: [ () => ubus.leases(), 3000 ],
	hints: [ () => ubus.hints(), 8000 ],
	boardjson: [ () => ubus.boardjson(), 60000 ],
	conntrack: [ async () => {
		const raw = await fs.read('/proc/net/nf_conntrack').catch(() => '');

		if (raw) {
			const out = [];

			raw.split('\n').forEach((line) => {
				const p = line.trim().split(/\s+/);

				if (p.length < 7)
					return;

				const l3 = p[0], l4 = p[2], timeout = +p[4] || 0;
				let i = 5, st = '';

				if (l4 == 'tcp' && /^[A-Z_]+$/.test(p[i] || ''))
					st = p[i++];

				const kv = {}, flags = [];
				let firstBytes = null, firstPkts = null, replyBytes = 0, replyPkts = 0;

				for (; i < p.length; i++) {
					if (/^\[(.+)\]$/.test(p[i])) {
						flags.push(p[i].slice(1, -1));
					}
					else if (p[i].includes('=')) {
						const eq = p[i].indexOf('='), k = p[i].slice(0, eq), v = p[i].slice(eq + 1);

						if (k == 'bytes') {
							if (firstBytes == null) firstBytes = +v; else replyBytes = +v;
						}
						else if (k == 'packets') {
							if (firstPkts == null) firstPkts = +v; else replyPkts = +v;
						}
						else if (!(k in kv)) {
							kv[k] = v;
						}
						else if (!('r_' + k in kv)) {
							kv['r_' + k] = v;
						}
					}
				}

				if (kv.src && kv.dst)
					out.push({
						layer3: l3, layer4: l4, state: st, timeout,
						src: kv.src, dst: kv.dst, sport: kv.sport || '', dport: kv.dport || '',
						rsrc: kv.r_src || '', rdst: kv.r_dst || '', rsport: kv.r_sport || '', rdport: kv.r_dport || '',
						obytes: firstBytes || 0, rbytes: replyBytes || 0,
						bytes: (firstBytes || 0) + (replyBytes || 0),
						opackets: firstPkts || 0, rpackets: replyPkts || 0,
						packets: (firstPkts || 0) + (replyPkts || 0),
						flags
					});
			});

			if (out.length)
				return out;
		}

		return ubus.conntrack();
	}, 2000 ],
	ctstat: [ async () => ({
		count: +(await fs.read('/proc/sys/net/netfilter/nf_conntrack_count').catch(() => '0')).trim() || 0,
		max: +(await fs.read('/proc/sys/net/netfilter/nf_conntrack_max').catch(() => '0')).trim() || 0
	}), 5000 ],
	sensors: [ async () => {
		const list = [];
		let maxTemp = null;
		const rd = (p) => fs.read(p).then((s) => s.trim()).catch(() => '');

		/* thermal zones */
		const tz = await ubus.fileList('/sys/class/thermal').catch(() => []);

		for (const e of tz.filter((x) => /^thermal_zone\d+$/.test(x.name))) {
			const base = '/sys/class/thermal/' + e.name;
			const raw = +(await rd(base + '/temp'));

			if (!isNaN(raw) && raw > -50000 && raw < 200000 && raw !== 0) {
				const c = raw > 1000 ? raw / 1000 : raw, name = (await rd(base + '/type')) || e.name;

				list.push({ id: e.name, name, kind: 'temperature', value: c.toFixed(1) + ' °C', raw: c });
				if (maxTemp == null || c > maxTemp) maxTemp = c;
			}
		}

		/* hwmon sensors (temperatures, fans, voltages) */
		const hm = await ubus.fileList('/sys/class/hwmon').catch(() => []);

		for (const e of hm.filter((x) => /^hwmon\d+$/.test(x.name))) {
			const base = '/sys/class/hwmon/' + e.name;
			const chip = (await rd(base + '/name')) || e.name;
			const entries = await ubus.fileList(base).catch(() => []);

			for (const f of entries) {
				const m = /^(temp|fan|in)(\d+)_input$/.exec(f.name);

				if (!m)
					continue;

				const raw = +(await rd(base + '/' + f.name));

				if (isNaN(raw))
					continue;

				const lbl = await rd(base + '/' + m[1] + m[2] + '_label');
				const name = chip + (lbl ? ' / ' + lbl : ' ' + m[1] + m[2]);

				if (m[1] == 'temp' && raw > 0 && raw < 200000) {
					const c = raw > 1000 ? raw / 1000 : raw;

					if (!list.some((x) => x.kind == 'temperature' && Math.abs(x.raw - c) < 0.05 && x.name == chip)) {
						list.push({ id: e.name + '_' + f.name, name, kind: 'temperature', value: c.toFixed(1) + ' °C', raw: c });
						if (maxTemp == null || c > maxTemp) maxTemp = c;
					}
				}
				else if (m[1] == 'fan') {
					list.push({ id: e.name + '_' + f.name, name, kind: 'fan', value: raw + ' RPM', raw });
				}
				else if (m[1] == 'in' && raw > 0) {
					list.push({ id: e.name + '_' + f.name, name, kind: 'voltage', value: (raw / 1000).toFixed(2) + ' V', raw: raw / 1000 });
				}
			}
		}

		return { list, maxTemp };
	}, 5000 ],
	procs: [ () => ubus.procs(), 2000 ],
	mounts: [ () => ubus.mounts(), 5000 ],
	leds: [ () => ubus.leds(), 3000 ],
	rc: [ () => ubus.rcList(), 6000 ],
	info: [ () => ubus.info(), 2000 ],
	board: [ () => ubus.board(), 60000 ],
	wg: [ () => ubus.wg(), 2000 ],
	neigh4: [ () => ipj('-4', 'neigh', 'show'), 3000 ],
	neigh6: [ () => ipj('-6', 'neigh', 'show'), 3000 ],
	route4: [ () => ipj('-4', 'route', 'show', 'table', 'all'), 3000 ],
	route6: [ () => ipj('-6', 'route', 'show', 'table', 'all'), 3000 ],
	rule4: [ () => ipj('-4', 'rule', 'show'), 5000 ],
	rule6: [ () => ipj('-6', 'rule', 'show'), 5000 ],
	cron: [ () => fs.read('/etc/crontabs/root').catch(() => ''), 5000 ],
	/* CPU load in percent, total and per core */
	stat: [ () => fs.read('/proc/stat').then((s) => {
		const old = state.stat?.value, now = {}, out = { raw: now, load: 0, cores: [], hist: old?.hist || [] };

		(s.match(/^cpu\d*\s.*$/mg) || []).forEach((l) => {
			const v = l.trim().split(/\s+/), c = v.slice(1, 9).map(Number), total = c.reduce((a, b) => a + b, 0), idle = c[3] + (c[4] || 0), o = old?.raw[v[0]];
			const load = o && total > o[0] ? Math.round(100 * (1 - (idle - o[1]) / (total - o[0]))) : 0;

			now[v[0]] = [ total, idle ];
			v[0] == 'cpu' ? out.load = load : out.cores.push(load);
		});

		if (old)
			out.hist.push([ out.load ]);

		if (out.hist.length > HIST)
			out.hist.shift();

		return out;
	}), 2000 ],
	/* firewall counters by rule name */
	nft: [ () => exec('/usr/sbin/nft', [ '--terse', '--json', 'list', 'ruleset' ]).then((s) => {
		const out = {}, now = Date.now();

		(JSON.parse(s).nftables || []).forEach(({ rule }) => {
			const m = /^!fw4: (.*)$/.exec(rule?.comment || '');

			rule?.expr?.forEach((e) => {
				if (m && e.counter) {
					const c = out[m[1]] = out[m[1]] || { bytes: 0, packets: 0 };

					c.bytes += e.counter.bytes;
					c.packets += e.counter.packets;
				}
			});
		});

		for (const n in out)
			out[n].rate = measure('nft:' + n, now, { tx: out[n].bytes, rx: 0, txp: out[n].packets, rxp: 0 });

		return out;
	}), 3000 ],
	/* new entries are merged by id, so only the tail is transferred */
	log: [ async () => {
		const old = state.log?.value || [], last = old.length ? old[old.length - 1].id : -1;
		let l = await ubus.log(old.length ? 60 : 1000, false, true);

		if (old.length && l.length && l[0].id > last + 1)
			l = await ubus.log(1000, false, true);

		if (old.length && l.length && l[l.length - 1].id < last)
			return l;

		l = l.filter((x) => x.id > last);

		return l.length ? old.concat(l).slice(-2000) : old;
	}, 1500 ]
};

const state = {};                /* name -> { value, error, at, busy } */
const watchers = new Set();
let timer = null;

function source(name) {
	return name.startsWith('uci:') ? [ () => ubus.uciGet(name.slice(4)).catch((e) => { if (code(e) == 4) return {}; throw e; }), 5000 ] : SOURCES[name];
}

let generation = 0;

function load(name) {
	const s = state[name] = state[name] || {}, g = generation;

	s.since = s.busy ? s.since : Date.now();

	if (!s.busy)
		s.busy = source(name)[0]().then((v) => { if (g == generation) { s.value = v; s.error = null; } }, (e) => { if (g == generation) s.error = e; }).then(() => {
			/* an answer from before a reconnect no longer counts */
			if (g != generation)
				return;

			s.at = Date.now();
			s.busy = null;
			s.rev = (s.rev || 0) + 1;
			watchers.forEach((w) => { if (w.names.includes(name) && !w.paused) w.ready(); });
		});

	return s.busy;
}

function tick() {
	clearTimeout(timer);
	timer = watchers.size ? setTimeout(tick, 250) : null;

	if (document.hidden)
		return;

	const want = new Set();

	watchers.forEach((w) => { if (!w.paused) w.names.forEach((n) => want.add(n)); });
	want.forEach((n) => {
		const s = state[n];

		if (!s || (!s.busy && Date.now() - s.at >= source(n)[1]))
			load(n);
	});
}

/*
 * watch([ names ], fn) calls fn whenever one of the sources changed and all are known. With a third
 * argument only the sources listed there have to be known.
 */
function watch(names, fn, need) {
	const w = {
		names, paused: false, queued: false,
		ready() {
			if (w.queued || !(need || names).every((n) => state[n]?.at))
				return;

			w.queued = true;
			requestAnimationFrame(() => {
				w.queued = false;

				if (watchers.has(w) && !w.paused)
					fn();
			});
			/* background tabs do not run animation frames */
			if (document.hidden)
				w.queued = false;
		},
		pause(on) { w.paused = on; on || tick(); },
		stop() { watchers.delete(w); }
	};

	watchers.add(w);
	tick();
	w.ready();

	return w;
}

/* how long a source has been waiting for its answer */
const stalled = (name) => state[name]?.busy ? Date.now() - state[name].since : 0;

/* ubus call that gives up early: resolves to the status code, or -1 when the router does not answer */
const quick = (object, method, last) => fetch(L.env.ubuspath || '/ubus/', {
	method: 'post', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'call', params: [ L.env.sessionid, object, method, {} ] }),
	keepalive: !!last, signal: last ? null : AbortSignal.timeout(3000)
}).then((r) => r.json()).then((r) => r.result?.[0] ?? 99, () => -1);

/* sign of life that does not wait for hanging requests; on success everything is fetched anew */
async function probe() {
	if (await quick('system', 'info') < 0)
		return false;

	generation++;

	for (const n in state) {
		state[n].busy = null;
		state[n].at = state[n].at && 1;
	}

	tick();

	return true;
}

const get = (name) => state[name]?.value ?? (name.startsWith('uci:') ? {} : undefined);
/* fetch again, even when a request from before the change is still running */
const refresh = (...names) => Promise.all(names.map((n) => (state[n]?.busy || Promise.resolve()).then(() => load(n))));

/* sections of a config file in file order */
function sections(cfg, type) {
	const v = get('uci:' + cfg);

	return Object.values(v).filter((s) => !type || s['.type'] == type).sort((a, b) => a['.index'] - b['.index']);
}

const section = (cfg, sid) => get('uci:' + cfg)[sid];

/* ------------------------------------------------------------------ commits */

/*
 * Changes to these can lock the user out. The value is the time in ms the router needs to put them
 * into effect: confirming earlier would keep a change that is about to cut the connection.
 */
const HOLD = Math.max(4000, (L.env.apply_holdoff || 4) * 1000);
const RISKY = { network: HOLD, wireless: HOLD, uhttpd: 3000, firewall: 2500 };
const HIST_KEY = 'winbox.history', SAFE_KEY = 'winbox.safe';
let history = [], at = 0, safeSession = null;

try {
	const saved = JSON.parse(sessionStorage.getItem(HIST_KEY));

	if (saved && Array.isArray(saved.list)) {
		history = saved.list.slice(-50);
		at = Math.max(0, Math.min(+saved.at || 0, history.length));
	}

	const ss = JSON.parse(sessionStorage.getItem(SAFE_KEY));

	if (ss && ss.active)
		safeSession = ss;
}
catch (e) {}

const saveHistory = () => { try { sessionStorage.setItem(HIST_KEY, JSON.stringify({ at, list: history })); } catch (e) {} };
const saveSafe = () => { try { safeSession ? sessionStorage.setItem(SAFE_KEY, JSON.stringify(safeSession)) : sessionStorage.removeItem(SAFE_KEY); } catch (e) {} };

let queue = Promise.resolve(), pendingCommits = 0;

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const empty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

class Tx {
	constructor() { this.ops = []; this.cfgs = new Set(); }

	q(cfg, fn) { this.cfgs.add(cfg); this.ops.push(fn); }

	/* returns a handle that can be used in place of a section name */
	add(cfg, type, name, values) {
		const h = { sid: null }, v = {};

		for (const k in values || {})
			if (!empty(values[k]))
				v[k] = values[k];

		this.q(cfg, async () => { h.sid = await ubus.uciAdd(cfg, type, name || undefined, v) || name; });

		return h;
	}

	/* empty values remove the option */
	set(cfg, sid, values) {
		this.q(cfg, async () => {
			const s = sid.sid ?? sid, put = {}, drop = [];

			for (const k in values)
				empty(values[k]) ? drop.push(k) : put[k] = values[k];

			if (Object.keys(put).length)
				await ubus.uciSet(cfg, s, put);

			if (drop.length)
				await ubus.uciUnset(cfg, s, drop).catch(() => {});
		});
	}

	del(cfg, sid) { this.q(cfg, () => ubus.uciDel(cfg, sid.sid ?? sid)); }
	order(cfg, sids) { this.q(cfg, () => ubus.uciOrder(cfg, sids.map((s) => s.sid ?? s))); }

	async run() {
		for (const op of this.ops)
			await op();
	}
}

const TIMEOUT = Math.max(30, L.env.apply_rollback || 90);
let deadline = 0;

/*
 * Leaving the page right after a change must not undo it. If this last request still gets through,
 * the router is reachable; a page that is opened again in time confirms as well.
 */
window.addEventListener('pagehide', () => { if (deadline) quick('uci', 'confirm', true); });

/*
 * Activate staged changes. With Safe Mode on, risky ones are rolled back by the router unless it
 * stays reachable: confirm() has to follow with the delay returned here.
 */
async function apply(cfgs) {
	const guard = api.safe() ? Math.max(0, ...[ ...cfgs ].map((c) => RISKY[c] || 0)) : 0;

	try {
		await ubus.uciApply(guard ? TIMEOUT : 0, guard > 0);
	}
	catch (e) {
		/* nothing was staged */
		if (code(e) == 5)
			return 0;

		throw e;
	}

	return guard;
}

/*
 * The router handles one guarded change at a time. While another session has not confirmed its own,
 * rpcd ignores further changes without an error and drops the other session's way back, so wait.
 */
async function turn() {
	for (let n = 0; await quick('uci', 'confirm') == 6; n++) {
		if (n * 2 > TIMEOUT + 10)
			throw new Error(tr('Another session is applying changes, try again later'));

		if (!n)
			api.onwait();

		await sleep(2000);
	}
}

async function confirm(delay) {
	deadline = Date.now() + TIMEOUT * 1000;

	await sleep(delay);

	/* keeps trying until the router answers, it decides whether the change survived */
	for (;;) {
		const r = await quick('uci', 'confirm');

		if (r == 0)
			return true;

		/* nothing to confirm any more: the router has already gone back */
		if (r > 0)
			return false;

		await sleep(800);
	}
}

/* drop whatever a failed operation left staged */
const unstage = () => L.Request.request(L.url('admin/uci/revert'), { method: 'post', query: { sid: L.env.sessionid, token: L.env.token } }).catch(() => {});

/* run, activate, report success early and keep the queue busy until the change is confirmed */
async function perform(tx, cfgs, done) {
	let guard;

	await turn();

	try {
		await tx.run();
		guard = await apply(cfgs);
	}
	catch (e) {
		await unstage();

		throw e;
	}

	const undo = await done();

	await refresh(...[ ...cfgs ].map((c) => 'uci:' + c).filter((n) => state[n]));
	settle();

	if (!guard)
		return;

	return { rest: confirm(guard).then(async (ok) => {
		deadline = 0;

		if (ok)
			return;

		undo?.();
		/* the router restores its files but keeps the failed change staged in the session */
		await unstage();
		api.onerror(tr('The router was unreachable after the change, the previous configuration has been restored.'));
		await refresh(...Object.keys(state).filter((n) => n.startsWith('uci:')));
	}) };
}

const snap = async (cfgs) => {
	const out = {};

	for (const c of cfgs)
		out[c] = await ubus.uciGet(c).catch(() => ({}));

	return out;
};

function serial(fn) {
	pendingCommits++;
	api.onbusy(pendingCommits);

	const p = queue.then(fn);

	queue = p.then((r) => r?.rest, () => {}).then(() => { pendingCommits--; api.onbusy(pendingCommits); });

	return p;
}

/* netifd does not notice changed WireGuard peers, set up their interface again */
function rewire(a, b) {
	const x = a.network || {}, y = b.network || {}, ifs = new Set();

	for (const s of new Set(Object.keys(x).concat(Object.keys(y)))) {
		const t = (y[s] || x[s])['.type'], n = t.startsWith('wireguard_') && t.slice(10), opts = (o) => o && Object.assign({}, o, { '.index': 0 });

		if (n && y[n] && !/^(1|on|true|yes)$/.test(y[n].disabled || '') && !same(opts(x[s]), opts(y[s])))
			ifs.add(n);
	}

	ifs.forEach((n) => exec('/sbin/ifup', [ n ]).catch(() => {}));
}

/*
 * commit(label, (tx) => { ... }) stages the operations, activates them and records an undo step.
 * The promise resolves as soon as the new configuration is active.
 */
function commit(label, build) {
	return serial(async () => {
		const tx = new Tx();

		await build(tx);

		if (!tx.ops.length)
			return;

		const before = await snap(tx.cfgs);

		return perform(tx, tx.cfgs, async () => {
			const after = await snap(tx.cfgs);

			if (same(before, after))
				return;

			const entry = { kind: 'uci', label, before, after, time: Date.now() };

			rewire(before, after);

			if (safeSession?.active) {
				for (const c in before)
					if (!(c in safeSession.base))
						safeSession.base[c] = before[c];

				safeSession.count = (safeSession.count || 0) + 1;
				saveSafe();
				api.onsafe(safeSession);
			}

			history.splice(at);
			history.push(entry);

			if (history.length > 50)
				history.shift();

			at = history.length;
			saveHistory();
			api.onhistory(at, history);

			return () => {
				const i = history.indexOf(entry);

				if (i >= 0) {
					history.splice(i);
					at = Math.min(at, i);
					saveHistory();
					api.onhistory(at, history);
				}

				if (safeSession?.active && safeSession.count > 0) {
					safeSession.count--;
					saveSafe();
					api.onsafe(safeSession);
				}
			};
		});
	});
}

/* write a router file and record it in Undo / Redo / History */
function commitFile(label, path, after, o) {
	return serial(async () => {
		const before = await fs.read(path).catch(() => null);

		if (before === after)
			return;

		await fs.write(path, after, o?.mode);
		if (o?.reload)
			await exec(o.reload[0], o.reload.slice(1)).catch(() => {});

		if (o?.src)
			await refresh(...[].concat(o.src));

		const entry = { kind: 'file', label, path, mode: o?.mode, before, after, src: o?.src, reload: o?.reload, time: Date.now() };

		history.splice(at);
		history.push(entry);

		if (history.length > 50)
			history.shift();

		at = history.length;
		saveHistory();
		api.onhistory(at, history);
	});
}

/* WinBox session-scoped Safe Mode: start, commit (exit), or revert all session changes */
function startSafe() {
	if (!safeSession?.active) {
		safeSession = { active: true, base: {}, count: 0, since: Date.now() };
		saveSafe();
		api.onsafe(safeSession);
	}
}

function commitSafe() {
	const count = safeSession?.count || 0;

	safeSession = null;
	saveSafe();
	api.onsafe(null);

	return count;
}

function revertSafe() {
	const base = safeSession?.base || {}, cfgs = Object.keys(base);

	if (!cfgs.length) {
		commitSafe();

		return Promise.resolve(0);
	}

	const count = safeSession.count || cfgs.length;

	return serial(async () => {
		const tx = new Tx(), before = await snap(cfgs);

		for (const c of cfgs)
			await restore(tx, c, base[c]);

		return perform(tx, cfgs, async () => {
			const after = await snap(cfgs);

			rewire(before, after);
			safeSession = null;
			saveSafe();
			api.onsafe(null);

			const entry = { kind: 'uci', label: tr('Safe Mode revert'), before, after, time: Date.now() };

			history.splice(at);
			history.push(entry);
			if (history.length > 50) history.shift();
			at = history.length;
			saveHistory();
			api.onhistory(at, history);
		});
	}).then(() => count);
}

/* daemons need a moment to pick up a change, look again soon */
function settle() {
	[ 700, 2000 ].forEach((ms) => setTimeout(() => {
		const names = new Set();

		watchers.forEach((w) => { if (!w.paused) w.names.forEach((n) => names.add(n)); });
		names.forEach((n) => { if (source(n)[1] < 10000 && !n.startsWith('uci:')) load(n); });
	}, ms));
}

/* operations that turn the current state of a config file into a previous one */
async function restore(tx, cfg, target) {
	const cur = await ubus.uciGet(cfg).catch(() => ({})), handles = {};
	const byIndex = (v) => Object.values(v).sort((a, b) => a['.index'] - b['.index']);
	const opts = (s) => Object.keys(s).filter((k) => k[0] != '.');

	byIndex(cur).forEach((s) => { if (!target[s['.name']]) tx.del(cfg, s['.name']); });
	byIndex(target).forEach((s) => {
		const id = s['.name'], c = cur[id], v = {};

		if (!c) {
			opts(s).forEach((k) => { v[k] = s[k]; });
			handles[id] = tx.add(cfg, s['.type'], s['.anonymous'] ? null : id, v);

			return;
		}

		opts(s).forEach((k) => { if (!same(s[k], c[k])) v[k] = s[k]; });
		opts(c).forEach((k) => { if (!(k in s)) v[k] = null; });

		if (Object.keys(v).length)
			tx.set(cfg, id, v);
	});

	const want = byIndex(target).map((s) => s['.name']), have = byIndex(cur).map((s) => s['.name']);

	if (Object.keys(handles).length || !same(want, have.filter((x) => target[x])))
		tx.order(cfg, want.map((id) => handles[id] || id));
}

function step(back) {
	const h = back ? history[at - 1] : history[at];

	if (!h)
		return Promise.resolve(null);

	if (h.kind == 'file') {
		return serial(async () => {
			const goal = back ? h.before : h.after;

			if (goal == null)
				await fs.remove(h.path).catch(() => {});
			else
				await fs.write(h.path, goal, h.mode);

			if (h.reload)
				await exec(h.reload[0], h.reload.slice(1)).catch(() => {});

			if (h.src)
				await refresh(...[].concat(h.src));

			at += back ? -1 : 1;
			saveHistory();
			api.onhistory(at, history);
		}).then(() => h.label);
	}

	return serial(async () => {
		const tx = new Tx(), goal = back ? h.before : h.after;

		for (const c in goal)
			await restore(tx, c, goal[c]);

		return perform(tx, Object.keys(goal), () => {
			at += back ? -1 : 1;
			saveHistory();
			api.onhistory(at, history);
			rewire(back ? h.after : h.before, goal);
		});
	}).then(() => h.label);
}

/* ----------------------------------------------------------------- helpers */

const unit = (n, base, names) => {
	let i = 0;

	while (n >= base && i < names.length - 1) {
		n /= base;
		i++;
	}

	return (i && n < 100 ? n.toFixed(1) : Math.round(n)) + ' ' + names[i];
};

const fmt = {
	bps: (n) => unit(n || 0, 1000, [ 'bps', 'kbps', 'Mbps', 'Gbps' ]),
	bytes: (n) => unit(n || 0, 1024, [ 'B', 'KiB', 'MiB', 'GiB', 'TiB' ]),
	pps: (n) => Math.round(n || 0) + ' p/s',
	num: (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+$)/g, ' '),
	/* 2d 03:04:05 like RouterOS */
	time: (s) => {
		s = Math.max(0, Math.floor(s || 0));

		const d = Math.floor(s / 86400), p = (n) => String(n).padStart(2, '0');

		return (d ? d + 'd ' : '') + p(Math.floor(s / 3600) % 24) + ':' + p(Math.floor(s / 60) % 60) + ':' + p(s % 60);
	},
	date: (ms) => {
		const d = new Date(ms), p = (n) => String(n).padStart(2, '0');

		return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
	}
};

const ip4 = (s) => { const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(s); return m && m.slice(1).every((x) => +x < 256) ? m.slice(1).reduce((a, x) => a * 256 + +x, 0) : null; };
const ip4s = (n) => [ 24, 16, 8, 0 ].map((b) => Math.floor(n / Math.pow(2, b)) % 256).join('.');
const maskbits = (m) => { const n = ip4(m); return n == null ? null : n.toString(2).replace(/0+$/, '').length; };
const network4 = (a, bits) => ip4s(Math.floor(ip4(a) / Math.pow(2, 32 - bits)) * Math.pow(2, 32 - bits));
const list = (v) => Array.isArray(v) ? v : v == null || v === '' ? [] : String(v).trim().split(/\s+/);

/* what the router knows about a host, by address or MAC */
function hostName(key) {
	const h = get('hints') || {}, k = String(key || '').toUpperCase();

	if (h[k])
		return h[k].name || '';

	for (const mac in h)
		if (h[mac].ipaddrs?.includes(key) || h[mac].ip6addrs?.includes(key))
			return h[mac].name || '';

	return '';
}

/* activate what a LuCI page has staged */
const flush = (cfgs) => serial(() => perform({ run: async () => {} }, cfgs, () => {}));

const api = {
	ubus, exec, watch, get, resume: () => quick('uci', 'confirm'), stalled, probe, restoring: () => deadline, refresh, sections, section, commit, commitFile, step, flush, fmt, rates, list, empty, same, sleep, hostName,
	ip4, ip4s, maskbits, network4,
	code, error: (name) => state[name]?.error,
	undoable: () => at > 0, redoable: () => at < history.length,
	history: () => ({ at, list: history }),
	startSafe, commitSafe, revertSafe, safeState: () => safeSession,
	load: (...n) => Promise.all(n.map((x) => state[x]?.at ? null : load(x))),

	/* further sources next to the windows that use them */
	define: (name, fn, ms) => { SOURCES[name] = [ fn, ms ]; },
	kick: (ifname, addr) => call('hostapd.' + ifname, 'del_client', [ 'addr', 'deauth', 'reason', 'ban_time' ])(addr, true, 5, 0),

	/* hooks set by the shell */
	safe: () => !!safeSession?.active, onsafe() {}, onhistory() {}, onbusy() {}, onerror() {}, onwait() {}
};

return baseclass.extend({ __init__() { this.api = api; } });
