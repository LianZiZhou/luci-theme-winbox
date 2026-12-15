#!/usr/bin/env node
// Checks that need no router: JS syntax (node --check), module references,
// rpcd ACL JSON files, Makefile maintainer scripts, and version sync.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const absPath = (rel) => path.join(root, rel);
const read = (rel) => fs.readFileSync(absPath(rel), 'utf8');
const exists = (rel) => fs.existsSync(absPath(rel));
const errors = [];
const check = (ok, text) => { if (!ok) errors.push(text); };

function walk(relDir, ext) {
	const dir = absPath(relDir);

	if (!fs.existsSync(dir))
		return [];

	const out = [];

	for (const entry of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
		if (!entry.isFile() || !entry.name.endsWith(ext))
			continue;

		const full = path.join(entry.parentPath ?? entry.path, entry.name);

		out.push(path.relative(root, full).replace(/\\/g, '/'));
	}

	out.sort();

	return out;
}

function listAddons() {
	const dir = absPath('addons');

	if (!fs.existsSync(dir))
		return [];

	return fs.readdirSync(dir, { withFileTypes: true })
		.filter((d) => d.isDirectory())
		.map((d) => d.name)
		.sort();
}

/* 1. Collect and syntax-check (node --check) ALL JS modules across core, legacy, and addons */
const coreWinboxDir = 'htdocs/luci-static/resources/winbox';
const legacyWinboxDir = 'legacy/htdocs/luci-static/resources/winbox';

const coreModules = new Set(
	exists(coreWinboxDir)
		? fs.readdirSync(absPath(coreWinboxDir)).filter((f) => f.endsWith('.js'))
		: []
);
const legacyModules = new Set(
	exists(legacyWinboxDir)
		? fs.readdirSync(absPath(legacyWinboxDir)).filter((f) => f.endsWith('.js'))
		: []
);

const addonNames = listAddons();
const addonModules = new Set();

for (const a of addonNames) {
	const dir = `addons/${a}/htdocs/luci-static/resources/winbox/addons`;

	if (exists(dir)) {
		for (const f of fs.readdirSync(absPath(dir))) {
			if (f.endsWith('.js'))
				addonModules.add(f);
		}
	}
}

const jsTargets = [
	...walk('htdocs/luci-static/resources', '.js').map((file) => ({ file, scope: 'core' })),
	...walk('legacy/htdocs', '.js').map((file) => ({ file, scope: 'legacy' })),
	...addonNames.flatMap((a) => walk(`addons/${a}/htdocs`, '.js').map((file) => ({ file, scope: `addon:${a}` })))
];

check(coreModules.size > 0, 'no core JS modules found in ' + coreWinboxDir);

for (const { file, scope } of jsTargets) {
	try {
		execFileSync(process.execPath, [ '--check', absPath(file) ], { encoding: 'utf8', stdio: 'pipe' });
	}
	catch (e) {
		const msg = (e.stderr || e.message || String(e)).trim();

		errors.push(`${file}: ${msg}`);
	}

	const src = read(file);

	for (const m of src.matchAll(/^'require winbox\.(\w+)(?:\.(\w+))?(?=['\s])/gm)) {
		if (m[1] === 'addons' && m[2]) {
			check(addonModules.has(m[2] + '.js'), `${file}: unknown addon module winbox.addons.${m[2]}`);
		}
		else if (!m[2]) {
			const ok = coreModules.has(m[1] + '.js') || (scope === 'legacy' && legacyModules.has(m[1] + '.js'));

			check(ok, `${file}: unknown module winbox.${m[1]}`);
		}
	}
}

/* 2. Validate ALL rpcd ACL JSON files (and menu.d JSON files if present) across core, legacy, and addons */
const aclDirs = [
	'root/usr/share/rpcd/acl.d',
	'legacy/root/usr/share/rpcd/acl.d',
	...addonNames.map((a) => `addons/${a}/root/usr/share/rpcd/acl.d`)
];
const menuDirs = [
	'root/usr/share/luci/menu.d',
	'legacy/root/usr/share/luci/menu.d',
	...addonNames.map((a) => `addons/${a}/root/usr/share/luci/menu.d`)
];

const aclFiles = aclDirs.flatMap((d) => walk(d, '.json'));
const menuFiles = menuDirs.flatMap((d) => walk(d, '.json'));

check(aclFiles.includes('root/usr/share/rpcd/acl.d/luci-theme-winbox.json'), 'missing core ACL file root/usr/share/rpcd/acl.d/luci-theme-winbox.json');

for (const file of [ ...aclFiles, ...menuFiles ]) {
	try {
		const parsed = JSON.parse(read(file));

		check(parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed), `${file}: root JSON value must be an object`);
	}
	catch (e) {
		errors.push(`${file}: ${e.message}`);
	}
}

/* 3. Validate version sync across Makefile, CHANGELOG.md, core headers, and (if present) legacy headers */
const mk = read('Makefile');
const version = /^PKG_VERSION:=(.*)$/m.exec(mk)?.[1]?.trim();

check(Boolean(version), 'Makefile is missing PKG_VERSION');

const headerChecks = [
	{
		file: 'ucode/template/themes/winbox/header.ut',
		re: /(?:const|let)\s+ver\s*=\s*['"]([^'"]*)['"]/,
		required: true
	},
	{
		file: 'root/usr/lib/lua/luci/view/themes/winbox/header.htm',
		re: /local\s+ver\s*=\s*['"]([^'"]*)['"]/,
		required: true
	},
	{
		file: 'legacy/ucode/template/themes/winbox-legacy/header.ut',
		re: /(?:const|let)\s+ver\s*=\s*['"]([^'"]*)['"]/,
		required: false
	},
	{
		file: 'legacy/root/usr/lib/lua/luci/view/themes/winbox-legacy/header.htm',
		re: /local\s+ver\s*=\s*['"]([^'"]*)['"]/,
		required: false
	}
];

let checkedHeaders = 0;

for (const h of headerChecks) {
	if (!exists(h.file)) {
		if (h.required)
			errors.push(`missing required header file ${h.file}`);

		continue;
	}

	checkedHeaders++;
	const found = h.re.exec(read(h.file))?.[1];

	check(found === version, `${h.file} says version ${found}, Makefile says ${version}`);
}

const changelogHasVersion = read('CHANGELOG.md')
	.split(/\r?\n/)
	.some((l) => l === '## ' + version || l.startsWith('## ' + version + ' '));

check(changelogHasVersion, `CHANGELOG.md has no section for ${version}`);

/* 4. Validate Makefile maintainer scripts (postinst / postrm) and check POSIX sh -n when sh is available */
function findSh() {
	if (process.platform !== 'win32')
		return 'sh';

	for (const candidate of [ 'C:\\Program Files\\Git\\bin\\sh.exe', 'C:\\Program Files\\Git\\usr\\bin\\sh.exe' ]) {
		if (fs.existsSync(candidate))
			return candidate;
	}

	return null;
}

const shBin = findSh();
const addonPkgs = [
	'luci-theme-winbox-addon-istore',
	'luci-theme-winbox-addon-zwrt',
	'luci-theme-winbox-addon-ponwrt',
	'luci-theme-winbox-addon-lede'
];
const scriptPkgs = [
	'luci-theme-winbox',
	'luci-theme-winbox-legacy',
	...addonPkgs
];
let checkedScripts = 0;

for (const a of addonNames)
	check(addonPkgs.includes(`luci-theme-winbox-addon-${a}`), `addons/${a}: missing from Makefile/check scriptPkgs`);

for (const pkg of scriptPkgs) {
	const esc = pkg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

	for (const kind of [ 'postinst', 'postrm' ]) {
		const m = new RegExp(`define Package\\/${esc}\\/${kind}\\r?\\n([\\s\\S]*?)\\r?\\nendef`).exec(mk);

		if (!m) {
			errors.push(`Makefile is missing Package/${pkg}/${kind}`);
			continue;
		}

		const body = m[1].replace(/\r\n/g, '\n').replace(/\r/g, '').replace(/\$\$/g, '$') + '\n';

		checkedScripts++;
		check(body.startsWith('#!/bin/sh\n'), `Package/${pkg}/${kind}: must start with #!/bin/sh`);
		check(/IPKG_INSTROOT/.test(body), `Package/${pkg}/${kind}: missing IPKG_INSTROOT guard`);

		if (kind === 'postrm')
			check(/case "\$1" in \*upgrade\*\) exit 0 ;; esac/.test(body), `Package/${pkg}/${kind}: missing upgrade guard`);

		if (pkg.startsWith('luci-theme-winbox-addon-')) {
			check(body.includes('/www/luci-static/resources/winbox/addons.json'), `Package/${pkg}/${kind}: missing addons.json sync`);
			check(body.includes('/etc/init.d/rpcd reload'), `Package/${pkg}/${kind}: missing rpcd reload`);
		}

		if (shBin) {
			try {
				execFileSync(shBin, [ '-n' ], { input: body, encoding: 'utf8', stdio: [ 'pipe', 'pipe', 'pipe' ] });
			}
			catch (e) {
				if (e.code !== 'ENOENT')
					errors.push(`Package/${pkg}/${kind} (sh -n): ${(e.stderr || e.message).trim()}`);
			}
		}
	}
}

/* 5. Validate Makefile meta-package DEPENDS, BuildPackage calls, and OpenWrt buildroot signature */
const metaBlock = /define Package\/luci-theme-winbox-addons\r?\n([\s\S]*?)\r?\nendef/.exec(mk);

check(Boolean(metaBlock), 'Makefile is missing Package/luci-theme-winbox-addons');

if (metaBlock) {
	const depsLine = /^\s*DEPENDS:=(.*)$/m.exec(metaBlock[1])?.[1] || '';

	for (const addonPkg of addonPkgs)
		check(depsLine.split(/\s+/).includes(`+${addonPkg}`), `Package/luci-theme-winbox-addons DEPENDS is missing +${addonPkg}`);
}

for (const pkg of [ 'luci-theme-winbox-legacy', ...addonPkgs, 'luci-theme-winbox-addons' ])
	check(mk.includes(`$(eval $(call BuildPackage,${pkg}))`), `Makefile is missing BuildPackage call for ${pkg}`);

check(mk.trimEnd().endsWith('# call BuildPackage - OpenWrt buildroot signature'), 'Makefile must end with # call BuildPackage - OpenWrt buildroot signature');

if (errors.length) {
	console.error(errors.join('\n'));
	process.exit(1);
}

const coreJsCount = jsTargets.filter((t) => t.scope === 'core').length;
const legacyJsCount = jsTargets.filter((t) => t.scope === 'legacy').length;
const addonJsCount = jsTargets.filter((t) => t.scope.startsWith('addon:')).length;

console.log(
	'%d core JS, %d legacy JS, %d addon JS, %d ACL JSON, %d headers, %d scripts, version %s: ok',
	coreJsCount, legacyJsCount, addonJsCount, aclFiles.length, checkedHeaders, checkedScripts, version
);
