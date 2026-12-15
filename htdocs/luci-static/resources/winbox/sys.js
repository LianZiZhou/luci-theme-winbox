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

const resources = {
	id: 'resources', title: 'Resources', icon: 'resources', pages: { 'admin/status/overview': '' }, src: [ 'info', 'board', 'stat' ],
	object: () => ({
		kind: 'resources', title: 'Resources', icon: 'resources', ro: true, read: () => ({}), src: [ 'info', 'board', 'stat' ],
		actions: [ { text: 'Reboot', click: () => nat.open('@reboot') } ],
		config: [ { text: 'Processes', click: () => nat.open('@processes') }, { text: 'Disks', click: () => nat.open('@disks') } ],
		tabs: [
			{ title: 'General', fields: [
				{ label: 'Uptime', live: () => fmt.time(R().uptime) },
				{ label: 'Free Memory', type: 'bar', live: () => [ fmt.bytes(free()), pct(free(), M().total) ] }, { label: 'Total Memory', live: () => fmt.bytes(M().total) },
				{ label: 'Free HDD Space', type: 'bar', live: () => [ fmt.bytes(root()[0]), pct(...root()) ] }, { label: 'Total HDD Size', live: () => fmt.bytes(root()[1]) },
				{ label: 'CPU', live: () => B().system }, { label: 'CPU Count', live: () => get('stat')?.cores.length }, { label: 'CPU Load', type: 'bar', live: () => [ (get('stat')?.load ?? 0) + ' %', get('stat')?.load ] }, { label: 'Load Average', live: () => (R().load || []).map((x) => (x / 65536).toFixed(2)).join('  ') },
				{ type: 'sep' },
				{ label: 'Board Name', live: () => B().model }, { label: 'Architecture', live: () => B().release?.target }, { label: 'Version', live: () => (B().release?.version || '') + ' (' + (B().release?.revision || '') + ')' }, { label: 'Kernel Version', live: () => B().kernel }, { label: 'Build Time', live: () => B().release?.builddate ? fmt.date(B().release.builddate * 1000) : '' }
			] },
			{ title: 'CPU', fields: [
				{ type: 'table', cols: [ { id: 'c', text: 'CPU' }, { id: 'l', text: 'Load' } ], live: () => (get('stat')?.cores || []).map((l, i) => ({ id: 'c' + i, cells: { c: { t: 'cpu' + i, icon: 'cpu', icls: 'cyan' }, l: { t: l + ' %', pct: l } } })) },
				{ type: 'graph', step: 2, min: 100, fmt: (n) => Math.round(n) + ' %', live: () => get('stat')?.hist, series: [ { name: 'CPU Load', i: 0 } ] }
			] }
		]
	})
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
	object: () => ({
		kind: 'password', title: 'Password', icon: 'admin', only: true, ok: 'Change Password', focus: true, read: () => ({ p1: '', p2: '' }),
		config: [ { text: 'SSH Keys', click: () => nat.open('@sshkeys') }, { text: 'IP Services', click: () => nat.open('@services') } ],
		tabs: [ { title: 'General', fields: [ { label: 'User', live: () => 'root' }, { id: 'p1', label: 'New Password', type: 'secret', req: true }, { id: 'p2', label: 'Confirm Password', type: 'secret', req: true, valid: (v, all) => v == all.p1 ? null : tr('the passwords do not match') } ] } ],
		save: async (v) => {
			if (!await data.ubus.setPassword('root', v.p1))
				throw new Error(tr('The password could not be changed'));

			nat.event(tr('Password changed'), 'ok');
		}
	})
};

/* ---------------------------------------------------------- files as tables */

const KEYS = '/etc/dropbear/authorized_keys', CRON = '/etc/crontabs/root';
const lines = (s) => String(s || '').split('\n').filter((l) => l.trim());
const putFile = async (path, l, src, mode) => { await fs.write(path, l.length ? l.join('\n') + '\n' : '', mode); await data.refresh(src); };

data.define('sshkeys', () => fs.read(KEYS).catch(() => ''), 8000);
data.define('zones', () => data.ubus.timezones(), 600000);
data.define('rclocal', () => fs.read('/etc/rc.local').catch(() => ''), 10000);

const sshkeys = {
	id: 'sshkeys', title: 'SSH Keys', icon: 'ssh', pages: { 'admin/system/admin/sshkeys': 'keys' },
	tabs: [ {
		id: 'keys', title: 'SSH Keys', src: [ 'sshkeys' ], cols: [ { id: 'c', text: 'Key Owner' }, { id: 't', text: 'Key Type' }, { id: 'k', text: 'Key' } ],
		rows: () => lines(get('sshkeys')).map((l) => { const m = /^(?:(.*)\s)?((?:ssh|ecdsa|sk)-\S+)\s+(\S+)\s*(.*)$/.exec(l) || [ 0, '', '', l, '' ]; return { id: l, name: m[4] || m[2], v: { c: { t: m[4] || tr('unnamed'), icon: 'key', icls: 'cyan' }, t: m[2], k: m[3].slice(-32) } }; }),
		add: () => ({ kind: 'sshkey', title: 'SSH Key', icon: 'ssh', isNew: true, read: () => ({ key: '' }), tabs: [ { title: 'General', fields: [ { id: 'key', label: 'Public Key', type: 'area', rows: 6, req: true, wrap: true, valid: (v) => /^((.*\s)?(ssh|ecdsa|sk)-\S+\s+[A-Za-z0-9+\/]+=*)/.test(v.trim()) ? null : tr('not a public key') } ] } ], save: (v) => putFile(KEYS, lines(get('sshkeys')).concat(v.key.trim().replace(/\s*\n\s*/g, '')), 'sshkeys', 384) }),
		remove: (rows) => putFile(KEYS, lines(get('sshkeys')).filter((l) => !rows.some((r) => r.id == l)), 'sshkeys', 384)
	} ]
};

const CRE = /^(#\s*)?((?:[\d*\/,-]+|[a-z]{3}(?:[-,][a-z]{3})*)\s+(?:[\d*\/,-]+)\s+(?:[\d*\/,-]+)\s+(?:[\d*\/,-]+|[a-z]{3}(?:[-,][a-z]{3})*)\s+(?:[\d*\/,-]+|[a-z]{3}(?:[-,][a-z]{3})*)|@\w+)\s+(.+)$/i;
const saveCron = async (l) => { await putFile(CRON, l, 'cron'); await data.exec('/etc/init.d/cron', [ 'reload' ]).catch(() => {}); };
const cronValid = (max) => (v) => /^(\*|[\d,-]+|[a-z]{3}([-,][a-z]{3})*)(\/\d+)?$/i.test(v) && !(v.match(/\d+/g) || []).some((n) => +n > max) ? null : tr('*, number, range or */step');

function cronObject(line, copy) {
	const m = CRE.exec(line || '') || [], at = /^@/.test(m[2] || '') ? null : (m[2] || '').split(/\s+/), isNew = !line || copy;

	return {
		kind: 'cron', title: 'Scheduler', icon: 'cron', name: m[3]?.slice(0, 40), isNew, toggle: true, src: [ 'cron' ], gone: () => !lines(get('cron')).includes(line),
		read: () => ({ '.on': !m[1], min: at?.[0] || '0', hour: at?.[1] || '*', day: at?.[2] || '*', mon: at?.[3] || '*', wday: at?.[4] || '*', cmd: m[3] || '' }),
		tabs: [ { title: 'General', fields: [ { id: 'min', label: 'Minute', req: true, valid: cronValid(59) }, { id: 'hour', label: 'Hour', req: true, valid: cronValid(23) }, { id: 'day', label: 'Day', req: true, valid: cronValid(31) }, { id: 'mon', label: 'Month', req: true, valid: cronValid(12) }, { id: 'wday', label: 'Week Day', req: true, valid: cronValid(7), help: '0 and 7 are Sunday' }, { id: 'cmd', label: 'On Event', type: 'area', rows: 3, req: true } ] } ],
		copy: () => cronObject(line, true), remove: () => saveCron(lines(get('cron')).filter((l) => l != line)),
		save: (v) => { const n = (v['.on'] ? '' : '# ') + [ v.min, v.hour, v.day, v.mon, v.wday ].join(' ') + ' ' + v.cmd.trim().replace(/\s*\n\s*/g, '; '), l = lines(get('cron')); return saveCron(isNew ? l.concat(n) : l.map((x) => x == line ? n : x)).then(() => { line = n; }); }
	};
}

const scheduler = {
	id: 'scheduler', title: 'Scheduler', icon: 'cron', pages: { 'admin/system/crontab': 'scheduler' },
	tabs: [ {
		id: 'scheduler', title: 'Scheduler', src: [ 'cron' ], cols: [ { id: 'cmd', text: 'On Event', max: 420 }, { id: 'min', text: 'Minute' }, { id: 'hour', text: 'Hour' }, { id: 'day', text: 'Day' }, { id: 'mon', text: 'Month' }, { id: 'wday', text: 'Week Day' } ],
		rows: () => lines(get('cron')).map((l) => [ l, CRE.exec(l) ]).filter(([ , m ]) => m).map(([ l, m ]) => { const a = m[2].split(/\s+/); return { id: l, name: m[3], disabled: !!m[1], v: { cmd: { t: m[3], icon: 'sched', icls: m[1] ? 'fade' : 'cyan' }, min: a[0], hour: a[1], day: a[2], mon: a[3], wday: a[4] } }; }),
		open: (r) => cronObject(r.id), add: () => cronObject(null), remove: (rows) => saveCron(lines(get('cron')).filter((l) => !rows.some((r) => r.id == l))),
		toggle: (rows, on) => saveCron(lines(get('cron')).map((l) => rows.some((r) => r.id == l) ? (on ? '' : '# ') + l.replace(/^#\s*/, '') : l))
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
		config: () => [ { text: 'Startup Script', config: true, click: () => nat.run(() => data.load('rclocal').then(() => nat.openObject({ kind: 'rclocal', path: '@startup/rc:local', title: 'Startup Script', icon: 'startup', src: [ 'rclocal' ], read: () => ({ text: get('rclocal') }), tabs: [ { title: 'General', fields: [ { id: 'text', label: 'Commands run after boot, before "exit 0"', type: 'area', rows: 14 } ] } ], save: (v) => fs.write('/etc/rc.local', v.text.replace(/\r/g, '').replace(/\n*$/, '\n')).then(() => data.refresh('rclocal')) }))) } ]
	} ]
};

const kill = (rows, sig) => nat.run(async () => { for (const r of rows) await fs.exec('/bin/kill', [ '-' + sig, r.id ]); await data.refresh('procs'); });

const processes = {
	id: 'processes', title: 'Processes', icon: 'cpu', pages: { 'admin/status/processes': 'processes' },
	tabs: [ {
		id: 'processes', title: 'Processes', src: [ 'procs' ], cols: [ { id: 'cmd', text: 'Command', max: 420 }, { id: 'cpu', text: 'CPU', align: 'right' }, { id: 'mem', text: 'Memory', align: 'right' }, { id: 'pid', text: 'PID', align: 'right' }, { id: 'u', text: 'User' } ],
		rows: () => (get('procs') || []).map((p) => ({ id: p.PID, name: p.COMMAND.split(' ')[0], v: { cmd: { t: p.COMMAND, icon: 'cpu', icls: /^\[/.test(p.COMMAND) ? 'fade' : 'green' }, cpu: p['%CPU'].replace('%', ' %'), mem: { t: fmt.bytes(p.VSZ * 1024) }, pid: p.PID, u: p.USER } })),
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

/* ------------------------------------------------------------------- files */

const base = (p) => p.replace(/\/+$/, '').split('/').pop();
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

async function upload(files, dir) {
	for (const f of files) {
		const d = new FormData();

		d.append('sessionid', L.env.sessionid);
		d.append('filename', (dir == '/' ? '' : dir) + '/' + f.name);
		d.append('filedata', f);

		const r = await fetch(L.env.cgi_base + '/cgi-upload', { method: 'post', body: d }), j = await r.json().catch(() => ({}));

		if (!r.ok || j.failure)
			throw new Error(j.message || r.statusText);

		nat.event(tr('Uploaded') + ': ' + f.name, 'ok');
	}

	await data.refresh('files');
}

const pick = () => { const dir = cwd, i = E('input', { 'type': 'file', 'multiple': true, 'change': () => nat.run(() => upload(i.files, dir)) }); i.click(); };
const down = (r) => cgi('/cgi-download', { sessionid: L.env.sessionid, path: r.path, filename: base(r.path) });

async function editFile(r) {
	if (r.size > TEXT)
		return down(r);

	const text = await fs.read(r.path);

	if (/\0/.test(text))
		return down(r);

	nat.openObject({
		kind: 'file', path: null, title: 'File', icon: 'files', name: base(r.path), read: () => ({ text }), focus: true,
		actions: [ { text: 'Download', click: () => down(r) } ],
		tabs: [ { title: 'General', fields: [ { id: 'text', label: '', type: 'area', rows: 24 } ] } ], save: (v) => fs.write(r.path, v.text, r.mode & 0o777).then(() => data.refresh('files'))
	});
}

const files = {
	id: 'files', title: 'Files', icon: 'files', always: true, pages: { 'admin/system/filemanager': 'files' },
	tabs: [ {
		id: 'files', title: 'Files', src: [ 'files' ], cols: [ { id: 'n', text: 'File Name' }, { id: 't', text: 'Type' }, { id: 's', text: 'Size', align: 'right' }, { id: 'm', text: 'Last Modified' }, { id: 'p', text: 'Permissions', autohide: true } ],
		status: () => cwd, alwaysConfirm: true, drop: (fl) => nat.run(() => upload(fl, cwd)),
		rows: () => (cwd == '/' ? [] : [ { id: '..', name: '..', fixed: true, dir: true, path: cwd.replace(/\/[^\/]*$/, '') || '/', v: { n: { t: '..', icon: 'folder', icls: 'fade', k: '\u0000' } } } ]).concat((get('files') || []).map((e) => ({ id: e.name, name: e.name, dir: e.type == 'directory', path: (cwd == '/' ? '' : cwd) + '/' + e.name, size: e.size, mode: e.mode, v: { n: { t: e.name, icon: e.type == 'directory' ? 'folder' : 'file', icls: e.type == 'directory' ? 'cyan' : '', k: (e.type == 'directory' ? '0' : '1') + e.name.toLowerCase() }, t: tr(e.type == 'directory' ? 'directory' : e.type == 'symlink' ? 'link' : /\.([a-z0-9]+)$/i.test(e.name) ? '.' + /\.([a-z0-9]+)$/i.exec(e.name)[1] + ' file' : 'file'), s: e.type == 'file' ? fmt.bytes(e.size) : '', m: e.mtime ? fmt.date(e.mtime * 1000) : '', p: (e.mode & 0o777).toString(8) } })).sort((a, b) => (b.dir - a.dir) || (a.id < b.id ? -1 : 1))),
		open: (r) => { nat.run(() => r.dir ? enter(r.path) : editFile(r)); }, remove: async (rows) => { for (const r of rows) await fs.remove(r.path); await data.refresh('files'); },
		actions: (rows) => [ { text: 'Upload', click: pick }, { text: 'Download', enabled: rows.length > 0 && rows.every((r) => !r.dir), click: () => rows.forEach((r, i) => setTimeout(() => down(r), i * 400)) }, { text: 'Edit', enabled: rows.length == 1 && !rows[0].dir, click: () => nat.run(() => editFile(rows[0])) } ]
	} ]
};

/* --------------------------------------------------------------------- log */

const FAC = [ 'kernel', 'user', 'mail', 'daemon', 'auth', 'syslog', 'lpr', 'news', 'uucp', 'cron', 'auth', 'ftp', 'ntp', 'audit', 'alert', 'clock', 'local0', 'local1', 'local2', 'local3', 'local4', 'local5', 'local6', 'local7' ];
const SEV = [ 'emergency', 'alert', 'critical', 'error', 'warning', 'notice', 'info', 'debug' ];

const log = {
	id: 'log', title: 'Log', icon: 'log', pages: { 'admin/status/logs': 'log', 'admin/status/logs/syslog': 'log', 'admin/status/syslog': 'log' },
	tabs: [ {
		id: 'log', title: 'Log', src: [ 'log' ], stick: true, cols: [ { id: 't', text: 'Time' }, { id: 'p', text: 'Topics' }, { id: 'w', text: 'Process' }, { id: 'm', text: 'Message', max: 900 } ],
		rows: () => (get('log') || []).map((l) => { const s = l.priority & 7, m = /^([\w.\/-]+)(?:\[\d+\])?:\s+(.*)$/.exec(l.msg), k = /^\[\s*\d+\.\d+\]\s*(.*)$/.exec(l.msg); return { id: 'l' + l.id, cls: s <= 3 ? 'bad' : s == 4 ? 'warn' : '', v: { t: fmt.date(l.time), p: FAC[l.priority >> 3] + ', ' + SEV[s], w: m && l.source ? m[1] : '', m: k ? k[1] : m && l.source ? m[2] : l.msg } }; }),
		config: () => [ { text: 'Logging', config: true, click: () => nat.open('@logging') } ]
	} ]
};

/* ------------------------------------------------------------------- tools */

const FAM = [ { value: '', text: tr('auto') }, { value: '-4', text: 'IPv4' }, { value: '-6', text: 'IPv6' } ];
const bin = async (...paths) => { for (const p of paths) { try { const s = await fs.stat(p); if (s) return p; } catch (e) {} } return paths[0]; };

const ping = {
	id: 'ping', title: 'Ping', icon: 'ping', pages: { 'admin/network/diagnostics': '' },
	tool: (arg) => ({
		values: { host: arg?.host || 'openwrt.org', dev: '', count: '', size: '', fam: '' }, stick: true,
		fields: [ { id: 'host', label: 'Ping To', req: true, valid: 'host' }, { id: 'dev', label: 'Interface', type: 'combo', items: () => [ { value: '', text: tr('auto') } ].concat(net.devItems()()) }, { id: 'fam', label: 'Family', type: 'combo', items: FAM }, { id: 'count', label: 'Packet Count', opt: true, valid: 'uint' }, { id: 'size', label: 'Packet Size', opt: true, valid: [ 0, 65507 ] } ],
		cols: [ { id: 'n', text: 'Seq #', align: 'right' }, { id: 'h', text: 'Host' }, { id: 't', text: 'Time', align: 'right' }, { id: 'b', text: 'Reply Size', align: 'right' }, { id: 'l', text: 'TTL', align: 'right' }, { id: 's', text: 'Status' } ],
		run: async (v, job) => {
			const cmd = await bin('/bin/ping', '/usr/bin/ping'), times = [];
			let sent = 0;

			while (!job.stopped && (!v.count || sent < +v.count)) {
				const at = Date.now(), r = await fs.exec(cmd, [].concat(v.fam || [], [ '-c', '1', '-W', '1' ], v.size ? [ '-s', v.size ] : [], v.dev ? [ '-I', v.dev ] : [], v.host));
				const m = /(\d+) bytes from ([^\s:]+(?::[0-9a-f:]+)?):? (?:icmp_)?seq=\d+ (?:ttl|hlim)=(\d+) time=([\d.]+)/i.exec(r.stdout || '');

				if (!m && /bad address|unknown host|invalid|not found/i.test(r.stderr || ''))
					throw new Error(r.stderr.trim().replace(/^ping: /, ''));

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
			const cmd = await bin('/bin/traceroute', '/usr/bin/traceroute');

			for (let n = 1; n <= +v.max && !job.stopped; n++) {
				const r = await fs.exec(cmd, [].concat(v.fam || [], [ '-f', String(n), '-m', String(n), '-q', '3', '-w', '1', '-n', v.host ]));

				if (r.code && !r.stdout)
					throw new Error((r.stderr || '').trim());

				const dst = /\(([0-9a-f.:]+)\)/i.exec(r.stdout)?.[1], line = r.stdout.trim().split('\n').pop(), host = /^\s*\d+\s+(?:\*\s+)*([0-9a-f.:]+)/i.exec(line)?.[1], t = (line.match(/([\d.]+) ms/g) || []).map(parseFloat);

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
			const r = await fs.exec(await bin('/usr/bin/nslookup'), [ v.host ].concat(v.server || [])), out = (r.stdout || '').split(/\n\s*\n/).slice(1).join('\n');
			let name = v.host, i = 0;

			out.split('\n').forEach((l) => {
				const n = /^Name:\s*(\S+)/.exec(l), a = /^Address(?:\s*\d+)?:\s*(\S+)/.exec(l), c = /^(\S+)\s+canonical name = (\S+)/.exec(l), p = /^(\S+)\s+name = (\S+)/.exec(l);

				if (n) name = n[1];
				if (a) job.put({ id: 'r' + i++, v: { n: name, t: a[1].includes(':') ? 'AAAA' : 'A', v: a[1] } });
				if (c) job.put({ id: 'r' + i++, v: { n: c[1], t: 'CNAME', v: c[2] } });
				if (p) job.put({ id: 'r' + i++, v: { n: p[1], t: 'PTR', v: p[2] } });
			});

			if (!i)
				throw new Error((/\*\* (.*)/.exec(r.stdout + r.stderr)?.[1] || r.stderr || tr('no answer')).trim());
		}
	})
};

const reboot = {
	id: 'reboot', title: 'Reboot', icon: 'reboot', pages: { 'admin/system/reboot': '' },
	run: async () => { if (await wb.dialog({ title: tr('Reboot'), ok: tr('Reboot'), body: E('span', {}, [ tr('Do you want to reboot the router?') ]) })) nat.run(() => data.ubus.reboot()); }
};

return baseclass.extend({ __init__() { nat.define(resources, identity, clock, logging, password, sshkeys, scheduler, startup, processes, disks, leds, history, files, log, ping, traceroute, lookup, reboot); } });
