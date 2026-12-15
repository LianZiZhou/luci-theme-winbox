#!/usr/bin/env node
// Build installable packages without the OpenWrt buildroot:
//   dist/luci-theme-winbox_<ver>_all.ipk    opkg, OpenWrt 24.10 and older
//   dist/luci-theme-winbox-<ver>.apk        apk-tools 3, OpenWrt 25.12 and newer (unsigned)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const mk = fs.readFileSync(path.join(root, 'Makefile'), 'utf8');
const get = (k) => new RegExp('^' + k + ':=(.*)$', 'm').exec(mk)[1].trim();
const name = 'luci-theme-winbox', version = get('PKG_VERSION') + '-r' + get('PKG_RELEASE');
/* builds of the same commit are identical when SOURCE_DATE_EPOCH is set */
const MTIME = +process.env.SOURCE_DATE_EPOCH || Math.floor(Date.now() / 1000);

/* source directory -> install path, as luci.mk does it */
const MAP = [ [ 'htdocs', 'www' ], [ 'ucode', 'usr/share/ucode/luci' ], [ 'root', '' ] ];
const files = [];

for (const [ src, dst ] of MAP) {
	for (const f of fs.readdirSync(path.join(root, src), { recursive: true, withFileTypes: true })) {
		if (!f.isFile())
			continue;

		const abs = path.join(f.parentPath ?? f.path, f.name);
		const rel = path.relative(path.join(root, src), abs).replace(/\\/g, '/');

		files.push({ name: path.posix.join(dst, rel), data: fs.readFileSync(abs), mode: /uci-defaults\//.test(rel) ? 0o755 : 0o644 });
	}
}

files.sort((a, b) => a.name < b.name ? -1 : 1);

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

const gz = (b) => zlib.gzipSync(b, { level: 9 });
const text = (name, data, mode = 0o644) => ({ name, data: Buffer.from(data), mode });

const POSTINST = `#!/bin/sh
[ -n "\${IPKG_INSTROOT}" ] || {
	( . /etc/uci-defaults/30_luci-theme-winbox ) && rm -f /etc/uci-defaults/30_luci-theme-winbox
	rm -f /tmp/luci-indexcache.*
	rm -rf /tmp/luci-modulecache/
	/etc/init.d/rpcd reload 2>/dev/null
}
exit 0
`;
const POSTRM = /define Package\/luci-theme-winbox\/postrm\n([\s\S]*?)\nendef/.exec(mk)[1].replace(/\$\$/g, '$') + '\n';
const size = files.reduce((n, f) => n + f.data.length, 0);
const CONTROL = `Package: ${name}
Version: ${version}
Depends: libc, luci-base
Source: feeds/luci/themes/${name}
Section: luci
Architecture: all
Installed-Size: ${size}
License: ${get('PKG_LICENSE')}
Description: ${get('LUCI_TITLE')}
`;

const dist = path.join(root, 'dist');

fs.mkdirSync(dist, { recursive: true });

const ipk = gz(tar([
	text('debian-binary', '2.0\n'),
	{ name: 'data.tar.gz', data: gz(tar(files)), mode: 0o644 },
	{ name: 'control.tar.gz', data: gz(tar([ text('control', CONTROL), text('postinst', POSTINST, 0o755), text('postrm', POSTRM, 0o755) ])), mode: 0o644 }
]));

fs.writeFileSync(path.join(dist, `${name}_${version}_all.ipk`), ipk);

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

	finish(root) {
		const b = Buffer.concat(this.parts);

		b.writeUInt32LE(root, 4);

		return b;
	}
}

function block(type, ...data) {
	const body = Buffer.concat(data), h = Buffer.alloc(4);

	h.writeUInt32LE(((type << 30) >>> 0) + 4 + body.length);

	return Buffer.concat([ h, body, Buffer.alloc((8 - (body.length + 4) % 8) % 8) ]);
}

function apk() {
	const db = new Adb(), cmp = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)), dirs = {};

	files.forEach((f) => { const d = path.posix.dirname(f.name); (dirs[d] = dirs[d] || []).push(f); });

	const acl = (mode) => db.obj({ 1: db.int(mode), 2: db.blob('root'), 3: db.blob('root') });
	const order = Object.keys(dirs).sort(cmp).map((d) => [ d, dirs[d].sort((a, b) => cmp(a.name, b.name)) ]);
	const paths = db.arr(order.map(([ d, list ]) => db.obj({
		1: db.blob(d), 2: acl(0o755),
		3: db.arr(list.map((f) => db.obj({ 1: db.blob(path.posix.basename(f.name)), 2: acl(f.mode), 3: db.int(f.data.length), 4: db.int(MTIME), 5: db.blob(crypto.createHash('sha256').update(f.data).digest()) })))
	})));

	/* the unique id is the digest of the database with this field zeroed */
	const uid = Buffer.alloc(20), at = db.raw(Buffer.concat([ Buffer.from([ 20 ]), uid ]), 1);
	const info = db.obj({
		1: db.blob(name), 2: db.blob(version), 3: (0x80000000 | at) >>> 0, 4: db.blob(get('LUCI_TITLE')), 5: db.blob('noarch'), 6: db.blob(get('PKG_LICENSE')), 7: db.blob(name),
		11: db.int(MTIME), 12: db.int(size), 15: db.arr([ db.obj({ 1: db.blob('luci-base') }) ])
	});
	const scripts = db.obj({ 3: db.blob(POSTINST), 5: db.blob(POSTRM), 7: db.blob(POSTINST) });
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

const pkg = apk();

fs.writeFileSync(path.join(dist, `${name}-${version}.apk`), pkg);

console.log('%s %s: ipk %d KiB, apk %d KiB (%d files, %d KiB installed)', name, version, Math.round(ipk.length / 1024), Math.round(pkg.length / 1024), files.length, Math.round(size / 1024));
