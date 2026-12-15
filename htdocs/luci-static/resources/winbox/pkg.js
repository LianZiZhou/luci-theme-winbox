'use strict';
'require baseclass';
'require fs';
'require winbox.wb as wbm';
'require winbox.data as dm';
'require winbox.native as nm';
'require winbox.net as netm';

/* System > Packages, universal backend for package-manager-call, opkg-call, opkg and apk */

const wb = wbm.api, data = dm.api, nat = nm.api, net = netm.api;
const tr = wb.tr, fmt = data.fmt, get = data.get;
const NEVER = 1e9;

let backendP = null;

const stat = (p) => fs.stat(p).catch(() => null);

/* Auto-detect package backend once and cache: Tier 1 pm -> Tier 2 opkg -> Tier 3 apk */
function probeBackend() {
	if (backendP)
		return backendP;

	const p = (async () => {
		if (await stat('/usr/libexec/package-manager-call')) {
			const hasApk = (typeof(L.hasSystemFeature) == 'function' && !!L.hasSystemFeature('apk')) || !!(await stat('/usr/bin/apk'));

			return { tier: 'pm', cmd: '/usr/libexec/package-manager-call', mgr: hasApk ? 'apk' : 'opkg' };
		}

		const opkgCall = await stat('/usr/libexec/opkg-call');
		const opkgBin = (await stat('/bin/opkg')) ? '/bin/opkg' : (await stat('/usr/bin/opkg')) ? '/usr/bin/opkg' : null;

		if (opkgCall || opkgBin)
			return { tier: 'opkg', call: opkgCall ? '/usr/libexec/opkg-call' : null, cmd: opkgBin || '/bin/opkg', mgr: 'opkg' };

		const apkBin = (await stat('/usr/bin/apk')) ? '/usr/bin/apk' : (await stat('/sbin/apk')) ? '/sbin/apk' : null;

		if (apkBin)
			return { tier: 'apk', cmd: apkBin, mgr: 'apk' };

		backendP = null;

		return { tier: 'none', cmd: null, mgr: 'opkg' };
	})();

	backendP = p;

	return p;
}

/* digits by value, letters by order */
function compare(a, b) {
	const x = String(a || '').match(/\d+|[a-z]+|~/gi) || [], y = String(b || '').match(/\d+|[a-z]+|~/gi) || [];

	for (let i = 0; i < Math.max(x.length, y.length); i++) {
		const p = x[i], q = y[i];

		if (p === q) continue;
		if (p == null) return q == '~' ? 1 : -1;
		if (q == null) return p == '~' ? -1 : 1;

		const n = /^\d/.test(p) && /^\d/.test(q) ? Number(p) - Number(q) : p < q ? -1 : 1;

		if (n) return n;
	}

	return 0;
}

function putPkg(out, name, pkg) {
	if (!name)
		return false;

	const old = out[name];

	if (!old || compare(pkg.version, old.version) > 0) {
		out[name] = pkg;

		return true;
	}

	return false;
}

/* Parse JSON (apk), opkg control blocks, "name - version - desc" lines, or apk list text */
function parse(s) {
	const out = {};

	if (!s || !String(s).trim())
		return out;

	const text = String(s).replace(/\r\n/g, '\n');

	if (/^\s*\[/.test(text)) {
		try {
			const arr = JSON.parse(text);

			if (Array.isArray(arr)) {
				arr.forEach((p) => {
					if (!p || !p.name)
						return;

					const tags = Array.isArray(p.tags) ? p.tags.join(' ') : String(p.tags || '');
					const sect = /openwrt:section=(\S+)/.exec(tags)?.[1] || String(p.origin || '').split('/')[2] || p.section || '';
					const deps = Array.isArray(p.depends) ? p.depends.filter(Boolean) : [];

					putPkg(out, p.name, {
						version: String(p.version || ''),
						size: +(p['file-size'] ?? p.size) || 0,
						isize: +(p['installed-size'] ?? p.installed_size) || 0,
						desc: String(p.description || ''),
						sect,
						deps
					});
				});

				return out;
			}
		}
		catch (e) {}
	}

	if (/^(?:Package|Version):/m.test(text)) {
		text.split(/\n\n+/).forEach((b) => {
			const f = (k) => new RegExp('^' + k + ':\\s*(.*(?:\\n[ \\t].*)*)', 'm').exec(b)?.[1];
			const name = (f('Package') || '').trim();

			if (name && !/\b(?:not-installed|deinstall)\b/.test(f('Status') || '')) {
				putPkg(out, name, {
					version: (f('Version') || '').trim(),
					size: +f('Size') || 0,
					isize: +f('Installed-Size') || 0,
					desc: (f('Description') || '').replace(/\s+/g, ' ').trim(),
					sect: (f('Section') || '').trim(),
					deps: (f('Depends') || '').split(/,\s*/).map((d) => d.trim()).filter(Boolean)
				});
			}
		});

		return out;
	}

	let last = null;

	text.split('\n').forEach((rawLine) => {
		const line = rawLine.trimEnd();

		if (!line) {
			last = null;

			return;
		}

		if (last && /^\s+\S/.test(line)) {
			last.desc = (last.desc ? last.desc + ' ' : '') + line.trim();

			return;
		}

		const om = /^([A-Za-z0-9][A-Za-z0-9._+-]*)\s+-\s+(\S+)(?:\s+-\s+(.*))?$/.exec(line);

		if (om) {
			const pkg = { version: om[2], size: 0, isize: 0, desc: (om[3] || '').trim(), sect: '', deps: [] };

			last = putPkg(out, om[1], pkg) ? pkg : null;

			return;
		}

		const am = /^(.+)-(\d[^-\s]*(?:-(?:r\d+|rc\d+|alpha\d*|beta\d*|pre\d*|git\S*))*)\s+(\S+)\s+\{([^}]*)\}/.exec(line) ||
			/^(.+?)-(\d\S*)\s+(\S+)\s+\{([^}]*)\}/.exec(line);

		if (am) {
			const origin = am[4] || '', sect = origin.includes('/') ? (origin.split('/')[2] || '') : '';
			const pkg = { version: am[2], size: 0, isize: 0, desc: '', sect, deps: [] };

			last = putPkg(out, am[1], pkg) ? pkg : null;

			return;
		}

		last = null;
	});

	return out;
}

function mergeUpgradable(s, out) {
	String(s || '').replace(/\r\n/g, '\n').split('\n').forEach((line) => {
		const m = /^([A-Za-z0-9][A-Za-z0-9._+-]*)\s+-\s+(\S+)\s+-\s+(\S+)$/.exec(line.trim());

		if (!m)
			return;

		const old = out[m[1]];

		if (!old)
			out[m[1]] = { version: m[3], size: 0, isize: 0, desc: '', sect: '', deps: [] };
		else if (compare(m[3], old.version) > 0)
			out[m[1]] = Object.assign({}, old, { version: m[3] });
	});

	return out;
}

async function execText(cmd, args, allowEmpty) {
	if (typeof(fs.exec_direct) == 'function') {
		try {
			const out = await fs.exec_direct(cmd, args, 'text');

			if (typeof(out) == 'string' && (allowEmpty || out.trim()))
				return out;
		}
		catch (e) {}
	}

	const r = await fs.exec(cmd, args);

	if (r.code && !r.stdout)
		throw new Error((r.stderr || '').trim() || tr('Action failed'));

	return r.stdout || '';
}

function parseActionResult(raw, code, stderr) {
	const s = String(raw || '').trim();

	if (s.startsWith('{')) {
		try {
			const j = JSON.parse(s);

			if (j && typeof(j) == 'object' && ('code' in j || 'stdout' in j || 'stderr' in j)) {
				return {
					code: j.code != null ? +j.code : (code || 0),
					stdout: j.stdout || '',
					stderr: [ j.stderr, stderr ].filter(Boolean).join('\n')
				};
			}
		}
		catch (e) {}
	}

	const failText = !code && /(?:^|\n)(?:Collected errors:|ERROR:|opkg_[^:\n]*:\s*(?:Cannot|Failed|Unknown)|Signature check failed)/i.test(s);

	return { code: failText ? 1 : (code || 0), stdout: raw || '', stderr: stderr || '' };
}

async function execPm(cmd, args) {
	if (typeof(fs.exec_direct) == 'function') {
		try {
			const raw = await fs.exec_direct(cmd, args, 'text');

			if (typeof(raw) == 'string')
				return parseActionResult(raw, 0, '');
		}
		catch (e) {}
	}

	const r = await fs.exec(cmd, args);

	return parseActionResult(r.stdout || '', r.code || 0, r.stderr || '');
}

async function read(list) {
	const b = await probeBackend(), isAvail = list == 'list-available';

	if (b.tier == 'pm')
		return parse(await execText(b.cmd, [ list ], isAvail));

	if (b.tier == 'opkg') {
		if (b.call) {
			try {
				const raw = await execText(b.call, [ list ], isAvail);

				if (isAvail || raw.trim())
					return parse(raw);
			}
			catch (e) {}
		}

		if (isAvail) {
			const [ rawList, rawUp ] = await Promise.all([
				execText(b.cmd, [ 'list' ], true).catch(() => ''),
				execText(b.cmd, [ 'list-upgradable' ], true).catch(() => '')
			]);

			return mergeUpgradable(rawUp, parse(rawList));
		}

		return parse(await execText(b.cmd, [ 'list-installed' ], false));
	}

	if (b.tier == 'apk') {
		const flag = isAvail ? '--available' : '--installed';

		try {
			const raw = await execText(b.cmd, [ 'query', '--fields', 'all', '--format', 'json', flag ], isAvail);

			if (/^\s*\[/.test(raw))
				return parse(raw);
		}
		catch (e) {}

		return parse(await execText(b.cmd, isAvail ? [ 'list' ] : [ 'list', '-I' ], isAvail));
	}

	throw new Error(tr('No package manager found'));
}

async function execAction(b, action, names, opts) {
	if (b.tier == 'pm') {
		const extra = action == 'remove' && b.mgr == 'opkg' ? [ '--autoremove' ] :
			action == 'install' && opts?.local && b.mgr == 'apk' ? [ '--allow-untrusted' ] : [];
		let r = await execPm(b.cmd, [ action ].concat(extra, names));

		if (r.code && opts?.local && b.mgr == 'apk' && /unknown option|unrecognized|invalid option|usage:/i.test(r.stdout + '\n' + r.stderr))
			r = await execPm(b.cmd, [ action ].concat(names));

		return r;
	}

	if (b.tier == 'opkg') {
		const args = action == 'remove' ? [ 'remove', '--autoremove' ].concat(names) : [ action ].concat(names);
		const r = await fs.exec(b.cmd, args);

		return parseActionResult(r.stdout || '', r.code || 0, r.stderr || '');
	}

	if (b.tier == 'apk') {
		const map = { update: [ 'update' ], install: opts?.local ? [ 'add', '--allow-untrusted' ] : [ 'add' ], remove: [ 'del' ], upgrade: [ 'upgrade' ] };
		const args = (map[action] || [ action ]).concat(names);
		const r = await fs.exec(b.cmd, args);

		return parseActionResult(r.stdout || '', r.code || 0, r.stderr || '');
	}

	throw new Error(tr('No package manager found'));
}

data.define('pkgi', () => read('list-installed'), NEVER);
data.define('pkga', () => read('list-available'), NEVER);

const inst = () => get('pkgi') || {}, avail = () => get('pkga') || {};
const newer = (n) => avail()[n] && inst()[n] && compare(avail()[n].version, inst()[n].version) > 0 ? avail()[n].version : '';
let job = '', onupdate = null, lastUp = -1;

function notify() {
	if (!onupdate)
		return;

	const n = Object.keys(inst()).filter((k) => newer(k)).length;

	if (n !== lastUp) {
		lastUp = n;
		onupdate(n);
	}
}

async function run(action, names, label, opts) {
	if (job)
		return;

	job = label + '...';
	redraw();

	try {
		const b = await probeBackend();
		const r = await execAction(b, action, names, opts);

		if (r.code) {
			const text = [ r.stdout, r.stderr ].filter(Boolean).join('\n').trim();

			wb.dialog({ title: label, buttons: [ { text: tr('Close'), focus: true } ], body: E('pre', { 'style': 'max-height:50vh;overflow:auto;max-width:calc(620 * var(--f))' }, [ text || tr('Action failed') ]) });
		}
		else {
			/* new LuCI applications only appear in the menu after a reload */
			nat.event(label + ': ' + tr('done'), 'ok', names.some((n) => /^luci-|upload/.test(n)) ? { text: tr('Reload'), click: () => location.reload() } : null);
		}
	}
	catch (e) {
		nat.event(tr('Action failed') + ': ' + nat.clean(e), 'bad');
	}

	job = '';
	await data.refresh(...(action == 'update' ? [ 'pkga' ] : [ 'pkgi' ]));
	notify();
}

let redraw = () => {};

const names = (rows) => rows.map((r) => r.id);
const short = (rows) => rows.length > 3 ? tr('%d packages').replace('%d', rows.length) : names(rows).join(', ');

async function remove(rows) {
	await run('remove', names(rows), tr('Remove') + ' ' + short(rows));
}

function upload() {
	const i = E('input', { 'type': 'file', 'accept': '.apk,.ipk', 'change': () => nat.run(async () => {
		const f = i.files[0];

		if (!f)
			return;

		const b = await probeBackend();
		const ext = /\.ipk$/i.test(f.name) ? 'ipk' : /\.apk$/i.test(f.name) ? 'apk' : (b.mgr == 'apk' ? 'apk' : 'ipk');
		const path = '/tmp/upload.' + ext, d = new FormData();

		d.append('sessionid', L.env.sessionid);
		d.append('filename', path);
		d.append('filedata', f);

		const r = await fetch(L.env.cgi_base + '/cgi-upload', { method: 'post', body: d }), j = await r.json().catch(() => ({}));

		if (!r.ok || j.failure)
			throw new Error(j.message || r.statusText);

		await run('install', [ path ], tr('Install') + ' ' + f.name, { local: true });
	}) });

	i.click();
}

const status = () => job;
const common = () => [ { text: 'Update Lists', config: true, enabled: !job, click: () => run('update', [], tr('Update Lists')) }, { text: 'Install File', config: true, enabled: !job, click: upload } ];
const row = (n, p, own) => {
	const up = newer(n), has = !!inst()[n], sz = +(own ? p.isize : p.size) || 0;

	return { id: n, name: n, upgradable: !!up, sect: p.sect || '', v: { f: net.flag((own ? '' : has ? 'I' : '') + (up ? 'U' : '')), n: { t: n, icon: 'archive', icls: 'cyan' }, v: p.version, u: up, s: { t: sz ? fmt.bytes(sz) : '', k: String(1e12 + sz) }, c: p.sect, d: { t: p.desc || '', title: p.deps.length ? tr('Depends on') + ': ' + p.deps.join(', ') : null } } };
};
const sorted = (o, own) => Object.keys(o).sort().map((n) => row(n, o[n], own));

const packages = {
	id: 'packages', title: 'Packages', icon: 'software', pages: { 'admin/system/package-manager': 'installed', 'admin/system/opkg': 'installed' },
	tabs: [
		{
			id: 'installed', title: 'Installed', src: [ 'pkgi', 'pkga' ], wait: [ 'pkgi' ], live: false, alwaysConfirm: true, categoryCol: 'c', status,
			cols: [ { id: 'f', text: '' }, { id: 'n', text: 'Name' }, { id: 'v', text: 'Version' }, { id: 'u', text: 'Available Version' }, { id: 's', text: 'Size', align: 'right' }, { id: 'c', text: 'Section', autohide: true }, { id: 'd', text: 'Description', max: 420 } ],
			quickFilter: { id: 'up', width: 110, value: '', items: [ { value: '', text: tr('All') }, { value: '1', text: tr('Upgradable') } ], match: (r) => r.upgradable },
			rows: () => { notify(); return sorted(inst(), true); }, remove,
			actions: (rows) => [ { text: 'Upgrade', enabled: !job && rows.some((r) => newer(r.id)), click: () => { const l = rows.filter((r) => newer(r.id)); run('upgrade', names(l), tr('Upgrade') + ' ' + short(l)); } } ], config: common
		},
		{
			id: 'available', title: 'Available', empty: 'The package lists are empty, use "Update Lists"', src: [ 'pkga', 'pkgi' ], live: false, categoryCol: 'c', status,
			cols: [ { id: 'f', text: '' }, { id: 'n', text: 'Name' }, { id: 'v', text: 'Version' }, { id: 's', text: 'Size', align: 'right' }, { id: 'c', text: 'Section' }, { id: 'd', text: 'Description', max: 520 } ],
			quickFilter: { id: 'sect', width: 120, value: '', items: (rows) => [ { value: '', text: tr('All sections') } ].concat([ ...new Set(rows.map((r) => r.sect).filter(Boolean)) ].sort().map((s) => ({ value: s, text: s }))), match: (r, v) => r.sect == v },
			rows: () => { notify(); return sorted(avail()); }, open: (r) => { if (!inst()[r.id]) confirm([ r ]); },
			actions: (rows) => [ { text: 'Install', enabled: !job && rows.some((r) => !inst()[r.id]), click: () => confirm(rows.filter((r) => !inst()[r.id])) } ], config: common
		}
	]
};

async function confirm(rows) {
	const size = rows.reduce((a, r) => a + (avail()[r.id]?.size || 0), 0);

	if (await wb.dialog({ title: tr('Install'), ok: tr('Install'), body: E('div', { 'style': 'max-width:calc(460 * var(--f))' }, [ E('b', {}, [ short(rows) ]), size ? ' (' + fmt.bytes(size) + ')' : '', rows.length == 1 ? E('div', { 'style': 'margin-top:8px;color:var(--fade)' }, [ avail()[rows[0].id].desc || '' ]) : '' ]) }))
		run('install', names(rows), tr('Install') + ' ' + short(rows));
}

return baseclass.extend({
	__init__() {
		redraw = () => nat.redraw('@packages');
		nat.define(packages);
		this.api = { set onupdate(fn) { onupdate = fn; lastUp = -1; notify(); } };
	}
});
