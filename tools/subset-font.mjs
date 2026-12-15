#!/usr/bin/env node
// Subset a variable TrueType font (glyph ids are kept, unused outlines dropped) and wrap it as WOFF2.
// usage: node tools/subset-font.mjs in.ttf out.woff2
import fs from 'node:fs';
import zlib from 'node:zlib';

const [ , , src, dst ] = process.argv;
const b = fs.readFileSync(src), u16 = (o) => b.readUInt16BE(o), u32 = (o) => b.readUInt32BE(o), i16 = (o) => b.readInt16BE(o);
const T = {};

for (let i = 0, n = u16(4); i < n; i++) {
	const o = 12 + 16 * i;
	T[b.toString('latin1', o, o + 4)] = { off: u32(o + 8), len: u32(o + 12) };
}

const KEEP = [ [ 0x20, 0x7e ], [ 0xa0, 0x17f ], [ 0x192, 0x192 ], [ 0x218, 0x21b ], [ 0x2c6, 0x2dd ], [ 0x300, 0x304 ], [ 0x384, 0x3ce ], [ 0x400, 0x45f ], [ 0x490, 0x491 ],
	[ 0x1e80, 0x1e85 ], [ 0x1e9e, 0x1e9e ], [ 0x1ea0, 0x1ef9 ], [ 0x2000, 0x2044 ], [ 0x20ab, 0x20ac ], [ 0x2116, 0x2122 ], [ 0x2190, 0x2193 ], [ 0x2212, 0x2212 ], [ 0x2260, 0x2265 ], [ 0x2318, 0x2325 ], [ 0x25cf, 0x25cf ] ];
const want = (c) => KEEP.some(([ a, z ]) => c >= a && c <= z);
const keep = new Set([ 0 ]);

// cmap: format 4 and 12
for (let i = 0, c = T.cmap.off, n = u16(c + 2); i < n; i++) {
	const s = c + u32(c + 4 + 8 * i + 4), f = u16(s);

	if (f == 12) {
		for (let g = 0, ng = u32(s + 12); g < ng; g++) {
			const a = u32(s + 16 + 12 * g), z = u32(s + 20 + 12 * g), st = u32(s + 24 + 12 * g);
			for (let x = a; x <= z; x++) if (want(x)) keep.add(st + x - a);
		}
	}
	else if (f == 4) {
		const sc = u16(s + 6) / 2;
		for (let k = 0; k < sc; k++) {
			const end = u16(s + 14 + 2 * k), st = u16(s + 16 + 2 * sc + 2 * k), d = i16(s + 16 + 4 * sc + 2 * k), ro = s + 16 + 6 * sc + 2 * k, r = u16(ro);
			for (let x = st; x <= end && x < 0xffff; x++) if (want(x)) keep.add(r ? (u16(ro + r + 2 * (x - st)) + d) & 0xffff : (x + d) & 0xffff);
		}
	}
}

// single substitutions reachable through kept features
const FEAT = new Set([ 'tnum', 'ccmp', 'locl', 'case' ]);

if (T.GSUB) {
	const g = T.GSUB.off, fl = g + u16(g + 6), ll = g + u16(g + 8), lookups = new Set();
	for (let i = 0; i < u16(fl); i++) {
		const tag = b.toString('latin1', fl + 2 + 6 * i, fl + 6 + 6 * i), f = fl + u16(fl + 6 + 6 * i);
		if (tag == 'tnum') for (let k = 0; k < u16(f + 2); k++) lookups.add(u16(f + 4 + 2 * k));
	}
	const cov = (o) => { const r = []; if (u16(o) == 1) for (let i = 0; i < u16(o + 2); i++) r.push(u16(o + 4 + 2 * i)); else for (let i = 0; i < u16(o + 2); i++) for (let x = u16(o + 4 + 6 * i); x <= u16(o + 6 + 6 * i); x++) r.push(x); return r; };
	lookups.forEach((li) => {
		const l = ll + u16(ll + 2 + 2 * li); let type = u16(l);
		for (let i = 0; i < u16(l + 4); i++) {
			let s = l + u16(l + 6 + 2 * i), t = type;
			if (t == 7) { t = u16(s + 2); s += u32(s + 4); }
			if (t == 1) cov(s + u16(s + 2)).forEach((x, k) => { if (keep.has(x)) keep.add(u16(s) == 1 ? (x + i16(s + 4)) & 0xffff : u16(s + 6 + 2 * k)); });
		}
	});
}

// composite closure
const ng = u16(T.maxp.off + 4), long = u16(T.head.off + 50), loca = (i) => long ? u32(T.loca.off + 4 * i) : 2 * u16(T.loca.off + 2 * i);

for (const id of keep) {
	let o = T.glyf.off + loca(id);
	if (loca(id + 1) == loca(id) || i16(o) >= 0) continue;
	o += 10;
	for (;;) {
		const f = u16(o); keep.add(u16(o + 2)); o += 4 + (f & 1 ? 4 : 2) + (f & 8 ? 2 : f & 0x40 ? 4 : f & 0x80 ? 8 : 0);
		if (!(f & 0x20)) break;
	}
}

const out = {};

for (const k in T) out[k] = b.subarray(T[k].off, T[k].off + T[k].len);

// glyf + loca
const parts = [], nl = Buffer.alloc(4 * (ng + 1)); let pos = 0;
for (let i = 0; i < ng; i++) {
	nl.writeUInt32BE(pos, 4 * i);
	if (keep.has(i)) { const g = b.subarray(T.glyf.off + loca(i), T.glyf.off + loca(i + 1)), p = Buffer.alloc((g.length + 3) & ~3); g.copy(p); parts.push(p); pos += p.length; }
}
nl.writeUInt32BE(pos, 4 * ng);
out.glyf = Buffer.concat(parts); out.loca = nl;
out.head = Buffer.from(out.head); out.head.writeUInt16BE(1, 50);

// gvar
if (T.gvar) {
	const g = T.gvar.off, n = u16(g + 12), fl = u16(g + 14), arr = g + u32(g + 16), at = (i) => fl & 1 ? u32(g + 20 + 4 * i) : 2 * u16(g + 20 + 2 * i);
	const hd = Buffer.alloc(20), offs = Buffer.alloc(4 * (n + 1)), shared = b.subarray(g + u32(g + 8), g + u32(g + 8) + 2 * u16(g + 4) * u16(g + 6)), data = []; let p = 0;
	b.copy(hd, 0, g, g + 20);
	for (let i = 0; i < n; i++) { offs.writeUInt32BE(p, 4 * i); if (keep.has(i)) { const d = b.subarray(arr + at(i), arr + at(i + 1)), q = Buffer.alloc((d.length + 3) & ~3); d.copy(q); data.push(q); p += q.length; } }
	offs.writeUInt32BE(p, 4 * n);
	hd.writeUInt16BE(fl | 1, 14); hd.writeUInt32BE(20 + offs.length, 8); hd.writeUInt32BE(20 + offs.length + shared.length, 16);
	out.gvar = Buffer.concat([ hd, offs, shared, ...data ]);
}

for (const k of [ 'DSIG', 'FFTM', 'prep', 'gasp', 'GDEF_' ]) if (k != 'prep' && k != 'gasp') delete out[k];

// glyph names are not needed
const post = Buffer.from(out.post.subarray(0, 32)); post.writeUInt32BE(0x00030000, 0); out.post = post;

// WOFF2 container with null transforms
const KNOWN = 'cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG  sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill'.match(/.{4} ?/g).map((s) => s.slice(0, 4));
const b128 = (n) => { const r = [ n & 127 ]; while ((n = Math.floor(n / 128))) r.unshift((n & 127) | 128); return Buffer.from(r); };
const tags = Object.keys(out).sort().filter((t) => t != 'loca'); tags.splice(tags.indexOf('glyf') + 1, 0, 'loca');
const dir = [], body = []; let sfnt = 12 + 16 * tags.length;

for (const t of tags) {
	const k = KNOWN.indexOf(t), v = (t == 'glyf' || t == 'loca') ? 3 : 0;
	dir.push(Buffer.from([ (k < 0 ? 63 : k) | v << 6 ])); if (k < 0) dir.push(Buffer.from(t, 'latin1'));
	dir.push(b128(out[t].length)); body.push(out[t]); sfnt += (out[t].length + 3) & ~3;
}

const raw = Buffer.concat(body), z = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_FONT, [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 22, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } });
const d = Buffer.concat(dir), h = Buffer.alloc(48), total = (48 + d.length + z.length + 3) & ~3;
h.write('wOF2', 0, 'latin1'); h.writeUInt32BE(0x00010000, 4); h.writeUInt32BE(total, 8); h.writeUInt16BE(tags.length, 12); h.writeUInt32BE(sfnt, 16); h.writeUInt32BE(z.length, 20); h.writeUInt16BE(1, 24);
const f = Buffer.alloc(total); Buffer.concat([ h, d, z ]).copy(f);
fs.writeFileSync(dst, f);
console.log(dst, 'glyphs', keep.size + '/' + ng, 'size', f.length, Object.fromEntries(tags.map((t) => [ t, out[t].length ])));
