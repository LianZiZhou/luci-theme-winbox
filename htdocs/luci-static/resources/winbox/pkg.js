'use strict';
'require baseclass';
'require fs';
'require winbox.wb as wbm';
'require winbox.data as dm';
'require winbox.native as nm';
'require winbox.net as netm';

/* System > Packages, for apk and opkg */

const wb = wbm.api, data = dm.api, nat = nm.api, net = netm.api;
const tr = wb.tr, fmt = data.fmt, get = data.get;
const CMD = '/usr/libexec/package-manager-call', NEVER = 1e9;

/* apk answers with JSON, opkg with control files */
function parse(s) {
	const out = {};

	if (/^\s*\[/.test(s)) {
		JSON.parse(s).forEach((p) => {
			const old = out[p.name];

			if (!old || compare(p.version, old.version) > 0)
				out[p.name] = { version: p.version, size: p['file-size'], isize: p['installed-size'], desc: p.description, sect: /openwrt:section=(\S+)/.exec((p.tags || []).join(' '))?.[1] || String(p.origin || '').split('/')[2] || '', deps: p.depends || [] };
		});

		return out;
	}

	s.split(/\n\n+/).forEach((b) => {
		const f = (k) => new RegExp('^' + k + ': ?(.*(?:\\n[ \\t].*)*)', 'm').exec(b)?.[1], name = f('Package');

		if (name && !/not-installed/.test(f('Status') || ''))
			out[name] = { version: f('Version'), size: +f('Size') || 0, isize: +f('Installed-Size') || 0, desc: (f('Description') || '').replace(/\s+/g, ' '), sect: f('Section') || '', deps: (f('Depends') || '').split(/,\s*/) };
	});

	return out;
}

/* digits by value, letters by order */
function compare(a, b) {
	const x = String(a).match(/\d+|[a-z]+|~/gi) || [], y = String(b).match(/\d+|[a-z]+|~/gi) || [];

	for (let i = 0; i < Math.max(x.length, y.length); i++) {
		const p = x[i], q = y[i];

		if (p === q) continue;
		if (p == null) return q == '~' ? 1 : -1;
		if (q == null) return p == '~' ? -1 : 1;

		const n = /^\d/.test(p) && /^\d/.test(q) ? p - q : p < q ? -1 : 1;

		if (n) return n;
	}

	return 0;
}

const read = (list) => fs.exec_direct(CMD, [ list ], 'text').then(parse);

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

async function run(action, names, label) {
	if (job)
		return;

	job = label + '...';
	redraw();

	try {
		const r = await fs.exec_direct(CMD, [ action ].concat(action == 'remove' ? [ '--autoremove' ] : [], names), 'json');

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
		const f = i.files[0], path = '/tmp/upload.' + (/\.ipk$/.test(f.name) ? 'ipk' : 'apk'), d = new FormData();

		d.append('sessionid', L.env.sessionid);
		d.append('filename', path);
		d.append('filedata', f);

		const r = await fetch(L.env.cgi_base + '/cgi-upload', { method: 'post', body: d });

		if (!r.ok)
			throw new Error(r.statusText);

		await run('install', [ path ], tr('Install') + ' ' + f.name);
	}) });

	i.click();
}

const status = () => job;
const common = () => [ { text: 'Update Lists', config: true, enabled: !job, click: () => run('update', [], tr('Update Lists')) }, { text: 'Install File', config: true, enabled: !job, click: upload } ];
const row = (n, p, own) => {
	const up = newer(n), has = !!inst()[n];

	return { id: n, name: n, upgradable: !!up, sect: p.sect || '', v: { f: net.flag((own ? '' : has ? 'I' : '') + (up ? 'U' : '')), n: { t: n, icon: 'svc', icls: up ? 'orange' : has ? 'green' : 'fade' }, v: p.version, u: up, s: { t: fmt.bytes(own ? p.isize : p.size), k: String(1e12 + (+(own ? p.isize : p.size) || 0)) }, c: p.sect, d: { t: p.desc || '', title: p.deps.length ? tr('Depends on') + ': ' + p.deps.join(', ') : null } } };
};
const sorted = (o, own) => Object.keys(o).sort().map((n) => row(n, o[n], own));

const packages = {
	id: 'packages', title: 'Packages', icon: 'software', pages: { 'admin/system/package-manager': 'installed', 'admin/system/opkg': 'installed' },
	tabs: [
		{
			id: 'installed', title: 'Installed', src: [ 'pkgi', 'pkga' ], wait: [ 'pkgi' ], live: false, alwaysConfirm: true, status,
			cols: [ { id: 'f', text: '' }, { id: 'n', text: 'Name' }, { id: 'v', text: 'Version' }, { id: 'u', text: 'Available Version' }, { id: 's', text: 'Size', align: 'right' }, { id: 'c', text: 'Section', autohide: true }, { id: 'd', text: 'Description', max: 420 } ],
			quickFilter: { id: 'up', width: 110, value: '', items: [ { value: '', text: tr('All') }, { value: '1', text: tr('Upgradable') } ], match: (r) => r.upgradable },
			rows: () => { notify(); return sorted(inst(), true); }, remove,
			actions: (rows) => [ { text: 'Upgrade', enabled: !job && rows.some((r) => newer(r.id)), click: () => { const l = rows.filter((r) => newer(r.id)); run('upgrade', names(l), tr('Upgrade') + ' ' + short(l)); } } ], config: common
		},
		{
			id: 'available', title: 'Available', empty: 'The package lists are empty, use "Update Lists"', src: [ 'pkga', 'pkgi' ], live: false, status,
			cols: [ { id: 'f', text: '' }, { id: 'n', text: 'Name' }, { id: 'v', text: 'Version' }, { id: 's', text: 'Size', align: 'right' }, { id: 'c', text: 'Section' }, { id: 'd', text: 'Description', max: 520 } ],
			quickFilter: { id: 'sect', width: 120, value: '', items: (rows) => [ { value: '', text: tr('All sections') } ].concat([ ...new Set(rows.map((r) => r.sect).filter(Boolean)) ].sort().map((s) => ({ value: s, text: s }))), match: (r, v) => r.sect == v },
			rows: () => { notify(); return sorted(avail()); }, open: (r) => { if (!inst()[r.id]) confirm([ r ]); },
			actions: (rows) => [ { text: 'Install', enabled: !job && rows.some((r) => !inst()[r.id]), click: () => confirm(rows.filter((r) => !inst()[r.id])) } ], config: common
		}
	]
};

async function confirm(rows) {
	const size = rows.reduce((a, r) => a + (avail()[r.id]?.size || 0), 0);

	if (await wb.dialog({ title: tr('Install'), ok: tr('Install'), body: E('div', { 'style': 'max-width:calc(460 * var(--f))' }, [ E('b', {}, [ short(rows) ]), ' (' + fmt.bytes(size) + ')', rows.length == 1 ? E('div', { 'style': 'margin-top:8px;color:var(--fade)' }, [ avail()[rows[0].id].desc || '' ]) : '' ]) }))
		run('install', names(rows), tr('Install') + ' ' + short(rows));
}

return baseclass.extend({
	__init__() {
		redraw = () => nat.redraw('@packages');
		nat.define(packages);
		this.api = { set onupdate(fn) { onupdate = fn; lastUp = -1; notify(); } };
	}
});
