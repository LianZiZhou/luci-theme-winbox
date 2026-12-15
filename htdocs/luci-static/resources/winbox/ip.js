'use strict';
'require baseclass';
'require fs';
'require winbox.wb as wbm';
'require winbox.data as dm';
'require winbox.native as nm';
'require winbox.net as netm';

/* IP: Addresses, ARP, DHCP Server, DNS, Firewall, Routes, Services */

const wb = wbm.api, data = dm.api, nat = nm.api, net = netm.api;
const tr = wb.tr, fmt = data.fmt, get = data.get, list = data.list, flag = net.flag, uniq = net.uniq;
const dev = (n) => n && { t: n, icon: net.devIcon(n), icls: net.devs()[n]?.link?.carrier !== false ? 'green' : 'fade' };
const statics = () => data.sections('network', 'interface').filter((s) => s.proto == 'static' && s['.name'] != 'loopback');

/* --------------------------------------------------------------- addresses */

/* one row per address, static ones are list entries of their interface */
function addresses(six) {
	const out = [];

	data.sections('network', 'interface').forEach((s) => {
		if (s.proto != 'static' && s.proto != 'wireguard')
			return;

		const key = s.proto == 'wireguard' ? 'addresses' : six ? 'ip6addr' : 'ipaddr';
		const l = key == 'ipaddr' ? net.addrs(s) : list(s[key]);

		l.forEach((a) => { if (a.includes(':') == !!six) out.push({ a, i: s['.name'], key, stat: true, off: nat.isOn(s.disabled) }); });
	});

	(get('ifdump') || []).forEach((l) => (six ? net.v6(l) : net.v4(l)).forEach((a) => { if (!out.some((o) => o.i == l['interface'] && o.a.split('/')[0] == a.split('/')[0])) out.push({ a, i: l['interface'], up: true }); }));

	if (six)
		for (const n in net.devs())
			(net.devs()[n].ip6addrs || []).filter((a) => /^fe80/i.test(a.address)).forEach((a) => out.push({ a: a.address + '/64', i: '', d: n, up: true, ll: true }));

	return out;
}

function network(a) {
	const [ ip, m ] = a.split('/');

	return data.ip4(ip) != null && m ? data.network4(ip, m) + '/' + m : '';
}

function addressObject(row, six) {
	const isNew = !row, cur = () => ({ address: row?.a || '', iface: row?.i || (data.section('network', 'lan') ? 'lan' : statics()[0]?.['.name'] || '') });

	return {
		kind: 'addr', title: six ? 'IPv6 Address' : 'Address', icon: 'ip', name: row?.a, isNew, src: [ 'uci:network', 'ifdump' ], read: cur,
		tabs: [ { title: 'General', fields: [
			{ id: 'address', label: 'Address', req: true, valid: six ? 'cidr6' : 'cidr4', placeholder: six ? 'fd00::1/64' : '192.168.1.1/24' },
			{ label: 'Network', live: (v) => v.address && /^[\d.]+\/\d+$/.test(v.address) ? network(v.address) : '', show: () => !six },
			{ id: 'iface', label: 'Interface', type: 'combo', req: true, items: () => statics().concat(data.sections('network', 'interface').filter((s) => s.proto == 'wireguard')).map((s) => ({ value: s['.name'], text: s['.name'], icon: 'link' })) }
		] } ],
		save: (v) => data.commit(tr(isNew ? 'add' : 'change') + ': ' + tr('Address') + ' ' + v.address, (tx) => {
			if (row)
				edit(tx, row, row.i == v.iface ? v.address : null);

			if (!row || row.i != v.iface)
				append(tx, v.iface, v.address, six);
		}),
		remove: isNew ? null : () => data.commit(tr('remove') + ': ' + row.a, (tx) => edit(tx, row, null))
	};
}

/* replace or drop a list entry */
function edit(tx, row, value) {
	const s = data.section('network', row.i), l = row.key == 'ipaddr' ? net.addrs(s) : list(s[row.key]), i = l.indexOf(row.a);

	value ? l.splice(i, 1, value) : l.splice(i, 1);
	tx.set('network', row.i, row.key == 'ipaddr' ? { ipaddr: l, netmask: null } : { [row.key]: l });
}

function append(tx, name, a, six) {
	const s = data.section('network', name);

	if (s.proto == 'wireguard')
		tx.set('network', name, { addresses: list(s.addresses).concat(a) });
	else if (six)
		tx.set('network', name, { ip6addr: list(s.ip6addr).concat(a) });
	else
		tx.set('network', name, { ipaddr: net.addrs(s).concat(a), netmask: null });
}

const addrTab = (six) => ({
	id: six ? 'ipv6' : 'ipv4', title: six ? 'IPv6' : 'IPv4', src: [ 'uci:network', 'ifdump', 'netdev' ],
	cols: [ { id: 'f', text: '' }, { id: 'a', text: 'Address' } ].concat(six ? [] : [ { id: 'n', text: 'Network' } ], [ { id: 'i', text: 'Interface' }, { id: 'd', text: 'Device' } ]),
	rows: () => addresses(six).map((r) => ({ id: r.i + (r.d || '') + '|' + r.a, name: r.a, fixed: !r.stat, disabled: r.off, cls: !r.stat ? 'dyn' : '', r, v: { f: flag((r.off ? 'X' : '') + (r.stat ? '' : 'D') + (r.ll ? 'L' : '')), a: { t: r.a, icon: 'ip', icls: r.off ? 'fade' : 'cyan' }, n: network(r.a), i: r.i, d: dev(r.d || net.devOf(r.i)) } })),
	open: (r) => r.r.stat ? addressObject(r.r, six) : r.r.i ? net.ifaceObject(r.r.i) : null, add: () => addressObject(null, six),
	/* bottom up, so that the remaining entries keep their place */
	remove: (rows) => data.commit(tr('remove') + ': ' + rows.map((r) => r.name).join(', '), (tx) => uniq(rows.map((r) => r.r.i + '|' + r.r.key)).forEach((k) => { const [ i, key ] = k.split('|'), s = data.section('network', i), gone = rows.filter((r) => r.r.i == i && r.r.key == key).map((r) => r.r.a), l = (key == 'ipaddr' ? net.addrs(s) : list(s[key])).filter((a) => !gone.includes(a)); tx.set('network', i, key == 'ipaddr' ? { ipaddr: l, netmask: null } : { [key]: l }); }))
});

const addrs = { id: 'addresses', title: 'Addresses', icon: 'ip', tabs: [ addrTab(false), addrTab(true) ] };

/* ---------------------------------------------------------------------- arp */

const NSTATE = { REACHABLE: 'reachable', STALE: 'stale', DELAY: 'delay', PROBE: 'probe', FAILED: 'failed', INCOMPLETE: 'incomplete', PERMANENT: 'permanent', NOARP: 'noarp' };

const neighTab = (six) => ({
	id: six ? 'ipv6' : 'arp', title: six ? 'IPv6 Neighbors' : 'ARP', src: [ six ? 'neigh6' : 'neigh4', 'hints', 'netdev', 'uci:dhcp' ],
	cols: [ { id: 'f', text: '' }, { id: 'ip', text: 'Address' }, { id: 'mac', text: 'MAC Address' }, { id: 'host', text: 'Host' }, { id: 'd', text: 'Interface' }, { id: 's', text: 'Status' } ],
	rows: () => (get(six ? 'neigh6' : 'neigh4') || []).filter((n) => !list(n.state).includes('NOARP')).map((n) => { const st = list(n.state)[0] || '', ok = /REACHABLE|PERMANENT|DELAY|PROBE|STALE/.test(st); return { id: n.dst + n.dev, name: n.dst, ip: n.dst, mac: n.lladdr, cls: [ st != 'PERMANENT' ? 'dyn' : '', !ok ? 'inv' : '' ].filter(Boolean).join(' '), v: { f: flag((st == 'PERMANENT' ? '' : 'D') + (ok ? 'C' : 'I')), ip: { t: n.dst, icon: 'neigh', icls: st == 'REACHABLE' ? 'green' : ok ? 'cyan' : 'fade' }, mac: (n.lladdr || '').toUpperCase(), host: data.hostName((n.lladdr || '').toUpperCase()) || data.hostName(n.dst), d: dev(n.dev), s: tr(NSTATE[st] || st) } }; }),
	actions: (rows) => [
		six ? null : { text: 'Make Static', enabled: rows.length == 1 && !!rows[0].mac && !hostOf(rows[0].mac), click: () => nat.openObject(hostObject(null, { mac: [ rows[0].mac.toUpperCase() ], ip: rows[0].ip, name: data.hostName(rows[0].mac.toUpperCase()) })) },
		{ text: 'Ping', enabled: rows.length == 1, click: () => nat.open('@ping', { fresh: true, arg: { host: rows[0].ip } }) }
	]
});

const arp = { id: 'arp', title: 'ARP', icon: 'neigh', tabs: [ neighTab(false), neighTab(true) ] };

/* ------------------------------------------------------------------- routes */

const tableName = (t) => ({ 254: 'main', 255: 'local', 253: 'default' })[t] || String(t ?? 'main');
const target = (s) => { const t = s.target || (s['.type'] == 'route6' ? '::/0' : '0.0.0.0/0'); return s.netmask && !t.includes('/') ? t + '/' + data.maskbits(s.netmask) : t; };
const isDefault = (t) => t == 'default' || /^(0\.0\.0\.0|::)\/0$/.test(t);
const canon = (t, six) => isDefault(t) ? 'default' : t.replace(six ? /\/128$/ : /\/32$/, '');

function routeObject(sid, six, preset) {
	const s = data.section('network', sid), isNew = !sid;

	return nat.uciObject({
		cfg: 'network', type: six ? 'route6' : 'route', sid, kind: 'route', title: six ? 'IPv6 Route' : 'Route', icon: 'routes', name: s && target(s), namer: (v) => v.target, preset: Object.assign({ '.on': true, target: six ? '::/0' : '0.0.0.0/0' }, preset),
		path: isNew ? null : '@routes/route:' + sid, toggle: { o: 'disabled', inv: true }, copy: (v) => routeObject(null, six, v),
		tabs: [ { title: 'General', fields: [
			{ id: 'target', label: 'Dst. Address', req: true, valid: six ? (v) => v.includes(':') ? null : tr('IPv6 address or network') : 'net4', get: target, put: (tx, id, v) => tx.set('network', id, { target: v, netmask: null }) },
			{ id: 'gateway', label: 'Gateway', valid: six ? 'ip6' : 'ip4' },
			{ id: 'interface', label: 'Interface', type: 'combo', req: true, items: net.ifItems() },
			{ id: 'metric', label: 'Distance', opt: true, valid: 'uint' },
			{ id: 'table', label: 'Routing Table', opt: true },
			{ id: 'type', label: 'Type', type: 'combo', def: 'unicast', items: [ 'unicast', 'local', 'broadcast', 'multicast', 'unreachable', 'prohibit', 'blackhole', 'anycast' ] },
			{ id: 'source', label: 'Pref. Source', opt: true, valid: 'net' },
			{ id: 'mtu', label: 'MTU', opt: true, valid: 'uint' },
			{ id: 'onlink', label: 'On Link', type: 'check', help: 'The gateway is reachable even if it does not match any interface prefix' }
		] } ]
	});
}

const routeTab = (six) => ({
	id: six ? 'ipv6' : 'ipv4', title: six ? 'IPv6 Routes' : 'Routes', src: [ six ? 'route6' : 'route4', 'uci:network', 'ifdump', 'netdev' ],
	cols: [ { id: 'f', text: '' }, { id: 'dst', text: 'Dst. Address' }, { id: 'gw', text: 'Gateway' }, { id: 'd', text: 'Device' }, { id: 'i', text: 'Interface' }, { id: 'm', text: 'Distance', align: 'right' }, { id: 't', text: 'Routing Table' }, { id: 'src', text: 'Pref. Source' }, { id: 'p', text: 'Protocol', autohide: true } ],
	rows: () => {
		const cfg = data.sections('network', six ? 'route6' : 'route').map((s) => ({ s, t: canon(target(s), six), d: net.devOf(s['interface']) })), used = new Set();
		const ifOf = (d) => (get('ifdump') || []).filter((i) => i.l3_device == d).map((i) => i['interface']).join(', ');
		const rows = (get(six ? 'route6' : 'route4') || []).filter((r) => !/^(local|broadcast|multicast|anycast)$/.test(r.type || '') && tableName(r.table) != 'local').map((r) => {
			const c = cfg.find((x) => !used.has(x) && x.t == canon(r.dst, six) && (!x.s.gateway || x.s.gateway == r.gateway) && (!x.d || x.d == r.dev));

			if (c)
				used.add(c);

			const dead = list(r.flags).some((f) => /dead|linkdown/.test(f)), tbl = tableName(r.table);

			return { id: [ r.dst, r.gateway, r.dev, r.metric, r.table ].join('|'), name: r.dst, sid: c?.s['.name'], fixed: !c, dst: r.dst, rtable: tbl, cls: [ !c ? 'dyn' : '', dead ? 'inv' : '' ].filter(Boolean).join(' '), v: {
				f: flag((c ? '' : 'D') + (dead ? 'I' : 'A') + (r.protocol == 'kernel' ? 'C' : r.protocol == 'ra' ? 'R' : c ? 'S' : r.protocol == 'static' ? 'S' : '')),
				dst: { t: r.dst == 'default' ? (six ? '::/0' : '0.0.0.0/0') : r.dst, icon: 'route', icls: dead ? 'fade' : r.dst == 'default' ? 'orange' : 'green' }, gw: r.gateway || '', d: dev(r.dev), i: ifOf(r.dev), m: r.metric ?? 0, t: tbl, src: r.prefsrc, p: r.protocol } };
		});

		cfg.filter((c) => !used.has(c)).forEach((c) => { const off = nat.isOn(c.s.disabled), tbl = tableName(c.s.table); rows.push({ id: c.s['.name'], sid: c.s['.name'], name: target(c.s), disabled: off, rtable: tbl, v: { f: flag(off ? 'XS' : 'IS'), dst: { t: target(c.s), icon: 'route', icls: 'fade' }, gw: c.s.gateway, d: dev(c.d), i: c.s['interface'], m: c.s.metric ?? 0, t: tbl, src: c.s.source } }); });

		return rows;
	},
	quickFilter: { id: 'table', width: 110, title: 'Routing Table', items: (rows) => [ { value: '', text: tr('All tables') } ].concat(uniq(rows.map((r) => r.rtable)).sort((a, b) => a == 'main' ? -1 : b == 'main' ? 1 : a < b ? -1 : a > b ? 1 : 0).map((t) => ({ value: t, text: t }))), match: (r, v) => r.rtable == v },
	open: (r) => r.sid ? routeObject(r.sid, six) : null, canOpen: (r) => !!r.sid, add: () => routeObject(null, six),
	toggle: (rows, on) => nat.uci.toggle('network', rows, on, { o: 'disabled', inv: true }), remove: (rows) => nat.uci.remove('network', rows)
});

function ruleObject(sid, six, preset) {
	return nat.uciObject({
		cfg: 'network', type: six ? 'rule6' : 'rule', sid, kind: 'rule', title: 'Routing Rule', icon: 'routes', name: data.section('network', sid)?.priority, preset: Object.assign({ '.on': true, fam: six ? 'rule6' : 'rule' }, preset), path: sid ? '@routes/rule:' + sid : null, toggle: { o: 'disabled', inv: true },
		copy: (v) => ruleObject(null, six, v),
		tabs: [ { title: 'General', fields: [
			{ id: 'priority', label: 'Priority', opt: true, valid: 'uint' },
			{ id: 'src', label: 'Src. Address', opt: true, valid: 'net' }, { id: 'dest', label: 'Dst. Address', opt: true, valid: 'net' },
			{ id: 'in', label: 'In. Interface', type: 'combo', items: net.ifItems(true) }, { id: 'out', label: 'Out. Interface', type: 'combo', items: net.ifItems(true) },
			{ id: 'mark', label: 'Firewall Mark', opt: true }, { id: 'ipproto', label: 'Protocol', opt: true }, { id: 'sport', label: 'Src. Port', opt: true, valid: 'ports' }, { id: 'dport', label: 'Dst. Port', opt: true, valid: 'ports' },
			{ id: 'invert', label: 'Invert Match', type: 'check' }
		] }, { title: 'Action', fields: [
			{ id: 'lookup', label: 'Lookup Table', opt: true }, { id: 'goto', label: 'Jump to Rule', opt: true, valid: 'uint' }, { id: 'suppress_prefixlength', label: 'Suppress Prefix Length', opt: true, valid: 'uint' },
			{ id: 'action', label: 'Action', type: 'combo', def: '', items: [ { value: '', text: tr('lookup') }, 'unreachable', 'prohibit', 'blackhole', 'throw' ] }
		] } ]
	});
}

const routes = {
	id: 'routes', title: 'Routes', icon: 'routes', pages: { 'admin/network/routes': 'ipv4', 'admin/status/routes': 'ipv4', 'admin/status/routesj': 'ipv4' },
	objects: { route: { src: [ 'uci:network' ], make: (s) => data.section('network', s) && routeObject(s, data.section('network', s)['.type'] == 'route6') }, rule: { src: [ 'uci:network' ], make: (s) => data.section('network', s) && ruleObject(s, data.section('network', s)['.type'] == 'rule6') } },
	tabs: [ routeTab(false), routeTab(true), {
		id: 'rules', title: 'Rules', src: [ 'rule4', 'rule6', 'uci:network', 'netdev' ],
		cols: [ { id: 'f', text: '' }, { id: 'p', text: 'Priority', align: 'right' }, { id: 'fam', text: 'Family' }, { id: 's', text: 'Src. Address' }, { id: 'd', text: 'Dst. Address' }, { id: 'in', text: 'In. Interface' }, { id: 'out', text: 'Out. Interface' }, { id: 'mk', text: 'Firewall Mark' }, { id: 't', text: 'Lookup Table' } ],
		rows: () => {
			const cfg = data.sections('network').filter((s) => /^rule6?$/.test(s['.type']));
			const out = cfg.map((s) => { const off = nat.isOn(s.disabled); return { id: s['.name'], sid: s['.name'], name: s.priority || s.lookup, disabled: off, six: s['.type'] == 'rule6', v: { f: flag(off ? 'X' : 'S'), p: s.priority, fam: s['.type'] == 'rule6' ? 'IPv6' : 'IPv4', s: s.src, d: s.dest, in: s['in'], out: s.out, mk: s.mark, t: s.lookup || s.action } }; });

			[ [ 'rule4', 'IPv4' ], [ 'rule6', 'IPv6' ] ].forEach(([ n, fam ]) => (get(n) || []).forEach((r) => { if (!cfg.some((s) => +s.priority === r.priority && (s['.type'] == 'rule6') == (fam == 'IPv6'))) out.push({ id: fam + r.priority + (r.table ?? r.action ?? '') + (r.src || '') + (r.iif || ''), fixed: true, cls: 'dyn', v: { f: flag('D'), p: r.priority, fam, s: r.src == 'all' ? '' : r.src + (r.srclen ? '/' + r.srclen : ''), d: r.dst, in: r.iif, out: r.oif, mk: r.fwmark, t: r.table != null ? tableName(r.table) : (r.action || '') } }); }));

			return out;
		},
		open: (r) => r.sid ? ruleObject(r.sid, r.six) : null, canOpen: (r) => !!r.sid, add: [ { text: 'IPv4 Rule', make: () => ruleObject(null, false) }, { text: 'IPv6 Rule', make: () => ruleObject(null, true) } ],
		toggle: (rows, on) => nat.uci.toggle('network', rows, on, { o: 'disabled', inv: true }), remove: (rows) => nat.uci.remove('network', rows)
	} ]
};

/* ------------------------------------------------------------- dhcp server */

const pools = () => data.sections('dhcp', 'dhcp');
const dnsmasq = () => data.sections('dhcp', 'dnsmasq')[0];
const hostsCfg = () => data.sections('dhcp', 'host');
const macs = (s) => list(s.mac).map((m) => m.toUpperCase());
const hostOf = (mac) => hostsCfg().find((s) => macs(s).includes(String(mac).toUpperCase()));
const SRV = [ { value: '', text: tr('disabled') }, 'server', 'relay', 'hybrid' ];

/* first and last address of a pool, start and limit count from the network address */
function range(s) {
	const l = net.live(s['interface']), a = l?.['ipv4-address']?.[0] || (() => { const x = net.addrs(data.section('network', s['interface']) || {})[0]; return x && { address: x.split('/')[0], mask: +x.split('/')[1] }; })();

	if (!a)
		return '';

	const n = data.ip4(data.network4(a.address, a.mask)), st = +(s.start ?? 100), li = +(s.limit ?? 150);

	return data.ip4s(n + st) + '-' + data.ip4s(n + st + li - 1);
}

function poolObject(sid, preset) {
	const isNew = !sid, s = data.section('dhcp', sid) || {}, on = (v) => v['.on'];

	return nat.uciObject({
		cfg: 'dhcp', type: 'dhcp', sid, kind: 'pool', title: 'DHCP Server', icon: 'dhcp', name: s['interface'], namer: (v) => v['interface'], make: (v) => data.section('dhcp', v['interface']) ? null : v['interface'], preset: Object.assign({ '.on': true }, preset),
		path: isNew ? null : '@dhcp/server:' + s['interface'], src: [ 'uci:network', 'ifdump' ], toggle: { o: 'ignore', inv: true },
		after: (tx, id, v, fresh) => { if (fresh) tx.set('dhcp', id, { dhcpv4: 'server' }); },
		tabs: [
			{ title: 'DHCP', fields: [
				{ id: 'interface', label: 'Interface', type: 'combo', req: true, ro: !isNew, items: () => data.sections('network', 'interface').filter((x) => x.proto == 'static' && x['.name'] != 'loopback').map((x) => ({ value: x['.name'], text: x['.name'], icon: 'link', desc: net.addrs(x)[0] })) },
				{ id: 'start', label: 'Pool Start', def: '100', valid: 'uint', help: 'Offset of the first leased address from the network address' },
				{ id: 'limit', label: 'Pool Size', def: '150', valid: 'uint' },
				{ label: 'Address Pool', live: (v) => v['interface'] ? range(v) : '' },
				{ id: 'leasetime', label: 'Lease Time', def: '12h', valid: 'lease', keep: true },
				{ id: 'dynamicdhcp', label: 'Dynamic Leases', type: 'check', def: true, help: 'Off: serve only clients with a static lease' },
				{ id: 'force', label: 'Force', type: 'check', help: 'Serve this network even if another DHCP server is detected' },
				{ id: 'netmask', label: 'Netmask', opt: true, valid: 'ip4' },
				{ id: 'dhcp_option', label: 'DHCP Options', multi: true, help: 'For example "6,192.168.2.1,192.168.2.2" announces other DNS servers' }
			] },
			{ title: 'IPv6', fields: [
				{ id: 'ra', label: 'Router Advertisement', type: 'combo', def: '', items: SRV }, { id: 'dhcpv6', label: 'DHCPv6 Server', type: 'combo', def: '', items: SRV }, { id: 'ndp', label: 'NDP Proxy', type: 'combo', def: '', items: [ SRV[0], 'relay', 'hybrid' ] },
				{ id: 'ra_slaac', label: 'SLAAC', type: 'check', def: true, show: (v) => v.ra == 'server' },
				{ id: 'ra_flags', label: 'RA Flags', type: 'combo', multi: true, items: [ 'managed-config', 'other-config', 'home-agent', 'none' ], show: (v) => v.ra == 'server' },
				{ id: 'ra_default', label: 'Default Router', type: 'combo', def: '', items: [ { value: '', text: tr('auto') }, { value: '1', text: tr('with public prefix') }, { value: '2', text: tr('always') } ], show: (v) => v.ra == 'server' },
				{ id: 'ra_mtu', label: 'RA MTU', opt: true, valid: [ 1280, 65535 ], show: (v) => v.ra == 'server' },
				{ id: 'dns', label: 'DNS Servers', multi: true, valid: 'ip6', show: (v) => v.ra == 'server' || v.dhcpv6 == 'server' }, { id: 'domain', label: 'DNS Search Domains', multi: true, show: (v) => v.ra == 'server' || v.dhcpv6 == 'server' },
				{ id: 'master', label: 'Designated Master', type: 'check', show: (v) => [ v.ra, v.dhcpv6, v.ndp ].some((x) => /relay|hybrid/.test(x)) }
			] }
		]
	});
}

function hostObject(sid, preset) {
	const isNew = !sid, s = data.section('dhcp', sid) || {};

	return nat.uciObject({
		cfg: 'dhcp', type: 'host', sid, kind: 'lease', title: 'DHCP Lease', icon: 'dhcp', name: s.name || s.ip || macs(s)[0], namer: (v) => v.name || v.ip, preset, path: isNew ? null : '@dhcp/lease:' + sid, src: [ 'leases', 'hints' ], copy: (v) => hostObject(null, Object.assign({}, v, { mac: [], ip: '' })),
		tabs: [ { title: 'General', fields: [
			{ id: 'ip', label: 'Address', valid: (v) => v == 'ignore' || data.ip4(v) != null ? (hostsCfg().some((h) => h.ip == v && h['.name'] != sid) ? tr('already in use') : null) : tr('IPv4 address') },
			{ id: 'mac', label: 'MAC Address', type: 'combo', custom: true, multi: true, valid: 'mac', items: () => Object.keys(get('hints') || {}).map((k) => ({ value: k, text: k, desc: data.hostName(k) || (get('hints')[k].ipaddrs || [])[0] })), get: macs },
			{ id: 'name', label: 'Hostname', valid: 'host' },
			{ id: 'leasetime', label: 'Lease Time', opt: true, valid: 'lease' },
			{ id: 'dns', label: 'Add DNS Record', type: 'check' },
			{ id: 'tag', label: 'Tags', multi: true, join: true },
			{ id: 'duid', label: 'DUID', opt: true }, { id: 'hostid', label: 'IPv6 Suffix', opt: true },
			{ type: 'sep', show: () => !isNew }, { label: 'Active Address', live: () => active(s)?.ipaddr, show: () => !isNew }, { label: 'Expires After', live: () => active(s) ? expires(active(s)) : '', show: () => !isNew }
		] } ]
	});
}

const active = (s) => (get('leases')?.dhcp_leases || []).find((l) => macs(s).includes(String(l.macaddr).toUpperCase()));
const expires = (l) => l.expires === false || l.expires < 0 ? tr('never') : fmt.time(l.expires);

const dhcpSettings = () => nat.uciObject({
	cfg: 'dhcp', type: 'dnsmasq', sid: () => dnsmasq()?.['.name'], virtual: {}, kind: 'dhcpset', title: 'DHCP Settings', icon: 'dhcp', name: '', fixed: true, gone: () => false, path: '@dhcp/settings:1',
	tabs: [ { title: 'General', fields: [
		{ id: 'authoritative', label: 'Authoritative', type: 'check' }, { id: 'sequential_ip', label: 'Sequential Addresses', type: 'check', help: 'Hand out addresses in order, starting with the lowest free one' }, { id: 'dhcpleasemax', label: 'Max Leases', opt: true, valid: 'uint' },
		{ id: 'leasefile', label: 'Lease File', opt: true }, { id: 'readethers', label: 'Use /etc/ethers', type: 'check' }, { id: 'logdhcp', label: 'Log', type: 'check' }
	] }, { title: 'TFTP', fields: [
		{ id: 'enable_tftp', label: 'TFTP Server', type: 'check' }, { id: 'tftp_root', label: 'Root Directory', opt: true, show: (v) => v.enable_tftp }, { id: 'dhcp_boot', label: 'Boot File', opt: true }
	] } ]
});

const dhcp = {
	id: 'dhcp', title: 'DHCP Server', icon: 'dhcp', pages: { 'admin/network/dhcp': 'server' },
	objects: {
		server: { src: [ 'uci:dhcp', 'uci:network', 'ifdump' ], make: (n) => { const s = pools().find((x) => x['interface'] == n); return poolObject(s?.['.name'], s ? null : { 'interface': n }); } },
		lease: { src: [ 'uci:dhcp', 'leases', 'hints' ], make: (s) => hostObject(s) }, settings: { src: [ 'uci:dhcp' ], make: dhcpSettings }
	},
	tabs: [
		{
			id: 'server', title: 'DHCP', src: [ 'uci:dhcp', 'uci:network', 'ifdump', 'leases', 'netdev' ],
			cols: [ { id: 'f', text: '' }, { id: 'i', text: 'Interface' }, { id: 'pool', text: 'Address Pool' }, { id: 't', text: 'Lease Time', align: 'right' }, { id: 'n', text: 'Leases', align: 'right' }, { id: 'ra', text: 'Router Advertisement' }, { id: 'v6', text: 'DHCPv6 Server' } ],
			rows: () => pools().map((s) => { const off = nat.isOn(s.ignore), r = off ? '' : range(s), [ a, b ] = r.split('-').map(data.ip4); return { id: s['.name'], sid: s['.name'], name: s['interface'], disabled: off, v: { f: flag(off ? 'X' : net.live(s['interface'])?.up ? 'R' : 'I'), i: { t: s['interface'], icon: 'link', icls: off ? 'fade' : 'green' }, pool: r, t: s.leasetime, n: off ? '' : (get('leases')?.dhcp_leases || []).filter((l) => data.ip4(l.ipaddr) >= a && data.ip4(l.ipaddr) <= b).length, ra: s.ra && tr(s.ra), v6: s.dhcpv6 && tr(s.dhcpv6) } }; }),
			open: (r) => poolObject(r.sid), add: () => poolObject(null), toggle: (rows, on) => nat.uci.toggle('dhcp', rows, on, { o: 'ignore', inv: true }), remove: (rows) => nat.uci.remove('dhcp', rows),
			config: () => [ { text: 'Settings', config: true, click: () => nat.openObject(dhcpSettings()) } ]
		},
		{
			id: 'leases', title: 'Leases', src: [ 'leases', 'uci:dhcp', 'hints' ],
			cols: [ { id: 'f', text: '' }, { id: 'ip', text: 'Address' }, { id: 'mac', text: 'MAC Address' }, { id: 'host', text: 'Hostname' }, { id: 'exp', text: 'Expires After', align: 'right' }, { id: 's', text: 'Status' } ],
			rows: () => {
				const l = get('leases')?.dhcp_leases || [], used = new Set(), out = l.map((x) => { const h = hostOf(x.macaddr); if (h) used.add(h['.name']); return { id: 'l' + x.macaddr, sid: h?.['.name'], fixed: !h, cls: !h ? 'dyn' : '', name: x.hostname || x.ipaddr, ip: x.ipaddr, mac: String(x.macaddr).toUpperCase(), host: x.hostname, st: 'bound', v: { f: flag(h ? 'S' : 'D'), ip: { t: x.ipaddr, icon: 'host', icls: 'green' }, mac: String(x.macaddr).toUpperCase(), host: x.hostname || h?.name || '', exp: expires(x), s: tr('bound') } }; });

				hostsCfg().filter((h) => !used.has(h['.name'])).forEach((h) => out.push({ id: 's' + h['.name'], sid: h['.name'], name: h.name || h.ip, ip: h.ip, mac: macs(h)[0], st: 'waiting', v: { f: flag('S'), ip: { t: h.ip || '', icon: 'host', icls: 'fade' }, mac: macs(h).join(', '), host: h.name, s: tr('waiting') } }));

				return out;
			},
			quickFilter: { id: 'status', width: 96, title: 'Status', items: [ { value: '', text: tr('All') }, { value: 'bound', text: tr('bound') }, { value: 'waiting', text: tr('waiting') } ], match: (r, v) => r.st == v },
			open: (r) => r.sid ? hostObject(r.sid) : hostObject(null, { mac: [ r.mac ], ip: r.ip, name: r.host || '' }), add: () => hostObject(null), remove: (rows) => nat.uci.remove('dhcp', rows),
			actions: (rows) => [
				{ text: 'Make Static', enabled: rows.length > 0 && rows.some((r) => !r.sid), click: () => nat.run(() => data.commit(tr('make static') + ': ' + rows.map((r) => r.ip).join(', '), (tx) => rows.filter((r) => !r.sid).forEach((r) => tx.add('dhcp', 'host', null, { mac: [ r.mac ], ip: r.ip, name: /^[a-z0-9-]+$/i.test(r.host || '') ? r.host : null })))) },
				{ text: 'Ping', enabled: rows.length == 1 && !!rows[0].ip, click: () => nat.open('@ping', { fresh: true, arg: { host: rows[0].ip } }) }
			]
		},
		{
			id: 'leases6', title: 'IPv6 Leases', src: [ 'leases', 'hints' ],
			cols: [ { id: 'ip', text: 'Address' }, { id: 'host', text: 'Hostname' }, { id: 'duid', text: 'DUID' }, { id: 'exp', text: 'Expires After', align: 'right' } ],
			rows: () => (get('leases')?.dhcp6_leases || []).map((l) => ({ id: l.duid + (l.ip6addr || l.ip6addrs?.[0] || ''), cls: 'dyn', v: { ip: { t: list(l.ip6addrs || l.ip6addr).join(', '), icon: 'host', icls: 'green' }, host: l.hostname || data.hostName(l.macaddr), duid: l.duid, exp: expires(l) } }))
		}
	]
};

/* --------------------------------------------------------------------- dns */

const DTYPE = { domain: 'A', cname: 'CNAME', mxhost: 'MX', srvhost: 'SRV' };

function recordObject(type, sid, preset) {
	const s = data.section('dhcp', sid) || {};

	return nat.uciObject({
		cfg: 'dhcp', type, sid, kind: 'dns' + type, title: 'DNS Record', icon: 'dns', name: s.name || s.cname || s.domain || s.srv, namer: (v) => v.name || v.cname || v.domain || v.srv, preset, path: sid ? '@dnsstatic/' + type + ':' + sid : null, copy: (v) => recordObject(type, null, v),
		tabs: [ { title: 'General', fields: {
			domain: [ { id: 'name', label: 'Name', req: true }, { id: 'ip', label: 'Address', req: true, valid: 'ip' } ],
			cname: [ { id: 'cname', label: 'Name', req: true }, { id: 'target', label: 'CNAME', req: true } ],
			mxhost: [ { id: 'domain', label: 'Name', req: true }, { id: 'relay', label: 'MX Exchange', req: true }, { id: 'pref', label: 'MX Preference', valid: 'uint', def: '0' } ],
			srvhost: [ { id: 'srv', label: 'Name', req: true, placeholder: '_sip._tcp.example.com' }, { id: 'target', label: 'Target', req: true }, { id: 'port', label: 'Port', req: true, valid: 'port' }, { id: 'class', label: 'Priority', def: '10', valid: 'uint' }, { id: 'weight', label: 'Weight', def: '50', valid: 'uint' } ]
		}[type] } ]
	});
}

const dnsstatic = {
	id: 'dnsstatic', title: 'DNS Static', icon: 'dns', pages: { 'admin/network/hosts': '' }, objects: Object.keys(DTYPE).reduce((o, t) => { o[t] = { src: [ 'uci:dhcp' ], make: (s) => data.section('dhcp', s) && recordObject(t, s) }; return o; }, {}),
	tabs: [ {
		id: 'static', title: 'DNS Static', src: [ 'uci:dhcp' ], cols: [ { id: 'name', text: 'Name' }, { id: 't', text: 'Type' }, { id: 'v', text: 'Address' } ],
		rows: () => data.sections('dhcp').filter((s) => DTYPE[s['.type']]).map((s) => ({ id: s['.name'], sid: s['.name'], type: s['.type'], name: s.name || s.cname || s.domain || s.srv, v: { name: { t: s.name || s.cname || s.domain || s.srv || '', icon: 'globe', icls: 'cyan' }, t: s['.type'] == 'domain' && String(s.ip).includes(':') ? 'AAAA' : DTYPE[s['.type']], v: s['.type'] == 'domain' ? s.ip : s['.type'] == 'mxhost' ? (s.pref || 0) + ' ' + s.relay : s['.type'] == 'srvhost' ? s.target + ':' + s.port : s.target } })),
		open: (r) => recordObject(r.type, r.sid), add: Object.keys(DTYPE).map((t) => ({ text: DTYPE[t], make: () => recordObject(t) })), remove: (rows) => nat.uci.remove('dhcp', rows),
		config: () => [ { text: 'Settings', config: true, click: () => nat.open('@dns') } ]
	} ]
};

const dns = {
	id: 'dns', title: 'DNS', icon: 'dns', always: true, pages: { 'admin/network/dns': '' }, src: [ 'uci:dhcp', 'ifdump' ],
	object: () => nat.uciObject({
		cfg: 'dhcp', type: 'dnsmasq', sid: () => dnsmasq()?.['.name'], virtual: {}, kind: 'dns', title: 'DNS Settings', icon: 'dns', name: '', fixed: true, gone: () => false, src: [ 'ifdump' ],
		config: [ { text: 'Static', click: () => nat.open('@dnsstatic') } ],
		actions: [ { text: 'Flush Cache', click: () => data.ubus.rcInit('dnsmasq', 'restart').then(() => nat.event(tr('DNS cache flushed'), 'ok')) } ],
		tabs: [
			{ title: 'General', fields: [
				{ id: 'server', label: 'Servers', multi: true, help: 'Upstream servers. "/example.com/192.168.2.1" forwards only one domain' },
				{ label: 'Dynamic Servers', live: () => uniq([].concat(...(get('ifdump') || []).map((i) => i['dns-server'] || []))).join(', ') },
				{ id: 'noresolv', label: 'Use Peer DNS', type: 'check', inv: true, def: true, help: 'Use the servers received from the provider' },
				{ id: 'cachesize', label: 'Cache Size', opt: true, valid: 'uint', post: tr('entries') },
				{ id: 'min_cache_ttl', label: 'Min TTL', opt: true, valid: 'uint', post: 's' }, { id: 'max_cache_ttl', label: 'Max TTL', opt: true, valid: 'uint', post: 's' },
				{ id: 'domain', label: 'Local Domain', opt: true }, { id: 'local', label: 'Local Server', opt: true }, { id: 'address', label: 'Addresses', multi: true, help: '"/ads.example.com/0.0.0.0" answers a whole domain with one address' }
			] },
			{ title: 'Filter', fields: [
				{ id: 'rebind_protection', label: 'Rebind Protection', type: 'check', def: true, help: 'Discard answers with private addresses from upstream servers' }, { id: 'rebind_localhost', label: 'Allow Localhost', type: 'check', show: (v) => v.rebind_protection }, { id: 'rebind_domain', label: 'Domain Whitelist', multi: true, show: (v) => v.rebind_protection },
				{ id: 'domainneeded', label: 'Domain Required', type: 'check' }, { id: 'boguspriv', label: 'Filter Private Lookups', type: 'check' }, { id: 'filter_aaaa', label: 'Filter IPv6 Answers', type: 'check' }, { id: 'filter_a', label: 'Filter IPv4 Answers', type: 'check' }, { id: 'nonegcache', label: 'No Negative Cache', type: 'check' }
			] },
			{ title: 'Advanced', fields: [
				{ id: 'port', label: 'Port', opt: true, valid: [ 0, 65535 ] }, { id: 'allservers', label: 'Query All Servers', type: 'check' }, { id: 'strictorder', label: 'Strict Order', type: 'check' }, { id: 'queryport', label: 'Query Port', opt: true, valid: [ 0, 65535 ] }, { id: 'ednspacket_max', label: 'Max UDP Packet Size', opt: true, valid: 'uint' }, { id: 'dnsforwardmax', label: 'Max Concurrent Queries', opt: true, valid: 'uint' },
				{ id: 'dnssec', label: 'DNSSEC', type: 'check' }, { id: 'localservice', label: 'Local Service Only', type: 'check', help: 'Answer only hosts of directly connected networks' }, { id: 'interface', label: 'Listen Interfaces', type: 'combo', multi: true, items: net.ifItems() }, { id: 'notinterface', label: 'Exclude Interfaces', type: 'combo', multi: true, items: net.ifItems() }, { id: 'addnhosts', label: 'Additional Hosts Files', multi: true }, { id: 'logqueries', label: 'Log Queries', type: 'check' }
			] }
		]
	})
};

/* ---------------------------------------------------------------- firewall */

const ACT = {
	ACCEPT: [ 'accept', 'fcheck', 'green' ],
	DROP: [ 'drop', 'clear', 'red' ],
	REJECT: [ 'reject', 'clear', 'red' ],
	TARPIT: [ 'tarpit', 'tarpit', 'red' ],
	NOTRACK: [ 'notrack', 'notrack', 'green' ],
	REDIRECT: [ 'redirect', 'redirect', 'cyan' ],
	DNAT: [ 'dst-nat', 'natout', 'cyan' ],
	SNAT: [ 'src-nat', 'natout', 'cyan' ],
	MASQUERADE: [ 'masquerade', 'natout', 'cyan' ],
	JUMP: [ 'jump', 'jump', '' ],
	RETURN: [ 'return', 'ret', '' ],
	MARK: [ 'mark', 'mark', 'cyan' ],
	DSCP: [ 'change dscp', 'mark', 'cyan' ],
	HELPER: [ 'helper', 'list', 'cyan' ]
};
const act = (t) => { const a = ACT[t] || [ String(t || '').toLowerCase(), 'flag', 'fade' ]; return { t: a[0], icon: a[1], icls: a[2] }; };
const actItems = (...l) => l.map((t) => ({ value: t, text: ACT[t][0], icon: ACT[t][1], icls: ACT[t][2] }));
const chain = (s) => s.target == 'NOTRACK' ? 'prerouting' : s.src && s.dest ? 'forward' : s.dest ? 'output' : 'input';
const ANY = { value: '*', text: tr('any'), icon: 'zone' };
const PROTOS = [ 'tcp', 'udp', 'icmp', 'esp', 'ah', 'gre', 'igmp', 'sctp', 'ospf' ];
const ICMP = [ 'echo-request', 'echo-reply', 'destination-unreachable', 'packet-too-big', 'time-exceeded', 'bad-header', 'unknown-header-type', 'router-solicitation', 'router-advertisement', 'neighbour-solicitation', 'neighbour-advertisement', 'redirect', 'timestamp-request', 'timestamp-reply' ];
const FAMILY = [ { value: '', text: tr('IPv4 and IPv6') }, { value: 'ipv4', text: 'IPv4' }, { value: 'ipv6', text: 'IPv6' } ];
const hasPort = (v) => !v.proto.length || v.proto.some((p) => /^(tcp|udp|tcpudp|sctp|all|any)$/i.test(p));
const proto = (s, def) => s.proto == null ? def : list(s.proto).map((p) => p.toLowerCase()).filter((p) => !/^(all|any|\*)$/.test(p));
const putProto = (def) => (tx, id, v) => tx.set('firewall', id, { proto: v.length ? (data.same(v, def) ? null : v) : [ 'all' ] });
const isFw3 = () => data.fwType() == 'fw3';
const isSnatRedirect = (s) => s['.type'] == 'redirect' && String(s.target || '').toUpperCase() == 'SNAT';
const counter = (s) => (get('nft') || {})[s.name] || null;
const resetCounters = () => nat.run(() => data.resetFwCounters().then(() => data.refresh('nft')).then(() => nat.event(tr('Counters reset'), 'ok', null, 2000)));
const ports = (s, k) => list(s[k]).join(', ');
const hosts = (s, k) => list(s[k]).join(', ');
const zoneCell = (z) => z && (z == '*' ? { t: tr('any') } : { t: z, icon: 'zone', icls: net.zoneColor(z) });

const counters = (s, cfgName) => {
	const c = () => (get('nft') || {})[data.section('firewall', s)?.name || cfgName];

	return { title: 'Statistics', show: () => !!s, fields: [
		{ label: 'Bytes', live: () => c() ? fmt.bytes(c().bytes) : '' }, { label: 'Packets', live: () => c() ? fmt.num(c().packets) : '' }, { label: 'Rate', live: () => c() ? fmt.bps(c().rate.tx) : '' }, { label: 'Packet Rate', live: () => c() ? fmt.pps(c().rate.txp) : '' },
		{ type: 'graph', step: 3, min: 1000, fmt: fmt.bps, live: () => c()?.rate.hist, series: [ { name: 'Rate', i: 0 } ] }
	] };
};

const schedule = { title: 'Extra', fields: [
	{ id: 'limit', label: 'Limit', opt: true, valid: (v) => /^!?\s*\d+(\/(s|m|h|d|sec|second|min|minute|hour|day))?$/.test(v) ? null : tr('rate, for example 10/second') }, { id: 'limit_burst', label: 'Burst', opt: true, valid: 'uint', show: (v) => !!v.limit },
	{ id: 'start_time', label: 'Start Time', opt: true, valid: (v) => /^\d{1,2}:\d{2}(:\d{2})?$/.test(v) ? null : 'hh:mm:ss' }, { id: 'stop_time', label: 'Stop Time', opt: true, valid: (v) => /^\d{1,2}:\d{2}(:\d{2})?$/.test(v) ? null : 'hh:mm:ss' }, { id: 'start_date', label: 'Start Date', opt: true, valid: (v) => /^\d{4}-\d\d-\d\d$/.test(v) ? null : 'yyyy-mm-dd' }, { id: 'stop_date', label: 'Stop Date', opt: true, valid: (v) => /^\d{4}-\d\d-\d\d$/.test(v) ? null : 'yyyy-mm-dd' },
	{ id: 'weekdays', label: 'Week Days', type: 'combo', multi: true, join: true, items: [ 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun' ] }, { id: 'utc_time', label: 'Time in UTC', type: 'check' }
] };

function filterObject(sid, preset) {
	const s = data.section('firewall', sid) || {}, P = [ 'tcp', 'udp' ];

	return nat.uciObject({
		cfg: 'firewall', type: 'rule', sid, kind: 'fwrule', title: 'Firewall Rule', icon: 'firewall', name: s.name || (sid ? '#' : ''), namer: (v) => v.name, preset: Object.assign({ '.on': true }, preset), path: sid ? '@firewall/rule:' + sid : null, src: [ 'nft' ], toggle: { o: 'enabled' }, commentField: 'name', copy: (v) => filterObject(null, v),
		actions: [ { text: 'Reset Counters', icon: 'reset', click: resetCounters } ],
		tabs: [
			{ title: 'General', fields: [
				{ label: 'Chain', live: (v) => chain(v) },
				{ id: 'src', label: 'Src. Zone', type: 'combo', def: '', items: net.zoneItems([ { value: '', text: tr('this router') }, ANY ]) }, { id: 'dest', label: 'Dst. Zone', type: 'combo', def: '', items: net.zoneItems([ { value: '', text: tr('this router') }, ANY ]) },
				{ id: 'src_ip', label: 'Src. Address', multi: true, negate: true, valid: 'notnet' }, { id: 'dest_ip', label: 'Dst. Address', multi: true, negate: true, valid: 'notnet' },
				{ id: 'proto', label: 'Protocol', type: 'combo', custom: true, multi: true, items: PROTOS, get: (x) => proto(x, sid ? P : []), put: putProto(P) },
				{ id: 'src_port', label: 'Src. Port', multi: true, negate: true, valid: 'ports', show: hasPort }, { id: 'dest_port', label: 'Dst. Port', multi: true, negate: true, valid: 'ports', show: hasPort },
				{ id: 'icmp_type', label: 'ICMP Type', type: 'combo', custom: true, multi: true, items: ICMP, show: (v) => v.proto.some((p) => /icmp/.test(p)) },
				{ id: 'name', label: 'Comment' }
			] },
			{ title: 'Advanced', fields: [
				{ id: 'family', label: 'Family', type: 'combo', def: '', items: FAMILY }, { id: 'src_mac', label: 'Src. MAC Address', multi: true, negate: true, valid: 'notmac' }, { id: 'ipset', label: 'Address List', type: 'combo', custom: true, def: '', items: () => [ { value: '', text: '' } ].concat(sets().map((x) => x.name)) },
				{ id: 'device', label: 'Device', type: 'combo', custom: true, def: '', items: net.devItems() }, { id: 'direction', label: 'Direction', type: 'combo', def: '', items: [ { value: '', text: '' }, { value: 'in', text: tr('inbound') }, { value: 'out', text: tr('outbound') } ], show: (v) => !!v.device },
				{ id: 'mark', label: 'Packet Mark', opt: true }, { id: 'dscp', label: 'DSCP', opt: true }, { id: 'helper', label: 'Connection Helper', opt: true }
			] },
			schedule,
			{ title: 'Action', fields: [
				{ id: 'target', label: 'Action', type: 'combo', def: 'DROP', keep: true, items: actItems('ACCEPT', 'DROP', 'REJECT', 'NOTRACK', 'MARK', 'DSCP', 'HELPER') }, { id: 'set_mark', label: 'New Packet Mark', req: true, show: (v) => v.target == 'MARK' }, { id: 'set_dscp', label: 'New DSCP', req: true, show: (v) => v.target == 'DSCP' }, { id: 'set_helper', label: 'Helper', req: true, show: (v) => v.target == 'HELPER' },
				{ id: 'log', label: 'Log', type: 'check', get: (x) => !!x.log && x.log != '0', put: (tx, id, v, all) => tx.set('firewall', id, { log: v ? all.logp || '1' : null }) }, { id: 'logp', label: 'Log Prefix', opt: true, show: (v) => v.log, get: (x) => /^[01]?$/.test(x.log || '') ? '' : x.log, put: (tx, id, v, all) => tx.set('firewall', id, { log: all.log ? v || '1' : null }) }
			] },
			counters(sid)
		]
	});
}

const helperItems = () => (get('leases')?.dhcp_leases || []).map((l) => ({ value: l.ipaddr, text: l.ipaddr, desc: l.hostname })).concat(hostsCfg().filter((h) => h.ip).map((h) => ({ value: h.ip, text: h.ip, desc: h.name }))).filter((x, i, a) => a.findIndex((y) => y.value == x.value) == i);

function dnatObject(sid, preset) {
	const s = data.section('firewall', sid) || {}, P = [ 'tcp', 'udp' ];

	return nat.uciObject({
		cfg: 'firewall', type: 'redirect', sid, kind: 'dnat', title: 'Port Forward', icon: 'firewall', name: s.name || (sid ? '#' : ''), namer: (v) => v.name, preset: Object.assign({ '.on': true }, preset), path: sid ? '@firewall/dnat:' + sid : null, src: [ 'nft', 'leases', 'uci:dhcp' ], toggle: { o: 'enabled' }, commentField: 'name', copy: (v) => dnatObject(null, v),
		actions: [ { text: 'Reset Counters', icon: 'reset', click: resetCounters } ],
		after: (tx, id, v, fresh) => { if (fresh) tx.set('firewall', id, { target: 'DNAT' }); },
		tabs: [
			{ title: 'General', fields: [
				{ label: 'Chain', live: () => 'dstnat' }, { id: 'src', label: 'In. Zone', type: 'combo', def: '', items: net.zoneItems(), req: true, keep: true },
				{ id: 'proto', label: 'Protocol', type: 'combo', custom: true, multi: true, items: PROTOS, get: (x) => proto(x, P), put: putProto(P) },
				{ id: 'src_dport', label: 'Dst. Port', negate: true, valid: 'ports', show: hasPort, help: 'Port on the router that is forwarded' }, { id: 'src_dip', label: 'Dst. Address', opt: true, negate: true, valid: 'notnet' }, { id: 'src_ip', label: 'Src. Address', multi: true, negate: true, valid: 'notnet' },
				{ type: 'sep' },
				{ id: 'dest', label: 'To Zone', type: 'combo', def: '', items: net.zoneItems([ { value: '', text: tr('auto') } ]) }, { id: 'dest_ip', label: 'To Address', type: 'combo', custom: true, items: helperItems, valid: 'ip', help: 'Empty redirects to the router itself' }, { id: 'dest_port', label: 'To Port', opt: true, negate: true, valid: 'ports', show: hasPort },
				{ id: 'name', label: 'Comment' }
			] },
			{ title: 'Advanced', fields: [
				{ id: 'family', label: 'Family', type: 'combo', def: '', items: FAMILY }, { id: 'src_mac', label: 'Src. MAC Address', multi: true, negate: true, valid: 'notmac' }, { id: 'src_port', label: 'Src. Port', opt: true, negate: true, valid: 'ports', show: hasPort }, { id: 'ipset', label: 'Address List', type: 'combo', custom: true, def: '', items: () => [ { value: '', text: '' } ].concat(sets().map((x) => x.name)) },
				{ id: 'reflection', label: 'Hairpin NAT', type: 'check', def: true, help: 'Make the forward reachable from the local network through the public address' }, { id: 'reflection_src', label: 'Hairpin Source', type: 'combo', def: 'internal', items: [ 'internal', 'external' ], show: (v) => v.reflection }, { id: 'helper', label: 'Connection Helper', opt: true }, { id: 'mark', label: 'Packet Mark', opt: true }
			] },
			schedule, counters(sid)
		]
	});
}

function snatObject(sid, preset) {
	const s = data.section('firewall', sid) || {};
	const fw3 = sid ? s['.type'] == 'redirect' : isFw3();

	if (fw3) {
		return nat.uciObject({
			cfg: 'firewall', type: 'redirect', sid, kind: 'snat', title: 'Source NAT', icon: 'firewall', name: s.name || (sid ? '#' : ''), namer: (v) => v.name, preset: Object.assign({ '.on': true, target: 'SNAT' }, preset), path: sid ? '@firewall/snat:' + sid : null, src: [ 'nft' ], toggle: { o: 'enabled' }, commentField: 'name', copy: (v) => snatObject(null, v),
			actions: [ { text: 'Reset Counters', icon: 'reset', click: resetCounters } ],
			after: (tx, id, v, fresh) => { if (fresh) tx.set('firewall', id, { target: 'SNAT' }); },
			tabs: [
				{ title: 'General', fields: [
					{ label: 'Chain', live: () => 'srcnat' },
					{ id: 'dest', label: 'Out. Zone', type: 'combo', def: '', items: net.zoneItems([ ANY ]), req: true, keep: true },
					{ id: 'src', label: 'In. Zone', type: 'combo', def: '', items: net.zoneItems([ { value: '', text: tr('any') } ]) },
					{ id: 'proto', label: 'Protocol', type: 'combo', custom: true, multi: true, items: PROTOS, get: (x) => proto(x, []), put: putProto([ 'all' ]) },
					{ id: 'src_ip', label: 'Src. Address', multi: true, negate: true, valid: 'notnet' },
					{ id: 'src_port', label: 'Src. Port', opt: true, negate: true, valid: 'ports', show: (v) => v.proto.length && hasPort(v) },
					{ id: 'dest_ip', label: 'Dst. Address', multi: true, negate: true, valid: 'notnet' },
					{ id: 'dest_port', label: 'Dst. Port', opt: true, negate: true, valid: 'ports', show: (v) => v.proto.length && hasPort(v) },
					{ id: 'name', label: 'Comment' }
				] },
				{ title: 'Advanced', fields: [ { id: 'family', label: 'Family', type: 'combo', def: '', items: FAMILY }, { id: 'mark', label: 'Packet Mark', opt: true } ] },
				schedule,
				{ title: 'Action', fields: [
					{ id: 'target', label: 'Action', type: 'combo', def: 'SNAT', keep: true, ro: true, items: actItems('SNAT') },
					{ id: 'src_dip', label: 'To Address', req: true, valid: 'ip' },
					{ id: 'src_dport', label: 'To Port', opt: true, valid: 'ports', show: (v) => hasPort(v) }
				] },
				counters(sid)
			]
		});
	}

	return nat.uciObject({
		cfg: 'firewall', type: 'nat', sid, kind: 'snat', title: 'Source NAT', icon: 'firewall', name: s.name || (sid ? '#' : ''), namer: (v) => v.name, preset: Object.assign({ '.on': true }, preset), path: sid ? '@firewall/snat:' + sid : null, src: [ 'nft' ], toggle: { o: 'enabled' }, commentField: 'name', copy: (v) => snatObject(null, v),
		actions: [ { text: 'Reset Counters', icon: 'reset', click: resetCounters } ],
		tabs: [
			{ title: 'General', fields: [
				{ label: 'Chain', live: () => 'srcnat' }, { id: 'src', label: 'Out. Zone', type: 'combo', def: '', items: net.zoneItems([ ANY ]), req: true, keep: true }, { id: 'proto', label: 'Protocol', type: 'combo', custom: true, multi: true, items: PROTOS, get: (x) => proto(x, []), put: putProto([ 'all' ]) },
				{ id: 'src_ip', label: 'Src. Address', multi: true, negate: true, valid: 'notnet' }, { id: 'src_port', label: 'Src. Port', opt: true, negate: true, valid: 'ports', show: (v) => v.proto.length && hasPort(v) }, { id: 'dest_ip', label: 'Dst. Address', multi: true, negate: true, valid: 'notnet' }, { id: 'dest_port', label: 'Dst. Port', opt: true, negate: true, valid: 'ports', show: (v) => v.proto.length && hasPort(v) }, { id: 'name', label: 'Comment' }
			] },
			{ title: 'Advanced', fields: [ { id: 'family', label: 'Family', type: 'combo', def: '', items: FAMILY }, { id: 'device', label: 'Out. Device', type: 'combo', custom: true, def: '', items: net.devItems() }, { id: 'mark', label: 'Packet Mark', opt: true } ] },
			schedule,
			{ title: 'Action', fields: [ { id: 'target', label: 'Action', type: 'combo', def: 'MASQUERADE', keep: true, items: actItems('MASQUERADE', 'SNAT', 'ACCEPT') }, { id: 'snat_ip', label: 'To Address', req: true, valid: 'ip', show: (v) => v.target == 'SNAT' }, { id: 'snat_port', label: 'To Port', opt: true, valid: 'ports', show: (v) => v.target == 'SNAT' && hasPort(v) }, { id: 'log', label: 'Log', type: 'check' } ] },
			counters(sid)
		]
	});
}

const fwds = (from) => data.sections('firewall', 'forwarding').filter((f) => f.src == from);

function zoneObject(sid, preset) {
	const isNew = !sid, s = data.section('firewall', sid) || {}, pol = actItems('ACCEPT', 'REJECT', 'DROP');

	return nat.uciObject({
		cfg: 'firewall', type: 'zone', sid, kind: 'zone', title: 'Firewall Zone', icon: 'firewall', name: s.name, namer: (v) => v.name, preset: Object.assign({ input: 'ACCEPT', output: 'ACCEPT', forward: 'REJECT' }, preset), path: isNew ? null : '@firewall/zone:' + sid, src: [ 'uci:network', 'netdev' ],
		drop: (tx) => data.sections('firewall').filter((x) => x['.type'] == 'forwarding' && (x.src == s.name || x.dest == s.name)).forEach((x) => tx.del('firewall', x['.name'])),
		after: (tx, id, v, fresh, dirty) => {
			if (fresh || !dirty.has('name') || !s.name)
				return;

			data.sections('firewall').forEach((x) => { const ch = {}; [ 'src', 'dest' ].forEach((k) => { if (x[k] == s.name && x['.type'] != 'zone') ch[k] = v.name; }); if (Object.keys(ch).length) tx.set('firewall', x['.name'], ch); });
		},
		tabs: [
			{ title: 'General', fields: [
				{ id: 'name', label: 'Name', req: true, valid: (v) => !/^[a-z0-9_]{1,11}$/i.test(v) ? tr('up to 11 letters, digits and "_"') : net.zones().some((z) => z.name == v && z['.name'] != sid) ? tr('already in use') : null }, { id: 'network', label: 'Interfaces', type: 'combo', multi: true, items: net.ifItems() },
				{ id: 'input', label: 'Input', type: 'combo', items: pol, def: 'DROP', keep: true }, { id: 'output', label: 'Output', type: 'combo', items: pol, def: 'DROP', keep: true }, { id: 'forward', label: 'Forward', type: 'combo', items: pol, def: 'DROP', keep: true, help: 'Between interfaces of this zone' },
				{ id: 'masq', label: 'Masquerade', type: 'check' }, { id: 'mtu_fix', label: 'Clamp TCP MSS', type: 'check' },
				{ id: 'to', label: 'Forward to', type: 'combo', multi: true, o: false, items: (v) => net.zones().filter((z) => z.name != v.name).map((z) => ({ value: z.name, text: z.name, icon: 'zone', icls: net.zoneColor(z.name) })), get: () => fwds(s.name).map((f) => f.dest),
					put: (tx, id, v, all) => { fwds(s.name).filter((f) => !v.includes(f.dest)).forEach((f) => tx.del('firewall', f['.name'])); v.filter((d) => !fwds(s.name).some((f) => f.dest == d)).forEach((dest) => tx.add('firewall', 'forwarding', null, { src: all.name, dest })); } }
			] },
			{ title: 'Advanced', fields: [
				{ id: 'device', label: 'Devices', type: 'combo', custom: true, multi: true, items: net.devItems() }, { id: 'subnet', label: 'Subnets', multi: true, valid: 'notnet' }, { id: 'family', label: 'Family', type: 'combo', def: '', items: FAMILY }, { id: 'masq6', label: 'IPv6 Masquerade', type: 'check' }, { id: 'masq_src', label: 'Masquerade Src. Address', multi: true, valid: 'notnet', show: (v) => v.masq }, { id: 'masq_dest', label: 'Masquerade Dst. Address', multi: true, valid: 'notnet', show: (v) => v.masq }, { id: 'conntrack', label: 'Force Connection Tracking', type: 'check' }, { id: 'auto_helper', label: 'Automatic Helpers', type: 'check', def: true }, { id: 'log', label: 'Log', type: 'check' }, { id: 'log_limit', label: 'Log Limit', opt: true, show: (v) => v.log }
			] }
		]
	});
}

const sets = () => data.sections('firewall', 'ipset');

function setObject(sid, preset) {
	const s = data.section('firewall', sid) || {};
	const showStorage = () => isFw3() || !!s.storage;

	return nat.uciObject({
		cfg: 'firewall', type: 'ipset', sid, kind: 'ipset', title: 'Address List', icon: 'firewall', name: s.name, namer: (v) => v.name, preset: Object.assign({ '.on': true, match: [ 'net' ] }, isFw3() ? { storage: 'hash' } : null, preset), path: sid ? '@firewall/list:' + sid : null, toggle: { o: 'enabled' }, commentField: 'comment', copy: (v) => setObject(null, Object.assign({}, v, { name: '' })),
		tabs: [ { title: 'General', fields: [
			{ id: 'name', label: 'Name', req: true, valid: (v) => /^[a-z_][a-z0-9_]*$/i.test(v) ? null : tr('letters, digits and "_"') }, { id: 'family', label: 'Family', type: 'combo', def: 'ipv4', items: [ { value: 'ipv4', text: 'IPv4' }, { value: 'ipv6', text: 'IPv6' } ] },
			{ id: 'storage', label: 'Storage Method', type: 'combo', def: 'hash', keep: true, show: showStorage, items: [ 'hash', 'bitmap', 'list' ] },
			{ id: 'match', label: 'Match', type: 'combo', custom: true, multi: true, req: true, items: [ 'net', 'ip', 'mac', 'port', 'src_net', 'dest_net', 'src_ip', 'dest_ip', 'src_mac', 'src_port', 'dest_port' ] },
			{ id: 'entry', label: 'Entries', multi: true }, { id: 'loadfile', label: 'Load File', opt: true }, { id: 'timeout', label: 'Timeout', opt: true, valid: 'uint', post: 's' }, { id: 'maxelem', label: 'Max Entries', opt: true, valid: 'uint' }, { id: 'comment', label: 'Comment' }
		] } ]
	});
}

const CTMAX = '/proc/sys/net/netfilter/nf_conntrack_max';

function trackingObject() {
	const ct = () => get('ctstat') || {}, canWrite = () => !!ct().max && typeof(fs.write) == 'function';

	return {
		kind: 'ctrack', path: '@firewall/tracking:1', title: 'Connection Tracking', icon: 'conns', name: '', fixed: true, gone: () => false, src: [ 'ctstat' ], ro: !canWrite(),
		read: () => ({ max: ct().max ? String(ct().max) : '' }),
		tabs: [ { title: 'General', fields: [
			{ label: 'Total Connections', type: ct().max ? 'bar' : null, live: () => { const c = ct().count || (get('conntrack') || []).length, m = ct().max || 0; return [ fmt.num(c), m ? 100 * c / m : 0 ]; } },
			{ id: 'max', label: 'Max Entries', req: true, valid: (v) => /^\d+$/.test(v) && +v > 0 ? null : tr('number'), ro: () => !canWrite() }
		] } ],
		save: canWrite() ? (v) => fs.write(CTMAX, String(v.max).trim() + '\n').then(() => data.refresh('ctstat')) : null
	};
}

const openTracking = () => nat.run(() => data.load('ctstat').then(() => nat.openObject(trackingObject())));

async function dropConns(rows) {
	for (const r of rows) {
		const c = r.c, args = [ '-D' ];

		if (c.layer3 == 'ipv6' || String(c.src || '').includes(':'))
			args.push('-f', 'ipv6');

		if (c.layer4)
			args.push('-p', c.layer4);

		if (c.src)
			args.push('-s', c.src);

		if (c.dst)
			args.push('-d', c.dst);

		if (c.sport)
			args.push('--sport', String(c.sport));

		if (c.dport)
			args.push('--dport', String(c.dport));

		let res;

		try {
			res = await fs.exec('/usr/sbin/conntrack', args);
		}
		catch (e) {
			if (data.code(e) == 4 || /not found|no such file|enoent/i.test(String(e?.message || e))) {
				nat.event(tr('conntrack utility is not installed'), 'bad');

				return;
			}

			throw e;
		}

		if (res.code == 127 || /not found|no such file/i.test(res.stderr || '')) {
			nat.event(tr('conntrack utility is not installed'), 'bad');

			return;
		}

		if (res.code && !/0 flow entries have been deleted/i.test(res.stderr || ''))
			throw new Error((res.stderr || '').trim() || tr('Action failed'));
	}

	await data.refresh('conntrack');
}

const FULLCONE_ITEMS = [ { value: '0', text: tr('Disabled') }, { value: '1', text: 'FULLCONENAT' }, { value: '2', text: tr('Broadcom Fullcone NAT1') } ];

const fwSettings = () => {
	const d = () => data.sections('firewall', 'defaults')[0] || {};
	const hasFc = () => !!(L.hasSystemFeature?.('fullcone') || L.hasSystemFeature?.('fullconenat') || d().fullcone != null || d().fullcone6 != null);
	const fcVal = (x) => x == '2' ? '2' : nat.isOn(x) ? '1' : '0';

	return nat.uciObject({
		cfg: 'firewall', type: 'defaults', sid: () => d()['.name'], virtual: {}, kind: 'fwset', title: 'Firewall Settings', icon: 'firewall', name: '', fixed: true, gone: () => false, path: '@firewall/settings:1',
		tabs: [ { title: 'General', fields: [
			{ id: 'input', label: 'Input', type: 'combo', items: actItems('ACCEPT', 'REJECT', 'DROP'), def: 'REJECT', keep: true }, { id: 'output', label: 'Output', type: 'combo', items: actItems('ACCEPT', 'REJECT', 'DROP'), def: 'REJECT', keep: true }, { id: 'forward', label: 'Forward', type: 'combo', items: actItems('ACCEPT', 'REJECT', 'DROP'), def: 'REJECT', keep: true },
			{ id: 'synflood_protect', label: 'SYN Flood Protection', type: 'check', get: (s) => nat.isOn(s.synflood_protect ?? s.syn_flood), put: (tx, id, v) => tx.set('firewall', id, { synflood_protect: v ? '1' : null, syn_flood: null }) },
			{ id: 'drop_invalid', label: 'Drop Invalid Packets', type: 'check' },
			{ id: 'flow_offloading', label: 'FastTrack (Software)', type: 'check', help: 'Software flow offloading: established connections bypass the firewall' },
			{ id: 'flow_offloading_hw', label: 'FastTrack (Hardware)', type: 'check', show: (v) => v.flow_offloading },
			{ id: 'offloading_type', label: 'Offloading Type', opt: true, show: () => d().offloading_type != null },
			{ id: 'fullcone', label: 'FullCone NAT', type: 'combo', def: '0', items: FULLCONE_ITEMS, get: (s) => fcVal(s.fullcone), show: hasFc },
			{ id: 'fullcone6', label: 'FullCone NAT (IPv6)', type: 'combo', def: '0', items: FULLCONE_ITEMS, get: (s) => fcVal(s.fullcone6), show: () => hasFc() || d().fullcone6 != null },
			{ id: 'tcp_syncookies', label: 'TCP SYN Cookies', type: 'check', def: true }
		] } ]
	});
};

const ruleCols = [ { id: 'act', text: 'Action' }, { id: 'ch', text: 'Chain' } ];
const statCols = [ { id: 'by', text: 'Bytes', align: 'right' }, { id: 'pk', text: 'Packets', align: 'right' }, { id: 'name', text: 'Comment' } ];
const stat = (s) => { const c = counter(s); return { by: c ? fmt.bytes(c.bytes) : '', pk: c ? fmt.num(c.packets) : '', name: s.name || '' }; };
const fwRow = (s, v) => ({ id: s['.name'], sid: s['.name'], name: s.name || '#', comment: s.name, disabled: !nat.isOn(s.enabled, true), v: Object.assign(v, stat(s)) });
const common = { comment: (rows, text) => nat.uci.comment('firewall', rows, text), toggle: (rows, on) => nat.uci.toggle('firewall', rows, on), remove: (rows) => nat.uci.remove('firewall', rows) };

const firewall = {
	id: 'firewall', title: 'Firewall', icon: 'firewall',
	pages: { 'admin/network/firewall': 'filter', 'admin/network/firewall/zones': 'zones', 'admin/network/firewall/forwards': 'nat', 'admin/network/firewall/rules': 'filter', 'admin/network/firewall/snats': 'nat', 'admin/network/firewall/ipsets': 'lists' },
	objects: { rule: { src: [ 'uci:firewall' ], make: (s) => filterObject(s) }, dnat: { src: [ 'uci:firewall' ], make: (s) => dnatObject(s) }, snat: { src: [ 'uci:firewall' ], make: (s) => snatObject(s) }, zone: { src: [ 'uci:firewall', 'uci:network' ], make: (s) => zoneObject(s) }, list: { src: [ 'uci:firewall' ], make: (s) => setObject(s) }, settings: { src: [ 'uci:firewall' ], make: fwSettings }, tracking: { src: [ 'ctstat' ], make: trackingObject } },
	tabs: [
		Object.assign({}, common, {
			id: 'filter', title: 'Filter Rules', src: [ 'uci:firewall', 'nft' ], quiet: true, commentCol: 'name',
			cols: ruleCols.concat([ { id: 'sz', text: 'Src. Zone' }, { id: 'dz', text: 'Dst. Zone' }, { id: 'sa', text: 'Src. Address' }, { id: 'da', text: 'Dst. Address' }, { id: 'pr', text: 'Protocol' }, { id: 'sp', text: 'Src. Port', autohide: true }, { id: 'dp', text: 'Dst. Port' }, { id: 'fam', text: 'Family', autohide: true } ], statCols),
			rows: () => data.sections('firewall', 'rule').map((s) => Object.assign(fwRow(s, { act: act(s.target), ch: chain(s), sz: zoneCell(s.src), dz: zoneCell(s.dest), sa: hosts(s, 'src_ip') || (s.ipset ? '@' + s.ipset : ''), da: hosts(s, 'dest_ip'), pr: proto(s, [ 'tcp', 'udp' ]).join(', ') + (list(s.icmp_type).length == 1 ? ' (' + s.icmp_type + ')' : ''), sp: ports(s, 'src_port'), dp: ports(s, 'dest_port'), fam: s.family }), { chain: chain(s) })),
			quickFilter: { id: 'chain', width: 110, title: 'Chain', items: [ { value: '', text: tr('All chains') }, { value: 'input', text: 'input' }, { value: 'forward', text: 'forward' }, { value: 'output', text: 'output' }, { value: 'prerouting', text: 'prerouting' } ], match: (r, v) => r.chain == v },
			open: (r) => filterObject(r.sid), add: () => filterObject(null, { src: 'wan', target: 'ACCEPT', proto: [ 'tcp' ] }), move: (rows, t, after) => nat.uci.move('firewall', rows, t, after),
			actions: () => [ { text: 'Reset Counters', icon: 'reset', click: resetCounters } ],
			config: () => [ { text: 'Settings', config: true, click: () => nat.openObject(fwSettings()) } ]
		}),
		Object.assign({}, common, {
			id: 'nat', title: 'NAT', src: [ 'uci:firewall', 'nft' ], quiet: true, commentCol: 'name',
			cols: ruleCols.concat([ { id: 'iz', text: 'In. Zone' }, { id: 'oz', text: 'Out. Zone' }, { id: 'sa', text: 'Src. Address' }, { id: 'da', text: 'Dst. Address' }, { id: 'pr', text: 'Protocol' }, { id: 'dp', text: 'Dst. Port' }, { id: 'ta', text: 'To Addresses' }, { id: 'tp', text: 'To Ports' } ], statCols),
			rows: () => data.sections('firewall', 'redirect').filter((s) => !isSnatRedirect(s)).map((s) => Object.assign(fwRow(s, { act: act(s.dest_ip ? (s.target || 'DNAT') : 'REDIRECT'), ch: 'dstnat', iz: zoneCell(s.src), sa: hosts(s, 'src_ip'), da: s.src_dip, pr: proto(s, [ 'tcp', 'udp' ]).join(', '), dp: ports(s, 'src_dport'), ta: s.dest_ip || tr('this router'), tp: ports(s, 'dest_port') }), { type: 'dnat', chain: 'dstnat' }))
				.concat(data.sections('firewall', 'nat').map((s) => Object.assign(fwRow(s, { act: act(s.target || 'MASQUERADE'), ch: 'srcnat', oz: zoneCell(s.src), sa: hosts(s, 'src_ip'), da: hosts(s, 'dest_ip'), pr: proto(s, []).join(', '), dp: ports(s, 'dest_port'), ta: s.snat_ip, tp: s.snat_port }), { type: 'snat', chain: 'srcnat' })))
				.concat(data.sections('firewall', 'redirect').filter(isSnatRedirect).map((s) => Object.assign(fwRow(s, { act: act('SNAT'), ch: 'srcnat', iz: zoneCell(s.src), oz: zoneCell(s.dest), sa: hosts(s, 'src_ip'), da: hosts(s, 'dest_ip'), pr: proto(s, []).join(', '), dp: ports(s, 'dest_port'), ta: s.src_dip || s.snat_ip, tp: s.src_dport || s.snat_port }), { type: 'snat', chain: 'srcnat' })))
				/* masquerading of zones, edited there */
				.concat(net.zones().filter((z) => nat.isOn(z.masq)).map((z) => ({ id: 'z' + z['.name'], zone: z['.name'], fixed: true, cls: 'dyn', chain: 'srcnat', v: { act: act('MASQUERADE'), ch: 'srcnat', oz: zoneCell(z.name), name: tr('zone setting') } }))),
			quickFilter: { id: 'chain', width: 110, title: 'Chain', items: [ { value: '', text: tr('All chains') }, { value: 'dstnat', text: 'dstnat' }, { value: 'srcnat', text: 'srcnat' } ], match: (r, v) => r.chain == v },
			open: (r) => r.zone ? zoneObject(r.zone) : r.type == 'dnat' ? dnatObject(r.sid) : snatObject(r.sid), add: [ { text: 'Port Forward', make: () => dnatObject(null, { src: 'wan', dest: 'lan', proto: [ 'tcp' ] }) }, { text: 'Source NAT', make: () => snatObject(null, isFw3() ? { dest: 'wan', target: 'SNAT' } : { src: 'wan' }) } ],
			actions: () => [ { text: 'Reset Counters', icon: 'reset', click: resetCounters } ],
			move: (rows, t, after) => nat.uci.move('firewall', rows.filter((r) => r.sid), t.sid ? t : rows[0], after)
		}),
		Object.assign({}, common, {
			id: 'zones', title: 'Zones', src: [ 'uci:firewall', 'uci:network' ], toggle: null, comment: null,
			cols: [ { id: 'name', text: 'Name' }, { id: 'net', text: 'Interfaces' }, { id: 'to', text: 'Forward to' }, { id: 'in', text: 'Input' }, { id: 'out', text: 'Output' }, { id: 'fwd', text: 'Forward' }, { id: 'masq', text: 'Masquerade' } ],
			rows: () => net.zones().map((s) => ({ id: s['.name'], sid: s['.name'], name: s.name, v: { name: zoneCell(s.name), net: list(s.network).concat(list(s.device)).join(', '), to: fwds(s.name).map((f) => f.dest).join(', '), in: act(s.input || 'DROP'), out: act(s.output || 'DROP'), fwd: act(s.forward || 'DROP'), masq: tr(nat.isOn(s.masq) ? 'yes' : 'no') } })),
			open: (r) => zoneObject(r.sid), add: () => zoneObject(null, { network: [], to: [] }),
			remove: (rows) => nat.uci.remove('firewall', rows, (tx, r) => data.sections('firewall', 'forwarding').filter((x) => x.src == r.name || x.dest == r.name).forEach((x) => tx.del('firewall', x['.name'])))
		}),
		Object.assign({}, common, {
			id: 'lists', title: 'Address Lists', src: [ 'uci:firewall' ], comment: (rows, text) => nat.uci.comment('firewall', rows, text, 'comment'), commentCol: 'c', cols: [ { id: 'name', text: 'Name' }, { id: 'fam', text: 'Family' }, { id: 'm', text: 'Match' }, { id: 'n', text: 'Entries', align: 'right' }, { id: 'e', text: 'Addresses' }, { id: 'c', text: 'Comment' } ],
			rows: () => sets().map((s) => ({ id: s['.name'], sid: s['.name'], name: s.name, comment: s.comment || '', disabled: !nat.isOn(s.enabled, true), v: { name: { t: s.name || '', icon: 'list', icls: 'cyan' }, fam: s.family == 'ipv6' ? 'IPv6' : 'IPv4', m: list(s.match).join(', '), n: list(s.entry).length, e: Array.isArray(s.entry) ? s.entry.join(', ') : s.entry, c: s.comment } })),
			open: (r) => setObject(r.sid), add: () => setObject(null)
		}),
		{
			id: 'connections', title: 'Connections', src: [ 'conntrack', 'hints' ],
			cols: [ { id: 'f', text: '' }, { id: 'p', text: 'Protocol' }, { id: 'st', text: 'TCP State' }, { id: 's', text: 'Src. Address' }, { id: 'd', text: 'Dst. Address' }, { id: 'sh', text: 'Src. Host' }, { id: 'to', text: 'Timeout', align: 'right' }, { id: 'r', text: 'Rate', align: 'right' }, { id: 'ob', text: 'Orig. Bytes', align: 'right', autohide: true }, { id: 'rb', text: 'Repl. Bytes', align: 'right', autohide: true }, { id: 'by', text: 'Bytes', align: 'right' }, { id: 'pk', text: 'Packets', align: 'right' } ],
			rows: () => { const now = Date.now(), seen = {}; return (get('conntrack') || []).map((c) => { const b = (a, p) => (c.layer3 == 'ipv6' ? '[' + a + ']' : a) + (p ? ':' + p : ''), src = b(c.src, c.sport), dst = b(c.dst, c.dport), pr = String(c.layer4 || '').toLowerCase(), id = [ pr, src, dst ].join('|'), bytes = +c.bytes || 0, old = flows[id], rate = old && now > old.at ? Math.max(0, (bytes - old.b) * 8000 / (now - old.at)) : 0, fl = list(c.flags); seen[id] = { b: bytes, at: now, r: rate }; return { id, name: (pr ? pr + ' ' : '') + src + ' -> ' + dst, proto: pr, c, v: { f: flag((fl.includes('OFFLOAD') ? 'F' : '') + (fl.includes('ASSURED') ? 'A' : '')), p: { t: c.layer4, k: pr }, st: c.state || '', s: src, d: dst, sh: data.hostName(c.src), to: c.timeout != null ? fmt.time(c.timeout) : '', r: rate ? fmt.bps(rate) : '', ob: c.obytes != null ? fmt.bytes(c.obytes) : '', rb: c.rbytes != null ? fmt.bytes(c.rbytes) : '', by: { t: fmt.bytes(bytes) }, pk: fmt.num(c.packets || 0) } }; }).concat((flows = seen, [])); },
			quickFilter: { id: 'proto', width: 96, title: 'Protocol', items: [ { value: '', text: tr('All') }, { value: 'tcp', text: 'tcp' }, { value: 'udp', text: 'udp' }, { value: 'icmp', text: 'icmp' }, { value: 'icmpv6', text: 'icmpv6' } ], match: (r, v) => r.proto == v },
			remove: dropConns,
			config: () => [ { text: 'Tracking', config: true, click: () => openTracking() } ]
		}
	]
};

let flows = {};

/* ---------------------------------------------------------------- services */

const SERVICES = {
	ssh: { cfg: 'dropbear', type: 'dropbear', title: 'SSH Service', toggle: { o: 'enable' }, tabs: [ { title: 'General', fields: [
		{ id: 'Port', label: 'Port', def: '22', valid: 'port', keep: true }, { id: 'Interface', label: 'Interface', type: 'combo', def: '', items: net.ifItems(true) }, { id: 'PasswordAuth', label: 'Password Login', type: 'check', def: true, get: (s) => nat.isOn(s.PasswordAuth, true), put: (tx, id, v) => tx.set('dropbear', id, { PasswordAuth: v ? 'on' : 'off' }) }, { id: 'RootPasswordAuth', label: 'Root Password Login', type: 'check', def: true, get: (s) => nat.isOn(s.RootPasswordAuth, true), put: (tx, id, v) => tx.set('dropbear', id, { RootPasswordAuth: v ? 'on' : 'off' }) }, { id: 'GatewayPorts', label: 'Gateway Ports', type: 'check', help: 'Remote hosts may connect to forwarded ports' }
	] } ] },
	www: { cfg: 'uhttpd', type: 'uhttpd', title: 'Web Service', tabs: [ { title: 'General', fields: [
		{ id: 'listen_http', label: 'HTTP Listen', multi: true }, { id: 'listen_https', label: 'HTTPS Listen', multi: true }, { id: 'redirect_https', label: 'Redirect to HTTPS', type: 'check' }, { id: 'rfc1918_filter', label: 'Private Address Filter', type: 'check', help: 'Reject requests from public addresses' }, { id: 'script_timeout', label: 'Script Timeout', opt: true, valid: 'uint', post: 's' }, { id: 'network_timeout', label: 'Network Timeout', opt: true, valid: 'uint', post: 's' }, { id: 'max_requests', label: 'Max Requests', opt: true, valid: 'uint' }, { id: 'max_connections', label: 'Max Connections', opt: true, valid: 'uint' }
	] }, { title: 'Certificate', fields: [ { id: 'cert', label: 'Certificate', opt: true }, { id: 'key', label: 'Private Key', opt: true } ] } ] },
	nginx: { cfg: 'nginx', type: 'server', title: 'Web Service (nginx)', tabs: [ { title: 'General', fields: [
		{ id: 'server_name', label: 'Server Name', opt: true }, { id: 'listen', label: 'Listen', multi: true }, { id: 'return', label: 'Redirect', opt: true }
	] }, { title: 'Certificate', fields: [ { id: 'ssl_certificate', label: 'Certificate', opt: true }, { id: 'ssl_certificate_key', label: 'Private Key', opt: true } ] } ] }
};

function parseNginxListen(entries) {
	const ports = [], addrs = [];

	entries.forEach((raw) => {
		const tok = String(raw || '').trim().split(/\s+/)[0] || '';
		const m = /^(.+):(\d+)$/.exec(tok);

		if (m) {
			addrs.push(/^(0\.0\.0\.0|\[::\]|\*)$/.test(m[1]) ? tr('any') : m[1]);
			ports.push(m[2]);
		}
		else if (/^\d+$/.test(tok)) {
			addrs.push(tr('any'));
			ports.push(tok);
		}
	});

	return { port: uniq(ports).join(', '), a: uniq(addrs).join(', ') };
}

const serviceObject = (kind, sid, preset) => { const d = SERVICES[kind]; return nat.uciObject(Object.assign({ sid, kind: 'svc' + kind, icon: 'service', name: kind, namer: () => kind, preset: Object.assign({ '.on': true }, preset), path: sid ? '@services/' + kind + ':' + sid : null, src: [ 'uci:network' ], fixed: kind == 'www' || kind == 'nginx' }, d)); };

const services = {
	id: 'services', title: 'IP Services', icon: 'service', pages: { 'admin/system/admin/dropbear': 'services' },
	objects: { ssh: { src: [ 'uci:dropbear', 'uci:network' ], make: (s) => serviceObject('ssh', s) }, www: { src: [ 'uci:uhttpd' ], make: (s) => serviceObject('www', s) }, nginx: { src: [ 'uci:nginx' ], make: (s) => serviceObject('nginx', s) } },
	tabs: [ {
		id: 'services', title: 'Services', src: [ 'uci:dropbear', 'uci:uhttpd', 'uci:nginx', 'uci:network' ], cols: [ { id: 'name', text: 'Name' }, { id: 'port', text: 'Port' }, { id: 'a', text: 'Available From' }, { id: 'n', text: 'Daemon' } ],
		rows: () => data.sections('dropbear', 'dropbear').map((s) => ({ id: s['.name'], sid: s['.name'], kind: 'ssh', name: 'ssh', disabled: !nat.isOn(s.enable, true), v: { name: { t: 'ssh', icon: 'key', icls: 'green' }, port: s.Port || '22', a: s.Interface || tr('any'), n: 'dropbear' } }))
			.concat([].concat(...data.sections('uhttpd', 'uhttpd').map((s) => [ [ 'www', 'listen_http' ], [ 'www-ssl', 'listen_https' ] ].filter(([ , k ]) => list(s[k]).length).map(([ name, k ]) => ({ id: s['.name'] + k, sid: s['.name'], kind: 'www', name, fixed: true, v: { name: { t: name, icon: 'globe', icls: 'green' }, port: uniq(list(s[k]).map((x) => x.split(':').pop())).join(', '), a: uniq(list(s[k]).map((x) => x.replace(/:\d+$/, ''))).map((x) => /^(0\.0\.0\.0|\[::\])$/.test(x) ? tr('any') : x).filter((x, i, l) => l.indexOf(x) == i).join(', '), n: 'uhttpd' } })))))
			.concat([].concat(...data.sections('nginx', 'server').map((s) => {
				const l = list(s.listen), http = l.filter((x) => !/\bssl\b/i.test(x)), https = l.filter((x) => /\bssl\b/i.test(x));
				const srv = s.server_name && !/^_/.test(s.server_name) ? ' (' + s.server_name + ')' : '';

				return [ [ 'www', http ], [ 'www-ssl', https ] ].filter(([ , arr ]) => arr.length).map(([ base, arr ]) => {
					const info = parseNginxListen(arr), name = base + srv;

					return { id: 'ng_' + s['.name'] + '_' + base, sid: s['.name'], kind: 'nginx', name, fixed: true, v: { name: { t: name, icon: 'globe', icls: 'green' }, port: info.port, a: info.a, n: 'nginx' } };
				});
			}))),
		open: (r) => serviceObject(r.kind, r.sid), addText: 'SSH', add: () => serviceObject('ssh', null, { Port: '2222', PasswordAuth: true, RootPasswordAuth: true }),
		toggle: (rows, on) => nat.uci.toggle('dropbear', rows.filter((r) => r.kind == 'ssh'), on, { o: 'enable' }), remove: (rows) => nat.uci.remove('dropbear', rows)
	} ]
};

return baseclass.extend({ __init__() { nat.define(addrs, arp, dhcp, dns, dnsstatic, firewall, routes, services); } });
