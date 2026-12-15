'use strict';
'require baseclass';
'require fs';
'require winbox.wb as wbm';
'require winbox.data as dm';
'require winbox.native as nm';
'require winbox.net as netm';

/* System, Files, Log and Tools */

const wb = wbm.api, data = dm.api, nat = nm.api, net = netm.api;
const tr = wb.tr, fmt = data.fmt, get = data.get, list = data.list, flag = net.flag;
const main = () => data.sections('system', 'system')[0];
const ntp = () => data.section('system', 'ntp') || {};

/* --------------------------------------------------------------- resources */

const R = () => get('info') || {}, B = () => get('board') || {}, M = () => R().memory || {};
const free = () => M().available || (M().free || 0) + (M().buffered || 0) + (M().cached || 0);
const pct = (a, b) => b ? 100 * a / b : 0;
const root = () => { const r = R().root || {}; return [ (r.avail ?? r.free ?? 0) * 1024, (r.total || 0) * 1024 ]; };

function fmtBuildDate(bd) {
	if (bd == null || bd === '')
		return '';

	const s = String(bd).trim();

	if (/^\d+$/.test(s)) {
		const n = +s;

		return fmt.date(n > 1e12 ? n : n * 1000);
	}

	return s;
}

const pickStr = (r, ...keys) => {
	if (r == null)
		return '';

	if (typeof(r) == 'string' || typeof(r) == 'number')
		return String(r).trim();

	for (const k of keys)
		if (r[k] != null && String(r[k]).trim())
			return String(r[k]).trim();

	return '';
};

const autocoreAvail = { cpuinfo: null, cpubench: null, onlineusers: null };

data.define('autocore', async () => {
	const u = data.ubus || {};
	const probe = (key, fn) => {
		if (autocoreAvail[key] === false || typeof(fn) != 'function')
			return Promise.resolve({});

		return Promise.resolve().then(() => fn()).then((r) => {
			autocoreAvail[key] = true;

			return r || {};
		}).catch(() => {
			if (autocoreAvail[key] === null)
				autocoreAvail[key] = false;

			return {};
		});
	};
	const [ ci, cb, ou ] = await Promise.all([
		probe('cpuinfo', u.getCPUInfo),
		probe('cpubench', u.getCPUBench),
		probe('onlineusers', u.getOnlineUsers)
	]);

	return {
		cpuinfo: pickStr(ci, 'cpuinfo', 'result'),
		cpubench: pickStr(cb, 'cpubench', 'result'),
		onlineusers: pickStr(ou, 'onlineusers', 'result')
	};
}, 10000);

const resources = {
	id: 'resources', title: 'Resources', icon: 'resources', pages: { 'admin/status/overview': '' }, src: [ 'info', 'board', 'stat', 'sensors', 'autocore' ],
	object: () => ({
		kind: 'resources', title: 'Resources', icon: 'resources', ro: true, read: () => ({}), src: [ 'info', 'board', 'stat', 'sensors', 'autocore' ],
		actions: [ { text: 'Reboot', click: () => nat.open('@reboot') } ],
		config: [
			{ text: 'Processes', click: () => nat.open('@processes') },
			{ text: 'Disks', click: () => nat.open('@disks') },
			{ text: 'Health', show: () => (get('sensors')?.list?.length || 0) > 0, click: () => nat.open('@health') },
			{ text: 'Backup & Flash', click: () => nat.open('@backup') }
		],
		tabs: [
			{ title: 'General', fields: [
				{ label: 'Uptime', live: () => fmt.time(R().uptime) },
				{ label: 'Free Memory', type: 'bar', live: () => [ fmt.bytes(free()), pct(free(), M().total) ] }, { label: 'Total Memory', live: () => fmt.bytes(M().total) },
				{ label: 'Free HDD Space', type: 'bar', live: () => [ fmt.bytes(root()[0]), pct(...root()) ] }, { label: 'Total HDD Size', live: () => fmt.bytes(root()[1]) },
				{ label: 'CPU', live: () => B().system },
				{ label: 'CPU Info', live: () => get('autocore')?.cpuinfo || '', show: () => !!get('autocore')?.cpuinfo },
				{ label: 'CPU Count', live: () => get('stat')?.cores?.length },
				{ label: 'CPU Load', type: 'bar', live: () => [ (get('stat')?.load ?? 0) + ' %', get('stat')?.load ] },
				{ label: 'Load Average', live: () => (R().load || []).map((x) => (x / 65536).toFixed(2)).join('  ') },
				{ label: 'Temperature', live: () => get('sensors')?.maxTemp != null ? get('sensors').maxTemp.toFixed(1) + ' °C' : '', show: () => get('sensors')?.maxTemp != null },
				{ label: 'Benchmark', live: () => get('autocore')?.cpubench || '', show: () => !!get('autocore')?.cpubench },
				{ label: 'Online Users', live: () => get('autocore')?.onlineusers || '', show: () => !!get('autocore')?.onlineusers },
				{ type: 'sep' },
				{ label: 'Board Name', live: () => B().model },
				{ label: 'Architecture', live: () => B().release?.target },
				{ label: 'Version', live: () => (B().release?.version || '') + (B().release?.revision ? ' (' + B().release.revision + ')' : '') },
				{ label: 'Kernel Version', live: () => B().kernel },
				{ label: 'Build Time', live: () => fmtBuildDate(B().release?.builddate) }
			] },
			{ title: 'CPU', fields: [
				{ type: 'table', cols: [ { id: 'c', text: 'CPU' }, { id: 'l', text: 'Load' } ], live: () => (get('stat')?.cores || []).map((l, i) => ({ id: 'c' + i, cells: { c: { t: 'cpu' + i, icon: 'cpu', icls: 'cyan' }, l: { t: l + ' %', pct: l } } })) },
				{ type: 'graph', step: 2, min: 100, fmt: (n) => Math.round(n) + ' %', live: () => get('stat')?.hist, series: [ { name: 'CPU Load', i: 0 } ] }
			] }
		]
	})
};

const health = {
	id: 'health', title: 'Health', icon: 'health', need: () => (get('sensors')?.list?.length || 0) > 0,
	tabs: [ {
		id: 'health', title: 'Health', src: [ 'sensors' ],
		cols: [ { id: 'n', text: 'Name' }, { id: 'k', text: 'Type' }, { id: 'v', text: 'Value', align: 'right' } ],
		rows: () => (get('sensors')?.list || []).map((s) => {
			const t = s.kind == 'temperature', icls = t ? (s.raw > 85 ? 'red' : s.raw > 75 ? 'orange' : 'green') : 'green';

			return { id: s.id, name: s.name, cls: t ? (s.raw > 85 ? 'bad' : s.raw > 75 ? 'warn' : '') : '', v: { n: { t: s.name, icon: t ? 'temp' : 'cpu', icls }, k: tr(s.kind), v: s.value } };
		})
	} ]
};

const identity = {
	id: 'identity', title: 'Identity', icon: 'router', src: [ 'uci:system' ],
	object: () => nat.uciObject({
		cfg: 'system', type: 'system', sid: () => main()?.['.name'], virtual: {}, kind: 'identity', title: 'Identity', icon: 'router', name: '', fixed: true, gone: () => false,
		tabs: [ { title: 'General', fields: [ { id: 'hostname', label: 'Identity', req: true, valid: 'hostname' }, { id: 'description', label: 'Description', opt: true }, { id: 'notes', label: 'Notes', type: 'area', rows: 4 } ] } ]
	})
};

const clock = {
	id: 'clock', title: 'Clock', icon: 'time', src: [ 'uci:system', 'info', 'zones' ], pages: { 'admin/system/system': '' },
	object: () => {
		const now = () => new Date((R().localtime || 0) * 1000), p = (n) => String(n).padStart(2, '0');
		const on = (k, def) => ({ get: () => nat.isOn(ntp()[k], def), put: (tx, id, v) => tx.set('system', 'ntp', { [k]: v ? '1' : '0' }) });

		return nat.uciObject({
			cfg: 'system', type: 'system', sid: () => main()?.['.name'], virtual: {}, kind: 'clock', title: 'Clock', icon: 'time', name: '', fixed: true, gone: () => false, src: [ 'info' ],
			actions: [ { text: 'Set from Browser', click: () => data.ubus.setLocaltime(Math.floor(Date.now() / 1000)).then(() => data.refresh('info')) } ],
			config: [ { text: 'Identity', click: () => nat.open('@identity') }, { text: 'Logging', click: () => nat.open('@logging') } ],
			tabs: [
				{ title: 'Time', fields: [
					{ label: 'Time', live: () => p(now().getUTCHours()) + ':' + p(now().getUTCMinutes()) + ':' + p(now().getUTCSeconds()) }, { label: 'Date', live: () => now().getUTCFullYear() + '-' + p(now().getUTCMonth() + 1) + '-' + p(now().getUTCDate()) },
					{ id: 'zonename', label: 'Time Zone Name', type: 'combo', custom: true, def: 'UTC', keep: true, items: () => [ 'UTC' ].concat(Object.keys(get('zones') || {}).filter((z) => z != 'UTC')), put: (tx, id, v) => tx.set('system', id, { zonename: v, timezone: (get('zones') || {})[v]?.tzstring || 'UTC' }) }
				] },
				{ title: 'NTP', fields: [
					Object.assign({ id: 'ntpc', label: 'NTP Client', type: 'check' }, on('enabled', true)), { id: 'servers', label: 'NTP Servers', multi: true, valid: 'host', get: () => list(ntp().server), put: (tx, id, v) => tx.set('system', 'ntp', { server: v }) }, Object.assign({ id: 'ntpd', label: 'Use Servers from DHCP', type: 'check' }, on('use_dhcp', true)), Object.assign({ id: 'ntps', label: 'NTP Server', type: 'check', help: 'Answer time requests of the local network' }, on('enable_server', false))
				] }
			]
		});
	}
};

const logging = {
	id: 'logging', title: 'Logging', icon: 'log', src: [ 'uci:system' ],
	object: () => nat.uciObject({
		cfg: 'system', type: 'system', sid: () => main()?.['.name'], virtual: {}, kind: 'logging', title: 'Logging', icon: 'log', name: '', fixed: true, gone: () => false,
		tabs: [ { title: 'General', fields: [
			{ id: 'log_size', label: 'Buffer Size', opt: true, valid: 'uint', post: 'KiB' }, { id: 'log_ip', label: 'Remote Address', opt: true, valid: 'ip' }, { id: 'log_port', label: 'Remote Port', opt: true, valid: 'port', show: (v) => !!v.log_ip }, { id: 'log_proto', label: 'Remote Protocol', type: 'combo', def: 'udp', items: [ 'udp', 'tcp' ], show: (v) => !!v.log_ip }, { id: 'log_file', label: 'File', opt: true },
			{ id: 'conloglevel', label: 'Console Level', type: 'combo', def: '', items: [ { value: '', text: tr('default') } ].concat([ 'debug', 'info', 'notice', 'warning', 'error', 'critical', 'alert', 'emergency' ].map((t, i) => ({ value: String(8 - i), text: tr(t) }))) }, { id: 'cronloglevel', label: 'Scheduler Level', type: 'combo', def: '', items: [ { value: '', text: tr('default') }, { value: '7', text: tr('debug') }, { value: '8', text: tr('normal') }, { value: '9', text: tr('off') } ] }
		] } ]
	})
};

const password = {
	id: 'password', title: 'Password', icon: 'admin', pages: { 'admin/system/admin': '' },
	object: () => {
		const user = () => L.env.username || 'root';

		return {
			kind: 'password', title: 'Password', icon: 'admin', only: true, ok: 'Change Password', focus: true, read: () => ({ p1: '', p2: '' }),
			config: [ { text: 'SSH Keys', click: () => nat.open('@sshkeys') }, { text: 'IP Services', click: () => nat.open('@services') } ],
			tabs: [ { title: 'General', fields: [ { label: 'User', live: user }, { id: 'p1', label: 'New Password', type: 'secret', req: true }, { id: 'p2', label: 'Confirm Password', type: 'secret', req: true, valid: (v, all) => v == all.p1 ? null : tr('the passwords do not match') } ] } ],
			save: async (v) => {
				if (!await data.ubus.setPassword(user(), v.p1))
					throw new Error(tr('The password could not be changed'));

				nat.event(tr('Password changed'), 'ok');
			}
		};
	}
};

/* ---------------------------------------------------------- files as tables */

const KEYS = '/etc/dropbear/authorized_keys', CRON = '/etc/crontabs/root';
const lines = (s) => String(s || '').split('\n').filter((l) => l.trim());
const putFile = (label, path, l, o) => data.commitFile(label, path, l.length ? l.join('\n') + '\n' : '', o);

data.define('sshkeys', () => fs.read(KEYS).catch(() => ''), 8000);
data.define('zones', () => data.ubus.timezones(), 600000);
data.define('rclocal', () => fs.read('/etc/rc.local').catch(() => ''), 10000);

const sshkeys = {
	id: 'sshkeys', title: 'SSH Keys', icon: 'ssh', pages: { 'admin/system/admin/sshkeys': 'keys' },
	tabs: [ {
		id: 'keys', title: 'SSH Keys', src: [ 'sshkeys' ], cols: [ { id: 'c', text: 'Key Owner' }, { id: 't', text: 'Key Type' }, { id: 'k', text: 'Key' } ],
		rows: () => lines(get('sshkeys')).map((l) => { const m = /^(?:(.*)\s)?((?:ssh|ecdsa|sk)-\S+)\s+(\S+)\s*(.*)$/.exec(l) || [ 0, '', '', l, '' ]; return { id: l, name: m[4] || m[2], v: { c: { t: m[4] || tr('unnamed'), icon: 'key', icls: 'cyan' }, t: m[2], k: m[3].slice(-32) } }; }),
		add: () => ({ kind: 'sshkey', title: 'SSH Key', icon: 'ssh', isNew: true, read: () => ({ key: '' }), tabs: [ { title: 'General', fields: [ { id: 'key', label: 'Public Key', type: 'area', rows: 6, req: true, wrap: true, valid: (v) => /^((.*\s)?(ssh|ecdsa|sk)-\S+\s+[A-Za-z0-9+\/]+=*)/.test(v.trim()) ? null : tr('not a public key') } ] } ], save: (v) => { const k = v.key.trim().replace(/\s*\n\s*/g, ''), m = /^(?:(.*)\s)?((?:ssh|ecdsa|sk)-\S+)\s+(\S+)\s*(.*)$/.exec(k); return putFile(tr('add') + ': ' + tr('SSH Key') + (m?.[4] ? ' ' + m[4] : ''), KEYS, lines(get('sshkeys')).concat(k), { mode: 384, src: 'sshkeys' }); } }),
		remove: (rows) => putFile(tr('remove') + ': ' + rows.map((r) => r.name).join(', '), KEYS, lines(get('sshkeys')).filter((l) => !rows.some((r) => r.id == l)), { mode: 384, src: 'sshkeys' })
	} ]
};

const CRON_SPECIAL = [ '@reboot', '@yearly', '@annually', '@monthly', '@weekly', '@daily', '@midnight', '@hourly' ];
const CRE = /^(#\s*)?((?:[\d*\/,-]+|[a-z]{3}(?:[-,][a-z]{3})*)\s+(?:[\d*\/,-]+)\s+(?:[\d*\/,-]+)\s+(?:[\d*\/,-]+|[a-z]{3}(?:[-,][a-z]{3})*)\s+(?:[\d*\/,-]+|[a-z]{3}(?:[-,][a-z]{3})*)|@(?:reboot|yearly|annually|monthly|weekly|daily|midnight|hourly))\s+(.+)$/i;
const saveCron = (label, l) => putFile(label, CRON, l, { src: 'cron', reload: [ '/etc/init.d/cron', 'reload' ] });
const cronValid = (max) => (v) => /^(\*|[\d,-]+|[a-z]{3}([-,][a-z]{3})*)(\/\d+)?$/i.test(v) && !(v.match(/\d+/g) || []).some((n) => +n > max) ? null : tr('*, number, range or */step');

function cronObject(line, copy) {
	const parseLine = () => {
		const mm = CRE.exec(line || '') || [];
		const rawSpec = /^@\w+$/i.test(mm[2] || '') ? mm[2] : '';
		const spec = rawSpec ? (CRON_SPECIAL.find((s) => s == rawSpec.toLowerCase()) || rawSpec) : '';
		const at = spec ? null : (mm[2] || '').split(/\s+/);

		return { mm, spec, at };
	};
	const init = parseLine(), isNew = !line || copy;
	const isCustom = (v) => !v.sched;
	const schedItems = (v) => {
		const items = [ { value: '', text: tr('Custom') } ].concat(CRON_SPECIAL.map((s) => ({ value: s, text: s })));

		if (v.sched && !CRON_SPECIAL.includes(v.sched))
			items.push({ value: v.sched, text: v.sched });

		return items;
	};

	return {
		kind: 'cron', title: 'Scheduler', icon: 'cron', name: init.mm[3]?.slice(0, 40), isNew, toggle: true, src: [ 'cron' ], gone: () => !lines(get('cron')).includes(line),
		read: () => {
			const { mm, spec, at } = parseLine();

			return { '.on': !mm[1], sched: spec, min: at?.[0] || '0', hour: at?.[1] || '*', day: at?.[2] || '*', mon: at?.[3] || '*', wday: at?.[4] || '*', cmd: mm[3] || '' };
		},
		tabs: [ { title: 'General', fields: [
			{ id: 'sched', label: 'Schedule', type: 'combo', items: schedItems },
			{ id: 'min', label: 'Minute', req: true, valid: cronValid(59), show: isCustom },
			{ id: 'hour', label: 'Hour', req: true, valid: cronValid(23), show: isCustom },
			{ id: 'day', label: 'Day', req: true, valid: cronValid(31), show: isCustom },
			{ id: 'mon', label: 'Month', req: true, valid: cronValid(12), show: isCustom },
			{ id: 'wday', label: 'Week Day', req: true, valid: cronValid(7), help: '0 and 7 are Sunday', show: isCustom },
			{ id: 'cmd', label: 'On Event', type: 'area', rows: 3, req: true }
		] } ],
		copy: () => cronObject(line, true), remove: () => { const cur = parseLine().mm[3]; return saveCron(tr('remove') + ': ' + tr('Scheduler') + (cur ? ' ' + cur.slice(0, 40) : ''), lines(get('cron')).filter((l) => l != line)); },
		save: (v) => {
			const expr = v.sched ? v.sched.trim() : [ v.min, v.hour, v.day, v.mon, v.wday ].join(' ');
			const n = (v['.on'] ? '' : '# ') + expr + ' ' + v.cmd.trim().replace(/\s*\n\s*/g, '; '), l = lines(get('cron'));

			return saveCron(tr(isNew ? 'add' : 'change') + ': ' + tr('Scheduler') + ' ' + v.cmd.trim().slice(0, 40), isNew ? l.concat(n) : l.map((x) => x == line ? n : x)).then(() => { line = n; });
		}
	};
}

const scheduler = {
	id: 'scheduler', title: 'Scheduler', icon: 'cron', pages: { 'admin/system/crontab': 'scheduler' },
	tabs: [ {
		id: 'scheduler', title: 'Scheduler', src: [ 'cron' ], cols: [ { id: 'cmd', text: 'On Event', max: 420 }, { id: 'min', text: 'Minute' }, { id: 'hour', text: 'Hour' }, { id: 'day', text: 'Day' }, { id: 'mon', text: 'Month' }, { id: 'wday', text: 'Week Day' } ],
		rows: () => lines(get('cron')).map((l) => [ l, CRE.exec(l) ]).filter(([ , m ]) => m).map(([ l, m ]) => { const a = m[2].split(/\s+/); return { id: l, name: m[3], disabled: !!m[1], v: { cmd: { t: m[3], icon: 'sched', icls: m[1] ? 'fade' : 'cyan' }, min: a[0], hour: a[1], day: a[2], mon: a[3], wday: a[4] } }; }),
		open: (r) => cronObject(r.id), add: () => cronObject(null), remove: (rows) => saveCron(tr('remove') + ': ' + rows.map((r) => r.name.slice(0, 30)).join(', '), lines(get('cron')).filter((l) => !rows.some((r) => r.id == l))),
		toggle: (rows, on) => saveCron(tr(on ? 'enable' : 'disable') + ': ' + rows.map((r) => r.name.slice(0, 30)).join(', '), lines(get('cron')).map((l) => rows.some((r) => r.id == l) ? (on ? '' : '# ') + l.replace(/^#\s*/, '') : l))
	} ]
};

/* ------------------------------------------------------ services, processes */

const rc = (rows, action) => nat.run(async () => { for (const r of rows) await data.ubus.rcInit(r.id, action); await data.sleep(400); await data.refresh('rc'); });

const startup = {
	id: 'startup', title: 'Services', icon: 'startup', pages: { 'admin/system/startup': 'services' },
	tabs: [ {
		id: 'services', title: 'Services', src: [ 'rc' ], cols: [ { id: 'f', text: '' }, { id: 'name', text: 'Name' }, { id: 's', text: 'Status' }, { id: 'b', text: 'Start on Boot' }, { id: 'p', text: 'Start Priority', align: 'right' }, { id: 'q', text: 'Stop Priority', align: 'right' } ],
		rows: () => Object.keys(get('rc') || {}).map((n) => { const s = get('rc')[n]; return { id: n, name: n, disabled: !s.enabled && !s.running, v: { f: flag((s.enabled ? '' : 'X') + (s.running ? 'R' : '')), name: { t: n, icon: 'svc', icls: s.running ? 'green' : 'fade' }, s: s.running == null ? '' : tr(s.running ? 'running' : 'stopped'), b: tr(s.enabled ? 'yes' : 'no'), p: s.start, q: s.stop } }; }).sort((a, b) => a.id < b.id ? -1 : 1),
		toggle: (rows, on) => rc(rows, on ? 'enable' : 'disable'), actions: (rows) => [ [ 'Start', 'start' ], [ 'Stop', 'stop' ], [ 'Restart', 'restart' ], [ 'Reload', 'reload' ] ].map(([ text, a ]) => ({ text, enabled: rows.length > 0, click: () => rc(rows, a) })),
		config: () => [ { text: 'Startup Script', config: true, click: () => nat.run(() => data.load('rclocal').then(() => nat.openObject({ kind: 'rclocal', path: '@startup/rc:local', title: 'Startup Script', icon: 'startup', src: [ 'rclocal' ], read: () => ({ text: get('rclocal') }), tabs: [ { title: 'General', fields: [ { id: 'text', label: 'Commands run after boot, before "exit 0"', type: 'area', rows: 14 } ] } ], save: (v) => data.commitFile(tr('change') + ': ' + tr('Startup Script'), '/etc/rc.local', v.text.replace(/\r/g, '').replace(/\n*$/, '\n'), { src: 'rclocal' }) }))) } ]
	} ]
};

const kill = (rows, sig) => nat.run(async () => { for (const r of rows) await fs.exec('/bin/kill', [ '-' + sig, String(r.id) ]); await data.refresh('procs'); });

function fmtCpu(v) {
	if (v == null || v === '')
		return '';

	if (typeof(v) == 'number')
		return isNaN(v) ? '' : v + ' %';

	const s = String(v).trim();

	return !s ? '' : s.includes('%') ? s.replace(/\s*%/, ' %') : s + ' %';
}

function parseVsz(v) {
	if (typeof(v) == 'number')
		return isNaN(v) ? 0 : Math.max(0, v) * 1024;

	const m = /^\s*([\d.]+)\s*([kmgt])?b?\s*$/i.exec(String(v ?? ''));

	if (!m)
		return 0;

	const n = parseFloat(m[1]), u = (m[2] || 'k').toLowerCase();
	const mul = u == 't' ? 1024 ** 4 : u == 'g' ? 1024 ** 3 : u == 'm' ? 1024 ** 2 : 1024;

	return isNaN(n) ? 0 : Math.round(n * mul);
}

const processes = {
	id: 'processes', title: 'Processes', icon: 'cpu', pages: { 'admin/status/processes': 'processes' },
	tabs: [ {
		id: 'processes', title: 'Processes', src: [ 'procs' ], cols: [ { id: 'cmd', text: 'Command', max: 420 }, { id: 'cpu', text: 'CPU', align: 'right' }, { id: 'mem', text: 'Memory', align: 'right' }, { id: 'pid', text: 'PID', align: 'right' }, { id: 'u', text: 'User' } ],
		rows: () => (get('procs') || []).map((p) => {
			const cmd = String(p.COMMAND || ''), bytes = parseVsz(p.VSZ), pid = String(p.PID ?? '');

			return { id: pid, name: cmd.split(' ')[0], v: { cmd: { t: cmd, icon: 'cpu', icls: /^\[/.test(cmd) ? 'fade' : 'green' }, cpu: fmtCpu(p['%CPU']), mem: { t: fmt.bytes(bytes), k: String(1e15 + bytes) }, pid, u: p.USER || '' } };
		}),
		actions: (rows) => [ { text: 'Terminate', enabled: rows.length > 0, click: () => kill(rows, 15) }, { text: 'Kill', enabled: rows.length > 0, click: () => kill(rows, 9) }, { text: 'Reload', enabled: rows.length > 0, click: () => kill(rows, 1) } ]
	} ]
};

const disks = {
	id: 'disks', title: 'Disks', icon: 'mounts',
	tabs: [ {
		id: 'disks', title: 'Disks', src: [ 'mounts' ], cols: [ { id: 'm', text: 'Mount Point' }, { id: 'd', text: 'Device' }, { id: 's', text: 'Size', align: 'right' }, { id: 'f', text: 'Free', align: 'right' }, { id: 'u', text: 'Used' } ],
		rows: () => (get('mounts') || []).filter((m, i, l) => l.findIndex((x) => x.mount == m.mount) == i).map((m) => { const used = m.size ? Math.round(100 * (m.size - m.free) / m.size) : 0; return { id: m.mount, name: m.mount, v: { m: { t: m.mount, icon: 'disk', icls: 'cyan' }, d: m.device, s: fmt.bytes(m.size), f: fmt.bytes(m.avail ?? m.free), u: { t: used + ' %', pct: used } } }; }),
		config: () => [ nat.hasPage('admin/system/mounts') && { text: 'Mount Points', config: true, click: () => nat.openPage('admin/system/mounts') } ]
	} ]
};

/* -------------------------------------------------------------------- leds */

const ledObject = (sid, preset) => {
	const s = data.section('system', sid) || {}, L = () => get('leds') || {}, is = (t) => (v) => v.trigger == t;

	return nat.uciObject({
		cfg: 'system', type: 'led', sid, kind: 'led', title: 'LED', icon: 'leds', name: s.name || s.sysfs, namer: (v) => v.name, preset, path: sid ? '@leds/led:' + sid : null, src: [ 'leds', 'netdev' ],
		tabs: [ { title: 'General', fields: [
			{ id: 'name', label: 'Name', req: true }, { id: 'sysfs', label: 'LED', type: 'combo', custom: true, req: true, items: () => Object.keys(L()).sort().map((n) => ({ value: n, text: n, icon: 'led', icls: L()[n].brightness ? 'green' : 'fade' })) },
			{ id: 'trigger', label: 'Type', type: 'combo', custom: true, def: 'none', keep: true, items: (v) => list(L()[v.sysfs]?.triggers).length ? L()[v.sysfs].triggers : [ 'none', 'default-on', 'heartbeat', 'timer', 'netdev' ] }, { id: 'default', label: 'Default State On', type: 'check', show: is('none') },
			{ id: 'dev', label: 'Interface', type: 'combo', custom: true, items: net.devItems(), show: is('netdev') }, { id: 'mode', label: 'Mode', type: 'combo', multi: true, join: true, items: [ 'link', 'tx', 'rx', 'link_10', 'link_100', 'link_1000', 'link_2500', 'link_10000' ], show: is('netdev') }, { id: 'delayon', label: 'On Delay', opt: true, valid: 'uint', post: 'ms', show: is('timer') }, { id: 'delayoff', label: 'Off Delay', opt: true, valid: 'uint', post: 'ms', show: is('timer') }
		] } ]
	});
};

const leds = {
	id: 'leds', title: 'LEDs', icon: 'leds', need: () => Object.keys(get('leds') || {}).length > 0 || data.sections('system', 'led').length > 0, pages: { 'admin/system/leds': 'leds' }, objects: { led: { src: [ 'uci:system', 'leds', 'netdev' ], make: (s) => ledObject(s) } },
	tabs: [ {
		id: 'leds', title: 'LEDs', src: [ 'uci:system', 'leds' ], cols: [ { id: 'n', text: 'Name' }, { id: 'l', text: 'LED' }, { id: 't', text: 'Type' }, { id: 'd', text: 'Interface' }, { id: 'm', text: 'Mode' } ],
		rows: () => data.sections('system', 'led').map((s) => ({ id: s['.name'], sid: s['.name'], name: s.name, v: { n: { t: s.name || '', icon: 'led', icls: get('leds')?.[s.sysfs]?.brightness ? 'green' : 'fade' }, l: s.sysfs, t: s.trigger || 'none', d: s.dev, m: list(s.mode).join(', ') } })),
		open: (r) => ledObject(r.sid), add: () => ledObject(null, { mode: [ 'link', 'tx', 'rx' ], trigger: 'netdev' }), remove: (rows) => nat.uci.remove('system', rows)
	} ]
};

/* ----------------------------------------------------------------- history */

data.define('history', async () => data.history(), 1000);

const history = {
	id: 'history', title: 'History', icon: 'history',
	tabs: [ {
		id: 'history', title: 'History', src: [ 'history' ], cols: [ { id: 'f', text: '' }, { id: 'a', text: 'Action' }, { id: 't', text: 'Time' } ],
		rows: () => data.history().list.map((h, i) => ({ id: 'h' + i, i, disabled: i >= data.history().at, v: { f: flag(i >= data.history().at ? 'R' : 'U'), a: h.label, t: fmt.date(h.time) } })).reverse(),
		actions: () => [ { text: 'Undo', enabled: data.undoable(), click: () => nat.run(() => data.step(true).then(() => data.refresh('history'))) }, { text: 'Redo', enabled: data.redoable(), click: () => nat.run(() => data.step(false).then(() => data.refresh('history'))) } ]
	} ]
};

/* ---------------------------------------------------------- backup & flash */

const base = (p) => p.replace(/\/+$/, '').split('/').pop();
const joinPath = (dir, name) => (dir == '/' ? '' : dir) + '/' + name;
const TEXT = 256 * 1024;
let cwd = wb.store('cwd') || '/root';

data.define('files', () => data.ubus.fileList(cwd), 5000);

const enter = (p) => { cwd = p.replace(/\/+$/, '') || '/'; wb.store('cwd', cwd); return data.refresh('files'); };

function cgi(path, fields) {
	const f = E('form', { 'method': 'post', 'action': L.env.cgi_base + path, 'enctype': 'application/x-www-form-urlencoded', 'style': 'display:none' }, Object.keys(fields).map((k) => E('input', { 'type': 'hidden', 'name': k, 'value': fields[k] })));

	document.body.appendChild(f);
	f.submit();
	f.remove();
}

async function uploadOne(file, dest) {
	const d = new FormData();

	d.append('sessionid', L.env.sessionid);
	d.append('filename', dest);
	d.append('filedata', file);

	const r = await fetch(L.env.cgi_base + '/cgi-upload', { method: 'post', body: d }), j = await r.json().catch(() => ({}));

	if (!r.ok || j.failure)
		throw new Error(j.message || r.statusText);
}

const downloadBackup = () => cgi('/cgi-backup', { sessionid: L.env.sessionid });

async function restoreBackup() {
	const f = await wb.pickFile('.tar.gz,.tgz');

	if (!f)
		return;

	await uploadOne(f, '/tmp/backup.tar.gz');

	if (!await wb.dialog({ title: tr('Restore Backup'), ok: tr('Restore'), body: E('span', {}, [ tr('Restore configuration from "%s" ?').replace('%s', f.name) ]) }))
		return;

	await data.exec('/sbin/sysupgrade', [ '-r', '/tmp/backup.tar.gz' ]);
	nat.event(tr('Backup restored'), 'ok');

	if (await wb.dialog({ title: tr('Reboot'), ok: tr('Reboot'), body: E('span', {}, [ tr('Backup restored. Do you want to reboot the router now?') ]) }))
		await data.ubus.reboot();
}

async function resetConfig() {
	if (await wb.dialog({ title: tr('Reset Configuration'), buttons: [ { text: tr('Cancel'), value: false, focus: true }, { text: tr('Reset'), cls: 'red', value: true } ], body: E('span', {}, [ tr('Do you really want to reset the router to factory defaults?') ]) }))
		await data.exec('/sbin/firstboot', [ '-y' ]).then(() => data.ubus.reboot());
}

const backup = {
	id: 'backup', title: 'Backup & Flash', icon: 'backup', pages: { 'admin/system/flash': '', 'admin/system/flashops': '' }, src: [ 'board' ],
	object: () => ({
		kind: 'backup', title: 'Backup & Flash', icon: 'backup', ro: true, read: () => ({}), src: [ 'board' ],
		actions: [
			{ text: 'Reboot', click: () => nat.open('@reboot') },
			{ text: 'Shutdown', click: () => nat.open('@shutdown') }
		],
		config: [
			{ text: 'Files', click: () => nat.open('@files') },
			{ text: 'Resources', click: () => nat.open('@resources') }
		],
		tabs: [ { title: 'General', fields: [
			{ label: 'Board', live: () => B().model },
			{ label: 'Version', live: () => (B().release?.version || '') + (B().release?.revision ? ' (' + B().release.revision + ')' : '') },
			{ label: 'Kernel', live: () => B().kernel },
			{ type: 'sep' },
			{ label: 'Backup', type: 'button', text: 'Download Backup', click: downloadBackup },
			{ label: 'Restore', type: 'button', text: 'Restore Backup', click: () => nat.run(restoreBackup) },
			{ label: 'Factory Defaults', type: 'button', text: 'Reset Configuration', click: () => nat.run(resetConfig) },
			{ label: 'Firmware', type: 'button', text: 'Flash Firmware', click: () => nat.openPage((nat.hasPage('admin/system/flash') ? 'admin/system/flash' : nat.hasPage('admin/system/flashops') ? 'admin/system/flashops' : 'admin/system/flash') + '?luci') }
		] } ]
	})
};

/* ------------------------------------------------------------------- files */

const rmFile = (p) => (typeof(fs.remove) == 'function' ? fs.remove(p) : Promise.reject()).catch(() => data.exec('/bin/rm', [ '-rf', p ]));

function diskFreePct() {
	const mnts = (get('mounts') || []).filter((m) => m.size > 0 && (cwd == m.mount || cwd.startsWith(m.mount == '/' ? '/' : m.mount + '/'))).sort((a, b) => b.mount.length - a.mount.length);

	if (mnts.length) {
		const m = mnts[0], avail = m.avail ?? m.free ?? 0;

		return Math.round(wb.clamp(100 * avail / m.size, 0, 100)) + '% free';
	}

	const [ avail, total ] = root();

	return total > 0 ? Math.round(wb.clamp(100 * avail / total, 0, 100)) + '% free' : '';
}

function openFileTransfer(totalCount) {
	const curText = E('div', { 'class': 'xf-cur', 'style': 'font-weight:var(--w5);overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, [ tr('Preparing...') ]);
	const curFill = E('i', { 'style': 'display:block;height:100%;width:0%;background:var(--cyan);border-radius:3px;transition:width .08s linear' });
	const curBar = E('div', { 'class': 'wbpg', 'style': 'height:6px;background:var(--borderlight,rgba(128,128,128,.25));border-radius:3px;overflow:hidden;width:100%' }, [ curFill ]);
	const totText = E('div', { 'class': 'xf-tot', 'style': 'color:var(--fade);margin-top:4px', 'hidden': totalCount <= 1 }, [ tr('Total progress: %d from %d').replace('%d', 0).replace('%d', totalCount) ]);
	const totFill = E('i', { 'style': 'display:block;height:100%;width:0%;background:var(--cyan);border-radius:3px;transition:width .08s linear' });
	const totBar = E('div', { 'class': 'wbpg', 'style': 'height:6px;background:var(--borderlight,rgba(128,128,128,.25));border-radius:3px;overflow:hidden;width:100%', 'hidden': totalCount <= 1 }, [ totFill ]);

	let cancelled = false, activeXhr = null;
	const cancel = () => {
		if (cancelled)
			return;

		cancelled = true;
		try { activeXhr?.abort(); } catch (e) {}
		close();
	};

	const dlg = E('div', { 'class': 'wbdlg wb-xfer', 'role': 'dialog', 'aria-modal': 'true', 'style': wb.legacy ? 'width:380px' : 'width:calc(400 * var(--f))' }, [
		E('div', { 'class': 't' }, [
			E('span', {}, [ tr('File Transfer') ]),
			wb.btn({ icon: 'close', cls: 'flat', title: tr('Cancel'), click: cancel })
		]),
		E('div', { 'class': 'c', 'style': 'display:flex;flex-direction:column;gap:6px' }, [ curText, curBar, totText, totBar ]),
		E('div', { 'class': 'b' }, [ wb.btn({ text: tr('Cancel'), cls: 'w64', click: cancel }) ])
	]);
	const ov = E('div', { 'class': 'wbov' }, [ dlg ]);

	document.body.appendChild(ov);
	wb.ondialog?.(1);

	let closed = false;
	const close = () => {
		if (closed)
			return;

		closed = true;
		ov.remove();
		wb.ondialog?.(-1);
	};

	return {
		get cancelled() { return cancelled; },
		setXhr(xhr) { activeXhr = xhr; },
		progress(label, loaded, total, idx) {
			const p = total > 0 ? wb.clamp(100 * loaded / total, 0, 100) : 0;

			curText.textContent = label + (total > 0 ? ' (' + fmt.bytes(loaded) + ' / ' + fmt.bytes(total) + ')' : loaded > 0 ? ' (' + fmt.bytes(loaded) + ')' : '');
			curFill.style.width = p.toFixed(1) + '%';

			if (totalCount > 1) {
				totText.textContent = tr('Total progress: %d from %d').replace('%d', idx).replace('%d', totalCount);
				totFill.style.width = wb.clamp(100 * ((idx + p / 100) / totalCount), 0, 100).toFixed(1) + '%';
			}
		},
		close
	};
}

function uploadWithXhr(file, dest, xfer, idx) {
	return new Promise((resolve, reject) => {
		const d = new FormData();

		d.append('sessionid', L.env.sessionid);
		d.append('filename', dest);
		d.append('filedata', file);

		const xhr = new XMLHttpRequest();

		xfer.setXhr(xhr);
		xfer.progress(tr('Uploading') + ': ' + file.name, 0, file.size || 0, idx);
		xhr.open('POST', L.env.cgi_base + '/cgi-upload', true);
		xhr.upload.onprogress = (ev) => {
			if (!xfer.cancelled)
				xfer.progress(tr('Uploading') + ': ' + file.name, ev.loaded, ev.lengthComputable ? ev.total : (file.size || 0), idx);
		};
		xhr.onload = () => {
			let j = {};

			try { j = JSON.parse(xhr.responseText || '{}'); } catch (e) {}

			if (xhr.status >= 200 && xhr.status < 300 && !j.failure)
				resolve(j);
			else
				reject(new Error(j.message || xhr.statusText || tr('Upload failed')));
		};
		xhr.onerror = () => reject(new Error(tr('Upload failed')));
		xhr.onabort = () => resolve(null);
		xhr.send(d);
	});
}

function downloadWithXhr(path, filename, sizeHint, xfer, idx) {
	return new Promise((resolve, reject) => {
		const body = new URLSearchParams({ sessionid: L.env.sessionid, path, filename }).toString();
		const xhr = new XMLHttpRequest();

		xfer.setXhr(xhr);
		xfer.progress(tr('Downloading') + ': ' + filename, 0, sizeHint || 0, idx);
		xhr.open('POST', L.env.cgi_base + '/cgi-download', true);
		xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
		xhr.responseType = 'blob';
		xhr.onprogress = (ev) => {
			if (!xfer.cancelled)
				xfer.progress(tr('Downloading') + ': ' + filename, ev.loaded, ev.lengthComputable ? ev.total : (sizeHint || 0), idx);
		};
		xhr.onload = () => {
			if (xhr.status >= 200 && xhr.status < 300 && xhr.response) {
				const u = URL.createObjectURL(xhr.response), a = E('a', { 'href': u, 'download': filename });

				document.body.appendChild(a);
				a.click();
				a.remove();
				setTimeout(() => URL.revokeObjectURL(u), 3000);
				resolve(true);
			}
			else {
				reject(new Error(xhr.statusText || tr('Download failed')));
			}
		};
		xhr.onerror = () => reject(new Error(tr('Download failed')));
		xhr.onabort = () => resolve(false);
		xhr.send(body);
	});
}

async function upload(files, dir) {
	const list = Array.from(files || []);

	if (!list.length)
		return;

	const xfer = openFileTransfer(list.length);

	try {
		for (let i = 0; i < list.length && !xfer.cancelled; i++) {
			const f = list[i];
			const res = await uploadWithXhr(f, joinPath(dir, f.name), xfer, i);

			if (res && !xfer.cancelled)
				nat.event(tr('Uploaded') + ': ' + f.name, 'ok');
		}
	}
	finally {
		xfer.close();
		await data.refresh('files', 'info', 'mounts').catch(() => data.refresh('files'));
	}
}

const pick = () => { const dir = cwd, i = E('input', { 'type': 'file', 'multiple': true, 'change': () => nat.run(() => upload(i.files, dir)) }); i.click(); };
const down = (r) => nat.run(() => downloadRows([ r ]));

async function downloadRows(rows) {
	if (!rows.length)
		return;

	const xfer = openFileTransfer(rows.length);

	try {
		for (let i = 0; i < rows.length && !xfer.cancelled; i++) {
			const r = rows[i];

			if (r.dir) {
				const parent = r.path.replace(/\/[^\/]+$/, '') || '/', name = base(r.path);

				xfer.progress(tr('Archiving') + ': ' + name + '.tar.gz', 0, 0, i);
				await data.exec('/bin/tar', [ '-czf', '/tmp/wb-dl.tar.gz', '-C', parent, name ]);
				if (xfer.cancelled)
					break;
				const st = await fs.stat('/tmp/wb-dl.tar.gz').catch(() => null);

				await downloadWithXhr('/tmp/wb-dl.tar.gz', name + '.tar.gz', st?.size || 0, xfer, i);
			}
			else {
				await downloadWithXhr(r.path, base(r.path), r.size || 0, xfer, i);
			}
		}
	}
	finally {
		xfer.close();
	}
}

async function editFile(r) {
	if (r.size > TEXT)
		return down(r);

	const text = await fs.read(r.path);

	if (/\0/.test(text))
		return down(r);

	nat.openObject({
		kind: 'file', path: null, title: 'File', icon: 'files', name: base(r.path), read: () => ({ text }), focus: true,
		actions: [ { text: 'Download', click: () => down(r) } ],
		tabs: [ { title: 'General', fields: [ { id: 'text', label: '', type: 'area', rows: 24 } ] } ],
		save: (v) => data.commitFile(tr('change') + ': ' + r.path, r.path, v.text, { mode: r.mode & 0o777, src: 'files' })
	});
}

async function newFolder() {
	const i = E('input', { 'type': 'text', 'class': 'wbf', 'autofocus': true, 'style': 'width:calc(280 * var(--f))' });

	if (!await wb.dialog({ title: tr('New Folder'), ok: tr('Create'), enter: true, body: E('div', { 'class': 'wbl-grid' }, [ E('label', {}, [ tr('Name') ]), i ]) }))
		return;

	const n = i.value.trim().replace(/^\/+|\/+$/g, '');

	if (!n)
		return;

	await data.exec('/bin/mkdir', [ '-p', joinPath(cwd, n) ]);
	await data.refresh('files');
}

async function newFile() {
	const i = E('input', { 'type': 'text', 'class': 'wbf', 'autofocus': true, 'style': 'width:calc(280 * var(--f))' });

	if (!await wb.dialog({ title: tr('New File'), ok: tr('Create'), enter: true, body: E('div', { 'class': 'wbl-grid' }, [ E('label', {}, [ tr('File Name') ]), i ]) }))
		return;

	const n = i.value.trim().replace(/^\/+/, '');

	if (!n || n == '.' || n == '..')
		return;

	const path = joinPath(cwd, n);

	nat.openObject({
		kind: 'file', path: null, title: 'File', icon: 'files', name: base(path), isNew: true, read: () => ({ text: '' }), focus: true,
		tabs: [ { title: 'General', fields: [ { id: 'text', label: '', type: 'area', rows: 24 } ] } ],
		save: (v) => data.commitFile(tr('add') + ': ' + path, path, v.text, { mode: 0o644, src: 'files' })
	});
}

async function renameFile(r) {
	const i = E('input', { 'type': 'text', 'class': 'wbf', 'autofocus': true, 'style': 'width:calc(280 * var(--f))' });

	i.value = r.name;

	if (!await wb.dialog({ title: tr('Rename'), ok: tr('Rename'), enter: true, body: E('div', { 'class': 'wbl-grid' }, [ E('label', {}, [ tr('Name') ]), i ]) }))
		return;

	const n = i.value.trim().replace(/^\/+/, '');

	if (!n || n == r.name || n == '.' || n == '..' || n.includes('/'))
		return;

	const dir = r.path.replace(/\/[^\/]+$/, '') || '/';

	await data.exec('/bin/mv', [ r.path, joinPath(dir, n) ]);
	await data.refresh('files');
}

const files = {
	id: 'files', title: 'Files', winTitle: () => wb.legacy ? 'File List' : 'Files', minW: 540, icon: 'files', always: true, pages: { 'admin/system/filemanager': 'files' },
	tabs: [ {
		id: 'files', title: wb.legacy ? 'File' : 'Files', src: [ 'files', 'info', 'mounts' ], wait: [ 'files' ], legacyIcons: true,
		cols: [ { id: 'n', text: 'File Name' }, { id: 't', text: 'Type' }, { id: 's', text: 'Size', align: 'right' }, { id: 'm', text: 'Last Modified' }, { id: 'p', text: 'Permissions', autohide: true } ],
		top: () => wb.legacy ? null : E('div', {
			'class': 'wb-crumb',
			'style': 'display:flex;align-items:center;gap:2px;padding:3px 8px;background:var(--form);border-bottom:1px solid var(--tborder);flex:none;overflow-x:auto;white-space:nowrap'
		}),
		onDraw: ({ topBar, win }) => {
			if (wb.legacy) {
				win.setTitle(tr('File List') + (cwd && cwd != '/' ? ' (' + cwd + ')' : ''), 'files');

				return;
			}

			if (!topBar)
				return;

			const segs = cwd.split('/').filter(Boolean);
			const nodes = [
				wb.icon('folder', 's12 orange'),
				wb.btn({ text: '/', cls: 'flat crumb-seg' + (!segs.length ? ' on' : ''), click: () => nat.run(() => enter('/')) })
			];
			let acc = '';

			segs.forEach((seg, idx) => {
				acc += '/' + seg;
				const target = acc;

				nodes.push(
					wb.icon('chevr', 's12 fade'),
					wb.btn({ text: seg, cls: 'flat crumb-seg' + (idx == segs.length - 1 ? ' on' : ''), click: () => nat.run(() => enter(target)) })
				);
			});
			topBar.replaceChildren(...nodes);
		},
		status: diskFreePct, alwaysConfirm: true, drop: (fl) => nat.run(() => upload(fl, cwd)),
		rows: () => (cwd == '/' ? [] : [ { id: '..', name: '..', fixed: true, dir: true, path: cwd.replace(/\/[^\/]*$/, '') || '/', v: { n: { t: '..', icon: 'folder', icls: 'orange', k: '\u0000' } } } ]).concat((get('files') || []).map((e) => {
			const isDir = e.type == 'directory', isPkg = !isDir && /\.(ipk|apk|npk)$/i.test(e.name);
			const ic = isDir ? 'folder' : isPkg ? 'archive' : 'file';
			const icls = isDir ? 'orange' : isPkg ? 'cyan' : '';

			return { id: e.name, name: e.name, dir: isDir, path: joinPath(cwd, e.name), size: e.size, mode: e.mode, v: { n: { t: e.name, icon: ic, icls, k: (isDir ? '0' : '1') + e.name.toLowerCase() }, t: tr(isDir ? 'directory' : e.type == 'symlink' ? 'link' : /\.([a-z0-9]+)$/i.test(e.name) ? '.' + /\.([a-z0-9]+)$/i.exec(e.name)[1] + ' file' : 'file'), s: e.type == 'file' ? fmt.bytes(e.size) : '', m: e.mtime ? fmt.date(e.mtime * 1000) : '', p: (e.mode & 0o777).toString(8) } };
		}).sort((a, b) => (b.dir - a.dir) || (a.id < b.id ? -1 : 1))),
		open: (r) => { nat.run(() => r.dir ? enter(r.path) : editFile(r)); },
		remove: async (rows) => { for (const r of rows) await rmFile(r.path); await data.refresh('files', 'info', 'mounts').catch(() => data.refresh('files')); },
		actions: (rows) => [
			{ text: 'Upload', click: pick },
			{ text: 'Download', enabled: rows.length > 0 && rows.every((r) => r.id != '..'), click: () => nat.run(() => downloadRows(rows)) },
			{ text: 'Edit', enabled: rows.length == 1 && !rows[0].dir, click: () => nat.run(() => editFile(rows[0])) },
			{ text: 'New Folder', click: () => nat.run(newFolder) },
			{ text: 'New File', click: () => nat.run(newFile) },
			{ text: 'Rename', enabled: rows.length == 1 && rows[0].id != '..', click: () => nat.run(() => renameFile(rows[0])) }
		],
		config: () => [
			{ text: 'Backup', config: true, click: downloadBackup },
			{ text: 'Restore', config: true, click: () => nat.run(restoreBackup) }
		]
	} ]
};

/* --------------------------------------------------------------------- log */

const FAC = [ 'kernel', 'user', 'mail', 'daemon', 'auth', 'syslog', 'lpr', 'news', 'uucp', 'cron', 'auth', 'ftp', 'ntp', 'audit', 'alert', 'clock', 'local0', 'local1', 'local2', 'local3', 'local4', 'local5', 'local6', 'local7' ];
const SEV = [ 'emergency', 'alert', 'critical', 'error', 'warning', 'notice', 'info', 'debug' ];
const SEV_MAP = { emerg: 0, emergency: 0, alert: 1, crit: 2, critical: 2, err: 3, error: 3, warn: 4, warning: 4, notice: 5, info: 6, debug: 7 };
const FAC_MAP = Object.assign({ kern: 0, authpriv: 10 }, Object.fromEntries(FAC.map((f, i) => [ f, i ])));

function parseLogPrio(l) {
	const p = l.priority;

	if (typeof(p) == 'number' && !isNaN(p))
		return [ p & 7, FAC[p >> 3] || 'user' ];

	if (typeof(p) == 'string' && p.trim()) {
		const t = p.trim().toLowerCase();

		if (/^\d+$/.test(t)) {
			const n = +t;

			return [ n & 7, FAC[n >> 3] || 'user' ];
		}

		const parts = t.split(/[.,\s]+/).filter(Boolean);

		if (parts.length >= 2) {
			const fi = FAC_MAP[parts[0]], si = SEV_MAP[parts[1]];

			return [ si ?? 6, fi != null ? FAC[fi] : parts[0] ];
		}

		if (t in SEV_MAP)
			return [ SEV_MAP[t], l.facility || 'user' ];

		if (t in FAC_MAP)
			return [ 6, FAC[FAC_MAP[t]] ];
	}

	const sev = typeof(l.severity) == 'number' ? (l.severity & 7) : (SEV_MAP[String(l.severity || '').toLowerCase()] ?? 6);
	const facRaw = String(l.facility || '').toLowerCase();
	const fac = facRaw ? (facRaw in FAC_MAP ? FAC[FAC_MAP[facRaw]] : facRaw) : 'user';

	return [ sev, fac ];
}

const logEntries = () => (get('log') || []).map((l, idx) => {
	const [ s, fac ] = parseLogPrio(l);
	const rawMsg = String(l.msg ?? '');
	const isKlog = l.source === 0 || l.source === 'klog' || l.source === 'kernel' || (l.source == null && fac == 'kernel');
	let k = /^\[\s*\d+\.\d+\]\s*(.*)$/.exec(rawMsg);
	const m = !k && /^([\w.\/-]+)(?:\[\d+\])?:\s+(.*)$/.exec(rawMsg);
	let proc = '', msg = rawMsg;

	if (k) {
		msg = k[1];
	}
	else if (m && m[1] == 'kernel' && (k = /^\[\s*\d+\.\d+\]\s*(.*)$/.exec(m[2]))) {
		msg = k[1];
	}
	else if (m && !isKlog) {
		proc = m[1];
		msg = m[2];
	}
	else if (typeof(l.source) == 'string' && l.source && !/^(syslog|klog|kernel)$/i.test(l.source)) {
		proc = l.source;
	}

	const time = typeof(l.time) == 'number' ? fmt.date(l.time > 0 && l.time < 1e12 ? l.time * 1000 : l.time) : (l.time ? String(l.time) : '');
	const topics = fac + ', ' + (SEV[s] || 'info');

	return { id: 'l' + (l.id ?? idx), sev: s, fac, time, topics, proc, msg, cls: s <= 3 ? 'bad' : s == 4 ? 'warn' : '', v: { t: time, p: topics, w: proc, m: msg } };
});

const logLine = (r) => [ r.time, '[' + r.topics + ']', r.proc ? r.proc + ':' : '', r.msg ].filter(Boolean).join(' ');

function logDetailObject(r) {
	const line = logLine(r);

	return {
		kind: 'logentry', path: null, title: 'Log Entry', icon: 'log', name: r.time, ro: true,
		read: () => ({ m: r.msg }),
		actions: [ { text: 'Copy', click: () => wb.copyText(line).then(() => nat.event(tr('Copied to clipboard'), 'ok', null, 1800)) } ],
		tabs: [ { title: 'General', fields: [
			{ label: 'Time', live: () => r.time },
			{ label: 'Topics', live: () => r.topics },
			{ label: 'Process', live: () => r.proc },
			{ id: 'm', label: 'Message', type: 'area', rows: 8, wrap: true }
		] } ]
	};
}

function exportLog() {
	const qfs = document.querySelectorAll('.wbw.focus .wbcombo.qf'), sev = qfs[0]?.value, fac = qfs[1]?.value;
	const rows = logEntries().filter((r) => (!sev || r.sev <= +sev) && (!fac || r.fac == fac));

	wb.downloadText('openwrt-log.txt', rows.map(logLine).join('\n') + (rows.length ? '\n' : ''));
}

const log = {
	id: 'log', title: 'Log', icon: 'log', pages: { 'admin/status/logs': 'log', 'admin/status/logs/syslog': 'log', 'admin/status/syslog': 'log' },
	tabs: [ {
		id: 'log', title: 'Log', src: [ 'log' ], stick: true, cols: [ { id: 't', text: 'Time' }, { id: 'p', text: 'Topics' }, { id: 'w', text: 'Process' }, { id: 'm', text: 'Message', max: 900 } ],
		quickFilter: [
			{ id: 'sev', width: 110, value: '', title: 'Severity', items: [ { value: '', text: tr('All levels') }, { value: '3', text: tr('Error+') }, { value: '4', text: tr('Warning+') }, { value: '5', text: tr('Notice+') }, { value: '6', text: tr('Info+') } ], match: (r, v) => r.sev <= +v },
			{ id: 'fac', width: 110, value: '', title: 'Topics', items: (rows) => [ { value: '', text: tr('All topics') } ].concat([ ...new Set(rows.map((r) => r.fac).filter(Boolean)) ].sort().map((f) => ({ value: f, text: f }))), match: (r, v) => r.fac == v }
		],
		rows: logEntries,
		open: (r) => logDetailObject(r),
		actions: (rows) => [
			{ text: 'Copy', enabled: rows.length > 0, click: () => wb.copyText(rows.map(logLine).join('\n')).then(() => nat.event(tr('Copied to clipboard'), 'ok', null, 1800)) },
			{ text: 'Export', config: true, click: exportLog }
		],
		config: () => [ { text: 'Logging', config: true, click: () => nat.open('@logging') } ]
	} ]
};

/* ------------------------------------------------------------------- tools */

const FAM = [ { value: '', text: tr('auto') }, { value: '-4', text: 'IPv4' }, { value: '-6', text: 'IPv6' } ];
const findBin = async (...paths) => { for (const p of paths) { try { if (await fs.stat(p)) return p; } catch (e) {} } return null; };
const bin = async (...paths) => (await findBin(...paths)) || paths[0];

const ping = {
	id: 'ping', title: 'Ping', icon: 'ping', pages: { 'admin/network/diagnostics': '' },
	tool: (arg) => ({
		values: { host: arg?.host || 'openwrt.org', dev: '', count: '', size: '', fam: '' }, stick: true,
		fields: [ { id: 'host', label: 'Ping To', req: true, valid: 'host' }, { id: 'dev', label: 'Interface', type: 'combo', items: () => [ { value: '', text: tr('auto') } ].concat(net.devItems()()) }, { id: 'fam', label: 'Family', type: 'combo', items: FAM }, { id: 'count', label: 'Packet Count', opt: true, valid: 'uint' }, { id: 'size', label: 'Packet Size', opt: true, valid: [ 0, 65507 ] } ],
		cols: [ { id: 'n', text: 'Seq #', align: 'right' }, { id: 'h', text: 'Host' }, { id: 't', text: 'Time', align: 'right' }, { id: 'b', text: 'Reply Size', align: 'right' }, { id: 'l', text: 'TTL', align: 'right' }, { id: 's', text: 'Status' } ],
		run: async (v, job) => {
			const want6 = v.fam == '-6' || (!v.fam && v.host.includes(':'));
			let cmd = await bin('/bin/ping', '/usr/bin/ping'), fam = v.fam, switched = false;
			const ping6 = want6 ? await findBin('/bin/ping6', '/usr/bin/ping6') : null;
			const times = [];
			let sent = 0;

			while (!job.stopped && (!v.count || sent < +v.count)) {
				const at = Date.now();
				const args = (f) => [].concat(f || [], [ '-c', '1', '-W', '1' ], v.size ? [ '-s', v.size ] : [], v.dev ? [ '-I', v.dev ] : [], v.host);
				let r = await fs.exec(cmd, args(fam));
				let m = /(\d+) bytes from (.+?):?\s+(?:icmp_)?seq=\d+\s+(?:ttl|hlim)=(\d+)\s+time=([\d.]+)/i.exec(r.stdout || '');

				if (!m && r.code && ping6 && !switched && (!r.stdout || /unrecognized|invalid|illegal|usage:|bad address|address family|not supported/i.test(r.stderr || ''))) {
					cmd = ping6;
					fam = '';
					switched = true;
					r = await fs.exec(cmd, args(''));
					m = /(\d+) bytes from (.+?):?\s+(?:icmp_)?seq=\d+\s+(?:ttl|hlim)=(\d+)\s+time=([\d.]+)/i.exec(r.stdout || '');
				}

				if (!m && /bad address|unknown host|invalid|not found|unrecognized/i.test(r.stderr || ''))
					throw new Error(r.stderr.trim().replace(/^ping6?:\s*/, ''));

				m && times.push(+m[4]);
				job.put({ id: 'p' + sent, cls: m ? '' : 'bad', v: m ? { n: String(sent), h: m[2].replace(/:$/, ''), t: m[4] + ' ms', b: m[1], l: m[3] } : { n: String(sent), h: v.host, s: tr('timeout') } });
				sent++;
				job.text(tr('%d of %d packets received').replace('%d', times.length).replace('%d', sent) + ', ' + Math.round(100 * (sent - times.length) / sent) + '% ' + tr('packet loss') + (times.length ? '  min ' + Math.min(...times).toFixed(2) + ' / avg ' + (times.reduce((a, b) => a + b) / times.length).toFixed(2) + ' / max ' + Math.max(...times).toFixed(2) + ' ms' : ''));
				await data.sleep(Math.max(0, 1000 - (Date.now() - at)));
			}
		}
	})
};

const traceroute = {
	id: 'traceroute', title: 'Traceroute', icon: 'trace',
	tool: (arg) => ({
		values: { host: arg?.host || 'openwrt.org', fam: '', max: '30' },
		fields: [ { id: 'host', label: 'Traceroute To', req: true, valid: 'host' }, { id: 'fam', label: 'Family', type: 'combo', items: FAM }, { id: 'max', label: 'Max Hops', valid: [ 1, 64 ] } ],
		cols: [ { id: 'n', text: 'Hop', align: 'right' }, { id: 'h', text: 'Host' }, { id: 'a', text: 'Best', align: 'right' }, { id: 'b', text: 'Avg.', align: 'right' }, { id: 'c', text: 'Worst', align: 'right' }, { id: 'l', text: 'Loss', align: 'right' } ],
		run: async (v, job) => {
			const want6 = v.fam == '-6' || (!v.fam && v.host.includes(':'));
			let cmd = await bin('/bin/traceroute', '/usr/bin/traceroute'), fam = v.fam, switched = false;
			const tr6 = want6 ? await findBin('/bin/traceroute6', '/usr/bin/traceroute6') : null;

			for (let n = 1; n <= +v.max && !job.stopped; n++) {
				const args = (f) => [].concat(f || [], [ '-f', String(n), '-m', String(n), '-q', '3', '-w', '1', '-n', v.host ]);
				let r = await fs.exec(cmd, args(fam));

				if (r.code && !r.stdout && tr6 && !switched) {
					cmd = tr6;
					fam = '';
					switched = true;
					r = await fs.exec(cmd, args(''));
				}

				if (r.code && !r.stdout)
					throw new Error((r.stderr || '').trim() || tr('Action failed'));

				const out = r.stdout || '', dst = /\(([0-9a-f.:]+)\)/i.exec(out + '\n' + (r.stderr || ''))?.[1], line = out.trim().split('\n').pop(), host = /^\s*\d+\s+(?:\*\s+)*([0-9a-f.:]+)/i.exec(line)?.[1], t = (line.match(/([\d.]+) ms/g) || []).map(parseFloat);

				job.put({ id: 'h' + n, cls: host ? '' : 'warn', v: { n: String(n), h: host ? { t: host, title: data.hostName(host) } : tr('timeout'), a: t.length ? Math.min(...t).toFixed(1) + ' ms' : '', b: t.length ? (t.reduce((a, b) => a + b) / t.length).toFixed(1) + ' ms' : '', c: t.length ? Math.max(...t).toFixed(1) + ' ms' : '', l: Math.round(100 * (3 - t.length) / 3) + ' %' } });

				if (host && host == dst)
					return;
			}
		}
	})
};

const lookup = {
	id: 'lookup', title: 'DNS Lookup', icon: 'lookup',
	tool: (arg) => ({
		values: { host: arg?.host || 'openwrt.org', server: '' }, fields: [ { id: 'host', label: 'Name', req: true, valid: 'host' }, { id: 'server', label: 'Server', opt: true, valid: 'host' } ],
		cols: [ { id: 'n', text: 'Name' }, { id: 't', text: 'Type' }, { id: 'v', text: 'Address' } ],
		run: async (v, job) => {
			const r = await fs.exec(await bin('/usr/bin/nslookup', '/bin/nslookup'), [ v.host ].concat(v.server || []));
			let name = v.host, i = 0, inHeader = false;

			(r.stdout || '').replace(/\r\n/g, '\n').split('\n').forEach((l) => {
				const t = l.trim();

				if (!t) {
					inHeader = false;

					return;
				}

				if (/^Server:/i.test(t)) {
					inHeader = true;

					return;
				}

				if (/^Non-authoritative answer:/i.test(t)) {
					inHeader = false;

					return;
				}

				const n = /^Name:\s*(\S+)/i.exec(t);

				if (n) {
					inHeader = false;
					name = n[1];

					return;
				}

				const c = /^(\S+)\s+canonical name\s*=\s*(\S+)/i.exec(t);

				if (c) {
					inHeader = false;
					job.put({ id: 'r' + i++, v: { n: c[1], t: 'CNAME', v: c[2] } });

					return;
				}

				const p = /^(\S+)\s+name\s*=\s*(\S+)/i.exec(t);

				if (p) {
					inHeader = false;
					job.put({ id: 'r' + i++, v: { n: p[1], t: 'PTR', v: p[2] } });

					return;
				}

				if (inHeader)
					return;

				const a = /^Address(?:\s*\d+)?:\s*(\S+)/i.exec(t);

				if (a) {
					const addr = a[1].replace(/#\d+$/, '');

					job.put({ id: 'r' + i++, v: { n: name, t: addr.includes(':') ? 'AAAA' : 'A', v: addr } });
				}
			});

			if (!i)
				throw new Error((/\*\* (.*)/.exec((r.stdout || '') + (r.stderr || ''))?.[1] || r.stderr || tr('no answer')).trim());
		}
	})
};

function devSubnets(dev) {
	if (!dev)
		return null;

	const ifs = get('ifdump') || [], devs = net.devs(), nets = [];
	const match = (i) => i.l3_device == dev || i.device == dev || list(devs[i.l3_device]?.ports).includes(dev) || list(devs[i.device]?.ports).includes(dev);

	ifs.filter(match).forEach((i) => (i['ipv4-address'] || []).forEach((a) => {
		const mask = a.mask ? (~0 << (32 - a.mask)) >>> 0 : 0;

		nets.push({ net: (data.ip4(data.network4(a.address, a.mask)) >>> 0), mask });
	}));

	return nets.length ? nets : null;
}

const inSubnets = (ip, nets) => { const n = data.ip4(ip); return n != null && nets.some((s) => (((n >>> 0) & s.mask) >>> 0) === s.net); };

function matchAddr(ip, q) {
	if (!q)
		return true;

	if (q.includes('/')) {
		const [ a, m ] = q.split('/'), bits = m.includes('.') ? data.maskbits(m) : +m, n = data.ip4(ip), b = data.ip4(a);

		if (n != null && b != null && bits >= 0 && bits <= 32) {
			const mask = bits ? (~0 << (32 - bits)) >>> 0 : 0;

			return (((n >>> 0) & mask) >>> 0) === (((b >>> 0) & mask) >>> 0);
		}
	}

	return String(ip || '').toLowerCase().includes(q.toLowerCase());
}

const torch = {
	id: 'torch', title: 'Torch', icon: 'torch',
	tool: (arg) => ({
		values: { dev: arg?.dev || '', proto: '', src: '', dst: '', port: '' },
		fields: [
			{ id: 'dev', label: 'Interface', type: 'combo', items: () => [ { value: '', text: tr('any') } ].concat(net.devItems()()) },
			{ id: 'proto', label: 'Protocol', type: 'combo', items: [ { value: '', text: tr('any') }, 'tcp', 'udp', 'icmp' ] },
			{ id: 'src', label: 'Src. Address', opt: true },
			{ id: 'dst', label: 'Dst. Address', opt: true },
			{ id: 'port', label: 'Port', opt: true, valid: 'port' }
		],
		cols: [
			{ id: 'p', text: 'Protocol' }, { id: 's', text: 'Src. Address' }, { id: 'd', text: 'Dst. Address' },
			{ id: 'tx', text: 'Tx Rate', align: 'right' }, { id: 'rx', text: 'Rx Rate', align: 'right' },
			{ id: 'by', text: 'Bytes', align: 'right' }, { id: 'pk', text: 'Packets', align: 'right' }, { id: 'st', text: 'State' }
		],
		run: async (v, job) => {
			await data.load('conntrack', 'ifdump', 'hints');

			const prev = {}, shown = new Set();
			const ep = (a, p, l3) => (l3 == 'ipv6' ? '[' + (a || '') + ']' : (a || '')) + (p ? ':' + p : '');
			const num = (x) => { const n = Number(x); return isFinite(n) && n > 0 ? n : 0; };

			while (!job.stopped) {
				const at = Date.now(), nets = devSubnets(v.dev), cur = new Set(), items = [];
				let totTx = 0, totRx = 0;

				(get('conntrack') || []).forEach((c) => {
					if (v.proto && String(c.layer4 || '').toLowerCase() != v.proto)
						return;

					if (nets && ![ c.src, c.dst, c.rsrc, c.rdst ].some((a) => a && inSubnets(a, nets)))
						return;

					if (!matchAddr(c.src, v.src) || !matchAddr(c.dst, v.dst))
						return;

					if (v.port && String(c.sport) != v.port && String(c.dport) != v.port)
						return;

					const s = ep(c.src, c.sport, c.layer3), d = ep(c.dst, c.dport, c.layer3);
					const id = [ c.layer4, s, d ].join('|');
					const hasSplit = c.obytes != null || c.rbytes != null;
					const ob = num(hasSplit ? c.obytes : c.bytes), rb = num(c.rbytes);
					const old = prev[id], dt = old && at > old.at ? (at - old.at) / 1000 : 0;
					const tx = dt ? Math.max(0, (ob - old.ob) * 8 / dt) : 0;
					const rx = dt && hasSplit ? Math.max(0, (rb - old.rb) * 8 / dt) : 0;
					const by = c.bytes != null && isFinite(Number(c.bytes)) ? num(c.bytes) : (ob + rb);
					const pk = c.packets != null && isFinite(Number(c.packets)) ? num(c.packets) : (num(c.opackets) + num(c.rpackets));

					prev[id] = { ob, rb, at, c, s, d, by, pk };
					cur.add(id);
					totTx += tx;
					totRx += rx;
					items.push({ id, tx, rx, by, pk, c, s, d });
				});

				items.sort((a, b) => (b.tx + b.rx) - (a.tx + a.rx) || b.by - a.by);
				items.slice(0, 150).forEach((x) => {
					shown.add(x.id);
					job.put({ id: x.id, v: { p: x.c.layer4 || '', s: { t: x.s, title: data.hostName(x.c.src) }, d: { t: x.d, title: data.hostName(x.c.dst) }, tx: fmt.bps(x.tx), rx: fmt.bps(x.rx), by: fmt.bytes(x.by), pk: fmt.num(x.pk), st: x.c.state || '' } });
				});

				shown.forEach((id) => {
					if (!cur.has(id) && prev[id]) {
						const x = prev[id];

						delete prev[id];
						job.put({ id, disabled: true, v: { p: x.c.layer4 || '', s: x.s, d: x.d, tx: fmt.bps(0), rx: fmt.bps(0), by: fmt.bytes(x.by), pk: fmt.num(x.pk), st: '' } });
					}
				});

				job.text(tr('Tx') + ': ' + fmt.bps(totTx) + '   ' + tr('Rx') + ': ' + fmt.bps(totRx) + '   (' + items.length + ')');
				await data.sleep(Math.max(0, 1000 - (Date.now() - at)));

				if (!job.stopped)
					await data.refresh('conntrack');
			}
		}
	})
};

function parsePkt(line, n) {
	const tm = /^(\d\d:\d\d:\d\d\.\d+)\s+(.*)$/.exec(line);

	if (!tm)
		return null;

	const body = tm[2].replace(/^(?:\S+\s+)?(?:In|Out|B|M|P)\s+/, '');
	const ep = (s) => {
		const m4 = /^(\d+\.\d+\.\d+\.\d+)\.(\d+)$/.exec(s), m6 = !m4 && /^([0-9a-f:]+)\.(\d+)$/i.exec(s);

		return m4 ? m4[1] + ':' + m4[2] : m6 ? '[' + m6[1] + ']:' + m6[2] : s;
	};
	const ipm = /^(IP6?)\s+(\S+)\s+>\s+(\S+?):\s*(.*)$/.exec(body);

	if (ipm) {
		const info = ipm[4], pr = /^tcp\b/i.test(info) ? 'tcp' : /^udp\b/i.test(info) ? 'udp' : /^icmp6?\b/i.test(info) ? (ipm[1] == 'IP6' ? 'icmpv6' : 'icmp') : (/^([a-z0-9-]+)/i.exec(info)?.[1] || ipm[1]).toLowerCase();

		return { id: 'p' + n, v: { n: String(n), t: tm[1], p: pr, s: ep(ipm[2]), d: ep(ipm[3]), i: info } };
	}

	const arpm = /^ARP,\s*(.*)$/.exec(body);

	if (arpm) {
		const req = /who-has\s+(\S+)\s+tell\s+(\S+)/.exec(arpm[1]), rep = !req && /Reply\s+(\S+)\s+is-at\s+(\S+)/.exec(arpm[1]);

		return { id: 'p' + n, v: { n: String(n), t: tm[1], p: 'arp', s: req ? req[2].replace(/,$/, '') : rep ? rep[1] : '', d: req ? req[1] : '', i: arpm[1] } };
	}

	const ot = /^([^,\s]+)[,\s]+(.*)$/.exec(body);

	return { id: 'p' + n, v: { n: String(n), t: tm[1], p: ot ? ot[1].toLowerCase() : '', s: '', d: '', i: ot ? ot[2] : body } };
}

const sniffer = {
	id: 'sniffer', title: 'Packet Sniffer', icon: 'sniffer',
	tool: (arg) => {
		const PCAP = '/tmp/winbox-capture.pcap';
		let pcap = false;

		return {
			values: { dev: arg?.dev || 'any', proto: '', host: '', port: '', count: '50', save: false }, stick: true,
			fields: [
				{ id: 'dev', label: 'Interface', type: 'combo', items: () => [ { value: 'any', text: tr('any') } ].concat(net.devItems()()) },
				{ id: 'proto', label: 'Protocol', type: 'combo', items: [ { value: '', text: tr('any') }, 'tcp', 'udp', 'icmp', 'arp' ] },
				{ id: 'host', label: 'Host', opt: true, valid: 'host' },
				{ id: 'port', label: 'Port', opt: true, valid: 'port' },
				{ id: 'count', label: 'Packet Count', req: true, valid: [ 1, 500 ] },
				{ id: 'save', label: 'Save to .pcap', type: 'check' }
			],
			cols: [ { id: 'n', text: '#', align: 'right' }, { id: 't', text: 'Time' }, { id: 'p', text: 'Protocol' }, { id: 's', text: 'Src. Address' }, { id: 'd', text: 'Dst. Address' }, { id: 'i', text: 'Info', max: 520 } ],
			actions: () => [ { text: tr('Download .pcap'), enabled: pcap, click: () => cgi('/cgi-download', { sessionid: L.env.sessionid, path: PCAP, filename: 'winbox-capture.pcap' }) } ],
			run: async (v, job) => {
				pcap = false;

				const cmd = await findBin('/usr/sbin/tcpdump', '/usr/bin/tcpdump');

				if (!cmd)
					throw new Error(tr('tcpdump is not installed (install package tcpdump)'));

				const terms = [], filter = [];

				if (v.proto) terms.push([ v.proto ]);
				if (v.host) terms.push([ 'host', v.host ]);
				if (v.port) terms.push([ 'port', v.port ]);
				terms.forEach((t, i) => { if (i) filter.push('and'); filter.push(...t); });

				job.text(tr('Capturing...'));

				let out = '';

				if (v.save) {
					await rmFile(PCAP).catch(() => {});

					const r = await fs.exec(cmd, [ '-n', '-nn', '-c', String(v.count), '-i', v.dev || 'any', '-w', PCAP ].concat(filter));

					if (job.stopped)
						return;

					if (r.code && !await fs.stat(PCAP).catch(() => null))
						throw new Error((r.stderr || '').trim() || tr('Action failed'));

					pcap = true;
					out = (await fs.exec(cmd, [ '-n', '-nn', '-q', '-r', PCAP ])).stdout || '';
				}
				else {
					const r = await fs.exec(cmd, [ '-n', '-nn', '-q', '-l', '-c', String(v.count), '-i', v.dev || 'any' ].concat(filter));

					if (job.stopped)
						return;

					if (r.code && !r.stdout)
						throw new Error((r.stderr || '').trim() || tr('Action failed'));

					out = r.stdout || '';
				}

				let n = 0;

				for (const l of out.split('\n')) {
					if (job.stopped)
						return;

					const row = parsePkt(l.trim(), n + 1);

					if (row) {
						n++;
						job.put(row);
					}
				}

				job.text(tr('%d packets').replace('%d', n) + (pcap ? '  (' + PCAP + ')' : ''));
			}
		};
	}
};

function defaultNet() {
	const ifs = get('ifdump') || [];
	const lan = ifs.find((i) => i['interface'] == 'lan' && i['ipv4-address']?.length) || ifs.find((i) => i['interface'] != 'loopback' && i['ipv4-address']?.length);
	const a = lan?.['ipv4-address']?.[0];

	return a ? data.network4(a.address, a.mask) + '/' + a.mask : '192.168.1.0/24';
}

const ipscan = {
	id: 'ipscan', title: 'IP Scan', icon: 'ipscan',
	tool: (arg) => ({
		values: { net: arg?.net || defaultNet(), dev: arg?.dev || '' },
		fields: [
			{ id: 'net', label: 'Address Range', req: true, valid: 'cidr4', placeholder: '192.168.1.0/24' },
			{ id: 'dev', label: 'Interface', type: 'combo', items: () => [ { value: '', text: tr('auto') } ].concat(net.devItems()()) }
		],
		cols: [ { id: 'ip', text: 'Address' }, { id: 'mac', text: 'MAC Address' }, { id: 'h', text: 'Host' }, { id: 't', text: 'Time', align: 'right' }, { id: 'd', text: 'Interface' } ],
		open: (r) => r.ip && nat.open('@ping', { fresh: true, arg: { host: r.ip } }),
		run: async (v, job) => {
			const [ addr, m ] = v.net.split('/'), bits = m.includes('.') ? data.maskbits(m) : +m;
			const baseIp = data.ip4(data.network4(addr, bits)), hostBits = 32 - bits;
			const total = hostBits >= 8 ? 254 : Math.max(1, Math.pow(2, hostBits) - (hostBits >= 2 ? 2 : 0));
			const start = hostBits >= 2 ? baseIp + 1 : baseIp, ips = [];

			for (let i = 0; i < total; i++)
				ips.push(data.ip4s(start + i));

			await data.load('neigh4', 'hints').catch(() => {});

			const cmd = await bin('/bin/ping', '/usr/bin/ping'), found = new Map(), BATCH = 16;
			const emit = (ip, rtt, neighMap) => {
				const n = neighMap?.get(ip), mac = (n?.lladdr || '').toUpperCase();

				job.put({ id: ip, ip, name: ip, v: { ip: { t: ip, icon: 'host', icls: 'green' }, mac, h: data.hostName(mac) || data.hostName(ip), t: rtt, d: n?.dev || v.dev || '' } });
			};
			const neighMap = () => new Map((get('neigh4') || []).map((n) => [ n.dst, n ]));
			let nm = neighMap();

			for (let i = 0; i < ips.length && !job.stopped; i += BATCH) {
				job.text(tr('Scanning') + ' ' + Math.min(i + BATCH, ips.length) + ' / ' + ips.length + ' (' + found.size + ' ' + tr('Hosts') + ')');
				await Promise.all(ips.slice(i, i + BATCH).map(async (ip) => {
					if (job.stopped)
						return;

					const r = await fs.exec(cmd, [].concat([ '-c', '1', '-W', '1' ], v.dev ? [ '-I', v.dev ] : [], ip));
					const tm = /time=([\d.]+)/i.exec(r.stdout || '');

					if (!job.stopped && (!r.code || tm)) {
						const rtt = tm ? tm[1] + ' ms' : '';

						found.set(ip, rtt);
						emit(ip, rtt, nm);
					}
				}));
			}

			if (job.stopped)
				return;

			await data.refresh('neigh4', 'hints').catch(() => {});
			nm = neighMap();

			const ipSet = new Set(ips);

			nm.forEach((n, ip) => {
				if (ipSet.has(ip) && n.lladdr && !found.has(ip) && !list(n.state).some((s) => /FAILED|INCOMPLETE|NOARP/.test(s)))
					found.set(ip, '');
			});

			found.forEach((rtt, ip) => emit(ip, rtt, nm));
			job.text(tr('Done') + ': ' + found.size + ' ' + tr('Hosts') + ' / ' + ips.length);
		}
	})
};

function wolMacItems() {
	const map = new Map();
	const add = (mac, name, ip) => {
		const k = String(mac || '').trim().toUpperCase();

		if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(k))
			return;

		const old = map.get(k) || { name: '', ip: '' };

		map.set(k, { name: old.name || name || '', ip: old.ip || ip || '' });
	};
	const h = get('hints') || {};

	for (const mac in h)
		add(mac, h[mac].name, h[mac].ipaddrs?.[0]);

	(get('neigh4') || []).forEach((n) => add(n.lladdr, data.hostName(n.lladdr) || data.hostName(n.dst), n.dst));
	data.sections('dhcp', 'host').forEach((s) => list(s.mac).forEach((m) => add(m, s.name, s.ip)));

	return [ ...map.entries() ].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([ mac, info ]) => ({ value: mac, text: mac, icon: 'host', desc: [ info.name, info.ip ].filter(Boolean).join(' · ') }));
}

const wol = {
	id: 'wol', title: 'Wake on LAN', icon: 'wol', src: [ 'hints', 'neigh4', 'uci:dhcp', 'netdev', 'ifdump' ],
	object: () => {
		const defDev = net.devs()[net.devOf('lan')] ? net.devOf('lan') : '';

		return {
			kind: 'wol', title: 'Wake on LAN', icon: 'wol', only: true, ok: 'Wake', focus: true,
			src: [ 'hints', 'neigh4', 'uci:dhcp', 'netdev' ],
			read: () => ({ mac: '', dev: defDev }),
			tabs: [ { title: 'General', fields: [
				{ id: 'mac', label: 'MAC Address', type: 'combo', custom: true, req: true, valid: 'mac', items: wolMacItems },
				{ id: 'dev', label: 'Interface', type: 'combo', items: () => [ { value: '', text: tr('auto') } ].concat(net.devItems()()) }
			] } ],
			save: async (v) => {
				const mac = v.mac.trim().toUpperCase();
				const ew = await findBin('/usr/bin/etherwake', '/usr/sbin/etherwake');
				const wl = !ew && await findBin('/usr/bin/wol', '/usr/sbin/wol');
				const uc = !ew && !wl && await findBin('/usr/bin/ucode');
				const noWol = () => new Error(tr('Install etherwake or wol package to send Wake on LAN packets'));

				if (ew) {
					await data.exec(ew, [].concat(v.dev ? [ '-i', v.dev ] : [], mac));
				}
				else if (wl) {
					await data.exec(wl, [ mac ]);
				}
				else if (uc) {
					const chk = await fs.exec(uc, [ '-e', 'import * as S from "socket"; exit(S && S.create ? 0 : 1);' ]).catch(() => ({ code: 1 }));

					if (chk.code !== 0)
						throw noWol();

					const mb = mac.split(':').map((x) => parseInt(x, 16));
					const bind = v.dev ? 'if(S.SO_BINDTODEVICE)s.setopt(S.SOL_SOCKET,S.SO_BINDTODEVICE,' + JSON.stringify(v.dev) + ');' : '';
					const code = 'import * as S from "socket";let s=S.create(S.AF_INET,S.SOCK_DGRAM);if(!s)exit(1);s.setopt(S.SOL_SOCKET,S.SO_BROADCAST,1);' + bind + 'if(!s.connect("255.255.255.255",9))exit(1);let m=join("",map([' + mb.join(',') + '],chr)),p=chr(255)+chr(255)+chr(255)+chr(255)+chr(255)+chr(255);for(let i=0;i<16;i++)p+=m;if(s.send(p)<102)exit(1);s.close();';
					const r = await fs.exec(uc, [ '-e', code ]).catch(() => ({ code: 1 }));

					if (r.code !== 0)
						throw noWol();
				}
				else {
					throw noWol();
				}

				nat.event(tr('Wake on LAN packet sent to') + ' ' + mac, 'ok');
			}
		};
	}
};

const traffic = {
	id: 'traffic', title: 'Traffic Monitor', icon: 'graph', src: [ 'netdev', 'ifdump' ],
	object: () => {
		const all = net.devItems()().map((x) => x.value);
		const lan = net.devOf('lan'), wan = net.devOf('wan') || net.devOf('wan6');
		let d1 = (lan && all.includes(lan)) ? lan : (all[0] || '');
		let d2 = (wan && all.includes(wan) && wan != d1) ? wan : (all.find((x) => x != d1) || '');
		const r = (d) => data.rates[d] || { tx: 0, rx: 0, hist: [] };
		const devList = () => [ { value: '', text: tr('none') } ].concat(net.devItems()());

		return {
			kind: 'traffic', title: 'Traffic Monitor', icon: 'graph', ro: false, save: null, src: [ 'netdev', 'ifdump' ],
			read: () => ({ d1, d2 }),
			tabs: [ { title: 'Traffic', fields: [
				{ id: 'd1', label: 'Interface 1', type: 'combo', items: devList, onchange: (v, f) => { d1 = v; f.accept(); } },
				{ label: 'Tx/Rx Rate', live: () => fmt.bps(r(d1).tx) + ' / ' + fmt.bps(r(d1).rx), show: () => !!d1 },
				{ type: 'graph', min: 1000, fmt: fmt.bps, live: () => r(d1).hist, series: [ { name: 'Tx', i: 0 }, { name: 'Rx', i: 1 } ], show: () => !!d1 },
				{ type: 'sep' },
				{ id: 'd2', label: 'Interface 2', type: 'combo', items: devList, onchange: (v, f) => { d2 = v; f.accept(); } },
				{ label: 'Tx/Rx Rate', live: () => fmt.bps(r(d2).tx) + ' / ' + fmt.bps(r(d2).rx), show: () => !!d2 },
				{ type: 'graph', min: 1000, fmt: fmt.bps, live: () => r(d2).hist, series: [ { name: 'Tx', i: 0 }, { name: 'Rx', i: 1 } ], show: () => !!d2 }
			] } ]
		};
	}
};

const reboot = {
	id: 'reboot', title: 'Reboot', icon: 'reboot', pages: { 'admin/system/reboot': '' },
	run: async () => { if (await wb.dialog({ title: tr('Reboot'), ok: tr('Reboot'), body: E('span', {}, [ tr('Do you want to reboot the router?') ]) })) nat.run(() => data.ubus.reboot()); }
};

const shutdown = {
	id: 'shutdown', title: 'Shutdown', icon: 'power',
	run: async () => { if (await wb.dialog({ title: tr('Shutdown'), ok: tr('Shutdown'), body: E('span', {}, [ tr('Do you want to power off the router?') ]) })) nat.run(() => data.exec('/sbin/poweroff', [])); }
};

/* ---------------------------------------------------------------- quick set */

function bitsToMask(bits) {
	const b = wb.clamp(+bits || 0, 0, 32);
	const m = b ? ((~0 << (32 - b)) >>> 0) : 0;

	return data.ip4s(m);
}

function splitAddrMask(sec, defIp, defMask) {
	const raw = list(sec?.ipaddr)[0] || '';

	if (raw.includes('/')) {
		const [ ip, b ] = raw.split('/');

		return [ ip || defIp, bitsToMask(+b || 24) ];
	}

	return [ raw || defIp, sec?.netmask || defMask ];
}

function parseDhcpRange(rangeStr, lanIp, lanMask) {
	const m = /^\s*(\d+\.\d+\.\d+\.\d+)\s*-\s*(\d+\.\d+\.\d+\.\d+)\s*$/.exec(String(rangeStr || ''));

	if (!m)
		return null;

	const a = data.ip4(m[1]), b = data.ip4(m[2]), bits = data.maskbits(lanMask);

	if (a == null || b == null || b < a || bits == null)
		return null;

	const netBase = data.ip4(data.network4(lanIp, bits));

	if (netBase == null || a < netBase)
		return null;

	return { start: a - netBase, limit: b - a + 1 };
}

function quicksetObject() {
	const getRadios = () => net.radios();
	const r2g = () => getRadios().find((r) => net.radioBand(r) == '2g') || (getRadios().length == 1 && !net.radioBand(getRadios()[0]) ? getRadios()[0] : null);
	const r5g = () => getRadios().find((r) => /^(5g|6g)$/.test(net.radioBand(r)));
	const apFor = (rad) => rad && net.wifis().find((s) => s.device == rad['.name'] && (s.mode == 'ap' || !s.mode));
	const lanAps = () => net.wifis().filter((s) => (s.mode == 'ap' || !s.mode) && (!s.network || list(s.network).includes('lan')));
	const mainAp = () => apFor(r2g()) || apFor(r5g()) || lanAps()[0] || net.wifis()[0] || null;

	const wanSec = () => data.section('network', 'wan') || data.sections('network', 'interface').find((s) => /^wan/.test(s['.name']) && s.proto != 'dhcpv6') || {};
	const wanSid = () => wanSec()['.name'] || 'wan';
	const wanLive = () => net.live(wanSid());
	const wanDevName = () => net.devOf(wanSid());
	const wanDevSec = () => { const d = wanDevName(); return d ? net.devSection(d) : null; };

	const lanSec = () => data.section('network', 'lan') || {};
	const dhcpLan = () => data.section('dhcp', 'lan') || data.sections('dhcp', 'dhcp').find((s) => s['interface'] == 'lan') || {};
	const wanZone = () => net.zones().find((z) => z.name == 'wan');

	const read = () => {
		const r2 = r2g(), r5 = r5g(), a2 = apFor(r2), a5 = apFor(r5), am = mainAp();
		const ws = wanSec(), wd = wanDevSec();
		const [ wip, wmask ] = splitAddrMask(ws, '', '255.255.255.0');
		const ls = lanSec(), dl = dhcpLan(), wz = wanZone();
		const [ lip, lmask ] = splitAddrMask(ls, '192.168.1.1', '255.255.255.0');
		const lbits = data.maskbits(lmask) ?? 24;
		const netNum = data.ip4(lip) != null ? data.ip4(data.network4(lip, lbits)) : null;
		const st = +(dl.start ?? 100), lim = Math.max(1, +(dl.limit ?? 150));
		const drange = netNum != null ? data.ip4s(netNum + st) + '-' + data.ip4s(netNum + st + lim - 1) : '192.168.1.100-192.168.1.249';

		return {
			wifi2g: r2 ? (!nat.isOn(r2.disabled) && (!a2 || !nat.isOn(a2.disabled))) : false,
			wifi5g: r5 ? (!nat.isOn(r5.disabled) && (!a5 || !nat.isOn(a5.disabled))) : false,
			ssid: am?.ssid || 'OpenWrt',
			wsec: am ? (net.encBase(am.encryption) || 'none') : 'psk2',
			wkey: am?.key || '',

			wan_proto: /^(static|pppoe)$/.test(ws.proto) ? ws.proto : 'dhcp',
			wan_ip: wip,
			wan_mask: wmask,
			wan_gw: ws.gateway || '',
			wan_dns: list(ws.dns).join(' '),
			wan_user: ws.username || '',
			wan_pass: ws.password || '',
			wan_mac: wd?.macaddr || ws.macaddr || '',

			lan_ip: lip,
			lan_mask: lmask,
			dhcp_on: !nat.isOn(dl.ignore),
			dhcp_range: drange,
			nat_on: wz ? nat.isOn(wz.masq, true) : true,

			hostname: main()?.hostname || 'OpenWrt'
		};
	};

	const secItems = [
		{ value: 'none', text: tr('None') },
		{ value: 'psk2', text: 'WPA2 PSK' },
		{ value: 'psk-mixed', text: 'WPA/WPA2 PSK' },
		{ value: 'sae', text: 'WPA3 PSK' },
		{ value: 'sae-mixed', text: 'WPA2/WPA3 PSK' }
	];
	const maskItems = [ '255.255.255.0', '255.255.255.128', '255.255.255.252', '255.255.0.0', '255.0.0.0' ];

	return {
		kind: 'quickset', title: 'Quick Set', icon: 'quickset', name: '', fixed: true, gone: () => false,
		minW: 620, width: wb.legacy ? 680 : 720,
		src: [ 'uci:network', 'uci:wireless', 'uci:dhcp', 'uci:firewall', 'uci:system', 'ifdump', 'netdev', 'wifi', 'info' ],
		read,
		tabs: [ {
			title: 'Quick Set',
			fields: [ {
				type: 'columns',
				left: [
					{
						type: 'group', label: 'Wireless', show: () => getRadios().length > 0,
						fields: [
							{ id: 'wifi2g', label: '2.4 GHz Wireless', type: 'check', text: 'Enabled', show: () => !!r2g() },
							{ id: 'wifi5g', label: '5 GHz Wireless', type: 'check', text: 'Enabled', show: () => !!r5g() },
							{ id: 'ssid', label: 'Network Name (SSID)', req: true, valid: (v) => new TextEncoder().encode(v).length > 32 ? tr('at most 32 bytes') : null },
							{ id: 'wsec', label: 'Security', type: 'combo', items: secItems },
							{ id: 'wkey', label: 'WiFi Password', type: 'secret', req: true, show: (v) => v.wsec != 'none', valid: (v, all) => /^[0-9a-f]{64}$/i.test(v) || (v.length >= 8 && v.length <= 63) || /^sae$/.test(all.wsec) ? null : tr('8 to 63 characters') }
						]
					},
					{
						type: 'group', label: 'Internet (WAN)',
						fields: [
							{ id: 'wan_proto', label: 'Address Acquisition', type: 'combo', items: [
								{ value: 'dhcp', text: tr('Automatic (DHCP)') },
								{ value: 'static', text: tr('Static') },
								{ value: 'pppoe', text: tr('PPPoE') }
							] },
							{ label: 'IP Address', live: () => net.v4(wanLive()).join(', ') || tr('not connected'), show: (v) => v.wan_proto != 'static' },
							{ label: 'Gateway', live: () => (wanLive()?.route || []).find((r) => r.mask === 0)?.nexthop || '', show: (v) => v.wan_proto != 'static' },
							{ id: 'wan_ip', label: 'IP Address', req: true, valid: 'ip4', show: (v) => v.wan_proto == 'static' },
							{ id: 'wan_mask', label: 'Netmask', type: 'combo', custom: true, req: true, items: maskItems, valid: (v) => data.maskbits(v) != null ? null : tr('IPv4 netmask'), show: (v) => v.wan_proto == 'static' },
							{ id: 'wan_gw', label: 'Gateway', opt: true, valid: 'ip4', show: (v) => v.wan_proto == 'static' },
							{ id: 'wan_dns', label: 'DNS Servers', opt: true, show: (v) => v.wan_proto == 'static', valid: (v) => v.trim().split(/[\s,]+/).filter(Boolean).every((x) => data.ip4(x) != null || x.includes(':')) ? null : tr('IP address') },
							{ id: 'wan_user', label: 'PPPoE User', req: true, show: (v) => v.wan_proto == 'pppoe' },
							{ id: 'wan_pass', label: 'PPPoE Password', type: 'secret', show: (v) => v.wan_proto == 'pppoe' },
							{ id: 'wan_mac', label: 'MAC Address', opt: true, valid: 'mac', placeholder: net.devs()[wanDevName()]?.mac || '' }
						]
					}
				],
				right: [
					{
						type: 'group', label: 'Local Network (LAN)',
						fields: [
							{ id: 'lan_ip', label: 'IP Address', req: true, valid: 'ip4' },
							{ id: 'lan_mask', label: 'Netmask', type: 'combo', custom: true, req: true, items: maskItems, valid: (v) => data.maskbits(v) != null ? null : tr('IPv4 netmask') },
							{ id: 'dhcp_on', label: 'DHCP Server', type: 'check', text: 'Enabled' },
							{ id: 'dhcp_range', label: 'DHCP Server Range', req: true, show: (v) => !!v.dhcp_on, placeholder: '192.168.1.100-192.168.1.249', valid: (v, all) => parseDhcpRange(v, all.lan_ip, all.lan_mask) ? null : tr('range inside LAN subnet, e.g. 192.168.1.100-192.168.1.249') },
							{ id: 'nat_on', label: 'NAT', type: 'check', text: 'Enabled' }
						]
					},
					{
						type: 'group', label: 'System',
						fields: [
							{ id: 'hostname', label: 'Router Identity', req: true, valid: 'hostname' },
							{ label: 'Current WAN IP', live: () => net.v4(wanLive()).join(', ') || tr('none') },
							{ label: 'Current LAN IP', live: () => net.v4(net.live('lan')).join(', ') || splitAddrMask(lanSec(), '', '')[0] },
							{ label: 'Uptime', live: () => fmt.time(R().uptime) },
							{ label: 'Password', type: 'button', text: 'Password...', click: () => nat.open('@password') }
						]
					}
				]
			} ]
		} ],
		save: (v, dirty) => data.commit(tr('Quick Set'), (tx) => {
			/* 1. Wireless */
			if (getRadios().length && [ 'wifi2g', 'wifi5g', 'ssid', 'wsec', 'wkey' ].some((k) => dirty.has(k))) {
				const r2 = r2g(), r5 = r5g();

				if (r2 && dirty.has('wifi2g')) {
					tx.set('wireless', r2['.name'], { disabled: v.wifi2g ? null : '1' });
					const a2 = apFor(r2);
					if (a2) tx.set('wireless', a2['.name'], { disabled: v.wifi2g ? null : '1' });
				}

				if (r5 && dirty.has('wifi5g')) {
					tx.set('wireless', r5['.name'], { disabled: v.wifi5g ? null : '1' });
					const a5 = apFor(r5);
					if (a5) tx.set('wireless', a5['.name'], { disabled: v.wifi5g ? null : '1' });
				}

				if ([ 'ssid', 'wsec', 'wkey' ].some((k) => dirty.has(k))) {
					const targets = lanAps().length ? lanAps() : (mainAp() ? [ mainAp() ] : []);

					targets.forEach((ap) => {
						tx.set('wireless', ap['.name'], {
							ssid: v.ssid.trim(),
							encryption: v.wsec,
							key: v.wsec == 'none' ? null : v.wkey
						});
					});
				}
			}

			/* 2. Internet (WAN) */
			if ([ 'wan_proto', 'wan_ip', 'wan_mask', 'wan_gw', 'wan_dns', 'wan_user', 'wan_pass', 'wan_mac' ].some((k) => dirty.has(k))) {
				const ws = wanSec(), wsid = wanSid();
				const ch = { proto: v.wan_proto };

				if (v.wan_proto == 'static') {
					const dnsList = v.wan_dns.trim() ? v.wan_dns.trim().split(/[\s,]+/).filter(Boolean) : null;

					Object.assign(ch, {
						ipaddr: v.wan_ip.trim(),
						netmask: v.wan_mask.trim(),
						gateway: v.wan_gw.trim() || null,
						dns: dnsList,
						username: null,
						password: null
					});
				}
				else if (v.wan_proto == 'pppoe') {
					Object.assign(ch, {
						username: v.wan_user.trim(),
						password: v.wan_pass || null,
						ipaddr: null, netmask: null, gateway: null, dns: null
					});
				}
				else {
					Object.assign(ch, {
						ipaddr: null, netmask: null, gateway: null, dns: null,
						username: null, password: null
					});
				}

				if (ws['.name'])
					tx.set('network', wsid, ch);
				else
					tx.add('network', 'interface', wsid, ch);

				if (dirty.has('wan_mac')) {
					const wd = wanDevSec(), mac = v.wan_mac.trim() || null;

					if (wd)
						tx.set('network', wd['.name'], { macaddr: mac });
					else
						tx.set('network', wsid, { macaddr: mac });
				}
			}

			/* 3. Local Network (LAN) & DHCP & NAT */
			if (dirty.has('lan_ip') || dirty.has('lan_mask')) {
				const ls = lanSec();
				const wasCidr = !ls.netmask && list(ls.ipaddr)[0]?.includes('/');
				const bits = data.maskbits(v.lan_mask.trim()) ?? 24;

				if (ls['.name']) {
					tx.set('network', ls['.name'], wasCidr
						? { ipaddr: [ v.lan_ip.trim() + '/' + bits ], netmask: null }
						: { ipaddr: v.lan_ip.trim(), netmask: v.lan_mask.trim() });
				}
			}

			if (dirty.has('dhcp_on') || dirty.has('dhcp_range') || dirty.has('lan_ip') || dirty.has('lan_mask')) {
				const dl = dhcpLan();
				const parsed = v.dhcp_on ? parseDhcpRange(v.dhcp_range, v.lan_ip, v.lan_mask) : null;
				const dch = Object.assign({ ignore: v.dhcp_on ? null : '1' }, parsed ? { start: String(parsed.start), limit: String(parsed.limit) } : {});

				if (dl['.name'])
					tx.set('dhcp', dl['.name'], dch);
				else if (v.dhcp_on)
					tx.add('dhcp', 'dhcp', 'lan', Object.assign({ 'interface': 'lan', leasetime: '12h', dhcpv4: 'server' }, dch));
			}

			if (dirty.has('nat_on')) {
				const wz = wanZone();

				if (wz)
					tx.set('firewall', wz['.name'], { masq: v.nat_on ? '1' : '0' });
			}

			/* 4. System Identity */
			if (dirty.has('hostname')) {
				const sysSec = main();

				if (sysSec)
					tx.set('system', sysSec['.name'], { hostname: v.hostname.trim() });
				else
					tx.add('system', 'system', null, { hostname: v.hostname.trim() });
			}
		})
	};
}

const quickset = {
	id: 'quickset', title: 'Quick Set', icon: 'quickset', always: true,
	pages: { 'admin/quickstart': '', 'admin/network/quickstart': '' },
	src: [ 'uci:network', 'uci:wireless', 'uci:dhcp', 'uci:firewall', 'uci:system', 'ifdump', 'netdev', 'wifi', 'info' ],
	object: quicksetObject
};

return baseclass.extend({ __init__() {
	nat.register('quickset', quickset);
	nat.define(resources, health, identity, clock, logging, password, sshkeys, scheduler, startup, processes, disks, leds, history, backup, files, log, ping, traceroute, lookup, torch, sniffer, ipscan, wol, traffic, reboot, shutdown);
} });
