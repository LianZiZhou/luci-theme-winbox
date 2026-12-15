#!/usr/bin/env node
// Checks that need no router: scripts compile, references exist, all version numbers agree.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const errors = [];
const check = (ok, text) => { if (!ok) errors.push(text); };

const res = 'htdocs/luci-static/resources/';
const modules = fs.readdirSync(path.join(root, res + 'winbox')).filter((f) => f.endsWith('.js'));

for (const f of [ 'menu-winbox.js' ].concat(modules.map((m) => 'winbox/' + m))) {
	const src = read(res + f);

	/* LuCI wraps modules into a function, a plain syntax check would reject their top level return */
	try { new Function(src); } catch (e) { errors.push(f + ': ' + e.message); }

	for (const m of src.matchAll(/^'require winbox\.(\w+)/gm))
		check(modules.includes(m[1] + '.js'), f + ': unknown module winbox.' + m[1]);
}

const acl = 'root/usr/share/rpcd/acl.d/luci-theme-winbox.json';

try { JSON.parse(read(acl)); } catch (e) { errors.push(acl + ': ' + e.message); }

const version = /^PKG_VERSION:=(.*)$/m.exec(read('Makefile'))[1].trim();
const header = /const ver = '([^']*)'/.exec(read('ucode/template/themes/winbox/header.ut'))?.[1];

check(header == version, `header.ut says version ${header}, the Makefile says ${version}`);
check(read('CHANGELOG.md').split('\n').some((l) => l.startsWith('## ' + version)), `CHANGELOG.md has no section for ${version}`);

if (errors.length) {
	console.error(errors.join('\n'));
	process.exit(1);
}

console.log('%d modules, version %s: ok', modules.length, version);
