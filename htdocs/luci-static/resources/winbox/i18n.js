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
	'PID', 'LED', 'TTL', 'IP', 'VPN', 'Docker', 'NAS', 'tcp', 'udp', 'icmp', 'icmpv6', 'arp', 'QR', 'Torch'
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
	const entry = {
		code: id,
		name: pack.name || prev?.name || id,
		nativeName: pack.nativeName || prev?.nativeName || pack.name || id,
		aliases: Array.from(new Set([ norm(id) ].concat(prev?.aliases || [], (pack.aliases || []).map(norm)))),
		strings: Object.assign({}, prev?.strings || {}, pack.strings || {}),
		custom: !!pack.custom
	};

	registry.set(id, entry);
	entry.aliases.forEach((a) => aliases.set(a, id));
}

/* Built-in English base */
register('en', { name: 'English', nativeName: 'English', aliases: [ 'en', 'en-us', 'en-gb' ], strings: {} });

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
const activeCode = (settingVal != 'auto' && resolveCode(settingVal)) || resolveCode(docLang) || resolveCode(navigator.language) || 'en';
const activePack = registry.get(activeCode) || registry.get('en');
const luciMatches = (settingVal == 'auto') || (resolveCode(docLang) == activeCode);

function tr(s) {
	if (s == null || s === '')
		return s ?? '';

	const key = String(s);

	if (activeCode == 'en')
		return key;

	if (key in activePack.strings)
		return activePack.strings[key];

	if (SAME.has(key))
		return key;

	if (luciMatches && typeof(_) == 'function')
		return _(key);

	return key;
}

function exportTemplate() {
	const keys = new Set();

	registry.forEach((p) => Object.keys(p.strings).forEach((k) => keys.add(k)));

	const strings = {};

	Array.from(keys).sort().forEach((k) => { strings[k] = activePack.strings[k] ?? k; });

	return {
		code: activeCode == 'en' ? 'xx' : activeCode,
		name: activeCode == 'en' ? 'My Language' : activePack.name,
		nativeName: activeCode == 'en' ? 'Native Name' : activePack.nativeName,
		aliases: activeCode == 'en' ? [ 'xx' ] : activePack.aliases,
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
	exportTemplate,
	importPack,
	removePack
};

if (typeof(window) != 'undefined') {
	window.WB = window.WB || {};
	window.WB.i18n = api;
}

return baseclass.extend(api);
