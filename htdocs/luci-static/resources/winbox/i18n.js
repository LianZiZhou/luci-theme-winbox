'use strict';
'require baseclass';
'require winbox.lang_zh_cn as zhCN';
'require winbox.lang_zh_tw as zhTW';
'require winbox.lang_fr as fr';
'require winbox.lang_es as es';
'require winbox.lang_ru as ru';

/*
 * Extensible multi-language i18n engine for luci-theme-winbox.
 *
 * Built-in locales: en, zh-CN, zh-TW, fr, es, ru.
 * Extension API (also exposed as wb.i18n and window.WB.i18n):
 *   register(code, { name, nativeName, aliases, strings })  - register or extend a locale
 *   locales()                                               - list registered locales
 *   locale()                                                - active resolved locale code
 *   setting()                                               - configured locale ('auto' or code)
 *   setLocale(code)                                         - switch locale and persist
 *   toLuciLang(code, installedLuciLangs)                    - map WinBox locale to OpenWrt LuCI uci lang
 *   fromLuciLang(luciCode)                                  - map OpenWrt LuCI uci lang to WinBox locale
 *   exportTemplate()                                        - export JSON template for translators
 *   importPack(obj)                                         - import & persist a custom JSON pack
 *   removePack(code)                                        - remove a custom imported pack
 *   tr(key)                                                 - translate a string
 */

const SETTINGS_KEY = 'winbox.settings';
const CUSTOM_KEY = 'winbox.i18n.custom';

/* Technical terms identical in all languages (never sent to LuCI fallback) */
const SAME = new Set([
	'CPU:', 'Ping', 'ARP', 'MTU', 'DHCP', 'IPv6', 'SLAAC', 'RA MTU', 'DUID', 'TFTP', 'CNAME', 'DNS', 'DNSSEC',
	'IPv4', 'DSCP', 'TCP SYN Cookies', 'NAT', 'SSH', 'VLAN ID', 'STP', 'IPv6 MTU', 'DHCP DUID', 'WireGuard',
	'SSID', 'Mesh ID', 'BSSID', 'WMM', 'WDS', 'VLAN', 'VLAN (802.1ad)', 'MACVLAN', 'VETH', 'PPP', 'CPU', 'NTP',
	'PID', 'LED', 'TTL', 'IP', 'VPN', 'Docker', 'NAS', 'tcp', 'udp', 'icmp', 'icmpv6', 'arp', 'QR', 'Torch', 'RoMON'
]);

const registry = new Map();
const aliases = new Map();

function norm(code) {
	return String(code || '').trim().toLowerCase().replace(/_/g, '-');
}

function register(code, pack) {
	if (!code || !pack)
		return;

	const id = String(code);
	const prev = registry.get(id);
	const merged = Object.assign({}, prev?.strings || {});
	const src = pack.strings || {};

	if (pack.fallback) {
		for (const k in src)
			if (Object.prototype.hasOwnProperty.call(src, k) && !(k in merged))
				merged[k] = src[k];
	}
	else {
		Object.assign(merged, src);
	}

	const entry = {
		code: id,
		name: pack.name || prev?.name || id,
		nativeName: pack.nativeName || prev?.nativeName || pack.name || id,
		aliases: Array.from(new Set([ norm(id) ].concat(prev?.aliases || [], (pack.aliases || []).map(norm)))),
		strings: merged,
		custom: pack.fallback ? !!prev?.custom : !!pack.custom
	};

	registry.set(id, entry);
	entry.aliases.forEach((a) => aliases.set(a, id));
}

/* English mappings for hardcoded Chinese/localized distro plugin titles (ZWRT / LEDE / ImmortalWrt) */
const EN_STRINGS = {
	'FTTR 全光组网': 'FTTR Optical Network',
	'概览与光纤拓扑': 'Overview & Fiber Topology',
	'从光猫准入与业务': 'Sub-ONT Provisioning',
	'光路遥测与诊断': 'Optical Telemetry',
	'Mesh 组网': 'Mesh Network',
	'网络拓扑': 'Network Topology',
	'无线与组网': 'Wireless & Mesh',
	'节点管理': 'Node Management',
	'高级设置': 'Advanced Settings',
	'IPTV 专网': 'IPTV Network',
	'NPU 行为审计': 'NPU Traffic Audit',
	'基本设置': 'Basic Settings',
	'配置文件': 'Profiles',
	'路由与地理库': 'Routing & GeoData',
	'访问控制': 'Access Control',
	'运行诊断': 'Diagnostics',
	'动态域名': 'Dynamic DNS',
	'SSL 证书': 'SSL Certificates',
	'反向代理': 'Reverse Proxy',
	'端口转发': 'Port Forwarding',
	'服务与维护': 'Service & Maintenance',
	'网络加速': 'Turbo ACC',
	'Turbo ACC 网络加速': 'Turbo ACC Acceleration',
	'定时重启': 'Scheduled Reboot',
	'释放内存': 'Free Memory',
	'IP/MAC 绑定': 'ARP Binding',
	'IP/MAC绑定': 'ARP Binding',
	'上网时间控制': 'Internet Time Control',
	'应用过滤': 'App Filter',
	'文件传输': 'File Transfer',
	'磁盘管理': 'Disk Management',
	'文件管理器': 'File Manager',
	'网络唤醒': 'Wake on LAN',
	'定时唤醒': 'Scheduled WoL',
	'KMS 服务器': 'KMS Server',
	'广告屏蔽大师 Plus+': 'Adbyby Plus+',
	'微信推送': 'WeChat Push',
	'解锁网易云灰色歌曲': 'Unblock NetEase Music',
	'CPU 性能优化调节': 'CPU Frequency',
	'CPU 限制': 'CPU Limit',
	'实时流量监测': 'Bandwidth Monitor',
	'网络存储': 'Network Shares',
	'挂载 SMB 网络共享': 'Mount SMB NetShare',
	'打印服务器': 'Print Server',
	'硬盘休眠': 'HDD Idle',
	'多线多拨': 'Multi-WAN Sync Dial',
	'负载均衡': 'Load Balancing',
	'内网穿透': 'FRP Tunnel',
	'端口映射': 'Port Mapping',
	'固件更新': 'Firmware Update',
	'固件槽位': 'Firmware Slots',
	'备份与刷写': 'Backup / Flash',
	'主题设置': 'Theme Settings',
	'Argon 主题设置': 'Argon Config',
	'Design 主题设置': 'Design Config',
	'PON 光猫': 'PON Access',
	'PON 光纤': 'PON Fiber',
	'PON 接入': 'PON Access',
	'iStore 商店': 'iStore',
	'软件中心': 'iStore',
	'快速设置': 'Quick Set'
};

/* Built-in English base */
register('en', { name: 'English', nativeName: 'English', aliases: [ 'en', 'en-us', 'en-gb' ], strings: EN_STRINGS });

/* Register built-in language packs */
[ zhCN, zhTW, fr, es, ru ].forEach((p) => {
	if (p && p.code)
		register(p.code, p);
});

/* Restore any user-imported custom language packs */
function loadCustom() {
	try {
		const raw = JSON.parse(localStorage.getItem(CUSTOM_KEY)) || {};

		for (const k in raw)
			if (raw[k] && raw[k].strings)
				register(k, Object.assign({ custom: true }, raw[k]));
	}
	catch (e) {}
}

loadCustom();

function resolveCode(raw) {
	const n = norm(raw);

	if (!n || n == 'auto')
		return null;

	if (aliases.has(n))
		return aliases.get(n);

	const base = n.split('-')[0];

	if (aliases.has(base))
		return aliases.get(base);

	return null;
}

function toLuciLang(wbCode, installedLuciLangs) {
	const low = String(wbCode || '').trim().toLowerCase().replace(/-/g, '_');

	if (!low || low == 'auto')
		return 'auto';

	if (low == 'en')
		return 'en';

	if (installedLuciLangs && typeof(installedLuciLangs) == 'object') {
		const avail = new Map();

		if (Array.isArray(installedLuciLangs)) {
			installedLuciLangs.forEach((k) => {
				const s = String(k || '').trim();

				if (s && s[0] != '.')
					avail.set(s.toLowerCase().replace(/-/g, '_'), s);
			});
		}
		else {
			for (const k in installedLuciLangs) {
				if (!Object.prototype.hasOwnProperty.call(installedLuciLangs, k) || !k || k[0] == '.')
					continue;

				if (installedLuciLangs[k] === false || installedLuciLangs[k] == null || installedLuciLangs[k] === '')
					continue;

				avail.set(k.trim().toLowerCase().replace(/-/g, '_'), k);
			}
		}

		if (avail.has(low))
			return avail.get(low);

		const base = low.split('_')[0];

		if (base && base != low && avail.has(base))
			return avail.get(base);

		const canon = resolveCode(wbCode);

		if (canon) {
			const canonLow = canon.toLowerCase().replace(/-/g, '_');

			if (avail.has(canonLow))
				return avail.get(canonLow);
		}

		return 'en';
	}

	return low;
}

function fromLuciLang(luciCode) {
	const n = norm(luciCode);

	if (!n || n == 'auto')
		return 'auto';

	return resolveCode(n) || 'auto';
}

function configuredSetting() {
	try {
		const s = JSON.parse(localStorage.getItem(SETTINGS_KEY));

		if (s && s.lang)
			return s.lang;
	}
	catch (e) {}

	return 'auto';
}

const docLang = document.documentElement.lang || '';
const settingVal = configuredSetting();
const docResolved = resolveCode(docLang);
const navResolved = resolveCode((typeof(navigator) != 'undefined' && ((navigator.languages && navigator.languages[0]) || navigator.language)) || '');
const activeCode = (settingVal != 'auto' && resolveCode(settingVal)) || docResolved || navResolved || 'en';
const getPack = () => registry.get(activeCode) || registry.get('en');
const luciMatches = (settingVal == 'auto') || (docResolved == activeCode);

function tr(s) {
	if (s == null || s === '')
		return s ?? '';

	const key = String(s), pack = getPack();

	if (key in pack.strings)
		return pack.strings[key];

	if (activeCode == 'en')
		return key;

	if (SAME.has(key))
		return key;

	if (luciMatches && typeof(_) == 'function')
		return _(key);

	return key;
}

function exportTemplate() {
	const keys = new Set();

	registry.forEach((p) => Object.keys(p.strings).forEach((k) => keys.add(k)));

	const strings = {}, pack = getPack();

	Array.from(keys).sort().forEach((k) => { strings[k] = pack.strings[k] ?? k; });

	return {
		code: activeCode == 'en' ? 'xx' : activeCode,
		name: activeCode == 'en' ? 'My Language' : pack.name,
		nativeName: activeCode == 'en' ? 'Native Name' : pack.nativeName,
		aliases: activeCode == 'en' ? [ 'xx' ] : pack.aliases,
		strings
	};
}

function importPack(pack) {
	if (!pack || typeof(pack) != 'object' || !pack.code || !pack.strings || typeof(pack.strings) != 'object')
		throw new Error('Invalid language pack JSON (requires code and strings)');

	const code = String(pack.code).trim();

	register(code, Object.assign({ custom: true }, pack));

	try {
		const cur = JSON.parse(localStorage.getItem(CUSTOM_KEY)) || {};

		cur[code] = { code, name: pack.name || code, nativeName: pack.nativeName || pack.name || code, aliases: pack.aliases || [ norm(code) ], strings: pack.strings };
		localStorage.setItem(CUSTOM_KEY, JSON.stringify(cur));
	}
	catch (e) {}

	return code;
}

function removePack(code) {
	try {
		const cur = JSON.parse(localStorage.getItem(CUSTOM_KEY)) || {};

		delete cur[code];
		localStorage.setItem(CUSTOM_KEY, JSON.stringify(cur));
	}
	catch (e) {}
}

const api = {
	tr,
	register,
	locales: () => Array.from(registry.values()).map((p) => ({ code: p.code, name: p.name, nativeName: p.nativeName, custom: p.custom })),
	locale: () => activeCode,
	setting: () => settingVal,
	toLuciLang,
	fromLuciLang,
	exportTemplate,
	importPack,
	removePack
};

if (typeof(window) != 'undefined') {
	window.WB = window.WB || {};
	window.WB.i18n = api;
}

return baseclass.extend(api);
