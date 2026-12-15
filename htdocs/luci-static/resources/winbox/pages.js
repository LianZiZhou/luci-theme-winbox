'use strict';
'require baseclass';
'require ui';
'require winbox.wb as wbm';
'require winbox.native as nm';

/*
 * The main menu. Native windows are arranged like WinBox 4 with collapsible section headers;
 * LuCI pages without a native window (mostly add-on packages) are sorted in next to them.
 */

const nat = nm.api, tr = wbm.api.tr;

/* entry: [ prio, section, window id | [ title, icon, window ids ] ] */
const MENU = [
	[ 10, 'Network', 'wifi' ], [ 20, 'Network', 'interfaces' ], [ 30, 'Network', 'wireguard' ], [ 40, 'Network', 'bridge' ],
	[ 60, 'Network', [ 'IP', 'ip', [ 'addresses', 'arp', 'dhcp', 'dns', 'dnsstatic', 'firewall', 'routes', 'services' ] ] ],
	[ 100, 'System', [ 'System', 'system', [ 'backup', 'clock', 'disks', 'health', 'history', 'identity', 'leds', 'logging', 'packages', 'password', 'processes', 'resources', 'scheduler', 'startup', 'sshkeys', 'reboot', 'shutdown' ] ] ],
	[ 120, 'System', 'files' ], [ 130, 'System', 'log' ],
	[ 140, 'System', [ 'Tools', 'tools', [ 'ping', 'traceroute', 'lookup', 'torch', 'sniffer', 'ipscan', 'wol', 'traffic' ] ] ]
];

/* LuCI page -> priority of a top level entry or group it belongs to */
const PLACE = {
	'admin/network/switch': 45, 'admin/network/mwan3': 62,
	'admin/services/ttyd': 150, 'admin/system/ttyd': 150, 'admin/status/realtime': 140, 'admin/status/iptables': 140, 'admin/status/nftables': 140, 'admin/status/channel_analysis': 140, 'admin/status/logs/dmesg': 140,
	'admin/network/sqm': 162, 'admin/network/qos': 162, 'admin/network/nlbw': 164, 'admin/services/nlbw': 164
};

const GROUP = { network: 140, system: 100, status: 140, vpn: [ 50, 'VPN', 'vpn', 'Network' ], modem: [ 46, 'Modem', 'modem', 'Network' ], services: [ 165, 'Services', 'service', 'Services' ], nas: [ 166, 'NAS', 'nas', 'Services' ], docker: [ 167, 'Docker', 'docker', 'Services' ], statistics: [ 168, 'Statistics', 'stats', 'Services' ] };

const ICONS = [
	[ /status\/overview$/, 'home' ], [ /wireless|wifi|channel/, 'wifi' ], [ /network\/network|interfaces/, 'iface' ], [ /switch|vlan/, 'sw' ], [ /bridge/, 'bridge' ],
	[ /dhcp/, 'dhcp' ], [ /ddns|cloudflared|dyndns/, 'ddns' ], [ /dns|smartdns|adguard|unbound/, 'dns' ], [ /hosts/, 'hosts' ], [ /mwan|balanc/, 'lb' ], [ /route|bgp|ospf|frr/, 'routes' ],
	[ /firewall|nftables|iptables|fw/, 'firewall' ], [ /diag|netdata|watch/, 'diag' ], [ /sqm|qos|nlbw|bandwidth/, 'queues' ], [ /wireguard/, 'wg' ],
	[ /adblock|banip|blocky|parent|accesscontrol/, 'block' ], [ /vpn|ipsec|tailscale|zerotier|passwall|openclash|shadow|clash|v2ray|xray|sing|homeproxy|softether/, 'vpn' ],
	[ /package|opkg|software/, 'software' ], [ /startup|services\/init/, 'startup' ], [ /cron|autoreboot|timed/, 'cron' ], [ /mounts|disk|lvm|raid|hd-idle/, 'mounts' ], [ /led/, 'leds' ],
	[ /attendedsysupgrade|owut/, 'upgrade' ], [ /flash|backup/, 'backup' ], [ /reboot|poweroff|advanced-reboot/, 'reboot' ], [ /admin$|password|sshkeys|dropbear/, 'admin' ], [ /acl|user/, 'user' ],
	[ /log|dmesg/, 'log' ], [ /process|cpufreq|irq/, 'cpu' ], [ /realtime|statistic|graph|vnstat/, 'graph' ], [ /connection|conntrack/, 'conns' ], [ /upnp/, 'upnp' ],
	[ /docker|lxc|container/, 'docker' ], [ /samba|ksmbd|nfs|share|ftp|minidlna|dlna/, 'share' ], [ /usb/, 'usb' ], [ /print|p910/, 'printer' ], [ /file/, 'files' ], [ /ttyd|terminal/, 'terminal' ],
	[ /modem|lte|3g|qmi|sms/, 'modem' ], [ /acme|cert/, 'cert' ], [ /uhttpd|nginx|web/, 'dns' ], [ /command/, 'cmd' ], [ /wol/, 'wol' ], [ /tools/, 'tools' ], [ /system\/system$/, 'system' ], [ /services\//, 'service' ], [ /nas\//, 'nas' ]
];

const icon = (path) => (ICONS.find((x) => x[0].test(path)) || [ 0, 'page' ])[1];
const title = (n) => tr(n.title);
const hidden = (p) => /^admin\/(logout|translations|ubus|menu|uci)/.test(p);

function nodeAt(tree, path) {
	let n = tree;

	path.split('/').forEach((s) => { n = n?.children?.[s]; });

	return n && n.satisfied !== false ? n : null;
}

/* a native window is offered when the user may open one of the LuCI pages it replaces */
function allowed(tree, id) {
	const d = nat.defs[id], p = Object.keys(d?.pages || {});

	return !!d && (!d.need || d.need()) && (d.always || !p.length || p.some((x) => nodeAt(tree, x))) && (p.length && !d.always || !!nodeAt(tree, 'admin/network') || !!nodeAt(tree, 'admin/system'));
}

const native = (id) => ({ path: '@' + id, title: tr(nat.defs[id].title), icon: nat.defs[id].icon });

/* LuCI pages that no native window covers: [ { path, node, cat } ] */
function rest(tree) {
	const out = [];

	if (!tree?.children?.admin)
		return out;

	ui.menu.getChildren(tree.children.admin).forEach((cat) => {
		const base = 'admin/' + cat.name, kids = ui.menu.getChildren(cat);

		if (hidden(base))
			return;

		if (!kids.length)
			return out.push({ path: base, node: cat, cat: cat.name });

		kids.forEach((k) => {
			const path = base + '/' + k.name, tabs = ui.menu.getChildren(k);

			if (!nat.replaces(path))
				out.push({ path, node: k, cat: cat.name });
			else
				tabs.filter((t) => !nat.replaces(path + '/' + t.name) || path == 'admin/status/logs' && t.name != 'syslog' || path == 'admin/system/admin' && !/^(password|dropbear|sshkeys)$/.test(t.name)).forEach((t) => out.push({ path: path + '/' + t.name, node: t, cat: cat.name, raw: true }));
		});
	});

	return out;
}

return baseclass.extend({
	icon,

	menu(tree) {
		const out = [], groups = {};

		MENU.forEach(([ prio, section, e ]) => {
			if (typeof(e) == 'string') {
				if (allowed(tree, e))
					out.push(Object.assign({ prio, section }, native(e)));

				return;
			}

			const items = e[2].filter((id) => allowed(tree, id)).map(native);

			out.push(groups[prio] = { prio, section, title: tr(e[0]), icon: e[1], items });
		});

		rest(tree).forEach((r) => {
			const entry = { path: r.path + (r.raw ? '?luci' : ''), title: title(r.node), icon: icon(r.path) }, place = PLACE[r.path] ?? GROUP[r.cat] ?? [ 169, null, 'service', 'Services' ];

			if (Array.isArray(place)) {
				const k = r.cat;

				groups[k] = groups[k] || (out.push({ prio: place[0], section: place[3] || 'Services', title: place[1] ? tr(place[1]) : title(tree.children.admin.children[k]), icon: place[2], items: [] }), out[out.length - 1]);
				groups[k].items.push(entry);
			}
			else if (groups[place]) {
				groups[place].items.push(entry);
			}
			else {
				const sec = place < 90 ? 'Network' : place < 160 ? 'System' : 'Services';

				out.push(Object.assign({ prio: place, section: sec }, entry));
			}
		});

		return out.filter((e) => !e.items || e.items.length).sort((a, b) => a.prio - b.prio);
	},

	search(tree) {
		const out = [], add = (path, ic, text, more) => out.push({ path, icon: ic, text, find: (text + ' ' + (more || '') + ' ' + path).toLowerCase() });

		for (const id in nat.defs) {
			const d = nat.defs[id];

			if (!allowed(tree, id))
				continue;

			add('@' + id, d.icon, tr(d.title), d.title);

			if (d.tabs?.length > 1)
				d.tabs.forEach((t) => add('@' + id + '/' + t.id, d.icon, tr(d.title) + ' > ' + tr(t.title), d.title + ' ' + t.title));
		}

		rest(tree).forEach((r) => {
			const cat = title(tree.children.admin.children[r.cat]), text = (r.node.title == cat ? '' : cat + ' > ') + title(r.node);

			add(r.path + (r.raw ? '?luci' : ''), icon(r.path), text, r.node.title);
			ui.menu.getChildren(r.node).forEach((t) => add(r.path + '/' + t.name, icon(r.path), text + ' > ' + title(t), t.title));
		});

		return out;
	},

	terminal(tree) {
		return [ 'admin/services/ttyd/ttyd', 'admin/system/ttyd/ttyd', 'admin/services/ttyd', 'admin/system/ttyd' ].find((p) => nodeAt(tree, p));
	}
});
