#!/usr/bin/env node
// Build installable packages without the OpenWrt buildroot (all 7 modular packages):
//   dist/<pkg>_<ver>-r<rel>_all.ipk    opkg, OpenWrt 24.10 and older
//   dist/<pkg>-<ver>-r<rel>.apk        apk-tools 3, OpenWrt 25.12 and newer (unsigned)
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const mk = fs.readFileSync(path.join(root, 'Makefile'), 'utf8');
const get = (k) => {
	const m = new RegExp('^' + k + ':=(.*)$', 'm').exec(mk);

	if (!m)
		throw new Error(`Makefile is missing ${k}`);

	return m[1].trim();
};

const pkgTitle = (pkgName, fallback) => {
	const esc = pkgName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const block = new RegExp(`define Package\\/${esc}\\r?\\n([\\s\\S]*?)\\r?\\nendef`).exec(mk);
	const m = block && /^\s*TITLE:=(.*)$/m.exec(block[1]);

	return m ? m[1].trim() : fallback;
};

const version = get('PKG_VERSION') + '-r' + get('PKG_RELEASE');
const license = get('PKG_LICENSE');
/* Deterministic timestamp: SOURCE_DATE_EPOCH > HEAD commit time > current epoch */
function resolveMtime() {
	const envEpoch = process.env.SOURCE_DATE_EPOCH;

	if (envEpoch !== undefined && /^\d+$/.test(envEpoch.trim()))
		return Number(envEpoch.trim());

	try {
		const out = execFileSync('git', [ 'log', '-1', '--format=%ct' ], {
			cwd: root,
			encoding: 'utf8',
			stdio: [ 'ignore', 'pipe', 'ignore' ]
		}).trim();

		if (/^\d+$/.test(out))
			return Number(out);
	}
	catch {
		/* fall back to current time outside a git checkout */
	}

	return Math.floor(Date.now() / 1000);
}

const MTIME = resolveMtime();
/* Only system executable paths receive 0755; all web/static assets (incl. .png/.svg/.woff2 under www/) receive 0644 */
const isExec = (p) => /^(?:etc\/(?:uci-defaults|init\.d)|usr\/(?:libexec|s?bin)|s?bin)\//.test(p);

/* Pure POSIX sh snippet to rebuild /www/luci-static/resources/winbox/addons.json */
const ADDON_SYNC = [
	'd="/www/luci-static/resources/winbox/addons"',
	'out="/www/luci-static/resources/winbox/addons.json"',
	'if [ -d "$d" ]; then',
	'\tlist=""',
	'\tfor f in "$d"/*.js; do',
	'\t\t[ -f "$f" ] || continue',
	'\t\tn=$(basename "$f" .js)',
	'\t\tlist="${list:+${list},}\\"${n}\\""',
	'\tdone',
	'\tprintf \'[%s]\\n\' "$list" > "$out"',
	'else',
	'\trm -f "$out"',
	'fi'
].join('\n');

const ADDON_POSTINST = [
	'#!/bin/sh',
	'[ -n "${IPKG_INSTROOT}" ] && exit 0',
	ADDON_SYNC,
	'rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null',
	'[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true',
	'exit 0',
	''
].join('\n');

const ADDON_POSTRM = [
	'#!/bin/sh',
	'case "$1" in *upgrade*) exit 0 ;; esac',
	'[ -n "${IPKG_INSTROOT}" ] && exit 0',
	ADDON_SYNC,
	'rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/* 2>/dev/null',
	'[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true',
	'exit 0',
	''
].join('\n');

function extractScript(pkgName, kind, fallback = null) {
	const esc = pkgName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const m = new RegExp(`define Package\\/${esc}\\/${kind}\\r?\\n([\\s\\S]*?)\\r?\\nendef`).exec(mk);

	if (!m) {
		if (fallback !== null)
			return fallback;

		throw new Error(`Makefile is missing Package/${pkgName}/${kind}`);
	}

	return m[1].replace(/\r\n/g, '\n').replace(/\r/g, '').replace(/\$\$/g, '$') + '\n';
}

/* Source directory -> install path, matching OpenWrt luci.mk / Package/<name>/install */
const PACKAGES = [
	{
		name: get('PKG_NAME'),
		title: get('LUCI_TITLE'),
		depends: [ 'luci-base' ],
		source: 'feeds/luci/themes/luci-theme-winbox',
		required: true,
		map: [
			[ 'htdocs', 'www' ],
			[ 'ucode', 'usr/share/ucode/luci' ],
			[ 'root', '' ]
		],
		postinst: () => extractScript('luci-theme-winbox', 'postinst'),
		postrm: () => extractScript('luci-theme-winbox', 'postrm')
	},
	{
		name: 'luci-theme-winbox-legacy',
		title: pkgTitle('luci-theme-winbox-legacy', 'WinBox 3.43 Legacy dual-edition theme'),
		depends: [ 'luci-theme-winbox' ],
		source: 'feeds/luci/themes/luci-theme-winbox',
		baseDir: 'legacy',
		map: [
			[ 'legacy/htdocs', 'www' ],
			[ 'legacy/ucode', 'usr/share/ucode/luci' ],
			[ 'legacy/root', '' ]
		],
		postinst: () => extractScript('luci-theme-winbox-legacy', 'postinst'),
		postrm: () => extractScript('luci-theme-winbox-legacy', 'postrm')
	},
	{
		name: 'luci-theme-winbox-addon-istore',
		title: pkgTitle('luci-theme-winbox-addon-istore', 'WinBox Theme Addon - Native iStore / iStoreOS App Store'),
		depends: [ 'luci-theme-winbox' ],
		source: 'feeds/luci/themes/luci-theme-winbox',
		baseDir: 'addons/istore',
		addon: true,
		map: [
			[ 'addons/istore/htdocs', 'www' ],
			[ 'addons/istore/root', '' ]
		],
		postinst: () => extractScript('luci-theme-winbox-addon-istore', 'postinst', ADDON_POSTINST),
		postrm: () => extractScript('luci-theme-winbox-addon-istore', 'postrm', ADDON_POSTRM)
	},
	{
		name: 'luci-theme-winbox-addon-zwrt',
		title: pkgTitle('luci-theme-winbox-addon-zwrt', 'WinBox Theme Addon - Native ZWRT Suite'),
		depends: [ 'luci-theme-winbox' ],
		source: 'feeds/luci/themes/luci-theme-winbox',
		baseDir: 'addons/zwrt',
		addon: true,
		map: [
			[ 'addons/zwrt/htdocs', 'www' ],
			[ 'addons/zwrt/root', '' ]
		],
		postinst: () => extractScript('luci-theme-winbox-addon-zwrt', 'postinst', ADDON_POSTINST),
		postrm: () => extractScript('luci-theme-winbox-addon-zwrt', 'postrm', ADDON_POSTRM)
	},
	{
		name: 'luci-theme-winbox-addon-ponwrt',
		title: pkgTitle('luci-theme-winbox-addon-ponwrt', 'WinBox native addon for PonWrt (Airoha PON & IPTV)'),
		depends: [ 'luci-theme-winbox' ],
		source: 'feeds/luci/themes/luci-theme-winbox',
		baseDir: 'addons/ponwrt',
		addon: true,
		map: [
			[ 'addons/ponwrt/htdocs', 'www' ],
			[ 'addons/ponwrt/root', '' ]
		],
		postinst: () => extractScript('luci-theme-winbox-addon-ponwrt', 'postinst', ADDON_POSTINST),
		postrm: () => extractScript('luci-theme-winbox-addon-ponwrt', 'postrm', ADDON_POSTRM)
	},
	{
		name: 'luci-theme-winbox-addon-lede',
		title: pkgTitle('luci-theme-winbox-addon-lede', 'WinBox Theme Addon - Native LEDE & ImmortalWrt Plugins Suite'),
		depends: [ 'luci-theme-winbox' ],
		source: 'feeds/luci/themes/luci-theme-winbox',
		baseDir: 'addons/lede',
		addon: true,
		map: [
			[ 'addons/lede/htdocs', 'www' ],
			[ 'addons/lede/root', '' ]
		],
		postinst: () => extractScript('luci-theme-winbox-addon-lede', 'postinst', ADDON_POSTINST),
		postrm: () => extractScript('luci-theme-winbox-addon-lede', 'postrm', ADDON_POSTRM)
	},
	{
		name: 'luci-theme-winbox-addons',
		title: pkgTitle('luci-theme-winbox-addons', 'WinBox Theme Addons Bundle (iStore + ZWRT + PonWrt + LEDE)'),
		depends: [
			'luci-theme-winbox-addon-istore',
			'luci-theme-winbox-addon-zwrt',
			'luci-theme-winbox-addon-ponwrt',
			'luci-theme-winbox-addon-lede'
		],
		source: 'feeds/luci/themes/luci-theme-winbox',
		meta: true,
		requiresBuilt: [
			'luci-theme-winbox-addon-istore',
			'luci-theme-winbox-addon-zwrt',
			'luci-theme-winbox-addon-ponwrt',
			'luci-theme-winbox-addon-lede'
		],
		map: []
	}
];

function collectFiles(map) {
	const files = [];

	for (const [ src, dst ] of map) {
		const srcDir = path.join(root, src);

		if (!fs.existsSync(srcDir))
			continue;

		for (const f of fs.readdirSync(srcDir, { recursive: true, withFileTypes: true })) {
			if (!f.isFile())
				continue;

			const abs = path.join(f.parentPath ?? f.path, f.name);
			const rel = path.relative(srcDir, abs).replace(/\\/g, '/');
			const dstPath = dst ? path.posix.join(dst, rel) : rel;

			files.push({ name: dstPath, data: fs.readFileSync(abs), mode: isExec(dstPath) ? 0o755 : 0o644 });
		}
	}

	files.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

	return files;
}

function header(name, size, mode, type) {
	const h = Buffer.alloc(512);

	if (Buffer.byteLength(name) > 100) {
		const i = name.lastIndexOf('/', 154);

		h.write(name.slice(i + 1), 0, 100);
		h.write(name.slice(0, i), 345, 155);
	}
	else {
		h.write(name, 0, 100);
	}

	h.write(mode.toString(8).padStart(7, '0') + '\0', 100);
	h.write('0000000\0', 108);
	h.write('0000000\0', 116);
	h.write(size.toString(8).padStart(11, '0') + '\0', 124);
	h.write(MTIME.toString(8).padStart(11, '0') + '\0', 136);
	h.write('        ', 148);
	h.write(type, 156);
	h.write('ustar\0' + '00', 257);
	h.write('root', 265);
	h.write('root', 297);

	let sum = 0;

	for (const b of h)
		sum += b;

	h.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);

	return h;
}

function tar(list) {
	const out = [], dirs = new Set([ './' ]);

	out.push(header('./', 0, 0o755, '5'));

	for (const f of list) {
		const parts = f.name.split('/');

		for (let i = 1; i < parts.length; i++) {
			const d = './' + parts.slice(0, i).join('/') + '/';

			if (!dirs.has(d)) {
				dirs.add(d);
				out.push(header(d, 0, 0o755, '5'));
			}
		}

		out.push(header('./' + f.name, f.data.length, f.mode, '0'), f.data, Buffer.alloc((512 - f.data.length % 512) % 512));
	}

	out.push(Buffer.alloc(1024));

	return Buffer.concat(out);
}

const gz = (b) => {
	const out = zlib.gzipSync(b, { level: 9 });

	/* Normalize gzip header MTIME=0 and OS=Unix (3) so archives are deterministic across OSes */
	out.writeUInt32LE(0, 4);
	out[9] = 3;

	return out;
};
const text = (name, data, mode = 0o644) => ({ name, data: Buffer.from(data), mode });

function buildIpk(pkg, files, postinst, postrm) {
	const size = files.reduce((n, f) => n + f.data.length, 0);
	const control = `Package: ${pkg.name}
Version: ${version}
Depends: ${[ 'libc', ...pkg.depends ].join(', ')}
Source: ${pkg.source}
Section: luci
Architecture: all
Installed-Size: ${size}
License: ${license}
Description: ${pkg.title}
`;
	const controlFiles = [ text('control', control) ];

	if (postinst)
		controlFiles.push(text('postinst', postinst, 0o755));
	if (postrm)
		controlFiles.push(text('postrm', postrm, 0o755));

	return gz(tar([
		text('debian-binary', '2.0\n'),
		{ name: 'data.tar.gz', data: gz(tar(files)), mode: 0o644 },
		{ name: 'control.tar.gz', data: gz(tar(controlFiles)), mode: 0o644 }
	]));
}

/*
 * apk v3 package: an "ADB" database with the metadata followed by one data block per file, see
 * src/adb.h and src/apk_adb.h in apk-tools.
 */
class Adb {
	constructor() { this.parts = [ Buffer.alloc(8) ]; this.len = 8; this.cache = new Map(); }

	raw(buf, align) {
		const key = align + ':' + buf.toString('latin1');

		if (this.cache.has(key))
			return this.cache.get(key);

		const pad = (align - this.len % align) % align, at = this.len + pad;

		this.parts.push(Buffer.alloc(pad), buf);
		this.len = at + buf.length;
		this.cache.set(key, at);

		return at;
	}

	int(v) {
		if (v < 0x10000000)
			return (0x10000000 | v) >>> 0;

		const b = Buffer.alloc(4);

		b.writeUInt32LE(v);

		return (0x20000000 | this.raw(b, 4)) >>> 0;
	}

	blob(data) {
		const b = Buffer.from(data);

		if (!b.length)
			return 0;

		const n = b.length > 0xff ? 2 : 1, h = Buffer.alloc(n);

		n == 2 ? h.writeUInt16LE(b.length) : h.writeUInt8(b.length);

		return ((n == 2 ? 0x90000000 : 0x80000000) | this.raw(Buffer.concat([ h, b ]), n)) >>> 0;
	}

	vals(type, list) {
		let n = list.length;

		while (n && !list[n - 1])
			n--;

		if (!n)
			return 0;

		const b = Buffer.alloc(4 * (n + 1));

		b.writeUInt32LE(n + 1);
		list.slice(0, n).forEach((v, i) => b.writeUInt32LE(v ?? 0, 4 * (i + 1)));

		return (type | this.raw(b, 4)) >>> 0;
	}

	arr(list) { return this.vals(0xd0000000, list); }
	obj(fields) { const l = []; for (const k in fields) l[k - 1] = fields[k]; for (let i = 0; i < l.length; i++) l[i] = l[i] ?? 0; return this.vals(0xe0000000, l); }

	finish(rootObj) {
		const b = Buffer.concat(this.parts);

		b.writeUInt32LE(rootObj, 4);

		return b;
	}
}

function block(type, ...data) {
	const body = Buffer.concat(data), h = Buffer.alloc(4);

	h.writeUInt32LE(((type << 30) >>> 0) + 4 + body.length);

	return Buffer.concat([ h, body, Buffer.alloc((8 - (body.length + 4) % 8) % 8) ]);
}

function buildApk(pkg, files, postinst, postrm) {
	const db = new Adb();
	const cmp = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b));
	const dirs = {};

	for (const f of files) {
		const d = path.posix.dirname(f.name);

		(dirs[d] = dirs[d] || []).push(f);
	}

	const acl = (mode) => db.obj({ 1: db.int(mode), 2: db.blob('root'), 3: db.blob('root') });
	const order = Object.keys(dirs).sort(cmp).map((d) => [ d, dirs[d].sort((a, b) => cmp(a.name, b.name)) ]);
	const paths = db.arr(order.map(([ d, list ]) => db.obj({
		1: db.blob(d),
		2: acl(0o755),
		3: db.arr(list.map((f) => db.obj({
			1: db.blob(path.posix.basename(f.name)),
			2: acl(f.mode),
			3: db.int(f.data.length),
			4: db.int(MTIME),
			5: db.blob(crypto.createHash('sha256').update(f.data).digest())
		})))
	})));

	const size = files.reduce((n, f) => n + f.data.length, 0);
	const sortedDeps = [ ...pkg.depends ].sort(cmp);

	/* the unique id is the digest of the database with this field zeroed */
	const uid = Buffer.alloc(20), at = db.raw(Buffer.concat([ Buffer.from([ 20 ]), uid ]), 1);
	const info = db.obj({
		1: db.blob(pkg.name),
		2: db.blob(version),
		3: (0x80000000 | at) >>> 0,
		4: db.blob(pkg.title),
		5: db.blob('noarch'),
		6: db.blob(license),
		7: db.blob(pkg.name),
		11: db.int(MTIME),
		12: db.int(size),
		15: db.arr(sortedDeps.map((dep) => db.obj({ 1: db.blob(dep) })))
	});

	const scriptFields = {};

	if (postinst) {
		scriptFields[3] = db.blob(postinst);
		scriptFields[7] = db.blob(postinst);
	}
	if (postrm)
		scriptFields[5] = db.blob(postrm);

	const scripts = db.obj(scriptFields);
	const meta = db.finish(db.obj({ 1: info, 2: paths, 3: scripts }));

	crypto.createHash('sha256').update(meta).digest().copy(meta, at + 1, 0, 20);

	const out = [ Buffer.from('ADB.pckg', 'latin1'), block(0, meta) ];

	order.forEach(([ , list ], i) => list.forEach((f, j) => {
		const h = Buffer.alloc(8);

		h.writeUInt32LE(i + 1);
		h.writeUInt32LE(j + 1, 4);
		out.push(block(2, h, f.data));
	}));

	return Buffer.concat([ Buffer.from('ADBd', 'latin1'), zlib.deflateRawSync(Buffer.concat(out), { level: 9 }) ]);
}

const dist = path.join(root, 'dist');

fs.mkdirSync(dist, { recursive: true });

const built = new Map();
const skipped = [];

for (const pkg of PACKAGES) {
	if (pkg.meta) {
		const missing = (pkg.requiresBuilt || []).filter((dep) => !built.has(dep));

		if (missing.length) {
			skipped.push({ name: pkg.name, reason: `waiting for ${missing.join(', ')}` });
			continue;
		}
	}
	else if (pkg.baseDir && !fs.existsSync(path.join(root, pkg.baseDir))) {
		skipped.push({ name: pkg.name, reason: `${pkg.baseDir}/ not present` });
		continue;
	}

	const files = pkg.meta ? [] : collectFiles(pkg.map);

	if (!pkg.meta && !files.length) {
		if (pkg.required)
			throw new Error(`No files found for required package ${pkg.name}`);

		skipped.push({ name: pkg.name, reason: `${pkg.baseDir || pkg.name} has no files` });
		continue;
	}

	const postinst = pkg.postinst ? pkg.postinst() : null;
	const postrm = pkg.postrm ? pkg.postrm() : null;

	if (pkg.addon) {
		if (!postinst.includes(ADDON_SYNC) || !postrm.includes(ADDON_SYNC))
			throw new Error(`${pkg.name}: Makefile postinst/postrm is out of sync with ADDON_SYNC`);
	}

	const ipk = buildIpk(pkg, files, postinst, postrm);
	const apk = buildApk(pkg, files, postinst, postrm);

	fs.writeFileSync(path.join(dist, `${pkg.name}_${version}_all.ipk`), ipk);
	fs.writeFileSync(path.join(dist, `${pkg.name}-${version}.apk`), apk);

	built.set(pkg.name, {
		name: pkg.name,
		files: files.length,
		installed: files.reduce((n, f) => n + f.data.length, 0),
		ipk: ipk.length,
		apk: apk.length
	});
}

const fmtKiB = (bytes) => (bytes / 1024).toFixed(1) + ' KiB';
const rows = [ ...built.values() ];
const nameW = Math.max(18, ...rows.map((r) => r.name.length));
const verW = Math.max(7, version.length);
const hdr = `${'Package'.padEnd(nameW)}  ${'Version'.padEnd(verW)}  ${'Files'.padStart(5)}  ${'Installed'.padStart(10)}  ${'.ipk'.padStart(9)}  ${'.apk'.padStart(9)}`;
const sep = '-'.repeat(hdr.length);

console.log(hdr);
console.log(sep);

for (const r of rows) {
	console.log(
		`${r.name.padEnd(nameW)}  ${version.padEnd(verW)}  ${String(r.files).padStart(5)}  ${fmtKiB(r.installed).padStart(10)}  ${fmtKiB(r.ipk).padStart(9)}  ${fmtKiB(r.apk).padStart(9)}`
	);
}

console.log(sep);
console.log(`Built ${rows.length} package(s) (${rows.length * 2} archives) into dist/`);

if (skipped.length) {
	console.log('\nSkipped (companion source not present yet):');

	for (const s of skipped)
		console.log(`  - ${s.name} (${s.reason})`);
}
