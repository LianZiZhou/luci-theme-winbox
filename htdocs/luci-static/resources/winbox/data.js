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
const optCall = (object, method, params, expect) => rpc.declare({ object, method, params, expect: expect || { '': {} }, reject: false });

/* error texts are translated, the ubus status code is not: 4 not found, 5 no data, 6 denied */
const code = (e) => +(/ubus code (\d+)/.exec(e?.message)?.[1] ?? -1);

const rawRcList = call('rc', 'list');
const rawRcInit = call('rc', 'init', [ 'name', 'action' ]);
const luciInitList = call('luci', 'getInitList', [ 'name' ]);
const luciInitAction = call('luci', 'setInitAction', [ 'name', 'action' ]);
let rcMode = null;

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
	getTempInfo: optCall('luci', 'getTempInfo'),
	getCPUInfo: optCall('luci', 'getCPUInfo'),
	getCPUBench: optCall('luci', 'getCPUBench'),
	getCPUUsage: optCall('luci', 'getCPUUsage'),
	getOnlineUsers: optCall('luci', 'getOnlineUsers'),
	assoc: call('iwinfo', 'assoclist', [ 'device' ], { results: [] }),
	scan: call('iwinfo', 'scan', [ 'device' ], { results: [] }),
	freqs: call('iwinfo', 'freqlist', [ 'device' ], { results: [] }),
	countries: call('iwinfo', 'countrylist', [ 'device' ], { results: [] }),
	luciInitList,
	luciInitAction,
	rcList: async () => {
		if (rcMode !== 'luci') {
			try {
				const r = await rawRcList();

				rcMode = 'rc';

				return r;
			}
			catch (e) {
				if (rcMode == 'rc' || (code(e) != 4 && !/not found/i.test(String(e?.message || e))))
					throw e;

				rcMode = 'luci';
			}
		}

		const r = await luciInitList(), out = {};

		for (const n in r || {}) {
			const s = r[n] || {};

			out[n] = { start: s.start ?? s.index, stop: s.stop, enabled: !!s.enabled, running: s.running ?? null };
		}

		return out;
	},
	rcInit: async (name, action) => {
		if (rcMode !== 'luci') {
			try {
				const r = await rawRcInit(name, action);

				rcMode = 'rc';

				return r;
			}
			catch (e) {
				if (rcMode == 'rc' || (code(e) != 4 && !/not found/i.test(String(e?.message || e))))
					throw e;

				rcMode = 'luci';
			}
		}

		return luciInitAction(name, action);
	},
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

function fetchTimeout(url, opts, ms) {
	if (!ms || typeof(AbortController) != 'function')
		return fetch(url, opts);

	const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), ms);

	return fetch(url, Object.assign({}, opts, { signal: ctrl.signal })).finally(() => clearTimeout(t));
}

async function exec(cmd, args) {
	const r = await fs.exec(cmd, args);

	if (r.code && !r.stdout)
		throw new Error((r.stderr || '').trim() || tr('Action failed'));

	return r.stdout || '';
}

/* ------------------------------------------- iproute2 (-j) / BusyBox / proc */

let ipJson = null;

function parseNeigh(text) {
	const out = [];

	for (const line of String(text || '').split('\n')) {
		const p = line.trim().split(/\s+/);

		if (p.length < 3)
			continue;

		const row = { dst: p[0], dev: '', state: [] };

		for (let i = 1; i < p.length; i++) {
			if (p[i] == 'dev' && p[i + 1])
				row.dev = p[++i];
			else if (p[i] == 'lladdr' && p[i + 1])
				row.lladdr = p[++i];
			else if (/^(REACHABLE|STALE|DELAY|PROBE|FAILED|INCOMPLETE|PERMANENT|NOARP|NONE)$/i.test(p[i]))
				row.state.push(p[i].toUpperCase());
			else if (/^(ref|used|probes|nud|vlan|vni|dst)$/.test(p[i]))
				i++;
		}

		if (row.dst && (row.dev || row.lladdr || row.state.length))
			out.push(row);
	}

	return out;
}

function parseProcArp(text) {
	const out = [];

	for (const line of String(text || '').split('\n').slice(1)) {
		const p = line.trim().split(/\s+/);

		if (p.length < 6)
			continue;

		const flags = parseInt(p[2], 16) || 0, mac = p[3];
		const st = (flags & 4) ? 'PERMANENT' : (flags & 2) ? 'REACHABLE' : 'INCOMPLETE';
		const row = { dst: p[0], dev: p[5], state: [ st ] };

		if (mac && mac != '00:00:00:00:00:00')
			row.lladdr = mac;

		out.push(row);
	}

	return out;
}

const RTYPES = /^(unicast|local|broadcast|multicast|unreachable|prohibit|blackhole|anycast|throw|nat|xresolve)$/;

function parseRoutes(text) {
	const out = [];

	for (const line of String(text || '').split('\n')) {
		if (!line.trim() || /^\s+nexthop\b/.test(line))
			continue;

		const p = line.trim().split(/\s+/);
		let i = 0;
		const row = { table: 'main', flags: [] };

		if (RTYPES.test(p[i]))
			row.type = p[i++];

		if (!p[i])
			continue;

		row.dst = p[i++];

		for (; i < p.length; i++) {
			const k = p[i];

			if (k == 'via' && p[i + 1]) {
				if ((p[i + 1] == 'inet' || p[i + 1] == 'inet6') && p[i + 2])
					i++;

				row.gateway = p[++i];
			}
			else if (k == 'dev' && p[i + 1]) row.dev = p[++i];
			else if (k == 'proto' && p[i + 1]) row.protocol = p[++i];
			else if (k == 'scope' && p[i + 1]) row.scope = p[++i];
			else if (k == 'src' && p[i + 1]) row.prefsrc = p[++i];
			else if (k == 'metric' && p[i + 1]) row.metric = +p[++i] || 0;
			else if (k == 'table' && p[i + 1]) row.table = p[++i];
			else if (k == 'from' && p[i + 1]) row.from = p[++i];
			else if (/^(dead|linkdown|onlink|pervasive|offload|notify)$/.test(k)) row.flags.push(k);
			else if (/^(mtu|advmss|hoplimit|pref|expires|error|weight|realm|cwnd|initcwnd|initrwnd|rtt|rttvar|rto_min|window|ssthresh|quickack|congctl|features)$/.test(k)) i++;
		}

		if (row.dst)
			out.push(row);
	}

	return out;
}

function parseProcRoute(text) {
	const lines = String(text || '').split('\n').slice(1).map((l) => l.trim().split(/\s+/)).filter((p) => p.length >= 8);
	const hexIp = (h, be) => (be ? [ 0, 2, 4, 6 ] : [ 6, 4, 2, 0 ]).map((o) => parseInt(h.slice(o, o + 2), 16)).join('.');
	const isMask = (ip) => { const n = ip4(ip); return n != null && /^1*0*$/.test(n.toString(2).padStart(32, '0')); };
	let leVotes = 0, beVotes = 0;

	for (const p of lines) {
		if (!/^[0-9a-f]{8}$/i.test(p[7]) || /^0{8}$|^f{8}$/i.test(p[7]))
			continue;

		if (isMask(hexIp(p[7], false))) leVotes++;
		if (isMask(hexIp(p[7], true))) beVotes++;
	}

	const be = beVotes > leVotes, out = [];

	for (const p of lines) {
		const flags = parseInt(p[3], 16) || 0;

		if (!(flags & 1))
			continue;

		const dstIp = hexIp(p[1], be), gwIp = hexIp(p[2], be), bits = maskbits(hexIp(p[7], be)) ?? 0;
		const row = {
			dst: dstIp == '0.0.0.0' && bits === 0 ? 'default' : bits === 32 ? dstIp : dstIp + '/' + bits,
			dev: p[0],
			metric: +p[6] || 0,
			table: 'main',
			flags: []
		};

		if ((flags & 2) && gwIp != '0.0.0.0')
			row.gateway = gwIp;

		out.push(row);
	}

	return out;
}

function hexIp6(h) {
	const g = [];

	for (let i = 0; i < 32; i += 4)
		g.push(parseInt(h.slice(i, i + 4), 16).toString(16));

	let bestStart = -1, bestLen = 1, curStart = -1, curLen = 0;

	for (let i = 0; i < 8; i++) {
		if (g[i] == '0') {
			if (curStart < 0) curStart = i;
			curLen++;
			if (curLen > bestLen) { bestStart = curStart; bestLen = curLen; }
		}
		else {
			curStart = -1;
			curLen = 0;
		}
	}

	if (bestStart >= 0)
		return g.slice(0, bestStart).join(':') + '::' + g.slice(bestStart + bestLen).join(':');

	return g.join(':');
}

function parseProcRoute6(text) {
	const out = [];

	for (const line of String(text || '').split('\n')) {
		const p = line.trim().split(/\s+/);

		if (p.length < 10 || p[0].length != 32)
			continue;

		const flags = parseInt(p[8], 16) || 0;

		if (!(flags & 1) || (flags & 0x80000000))
			continue;

		const dstIp = hexIp6(p[0]), plen = parseInt(p[1], 16) || 0, gwIp = hexIp6(p[4]);
		const row = {
			dst: dstIp == '::' && plen === 0 ? 'default' : plen === 128 ? dstIp : dstIp + '/' + plen,
			dev: p[9],
			metric: parseInt(p[5], 16) || 0,
			table: /^ff/i.test(p[0]) && plen === 8 ? 'local' : 'main',
			flags: []
		};

		if (flags & 0x00200000) row.type = 'unreachable';
		if ((flags & 2) && gwIp != '::') row.gateway = gwIp;

		out.push(row);
	}

	return out;
}

function parseRules(text) {
	const out = [];

	for (const line of String(text || '').split('\n')) {
		const m = /^\s*(\d+):\s+(.*)$/.exec(line);

		if (!m)
			continue;

		const p = m[2].trim().split(/\s+/);
		const row = { priority: +m[1] };

		for (let i = 0; i < p.length; i++) {
			const k = p[i];

			if (k == 'from' && p[i + 1]) row.src = p[++i];
			else if (k == 'to' && p[i + 1]) row.dst = p[++i];
			else if (k == 'iif' && p[i + 1]) row.iif = p[++i];
			else if (k == 'oif' && p[i + 1]) row.oif = p[++i];
			else if (k == 'fwmark' && p[i + 1]) row.fwmark = p[++i];
			else if ((k == 'lookup' || k == 'table') && p[i + 1]) row.table = p[++i];
			else if (/^(unreachable|prohibit|blackhole|throw|nat)$/.test(k)) row.action = k;
			else if (/^(goto|suppress_prefixlength|suppress_ifgroup|tos|dsfield|ipproto|sport|dport|uidrange|tun_id|realms)$/.test(k)) i++;
		}

		out.push(row);
	}

	return out;
}

async function ipCmd(fam, args, parse, fallback) {
	if (ipJson !== false) {
		try {
			const r = await fs.exec('/sbin/ip', [ fam, '-j' ].concat(args));
			const s = (r.stdout || '').trim();

			if (!r.code && s.startsWith('[')) {
				const parsed = JSON.parse(s);

				if (Array.isArray(parsed)) {
					ipJson = true;

					return parsed;
				}
			}

			if (!/address family not supported/i.test(r.stderr || ''))
				ipJson = false;
		}
		catch (e) {
			ipJson = false;
		}
	}

	try {
		const r = await fs.exec('/sbin/ip', [ fam ].concat(args));

		if (!r.code)
			return parse(r.stdout || '');

		if (args[0] == 'route' && args.includes('table')) {
			const r2 = await fs.exec('/sbin/ip', [ fam, 'route', 'show' ]);

			if (!r2.code)
				return parse(r2.stdout || '');
		}
	}
	catch (e) {}

	return fallback ? fallback() : [];
}

/* ------------------------------------------- firewall backend (fw4 / fw3) */

let fwMode = null, fwProbe = null;

function fwType() {
	if (fwMode)
		return fwMode;

	if (L.hasSystemFeature?.('firewall4'))
		return (fwMode = 'fw4');

	if (L.hasSystemFeature?.('firewall'))
		return (fwMode = 'fw3');

	return null;
}

async function fwBackend() {
	const sync = fwType();

	if (sync)
		return sync;

	if (!fwProbe)
		fwProbe = (async () => {
			const [ hasNft, hasIpt ] = await Promise.all([
				fs.stat('/usr/sbin/nft').then(() => true, () => false),
				fs.stat('/usr/sbin/iptables').then(() => true, () => false)
			]);

			if (hasNft) {
				const r = await fs.exec('/usr/sbin/nft', [ '--terse', '--json', 'list', 'ruleset' ]).catch(() => null);
				const out = (r && !r.code && r.stdout) ? r.stdout.trim() : '';

				if (out.startsWith('{') && (!hasIpt || /"fw4"|!fw4:/.test(out)))
					return (fwMode = 'fw4');
			}

			if (hasIpt)
				return (fwMode = 'fw3');

			if (hasNft)
				return (fwMode = 'fw4');

			return (fwMode = 'none');
		})();

	return fwProbe;
}

async function resetFwCounters() {
	const bk = await fwBackend();

	if (bk == 'fw4') {
		try {
			await exec('/usr/sbin/nft', [ 'reset', 'rules' ]);
		}
		catch (e) {
			try {
				await exec('/usr/sbin/nft', [ 'reset', 'counters' ]);
			}
			catch (e2) {
				throw new Error(tr('Kernel/nftables version does not support rule counter reset'));
			}
		}

		return;
	}

	if (bk == 'fw3') {
		const res = await Promise.all([
			exec('/usr/sbin/iptables', [ '-Z' ]).then(() => true, () => false),
			exec('/usr/sbin/iptables', [ '-t', 'nat', '-Z' ]).then(() => true, () => false),
			exec('/usr/sbin/iptables', [ '-t', 'mangle', '-Z' ]).then(() => true, () => false),
			exec('/usr/sbin/ip6tables', [ '-Z' ]).then(() => true, () => false),
			exec('/usr/sbin/ip6tables', [ '-t', 'nat', '-Z' ]).then(() => true, () => false),
			exec('/usr/sbin/ip6tables', [ '-t', 'mangle', '-Z' ]).then(() => true, () => false)
		]);

		if (!res.some(Boolean))
			throw new Error(tr('Failed to reset firewall counters'));

		return;
	}

	throw new Error(tr('No supported firewall backend detected'));
}

/* ----------------------------------------------------- syslog CLI fallback */

const LOG_FAC = { kern: 0, kernel: 0, user: 1, mail: 2, daemon: 3, auth: 4, syslog: 5, lpr: 6, news: 7, uucp: 8, cron: 9, authpriv: 10, ftp: 11, ntp: 12, audit: 13, alert: 14, clock: 15, local0: 16, local1: 17, local2: 18, local3: 19, local4: 20, local5: 21, local6: 22, local7: 23 };
const LOG_SEV = { emerg: 0, emergency: 0, panic: 0, alert: 1, crit: 2, critical: 2, err: 3, error: 3, warn: 4, warning: 4, notice: 5, info: 6, debug: 7 };
const LOG_MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };

function parseLogread(text) {
	const out = [], nowYear = new Date().getFullYear();
	let id = 1;

	for (const rawLine of String(text || '').split('\n')) {
		const line = rawLine.trim();

		if (!line)
			continue;

		let ts = Date.now(), rest = line;
		let m = /^[A-Z][a-z]{2}\s+([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d\d):(\d\d):(\d\d)\s+(\d{4})\s+(.*)$/.exec(line);

		if (m) {
			ts = new Date(+m[6], LOG_MON[m[1]] ?? 0, +m[2], +m[3], +m[4], +m[5]).getTime();
			rest = m[7];
		}
		else {
			m = /^([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d\d):(\d\d):(\d\d)\s+(.*)$/.exec(line);
			if (m) {
				ts = new Date(nowYear, LOG_MON[m[1]] ?? 0, +m[2], +m[3], +m[4], +m[5]).getTime();
				rest = m[6];
			}
		}

		let fac = 1, sev = 6;
		const f1 = /^([a-z0-9]+)\.([a-z]+)\s+(.*)$/i.exec(rest);
		const f2 = (!f1 || !(f1[1].toLowerCase() in LOG_FAC) || !(f1[2].toLowerCase() in LOG_SEV)) && /^[^\s:]+\s+([a-z0-9]+)\.([a-z]+)\s+(.*)$/i.exec(rest);
		const fm = (f1 && (f1[1].toLowerCase() in LOG_FAC) && (f1[2].toLowerCase() in LOG_SEV)) ? f1 : (f2 && (f2[1].toLowerCase() in LOG_FAC) && (f2[2].toLowerCase() in LOG_SEV)) ? f2 : null;

		if (fm) {
			fac = LOG_FAC[fm[1].toLowerCase()];
			sev = LOG_SEV[fm[2].toLowerCase()];
			rest = fm[3];
		}

		const isKern = fac === 0 && /^kernel:\s*/.test(rest);
		const msg = isKern ? rest.replace(/^kernel:\s*/, '') : rest;

		out.push({ id: id++, time: ts, priority: (fac << 3) | sev, source: isKern ? 0 : 1, msg });
	}

	return out.slice(-2000);
}

let logMode = null;
let tempInfoMode = null;
let wgAvailable = null;

function parseTempInfo(text) {
	const out = [];

	if (!text)
		return out;

	const parts = String(text).trim().split(/[,;\n|]+|\s+\/\s+/);

	parts.forEach((part, idx) => {
		const m = /^(?:(.*?)\s*[:=]\s*)?(-?\d+(?:\.\d+)?)\s*°?\s*C?\b/i.exec(part.trim());

		if (!m)
			return;

		const c = +m[2];

		if (!isNaN(c) && c > -50 && c < 200)
			out.push({ id: 'ti_' + idx, name: (m[1] || '').trim() || tr('Temperature'), kind: 'temperature', value: c.toFixed(1) + ' °C', raw: c });
	});

	return out;
}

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

		for (const n in l) {
			const st = l[n]?.stats || {};

			l[n].rate = measure(n, now, { tx: st.tx_bytes || 0, rx: st.rx_bytes || 0, txp: st.tx_packets || 0, rxp: st.rx_packets || 0 });
		}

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
		const raw = (await fs.read('/proc/net/nf_conntrack').catch(() => '')) || (await fs.read('/proc/net/ip_conntrack').catch(() => ''));

		if (raw) {
			const truncated = raw.length >= 65000;
			const lines = raw.split('\n');

			if (truncated && !raw.endsWith('\n'))
				lines.pop();

			const out = [], seen = new Set();

			lines.forEach((line) => {
				const p = line.trim().split(/\s+/);

				if (p.length < 5)
					return;

				const hasL3 = p[0] == 'ipv4' || p[0] == 'ipv6';
				const l3 = hasL3 ? p[0] : 'ipv4', l4 = hasL3 ? p[2] : p[0], timeout = +(hasL3 ? p[4] : p[2]) || 0;
				let i = hasL3 ? 5 : 3, st = '';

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

				if (kv.src && kv.dst) {
					const row = {
						layer3: l3, layer4: l4, state: st, timeout,
						src: kv.src, dst: kv.dst, sport: kv.sport || '', dport: kv.dport || '',
						rsrc: kv.r_src || '', rdst: kv.r_dst || '', rsport: kv.r_sport || '', rdport: kv.r_dport || '',
						obytes: firstBytes || 0, rbytes: replyBytes || 0,
						bytes: (firstBytes || 0) + (replyBytes || 0),
						opackets: firstPkts || 0, rpackets: replyPkts || 0,
						packets: (firstPkts || 0) + (replyPkts || 0),
						flags
					};

					seen.add([ l4, row.src, row.sport, row.dst, row.dport ].join('|'));
					out.push(row);
				}
			});

			if (out.length) {
				if (truncated) {
					const extra = await ubus.conntrack().catch(() => []);

					for (const c of extra || []) {
						const k = [ c.layer4, c.src, c.sport || '', c.dst, c.dport || '' ].join('|');

						if (!seen.has(k)) {
							seen.add(k);
							out.push(c);
						}
					}
				}

				return out;
			}
		}

		return ubus.conntrack().catch(() => []);
	}, 2000 ],
	ctstat: [ async () => ({
		count: +(await fs.read('/proc/sys/net/netfilter/nf_conntrack_count').catch(() => '0')).trim() || 0,
		max: +(await fs.read('/proc/sys/net/netfilter/nf_conntrack_max').catch(() => '0')).trim() || 0
	}), 5000 ],
	sensors: [ async () => {
		const list = [];
		let maxTemp = null;
		const rd = (p) => fs.read(p).then((s) => s.trim()).catch(() => '');
		const toTemp = (raw) => raw > 200 || raw < -100 ? raw / 1000 : raw;

		const [ tz, hm ] = await Promise.all([
			ubus.fileList('/sys/class/thermal').catch(() => []),
			ubus.fileList('/sys/class/hwmon').catch(() => [])
		]);

		/* thermal zones (parallel) */
		const tzRes = await Promise.all(tz.filter((x) => /^thermal_zone\d+$/.test(x.name)).map(async (e) => {
			const base = '/sys/class/thermal/' + e.name;
			const [ rawStr, typeStr ] = await Promise.all([ rd(base + '/temp'), rd(base + '/type') ]);
			const raw = +rawStr;

			if (!rawStr || isNaN(raw) || raw <= -50000 || raw >= 200000 || raw === 0)
				return null;

			const c = toTemp(raw);

			return { id: e.name, name: typeStr || e.name, kind: 'temperature', value: c.toFixed(1) + ' °C', raw: c };
		}));

		tzRes.filter(Boolean).forEach((item) => {
			list.push(item);
			if (maxTemp == null || item.raw > maxTemp) maxTemp = item.raw;
		});

		/* hwmon sensors: scan both hwmonN and hwmonN/device in parallel */
		const hmRes = await Promise.all(hm.filter((x) => /^hwmon\d+$/.test(x.name)).map(async (e) => {
			const base = '/sys/class/hwmon/' + e.name, devBase = base + '/device';
			const [ n1, n2, e1, e2 ] = await Promise.all([
				rd(base + '/name'),
				rd(devBase + '/name'),
				ubus.fileList(base).catch(() => []),
				ubus.fileList(devBase).catch(() => [])
			]);
			const chip = n1 || n2 || e.name;
			const files = new Map();

			(e2 || []).forEach((f) => { if (/^(temp|fan|in)(\d+)_input$/.test(f.name)) files.set(f.name, devBase); });
			(e1 || []).forEach((f) => { if (/^(temp|fan|in)(\d+)_input$/.test(f.name)) files.set(f.name, base); });

			return Promise.all([ ...files.entries() ].map(async ([ fname, dir ]) => {
				const m = /^(temp|fan|in)(\d+)_input$/.exec(fname);
				const [ rawStr, lbl ] = await Promise.all([ rd(dir + '/' + fname), rd(dir + '/' + m[1] + m[2] + '_label') ]);
				const raw = +rawStr;

				if (!rawStr || isNaN(raw))
					return null;

				const name = chip + (lbl ? ' / ' + lbl : ' ' + m[1] + m[2]);

				if (m[1] == 'temp' && raw > -50000 && raw < 200000 && raw !== 0) {
					const c = toTemp(raw);

					return { id: e.name + '_' + fname, chip, name, kind: 'temperature', value: c.toFixed(1) + ' °C', raw: c };
				}

				if (m[1] == 'fan')
					return { id: e.name + '_' + fname, name, kind: 'fan', value: raw + ' RPM', raw };

				if (m[1] == 'in' && raw > 0)
					return { id: e.name + '_' + fname, name, kind: 'voltage', value: (raw / 1000).toFixed(2) + ' V', raw: raw / 1000 };

				return null;
			}));
		}));

		[].concat(...hmRes).filter(Boolean).forEach((item) => {
			if (item.kind == 'temperature') {
				if (list.some((x) => x.kind == 'temperature' && Math.abs(x.raw - item.raw) < 0.05 && x.name == item.chip))
					return;

				if (maxTemp == null || item.raw > maxTemp)
					maxTemp = item.raw;
			}

			list.push({ id: item.id, name: item.name, kind: item.kind, value: item.value, raw: item.raw });
		});

		/* ImmortalWrt / LEDE autocore fallback when sysfs yields no sensors */
		if (!list.length && tempInfoMode !== 'none') {
			let text = '';

			if (tempInfoMode == null || tempInfoMode == 'ubus') {
				const r = await ubus.getTempInfo().catch(() => null);

				text = typeof(r) == 'string' ? r : (r?.result || r?.tempinfo || '');
				if (text)
					tempInfoMode = 'ubus';
			}

			if (!text && tempInfoMode !== 'ubus') {
				if (tempInfoMode == 'cli' || await fs.stat('/sbin/tempinfo').then(() => true, () => false)) {
					tempInfoMode = 'cli';
					text = await exec('/sbin/tempinfo', []).catch(() => '');
				}
				else {
					tempInfoMode = 'none';
				}
			}

			parseTempInfo(text).forEach((item) => {
				list.push(item);
				if (maxTemp == null || item.raw > maxTemp) maxTemp = item.raw;
			});
		}

		return { list, maxTemp };
	}, 5000 ],
	procs: [ () => ubus.procs(), 2000 ],
	mounts: [ () => ubus.mounts(), 5000 ],
	leds: [ () => ubus.leds(), 3000 ],
	rc: [ () => ubus.rcList(), 6000 ],
	info: [ () => ubus.info(), 2000 ],
	board: [ () => ubus.board(), 60000 ],
	wg: [ async () => {
		if (wgAvailable === false)
			return {};

		try {
			const r = await ubus.wg();

			wgAvailable = true;

			return r || {};
		}
		catch (e) {
			if (code(e) == 4 || /not found/i.test(String(e?.message || e))) {
				wgAvailable = false;

				return {};
			}

			throw e;
		}
	}, 2000 ],
	neigh4: [ () => ipCmd('-4', [ 'neigh', 'show' ], parseNeigh, () => fs.read('/proc/net/arp').then(parseProcArp).catch(() => [])), 3000 ],
	neigh6: [ () => ipCmd('-6', [ 'neigh', 'show' ], parseNeigh), 3000 ],
	route4: [ () => ipCmd('-4', [ 'route', 'show', 'table', 'all' ], parseRoutes, () => fs.read('/proc/net/route').then(parseProcRoute).catch(() => [])), 3000 ],
	route6: [ () => ipCmd('-6', [ 'route', 'show', 'table', 'all' ], parseRoutes, () => fs.read('/proc/net/ipv6_route').then(parseProcRoute6).catch(() => [])), 3000 ],
	rule4: [ () => ipCmd('-4', [ 'rule', 'show' ], parseRules), 5000 ],
	rule6: [ () => ipCmd('-6', [ 'rule', 'show' ], parseRules), 5000 ],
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
	/* firewall counters by rule name (fw4 nftables or fw3 iptables/ip6tables) */
	nft: [ async () => {
		const bk = await fwBackend(), out = {}, now = Date.now();

		if (bk == 'fw4') {
			const s = await exec('/usr/sbin/nft', [ '--terse', '--json', 'list', 'ruleset' ]);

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
		}
		else if (bk == 'fw3') {
			const tables = await Promise.all([
				exec('/usr/sbin/iptables', [ '-t', 'filter', '-L', '-v', '-n', '-x' ]).catch(() => ''),
				exec('/usr/sbin/iptables', [ '-t', 'nat', '-L', '-v', '-n', '-x' ]).catch(() => ''),
				exec('/usr/sbin/iptables', [ '-t', 'mangle', '-L', '-v', '-n', '-x' ]).catch(() => ''),
				exec('/usr/sbin/ip6tables', [ '-t', 'filter', '-L', '-v', '-n', '-x' ]).catch(() => ''),
				exec('/usr/sbin/ip6tables', [ '-t', 'nat', '-L', '-v', '-n', '-x' ]).catch(() => ''),
				exec('/usr/sbin/ip6tables', [ '-t', 'mangle', '-L', '-v', '-n', '-x' ]).catch(() => '')
			]);

			for (const txt of tables) {
				for (const line of String(txt || '').split('\n')) {
					const m = /^\s*(\d+)\s+(\d+)\s+.*?\/\*\s*!fw3:\s*(.*?)\s*\*\//.exec(line);

					if (!m || !m[3])
						continue;

					const c = out[m[3]] = out[m[3]] || { bytes: 0, packets: 0 };

					c.packets += +m[1];
					c.bytes += +m[2];
				}
			}
		}

		for (const n in out)
			out[n].rate = measure('nft:' + n, now, { tx: out[n].bytes, rx: 0, txp: out[n].packets, rxp: 0 });

		return out;
	}, 3000 ],
	/* new entries are merged by id, so only the tail is transferred; falls back to /sbin/logread */
	log: [ async () => {
		if (logMode !== 'cli') {
			try {
				const old = state.log?.value || [], last = old.length ? old[old.length - 1].id : -1;
				let l = await ubus.log(old.length ? 60 : 1000, false, true);

				logMode = 'ubus';

				if (old.length && l.length && l[0].id > last + 1)
					l = await ubus.log(1000, false, true);

				if (old.length && l.length && l[l.length - 1].id < last)
					return l;

				l = l.filter((x) => x.id > last);

				return l.length ? old.concat(l).slice(-2000) : old;
			}
			catch (e) {
				if (logMode == 'ubus')
					throw e;

				logMode = 'cli';
			}
		}

		return parseLogread(await exec('/sbin/logread', []));
	}, 1500 ]
};

const state = {};                /* name -> { value, error, at, busy } */
const watchers = new Set();
let timer = null;

function source(name) {
	return name.startsWith('uci:') ? [ () => ubus.uciGet(name.slice(4)).catch((e) => { if (code(e) == 4 || code(e) == 5) return {}; throw e; }), 5000 ] : SOURCES[name];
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
		const s = state[n], ms = source(n)?.[1];

		if (!s || (!s.busy && (s.at === 1 || (ms > 0 && Date.now() - s.at >= ms))))
			load(n);
	});
}

/*
 * watch([ names ], fn) calls fn whenever one of the sources changed and all are known. With a third
 * argument only the sources listed there have to be known. Sources defined with interval 0 load
 * once whenever a window first subscribes (0 -> 1 active watcher) and on manual refresh, without
 * periodic background polling while the window stays open.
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

	names.forEach((n) => {
		if (source(n)?.[1] === 0 && ![ ...watchers ].some((x) => x.names.includes(n)))
			load(n);
	});
	watchers.add(w);
	tick();
	w.ready();

	return w;
}

/* how long a source has been waiting for its answer */
const stalled = (name) => state[name]?.busy ? Date.now() - state[name].since : 0;

/* ubus call that gives up early: resolves to the status code, or -1 when the router does not answer */
const quick = (object, method, last) => fetchTimeout(L.env.ubuspath || '/ubus', {
	method: 'post', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'call', params: [ L.env.sessionid, object, method, {} ] }),
	keepalive: !!last
}, last ? 0 : 3000).then((r) => r.json()).then((r) => r.result?.[0] ?? 99, () => -1);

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
	ubus, exec, fetchTimeout, fwBackend, fwType, resetFwCounters, watch, get, resume: () => quick('uci', 'confirm'), stalled, probe, restoring: () => deadline, refresh, sections, section, commit, commitFile, step, flush, fmt, rates, list, empty, same, sleep, hostName,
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
