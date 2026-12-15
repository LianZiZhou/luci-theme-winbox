'use strict';
'require baseclass';
'require winbox.wb as wbm';
'require winbox.data as dm';
'require winbox.native as nm';

/* Interfaces, Bridge, WireGuard, WiFi */

const wb = wbm.api, data = dm.api, nat = nm.api;
const tr = wb.tr, fmt = data.fmt, get = data.get, list = data.list;
const flag = (t) => ({ t, flag: 1 });
const uniq = (l) => [ ...new Set(l.filter(Boolean)) ];

/* ------------------------------------------------------------------ devices */

const devs = () => get('netdev') || {};
const devSection = (name) => data.sections('network', 'device').find((s) => s.name == name);
const bridges = () => data.sections('network', 'device').filter((s) => s.type == 'bridge');
const legacyBridges = () => data.sections('network', 'interface').filter((s) => s.type == 'bridge');
const legacyBridge = (name) => legacyBridges().find((s) => 'br-' + s['.name'] == name);
const allBridges = () => bridges().map((s) => ({ name: s.name, sid: s['.name'], cfgType: 'device', ports: list(s.ports), s }))
	.concat(legacyBridges().filter((s) => !devSection('br-' + s['.name'])).map((s) => ({ name: 'br-' + s['.name'], sid: s['.name'], cfgType: 'interface', ports: list(s.ifname), s })));
const bridgeOf = (name) => allBridges().find((b) => b.name == name);
const portsOf = (b) => { const lp = list(devs()[b]?.ports); if (lp.length) return lp; const br = bridgeOf(b); return br ? br.ports : list(devSection(b)?.ports ?? devSection(b)?.ifname); };
const masterOf = (name) => { for (const n in devs()) if (list(devs()[n].ports).includes(name)) return n; return allBridges().find((b) => b.ports.includes(name))?.name || ''; };

const TYPES = { bridge: 'Bridge', '8021q': 'VLAN', '8021ad': 'VLAN (802.1ad)', macvlan: 'MACVLAN', veth: 'VETH', ethernet: 'Ethernet', wlan: 'WiFi', tunnel: 'Tunnel', loopback: 'Loopback', ppp: 'PPP', wireguard: 'WireGuard' };

function devType(name) {
	const d = devs()[name] || {}, s = devSection(name);

	if (s?.type && TYPES[s.type]) return s.type;
	if (name == 'lo' || d.flags?.loopback) return 'loopback';
	if (d.wireless || /^(wlan|phy\d)/.test(name)) return 'wlan';
	if (d.bridge || d.devtype == 'bridge') return 'bridge';
	if (get('ifdump')?.some((i) => i.l3_device == name && i.proto == 'wireguard')) return 'wireguard';
	if (/^ppp|^pppoe-/.test(name)) return 'ppp';
	if (d.devtype == 'vlan' || /\.\d+$/.test(name)) return '8021q';
	if (d.devtype == 'tunnel' || /^(tun|tap|gre|sit|ip6tnl|erspan)/.test(name)) return 'tunnel';
	if (d.devtype && TYPES[d.devtype]) return d.devtype;

	return 'ethernet';
}

const TICON = { bridge: 'brdg', '8021q': 'vlan', '8021ad': 'vlan', wlan: 'wifi', loopback: 'loop', ppp: 'ppp', wireguard: 'wg', tunnel: 'tun', macvlan: 'vlan', veth: 'link' };
const devIcon = (n) => TICON[devType(n)] || 'eth';
const devItems = (filter) => () => uniq(Object.keys(devs()).concat(data.sections('network', 'device').map((s) => s.name), allBridges().map((b) => b.name))).filter((n) => n != 'lo' && (!filter || filter(n))).sort().map((n) => ({ value: n, text: n, icon: devIcon(n), icls: devs()[n]?.link?.carrier ? 'green' : 'fade', desc: tr(TYPES[devType(n)] || '') }));
const ifItems = (none) => () => (none ? [ { value: '', text: '' } ] : []).concat(data.sections('network', 'interface').filter((s) => s['.name'] != 'loopback').map((s) => ({ value: s['.name'], text: s['.name'], icon: 'link', desc: s.proto })));
const rate = (n) => data.rates[n] || { tx: 0, rx: 0, txp: 0, rxp: 0, hist: [] };
const speed = (d) => d?.link?.carrier && d.link.speed > 0 ? (d.link.speed >= 1000 ? d.link.speed / 1000 + 'G' : d.link.speed + 'M') + (d.link.duplex == 'full' ? '' : ' half') : '';

const trafficCells = (n) => {
	const r = rate(n), s = devs()[n]?.stats;

	return s ? { tx: { t: fmt.bps(r.tx) }, rx: { t: fmt.bps(r.rx) }, txp: r.txp.toFixed(0), rxp: r.rxp.toFixed(0), txb: fmt.bytes(s.tx_bytes), rxb: fmt.bytes(s.rx_bytes), drop: s.rx_dropped + s.tx_dropped, errs: s.rx_errors + s.tx_errors } : {};
};
const trafficCols = [
	{ id: 'tx', text: 'Tx', align: 'right' }, { id: 'rx', text: 'Rx', align: 'right' }, { id: 'txp', text: 'Tx Packet (p/s)', align: 'right' }, { id: 'rxp', text: 'Rx Packet (p/s)', align: 'right' },
	{ id: 'txb', text: 'Tx Bytes', align: 'right', autohide: true }, { id: 'rxb', text: 'Rx Bytes', align: 'right', autohide: true }, { id: 'drop', text: 'Drops', align: 'right', autohide: true }, { id: 'errs', text: 'Errors', align: 'right', autohide: true }
];

const trafficTab = (dev) => {
	const st = () => devs()[dev()]?.stats || {}, r = () => rate(dev());

	return { title: 'Traffic', show: () => !!devs()[dev()], fields: [
		{ label: 'Tx/Rx Rate', live: () => fmt.bps(r().tx) + ' / ' + fmt.bps(r().rx) },
		{ label: 'Tx/Rx Packet Rate', live: () => fmt.pps(r().txp) + ' / ' + fmt.pps(r().rxp) },
		{ label: 'Tx/Rx Bytes', live: () => fmt.bytes(st().tx_bytes) + ' / ' + fmt.bytes(st().rx_bytes) },
		{ label: 'Tx/Rx Packets', live: () => fmt.num(st().tx_packets) + ' / ' + fmt.num(st().rx_packets) },
		{ label: 'Tx/Rx Drops', live: () => fmt.num(st().tx_dropped) + ' / ' + fmt.num(st().rx_dropped) },
		{ label: 'Tx/Rx Errors', live: () => fmt.num(st().tx_errors) + ' / ' + fmt.num(st().rx_errors) },
		{ type: 'graph', min: 1000, fmt: fmt.bps, live: () => r().hist, series: [ { name: 'Tx', i: 0 }, { name: 'Rx', i: 1 } ] },
		{ type: 'graph', min: 5, fmt: fmt.pps, live: () => r().hist, series: [ { name: 'Tx Packet', i: 2 }, { name: 'Rx Packet', i: 3 } ] }
	] };
};

function deviceObject(name, preset) {
	const isNew = !name, type = () => preset?.type || devType(name), d = () => devs()[name] || {}, s0 = devSection(name);
	const is = (...t) => (v) => t.includes(v.type);

	return nat.uciObject({
		cfg: 'network', type: 'device', kind: 'dev', title: 'Device', icon: 'iface', name,
		sid: isNew ? null : () => devSection(name)?.['.name'], virtual: isNew ? null : { name }, fixed: !s0,
		path: isNew ? null : '@interfaces/dev:' + name, src: [ 'netdev', 'ifdump' ], gone: () => !devs()[name] && !devSection(name), reopen: (sid, v) => deviceObject(v.name),
		namer: (v) => v.name, preset: Object.assign({ '.on': true }, preset),
		flags: () => [ [ 'running', d().link?.carrier && d().up ], [ 'slave', !!masterOf(name) ] ],
		actions: [ { text: 'Torch', click: () => nat.open('@torch', { fresh: true, arg: { dev: name } }) } ],
		tabs: [
			{ title: 'General', fields: [
				{ id: 'name', label: 'Name', req: true, valid: 'dev', ro: !isNew, get: () => name || '' , keep: true },
				{ id: 'type', label: 'Type', type: 'combo', ro: true, get: () => type(), items: Object.keys(TYPES).map((t) => ({ value: t, text: tr(TYPES[t]) })), put: (tx, sid, v) => tx.set('network', sid, { type: /^(bridge|8021q|8021ad|macvlan|veth)$/.test(v) ? v : null }) },
				{ id: 'ifname', label: 'Interface', type: 'combo', items: devItems((n) => n != name), custom: true, req: true, show: is('8021q', '8021ad', 'macvlan'), onchange: (v, f) => isNew && type() != 'macvlan' && f.put('name', v + '.' + (f.values.vid || '')) },
				{ id: 'vid', label: 'VLAN ID', valid: [ 1, 4094 ], req: true, show: is('8021q', '8021ad'), onchange: (v, f) => isNew && f.values.ifname && f.put('name', f.values.ifname + '.' + v) },
				{ id: 'mode', label: 'Mode', type: 'combo', def: 'vepa', items: [ 'vepa', 'private', 'bridge', 'passthru' ], show: is('macvlan') },
				{ id: 'ports', label: 'Ports', type: 'combo', multi: true, items: devItems((n) => n != name && devType(n) != 'bridge' && devType(n) != 'loopback'), custom: true, show: is('bridge') },
				{ id: 'mtu', label: 'MTU', opt: true, valid: [ 68, 9200 ], show: () => type() != 'loopback' },
				{ id: 'macaddr', label: 'MAC Address', opt: true, valid: 'mac', show: () => type() != 'loopback' },
				{ type: 'sep', show: () => !isNew },
				{ label: 'Actual MTU', live: () => d().mtu, show: () => !isNew },
				{ label: 'Actual MAC Address', live: () => d().mac, show: () => !isNew },
				{ label: 'Master', live: () => masterOf(name), show: () => !!masterOf(name) }
			] },
			{ title: 'Bridge', show: (v) => v.type == 'bridge', fields: [
				{ id: 'stp', label: 'STP', type: 'check' },
				{ id: 'priority', label: 'Priority', opt: true, valid: [ 0, 65535 ], show: (v) => v.stp },
				{ id: 'forward_delay', label: 'Forward Delay', opt: true, valid: [ 2, 30 ], post: 's', show: (v) => v.stp },
				{ id: 'hello_time', label: 'Hello Time', opt: true, valid: [ 1, 10 ], post: 's', show: (v) => v.stp },
				{ id: 'max_age', label: 'Max Message Age', opt: true, valid: [ 6, 40 ], post: 's', show: (v) => v.stp },
				{ id: 'ageing_time', label: 'Ageing Time', opt: true, valid: 'uint', post: 's' },
				{ id: 'igmp_snooping', label: 'IGMP Snooping', type: 'check' },
				{ id: 'multicast_querier', label: 'Multicast Querier', type: 'check', show: (v) => v.igmp_snooping },
				{ id: 'bridge_empty', label: 'Bring Up Empty', type: 'check', help: 'Bring the bridge up even when no port is attached' },
				{ id: 'vlan_filtering', label: 'VLAN Filtering', type: 'check', def: data.sections('network', 'bridge-vlan').some((x) => x.device == name) }
			] },
			{ title: 'Advanced', show: () => type() != 'loopback', fields: [
				{ id: 'txqueuelen', label: 'Tx Queue Length', opt: true, valid: 'uint' },
				{ id: 'ipv6', label: 'IPv6', type: 'combo', def: '', items: [ { value: '', text: tr('default') }, { value: '1', text: tr('enabled') }, { value: '0', text: tr('disabled') } ] },
				{ id: 'mtu6', label: 'IPv6 MTU', opt: true, valid: [ 1280, 9200 ] },
				{ id: 'promisc', label: 'Promiscuous Mode', type: 'check' },
				{ id: 'multicast', label: 'Multicast', type: 'check', def: true },
				{ id: 'acceptlocal', label: 'Accept Local', type: 'check', help: 'Accept packets with a local source address' },
				{ id: 'rpfilter', label: 'Reverse Path Filter', type: 'combo', def: '', items: [ { value: '', text: tr('default') }, 'loose', 'strict' ] }
			] },
			{ title: 'Status', show: () => !isNew, fields: [
				{ label: 'Link', live: () => tr(d().link?.carrier ? 'link ok' : 'no link') },
				{ label: 'Rate', live: () => speed(d()) || tr('unknown') },
				{ label: 'Full Duplex', live: () => tr(d().link?.duplex == 'full' ? 'yes' : d().link?.duplex == 'half' ? 'no' : 'unknown') },
				{ label: 'Link Downs', live: () => d().link?.down_count },
				{ label: 'Used by', live: () => (get('ifdump') || []).filter((i) => i.device == name || i.l3_device == name).map((i) => i['interface']).join(', ') }
			] },
			!isNew && trafficTab(() => name)
		].filter(Boolean)
	});
}

/* ------------------------------------------------------- logical interfaces */

const PROTO = { 'static': 'Static Address', dhcp: 'DHCP Client', dhcpv6: 'DHCPv6 Client', pppoe: 'PPPoE Client', ppp: 'PPP', pptp: 'PPTP Client', l2tp: 'L2TP Client', wireguard: 'WireGuard', none: 'Unmanaged', '6in4': 'IPv6-in-IPv4', '6rd': '6RD', '6to4': '6to4', gre: 'GRE', gretap: 'GRETAP', vxlan: 'VXLAN', qmi: 'QMI', ncm: 'NCM', mbim: 'MBIM', '3g': '3G/UMTS', modemmanager: 'ModemManager', relay: 'Relay', wwan: 'WWAN' };
const PICON = { wireguard: 'wg', pppoe: 'ppp', ppp: 'ppp', pptp: 'ppp', l2tp: 'ppp' };
const protoName = (p) => PROTO[p] ? tr(PROTO[p]) : p;
const protoItems = () => uniq([ 'static', 'dhcp' ].concat(Object.keys(get('protos') || {}), 'none')).map((p) => ({ value: p, text: protoName(p) })).sort((a, b) => a.text < b.text ? -1 : 1);

const live = (name) => (get('ifdump') || []).find((i) => i['interface'] == name);
const zones = () => data.sections('firewall', 'zone');
const zoneOf = (name) => zones().find((z) => list(z.network).includes(name))?.name || '';
const zoneItems = (first) => () => (first || []).concat(zones().map((z) => ({ value: z.name, text: z.name, icon: 'zone', icls: zoneColor(z.name) })));
const zoneColor = (n) => /^(lan|guest)/.test(n) ? 'green' : /^wan/.test(n) ? 'red' : 'cyan';
const v4 = (l) => (l?.['ipv4-address'] || []).map((a) => a.address + '/' + a.mask);
const v6 = (l) => (l?.['ipv6-address'] || []).map((a) => a.address + '/' + a.mask).concat((l?.['ipv6-prefix-assignment'] || []).filter((a) => a['local-address']).map((a) => a['local-address'].address + '/' + a['local-address'].mask));
const isLegacyNet = () => !data.sections('network', 'device').length && data.sections('network', 'interface').some((x) => x.ifname && !x.device);
const ifDev = (s) => s ? (s.device || (s.type == 'bridge' ? 'br-' + s['.name'] : list(s.ifname)[0]) || '') : '';
const devOf = (name) => live(name)?.l3_device || live(name)?.device || ifDev(data.section('network', name)) || '';
const ifIcon = (name, proto) => PICON[proto] || (devOf(name) ? devIcon(devOf(name)) : 'link');

/* ipaddr + netmask or a list of CIDR addresses */
const addrs = (s) => list(s.ipaddr).map((a) => a.includes('/') || !s.netmask ? a : a + '/' + data.maskbits(s.netmask));

function freeName(base) {
	const used = data.sections('network').map((s) => s['.name']);

	for (let i = used.includes(base) ? 2 : 0; ; i++)
		if (!used.includes(base + (i || '')))
			return base + (i || '');
}

const setZone = (tx, name, zone) => {
	zones().forEach((z) => {
		const l = list(z.network), has = l.includes(name);

		if (z.name == zone && !has)
			tx.set('firewall', z['.name'], { network: l.concat(name) });
		else if (z.name != zone && has)
			tx.set('firewall', z['.name'], { network: l.filter((x) => x != name) });
	});
};

/* protocols without hand made fields are described by netifd itself */
const OWN = /^(static|dhcp|dhcpv6|pppoe|wireguard|none)$/;
const COMMON = /^(zone.*|iface_.*|delegate|proto|mtu|metric)$/;

function protoFields() {
	const out = [], h = get('protos') || {};

	for (const p in h) {
		if (OWN.test(p))
			continue;

		for (const o in h[p].validate || {}) {
			const t = String(h[p].validate[o]);

			if (COMMON.test(o))
				continue;

			out.push({ id: p + '.' + o, o, label: o, show: (v) => v.proto == p, type: t == 'bool' ? 'check' : /pass|secret|key$/.test(o) ? 'secret' : 'text', multi: /^list\(/.test(t), opt: t != 'bool' && !/^(username|password|server|peeraddr|apn|device)$/.test(o), valid: /^uinteger|^port/.test(t) ? 'uint' : null });
		}
	}

	return out;
}

function ifaceObject(name, preset) {
	const isNew = !name, p = (...l) => (v) => l.includes(v.proto), s = () => data.section('network', name) || {}, l = () => live(name);
	const dyn = !isNew && !data.section('network', name);
	const data4 = () => l()?.data || {};
	const gw = () => (l()?.route || []).filter((r) => r.mask === 0).map((r) => r.nexthop);

	return nat.uciObject({
		cfg: 'network', type: 'interface', kind: 'iface', title: 'Interface', icon: 'iface', name, sid: name, ro: dyn, gone: () => !data.section('network', name) && !live(name),
		path: isNew ? null : '@interfaces/iface:' + name, src: [ 'ifdump', 'netdev', 'uci:firewall', 'protos' ], fixed: dyn || name == 'loopback',
		make: (v) => v.name, namer: (v) => v.name, preset: Object.assign({ '.on': true }, preset), reopen: (sid, v) => ifaceObject(v.name),
		toggle: dyn ? null : { o: 'disabled', inv: true },
		copy: name == 'loopback' || dyn ? null : (v) => ifaceObject(null, Object.assign({}, v, { name: freeName(name) })),
		drop: (tx) => {
			setZone(tx, name, null);
			data.sections('dhcp', 'dhcp').filter((d) => d['interface'] == name).forEach((d) => tx.del('dhcp', d['.name']));
			data.sections('network').filter((x) => x['.type'] == 'wireguard_' + name || (/^(route6?|rule6?)$/.test(x['.type']) && x['interface'] == name)).forEach((x) => tx.del('network', x['.name']));
		},
		after: (tx, sid, v, fresh, dirty) => {
			if (!fresh && dirty.has('proto') && v.proto != 'static')
				tx.set('network', sid, { ipaddr: null, netmask: null, gateway: null, broadcast: null, ip6addr: null, ip6gw: null, ip6prefix: null });
		},
		flags: () => [ [ 'running', l()?.up ], [ 'pending', l()?.pending, 'o' ], [ 'disabled', nat.isOn(s().disabled), 'd' ], [ 'dynamic', dyn || l()?.dynamic, 'd' ] ],
		actions: [
			{ text: 'Restart', click: () => data.exec('/sbin/ifup', [ name ]).then(() => data.refresh('ifdump')) },
			{ text: 'Renew', show: () => s().proto == 'dhcp' || s().proto == 'dhcpv6', click: () => data.exec('/sbin/ifup', [ name ]).then(() => data.refresh('ifdump')) },
			{ text: 'Disconnect', show: () => l()?.up && name != 'loopback', click: () => data.exec('/sbin/ifdown', [ name ]).then(() => data.refresh('ifdump')) },
			{ text: 'Torch', show: () => !!devOf(name), click: () => nat.open('@torch', { fresh: true, arg: { dev: devOf(name) } }) }
		],
		config: [
			{ text: 'Device', show: () => !!devOf(name), click: () => nat.open('@interfaces/dev:' + devOf(name)) },
			{ text: 'DHCP Server', show: () => s().proto == 'static' && name != 'loopback', click: () => nat.open('@dhcp/server:' + name) },
			{ text: 'Peers', show: () => s().proto == 'wireguard', click: () => nat.open('@wireguard/peers') },
			{ text: 'All options', show: () => !OWN.test(s().proto || 'none'), click: () => nat.openPage('admin/network/network?luci') }
		],
		tabs: [
			{ title: 'General', fields: [
				{ id: 'name', label: 'Name', o: false, req: true, ro: !isNew, get: () => name || '', valid: (v) => !/^[a-z0-9_]{1,15}$/i.test(v) ? tr('up to 15 letters, digits and "_"') : isNew && data.section('network', v) ? tr('already in use') : null },
				{ id: 'proto', label: 'Type', type: 'combo', items: protoItems, def: 'none', keep: true, reset: true },
				{ id: 'device', label: 'Device', type: 'combo', custom: true, items: devItems(), show: (v) => !/^(wireguard|relay|6in4|6rd|6to4|gre|gretap|vxlan)$/.test(v.proto), req: false,
					get: (x) => x.device || (x.type == 'bridge' ? 'br-' + x['.name'] : list(x.ifname).join(' ')) || '',
					put: (tx, sid, v, all, fresh) => {
						if (fresh) {
							if (!v || /^(wireguard|relay|6in4|6rd|6to4|gre|gretap|vxlan)$/.test(all.proto))
								return;

							tx.set('network', sid, isLegacyNet() ? { ifname: v } : { device: v });

							return;
						}

						const cur = s();

						if (cur.ifname != null && !cur.device) {
							if (cur.type == 'bridge' && v == 'br-' + name)
								return;

							tx.set('network', sid, cur.type == 'bridge' ? { ifname: v || null, type: null } : { ifname: v || null });
						}
						else {
							tx.set('network', sid, { device: v || null });
						}
					} },
				{ id: 'ipaddr', label: 'Address', multi: true, valid: 'cidr4', show: p('static'), get: addrs, put: (tx, sid, v) => tx.set('network', sid, { ipaddr: v, netmask: null }), placeholder: '' },
				{ id: 'gateway', label: 'Gateway', opt: true, valid: 'ip4', show: p('static') },
				{ id: 'ip6addr', label: 'IPv6 Address', multi: true, valid: 'cidr6', show: p('static') },
				{ id: 'ip6gw', label: 'IPv6 Gateway', opt: true, valid: 'ip6', show: p('static') },
				{ id: 'ip6prefix', label: 'IPv6 Prefix', multi: true, valid: 'cidr6', show: p('static') },
				{ id: 'hostname', label: 'Hostname', opt: true, valid: 'host', show: p('dhcp') },
				{ id: 'reqaddress', label: 'Request Address', type: 'combo', def: 'try', items: [ 'try', 'force', 'none' ], show: p('dhcpv6') },
				{ id: 'reqprefix', label: 'Request Prefix', type: 'combo', custom: true, def: 'auto', items: [ 'auto', 'no', '48', '52', '56', '60', '62', '64' ], show: p('dhcpv6') },
				{ id: 'username', label: 'User', show: p('pppoe') },
				{ id: 'password', label: 'Password', type: 'secret', show: p('pppoe') },
				{ id: 'service', label: 'Service', opt: true, show: p('pppoe') },
				{ id: 'ac', label: 'AC Name', opt: true, show: p('pppoe') },
				{ id: 'private_key', label: 'Private Key', type: 'secret', valid: 'key', req: true, show: p('wireguard'), gen: (f) => genWgKeys((k) => k.priv, f.values.private_key) },
				{ id: 'listen_port', label: 'Listen Port', opt: true, valid: 'port', show: p('wireguard') },
				{ id: 'addresses', label: 'Addresses', multi: true, valid: 'cidr', show: p('wireguard') }
			].concat(protoFields(), [
				{ id: 'zone', label: 'Firewall Zone', type: 'combo', o: false, items: zoneItems([ { value: '', text: tr('none') } ]), get: () => zoneOf(name), put: (tx, sid, v, all, fresh) => setZone(tx, fresh ? all.name : name, v), show: () => name != 'loopback' }
			]) },
			{ title: 'Advanced', show: () => name != 'loopback', fields: [
				{ id: 'auto', label: 'Start on Boot', type: 'check', def: true },
				{ id: 'defaultroute', label: 'Add Default Route', type: 'check', def: true, show: (v) => v.proto != 'none' },
				{ id: 'metric', label: 'Default Route Distance', opt: true, valid: 'uint' },
				{ id: 'peerdns', label: 'Use Peer DNS', type: 'check', def: true, show: p('dhcp', 'dhcpv6', 'pppoe') },
				{ id: 'dns', label: 'DNS Servers', multi: true, valid: 'ip' },
				{ id: 'dns_search', label: 'DNS Search Domains', multi: true, valid: 'host' },
				{ id: 'clientid', label: 'Client ID', opt: true, show: p('dhcp', 'dhcpv6') },
				{ id: 'vendorid', label: 'Vendor Class', opt: true, show: p('dhcp') },
				{ id: 'broadcast', label: 'Broadcast Address', opt: true, valid: 'ip4', show: p('static') },
				{ id: 'keepalive', label: 'Keepalive', opt: true, help: 'LCP echo failure threshold and interval, for example "5 1"', show: p('pppoe') },
				{ id: 'ipv6', label: 'IPv6', type: 'combo', def: 'auto', items: [ { value: 'auto', text: tr('auto') }, { value: '1', text: tr('enabled') }, { value: '0', text: tr('disabled') } ], show: p('pppoe') },
				{ id: 'mtu', label: 'MTU', opt: true, valid: [ 68, 9200 ], show: p('pppoe', 'wireguard') },
				{ id: 'ip4table', label: 'Routing Table', opt: true },
				{ id: 'ip6table', label: 'IPv6 Routing Table', opt: true },
				{ id: 'force_link', label: 'Force Link', type: 'check', def: !isNew && s().proto == 'static', help: 'Set up the interface even when the device has no link' }
			] },
			{ title: 'IPv6', show: (v) => /^(static|pppoe|wireguard|none|dhcpv6)$/.test(v.proto) && name != 'loopback', fields: [
				{ id: 'delegate', label: 'Delegate Prefixes', type: 'check', def: true },
				{ id: 'ip6assign', label: 'Assign Prefix Length', type: 'combo', custom: true, def: '', items: [ { value: '', text: tr('none') }, '60', '62', '64' ] },
				{ id: 'ip6hint', label: 'Subprefix ID', opt: true, show: (v) => !!v.ip6assign },
				{ id: 'ip6class', label: 'Prefix Filter', multi: true, show: (v) => !!v.ip6assign },
				{ id: 'ip6ifaceid', label: 'Interface ID', opt: true, help: 'eui64, random or a fixed suffix such as ::1' }
			] },
			!isNew && { title: 'Status', fields: [
				{ label: 'Status', live: () => l()?.up ? tr('running') : l()?.errors?.length ? l().errors.map((e) => e.code).join(', ') : tr(l()?.pending ? 'pending' : 'stopped') },
				{ label: 'Uptime', live: () => l()?.up ? fmt.time(l().uptime) : '' },
				{ label: 'Device', live: () => devOf(name) },
				{ label: 'MAC Address', live: () => devs()[devOf(name)]?.mac || '' },
				{ label: 'Address', live: () => v4(l()).join(', ') },
				{ label: 'IPv6 Address', live: () => v6(l()).join(', ') },
				{ label: 'Gateway', live: () => gw().join(', ') },
				{ label: 'DNS Servers', live: () => (l()?.['dns-server'] || []).join(', ') },
				{ label: 'Delegated Prefix', live: () => (l()?.['ipv6-prefix'] || []).map((x) => x.address + '/' + x.mask).join(', '), show: () => s().proto == 'dhcpv6' },
				{ label: 'DHCP Server', live: () => data4().dhcpserver, show: () => !!data4().dhcpserver },
				{ label: 'Expires After', live: () => data4().leasetime ? fmt.time(data4().leasetime - l().uptime % data4().leasetime) : '', show: () => s().proto == 'dhcp' }
			] },
			!isNew && trafficTab(() => devOf(name))
		].filter(Boolean)
	});
}

const newIface = (proto, base, zone) => ({ text: PROTO[proto] || proto, make: () => ifaceObject(null, { proto, name: freeName(base), zone: zones().some((z) => z.name == zone) ? zone : '', ipaddr: [], device: '' }) });

const globals = () => {
	const g = () => data.sections('network', 'globals')[0];

	return nat.uciObject({
		cfg: 'network', type: 'globals', sid: () => g()?.['.name'], virtual: {}, kind: 'ifglob', title: 'Interface Settings', icon: 'iface', name: '', fixed: true, gone: () => false, path: '@interfaces/settings:1',
		tabs: [ { title: 'General', fields: [
			{ id: 'ula_prefix', label: 'IPv6 ULA Prefix', opt: true, valid: 'cidr6' },
			{ id: 'packet_steering', label: 'Packet Steering', type: 'combo', def: '', items: [ { value: '', text: tr('default') }, { value: '0', text: tr('disabled') }, { value: '1', text: tr('enabled') }, { value: '2', text: tr('all CPUs') } ] },
			{ id: 'steering_flows', label: 'Steering Flows', opt: true, valid: 'uint' },
			{ id: 'dhcp_default_duid', label: 'DHCP DUID', opt: true }
		] } ]
	});
};

const ifaces = {
	id: 'interfaces', title: 'Interfaces', icon: 'iface', pages: { 'admin/network/network': 'interface' },
	objects: {
		iface: { src: [ 'uci:network', 'uci:firewall', 'uci:dhcp', 'ifdump', 'netdev', 'protos' ], make: (n) => ifaceObject(n) },
		dev: { src: [ 'uci:network', 'ifdump', 'netdev' ], make: (n) => deviceObject(n) },
		settings: { src: [ 'uci:network' ], make: globals }
	},
	tabs: [
		{
			id: 'interface', title: 'Interface', src: [ 'ifdump', 'netdev', 'uci:network', 'uci:firewall', 'uci:dhcp', 'protos' ],
			cols: [ { id: 'f', text: '' }, { id: 'name', text: 'Name' }, { id: 'proto', text: 'Type' }, { id: 'dev', text: 'Device' }, { id: 'zone', text: 'Zone' }, { id: 'addr', text: 'Address' }, { id: 'addr6', text: 'IPv6 Address', autohide: true } ]
				.concat(trafficCols, [ { id: 'up', text: 'Uptime', align: 'right' }, { id: 'mac', text: 'MAC Address', autohide: true }, { id: 'mtu', text: 'Actual MTU', align: 'right', autohide: true } ]),
			rows: () => {
				const cfg = data.sections('network', 'interface'), names = cfg.map((s) => s['.name']);

				(get('ifdump') || []).forEach((i) => names.includes(i['interface']) || names.push(i['interface']));

				return names.map((n) => {
					const s = data.section('network', n), i = live(n), dev = devOf(n), off = nat.isOn(s?.disabled), z = zoneOf(n), proto = s?.proto || i?.proto || 'none';

					return { id: n, name: n, sid: s && n, zone: z, disabled: off, fixed: !s || n == 'loopback', cls: [ (i?.dynamic || !s) ? 'dyn' : '', i?.up ? 'run' : '' ].filter(Boolean).join(' '), v: Object.assign({
						f: flag((off ? 'X' : '') + (i?.dynamic || !s ? 'D' : '') + (i?.up ? 'R' : '')),
						name: { t: n, icon: ifIcon(n, proto), icls: i?.up ? 'green' : 'fade' }, proto: protoName(proto), dev,
						zone: z && { t: z, icon: 'zone', icls: zoneColor(z) }, addr: v4(i).join(', '), addr6: v6(i).join(', '),
						up: i?.up ? fmt.time(i.uptime) : '', mac: devs()[dev]?.mac, mtu: devs()[dev]?.mtu
					}, trafficCells(dev)) };
				});
			},
			quickFilter: { id: 'zone', width: 110, title: 'Zone', items: (rows) => [ { value: '', text: tr('All zones') } ].concat(uniq(rows.map((r) => r.zone)).map((z) => ({ value: z, text: z, icon: 'zone', icls: zoneColor(z) }))), match: (r, v) => r.zone == v },
			open: (r) => ifaceObject(r.id), canToggle: true,
			get add() {
				const base = [ newIface('dhcp', 'wan', 'wan'), newIface('static', 'lan', 'lan'), newIface('pppoe', 'wan', 'wan'), newIface('dhcpv6', 'wan6', 'wan'), newIface('wireguard', 'wg', 'lan'), newIface('none', 'net', '') ];
				const extra = Object.keys(get('protos') || {}).filter((p) => !OWN.test(p)).sort((a, b) => protoName(a) < protoName(b) ? -1 : 1)
					.map((p) => newIface(p, p.replace(/[^a-z0-9_]/gi, '_').slice(0, 12) || 'net', /^(pptp|l2tp|ppp|6in4|6to4|6rd|qmi|ncm|mbim|3g|modemmanager|wwan)$/.test(p) ? 'wan' : ''));

				return base.concat(extra);
			},
			toggle: (rows, on) => nat.uci.toggle('network', rows, on, { o: 'disabled', inv: true }),
			remove: (rows) => data.commit(tr('remove') + ': ' + rows.map((r) => r.id).join(', '), (tx) => rows.forEach((r) => {
				tx.del('network', r.id);
				setZone(tx, r.id, null);
				data.sections('dhcp', 'dhcp').filter((d) => d['interface'] == r.id).forEach((d) => tx.del('dhcp', d['.name']));
				data.sections('network').filter((x) => x['.type'] == 'wireguard_' + r.id).forEach((x) => tx.del('network', x['.name']));
			})),
			actions: (rows) => [
				{ text: 'Restart', enabled: rows.length > 0, click: () => nat.run(async () => { for (const r of rows) await data.exec('/sbin/ifup', [ r.id ]); await data.refresh('ifdump'); }) },
				{ text: 'Disconnect', enabled: rows.length > 0 && rows.every((r) => r.id != 'loopback'), click: () => nat.run(async () => { for (const r of rows) await data.exec('/sbin/ifdown', [ r.id ]); await data.refresh('ifdump'); }) },
				{ text: 'Torch', enabled: rows.length == 1 && !!devOf(rows[0].id), click: () => nat.open('@torch', { fresh: true, arg: { dev: devOf(rows[0].id) } }) }
			],
			config: () => [
				{ text: 'Settings', config: true, click: () => nat.openObject(globals()) },
				{ text: 'Traffic Monitor', config: true, click: () => nat.open('@traffic') }
			]
		},
		{
			id: 'device', title: 'Device', src: [ 'netdev', 'ifdump', 'uci:network' ],
			cols: [ { id: 'f', text: '' }, { id: 'name', text: 'Name' }, { id: 'type', text: 'Type' }, { id: 'mtu', text: 'Actual MTU', align: 'right' }, { id: 'rate', text: 'Link' } ].concat(trafficCols, [ { id: 'mac', text: 'MAC Address' }, { id: 'used', text: 'Used by' } ]),
			rows: () => uniq(Object.keys(devs()).concat(data.sections('network', 'device').map((s) => s.name))).map((n) => {
				const d = devs()[n], s = devSection(n), m = masterOf(n), t = devType(n);

				return { id: n, name: n, sid: s?.['.name'], dtype: t, fixed: !s, cls: [ !s ? 'dyn' : '', (d?.up && d?.link?.carrier !== false) ? 'run' : '' ].filter(Boolean).join(' '), v: Object.assign({
					f: flag((s ? '' : 'D') + (d?.up && d?.link?.carrier !== false ? 'R' : '') + (m ? 'S' : '')), name: { t: n, icon: devIcon(n), icls: d?.up && d?.link?.carrier !== false ? 'green' : 'fade' },
					type: tr(TYPES[t] || t), mtu: d?.mtu, rate: d ? speed(d) || (d.link?.carrier ? '' : tr('no link')) : '', mac: d?.mac, used: m || (get('ifdump') || []).filter((i) => i.device == n || i.l3_device == n).map((i) => i['interface']).join(', ')
				}, trafficCells(n)) };
			}).sort((a, b) => a.id < b.id ? -1 : 1),
			quickFilter: { id: 'type', width: 110, title: 'Type', items: (rows) => [ { value: '', text: tr('All types') } ].concat(uniq(rows.map((r) => r.dtype)).map((t) => ({ value: t, text: tr(TYPES[t] || t) }))), match: (r, v) => r.dtype == v },
			open: (r) => deviceObject(r.id),
			add: [ 'bridge', '8021q', '8021ad', 'macvlan' ].map((type) => ({ text: TYPES[type], make: () => deviceObject(null, { type, name: type == 'bridge' ? freeBridge() : '', ports: [] }) })),
			remove: (rows) => nat.uci.remove('network', rows),
			actions: (rows) => [
				{ text: 'Torch', enabled: rows.length == 1, click: () => nat.open('@torch', { fresh: true, arg: { dev: rows[0].id } }) }
			]
		}
	]
};

const freeBridge = () => { for (let i = 1; ; i++) if (!devs()['bridge' + i] && !devSection('bridge' + i)) return 'bridge' + i; };

/* ------------------------------------------------------------------- bridge */

/* bridge-vlan ports: "lan1" / "lan1:t" tagged, "lan1:u*" untagged with PVID */
const vports = (s) => list(s.ports).map((p) => { const [ n, f ] = p.split(':'); return { n, un: /u/.test(f || ''), pvid: /\*/.test(f || '') }; });

function vlanObject(sid, preset) {
	const isNew = !sid, cur = (un) => (s) => vports(s).filter((p) => p.un == un).map((p) => p.n);
	const items = (v) => portsOf(v.device).map((n) => ({ value: n, text: n, icon: devIcon(n) }));
	const save = (tx, id, _, v) => { save.done !== v && tx.set('network', id, { ports: v.untagged.map((n) => n + ':u*').concat(v.tagged.map((n) => n + ':t')) }); save.done = v; };

	return nat.uciObject({
		cfg: 'network', type: 'bridge-vlan', sid, kind: 'bvlan', title: 'Bridge VLAN', icon: 'bridge', name: data.section('network', sid)?.vlan, namer: (v) => v.vlan, src: [ 'netdev' ], preset,
		path: isNew ? null : '@bridge/vlan:' + sid, copy: (v) => vlanObject(null, Object.assign({}, v, { vlan: '' })),
		tabs: [ { title: 'General', fields: [
			{ id: 'device', label: 'Bridge', type: 'combo', items: () => allBridges().map((b) => ({ value: b.name, text: b.name, icon: 'brdg' })), req: true },
			{ id: 'vlan', label: 'VLAN ID', valid: [ 1, 4094 ], req: true },
			{ id: 'tagged', label: 'Tagged', type: 'combo', multi: true, custom: true, items, get: cur(false), put: save },
			{ id: 'untagged', label: 'Untagged', type: 'combo', multi: true, custom: true, items, get: cur(true), put: save },
			{ id: 'local', label: 'Local', type: 'check', def: true, help: 'The router itself takes part in this VLAN' }
		] } ]
	});
}

/* learned addresses: 16 byte records from sysfs (auto-detects big-endian MIPS ageing timer) */
async function hosts() {
	const out = [], d = devs();

	for (const b of Object.keys(d).filter((n) => d[n].bridge)) {
		const raw = atob(await data.ubus.fileRead('/sys/class/net/' + b + '/brforward', true).catch(() => '')), ports = {};

		for (const p of list(d[b].ports))
			ports[parseInt(await data.ubus.fileRead('/sys/class/net/' + p + '/brport/port_no').catch(() => '0'))] = p;

		const recs = [];

		for (let i = 0; i + 16 <= raw.length; i += 16) {
			const c = (n) => raw.charCodeAt(i + n);
			const le = ((c(8) | (c(9) << 8) | (c(10) << 16) | (c(11) << 24)) >>> 0) / 100;
			const be = ((c(11) | (c(10) << 8) | (c(9) << 16) | (c(8) << 24)) >>> 0) / 100;

			recs.push({ bridge: b, mac: [ 0, 1, 2, 3, 4, 5 ].map((n) => c(n).toString(16).padStart(2, '0')).join(':').toUpperCase(), port: ports[c(6) | c(12) << 8] || '', local: !!c(7), le, be });
		}

		const isBE = recs.some((r) => !r.local && r.le > 86400 && r.be <= 86400);

		recs.forEach((r) => out.push({ bridge: r.bridge, mac: r.mac, port: r.port, local: r.local, age: isBE ? r.be : r.le }));
	}

	return out;
}

data.define('brhosts', hosts, 3000);

const bridge = {
	id: 'bridge', title: 'Bridge', icon: 'bridge', objects: { vlan: { src: [ 'uci:network', 'netdev' ], make: (s) => vlanObject(s) } },
	tabs: [
		{
			id: 'bridge', title: 'Bridge', src: [ 'netdev', 'ifdump', 'uci:network' ],
			cols: [ { id: 'f', text: '' }, { id: 'name', text: 'Name' }, { id: 'ports', text: 'Ports' }, { id: 'stp', text: 'STP' }, { id: 'vlan', text: 'VLAN Filtering' }, { id: 'mtu', text: 'Actual MTU', align: 'right' } ].concat(trafficCols, [ { id: 'mac', text: 'MAC Address' } ]),
			rows: () => uniq(Object.keys(devs()).filter((n) => devs()[n].bridge).concat(allBridges().map((b) => b.name))).map((n) => {
				const d = devs()[n], s = devSection(n), lb = !s && legacyBridge(n);

				return { id: n, name: n, sid: s?.['.name'], legacyIf: lb?.['.name'], fixed: !s, cls: [ !(s || lb) ? 'dyn' : '', d?.up ? 'run' : '' ].filter(Boolean).join(' '), v: Object.assign({ f: flag((s || lb ? '' : 'D') + (d?.up ? 'R' : '')), name: { t: n, icon: 'brdg', icls: d?.up ? 'green' : 'fade' }, ports: portsOf(n).join(', '), stp: tr((d?.stp ?? nat.isOn((s || lb)?.stp)) ? 'yes' : 'no'), vlan: tr(data.sections('network', 'bridge-vlan').some((x) => x.device == n) ? 'yes' : 'no'), mtu: d?.mtu, mac: d?.mac }, trafficCells(n)) };
			}),
			open: (r) => r.legacyIf ? ifaceObject(r.legacyIf) : deviceObject(r.id), add: () => deviceObject(null, { type: 'bridge', name: freeBridge(), ports: [] }), remove: (rows) => nat.uci.remove('network', rows)
		},
		{
			id: 'ports', title: 'Ports', src: [ 'netdev', 'ifdump', 'uci:network' ],
			cols: [ { id: 'f', text: '' }, { id: 'name', text: 'Interface' }, { id: 'bridge', text: 'Bridge' }, { id: 'rate', text: 'Link' }, { id: 'un', text: 'Untagged' }, { id: 'ta', text: 'Tagged' } ].concat(trafficCols, [ { id: 'mac', text: 'MAC Address' } ]),
			rows: () => {
				const out = [], vl = data.sections('network', 'bridge-vlan');

				uniq(Object.keys(devs()).filter((n) => devs()[n].bridge).concat(allBridges().map((b) => b.name))).forEach((b) => {
					const br = bridgeOf(b), cfgPorts = br ? br.ports : [];

					uniq(list(devs()[b]?.ports).concat(cfgPorts)).forEach((n) => {
						const d = devs()[n], fixed = !cfgPorts.includes(n), of = (un) => vl.filter((v) => v.device == b && vports(v).some((p) => p.n == n && p.un == un)).map((v) => v.vlan).join(', ');

						out.push({ id: b + '/' + n, name: n, bridge: b, fixed, cls: [ fixed ? 'dyn' : '', d?.link?.carrier ? 'run' : 'inv' ].filter(Boolean).join(' '), v: Object.assign({ f: flag((fixed ? 'D' : '') + (d?.link?.carrier ? 'R' : 'I')), name: { t: n, icon: devIcon(n), icls: d?.link?.carrier ? 'green' : 'fade' }, bridge: b, rate: speed(d) || (d?.link?.carrier ? '' : tr('no link')), un: of(true), ta: of(false), mac: d?.mac }, trafficCells(n)) });
					});
				});

				return out;
			},
			open: (r) => deviceObject(r.name),
			add: () => ({
				kind: 'brport', title: 'Bridge Port', icon: 'bridge', isNew: true, src: [ 'netdev', 'uci:network' ], read: () => ({ port: '', bridge: allBridges()[0]?.name || '' }),
				tabs: [ { title: 'General', fields: [
					{ id: 'port', label: 'Interface', type: 'combo', custom: true, req: true, items: devItems((n) => devType(n) != 'bridge' && !masterOf(n)) },
					{ id: 'bridge', label: 'Bridge', type: 'combo', req: true, items: () => allBridges().map((b) => ({ value: b.name, text: b.name, icon: 'brdg' })) }
				] } ],
				save: (v) => data.commit(tr('add') + ': ' + v.bridge + '/' + v.port, (tx) => {
					const s = devSection(v.bridge);

					if (s) {
						tx.set('network', s['.name'], { ports: uniq(list(s.ports).concat(v.port)) });

						return;
					}

					const lb = legacyBridge(v.bridge);

					if (lb) {
						const next = uniq(list(lb.ifname).concat(v.port));

						tx.set('network', lb['.name'], { ifname: Array.isArray(lb.ifname) ? next : next.join(' ') });

						return;
					}

					throw new Error(tr('Bridge configuration not found') + ': ' + v.bridge);
				})
			}),
			remove: (rows) => data.commit(tr('remove') + ': ' + rows.map((r) => r.id).join(', '), (tx) => uniq(rows.map((r) => r.bridge)).forEach((b) => {
				const gone = rows.filter((r) => r.bridge == b).map((r) => r.name);
				const s = devSection(b);

				if (s) {
					tx.set('network', s['.name'], { ports: list(s.ports).filter((p) => !gone.includes(p)) });

					return;
				}

				const lb = legacyBridge(b);

				if (lb) {
					const next = list(lb.ifname).filter((p) => !gone.includes(p));

					tx.set('network', lb['.name'], { ifname: Array.isArray(lb.ifname) ? next : next.join(' ') });
				}
			}))
		},
		{
			id: 'vlans', title: 'VLANs', src: [ 'uci:network', 'netdev' ],
			cols: [ { id: 'device', text: 'Bridge' }, { id: 'vlan', text: 'VLAN ID', align: 'right' }, { id: 'ta', text: 'Tagged' }, { id: 'un', text: 'Untagged' }, { id: 'used', text: 'Used by' } ],
			rows: () => data.sections('network', 'bridge-vlan').map((s) => ({ id: s['.name'], sid: s['.name'], name: s.device + '.' + s.vlan, v: { device: { t: s.device, icon: 'brdg', icls: 'green' }, vlan: s.vlan, ta: vports(s).filter((p) => !p.un).map((p) => p.n).join(', '), un: vports(s).filter((p) => p.un).map((p) => p.n).join(', '), used: data.sections('network', 'interface').filter((i) => (i.device || i.ifname) == s.device + '.' + s.vlan).map((i) => i['.name']).join(', ') } })),
			open: (r) => vlanObject(r.sid), add: () => vlanObject(null, { device: allBridges()[0]?.name || '', tagged: [], untagged: [] }), remove: (rows) => nat.uci.remove('network', rows)
		},
		{
			id: 'hosts', title: 'Hosts', src: [ 'brhosts', 'netdev', 'hints', 'uci:network' ],
			cols: [ { id: 'f', text: '' }, { id: 'mac', text: 'MAC Address' }, { id: 'host', text: 'Host' }, { id: 'on', text: 'On Interface' }, { id: 'bridge', text: 'Bridge' }, { id: 'age', text: 'Age', align: 'right' } ],
			rows: () => (get('brhosts') || []).filter((h, i, l) => l.findIndex((x) => x.mac == h.mac && x.port == h.port && x.bridge == h.bridge) == i).map((h) => ({ id: h.bridge + h.mac + h.port, name: h.mac, cls: 'dyn', v: { f: flag(h.local ? 'DL' : 'DE'), mac: h.mac, host: data.hostName(h.mac), on: h.port && { t: h.port, icon: devIcon(h.port), icls: 'green' }, bridge: h.bridge, age: h.local ? '' : fmt.time(h.age) } }))
		}
	]
};

/* ---------------------------------------------------------------- wireguard */

const wgIfs = () => data.sections('network', 'interface').filter((s) => s.proto == 'wireguard');
const wgLive = (n) => (get('wg') || {})[n] || {};
const wgPeer = (s) => (s && list(wgLive(s['.type'].slice(10)).peers).find((p) => p.public_key == s.public_key)) || {};

async function genWgKeys(pick, fallback) {
	try {
		const k = await data.ubus.wgKeys();

		if (!k?.priv)
			throw new Error('unavailable');

		return pick(k);
	}
	catch (e) {
		nat.event(tr('WireGuard key generation is unavailable (install luci-proto-wireguard)'), 'bad');

		return fallback || '';
	}
}

async function genWgPsk(fallback) {
	try {
		const psk = await data.ubus.wgPsk();

		if (!psk)
			throw new Error('unavailable');

		return psk;
	}
	catch (e) {
		nat.event(tr('WireGuard key generation is unavailable (install luci-proto-wireguard)'), 'bad');

		return fallback || '';
	}
}

async function exportPeerConfig(sid) {
	await data.load('ifdump', 'wg').catch(() => {});

	const s = data.section('network', sid);

	if (!s)
		return;

	const ifn = s['.type'].slice(10), ifaceSec = data.section('network', ifn) || {}, w = wgLive(ifn), ifs = get('ifdump') || [];
	const lanIp = live('lan')?.['ipv4-address']?.[0]?.address || ifs.find((i) => /^lan/.test(i['interface']) && i['ipv4-address']?.length)?.['ipv4-address'][0].address || '1.1.1.1';
	const wanIf = ifs.find((i) => i.up && i['ipv4-address']?.length && (i.route || []).some((r) => r.target == '0.0.0.0' && r.mask === 0)) || live('wan') || ifs.find((i) => /^wan/.test(i['interface']) && i['ipv4-address']?.length);
	const host = wanIf?.['ipv4-address']?.[0]?.address || location.hostname;
	const port = w.listen_port || ifaceSec.listen_port || 51820;
	const conf = [
		'[Interface]',
		'PrivateKey = ' + (s.private_key || '<CLIENT_PRIVATE_KEY>'),
		'Address = ' + list(s.allowed_ips).join(', '),
		'DNS = ' + lanIp,
		'',
		'[Peer]',
		'PublicKey = ' + (w.public_key || '<SERVER_PUBLIC_KEY>'),
		s.preshared_key ? 'PresharedKey = ' + s.preshared_key : null,
		'AllowedIPs = 0.0.0.0/0, ::/0',
		'Endpoint = ' + host + ':' + port,
		'PersistentKeepalive = ' + (s.persistent_keepalive || 25)
	].filter((l) => l != null).join('\n');
	const qr = wb.qrSvg(conf, 220);

	wb.dialog({
		title: tr('Client Configuration'),
		body: E('div', { 'class': 'wbqr' }, [ qr ? E('div', { 'class': 'qbox' }, [ qr ]) : '', E('pre', {}, [ conf ]) ]),
		buttons: [
			{ text: tr('Copy'), click: () => { wb.copyText(conf); nat.event(tr('Copied to clipboard'), 'ok', null, 1800); } },
			{ text: tr('Download'), click: () => wb.downloadText((s.description || 'wireguard') + '.conf', conf) },
			{ text: tr('Close'), focus: true }
		]
	});
}

function peerObject(sid, preset) {
	const isNew = !sid, s = data.section('network', sid), ifn = s?.['.type'].slice(10);

	return nat.uciObject({
		cfg: 'network', type: 'wireguard_' + (ifn || preset?.iface || ''), sid, kind: 'wgpeer', title: 'WireGuard Peer', icon: 'wg', name: s?.description || s?.public_key?.slice(0, 10), namer: (v) => v.description, preset: Object.assign({ '.on': true }, preset),
		path: isNew ? null : '@wireguard/peer:' + sid, src: [ 'wg', 'ifdump' ], toggle: { o: 'disabled', inv: true }, commentField: 'description', copy: (v) => peerObject(null, Object.assign({}, v, { public_key: '', private_key: '' })),
		actions: [ { text: 'Export Config / QR', icon: 'qr', click: () => exportPeerConfig(sid) } ],
		tabs: [ { title: 'General', fields: [
			{ id: 'description', label: 'Name' },
			{ id: 'iface', label: 'Interface', o: false, type: 'combo', ro: true, get: () => ifn || '', items: () => wgIfs().map((i) => ({ value: i['.name'], text: i['.name'], icon: 'wg' })) },
			{ id: 'public_key', label: 'Public Key', req: true, valid: 'key', gen: (f) => genWgKeys((k) => { f.put('private_key', k.priv); return k.pub; }, f.values.public_key) },
			{ id: 'private_key', label: 'Private Key', type: 'secret', valid: 'key', opt: true, help: 'Only needed to export a client configuration' },
			{ id: 'preshared_key', label: 'Preshared Key', type: 'secret', valid: 'key', opt: true, gen: (f) => genWgPsk(f.values.preshared_key) },
			{ id: 'allowed_ips', label: 'Allowed Address', multi: true, valid: 'net' },
			{ id: 'route_allowed_ips', label: 'Add Routes', type: 'check', help: 'Create routes for the allowed addresses' },
			{ id: 'endpoint_host', label: 'Endpoint', opt: true, valid: 'host' },
			{ id: 'endpoint_port', label: 'Endpoint Port', opt: true, valid: 'port' },
			{ id: 'persistent_keepalive', label: 'Persistent Keepalive', opt: true, valid: [ 0, 65535 ], post: 's' },
			{ type: 'sep', show: () => !isNew },
			{ label: 'Current Endpoint', live: () => wgPeer(s).endpoint, show: () => !isNew },
			{ label: 'Last Handshake', live: () => +wgPeer(s).latest_handshake ? fmt.time(Date.now() / 1000 - wgPeer(s).latest_handshake) : '', show: () => !isNew },
			{ label: 'Tx/Rx Bytes', live: () => fmt.bytes(+wgPeer(s).transfer_tx) + ' / ' + fmt.bytes(+wgPeer(s).transfer_rx), show: () => !isNew }
		] } ]
	});
}

const wireguard = {
	id: 'wireguard', title: 'WireGuard', icon: 'wg', need: () => 'wireguard' in (get('protos') || {}), pages: { 'admin/status/wireguard': 'peers' },
	objects: { peer: { src: [ 'uci:network', 'wg', 'ifdump' ], make: (s) => peerObject(s) } },
	tabs: [
		{
			id: 'wireguard', title: 'WireGuard', src: [ 'uci:network', 'ifdump', 'netdev', 'uci:firewall', 'protos', 'wg' ], quiet: true,
			cols: [ { id: 'f', text: '' }, { id: 'name', text: 'Name' }, { id: 'addr', text: 'Address' }, { id: 'port', text: 'Listen Port', align: 'right' }, { id: 'key', text: 'Public Key' }, { id: 'peers', text: 'Peers', align: 'right' } ].concat(trafficCols),
			rows: () => wgIfs().map((s) => { const n = s['.name'], i = live(n), off = nat.isOn(s.disabled); return { id: n, name: n, sid: n, disabled: off, cls: i?.up ? 'run' : '', v: Object.assign({ f: flag((off ? 'X' : '') + (i?.up ? 'R' : '')), name: { t: n, icon: 'wg', icls: i?.up ? 'green' : 'fade' }, addr: list(s.addresses).join(', '), port: wgLive(n).listen_port || s.listen_port, key: wgLive(n).public_key, peers: data.sections('network', 'wireguard_' + n).length }, trafficCells(n)) }; }),
			open: (r) => ifaceObject(r.id), add: () => newIface('wireguard', 'wg', 'lan').make(), toggle: (rows, on) => nat.uci.toggle('network', rows, on, { o: 'disabled', inv: true }),
			remove: (rows) => nat.uci.remove('network', rows, (tx, r) => { setZone(tx, r.id, null); data.sections('network', 'wireguard_' + r.id).forEach((x) => tx.del('network', x['.name'])); })
		},
		{
			id: 'peers', title: 'Peers', src: [ 'uci:network', 'wg', 'ifdump' ], quiet: true,
			cols: [ { id: 'f', text: '' }, { id: 'name', text: 'Name' }, { id: 'iface', text: 'Interface' }, { id: 'key', text: 'Public Key' }, { id: 'ep', text: 'Endpoint' }, { id: 'ips', text: 'Allowed Address' }, { id: 'rx', text: 'Rx', align: 'right' }, { id: 'tx', text: 'Tx', align: 'right' }, { id: 'hs', text: 'Last Handshake', align: 'right' } ],
			rows: () => data.sections('network').filter((s) => /^wireguard_/.test(s['.type'])).map((s) => { const p = wgPeer(s), off = nat.isOn(s.disabled), age = +p.latest_handshake ? Date.now() / 1000 - p.latest_handshake : null; return { id: s['.name'], sid: s['.name'], name: s.description || s.public_key, comment: s.description || '', disabled: off, cls: (age != null && age < 180) ? 'run' : '', v: { f: flag((off ? 'X' : '') + (age != null && age < 180 ? 'R' : '')), name: { t: s.description || '', icon: 'user', icls: age != null && age < 180 ? 'green' : 'fade' }, iface: s['.type'].slice(10), key: s.public_key, ep: p.endpoint && p.endpoint != '(none)' ? p.endpoint : s.endpoint_host ? s.endpoint_host + ':' + (s.endpoint_port || 51820) : '', ips: list(s.allowed_ips).join(', '), rx: p.transfer_rx != null ? fmt.bytes(+p.transfer_rx) : '', tx: p.transfer_tx != null ? fmt.bytes(+p.transfer_tx) : '', hs: age != null ? fmt.time(age) : '' } }; }),
			open: (r) => peerObject(r.sid), add: () => peerObject(null, { iface: wgIfs()[0]?.['.name'] || '', allowed_ips: [] }), toggle: (rows, on) => nat.uci.toggle('network', rows, on, { o: 'disabled', inv: true }), remove: (rows) => nat.uci.remove('network', rows),
			comment: (rows, text) => nat.uci.comment('network', rows, text, 'description'),
			actions: (rows) => [ { text: 'Export Config / QR', icon: 'qr', enabled: rows.length == 1, click: () => exportPeerConfig(rows[0].sid) } ]
		}
	]
};

/* -------------------------------------------------------------------- wifi */

const radios = () => data.sections('wireless', 'wifi-device');
const wifis = () => data.sections('wireless', 'wifi-iface');
const wlive = (radio) => (get('wifi') || {})[radio] || {};
const wifLive = (s) => list(wlive(s.device).interfaces).find((i) => i.section == s['.name']);
const BANDS = { '2g': '2.4 GHz', '5g': '5 GHz', '6g': '6 GHz', '60g': '60 GHz' };
const HWMODE_BAND = { '11b': '2g', '11g': '2g', '11bg': '2g', '11ng': '2g', '11a': '5g', '11na': '5g', '11ac': '5g', '11ad': '60g' };
const radioBand = (r) => r?.band || HWMODE_BAND[String(r?.hwmode || '').toLowerCase()] || '';
const MODES = { ap: 'Access Point', sta: 'Station', mesh: 'Mesh Point', adhoc: 'Ad-Hoc', monitor: 'Monitor' };
const ENC = { none: 'none', owe: 'OWE', psk2: 'WPA2 PSK', 'psk-mixed': 'WPA/WPA2 PSK', sae: 'WPA3 PSK', 'sae-mixed': 'WPA2/WPA3 PSK', wpa2: 'WPA2 EAP', wpa3: 'WPA3 EAP', 'wpa3-mixed': 'WPA2/WPA3 EAP' };
const radioItems = () => radios().map((r) => ({ value: r['.name'], text: r['.name'], icon: 'radio', desc: BANDS[radioBand(r)] || '' }));
const encBase = (e) => String(e || 'none').replace(/\+.*$/, '');
const items = (m) => Object.keys(m).map((k) => ({ value: k, text: tr(m[k]) }));

function wifiObject(sid, preset) {
	const isNew = !sid, s = () => data.section('wireless', sid) || {}, l = () => wifLive(s()), inf = () => l()?.iwinfo || {}, ifn = () => l()?.ifname;
	const psk = (v) => /psk|sae/.test(v.encryption), eap = (v) => /^wpa/.test(v.encryption), m = (...x) => (v) => x.includes(v.mode);

	return nat.uciObject({
		cfg: 'wireless', type: 'wifi-iface', sid, kind: 'wifi', title: 'WiFi', icon: 'wifi', name: s().ssid || s().mesh_id || sid, namer: (v) => v.ssid, preset: Object.assign({ '.on': true }, preset),
		path: isNew ? null : '@wifi/wifi:' + sid, src: [ 'wifi', 'netdev', 'uci:network', 'assoc' ], toggle: { o: 'disabled', inv: true }, copy: (v) => wifiObject(null, v),
		make: () => { const used = data.sections('wireless').map((x) => x['.name']); for (let i = 0; ; i++) if (!used.includes('wifinet' + i)) return 'wifinet' + i; },
		flags: () => [ [ 'running', !!inf().channel || !!l() ], [ 'disabled', nat.isOn(s().disabled) || nat.isOn(data.section('wireless', s().device)?.disabled), 'd' ] ],
		config: [ { text: 'Radio', click: () => nat.open('@wifi/radio:' + s().device) }, { text: 'Registration', click: () => nat.open('@wifi/registration') } ],
		tabs: [
			{ title: 'General', fields: [
				{ id: 'device', label: 'Radio', type: 'combo', items: radioItems, req: true },
				{ id: 'mode', label: 'Mode', type: 'combo', def: 'ap', keep: true, items: items(MODES) },
				{ id: 'ssid', label: 'SSID', req: true, show: (v) => v.mode != 'mesh' && v.mode != 'monitor', valid: (v) => new TextEncoder().encode(v).length > 32 ? tr('at most 32 bytes') : null },
				{ id: 'mesh_id', label: 'Mesh ID', req: true, show: m('mesh') },
				{ id: 'bssid', label: 'BSSID', opt: true, valid: 'mac', show: m('sta', 'adhoc') },
				{ id: 'network', label: 'Network', type: 'combo', multi: true, items: ifItems() },
				{ id: 'hidden', label: 'Hide SSID', type: 'check', show: m('ap') },
				{ id: 'isolate', label: 'Isolate Clients', type: 'check', show: m('ap') },
				{ id: 'wmm', label: 'WMM', type: 'check', def: true, show: m('ap') }
			] },
			{ title: 'Security', show: (v) => v.mode != 'monitor', fields: [
				{ id: 'encryption', label: 'Authentication', type: 'combo', def: 'none', keep: true, get: (x) => encBase(x.encryption), items: () => items(ENC), put: (tx, id, v) => tx.set('wireless', id, { encryption: v }) },
				{ id: 'key', label: 'Passphrase', type: 'secret', req: true, show: psk, valid: (v, all) => /^[0-9a-f]{64}$/i.test(v) || (v.length >= 8 && v.length <= 63) || /^sae$/.test(all.encryption) ? null : tr('8 to 63 characters') },
				{ id: 'auth_server', label: 'RADIUS Server', valid: 'host', req: true, show: (v) => eap(v) && v.mode == 'ap' },
				{ id: 'auth_port', label: 'RADIUS Port', opt: true, valid: 'port', show: (v) => eap(v) && v.mode == 'ap' },
				{ id: 'auth_secret', label: 'RADIUS Secret', type: 'secret', show: (v) => eap(v) && v.mode == 'ap' },
				{ id: 'eap_type', label: 'EAP Method', type: 'combo', def: 'peap', items: [ 'peap', 'ttls', 'tls' ], show: (v) => eap(v) && v.mode == 'sta' },
				{ id: 'identity', label: 'Identity', show: (v) => eap(v) && v.mode == 'sta' },
				{ id: 'password', label: 'Password', type: 'secret', show: (v) => eap(v) && v.mode == 'sta' },
				{ id: 'ieee80211w', label: 'Management Protection', type: 'combo', def: '', items: [ { value: '', text: tr('default') }, { value: '0', text: tr('disabled') }, { value: '1', text: tr('allowed') }, { value: '2', text: tr('required') } ], show: (v) => v.encryption != 'none' },
				{ id: 'ieee80211r', label: 'FT (802.11r)', type: 'check', show: (v) => v.mode == 'ap' && (psk(v) || eap(v)) },
				{ id: 'mobility_domain', label: 'Mobility Domain', opt: true, show: (v) => v.ieee80211r, valid: (v) => /^[0-9a-f]{4}$/i.test(v) ? null : tr('4 hexadecimal digits') },
				{ id: 'wpa_group_rekey', label: 'Group Key Update', opt: true, valid: 'uint', post: 's', show: (v) => v.mode == 'ap' && v.encryption != 'none' }
			] },
			{ title: 'Access List', show: m('ap'), fields: [
				{ id: 'macfilter', label: 'Filter', type: 'combo', def: '', items: [ { value: '', text: tr('disabled') }, { value: 'allow', text: tr('allow listed only') }, { value: 'deny', text: tr('allow all except listed') } ] },
				{ id: 'maclist', label: 'MAC Addresses', multi: true, valid: 'mac', show: (v) => !!v.macfilter, type: 'combo', custom: true, items: () => Object.keys(get('hints') || {}).map((k) => ({ value: k, text: k, desc: data.hostName(k) })) }
			] },
			{ title: 'Advanced', fields: [
				{ id: 'ifname', label: 'Interface Name', opt: true, valid: 'dev' },
				{ id: 'macaddr', label: 'MAC Address', opt: true },
				{ id: 'maxassoc', label: 'Max Clients', opt: true, valid: 'uint', show: m('ap') },
				{ id: 'dtim_period', label: 'DTIM Period', opt: true, valid: [ 1, 255 ], show: m('ap') },
				{ id: 'max_inactivity', label: 'Disconnect Timeout', opt: true, valid: 'uint', post: 's', show: m('ap') },
				{ id: 'disassoc_low_ack', label: 'Disassociate on Low ACK', type: 'check', def: true, show: m('ap') },
				{ id: 'short_preamble', label: 'Short Preamble', type: 'check', def: true },
				{ id: 'wds', label: 'WDS', type: 'check', show: m('ap', 'sta') }
			] },
			!isNew && { title: 'Status', fields: [
				{ label: 'Interface', live: () => ifn() }, { label: 'BSSID', live: () => inf().bssid },
				{ label: 'Channel', live: () => inf().channel ? inf().channel + ' (' + (inf().frequency / 1000).toFixed(3) + ' GHz)' : '' }, { label: 'Bitrate', live: () => inf().bitrate ? fmt.bps(inf().bitrate * 1000) : '' },
				{ label: 'Tx Power', live: () => inf().txpower != null ? inf().txpower + ' dBm' : '' }, { label: 'Signal', live: () => inf().signal ? inf().signal + ' dBm' : '' }, { label: 'Noise Floor', live: () => inf().noise ? inf().noise + ' dBm' : '' },
				{ label: 'Registered Clients', live: () => (get('assoc') || []).filter((a) => a.ifname == ifn()).length }
			] },
			!isNew && trafficTab(() => ifn())
		].filter(Boolean)
	});
}

function radioObject(sid) {
	const s = () => data.section('wireless', sid) || {}, l = () => wlive(sid), inf = () => list(l().interfaces)[0]?.iwinfo || l().iwinfo || {};
	let chans = [], countries = [];

	const dev = () => list(l().interfaces)[0]?.ifname || sid;

	data.ubus.freqs(dev()).then((f) => { chans = f; }).catch(() => {});
	data.ubus.countries(dev()).then((c) => { countries = c; }).catch(() => {});

	const band = (f) => f.mhz < 3000 || f.band == 2 ? '2g' : f.band == 6 || f.mhz > 5925 ? '6g' : f.mhz > 50000 ? '60g' : '5g';

	return nat.uciObject({
		cfg: 'wireless', type: 'wifi-device', sid, kind: 'radio', title: 'WiFi Radio', icon: 'wifi', name: sid, fixed: true, path: '@wifi/radio:' + sid, src: [ 'wifi' ], toggle: { o: 'disabled', inv: true },
		flags: () => [ [ 'running', l().up ], [ 'pending', l().pending, 'o' ], [ 'disabled', nat.isOn(s().disabled), 'd' ] ],
		actions: [ { text: 'Restart', click: () => data.exec('/sbin/wifi', [ 'up', sid ]) }, { text: 'Scanner', click: () => nat.open('@wifiscan', { arg: { radio: sid } }) } ],
		tabs: [
			{ title: 'General', fields: [
				{ id: 'band', label: 'Band', type: 'combo', get: (x) => radioBand(x), put: (tx, id, v) => tx.set('wireless', id, s().hwmode && !s().band ? { hwmode: v == '5g' ? '11a' : v == '60g' ? '11ad' : '11g' } : { band: v || null }), items: () => { const b = uniq(chans.map(band)), cur = radioBand(s()); return (b.length ? b : cur ? [ cur ] : []).map((x) => ({ value: x, text: BANDS[x] || x })); } },
				{ id: 'channel', label: 'Channel', type: 'combo', custom: true, def: 'auto', keep: true, items: (v) => [ { value: 'auto', text: tr('auto') } ].concat(chans.filter((c) => (!v.band || band(c) == v.band) && !c.restricted).map((c) => ({ value: String(c.channel), text: String(c.channel), desc: c.mhz + ' MHz' }))) },
				{ id: 'htmode', label: 'Channel Width', type: 'combo', custom: true, items: () => { const h = list(inf().htmodes); return h.length ? h : [ s().htmode || 'HT20' ]; } },
				{ id: 'txpower', label: 'Tx Power', opt: true, valid: 'uint', post: 'dBm' },
				{ id: 'country', label: 'Country', type: 'combo', custom: true, items: () => countries.map((c) => ({ value: c.iso3166 || c.code, text: c.iso3166 || c.code, desc: c.country })) }
			] },
			{ title: 'Advanced', fields: [
				{ id: 'legacy_rates', label: 'Legacy 802.11b Rates', type: 'check', show: (v) => v.band == '2g' },
				{ id: 'noscan', label: 'Force 40 MHz', type: 'check', help: 'Always use 40 MHz channels, even if the secondary channel overlaps' },
				{ id: 'cell_density', label: 'Cell Density', type: 'combo', def: '0', items: [ { value: '0', text: tr('disabled') }, { value: '1', text: tr('normal') }, { value: '2', text: tr('high') }, { value: '3', text: tr('very high') } ] },
				{ id: 'distance', label: 'Distance', opt: true, valid: 'uint', post: 'm' },
				{ id: 'beacon_int', label: 'Beacon Interval', opt: true, valid: [ 15, 65535 ] },
				{ id: 'rts', label: 'RTS Threshold', opt: true, valid: 'uint' },
				{ id: 'frag', label: 'Fragmentation Threshold', opt: true, valid: 'uint' }
			] },
			{ title: 'Status', fields: [
				{ label: 'Hardware', live: () => inf().hardware?.name || s().type }, { label: 'Standards', live: () => list(inf().hwmodes).map((x) => '802.11' + x).join(', ') },
				{ label: 'Channel', live: () => inf().channel }, { label: 'Tx Power', live: () => inf().txpower != null ? inf().txpower + ' dBm' : '' }, { label: 'Noise Floor', live: () => inf().noise ? inf().noise + ' dBm' : '' }
			] }
		]
	});
}

const strength = (dbm) => dbm > -60 ? 'green' : dbm > -75 ? 'orange' : 'red';

const wifi = {
	id: 'wifi', title: 'WiFi', icon: 'wifi', need: () => radios().length > 0, pages: { 'admin/network/wireless': 'wifi' },
	objects: { wifi: { src: [ 'uci:wireless', 'uci:network', 'wifi', 'netdev', 'assoc' ], make: (s) => wifiObject(s) }, radio: { src: [ 'uci:wireless', 'wifi' ], make: (s) => radioObject(s) } },
	tabs: [
		{
			id: 'wifi', title: 'WiFi', src: [ 'uci:wireless', 'uci:network', 'wifi', 'netdev', 'assoc' ],
			cols: [ { id: 'f', text: '' }, { id: 'ssid', text: 'SSID' }, { id: 'mode', text: 'Mode' }, { id: 'radio', text: 'Radio' }, { id: 'chan', text: 'Channel' }, { id: 'sec', text: 'Security' }, { id: 'net', text: 'Network' }, { id: 'cl', text: 'Clients', align: 'right' } ].concat(trafficCols, [ { id: 'ifn', text: 'Interface' }, { id: 'bssid', text: 'BSSID', autohide: true } ]),
			rows: () => wifis().map((s) => { const l = wifLive(s), i = l?.iwinfo || {}, off = nat.isOn(s.disabled), dead = off || nat.isOn(data.section('wireless', s.device)?.disabled), r = data.section('wireless', s.device), rb = radioBand(r); return { id: s['.name'], sid: s['.name'], name: s.ssid || s.mesh_id, disabled: off, cls: (l && !dead) ? 'run' : (!off && dead ? 'inv' : ''), v: Object.assign({ f: flag((off ? 'X' : dead ? 'I' : '') + (l && !dead ? 'R' : '')), ssid: { t: s.ssid || s.mesh_id || '', icon: 'wifi', icls: l && !dead ? 'green' : 'fade' }, mode: tr(MODES[s.mode] || s.mode || ''), radio: s.device, chan: (i.channel || r?.channel || '') + (rb && BANDS[rb] ? ' (' + BANDS[rb] + ')' : ''), sec: tr(ENC[encBase(s.encryption)] || s.encryption || 'none'), net: list(s.network).join(', '), cl: (get('assoc') || []).filter((a) => a.ifname == l?.ifname).length, ifn: l?.ifname, bssid: i.bssid }, trafficCells(l?.ifname)) }; }),
			open: (r) => wifiObject(r.sid), add: () => wifiObject(null, { device: radios()[0]?.['.name'], mode: 'ap', ssid: 'OpenWrt', encryption: 'psk2', network: data.section('network', 'lan') ? [ 'lan' ] : [] }),
			toggle: (rows, on) => nat.uci.toggle('wireless', rows, on, { o: 'disabled', inv: true }), remove: (rows) => nat.uci.remove('wireless', rows),
			actions: () => [ { text: 'Scanner', click: () => nat.open('@wifiscan') } ]
		},
		{
			id: 'radios', title: 'Radios', src: [ 'uci:wireless', 'wifi' ],
			cols: [ { id: 'f', text: '' }, { id: 'name', text: 'Name' }, { id: 'hw', text: 'Hardware' }, { id: 'band', text: 'Band' }, { id: 'chan', text: 'Channel', align: 'right' }, { id: 'ht', text: 'Channel Width' }, { id: 'pw', text: 'Tx Power', align: 'right' }, { id: 'cc', text: 'Country' } ],
			rows: () => radios().map((s) => { const l = wlive(s['.name']), i = list(l.interfaces)[0]?.iwinfo || l.iwinfo || {}, off = nat.isOn(s.disabled), rb = radioBand(s); return { id: s['.name'], sid: s['.name'], name: s['.name'], disabled: off, cls: l.up ? 'run' : '', v: { f: flag((off ? 'X' : '') + (l.up ? 'R' : '')), name: { t: s['.name'], icon: 'radio', icls: l.up ? 'green' : 'fade' }, hw: i.hardware?.name || s.type, band: BANDS[rb] || rb, chan: i.channel || s.channel, ht: s.htmode, pw: i.txpower != null ? i.txpower + ' dBm' : '', cc: s.country } }; }),
			open: (r) => radioObject(r.sid), toggle: (rows, on) => nat.uci.toggle('wireless', rows, on, { o: 'disabled', inv: true })
		},
		{
			id: 'registration', title: 'Registration', src: [ 'assoc', 'hints', 'uci:wireless' ],
			cols: [ { id: 'ifn', text: 'Interface' }, { id: 'ssid', text: 'SSID' }, { id: 'mac', text: 'MAC Address' }, { id: 'host', text: 'Host' }, { id: 'up', text: 'Uptime', align: 'right' }, { id: 'sig', text: 'Signal', align: 'right' }, { id: 'tx', text: 'Tx Rate', align: 'right' }, { id: 'rx', text: 'Rx Rate', align: 'right' }, { id: 'txb', text: 'Tx Bytes', align: 'right' }, { id: 'rxb', text: 'Rx Bytes', align: 'right' } ],
			rows: () => (get('assoc') || []).map((a) => ({ id: a.ifname + a.mac, name: a.mac, mac: a.mac, ifname: a.ifname, v: { ifn: { t: a.ifname, icon: 'wifi', icls: strength(a.signal) }, ssid: a.ssid, mac: a.mac, host: data.hostName(a.mac), up: fmt.time(a.connected_time), sig: a.signal + ' dBm', tx: fmt.bps((a.tx?.rate || 0) * 1000), rx: fmt.bps((a.rx?.rate || 0) * 1000), txb: fmt.bytes(a.tx?.bytes), rxb: fmt.bytes(a.rx?.bytes) } })),
			actions: (rows) => [ { text: 'Disconnect', enabled: rows.length > 0, click: () => nat.run(async () => {
				let failed = 0;

				for (const r of rows) {
					try {
						await data.kick(r.ifname, r.mac);
					}
					catch (e) {
						if (data.code(e) == 4 || /not found/i.test(String(e?.message || e))) {
							failed++;
							continue;
						}

						throw e;
					}
				}

				if (failed == rows.length)
					throw new Error(tr('Disconnecting clients is not supported by this wireless driver'));

				if (failed)
					nat.event(tr('Some clients could not be disconnected by this wireless driver'), 'warn');

				await data.refresh('assoc');
			}) } ]
		}
	]
};

const wifiscan = {
	id: 'wifiscan', title: 'WiFi Scanner', icon: 'wifi', need: () => false,
	tool: (arg) => ({
		values: { radio: arg?.radio || radios()[0]?.['.name'] || '' },
		fields: [ { id: 'radio', label: 'Radio', type: 'combo', items: radioItems, req: true } ],
		cols: [ { id: 'ssid', text: 'SSID' }, { id: 'bssid', text: 'BSSID' }, { id: 'ch', text: 'Channel', align: 'right' }, { id: 'sig', text: 'Signal', align: 'right' }, { id: 'q', text: 'Quality' }, { id: 'sec', text: 'Security' }, { id: 'mode', text: 'Mode' } ],
		run: async (v, job) => {
			await data.load('wifi');

			while (!job.stopped) {
				(await data.ubus.scan(list(wlive(v.radio).interfaces)[0]?.ifname || v.radio)).forEach((n) => job.put({ id: n.bssid, v: { ssid: { t: n.ssid || tr('hidden'), icon: 'wifi', icls: strength(n.signal) }, bssid: n.bssid, ch: n.channel, sig: n.signal + ' dBm', q: { t: '', k: String(n.quality), pct: 100 * n.quality / (n.quality_max || 70) }, sec: n.encryption?.enabled ? list(n.encryption.wpa).map((w) => 'WPA' + (w > 1 ? w : '')).join('/') + ' ' + list(n.encryption.authentication).join('/').toUpperCase() : tr('none'), mode: n.mode } }));
				await data.sleep(3000);
			}
		}
	})
};

const api = { devs, devSection, devIcon, devItems, ifItems, zoneItems, zoneColor, zones, zoneOf, live, v4, v6, devOf, addrs, flag, uniq, ifaceObject, radios, wifis, radioBand, encBase, ENC, BANDS, isLegacyNet };

return baseclass.extend({ __init__() { nat.define(wifi, wifiscan, ifaces, bridge, wireguard); this.api = api; } });
