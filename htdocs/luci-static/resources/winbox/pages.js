'use strict';
'require baseclass';
'require ui';
'require winbox.wb as wbm';
'require winbox.native as nm';

/*
 * The main menu. Native windows and installed LuCI add-on pages are arranged in a flat
 * 1:1 WinBox 4 sidebar order across OpenWrt 19.07-25.12, LEDE, ImmortalWrt and ZWRT.
 */

const wb = wbm.api, nat = nm.api, tr = wb.tr;
const SECTIONS = {};

/* entry: [ prio, window id | [ title, icon, window ids ], optional section ] */
const MENU = [
	[ 5, 'quickset' ],
	[ 7, 'status' ],
	[ 10, 'wifi' ],
	[ 20, 'interfaces' ],
	[ 30, 'wireguard' ],
	[ 40, 'bridge' ],
	[ 42, [ 'PPP', 'ppp', [ 'ppp' ] ] ],
	[ 45, 'switch' ],
	[ 47, 'mesh' ],
	[ 55, [ 'VPN', 'vpn', [] ] ],
	[ 60, [ 'IP', 'ip', [ 'addresses', 'arp', 'dhcp', 'dns', 'dnsstatic', 'firewall', 'routes', 'services' ] ] ],
	[ 62, [ 'IPv6', 'ipv6', [ 'ipv6', 'addrs6', 'dhcp6', 'nd', 'firewall6', 'routes6' ] ] ],
	[ 63, 'mpls' ],
	[ 65, [ 'Routing', 'routing', [ 'routing' ] ] ],
	[ 70, [ 'System', 'system', [ 'backup', 'clock', 'disks', 'health', 'history', 'identity', 'leds', 'logging', 'packages', 'password', 'processes', 'resources', 'scheduler', 'startup', 'sshkeys', 'users', 'reboot', 'shutdown' ] ] ],
	[ 80, [ 'Queues', 'queues', [ 'queues' ] ] ],
	[ 90, 'files' ],
	[ 100, 'log' ],
	[ 110, 'radius' ],
	[ 120, [ 'Tools', 'tools', [ 'ping', 'traceroute', 'lookup', 'torch', 'sniffer', 'ipscan', 'wol', 'traffic' ] ] ],
	[ 130, 'partition' ],
	[ 150, [ 'Services', 'service', [] ] ],
	[ 160, [ 'NAS', 'nas', [] ] ],
	[ 165, [ 'Docker', 'docker', [] ] ],
	[ 166, [ 'Statistics', 'stats', [] ] ],
	[ 167, [ 'Control', 'tools', [] ] ]
];

/* LuCI page -> priority of a top-level entry or submenu group it belongs to */
const PLACE = {
	/* QuickSet / Dashboard */
	'admin/quickstart': 6, 'admin/dashboard': 6,
	/* Optical / PON / FTTR */
	'admin/network/zte-pon': 25, 'admin/network/pon': 25, 'admin/network/zte-fttr': 26,
	/* ZeroTier stays top-level */
	'admin/vpn/zerotier': 35, 'admin/services/zerotier': 35,
	/* PPP / Modem (42) */
	'admin/network/modem': 42, 'admin/modem': 42,
	/* Switch / Mesh / IPTV */
	'admin/network/switch': 45, 'admin/network/switch-vlan': 45,
	'admin/network/zte-mesh': 47, 'admin/network/usteer': 47,
	'admin/network/zte-iptv': 48, 'admin/services/udpxy': 48, 'admin/services/msd_lite': 48,
	/* Proxy & VPN apps from Services -> VPN group (55) */
	'admin/services/prism': 55, 'admin/services/flowproxy': 55,
	'admin/services/passwall': 55, 'admin/services/passwall2': 55,
	'admin/services/openclash': 55, 'admin/services/homeproxy': 55,
	'admin/services/shadowsocksr': 55, 'admin/services/ssr-plus': 55,
	'admin/services/v2raya': 55, 'admin/services/dae': 55, 'admin/services/daed': 55,
	'admin/services/nikki': 55, 'admin/services/mihomo': 55,
	'admin/services/tailscale': 55, 'admin/services/tailscale-community': 55,
	'admin/services/n2n': 55, 'admin/services/softether': 55, 'admin/services/softethervpn': 55,
	'admin/services/openvpn': 55, 'admin/services/openvpn-server': 55,
	'admin/services/ipsec-vpnd': 55, 'admin/services/helloworld': 55,
	/* IP submenu (60) */
	'admin/services/upnp': 60, 'admin/services/ddns': 60, 'admin/services/ddns-go': 60, 'admin/services/51ddns': 60,
	'admin/network/arpbind': 60, 'admin/network/turboacc': 60, 'admin/network/firewall/custom': 60,
	/* MPLS (63) */
	'admin/network/mpls': 63,
	/* Routing submenu (65) */
	'admin/network/mwan3': 65, 'admin/network/syncdial': 65, 'admin/network/frr': 65, 'admin/network/bgp': 65, 'admin/network/ospf': 65,
	/* Queues submenu (80) */
	'admin/network/zte-sqm': 80, 'admin/network/sqm': 80, 'admin/network/qos': 80, 'admin/network/eqos': 80,
	'admin/network/nlbw': 80, 'admin/services/nlbw': 80, 'admin/services/nlbwmon': 80,
	/* File tools under System (70) */
	'admin/system/filetransfer': 70, 'admin/system/filemanager': 70,
	/* RADIUS (110) */
	'admin/services/radius': 110, 'admin/network/radius': 110, 'admin/services/freeradius': 110,
	/* Tools submenu (120) */
	'admin/status/realtime': 120, 'admin/status/channel_analysis': 120,
	'admin/status/nftables': 120, 'admin/status/iptables': 120,
	'admin/status/logs/dmesg': 120, 'admin/status/dmesg': 120,
	'admin/services/netdata': 120, 'admin/status/vnstat2': 120, 'admin/services/wol': 120,
	/* New Terminal AFTER Tools (125) */
	'admin/system/ttyd': 125, 'admin/services/ttyd': 125,
	/* Disks & Mounts / Partition AFTER New Terminal (130) */
	'admin/system/diskman': 130,
	/* iStore (140) */
	'admin/store': 140
};

/* Category fallback -> priority of a top-level entry or submenu group */
const GROUP = {
	quickstart: 6, dashboard: 6,
	modem: 42, ppp: 42, vpn: 55, olsr: 65, system: 70,
	network: 120, status: 120,
	store: 140, services: 150, nas: 160,
	docker: 165, statistics: 166, control: 167
};

const ICONS = [
	[ /^admin\/store/, 'store' ], [ /quickstart|dashboard/, 'quickset' ], [ /status\/overview$/, 'home' ],
	[ /zte-pon/, 'fiber' ], [ /zte-fttr|zte-mesh|usteer/, 'mesh' ], [ /zte-iptv/, 'iptv' ],
	[ /zte-audit/, 'diag' ], [ /zte-sqm|eqos|turboacc/, 'queues' ],
	[ /fwupdate|attendedsysupgrade|owut/, 'upgrade' ], [ /zte-fwslot|diskman|partition/, 'partition' ],
	[ /zerotier/, 'zerotier' ], [ /wireguard/, 'wg' ],
	[ /wireless|wifi|channel/, 'wifi' ], [ /network\/network|interfaces/, 'iface' ], [ /switch|vlan/, 'sw' ], [ /bridge/, 'bridge' ],
	[ /arpbind/, 'arp' ], [ /dhcp/, 'dhcp' ], [ /ddns|cloudflared|dyndns/, 'ddns' ], [ /dns|smartdns|adguard|mosdns|unbound/, 'dns' ], [ /hosts/, 'hosts' ],
	[ /process|cpufreq|cpulimit|irqbalance|irq|ramfree/, 'cpu' ],
	[ /mwan|balanc/, 'lb' ], [ /olsr|syncdial/, 'routing' ], [ /route|bgp|ospf|frr/, 'routes' ],
	[ /firewall|nftables|iptables/, 'firewall' ], [ /diag|netdata|watch/, 'diag' ], [ /sqm|qos|nlbw|bandwidth/, 'queues' ],
	[ /adblock|adbyby|banip|blocky|parent|accesscontrol|appfilter/, 'block' ],
	[ /prism|flowproxy|ssr-plus|shadowsocksr|nikki|mihomo|\/daed?\b|vpn|ipsec|tailscale|passwall|openclash|shadow|clash|v2ray|xray|sing|homeproxy|softether|helloworld|n2n/, 'vpn' ],
	[ /lumen|acme|cert|repokeys/, 'cert' ], [ /radius|freeradius/, 'radius' ], [ /mpls/, 'mpls' ], [ /argon-config/, 'system' ],
	[ /autoreboot|reboot|poweroff|advanced-reboot/, 'reboot' ],
	[ /package|opkg|software|plugins/, 'software' ], [ /startup|services\/init/, 'startup' ], [ /cron|timed/, 'cron' ],
	[ /cifs|ksmbd|samba|nfs|share|vsftpd|ftp|minidlna|dlna|aria2|qbittorrent|transmission|syncthing|rclone|openlist/, 'share' ],
	[ /mounts|disk|lvm|raid|hd[-_]idle/, 'mounts' ], [ /led/, 'leds' ], [ /flash|backup/, 'backup' ],
	[ /admin$|password|sshkeys|dropbear/, 'admin' ], [ /acl|user/, 'user' ], [ /log|dmesg/, 'log' ],
	[ /realtime|statistic|graph|vnstat/, 'graph' ],
	[ /connection|conntrack/, 'conns' ], [ /upnp/, 'upnp' ], [ /docker|lxccm|lxc|container/, 'docker' ],
	[ /usb/, 'usb' ], [ /print|p910/, 'printer' ], [ /filetransfer|filemanager|filebrowser|file/, 'files' ], [ /ttyd|terminal/, 'terminal' ],
	[ /modem|lte|3g|qmi|sms/, 'modem' ], [ /uhttpd|nginx|web/, 'dns' ], [ /command/, 'cmd' ], [ /timewol|wol/, 'wol' ],
	[ /vlmcsd|lucky|frp|fogvdn/, 'service' ], [ /tools/, 'tools' ], [ /system\/system$/, 'system' ], [ /services\//, 'service' ], [ /nas\//, 'nas' ]
];

const icon = (path) => (ICONS.find((x) => x[0].test(path)) || [ 0, 'page' ])[1];
const title = (n) => tr(n.title);
const hidden = (p) => /^admin\/(logout|translations|ubus|menu|uci)/.test(p);

/* Safe ui.menu.getChildren helper with OpenWrt 19.07 fallback */
function kidsOf(n) {
	if (!n)
		return [];

	if (ui.menu?.getChildren)
		return ui.menu.getChildren(n);

	return Object.keys(n.children || {}).map((k) => {
		const c = n.children[k];

		return c && c.satisfied !== false && c.title ? Object.assign({}, c, { name: k }) : null;
	}).filter(Boolean).sort((a, b) => (a.order || 1000) - (b.order || 1000) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

function nodeAt(tree, path) {
	let n = tree;

	for (const s of path.split('/')) {
		n = n?.children?.[s];

		if (!n || n.satisfied === false)
			return null;
	}

	return n;
}

/* a native window is offered when the user may open one of the LuCI pages it replaces */
function allowed(tree, id) {
	const d = nat.defs[id], p = Object.keys(d?.pages || {});

	return !!d && (!d.need || d.need()) && (d.always || !p.length || p.some((x) => nodeAt(tree, x))) && (p.length && !d.always || !!nodeAt(tree, 'admin/network') || !!nodeAt(tree, 'admin/system'));
}

const native = (id) => ({
	id,
	path: '@' + id,
	title: tr(nat.defs[id].title),
	icon: nat.defs[id].icon,
	section: nat.defs[id].section || SECTIONS[id] || null,
	open: { kind: 'native', name: id }
});

function defaultSectionOf(prio) {
	if (prio < 10)
		return null;
	if (prio < 50)
		return 'Interfaces';
	if (prio < 70)
		return 'Network';
	if (prio < 135)
		return 'System';

	return 'Services';
}

/* LuCI pages that no native window covers: [ { path, node, cat } ] */
function rest(tree) {
	const out = [];

	if (!tree?.children?.admin)
		return out;

	kidsOf(tree.children.admin).forEach((cat) => {
		const base = 'admin/' + cat.name, kids = kidsOf(cat);

		if (hidden(base))
			return;

		if (!kids.length) {
			if (!nat.replaces(base))
				out.push({ path: base, node: cat, cat: cat.name });

			return;
		}

		kids.forEach((k) => {
			const path = base + '/' + k.name, tabs = kidsOf(k);

			if (path == 'admin/system/ttyd' || path == 'admin/services/ttyd')
				return;

			if (!nat.replaces(path) && !(path == 'admin/status/routesj' && allowed(tree, 'routes')))
				out.push({ path, node: k, cat: cat.name });
			else
				tabs.filter((t) =>
					!nat.replaces(path + '/' + t.name) ||
					path == 'admin/status/logs' && t.name != 'syslog' ||
					path == 'admin/system/admin' && !/^(password|dropbear|sshkeys)$/.test(t.name) ||
					path == 'admin/network/firewall' && t.name == 'custom'
				).forEach((t) => out.push({ path: path + '/' + t.name, node: t, cat: cat.name, raw: true }));
		});
	});

	/* Always expose LuCI System (Language & Style) under System submenu */
	if (!out.some((x) => x.path == 'admin/system/system') && nodeAt(tree, 'admin/system/system'))
		out.push({ path: 'admin/system/system', node: { title: 'Language & Style' }, cat: 'system', raw: true });

	return out;
}

function placeOf(r) {
	if (r.path in PLACE)
		return PLACE[r.path];

	if (/^admin\/services\/filebrowser/.test(r.path))
		return 70;

	return GROUP[r.cat];
}

function registerPlace(map) {
	if (map && typeof(map) == 'object')
		Object.assign(PLACE, map);
}

function registerSections(map) {
	if (map && typeof(map) == 'object')
		Object.assign(SECTIONS, map);
}

function registerMenu(entries) {
	if (!Array.isArray(entries) || !entries.length)
		return;

	const list = typeof(entries[0]) == 'number' ? [ entries ] : entries;

	list.forEach((item) => {
		if (!Array.isArray(item) || item.length < 2)
			return;

		const [ prio, spec, sec ] = item;

		if (typeof(spec) == 'string') {
			if (sec)
				SECTIONS[spec] = sec;
			if (!MENU.some((m) => m[1] === spec || (Array.isArray(m[1]) && m[1][2].includes(spec))))
				MENU.push([ prio, spec, sec || null ]);
		}
		else if (Array.isArray(spec)) {
			if (sec)
				SECTIONS['prio:' + prio] = sec;

			const prev = MENU.find((m) => Array.isArray(m[1]) && (m[1][0] === spec[0] || m[0] === prio));

			if (prev) {
				if (sec && !prev[2])
					prev[2] = sec;
				(spec[2] || []).forEach((id) => {
					if (!prev[1][2].includes(id))
						prev[1][2].push(id);
				});
			}
			else {
				MENU.push([ prio, [ spec[0], spec[1], (spec[2] || []).slice() ], sec || null ]);
			}
		}
	});

	MENU.sort((a, b) => a[0] - b[0]);
}

function registerIcons(pairs) {
	if (!Array.isArray(pairs) || !pairs.length)
		return;

	if (pairs.length == 2 && pairs[0] instanceof RegExp && typeof(pairs[1]) == 'string')
		ICONS.unshift(pairs);
	else
		ICONS.unshift(...pairs);
}

return baseclass.extend({
	__init__() {
		this.api = this;
	},

	icon,
	kids: kidsOf,
	registerPlace,
	registerMenu,
	registerIcons,
	registerSections,

	menu(tree, opts) {
		const out = [], groups = {}, seen = new Set();
		const addTop = (entry) => {
			if (entry.path) {
				if (seen.has(entry.path))
					return;

				seen.add(entry.path);
			}

			out.push(entry);
		};
		const addTo = (grp, entry) => {
			if (entry.path) {
				if (seen.has(entry.path))
					return;

				seen.add(entry.path);
			}

			grp.items.push(entry);
		};

		/* Ensure Quick Set is ALWAYS the #1 top-most entry just like real WinBox 3 & WinBox 4 */
		if (allowed(tree, 'quickset') || nat.defs.quickset) {
			const d = nat.defs.quickset;

			addTop({
				prio: 5, id: 'quickset', path: '@quickset',
				title: tr(d?.title || 'Quick Set'), icon: d?.icon || 'quickset',
				section: d?.section || SECTIONS.quickset || null,
				open: { kind: 'native', name: 'quickset' }
			});
		}
		else {
			const qsPath = nodeAt(tree, 'admin/quickstart') ? 'admin/quickstart' : nodeAt(tree, 'admin/dashboard') ? 'admin/dashboard' : null;

			addTop({
				prio: 5, id: 'quickset', path: qsPath || '@quickset',
				title: tr('Quick Set'), icon: 'quickset',
				section: SECTIONS.quickset || null,
				open: qsPath ? { kind: 'page', name: qsPath } : { kind: 'native', name: 'quickset' }
			});
		}

		/* Ensure Status is ALWAYS the #2 entry right underneath Quick Set */
		if (nat.defs.status) {
			const sd = nat.defs.status;

			addTop({
				prio: 7, id: 'status', path: '@status',
				title: tr(sd.title || 'Status'), icon: sd.icon || 'graph',
				section: sd.section || SECTIONS.status || null,
				open: { kind: 'native', name: 'status' }
			});
		}

		MENU.forEach(([ prio, e, sec ]) => {
			if (typeof(e) == 'string') {
				if (e != 'quickset' && e != 'status' && allowed(tree, e)) {
					const n = native(e);

					addTop(Object.assign({ prio }, n, sec && !n.section ? { section: sec } : null));
				}

				return;
			}

			const grp = groups[prio] || (groups[prio] = {
				prio,
				id: e[0].toLowerCase().replace(/\W+/g, ''),
				title: tr(e[0]),
				rawTitle: e[0],
				icon: e[1],
				section: sec || SECTIONS['prio:' + prio] || null,
				items: []
			}, out.push(groups[prio]), groups[prio]);

			e[2].filter((id) => allowed(tree, id)).map(native).forEach((n) => addTo(grp, n));
		});

		rest(tree).forEach((r) => {
			const p = r.path + (r.raw ? '?luci' : '');
			const entry = { path: p, title: title(r.node), icon: icon(r.path), section: SECTIONS[r.path] || null, open: { kind: 'page', name: p } };
			const place = placeOf(r);

			if (place != null) {
				if (groups[place])
					addTo(groups[place], entry);
				else
					addTop(Object.assign({ prio: place }, entry));
			}
			else if (r.path == 'admin/' + r.cat) {
				addTop(Object.assign({ prio: 169 }, entry));
			}
			else {
				const k = 'cat:' + r.cat, catNode = tree.children.admin.children[r.cat];

				groups[k] = groups[k] || (out.push({ prio: 169, title: catNode ? title(catNode) : tr(r.cat), icon: 'service', section: SECTIONS[k] || null, items: [] }), out[out.length - 1]);
				addTo(groups[k], entry);
			}
		});

		if (nodeAt(tree, 'admin/system/ttyd') || nodeAt(tree, 'admin/services/ttyd'))
			addTop({ prio: 125, id: 'terminal', path: '@terminal', title: tr('New Terminal'), icon: 'terminal', section: SECTIONS.terminal || null, open: { kind: 'native', name: 'terminal' } });

		/* Collapse self-named single-window groups (e.g. native PPP / IPv6 / Routing / Queues when no extra items were added) */
		const SELF_GROUPS = new Set([ 'ppp', 'ipv6', 'routing', 'queues' ]);
		const finalList = out.filter((e) => !e.items || e.items.length).map((e) => {
			if (e.items && e.items.length == 1 && SELF_GROUPS.has(e.id) && e.items[0].id == e.id) {
				const single = e.items[0];

				return Object.assign({ prio: e.prio }, single, { section: single.section || e.section || null });
			}

			return e;
		}).sort((a, b) => a.prio - b.prio);

		const autoSections = !!(opts?.sections ?? wb.settings.menuSections);
		const hasDefinedSections = finalList.some((e) => !!e.section);

		if (autoSections || hasDefinedSections) {
			finalList.forEach((e) => {
				const rawSec = e.section || (autoSections ? defaultSectionOf(e.prio) : null);

				e.section = rawSec ? tr(rawSec) : null;
			});
		}

		return finalList;
	},

	search(tree) {
		const out = [], seenPaths = new Set();
		const add = (path, ic, text, more) => {
			if (seenPaths.has(path))
				return;

			seenPaths.add(path);
			out.push({ path, icon: ic, text, find: (text + ' ' + (more || '') + ' ' + path).toLowerCase() });
		};

		if (allowed(tree, 'quickset') || nat.defs.quickset) {
			const d = nat.defs.quickset;

			add('@quickset', d?.icon || 'quickset', tr(d?.title || 'Quick Set'), 'Quick Set quickstart wizard setup');
		}
		else {
			const qsPath = nodeAt(tree, 'admin/quickstart') ? 'admin/quickstart' : nodeAt(tree, 'admin/dashboard') ? 'admin/dashboard' : '@quickset';

			add(qsPath, 'quickset', tr('Quick Set'), 'Quick Set quickstart wizard setup');
		}

		if (nat.defs.status) {
			const sd = nat.defs.status;

			add('@status', sd.icon || 'graph', tr(sd.title || 'Status'), 'Status overview system network ports dhcp leases wireless');
		}

		for (const id in nat.defs) {
			const d = nat.defs[id];

			if (!allowed(tree, id))
				continue;

			add('@' + id, d.icon, tr(d.title), d.title);

			if (d.tabs?.length > 1)
				d.tabs.forEach((t) => add('@' + id + '/' + t.id, d.icon, tr(d.title) + ' > ' + tr(t.title), d.title + ' ' + t.title));
		}

		if (nodeAt(tree, 'admin/system/ttyd') || nodeAt(tree, 'admin/services/ttyd'))
			add('@terminal', 'terminal', tr('New Terminal'), 'New Terminal ttyd ssh console');

		rest(tree).forEach((r) => {
			const catNode = tree.children.admin.children[r.cat], cat = catNode ? title(catNode) : '';
			const label = title(r.node), text = (!cat || r.node === catNode || label == cat ? '' : cat + ' > ') + label;

			add(r.path + (r.raw ? '?luci' : ''), icon(r.path), text, r.node.title);
			kidsOf(r.node).forEach((t) => add(r.path + '/' + t.name, icon(r.path), text + ' > ' + title(t), t.title));
		});

		return out;
	},

	terminal(tree) {
		return (nodeAt(tree, 'admin/services/ttyd') || nodeAt(tree, 'admin/system/ttyd')) ? '@terminal' : null;
	}
});
