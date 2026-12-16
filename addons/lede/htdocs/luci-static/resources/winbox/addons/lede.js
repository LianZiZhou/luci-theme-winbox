'use strict';
'require baseclass';
'require rpc';
'require fs';
'require winbox.wb as wbm';
'require winbox.data as dm';
'require winbox.native as nm';
'require winbox.net as netm';
'require winbox.pages as pm';

/*
 * Native WinBox 4 Addon for LEDE & ImmortalWrt Popular Plugins (zero iframes for everyday workflows).
 * Auto-detects LEDE vs ImmortalWrt vs OpenWrt schemas at runtime, registers 6-language i18n,
 * and exposes each window only when its corresponding LuCI menu path exists on the router.
 */

const wb = wbm.api, data = dm.api, nat = nm.api, net = netm.api;
const tr = wb.tr, fmt = data.fmt, get = data.get, list = data.list, flag = net.flag, uniq = net.uniq;

const call = (object, method, params, expect) => rpc.declare({ object, method, params, expect, reject: true });
const optCall = (object, method, params, expect) => rpc.declare({ object, method, params, expect: expect || { '': {} }, reject: false });

/* ------------------------------------------------------------------- helpers */

const binCache = {};

async function findBin(...paths) {
	const key = paths.join('|');

	if (key in binCache)
		return binCache[key];

	for (const p of paths) {
		try {
			if (await fs.stat(p))
				return (binCache[key] = p);
		}
		catch (e) {}
	}

	return (binCache[key] = null);
}

async function safeExec(cmd, args) {
	if (!cmd)
		return { code: -1, stdout: '', stderr: '' };

	try {
		const r = await fs.exec(cmd, args || []);

		return { code: r?.code ?? 0, stdout: String(r?.stdout || ''), stderr: String(r?.stderr || '') };
	}
	catch (e) {
		return { code: -1, stdout: '', stderr: String(e?.message || e || '') };
	}
}

async function execJson(paths, args) {
	const cmd = Array.isArray(paths) ? await findBin(...paths) : paths;

	if (!cmd)
		return null;

	const r = await safeExec(cmd, args);
	const txt = r.stdout.trim();

	if (!txt || (txt[0] != '{' && txt[0] != '['))
		return null;

	try { return JSON.parse(txt); } catch (e) { return null; }
}

const ACT_LABELS = { start: 'Start', stop: 'Stop', restart: 'Restart', reload: 'Reload', rm: 'Remove', remove: 'Remove' };

async function svcAction(name, action, srcs) {
	let ok = false;

	try {
		await data.ubus.rcInit(name, action);
		ok = true;
	}
	catch (e) {
		const r = await safeExec('/etc/init.d/' + name, [ action ]);

		ok = r.code === 0;
		if (!ok)
			throw new Error((r.stderr || '').trim() || tr('Action failed'));
	}

	await data.sleep(450);

	const toRefresh = uniq([ 'rc', 'procs' ].concat(srcs || []));

	await data.refresh(...toRefresh).catch(() => {});
	nat.event(name + ': ' + tr(ACT_LABELS[action] || action), 'ok', null, 2000);

	return ok;
}

function uciReload(o, initSvc, action, refreshSrcs) {
	const obj = nat.uciObject(o);
	const origSave = obj.save, origRem = obj.remove;

	obj.save = async (...a) => {
		const r = await origSave(...a);

		if (initSvc) {
			const svcs = Array.isArray(initSvc) ? initSvc : [ initSvc ];

			for (const s of svcs)
				await data.ubus.rcInit(s, action || 'restart').catch(() => safeExec('/etc/init.d/' + s, [ action || 'restart' ]));
		}

		if (refreshSrcs?.length) {
			await data.sleep(350);
			await data.refresh(...refreshSrcs).catch(() => {});
		}

		return r;
	};

	if (origRem && initSvc) {
		obj.remove = async (...a) => {
			const r = await origRem(...a);
			const svcs = Array.isArray(initSvc) ? initSvc : [ initSvc ];

			for (const s of svcs)
				await data.ubus.rcInit(s, action || 'restart').catch(() => safeExec('/etc/init.d/' + s, [ action || 'restart' ]));

			if (refreshSrcs?.length) {
				await data.sleep(350);
				await data.refresh(...refreshSrcs).catch(() => {});
			}

			return r;
		};
	}

	return obj;
}

function svcRunning(rcName, procRe) {
	const rc = get('rc') || {};
	const names = Array.isArray(rcName) ? rcName : [ rcName ];

	for (const n of names)
		if (n && typeof(rc[n]?.running) == 'boolean')
			return rc[n].running;

	if (procRe)
		return (get('procs') || []).some((p) => procRe.test(String(p.COMMAND || '')));

	return false;
}

function kvRow(id, label, value, icon, icls, cls) {
	return {
		id, name: tr(label), cls: cls || '',
		v: {
			k: wb.legacy ? tr(label) : { t: tr(label), icon: icon || 'info', icls: icls || 'cyan' },
			v: value == null ? '' : typeof(value) == 'object' ? value : String(value)
		}
	};
}

const KV_COLS = [ { id: 'k', text: 'Parameter' }, { id: 'v', text: 'Value', max: 520 } ];

let ledeKvStyleDone = false;

function ensureLedeKvStyle() {
	if (ledeKvStyleDone || document.getElementById('wb-lede-kv-style'))
		return;

	ledeKvStyleDone = true;
	const css = [
		'html[data-legacy="true"] .wbl-kv-pane{flex:1 1 0;min-height:0;min-width:0;display:flex;background:#F0F0F0;color:#000000;font-family:Tahoma,"Microsoft Sans Serif",sans-serif;font-size:11px;overflow:hidden}',
		'html[data-legacy="true"] .wbl-kv-body{flex:1 1 0;min-width:0;overflow:auto;padding:10px 12px}',
		'html[data-legacy="true"] .wbl-kv-grid{display:grid;grid-template-columns:max-content minmax(140px,1fr);gap:4px 8px;align-items:center}',
		'html[data-legacy="true"] .wbl-kv-lbl{text-align:right;color:#000000;font-weight:400;font-size:11px;white-space:nowrap;user-select:none}',
		'html[data-legacy="true"] .wbl-kv-val{height:18px;line-height:16px;padding:0 5px;background:#F0F0F0;color:#000000;border:1px solid;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0;font-size:11px;font-weight:400;font-family:Tahoma,"Microsoft Sans Serif",sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;user-select:text}',
		'html[data-legacy="true"] .wbl-kv-val.ok{color:#006400}',
		'html[data-legacy="true"] .wbl-kv-side{flex:none;display:flex;flex-direction:column;gap:4px;padding:8px;border-left:1px solid #A0A0A0;box-shadow:inset 1px 0 0 #FFFFFF;overflow-y:auto}',
		'html[data-legacy="true"] .wbl-kv-side > .wbb{height:22px !important;min-height:22px !important;min-width:88px;padding:0 8px !important;border-radius:0 !important;font-weight:400 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;background:#F0F0F0 !important;color:#000000 !important;border:1px solid #A0A0A0 !important;box-shadow:inset 1px 1px 0 #FFFFFF,1px 1px 0 #FFFFFF !important;justify-content:center}',
		'html[data-legacy="true"] .wbl-kv-side > .wbb:hover{background:#E8E8E8 !important}',
		'html[data-legacy="true"] .wbl-kv-side > .wbb:active{background:#DCDCDC !important;box-shadow:inset 1px 1px 0 #808080 !important}',
		'html[data-legacy="true"] .wbl-kv-side > .wbb > .ic{display:none !important}'
	].join('\n');

	document.head.appendChild(E('style', { 'id': 'wb-lede-kv-style' }, [ css ]));
}

/* In Legacy Mode, render KV_COLS Overview/Settings tabs as genuine Win32 FieldPane status dialogs */
function kvTab(def) {
	if (!wb.legacy)
		return def;

	return Object.assign({}, def, {
		noSelectCol: true,
		noToolbar: true,
		legacyIcons: false,
		top({ table }) {
			ensureLedeKvStyle();
			table.el.hidden = true;

			const grid = E('div', { 'class': 'wbl-kv-grid' });
			const side = E('div', { 'class': 'wbl-kv-side', 'hidden': true });
			const pane = E('div', { 'class': 'wbl-kv-pane' }, [
				E('div', { 'class': 'wbl-kv-body' }, [ grid ]),
				side
			]);

			pane._grid = grid;
			pane._side = side;

			return pane;
		},
		onDraw({ topBar }) {
			if (!topBar?._grid)
				return;

			const rows = (def.rows ? def.rows() : []) || [];
			const okWords = new Set([ tr('running'), tr('Online'), tr('Enabled') ]);

			topBar._grid.replaceChildren(...[].concat(...rows.map((r) => {
				const rawK = r.v?.k;
				const rawV = r.v?.v;
				const kText = typeof(rawK) == 'object' ? (rawK?.t ?? '') : String(rawK ?? r.name ?? '');
				const vText = typeof(rawV) == 'object' ? (rawV?.t ?? '') : String(rawV ?? '');
				const isOk = okWords.has(vText);
				const openRow = def.open ? () => { const d = def.open(r); if (d) nat.openObject(d); } : null;
				const lbl = E('label', { 'class': 'wbl-kv-lbl' }, [ kText ? kText + ':' : '' ]);
				const val = E('div', { 'class': 'wbl-kv-val' + (isOk ? ' ok' : ''), 'title': vText }, [ vText ]);

				if (openRow) {
					lbl.addEventListener('dblclick', openRow);
					val.addEventListener('dblclick', openRow);
				}

				return [ lbl, val ];
			})));

			const acts = []
				.concat(def.actions ? def.actions([]) : [])
				.concat(def.config ? def.config() : [])
				.filter(Boolean);

			topBar._side.hidden = !acts.length;
			if (acts.length) {
				topBar._side.replaceChildren(...acts.map((a) => {
					const b = wb.btn({ text: tr(a.text), click: () => a.click?.() });

					if (a.enabled === false)
						b.disabled = true;

					return b;
				}));
			}
		}
	});
}

async function tailFile(paths, maxLines) {
	const listPaths = Array.isArray(paths) ? paths : [ paths ];

	for (const p of listPaths) {
		if (!p)
			continue;

		try {
			const raw = await fs.read(p);

			if (raw != null) {
				const l = String(raw).replace(/\r\n/g, '\n').split('\n');

				return l.slice(-(maxLines || 300)).join('\n');
			}
		}
		catch (e) {}
	}

	return '';
}

async function showLogDialog(title, loader, clearFn) {
	const pre = E('textarea', {
		'readonly': true, 'spellcheck': 'false', 'wrap': 'off',
		'style': 'width:calc(680 * var(--f));max-width:82vw;height:calc(380 * var(--f));max-height:65vh;font-family:var(--mono);font-size:calc(var(--fs) - 1px);resize:both;padding:8px'
	}, [ tr('Loading...') ]);

	const load = async () => {
		try {
			const txt = await loader();

			pre.value = txt && String(txt).trim() ? String(txt) : tr('No log entries');
			pre.scrollTop = pre.scrollHeight;
		}
		catch (e) {
			pre.value = tr('Action failed') + ': ' + nat.clean(e);
		}
	};

	const buttons = [
		{ text: tr('Refresh'), click: () => { pre.value = tr('Loading...'); load(); } },
		{ text: tr('Copy'), click: () => wb.copyText(pre.value).then(() => nat.event(tr('Copied to clipboard'), 'ok', null, 1800)) }
	];

	if (clearFn)
		buttons.push({ text: tr('Clear'), cls: 'red', click: async () => { try { await clearFn(); await load(); nat.event(tr('Log cleared'), 'ok', null, 1800); } catch (e) { nat.event(tr('Action failed') + ': ' + nat.clean(e), 'bad'); } } });

	buttons.push({ text: tr('Close'), cls: 'accent', value: true, focus: true });

	load();
	await wb.dialog({ title: tr(title), body: pre, buttons });
}

function openLuci(paths) {
	const listP = Array.isArray(paths) ? paths : [ paths ];
	const found = listP.find((p) => nat.hasPage(p)) || listP[0];

	if (found)
		nat.openPage(found + '?luci');
}

function openWebUI(port, path, ssl) {
	const proto = ssl ? 'https://' : 'http://';
	const host = location.hostname;
	const p = port ? ':' + String(port).replace(/^:/, '') : '';
	const suffix = path ? (path.startsWith('/') ? path : '/' + path) : '/';

	window.open(proto + host + p + suffix, '_blank', 'noopener');
}

const yn = (v) => tr(v ? 'yes' : 'no');
const onOff = (v) => tr(v ? 'Enabled' : 'Disabled');
const runText = (on) => wb.legacy ? tr(on ? 'running' : 'stopped') : { t: tr(on ? 'running' : 'stopped'), icon: on ? 'play' : 'stop', icls: on ? 'green' : 'fade' };

/* ---------------------------------------------------------------------- i18n */

const I18N = {
	'en': {
		'ZeroTier': 'ZeroTier', 'UPnP': 'UPnP', 'Dynamic DNS': 'Dynamic DNS', 'SQM QoS': 'SQM QoS',
		'Network Shares': 'Network Shares', 'CPU Frequency': 'CPU Frequency', 'ARP Binding': 'ARP Binding',
		'Scheduled Reboot': 'Scheduled Reboot', 'Free Memory': 'Free Memory', 'Turbo ACC': 'Turbo ACC',
		'OpenClash': 'OpenClash', 'Nikki': 'Nikki', 'PassWall': 'PassWall', 'HomeProxy': 'HomeProxy',
		'ShadowSocksR Plus+': 'ShadowSocksR Plus+', 'AdGuardHome': 'AdGuardHome', 'SmartDNS': 'SmartDNS',
		'MosDNS': 'MosDNS', 'FRP Tunnel': 'FRP Tunnel', 'Docker': 'Docker', 'Disks & Mounts': 'Disks & Mounts'
	},
	'zh-CN': {
		'ZeroTier': 'ZeroTier 内网穿透', 'UPnP': 'UPnP 端口映射', 'Dynamic DNS': '动态 DNS', 'SQM QoS': 'SQM 队列管理',
		'Network Shares': '网络共享', 'CPU Frequency': 'CPU 频率调节', 'ARP Binding': 'ARP 绑定',
		'Scheduled Reboot': '定时重启', 'Free Memory': '释放内存', 'Turbo ACC': 'Turbo ACC 网络加速',
		'OpenClash': 'OpenClash', 'Nikki': 'Nikki', 'PassWall': 'PassWall', 'HomeProxy': 'HomeProxy',
		'ShadowSocksR Plus+': 'ShadowSocksR Plus+', 'AdGuardHome': 'AdGuardHome', 'SmartDNS': 'SmartDNS',
		'MosDNS': 'MosDNS', 'FRP Tunnel': 'FRP 内网穿透', 'Docker': 'Docker 容器', 'Disks & Mounts': '磁盘与挂载',
		'Networks': '网络', 'Peers': '对等节点', 'Settings': '设置', 'Active Rules': '活动规则', 'ACL Rules': '访问控制规则',
		'Services': '服务', 'Queues': '队列', 'Live Stats': '实时统计', 'Shares': '共享目录', 'CPU Policies': 'CPU 策略',
		'ARP Bindings': 'ARP 绑定列表', 'Schedules': '计划任务', 'Proxy Groups': '策略组', 'Subscriptions': '订阅',
		'Status & Settings': '状态与设置', 'Overview': '概览', 'Nodes': '节点', 'Servers': '服务器',
		'Upstream Servers': '上游服务器', 'Overview & Stats': '概览与统计', 'Top Domains': '热门域名',
		'Proxy Rules': '代理规则', 'Containers': '容器', 'Images': '镜像', 'Volumes': '数据卷', 'Info': '信息',
		'Block Devices': '块设备', 'Mount Points': '挂载点', 'Swap': '交换分区',
		'Parameter': '参数', 'Value': '值', 'Edit Settings': '编辑设置', 'Open Full LuCI': '打开完整 LuCI 页面',
		'Open WebUI': '打开 Web 管理', 'Dashboard': '控制面板', 'View Log': '查看日志', 'Query Log': '查询日志',
		'Log cleared': '日志已清空', 'No log entries': '暂无日志', 'Clear': '清空', 'Refresh': '刷新',
		'Node ID': '节点 ID', 'Copy Node ID': '复制节点 ID', 'Network ID': '网络 ID', 'Auto NAT': '自动 NAT',
		'Allow Managed': '允许托管 IP', 'Allow Global': '允许公网路由', 'Allow Default': '允许默认路由', 'Allow DNS': '允许 DNS',
		'Config Path': '配置路径', 'Copy Config Path': '复制配置路径', 'Latency': '延迟', 'Paths': '路径', 'Role': '角色',
		'Schema': '配置模式', 'External Port': '外部端口', 'External Ports': '外部端口范围', 'Internal Address': '内部地址',
		'Internal Port': '内部端口', 'Internal Ports': '内部端口范围', 'Expires': '过期时间', 'Secure Mode': '安全模式',
		'Enable UPnP': '启用 UPnP', 'Enable NAT-PMP': '启用 NAT-PMP', 'IGDv1 Mode': 'IGDv1 兼容模式',
		'Download Limit': '下载限速', 'Upload Limit': '上传限速', 'STUN': 'STUN 探测', 'STUN Host': 'STUN 服务器', 'STUN Port': 'STUN 端口',
		'Domain / Lookup': '域名 / 检测主机', 'Registered IP': '已注册 IP', 'Last Update': '上次更新', 'Next Update': '下次更新',
		'Provider': '服务商', 'Lookup Host': '检测主机', 'IP Source': 'IP 来源', 'Check Interval': '检查间隔', 'Force Interval': '强制更新间隔',
		'Reload Service': '重载服务', 'Start All': '全部启动', 'Download (kbps)': '下载 (kbps)', 'Upload (kbps)': '上传 (kbps)',
		'Qdisc': '队列算法', 'Script': '队列脚本', 'Link Layer': '链路层', 'Overhead': '包开销', 'Handle': '句柄',
		'Sent': '已发送', 'Dropped': '已丢弃', 'Overlimits': '超限', 'Requeues': '重排队', 'Engine': '引擎',
		'Path': '路径', 'Read Only': '只读', 'Browseable': '可浏览', 'Guest OK': '允许访客', 'Users': '允许用户',
		'Create / Dir Mask': '创建 / 目录掩码', 'Create Mask': '文件掩码', 'Directory Mask': '目录掩码', 'Force Root': '强制 Root',
		'Workgroup': '工作组', 'Legacy Protocols': '允许旧版协议', 'Time Machine': '时间机器', 'macOS Support': 'macOS 兼容',
		'Policy': '策略', 'CPUs': 'CPU 核心', 'Current MHz': '当前频率', 'Governor': '调速策略', 'Min MHz': '最低频率', 'Max MHz': '最高频率',
		'Configured Governor': '已配置策略', 'Current Frequency': '当前频率', 'Hardware Range': '硬件范围',
		'Sampling Down Factor': '降频采样因子', 'Up Threshold': '升频阈值', 'Apply / Restart': '应用并重启', 'Reset Defaults': '恢复默认',
		'Import from ARP': '从 ARP 表导入', 'Week Day': '星期', 'Every Day': '每天', 'Monday': '周一', 'Tuesday': '周二',
		'Wednesday': '周三', 'Thursday': '周四', 'Friday': '周五', 'Saturday': '周六', 'Sunday': '周日',
		'Reboot Now': '立即重启', 'Edit Schedule': '编辑计划', 'Used Memory': '已用内存', 'Available Memory': '可用内存',
		'Buffers': '缓冲区', 'Cached': '页面缓存', 'Last Freed': '上次释放', 'Free Memory Now': '立即释放内存',
		'Memory freed': '已释放内存', 'Fast Path': '快速转发', 'Active Fast Path': '当前加速路径', 'HW Flow Offload': '硬件流卸载',
		'SW Flow Offload': '软件流卸载', 'Shortcut-FE': 'Shortcut-FE 加速', 'FullCone NAT': 'FullCone NAT',
		'TCP Congestion Control': 'TCP 拥塞控制', 'BBR Congestion Control': 'BBR 拥塞控制', 'DNS Caching': 'DNS 缓存加速',
		'DNS Cache Mode': 'DNS 缓存模式', 'Upstream DNS': '上游 DNS', 'Bridge Acceleration': '网桥加速', 'IPv6 Acceleration': 'IPv6 加速',
		'Group': '分组', 'Current Node': '当前节点', 'Candidates': '可选节点', 'Delay': '延迟', 'Select Node': '切换节点',
		'Mode: Rule': '模式：规则', 'Mode: Global': '模式：全局', 'Mode: Direct': '模式：直连', 'Flush Fake-IP': '清空 Fake-IP 缓存',
		'Fake-IP cache flushed': 'Fake-IP 缓存已清空', 'Mode switched': '运行模式已切换', 'Node switched': '节点已切换',
		'API Port': 'API 端口', 'Dashboard Secret': '控制面板密钥', 'Core Mode': '运行内核模式', 'Config File': '配置文件',
		'Transparent Proxy': '透明代理', 'Proxy Settings': '代理设置', 'Update Subscription': '更新订阅', 'Update Subscriptions': '更新订阅',
		'Subscription updated': '订阅已更新', 'Set Active Node': '设为活动节点', 'Set UDP Node': '设为 UDP 节点',
		'Set Main Node': '设为主节点', 'Main Node': '主节点', 'Main UDP Node': 'UDP 主节点', 'Routing Mode': '路由模式',
		'Proxy Mode': '代理模式', 'Test Connectivity': '连通性测试', 'Connectivity Test': '连通性测试',
		'Client (sing-box-c)': '客户端 (sing-box-c)', 'Server (sing-box-s)': '服务端 (sing-box-s)', 'IPv6 Support': 'IPv6 支持',
		'Set Active Server': '设为活动服务器', 'Disable Proxy': '关闭代理', 'Alias': '别名', 'Run Mode': '运行模式',
		'Active Server': '当前服务器', 'UDP Relay': 'UDP 转发', 'Redirect Mode': '重定向模式', 'WebUI Port': 'WebUI 端口',
		'Binary Path': '程序路径', 'Work Directory': '工作目录', 'Log File': '日志文件', 'Listen Port': '监听端口',
		'Auto Set Dnsmasq': '自动设置 Dnsmasq', 'Cache Size': '缓存大小', 'Speed Check Mode': '测速模式', 'Prefetch Domain': '域名预获取',
		'Serve Expired': '过期缓存服务', 'Dual-Stack Selection': '双栈优选', 'Flush Cache': '清空缓存', 'Cache flushed': '缓存已清空',
		'Total Queries': '总查询数', 'Cache Hits': '缓存命中', 'Hit Ratio': '命中率', 'Count': '次数', 'Domain': '域名',
		'Client Settings': '客户端设置', 'Server Settings': '服务端设置', 'Admin Dashboard': '管理面板',
		'Local Target': '本地目标', 'Remote / Domain': '远程端口 / 域名', 'Encrypt / Compress': '加密 / 压缩',
		'Server Address': '服务器地址', 'Server Port': '服务器端口', 'Bind Port': '绑定端口', 'Token': '认证令牌',
		'TLS': '启用 TLS', 'Local IP': '本地 IP', 'Local Port': '本地端口', 'Remote Port': '远程端口',
		'Custom Domains': '自定义域名', 'Subdomain': '子域名', 'Encryption': '加密传输', 'Compression': '压缩传输',
		'State': '状态', 'Ports': '端口映射', 'Image': '镜像', 'Image ID': '镜像 ID', 'Repository / Tag': '仓库 / 标签',
		'Created': '创建时间', 'Prune Stopped': '清理已停止容器', 'Prune Unused': '清理未使用镜像', 'Logs': '日志',
		'Driver': '驱动', 'Scope': '作用域', 'Subnet': '子网', 'Mountpoint': '挂载路径',
		'Backend': '后端', 'Engine Version': '引擎版本', 'Storage Driver': '存储驱动', 'Docker Root Dir': '数据根目录',
		'Filesystem': '文件系统', 'Model': '型号', 'UUID': 'UUID', 'Label': '卷标', 'Add Mount Point': '添加挂载点',
		'SMART Health': 'SMART 健康状态', 'Mount All': '全部挂载', 'Unmount': '卸载', 'Detect Fstab': '探测挂载表',
		'Open DiskMan LuCI': '打开 DiskMan 分区工具', 'Mount Points LuCI': '挂载点 LuCI', 'Target': '挂载目标',
		'Options': '挂载选项', 'FS Check': '启动时检查', 'Apply Swap': '启用交换分区', 'Not available': '不可用',
		'Restart Service': '重启服务', 'Online': '在线', 'Offline': '离线', 'Reachable': '可达', 'Unreachable': '不可达',
		'16 hex characters': '16 位十六进制字符', 'Additional Arguments': '附加参数', 'Admin Address': '管理监听地址',
		'Admin Password': '管理密码', 'Admin Port': '管理端口', 'Admin User': '管理用户名', 'Allow': '允许',
		'Allow Private IP': '允许私网 IP', 'Auto Update': '自动更新', 'Auto Update GeoData': '自动更新地理库',
		'Blacklist IP': '黑名单 IP', 'Bypass Mainland China': '绕过中国大陆', 'CA Certificates': 'CA 证书路径',
		'CPU Policy': 'CPU 调频策略', 'Check Unit': '检查时间单位', 'China Route': '中国大陆白名单',
		'Compatible (RFC 3489)': '兼容模式 (RFC 3489)', 'Connection Pool': '连接池', 'Cron': 'Cron 表达式',
		'DDNS Service': 'DDNS 服务', 'DDNS Settings': 'DDNS 设置', 'DNS Resolve Mode': 'DNS 解析模式',
		'Dashboard Address': '面板监听地址', 'Dashboard Password': '面板密码', 'Dashboard Port': '面板端口',
		'Dashboard User': '面板用户名', 'Date Format': '日期格式', 'Days': '天', 'Deny': '拒绝',
		'Disable NetBIOS': '禁用 NetBIOS', 'Dnsmasq Upstream': '作为 Dnsmasq 上游', 'Docker CLI is not installed': '未安装 Docker 命令行工具',
		'Egress ECN': '出站 ECN', 'Egress Qdisc Options': '出站队列选项',
		'Enable/Disable per network requires ImmortalWrt ZeroTier schema': '单网络启停需要 ImmortalWrt ZeroTier 配置格式',
		'Event Network': '触发事件网络', 'External Interface': '外部接口', 'FRP Proxy Rule': 'FRP 代理规则',
		'Fake-IP (Mixed)': 'Fake-IP (混合模式)', 'Fake-IP (Redir)': 'Fake-IP (Redir 模式)', 'Fake-IP (TUN)': 'Fake-IP (TUN 模式)',
		'Force AAAA SOA': '屏蔽 IPv6 (AAAA SOA)', 'Force Unit': '强制更新单位', 'GFW List': 'GFW 列表', 'Global': '全局代理',
		'Global section not found': '未找到全局配置节', 'HTTP Port': 'HTTP 端口', 'HTTPS': '启用 HTTPS', 'HTTPS Port': 'HTTPS 端口',
		'High Performance': '高性能模式', 'Hours': '小时', 'IP Address': 'IP 地址', 'Ignore DSCP on Ingress': '入站忽略 DSCP',
		'Ingress ECN': '入站 ECN', 'Ingress Qdisc Options': '入站队列选项', 'Internal Interface': '内部接口',
		'LAN Proxy': '代理局域网流量', 'Lazy Cache TTL': '乐观缓存 TTL', 'Log Directory': '日志目录', 'Log Level': '日志级别',
		'Log Lines': '日志行数', 'MediaTek HNAT': 'MediaTek HNAT 硬件加速', 'Minutes': '分钟', 'Mixed Port': '混合代理端口',
		'Netfilter Flow Offload': 'Netfilter 流卸载', 'Nikki Subscription': 'Nikki 订阅',
		'No unbound ARP entries found': '未找到未绑定的 ARP 条目', 'OpenClash Settings': 'OpenClash 设置',
		'OpenClash Subscription': 'OpenClash 订阅', 'PassWall Subscription': 'PassWall 订阅',
		'Per-rule toggle is only supported on LEDE frp schema': '单规则启停仅支持 LEDE frp 配置格式',
		'Prefer': '优先方式', 'Prefer IPv4': '优先 IPv4', 'Profile': '配置文件', 'Proxy Mainland China': '仅代理中国大陆',
		'Redir-Host': 'Redir-Host 模式', 'Redir-Host (Mixed)': 'Redir-Host (混合模式)', 'Redir-Host (TUN)': 'Redir-Host (TUN 模式)',
		'Redirect Port 53': '重定向 53 端口', 'Remote': '远程', 'Remove all stopped containers?': '确定清理所有已停止的容器吗？',
		'Remove all unused images?': '确定清理所有未使用的镜像吗？', 'Replace Dnsmasq on Port 53': '替换 Dnsmasq 接管 53 端口',
		'Return Home': '回国模式', 'Router Proxy': '代理本机流量', 'Run Directory': '运行目录', 'SOCKS': '启用 SOCKS',
		'SQM Queue': 'SQM 队列', 'Same as TCP': '与 TCP 相同', 'Scheduled Restart': '定时重启', 'Seconds': '秒',
		'Secret': '密钥', 'Server Enabled': '启用服务端', 'Share': '共享', 'Share Home Directories': '共享用户主目录',
		'Shortcut-FE (CM)': 'Shortcut-FE (连接管理)', 'Shortcut-FE (fast-classifier)': 'Shortcut-FE (快速分类器)',
		'SmartDNS Server': 'SmartDNS 上游服务器', 'Space-separated user names allowed to access this share': '允许访问此共享的用户名（空格分隔）',
		'Squash DSCP': '清除 DSCP 标记', 'Subscribe Convert': '订阅转换', 'TCP Mode': 'TCP 模式', 'TCP Node': 'TCP 节点',
		'TCP Proxy Mode': 'TCP 代理模式', 'Testing...': '正在测试...', 'Total': '总计', 'UDP Mode': 'UDP 模式',
		'UDP Node': 'UDP 节点', 'UDP Proxy Mode': 'UDP 代理模式', 'UPnP ACL Rule': 'UPnP 访问控制规则',
		'UPnP Settings': 'UPnP 设置', 'URL': '链接地址', 'Update URL': '自定义更新 URL', 'Use DNS Tunnel': '使用 DNS 隧道',
		'Use cURL': '使用 cURL', 'User-Agent': 'User-Agent', 'Username': '用户名', 'Web': '网页检测', 'WebUI': 'Web 管理界面',
		'ZeroTier Network': 'ZeroTier 网络', 'ZeroTier Settings': 'ZeroTier 设置', 'exited': '已退出', 'paused': '已暂停',
		'smartctl is not installed (install smartmontools)': '未安装 smartctl（请安装 smartmontools 软件包）'
	},
	'zh-TW': {
		'ZeroTier': 'ZeroTier 內網穿透', 'UPnP': 'UPnP 連接埠對應', 'Dynamic DNS': '動態 DNS', 'SQM QoS': 'SQM 佇列管理',
		'Network Shares': '網路共用', 'CPU Frequency': 'CPU 頻率調節', 'ARP Binding': 'ARP 繫結',
		'Scheduled Reboot': '排程重新啟動', 'Free Memory': '釋放記憶體', 'Turbo ACC': 'Turbo ACC 網路加速',
		'OpenClash': 'OpenClash', 'Nikki': 'Nikki', 'PassWall': 'PassWall', 'HomeProxy': 'HomeProxy',
		'ShadowSocksR Plus+': 'ShadowSocksR Plus+', 'AdGuardHome': 'AdGuardHome', 'SmartDNS': 'SmartDNS',
		'MosDNS': 'MosDNS', 'FRP Tunnel': 'FRP 內網穿透', 'Docker': 'Docker 容器', 'Disks & Mounts': '磁碟與掛載',
		'Networks': '網路', 'Peers': '對等節點', 'Settings': '設定', 'Active Rules': '使用中規則', 'ACL Rules': '存取控制規則',
		'Services': '服務', 'Queues': '佇列', 'Live Stats': '即時統計', 'Shares': '共用目錄', 'CPU Policies': 'CPU 原則',
		'ARP Bindings': 'ARP 繫結清單', 'Schedules': '排程任務', 'Proxy Groups': '原則群組', 'Subscriptions': '訂閱',
		'Status & Settings': '狀態與設定', 'Overview': '概覽', 'Nodes': '節點', 'Servers': '伺服器',
		'Upstream Servers': '上游伺服器', 'Overview & Stats': '概覽與統計', 'Top Domains': '熱門網域',
		'Proxy Rules': '代理規則', 'Containers': '容器', 'Images': '映像檔', 'Volumes': '資料卷', 'Info': '資訊',
		'Block Devices': '區塊裝置', 'Mount Points': '掛載點', 'Swap': '交換分割區',
		'Parameter': '參數', 'Value': '數值', 'Edit Settings': '編輯設定', 'Open Full LuCI': '開啟完整 LuCI 頁面',
		'Open WebUI': '開啟 Web 管理', 'Dashboard': '控制面板', 'View Log': '檢視記錄', 'Query Log': '查詢記錄',
		'Log cleared': '記錄已清除', 'No log entries': '無記錄項目', 'Clear': '清除', 'Refresh': '重新整理',
		'Node ID': '節點 ID', 'Copy Node ID': '複製節點 ID', 'Network ID': '網路 ID', 'Auto NAT': '自動 NAT',
		'Latency': '延遲', 'Paths': '路徑', 'Role': '角色', 'Schema': '設定模式',
		'External Port': '外部連接埠', 'Internal Address': '內部位址', 'Internal Port': '內部連接埠', 'Expires': '過期時間',
		'Domain / Lookup': '網域 / 查詢主機', 'Registered IP': '已註冊 IP', 'Last Update': '上次更新', 'Next Update': '下次更新',
		'Download (kbps)': '下載 (kbps)', 'Upload (kbps)': '上傳 (kbps)', 'Link Layer': '連結層', 'Overhead': '額外負荷',
		'Engine': '引擎', 'Path': '路徑', 'Read Only': '唯讀', 'Browseable': '可瀏覽', 'Guest OK': '允許訪客',
		'Policy': '原則', 'Current MHz': '目前頻率', 'Governor': '調節原則', 'Min MHz': '最低頻率', 'Max MHz': '最高頻率',
		'Import from ARP': '從 ARP 表匯入', 'Week Day': '星期', 'Every Day': '每天', 'Reboot Now': '立即重新啟動',
		'Used Memory': '已用記憶體', 'Available Memory': '可用記憶體', 'Buffers': '緩衝區', 'Cached': '快取',
		'Last Freed': '上次釋放', 'Free Memory Now': '立即釋放記憶體', 'Memory freed': '已釋放記憶體',
		'Fast Path': '快速轉送', 'Active Fast Path': '目前加速路徑', 'HW Flow Offload': '硬體串流卸載', 'SW Flow Offload': '軟體串流卸載',
		'FullCone NAT': 'FullCone NAT', 'TCP Congestion Control': 'TCP 壅塞控制', 'DNS Caching': 'DNS 快取加速',
		'Group': '群組', 'Current Node': '目前節點', 'Select Node': '切換節點', 'Mode: Rule': '模式：規則',
		'Mode: Global': '模式：全域', 'Mode: Direct': '模式：直連', 'Flush Fake-IP': '清除 Fake-IP 快取',
		'Update Subscription': '更新訂閱', 'Update Subscriptions': '更新訂閱', 'Set Active Node': '設為使用中節點',
		'Set Main Node': '設為主節點', 'Test Connectivity': '連線測試', 'Set Active Server': '設為使用中伺服器',
		'Disable Proxy': '停用代理', 'Flush Cache': '清除快取', 'Client Settings': '用戶端設定', 'Server Settings': '伺服器設定',
		'Admin Dashboard': '管理面板', 'Prune Stopped': '清理已停止容器', 'Prune Unused': '清理未使用映像檔', 'Logs': '記錄',
		'Filesystem': '檔案系統', 'Model': '型號', 'Add Mount Point': '新增掛載點', 'SMART Health': 'SMART 健康狀態',
		'Mount All': '全部掛載', 'Unmount': '卸載', 'Detect Fstab': '偵測掛載表', 'Open DiskMan LuCI': '開啟 DiskMan 分割工具',
		'Restart Service': '重新啟動服務', 'Online': '線上', 'Offline': '離線', 'Reachable': '可達', 'Unreachable': '無法連線',
		'Share': '共用', 'Allow': '允許', 'Deny': '拒絕', 'exited': '已結束', 'paused': '已暫停', 'Testing...': '測試中...',
		'Total': '總計', 'Same as TCP': '與 TCP 相同', 'Global': '全域', 'GFW List': 'GFW 清單', 'China Route': '中國大陸白名單',
		'Return Home': '回國模式', 'Bypass Mainland China': '繞過中國大陸', 'Proxy Mainland China': '僅代理中國大陸',
		'Seconds': '秒', 'Minutes': '分鐘', 'Hours': '小時', 'Days': '天', 'Remote': '遠端', 'Web': '網頁偵測'
	},
	'fr': {
		'Network Shares': 'Partages réseau', 'CPU Frequency': 'Fréquence CPU', 'ARP Binding': 'Liaison ARP',
		'Scheduled Reboot': 'Redémarrage planifié', 'Free Memory': 'Libérer la mémoire', 'Disks & Mounts': 'Disques et montages',
		'Networks': 'Réseaux', 'Peers': 'Pairs', 'Settings': 'Paramètres', 'Active Rules': 'Règles actives', 'ACL Rules': 'Règles ACL',
		'Queues': 'Files d\'attente', 'Live Stats': 'Statistiques en direct', 'Shares': 'Partages', 'CPU Policies': 'Politiques CPU',
		'ARP Bindings': 'Liaisons ARP', 'Schedules': 'Planifications', 'Proxy Groups': 'Groupes de proxy', 'Subscriptions': 'Abonnements',
		'Status & Settings': 'État et paramètres', 'Overview': 'Aperçu', 'Nodes': 'Nœuds', 'Servers': 'Serveurs',
		'Upstream Servers': 'Serveurs amont', 'Overview & Stats': 'Aperçu et stats', 'Top Domains': 'Domaines populaires',
		'Proxy Rules': 'Règles de proxy', 'Containers': 'Conteneurs', 'Images': 'Images', 'Volumes': 'Volumes', 'Info': 'Infos',
		'Block Devices': 'Périphériques bloc', 'Mount Points': 'Points de montage', 'Swap': 'Swap',
		'Parameter': 'Paramètre', 'Value': 'Valeur', 'Edit Settings': 'Modifier les paramètres', 'Open Full LuCI': 'Ouvrir LuCI complet',
		'Open WebUI': 'Ouvrir l\'interface Web', 'Dashboard': 'Tableau de bord', 'View Log': 'Voir le journal', 'Query Log': 'Journal des requêtes',
		'Log cleared': 'Journal effacé', 'No log entries': 'Aucune entrée de journal', 'Clear': 'Effacer', 'Refresh': 'Actualiser',
		'Free Memory Now': 'Libérer la mémoire maintenant', 'Memory freed': 'Mémoire libérée', 'Test Connectivity': 'Tester la connectivité',
		'Flush Cache': 'Vider le cache', 'Flush Fake-IP': 'Vider le cache Fake-IP', 'Mount All': 'Tout monter', 'Unmount': 'Démonter',
		'Prune Stopped': 'Purger les arrêtés', 'Prune Unused': 'Purger les inutilisées', 'Restart Service': 'Redémarrer le service',
		'Online': 'En ligne', 'Offline': 'Hors ligne', 'Reachable': 'Joignable', 'Unreachable': 'Injoignable',
		'Share': 'Partage', 'Allow': 'Autoriser', 'Deny': 'Refuser', 'exited': 'arrêté', 'paused': 'en pause', 'Testing...': 'Test en cours...',
		'Total': 'Total', 'Same as TCP': 'Identique à TCP', 'Seconds': 'Secondes', 'Minutes': 'Minutes', 'Hours': 'Heures', 'Days': 'Jours', 'Remote': 'Distant'
	},
	'es': {
		'Network Shares': 'Recursos compartidos', 'CPU Frequency': 'Frecuencia de CPU', 'ARP Binding': 'Enlace ARP',
		'Scheduled Reboot': 'Reinicio programado', 'Free Memory': 'Liberar memoria', 'Disks & Mounts': 'Discos y montajes',
		'Networks': 'Redes', 'Peers': 'Pares', 'Settings': 'Configuración', 'Active Rules': 'Reglas activas', 'ACL Rules': 'Reglas ACL',
		'Queues': 'Colas', 'Live Stats': 'Estadísticas en vivo', 'Shares': 'Compartidos', 'CPU Policies': 'Políticas de CPU',
		'ARP Bindings': 'Enlaces ARP', 'Schedules': 'Horarios', 'Proxy Groups': 'Grupos de proxy', 'Subscriptions': 'Suscripciones',
		'Status & Settings': 'Estado y configuración', 'Overview': 'Resumen', 'Nodes': 'Nodos', 'Servers': 'Servidores',
		'Upstream Servers': 'Servidores ascendentes', 'Overview & Stats': 'Resumen y estadísticas', 'Top Domains': 'Dominios principales',
		'Proxy Rules': 'Reglas de proxy', 'Containers': 'Contenedores', 'Images': 'Imágenes', 'Volumes': 'Volúmenes', 'Info': 'Información',
		'Block Devices': 'Dispositivos de bloque', 'Mount Points': 'Puntos de montaje', 'Swap': 'Intercambio',
		'Parameter': 'Parámetro', 'Value': 'Valor', 'Edit Settings': 'Editar configuración', 'Open Full LuCI': 'Abrir LuCI completo',
		'Open WebUI': 'Abrir interfaz web', 'Dashboard': 'Panel', 'View Log': 'Ver registro', 'Query Log': 'Registro de consultas',
		'Log cleared': 'Registro borrado', 'No log entries': 'Sin entradas de registro', 'Clear': 'Limpiar', 'Refresh': 'Actualizar',
		'Free Memory Now': 'Liberar memoria ahora', 'Memory freed': 'Memoria liberada', 'Test Connectivity': 'Probar conectividad',
		'Flush Cache': 'Vaciar caché', 'Flush Fake-IP': 'Vaciar caché Fake-IP', 'Mount All': 'Montar todo', 'Unmount': 'Desmontar',
		'Prune Stopped': 'Purgar detenidos', 'Prune Unused': 'Purgar sin usar', 'Restart Service': 'Reiniciar servicio',
		'Online': 'En línea', 'Offline': 'Desconectado', 'Reachable': 'Alcanzable', 'Unreachable': 'Inalcanzable',
		'Share': 'Recurso compartido', 'Allow': 'Permitir', 'Deny': 'Denegar', 'exited': 'detenido', 'paused': 'en pausa', 'Testing...': 'Probando...',
		'Total': 'Total', 'Same as TCP': 'Igual que TCP', 'Seconds': 'Segundos', 'Minutes': 'Minutos', 'Hours': 'Horas', 'Days': 'Días', 'Remote': 'Remoto'
	},
	'ru': {
		'Network Shares': 'Сетевые ресурсы', 'CPU Frequency': 'Частота ЦП', 'ARP Binding': 'Привязка ARP',
		'Scheduled Reboot': 'Перезагрузка по расписанию', 'Free Memory': 'Освободить память', 'Disks & Mounts': 'Диски и монтирование',
		'Networks': 'Сети', 'Peers': 'Пиры', 'Settings': 'Настройки', 'Active Rules': 'Активные правила', 'ACL Rules': 'Правила ACL',
		'Queues': 'Очереди', 'Live Stats': 'Статистика', 'Shares': 'Общие папки', 'CPU Policies': 'Политики ЦП',
		'ARP Bindings': 'Привязки ARP', 'Schedules': 'Расписания', 'Proxy Groups': 'Группы прокси', 'Subscriptions': 'Подписки',
		'Status & Settings': 'Статус и настройки', 'Overview': 'Обзор', 'Nodes': 'Узлы', 'Servers': 'Серверы',
		'Upstream Servers': 'Вышестоящие серверы', 'Overview & Stats': 'Обзор и статистика', 'Top Domains': 'Топ доменов',
		'Proxy Rules': 'Правила прокси', 'Containers': 'Контейнеры', 'Images': 'Образы', 'Volumes': 'Тома', 'Info': 'Сведения',
		'Block Devices': 'Блочные устройства', 'Mount Points': 'Точки монтирования', 'Swap': 'Подкачка',
		'Parameter': 'Параметр', 'Value': 'Значение', 'Edit Settings': 'Изменить настройки', 'Open Full LuCI': 'Открыть полный LuCI',
		'Open WebUI': 'Открыть веб-интерфейс', 'Dashboard': 'Панель управления', 'View Log': 'Просмотр журнала', 'Query Log': 'Журнал запросов',
		'Log cleared': 'Журнал очищен', 'No log entries': 'Нет записей журнала', 'Clear': 'Очистить', 'Refresh': 'Обновить',
		'Free Memory Now': 'Освободить память сейчас', 'Memory freed': 'Память освобождена', 'Test Connectivity': 'Проверить связь',
		'Flush Cache': 'Очистить кэш', 'Flush Fake-IP': 'Очистить кэш Fake-IP', 'Mount All': 'Смонтировать все', 'Unmount': 'Отмонтировать',
		'Prune Stopped': 'Удалить остановленные', 'Prune Unused': 'Удалить неиспользуемые', 'Restart Service': 'Перезапустить службу',
		'Online': 'В сети', 'Offline': 'Не в сети', 'Reachable': 'Доступен', 'Unreachable': 'Недоступен',
		'Share': 'Общая папка', 'Allow': 'Разрешить', 'Deny': 'Запретить', 'exited': 'остановлен', 'paused': 'приостановлен', 'Testing...': 'Проверка...',
		'Total': 'Всего', 'Same as TCP': 'Как TCP', 'Seconds': 'Секунды', 'Minutes': 'Минуты', 'Hours': 'Часы', 'Days': 'Дни', 'Remote': 'Удалённый'
	}
};

/* ================================================================ 1. ZeroTier */

const ZT_BINS = [ '/usr/bin/zerotier-cli', '/usr/sbin/zerotier-cli' ];

const ztSchema = () => (data.sections('zerotier', 'network').length > 0 || !!data.section('zerotier', 'global')) ? 'immortalwrt' : 'lede';
const ztGlobalSec = () => data.section('zerotier', 'global') || data.section('zerotier', 'sample_config') || data.sections('zerotier', 'zerotier')[0] || {};
const ztGlobalSid = () => ztGlobalSec()['.name'] || (ztSchema() == 'immortalwrt' ? 'global' : 'sample_config');

data.define('lede_zt_info', async () => {
	const j = await execJson(ZT_BINS, [ 'info', '-j' ]);

	if (j && typeof(j) == 'object')
		return j;

	const cmd = await findBin(...ZT_BINS);

	if (!cmd)
		return null;

	const r = await safeExec(cmd, [ 'info' ]);
	const m = /200\s+info\s+([0-9a-f]+)\s+(\S+)\s+(\S+)/i.exec(r.stdout);

	return m ? { address: m[1], version: m[2], online: /online/i.test(m[3]) } : null;
}, 5000);

data.define('lede_zt_nets', async () => {
	const j = await execJson(ZT_BINS, [ 'listnetworks', '-j' ]);

	return Array.isArray(j) ? j : [];
}, 4000);

data.define('lede_zt_peers', async () => {
	const j = await execJson(ZT_BINS, [ 'listpeers', '-j' ]);

	return Array.isArray(j) ? j : [];
}, 5000);

function ztNetworkObj(sid, preset) {
	if (ztSchema() == 'immortalwrt') {
		const s = data.section('zerotier', sid) || {};

		return uciReload({
			cfg: 'zerotier', type: 'network', sid, kind: 'ztnet', title: 'ZeroTier Network', icon: 'zerotier',
			name: s.id || sid || '', namer: (v) => v.id, preset: Object.assign({ '.on': true, allow_managed: true }, preset),
			toggle: { o: 'enabled', def: true },
			tabs: [ { title: 'General', fields: [
				{ id: 'id', label: 'Network ID', req: true, valid: (v) => /^[0-9a-f]{16}$/i.test(v) ? null : '16 hex characters', placeholder: '8056c2e21c000001' },
				{ id: 'allow_managed', label: 'Allow Managed', type: 'check', def: true },
				{ id: 'allow_global', label: 'Allow Global', type: 'check' },
				{ id: 'allow_default', label: 'Allow Default', type: 'check' },
				{ id: 'allow_dns', label: 'Allow DNS', type: 'check' },
				{ id: 'auto_nat', label: 'Auto NAT', type: 'check' }
			] } ]
		}, 'zerotier', 'restart', [ 'lede_zt_nets', 'lede_zt_info' ]);
	}

	/* LEDE schema: list join '<nwid>' on sample_config */
	const oldId = sid || '';

	return {
		kind: 'ztnet', title: 'ZeroTier Network', icon: 'zerotier', name: oldId, isNew: !oldId, src: [ 'uci:zerotier' ],
		read: () => ({ id: oldId || preset?.id || '' }),
		tabs: [ { title: 'General', fields: [
			{ id: 'id', label: 'Network ID', req: true, valid: (v) => /^[0-9a-f]{16}$/i.test(v) ? null : '16 hex characters', placeholder: '8056c2e21c000001' }
		] } ],
		save: async (v) => {
			const gsid = ztGlobalSid(), g = ztGlobalSec();
			const cur = list(g.join).filter((x) => x != oldId);

			if (!cur.includes(v.id))
				cur.push(v.id);

			await data.commit(tr(oldId ? 'change' : 'add') + ': ZeroTier ' + v.id, (tx) => {
				if (!g['.name'])
					tx.add('zerotier', 'zerotier', gsid, { enabled: '1', join: cur });
				else
					tx.set('zerotier', gsid, { join: cur });
			});
			await svcAction('zerotier', 'restart', [ 'lede_zt_nets', 'lede_zt_info' ]).catch(() => {});
		},
		remove: !oldId ? null : async () => {
			const gsid = ztGlobalSid(), g = ztGlobalSec();
			const cur = list(g.join).filter((x) => x != oldId);

			await data.commit(tr('remove') + ': ZeroTier ' + oldId, (tx) => tx.set('zerotier', gsid, { join: cur }));
			await svcAction('zerotier', 'restart', [ 'lede_zt_nets', 'lede_zt_info' ]).catch(() => {});
		}
	};
}

function ztSettingsObj() {
	const sch = ztSchema(), g = ztGlobalSec(), gsid = ztGlobalSid();
	const fields = [
		{ id: 'enabled', label: 'Enabled', type: 'check', def: false },
		{ id: 'port', label: 'Port', opt: true, valid: 'port', placeholder: '9993' }
	];

	if (sch == 'lede')
		fields.push({ id: 'nat', label: 'Auto NAT', type: 'check', def: false });

	fields.push(
		{ id: 'config_path', label: 'Config Path', opt: true, placeholder: '/etc/zerotier' },
		{ id: 'copy_config_path', label: 'Copy Config Path', type: 'check', show: (v) => !!v.config_path },
		{ id: 'secret', label: 'Secret', type: 'secret', opt: true }
	);

	return uciReload({
		cfg: 'zerotier', type: 'zerotier', sid: () => g['.name'] || null, make: () => gsid, virtual: {},
		kind: 'ztset', title: 'ZeroTier Settings', icon: 'zerotier', name: '', fixed: true, gone: () => false,
		path: '@zerotier/settings:1', src: [ 'lede_zt_info' ],
		tabs: [ { title: 'General', fields } ]
	}, 'zerotier', 'restart', [ 'lede_zt_info', 'lede_zt_nets' ]);
}

const zerotier = {
	id: 'zerotier', title: 'ZeroTier', icon: 'zerotier',
	pages: { 'admin/vpn/zerotier': 'networks', 'admin/services/zerotier': 'networks' },
	tabs: [
		{
			id: 'networks', title: 'Networks', src: [ 'uci:zerotier', 'lede_zt_nets', 'lede_zt_info' ], wait: [ 'uci:zerotier' ],
			cols: [
				{ id: 'f', text: '' }, { id: 'nwid', text: 'Network ID' }, { id: 'name', text: 'Name' },
				{ id: 'st', text: 'Status' }, { id: 'ip', text: 'IP Address' }, { id: 'dev', text: 'Interface' },
				{ id: 'mac', text: 'MAC Address' }, { id: 'br', text: 'Bridge' }
			],
			rows: () => {
				const sch = ztSchema(), live = get('lede_zt_nets') || [], liveMap = new Map();

				live.forEach((n) => liveMap.set(String(n.nwid || n.id || '').toLowerCase(), n));

				const rows = [], seen = new Set();

				if (sch == 'immortalwrt') {
					data.sections('zerotier', 'network').forEach((s) => {
						const id = String(s.id || '').toLowerCase(), l = liveMap.get(id), off = !nat.isOn(s.enabled, true);

						seen.add(id);
						rows.push({
							id: s['.name'], sid: s['.name'], nwid: s.id || '', name: l?.name || s.id || s['.name'], disabled: off,
							v: {
								f: flag((off ? 'X' : '') + (l?.status == 'OK' ? 'R' : '')),
								nwid: { t: s.id || '', icon: 'zerotier', icls: off ? 'fade' : l?.status == 'OK' ? 'green' : 'orange' },
								name: l?.name || '', st: l?.status || (off ? tr('Disabled') : ''),
								ip: list(l?.assignedAddresses).join(', '), dev: l?.portDeviceName || '',
								mac: l?.mac || '', br: l ? yn(l.bridge) : ''
							}
						});
					});
				}
				else {
					list(ztGlobalSec().join).forEach((nwid) => {
						const id = String(nwid).toLowerCase(), l = liveMap.get(id);

						seen.add(id);
						rows.push({
							id: nwid, sid: nwid, nwid, name: l?.name || nwid,
							v: {
								f: flag(l?.status == 'OK' ? 'R' : ''),
								nwid: { t: nwid, icon: 'zerotier', icls: l?.status == 'OK' ? 'green' : 'orange' },
								name: l?.name || '', st: l?.status || '',
								ip: list(l?.assignedAddresses).join(', '), dev: l?.portDeviceName || '',
								mac: l?.mac || '', br: l ? yn(l.bridge) : ''
							}
						});
					});
				}

				live.forEach((l) => {
					const id = String(l.nwid || l.id || '').toLowerCase();

					if (!id || seen.has(id))
						return;

					rows.push({
						id: 'dyn:' + id, fixed: true, nwid: id, name: l.name || id,
						v: {
							f: flag('D' + (l.status == 'OK' ? 'R' : '')),
							nwid: { t: id, icon: 'zerotier', icls: l.status == 'OK' ? 'cyan' : 'fade' },
							name: l.name || '', st: l.status || '', ip: list(l.assignedAddresses).join(', '),
							dev: l.portDeviceName || '', mac: l.mac || '', br: yn(l.bridge)
						}
					});
				});

				return rows;
			},
			add: () => ztNetworkObj(null),
			open: (r) => r.sid ? ztNetworkObj(r.sid) : null,
			canOpen: (r) => !!r.sid,
			toggle: (rows, on) => {
				if (ztSchema() != 'immortalwrt')
					return nat.event(tr('Enable/Disable per network requires ImmortalWrt ZeroTier schema'), 'warn');

				return nat.uci.toggle('zerotier', rows, on, { o: 'enabled', def: true }).then(() => svcAction('zerotier', 'restart', [ 'lede_zt_nets', 'lede_zt_info' ]));
			},
			remove: async (rows) => {
				if (ztSchema() == 'immortalwrt') {
					await nat.uci.remove('zerotier', rows);
				}
				else {
					const gsid = ztGlobalSid(), drop = new Set(rows.map((r) => r.nwid));
					const cur = list(ztGlobalSec().join).filter((x) => !drop.has(x));

					await data.commit(tr('remove') + ': ZeroTier ' + rows.map((r) => r.nwid).join(', '), (tx) => tx.set('zerotier', gsid, { join: cur }));
				}

				await svcAction('zerotier', 'restart', [ 'lede_zt_nets', 'lede_zt_info' ]).catch(() => {});
			},
			actions: () => [
				{ text: 'Start', click: () => nat.run(() => svcAction('zerotier', 'start', [ 'lede_zt_nets', 'lede_zt_info', 'lede_zt_peers' ])) },
				{ text: 'Stop', click: () => nat.run(() => svcAction('zerotier', 'stop', [ 'lede_zt_nets', 'lede_zt_info', 'lede_zt_peers' ])) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('zerotier', 'restart', [ 'lede_zt_nets', 'lede_zt_info', 'lede_zt_peers' ])) }
			],
			config: () => [
				{ text: 'Settings', config: true, click: () => nat.openObject(ztSettingsObj()) },
				{ text: 'Open Full LuCI', config: true, click: () => openLuci([ 'admin/vpn/zerotier', 'admin/services/zerotier' ]) }
			]
		},
		{
			id: 'peers', title: 'Peers', src: [ 'lede_zt_peers' ],
			cols: [
				{ id: 'addr', text: 'Address' }, { id: 'role', text: 'Role' }, { id: 'ver', text: 'Version' },
				{ id: 'lat', text: 'Latency', align: 'right' }, { id: 'paths', text: 'Paths', max: 420 }
			],
			rows: () => (get('lede_zt_peers') || []).map((p) => {
				const active = (p.paths || []).filter((x) => x.active && !x.expired);
				const plist = (active.length ? active : (p.paths || [])).map((x) => (x.preferred ? '* ' : '') + x.address).join(', ');

				return {
					id: p.address, name: p.address,
					v: {
						addr: { t: p.address || '', icon: 'host', icls: p.latency >= 0 ? 'green' : 'fade' },
						role: p.role || '', ver: p.version && p.version != '-1.-1.-1' ? p.version : '',
						lat: p.latency >= 0 ? p.latency + ' ms' : '', paths: plist
					}
				};
			})
		},
		kvTab({
			id: 'settings', title: 'Settings', src: [ 'uci:zerotier', 'lede_zt_info', 'rc' ], wait: [ 'uci:zerotier' ],
			cols: KV_COLS,
			rows: () => {
				const info = get('lede_zt_info'), g = ztGlobalSec(), sch = ztSchema();

				return [
					kvRow('node', 'Node ID', info?.address || tr('Not available'), 'zerotier', info?.online ? 'green' : 'fade'),
					kvRow('online', 'Status', info ? (info.online ? tr('Online') : tr('Offline')) : tr('stopped'), info?.online ? 'play' : 'stop', info?.online ? 'green' : 'fade'),
					kvRow('ver', 'Version', info?.version || '', 'info', 'cyan'),
					kvRow('schema', 'Schema', sch == 'immortalwrt' ? 'ImmortalWrt' : 'LEDE', 'list', 'cyan'),
					kvRow('en', 'Enabled', onOff(nat.isOn(g.enabled, false)), 'check', nat.isOn(g.enabled, false) ? 'green' : 'fade'),
					kvRow('port', 'Port', g.port || info?.config?.settings?.primaryPort || '9993', 'link', 'cyan'),
					sch == 'lede' ? kvRow('nat', 'Auto NAT', yn(nat.isOn(g.nat, false)), 'natout', 'cyan') : null,
					kvRow('cfg', 'Config Path', g.config_path || '/etc/zerotier', 'folder', 'cyan')
				].filter(Boolean);
			},
			open: () => ztSettingsObj(),
			actions: () => [
				{ text: 'Edit Settings', click: () => nat.openObject(ztSettingsObj()) },
				{ text: 'Copy Node ID', enabled: !!get('lede_zt_info')?.address, click: () => wb.copyText(get('lede_zt_info').address).then(() => nat.event(tr('Copied to clipboard'), 'ok', null, 1800)) },
				{ text: 'Start', click: () => nat.run(() => svcAction('zerotier', 'start', [ 'lede_zt_info', 'lede_zt_nets' ])) },
				{ text: 'Stop', click: () => nat.run(() => svcAction('zerotier', 'stop', [ 'lede_zt_info', 'lede_zt_nets' ])) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('zerotier', 'restart', [ 'lede_zt_info', 'lede_zt_nets' ])) }
			]
		})
	]
};

/* =================================================================== 2. UPnP */

const ubusUpnpStatus = optCall('luci.upnp', 'get_status', [], { rules: [] });
const ubusUpnpDelete = call('luci.upnp', 'delete_rule', [ 'token' ]);

data.define('lede_upnp_status', async () => {
	const r = await ubusUpnpStatus().catch(() => null);

	if (Array.isArray(r) || Array.isArray(r?.rules))
		return Array.isArray(r) ? r : r.rules;

	/* Fallback for older LEDE without luci.upnp ubus */
	const raw = await fs.read('/var/run/miniupnpd.leases').catch(() => '');

	if (!raw)
		return [];

	const now = Math.floor(Date.now() / 1000);

	return raw.split('\n').filter((l) => l.trim()).map((l, i) => {
		const p = l.split(':');

		if (p.length < 6)
			return null;

		const exp = +p[4] ? Math.max(0, +p[4] - now) : 0;

		return { num: i + 1, proto: p[0], extport: p[1], intaddr: p[2], intport: p[3], expires: exp, descr: p.slice(5).join(':') };
	}).filter(Boolean);
}, 4000);

function upnpAclObj(sid, preset) {
	const s = data.section('upnpd', sid) || {};

	return uciReload({
		cfg: 'upnpd', type: 'perm_rule', sid, kind: 'upnpacl', title: 'UPnP ACL Rule', icon: 'upnp',
		name: s.comment || s.int_addr || sid || '', namer: (v) => v.comment || v.int_addr,
		preset: Object.assign({ action: 'allow', ext_ports: '1024-65535', int_addr: '0.0.0.0/0', int_ports: '1024-65535' }, preset),
		tabs: [ { title: 'General', fields: [
			{ id: 'action', label: 'Action', type: 'combo', def: 'allow', keep: true, items: [ { value: 'allow', text: tr('Allow') }, { value: 'deny', text: tr('Deny') } ] },
			{ id: 'ext_ports', label: 'External Ports', req: true, valid: 'ports', placeholder: '1024-65535' },
			{ id: 'int_addr', label: 'Internal Address', req: true, valid: 'net4', placeholder: '192.168.1.0/24' },
			{ id: 'int_ports', label: 'Internal Ports', req: true, valid: 'ports', placeholder: '1024-65535' },
			{ id: 'comment', label: 'Comment', opt: true }
		] } ]
	}, 'miniupnpd', 'restart', [ 'lede_upnp_status' ]);
}

function upnpSettingsObj() {
	const sec = () => data.section('upnpd', 'config') || data.sections('upnpd', 'upnpd')[0];

	return uciReload({
		cfg: 'upnpd', type: 'upnpd', sid: () => sec()?.['.name'], make: () => 'config', virtual: {},
		kind: 'upnpset', title: 'UPnP Settings', icon: 'upnp', name: '', fixed: true, gone: () => false, path: '@upnp/settings:1',
		tabs: [
			{ title: 'General', fields: [
				{ id: 'enabled', label: 'Enabled', type: 'check', def: false },
				{ id: 'enable_upnp', label: 'Enable UPnP', type: 'check', def: true },
				{ id: 'enable_natpmp', label: 'Enable NAT-PMP', type: 'check', def: true },
				{ id: 'igdv1', label: 'IGDv1 Mode', type: 'check', def: false },
				{ id: 'secure_mode', label: 'Secure Mode', type: 'check', def: true },
				{ id: 'download', label: 'Download Limit', opt: true, valid: 'uint', post: 'kB/s' },
				{ id: 'upload', label: 'Upload Limit', opt: true, valid: 'uint', post: 'kB/s' },
				{ id: 'log_output', label: 'Log', type: 'check', def: false }
			] },
			{ title: 'Advanced', fields: [
				{ id: 'use_stun', label: 'STUN', type: 'check', def: false },
				{ id: 'stun_host', label: 'STUN Host', opt: true, show: (v) => v.use_stun },
				{ id: 'stun_port', label: 'STUN Port', opt: true, valid: 'port', show: (v) => v.use_stun },
				{ id: 'external_iface', label: 'External Interface', type: 'combo', custom: true, items: net.ifItems(true) },
				{ id: 'internal_iface', label: 'Internal Interface', type: 'combo', custom: true, items: net.ifItems(true) },
				{ id: 'port', label: 'Port', opt: true, valid: 'port', placeholder: '5000' }
			] }
		]
	}, 'miniupnpd', 'restart', [ 'lede_upnp_status' ]);
}

const upnp = {
	id: 'upnp', title: 'UPnP', icon: 'upnp', pages: { 'admin/services/upnp': 'rules' },
	tabs: [
		{
			id: 'rules', title: 'Active Rules', src: [ 'lede_upnp_status', 'uci:upnpd', 'hints' ], wait: [ 'uci:upnpd' ],
			cols: [
				{ id: 'proto', text: 'Protocol' }, { id: 'ext', text: 'External Port', align: 'right' },
				{ id: 'ip', text: 'Internal Address' }, { id: 'intp', text: 'Internal Port', align: 'right' },
				{ id: 'host', text: 'Host' }, { id: 'desc', text: 'Description', max: 320 }, { id: 'exp', text: 'Expires', align: 'right' }
			],
			rows: () => (get('lede_upnp_status') || []).map((r, i) => ({
				id: [ r.num ?? i, r.proto, r.extport, r.intaddr, r.intport ].join('|'),
				num: r.num ?? (i + 1), name: (r.proto || '') + ':' + r.extport,
				v: {
					proto: { t: String(r.proto || '').toUpperCase(), icon: 'natin', icls: 'cyan' },
					ext: String(r.extport ?? ''), ip: r.intaddr || '', intp: String(r.intport ?? ''),
					host: r.host_hint || data.hostName(r.intaddr) || '', desc: r.descr || '',
					exp: r.expires > 0 ? fmt.time(r.expires) : ''
				}
			})),
			remove: async (rows) => {
				/* delete highest index first so remaining indices stay stable */
				for (const r of rows.slice().sort((a, b) => (+b.num || 0) - (+a.num || 0)))
					await ubusUpnpDelete(r.num);

				await data.refresh('lede_upnp_status');
			},
			actions: () => [
				{ text: 'Start', click: () => nat.run(() => svcAction('miniupnpd', 'start', [ 'lede_upnp_status' ])) },
				{ text: 'Stop', click: () => nat.run(() => svcAction('miniupnpd', 'stop', [ 'lede_upnp_status' ])) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('miniupnpd', 'restart', [ 'lede_upnp_status' ])) }
			],
			config: () => [
				{ text: 'Settings', config: true, click: () => nat.openObject(upnpSettingsObj()) },
				{ text: 'Open Full LuCI', config: true, click: () => openLuci('admin/services/upnp') }
			]
		},
		{
			id: 'acl', title: 'ACL Rules', src: [ 'uci:upnpd' ],
			cols: [
				{ id: 'act', text: 'Action' }, { id: 'ext', text: 'External Ports' },
				{ id: 'ip', text: 'Internal Address' }, { id: 'intp', text: 'Internal Ports' }, { id: 'cm', text: 'Comment' }
			],
			rows: () => data.sections('upnpd', 'perm_rule').map((s) => ({
				id: s['.name'], sid: s['.name'], name: s.comment || s.int_addr || s['.name'], comment: s.comment,
				v: {
					act: { t: tr(s.action == 'deny' ? 'Deny' : 'Allow'), icon: s.action == 'deny' ? 'ban' : 'check', icls: s.action == 'deny' ? 'red' : 'green' },
					ext: s.ext_ports || '', ip: s.int_addr || '', intp: s.int_ports || '', cm: s.comment || ''
				}
			})),
			add: () => upnpAclObj(null),
			open: (r) => upnpAclObj(r.sid),
			remove: (rows) => nat.uci.remove('upnpd', rows).then(() => svcAction('miniupnpd', 'restart', [ 'lede_upnp_status' ]).catch(() => {})),
			move: (rows, target, after) => nat.uci.move('upnpd', rows, target, after).then(() => svcAction('miniupnpd', 'restart', [ 'lede_upnp_status' ]).catch(() => {}))
		},
		kvTab({
			id: 'settings', title: 'Settings', src: [ 'uci:upnpd', 'rc', 'procs' ], wait: [ 'uci:upnpd' ],
			cols: KV_COLS,
			rows: () => {
				const s = data.section('upnpd', 'config') || data.sections('upnpd', 'upnpd')[0] || {};
				const running = svcRunning('miniupnpd', /miniupnpd/);

				return [
					kvRow('st', 'Status', runText(running), 'svc', running ? 'green' : 'fade'),
					kvRow('en', 'Enabled', onOff(nat.isOn(s.enabled, false)), 'check', nat.isOn(s.enabled, false) ? 'green' : 'fade'),
					kvRow('upnp', 'Enable UPnP', yn(nat.isOn(s.enable_upnp, true)), 'info', 'cyan'),
					kvRow('pmp', 'Enable NAT-PMP', yn(nat.isOn(s.enable_natpmp, true)), 'info', 'cyan'),
					kvRow('igd', 'IGDv1 Mode', yn(nat.isOn(s.igdv1, false)), 'info', 'cyan'),
					kvRow('sec', 'Secure Mode', yn(nat.isOn(s.secure_mode, true)), 'key', 'cyan'),
					kvRow('dl', 'Download Limit', s.download ? s.download + ' kB/s' : tr('auto'), 'down', 'cyan'),
					kvRow('ul', 'Upload Limit', s.upload ? s.upload + ' kB/s' : tr('auto'), 'up', 'cyan'),
					kvRow('stun', 'STUN', nat.isOn(s.use_stun, false) ? (s.stun_host || tr('Enabled')) : tr('Disabled'), 'globe', 'cyan')
				];
			},
			open: () => upnpSettingsObj(),
			actions: () => [
				{ text: 'Edit Settings', click: () => nat.openObject(upnpSettingsObj()) },
				{ text: 'Restart Service', click: () => nat.run(() => svcAction('miniupnpd', 'restart', [ 'lede_upnp_status' ])) }
			]
		})
	]
};

/* ============================================================ 3. Dynamic DNS */

const ubusDdnsStatus = optCall('luci.ddns', 'get_services_status');
const ubusDdnsLog = optCall('luci.ddns', 'get_services_log', [ 'service_name' ]);

data.define('lede_ddns_status', async () => {
	const r = await ubusDdnsStatus().catch(() => null);

	if (!r || typeof(r) != 'object')
		return {};

	return r.result && typeof(r.result) == 'object' ? r.result : r;
}, 5000);

const DDNS_PROVIDERS = [
	'cloudflare.com-v4', 'duckdns.org', 'no-ip.com', 'dynv6.com', 'dyn.com', 'ddns.net',
	'freedns.afraid.org', 'godaddy.com-v1', 'namecheap.com', 'porkbun.com', 'alidns.com',
	'dnspod.cn', 'oray.com', 'changeip.com', 'dyndns.org', 'ipv64.net', 'desec.io', 'custom'
];

function ddnsServiceObj(sid, preset) {
	const isNew = !sid, s = data.section('ddns', sid) || {};

	return uciReload({
		cfg: 'ddns', type: 'service', sid, kind: 'ddns', title: 'DDNS Service', icon: 'ddns',
		name: sid || '', namer: (v) => v.name, make: (v) => v.name,
		preset: Object.assign({ '.on': true, ip_source: 'network', ip_network: 'wan', interface: 'wan', check_interval: '10', check_unit: 'minutes', force_interval: '72', force_unit: 'hours' }, preset),
		toggle: { o: 'enabled', def: false },
		tabs: [
			{ title: 'General', fields: [
				{ id: 'name', label: 'Name', req: true, valid: 'id', ro: !isNew, get: () => sid || '', put: () => {} },
				{ id: 'service_name', label: 'Provider', type: 'combo', custom: true, items: DDNS_PROVIDERS, placeholder: 'cloudflare.com-v4' },
				{ id: 'lookup_host', label: 'Lookup Host', req: true, valid: 'host', placeholder: 'home.example.com' },
				{ id: 'domain', label: 'Domain', opt: true, placeholder: 'home.example.com' },
				{ id: 'username', label: 'Username', opt: true },
				{ id: 'password', label: 'Password', type: 'secret', opt: true },
				{ id: 'use_ipv6', label: 'IPv6', type: 'check', def: false },
				{ id: 'use_https', label: 'HTTPS', type: 'check', def: true },
				{ id: 'update_url', label: 'Update URL', opt: true, show: (v) => !v.service_name || v.service_name == 'custom' }
			] },
			{ title: 'Advanced', fields: [
				{ id: 'ip_source', label: 'IP Source', type: 'combo', def: 'network', items: [ { value: 'network', text: tr('Network') }, { value: 'web', text: tr('Web') }, { value: 'interface', text: tr('Interface') }, { value: 'script', text: tr('Script') } ] },
				{ id: 'ip_network', label: 'Network', type: 'combo', custom: true, items: net.ifItems(), show: (v) => v.ip_source == 'network' },
				{ id: 'ip_url', label: 'URL', opt: true, show: (v) => v.ip_source == 'web', placeholder: 'http://checkip.dyndns.com' },
				{ id: 'ip_interface', label: 'Device', type: 'combo', custom: true, items: net.devItems(), show: (v) => v.ip_source == 'interface' },
				{ id: 'interface', label: 'Event Network', type: 'combo', custom: true, items: net.ifItems() },
				{ id: 'check_interval', label: 'Check Interval', opt: true, valid: 'uint', def: '10' },
				{ id: 'check_unit', label: 'Check Unit', type: 'combo', def: 'minutes', items: [ { value: 'seconds', text: tr('Seconds') }, { value: 'minutes', text: tr('Minutes') }, { value: 'hours', text: tr('Hours') } ] },
				{ id: 'force_interval', label: 'Force Interval', opt: true, valid: 'uint', def: '72' },
				{ id: 'force_unit', label: 'Force Unit', type: 'combo', def: 'hours', items: [ { value: 'minutes', text: tr('Minutes') }, { value: 'hours', text: tr('Hours') }, { value: 'days', text: tr('Days') } ] }
			] }
		]
	}, 'ddns', 'reload', [ 'lede_ddns_status' ]);
}

function ddnsGlobalObj() {
	const g = () => data.section('ddns', 'global') || data.sections('ddns', 'ddns')[0];

	return uciReload({
		cfg: 'ddns', type: 'ddns', sid: () => g()?.['.name'], make: () => 'global', virtual: {},
		kind: 'ddnsset', title: 'DDNS Settings', icon: 'ddns', name: '', fixed: true, gone: () => false, path: '@ddns/settings:1',
		tabs: [ { title: 'General', fields: [
			{ id: 'ddns_dateformat', label: 'Date Format', opt: true, placeholder: '%F %R' },
			{ id: 'ddns_loglines', label: 'Log Lines', opt: true, valid: 'uint', placeholder: '250' },
			{ id: 'ddns_rundir', label: 'Run Directory', opt: true, placeholder: '/var/run/ddns' },
			{ id: 'ddns_logdir', label: 'Log Directory', opt: true, placeholder: '/var/log/ddns' },
			{ id: 'use_curl', label: 'Use cURL', type: 'check', def: false },
			{ id: 'upd_privateip', label: 'Allow Private IP', type: 'check', def: false },
			{ id: 'cacert', label: 'CA Certificates', opt: true, placeholder: '/etc/ssl/certs' }
		] } ]
	}, 'ddns', 'reload', [ 'lede_ddns_status' ]);
}

const ddns = {
	id: 'ddns', title: 'Dynamic DNS', icon: 'ddns', pages: { 'admin/services/ddns': 'services' },
	tabs: [
		{
			id: 'services', title: 'Services', src: [ 'uci:ddns', 'lede_ddns_status' ], wait: [ 'uci:ddns' ],
			cols: [
				{ id: 'f', text: '' }, { id: 'name', text: 'Name' }, { id: 'dom', text: 'Domain / Lookup' },
				{ id: 'ip', text: 'Registered IP' }, { id: 'last', text: 'Last Update' }, { id: 'next', text: 'Next Update' },
				{ id: 'pid', text: 'PID', align: 'right' }, { id: 'prov', text: 'Provider', autohide: true }
			],
			rows: () => {
				const st = get('lede_ddns_status') || {};

				return data.sections('ddns', 'service').map((s) => {
					const name = s['.name'], live = st[name] || {}, off = !nat.isOn(s.enabled, false), pid = live.pid || 0;
					const ts = (v) => typeof(v) == 'number' && v > 0 ? fmt.date(v * 1000) : (v && v != 'never' ? String(v) : '');

					return {
						id: name, sid: name, name, pid, disabled: off,
						v: {
							f: flag((off ? 'X' : '') + (pid ? 'R' : '')),
							name: { t: name, icon: 'globe', icls: pid ? 'green' : off ? 'fade' : 'orange' },
							dom: s.lookup_host || s.domain || '',
							ip: live.ip || '',
							last: ts(live.last_update),
							next: ts(live.next_update),
							pid: pid ? String(pid) : '',
							prov: s.service_name || 'custom'
						}
					};
				});
			},
			add: () => ddnsServiceObj(null),
			open: (r) => ddnsServiceObj(r.sid),
			toggle: (rows, on) => nat.uci.toggle('ddns', rows, on, { o: 'enabled', def: false }).then(() => svcAction('ddns', 'reload', [ 'lede_ddns_status' ]).catch(() => {})),
			remove: (rows) => nat.uci.remove('ddns', rows).then(() => svcAction('ddns', 'reload', [ 'lede_ddns_status' ]).catch(() => {})),
			actions: (rows) => [
				{ text: 'Start', enabled: rows.length > 0, click: () => nat.run(async () => {
					const dis = rows.filter((r) => r.disabled);

					if (dis.length)
						await nat.uci.toggle('ddns', dis, true, { o: 'enabled', def: false });

					await svcAction('ddns', 'reload', [ 'lede_ddns_status' ]);
				}) },
				{ text: 'Stop', enabled: rows.length > 0, click: () => nat.run(async () => {
					let killed = false;

					for (const r of rows) {
						if (r.pid) {
							await safeExec('/bin/kill', [ String(r.pid) ]);
							killed = true;
						}
					}

					if (!killed)
						await svcAction('ddns', 'stop', [ 'lede_ddns_status' ]);
					else {
						await data.sleep(400);
						await data.refresh('lede_ddns_status');
						nat.event(tr('Dynamic DNS') + ': ' + tr('stopped'), 'ok', null, 1800);
					}
				}) },
				{ text: 'View Log', enabled: rows.length == 1, click: () => {
					const r = rows[0], logDir = (data.section('ddns', 'global')?.ddns_logdir || '/var/log/ddns').replace(/\/+$/, '');

					showLogDialog(tr('Dynamic DNS') + ' - ' + r.name, async () => {
						const res = await ubusDdnsLog(r.sid).catch(() => null);

						if (res?.result)
							return res.result;

						return tailFile(logDir + '/' + r.sid + '.log', 250);
					});
				} },
				{ text: 'Reload Service', click: () => nat.run(() => svcAction('ddns', 'reload', [ 'lede_ddns_status' ])) }
			],
			config: () => [
				{ text: 'Settings', config: true, click: () => nat.openObject(ddnsGlobalObj()) },
				{ text: 'Open Full LuCI', config: true, click: () => openLuci('admin/services/ddns') }
			]
		},
		kvTab({
			id: 'settings', title: 'Settings', src: [ 'uci:ddns' ],
			cols: KV_COLS,
			rows: () => {
				const g = data.section('ddns', 'global') || data.sections('ddns', 'ddns')[0] || {};

				return [
					kvRow('df', 'Date Format', g.ddns_dateformat || '%F %R', 'clock', 'cyan'),
					kvRow('ll', 'Log Lines', g.ddns_loglines || '250', 'list', 'cyan'),
					kvRow('rd', 'Run Directory', g.ddns_rundir || '/var/run/ddns', 'folder', 'cyan'),
					kvRow('ld', 'Log Directory', g.ddns_logdir || '/var/log/ddns', 'folder', 'cyan'),
					kvRow('curl', 'Use cURL', yn(nat.isOn(g.use_curl, false)), 'info', 'cyan'),
					kvRow('priv', 'Allow Private IP', yn(nat.isOn(g.upd_privateip, false)), 'info', 'cyan')
				];
			},
			open: () => ddnsGlobalObj(),
			actions: () => [
				{ text: 'Edit Settings', click: () => nat.openObject(ddnsGlobalObj()) },
				{ text: 'Reload Service', click: () => nat.run(() => svcAction('ddns', 'reload', [ 'lede_ddns_status' ])) }
			]
		})
	]
};

/* ================================================================ 4. SQM QoS */

data.define('lede_tc_stats', async () => {
	const cmd = await findBin('/sbin/tc', '/usr/sbin/tc');

	if (!cmd)
		return [];

	const r = await safeExec(cmd, [ '-s', 'qdisc', 'show' ]);
	const rows = [];
	let cur = null;

	for (const line of r.stdout.split('\n')) {
		const m = /^qdisc\s+(\S+)\s+(\S+)\s+dev\s+(\S+)\s*(.*)$/.exec(line);

		if (m) {
			cur = { id: m[3] + '|' + m[2] + '|' + rows.length, qdisc: m[1], handle: m[2], dev: m[3], sentBytes: 0, sentPkts: 0, dropped: 0, overlimits: 0, requeues: 0 };
			rows.push(cur);
			continue;
		}

		if (!cur)
			continue;

		const sm = /^\s*Sent\s+(\d+)\s+bytes\s+(\d+)\s+pkt(?:\s+\(dropped\s+(\d+),\s*overlimits\s+(\d+)\s+requeues\s+(\d+)\))?/.exec(line);

		if (sm) {
			cur.sentBytes = +sm[1] || 0;
			cur.sentPkts = +sm[2] || 0;
			cur.dropped = +sm[3] || 0;
			cur.overlimits = +sm[4] || 0;
			cur.requeues = +sm[5] || 0;
		}
	}

	return rows;
}, 3000);

function sqmQueueObj(sid, preset) {
	const s = data.section('sqm', sid) || {};

	return uciReload({
		cfg: 'sqm', type: 'queue', sid, kind: 'sqm', title: 'SQM Queue', icon: 'queues',
		name: s['interface'] || sid || '', namer: (v) => v['interface'],
		preset: Object.assign({ '.on': true, qdisc: 'cake', script: 'piece_of_cake.qos', linklayer: 'ethernet', overhead: '44', download: '0', upload: '0' }, preset),
		toggle: { o: 'enabled', def: false },
		tabs: [
			{ title: 'General', fields: [
				{ id: 'interface', label: 'Interface', type: 'combo', custom: true, req: true, items: net.devItems() },
				{ id: 'download', label: 'Download (kbps)', req: true, valid: 'uint', post: 'kbps' },
				{ id: 'upload', label: 'Upload (kbps)', req: true, valid: 'uint', post: 'kbps' },
				{ id: 'qdisc', label: 'Qdisc', type: 'combo', custom: true, def: 'cake', keep: true, items: [ 'cake', 'fq_codel', 'codel', 'pie', 'sfq' ] },
				{ id: 'script', label: 'Script', type: 'combo', custom: true, def: 'piece_of_cake.qos', keep: true, items: [ 'piece_of_cake.qos', 'layer_cake.qos', 'simple.qos', 'simplest.qos', 'simplest_tbf.qos' ] }
			] },
			{ title: 'Link Layer', fields: [
				{ id: 'linklayer', label: 'Link Layer', type: 'combo', def: 'none', items: [ { value: 'none', text: tr('none') }, { value: 'ethernet', text: tr('Ethernet') }, { value: 'atm', text: 'ATM' } ] },
				{ id: 'overhead', label: 'Overhead', opt: true, valid: 'uint', post: 'B', show: (v) => v.linklayer != 'none' },
				{ id: 'squash_dscp', label: 'Squash DSCP', type: 'check', def: true },
				{ id: 'squash_ingress', label: 'Ignore DSCP on Ingress', type: 'check', def: true },
				{ id: 'ingress_ecn', label: 'Ingress ECN', type: 'combo', def: 'ECN', items: [ 'ECN', 'NOECN' ] },
				{ id: 'egress_ecn', label: 'Egress ECN', type: 'combo', def: 'NOECN', items: [ 'NOECN', 'ECN' ] },
				{ id: 'iqdisc_opts', label: 'Ingress Qdisc Options', opt: true },
				{ id: 'eqdisc_opts', label: 'Egress Qdisc Options', opt: true }
			] }
		]
	}, 'sqm', 'restart', [ 'lede_tc_stats' ]);
}

const sqm = {
	id: 'sqm', title: 'SQM QoS', icon: 'queues', pages: { 'admin/network/sqm': 'queues' },
	tabs: [
		{
			id: 'queues', title: 'Queues', src: [ 'uci:sqm', 'netdev' ], wait: [ 'uci:sqm' ],
			cols: [
				{ id: 'f', text: '' }, { id: 'iface', text: 'Interface' },
				{ id: 'dl', text: 'Download (kbps)', align: 'right' }, { id: 'ul', text: 'Upload (kbps)', align: 'right' },
				{ id: 'qd', text: 'Qdisc' }, { id: 'sc', text: 'Script' }, { id: 'll', text: 'Link Layer' }, { id: 'oh', text: 'Overhead', align: 'right' }
			],
			rows: () => data.sections('sqm', 'queue').map((s) => {
				const off = !nat.isOn(s.enabled, false);

				return {
					id: s['.name'], sid: s['.name'], name: s['interface'] || s['.name'], disabled: off,
					v: {
						f: flag(off ? 'X' : 'R'),
						iface: { t: s['interface'] || '', icon: net.devIcon(s['interface'] || ''), icls: off ? 'fade' : 'green' },
						dl: s.download || '0', ul: s.upload || '0',
						qd: s.qdisc || 'cake', sc: s.script || '', ll: s.linklayer || 'none', oh: s.overhead || ''
					}
				};
			}),
			add: () => sqmQueueObj(null),
			open: (r) => sqmQueueObj(r.sid),
			toggle: (rows, on) => nat.uci.toggle('sqm', rows, on, { o: 'enabled', def: false }).then(() => svcAction('sqm', 'restart', [ 'lede_tc_stats' ]).catch(() => {})),
			remove: (rows) => nat.uci.remove('sqm', rows).then(() => svcAction('sqm', 'restart', [ 'lede_tc_stats' ]).catch(() => {})),
			actions: () => [
				{ text: 'Start', click: () => nat.run(() => svcAction('sqm', 'start', [ 'lede_tc_stats' ])) },
				{ text: 'Stop', click: () => nat.run(() => svcAction('sqm', 'stop', [ 'lede_tc_stats' ])) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('sqm', 'restart', [ 'lede_tc_stats' ])) }
			],
			config: () => [ { text: 'Open Full LuCI', config: true, click: () => openLuci('admin/network/sqm') } ]
		},
		{
			id: 'stats', title: 'Live Stats', src: [ 'lede_tc_stats' ],
			cols: [
				{ id: 'dev', text: 'Device' }, { id: 'qd', text: 'Qdisc' }, { id: 'h', text: 'Handle' },
				{ id: 'sent', text: 'Sent', align: 'right' }, { id: 'pkts', text: 'Packets', align: 'right' },
				{ id: 'drop', text: 'Dropped', align: 'right' }, { id: 'over', text: 'Overlimits', align: 'right' },
				{ id: 'req', text: 'Requeues', align: 'right' }
			],
			rows: () => (get('lede_tc_stats') || []).map((q) => ({
				id: q.id, name: q.dev + ' ' + q.qdisc,
				v: {
					dev: { t: q.dev, icon: net.devIcon(q.dev), icls: /cake|fq_codel|htb|tbf/.test(q.qdisc) ? 'green' : 'cyan' },
					qd: q.qdisc, h: q.handle,
					sent: { t: fmt.bytes(q.sentBytes), k: String(1e15 + q.sentBytes) },
					pkts: fmt.num(q.sentPkts), drop: fmt.num(q.dropped), over: fmt.num(q.overlimits), req: fmt.num(q.requeues)
				}
			}))
		}
	]
};

/* ========================================================= 5. Network Shares */

function shareEngines() {
	const out = [];

	if (data.sections('samba4').length || nat.hasPage('admin/nas/samba4') || nat.hasPage('admin/services/samba4'))
		out.push({ key: 'samba4', label: 'Samba4', cfg: 'samba4', gtype: 'samba', stype: 'sambashare', init: 'samba4' });

	if (data.sections('ksmbd').length || nat.hasPage('admin/nas/ksmbd') || nat.hasPage('admin/services/ksmbd'))
		out.push({ key: 'ksmbd', label: 'KSMBD', cfg: 'ksmbd', gtype: 'globals', stype: 'share', init: 'ksmbd' });

	if (!out.length && (data.sections('samba').length || nat.hasPage('admin/nas/samba')))
		out.push({ key: 'samba', label: 'Samba', cfg: 'samba', gtype: 'samba', stype: 'sambashare', init: 'samba' });

	return out;
}

function shareItemObj(eng, sid, preset) {
	const s = data.section(eng.cfg, sid) || {};
	const ynField = (id, label, def) => ({
		id, label, type: 'check', def,
		get: (x) => nat.isOn(x[id], def),
		put: (tx, id0, v) => tx.set(eng.cfg, id0, { [id]: v ? 'yes' : 'no' })
	});

	return uciReload({
		cfg: eng.cfg, type: eng.stype, sid, kind: 'share_' + eng.key, title: eng.label + ' ' + tr('Share'), icon: 'share',
		name: s.name || s.path || sid || '', namer: (v) => v.name || v.path,
		preset: Object.assign({ read_only: false, browseable: true, guest_ok: true, create_mask: '0666', dir_mask: '0777' }, preset),
		tabs: [ { title: 'General', fields: [
			{ id: 'name', label: 'Name', req: true, placeholder: 'share' },
			{ id: 'path', label: 'Path', req: true, placeholder: '/mnt/sda1' },
			ynField('read_only', 'Read Only', false),
			ynField('browseable', 'Browseable', true),
			ynField('guest_ok', 'Guest OK', true),
			{ id: 'users', label: 'Users', opt: true, help: 'Space-separated user names allowed to access this share' },
			{ id: 'create_mask', label: 'Create Mask', opt: true, placeholder: '0666' },
			{ id: 'dir_mask', label: 'Directory Mask', opt: true, placeholder: '0777' },
			{ id: 'force_root', label: 'Force Root', type: 'check', def: false },
			{ id: 'timemachine', label: 'Time Machine', type: 'check', def: false }
		] } ]
	}, eng.init, 'restart');
}

function shareSettingsObj(eng) {
	const g = () => data.sections(eng.cfg, eng.gtype)[0];
	const fields = [
		{ id: 'workgroup', label: 'Workgroup', def: 'WORKGROUP', keep: true },
		{ id: 'description', label: 'Description', opt: true, placeholder: 'OpenWrt' },
		{ id: 'interface', label: 'Interface', type: 'combo', custom: true, items: net.ifItems(true), def: 'lan' }
	];

	if (eng.key != 'ksmbd') {
		fields.push(
			{ id: 'homes', label: 'Share Home Directories', type: 'check', def: false },
			{ id: 'macos', label: 'macOS Support', type: 'check', def: false },
			{ id: 'disable_netbios', label: 'Disable NetBIOS', type: 'check', def: false }
		);
	}

	fields.push({ id: 'allow_legacy_protocols', label: 'Legacy Protocols', type: 'check', def: false });

	return uciReload({
		cfg: eng.cfg, type: eng.gtype, sid: () => g()?.['.name'], virtual: {},
		kind: 'shareset_' + eng.key, title: eng.label + ' ' + tr('Settings'), icon: 'share', name: '', fixed: true, gone: () => false,
		path: '@shares/settings:' + eng.key,
		tabs: [ { title: 'General', fields } ]
	}, eng.init, 'restart');
}

const shares = {
	id: 'shares', title: 'Network Shares', icon: 'share',
	pages: { 'admin/nas/samba4': 'shares', 'admin/nas/ksmbd': 'shares', 'admin/services/samba4': 'shares', 'admin/services/ksmbd': 'shares', 'admin/nas/samba': 'shares' },
	tabs: [
		{
			id: 'shares', title: 'Shares', src: [ 'uci:samba4', 'uci:ksmbd', 'uci:samba', 'rc', 'procs' ], wait: [ 'uci:samba4', 'uci:ksmbd' ],
			cols: [
				{ id: 'eng', text: 'Engine' }, { id: 'name', text: 'Name' }, { id: 'path', text: 'Path', max: 320 },
				{ id: 'ro', text: 'Read Only' }, { id: 'br', text: 'Browseable' }, { id: 'guest', text: 'Guest OK' },
				{ id: 'usr', text: 'Users' }, { id: 'mask', text: 'Create / Dir Mask' }
			],
			rows: () => {
				const out = [];

				shareEngines().forEach((eng) => {
					data.sections(eng.cfg, eng.stype).forEach((s) => {
						out.push({
							id: eng.key + ':' + s['.name'], sid: s['.name'], eng, name: s.name || s.path || s['.name'],
							v: {
								eng: { t: eng.label, icon: 'svc', icls: eng.key == 'ksmbd' ? 'cyan' : 'green' },
								name: { t: s.name || '', icon: 'folder', icls: 'cyan' },
								path: s.path || '',
								ro: yn(nat.isOn(s.read_only, false)),
								br: yn(nat.isOn(s.browseable, true)),
								guest: yn(nat.isOn(s.guest_ok, true)),
								usr: s.users || '',
								mask: [ s.create_mask || '0666', s.dir_mask || '0777' ].join(' / ')
							}
						});
					});
				});

				return out;
			},
			add: () => {
				const engs = shareEngines();

				return shareItemObj(engs[0] || { key: 'samba4', label: 'Samba4', cfg: 'samba4', gtype: 'samba', stype: 'sambashare', init: 'samba4' }, null);
			},
			open: (r) => shareItemObj(r.eng, r.sid),
			remove: async (rows) => {
				const byEng = new Map();

				rows.forEach((r) => {
					const a = byEng.get(r.eng.key) || { eng: r.eng, list: [] };

					a.list.push(r);
					byEng.set(r.eng.key, a);
				});

				for (const { eng, list: lst } of byEng.values()) {
					await nat.uci.remove(eng.cfg, lst);
					await svcAction(eng.init, 'restart').catch(() => {});
				}
			},
			actions: () => {
				const engs = shareEngines();
				const acts = [];

				if (engs.length > 1)
					engs.forEach((e) => acts.push({ text: tr('Add') + ' ' + e.label, click: () => nat.openObject(shareItemObj(e, null)) }));

				acts.push(
					{ text: 'Start', click: () => nat.run(async () => { for (const e of engs) await svcAction(e.init, 'start'); }) },
					{ text: 'Restart', click: () => nat.run(async () => { for (const e of engs) await svcAction(e.init, 'restart'); }) },
					{ text: 'Stop', click: () => nat.run(async () => { for (const e of engs) await svcAction(e.init, 'stop'); }) }
				);

				return acts;
			},
			config: () => shareEngines().map((e) => ({ text: e.label + ' ' + tr('Settings'), config: true, click: () => nat.openObject(shareSettingsObj(e)) }))
				.concat([ { text: 'Open Full LuCI', config: true, click: () => openLuci([ 'admin/nas/samba4', 'admin/nas/ksmbd', 'admin/services/samba4', 'admin/services/ksmbd', 'admin/nas/samba' ]) } ])
		},
		kvTab({
			id: 'settings', title: 'Settings', src: [ 'uci:samba4', 'uci:ksmbd', 'uci:samba', 'rc', 'procs' ], wait: [ 'uci:samba4', 'uci:ksmbd' ],
			cols: KV_COLS,
			rows: () => {
				const out = [];

				shareEngines().forEach((eng) => {
					const g = data.sections(eng.cfg, eng.gtype)[0] || {};
					const run = svcRunning(eng.init, new RegExp(eng.key == 'ksmbd' ? 'ksmbd' : 'smbd'));

					out.push(
						Object.assign(kvRow(eng.key + ':st', eng.label + ' ' + tr('Status'), runText(run), 'svc', run ? 'green' : 'fade'), { eng }),
						Object.assign(kvRow(eng.key + ':wg', eng.label + ' · ' + tr('Workgroup'), g.workgroup || 'WORKGROUP', 'info', 'cyan'), { eng }),
						Object.assign(kvRow(eng.key + ':ds', eng.label + ' · ' + tr('Description'), g.description || '', 'info', 'cyan'), { eng }),
						Object.assign(kvRow(eng.key + ':if', eng.label + ' · ' + tr('Interface'), g['interface'] || 'lan', 'link', 'cyan'), { eng })
					);

					if (eng.key != 'ksmbd')
						out.push(Object.assign(kvRow(eng.key + ':mac', eng.label + ' · ' + tr('macOS Support'), yn(nat.isOn(g.macos, false)), 'info', 'cyan'), { eng }));

					out.push(Object.assign(kvRow(eng.key + ':leg', eng.label + ' · ' + tr('Legacy Protocols'), yn(nat.isOn(g.allow_legacy_protocols, false)), 'info', 'cyan'), { eng }));
				});

				return out;
			},
			open: (r) => r.eng ? shareSettingsObj(r.eng) : null,
			actions: () => {
				const engs = shareEngines();

				return engs.map((e) => ({ text: e.label + ' ' + tr('Settings'), click: () => nat.openObject(shareSettingsObj(e)) }))
					.concat([ { text: 'Restart Service', click: () => nat.run(async () => { for (const e of engs) await svcAction(e.init, 'restart'); }) } ]);
			}
		})
	]
};

/* ========================================================= 6. CPU Frequency */

const rdSys = (p) => fs.read(p).then((s) => s.trim()).catch(() => '');
const khzToMhz = (v) => { const n = +v; return !isNaN(n) && n > 0 ? Math.round(n / 1000) + ' MHz' : ''; };

data.define('lede_cpufreq', async () => {
	const policies = [];
	const byId = new Map();

	/* 1. Try ImmortalWrt /etc/init.d/cpufreq get_policies JSON */
	const raw = await safeExec('/etc/init.d/cpufreq', [ 'get_policies' ]);

	if (raw.code === 0 && raw.stdout.trim()) {
		try {
			const j = JSON.parse(raw.stdout.trim());
			const arr = Array.isArray(j) ? j : Array.isArray(j.policies) ? j.policies : Object.keys(j || {}).map((k) => Object.assign({ name: k }, j[k]));

			arr.forEach((p, idx) => {
				if (!p || typeof(p) != 'object')
					return;

				const num = /^\d+$/.test(String(p.id ?? p.policy ?? '')) ? +(p.id ?? p.policy) : +(/\d+/.exec(String(p.name || p.policy || idx))?.[0] ?? idx);
				const name = 'policy' + num;
				const item = {
					num, name,
					cpus: Array.isArray(p.cpus) ? p.cpus.join(' ') : String(p.cpus || p.affected_cpus || p.related_cpus || num),
					cur: +(p.cur_freq ?? p.scaling_cur_freq ?? 0) || 0,
					min: +(p.scaling_min_freq ?? p.min_freq ?? 0) || 0,
					max: +(p.scaling_max_freq ?? p.max_freq ?? 0) || 0,
					hwMin: +(p.cpuinfo_min_freq ?? p.min_freq ?? 0) || 0,
					hwMax: +(p.cpuinfo_max_freq ?? p.max_freq ?? 0) || 0,
					governor: String(p.scaling_governor ?? p.governor ?? ''),
					governors: Array.isArray(p.governors) ? p.governors : list(p.scaling_available_governors || p.governors),
					freqs: Array.isArray(p.freqs) ? p.freqs.map(Number).filter(Boolean) : list(p.scaling_available_frequencies || p.freqs).map(Number).filter(Boolean)
				};

				byId.set(num, item);
				policies.push(item);
			});
		}
		catch (e) {}
	}

	/* 2. Always enrich or populate from /sys/devices/system/cpu/cpufreq/policy* */
	const entries = await data.ubus.fileList('/sys/devices/system/cpu/cpufreq').catch(() => []);
	const pDirs = (entries || []).filter((e) => /^policy\d+$/.test(e.name)).sort((a, b) => +a.name.slice(6) - +b.name.slice(6));

	await Promise.all(pDirs.map(async (e) => {
		const num = +e.name.slice(6), base = '/sys/devices/system/cpu/cpufreq/' + e.name;
		const [ cur, gov, smin, smax, hmin, hmax, cpus, govs, freqs ] = await Promise.all([
			rdSys(base + '/scaling_cur_freq'),
			rdSys(base + '/scaling_governor'),
			rdSys(base + '/scaling_min_freq'),
			rdSys(base + '/scaling_max_freq'),
			rdSys(base + '/cpuinfo_min_freq'),
			rdSys(base + '/cpuinfo_max_freq'),
			rdSys(base + '/affected_cpus'),
			rdSys(base + '/scaling_available_governors'),
			rdSys(base + '/scaling_available_frequencies')
		]);
		const existing = byId.get(num);
		const item = existing || { num, name: e.name, cpus: '', cur: 0, min: 0, max: 0, hwMin: 0, hwMax: 0, governor: '', governors: [], freqs: [] };

		if (+cur) item.cur = +cur;
		if (gov) item.governor = gov;
		if (+smin) item.min = +smin;
		if (+smax) item.max = +smax;
		if (+hmin) item.hwMin = +hmin;
		if (+hmax) item.hwMax = +hmax;
		if (cpus) item.cpus = cpus;
		if (govs && !item.governors.length) item.governors = list(govs);
		if (freqs && !item.freqs.length) item.freqs = list(freqs).map(Number).filter(Boolean);

		if (!existing) {
			byId.set(num, item);
			policies.push(item);
		}
	}));

	return policies.sort((a, b) => a.num - b.num);
}, 3000);

function cpufreqPolicyObj(pol) {
	const n = pol.num;
	const cfgSec = () => data.section('cpufreq', 'cpufreq') || data.sections('cpufreq', 'settings')[0] || {};
	const legacySingle = () => { const s = cfgSec(); return n === 0 && s.governor != null && s.governor0 == null; };
	const k = (base) => legacySingle() ? base : base + n;
	const govItems = () => uniq((pol.governors || []).concat([ 'ondemand', 'schedutil', 'performance', 'powersave', 'conservative' ]));
	const freqItems = () => (pol.freqs || []).slice().sort((a, b) => a - b).map((f) => ({ value: String(f), text: Math.round(f / 1000) + ' MHz (' + f + ' kHz)' }));

	return {
		kind: 'cpupol', title: 'CPU Policy', icon: 'cpu', name: pol.name, src: [ 'uci:cpufreq', 'lede_cpufreq' ],
		read: () => {
			const s = cfgSec();

			return {
				governor: s[k('governor')] || pol.governor || 'schedutil',
				minfreq: String(s[k('minfreq')] || pol.min || pol.hwMin || ''),
				maxfreq: String(s[k('maxfreq')] || pol.max || pol.hwMax || ''),
				sdfactor: String(s[k('sdfactor')] || ''),
				upthreshold: String(s[k('upthreshold')] || '')
			};
		},
		tabs: [ { title: 'General', fields: [
			{ label: 'Policy', live: () => pol.name },
			{ label: 'CPUs', live: () => pol.cpus },
			{ label: 'Current Frequency', live: () => khzToMhz((get('lede_cpufreq') || []).find((x) => x.num == n)?.cur || pol.cur) },
			{ label: 'Hardware Range', live: () => [ khzToMhz(pol.hwMin), khzToMhz(pol.hwMax) ].filter(Boolean).join(' - ') },
			{ type: 'sep' },
			{ id: 'governor', label: 'Governor', type: 'combo', custom: true, req: true, items: govItems },
			{ id: 'minfreq', label: 'Min MHz', type: 'combo', custom: true, opt: true, valid: 'uint', items: freqItems, placeholder: pol.hwMin ? String(pol.hwMin) : '' },
			{ id: 'maxfreq', label: 'Max MHz', type: 'combo', custom: true, opt: true, valid: 'uint', items: freqItems, placeholder: pol.hwMax ? String(pol.hwMax) : '' },
			{ id: 'sdfactor', label: 'Sampling Down Factor', opt: true, valid: [ 1, 100000 ], placeholder: '10', show: (v) => v.governor == 'ondemand' || v.governor == 'conservative' },
			{ id: 'upthreshold', label: 'Up Threshold', opt: true, valid: [ 1, 99 ], placeholder: '50', show: (v) => v.governor == 'ondemand' || v.governor == 'conservative' }
		] } ],
		save: async (v) => {
			const s = cfgSec(), g = data.section('cpufreq', 'global') || data.sections('cpufreq', 'global')[0];
			const vals = {
				[k('governor')]: v.governor || null,
				[k('minfreq')]: v.minfreq || null,
				[k('maxfreq')]: v.maxfreq || null,
				[k('sdfactor')]: (v.governor == 'ondemand' || v.governor == 'conservative') && v.sdfactor ? v.sdfactor : null,
				[k('upthreshold')]: (v.governor == 'ondemand' || v.governor == 'conservative') && v.upthreshold ? v.upthreshold : null
			};

			await data.commit(tr('change') + ': ' + tr('CPU Frequency') + ' ' + pol.name, (tx) => {
				if (s['.name'])
					tx.set('cpufreq', s['.name'], vals);
				else
					tx.add('cpufreq', 'settings', 'cpufreq', vals);

				if (g?.['.name'])
					tx.set('cpufreq', g['.name'], { set: '1' });
				else
					tx.add('cpufreq', 'global', 'global', { set: '1' });
			});

			await svcAction('cpufreq', 'restart', [ 'lede_cpufreq' ]).catch(() => {});
		}
	};
}

const cpufreq = {
	id: 'cpufreq', title: 'CPU Frequency', icon: 'cpu', pages: { 'admin/system/cpufreq': 'policies' },
	tabs: [ {
		id: 'policies', title: 'CPU Policies', src: [ 'lede_cpufreq', 'uci:cpufreq' ], wait: [ 'lede_cpufreq' ],
		cols: [
			{ id: 'pol', text: 'Policy' }, { id: 'cpus', text: 'CPUs' },
			{ id: 'cur', text: 'Current MHz', align: 'right' }, { id: 'gov', text: 'Governor' },
			{ id: 'min', text: 'Min MHz', align: 'right' }, { id: 'max', text: 'Max MHz', align: 'right' },
			{ id: 'cfg', text: 'Configured Governor' }
		],
		rows: () => {
			const s = data.section('cpufreq', 'cpufreq') || data.sections('cpufreq', 'settings')[0] || {};

			return (get('lede_cpufreq') || []).map((p) => ({
				id: p.name, name: p.name, pol: p,
				v: {
					pol: { t: p.name, icon: 'cpu', icls: 'green' },
					cpus: p.cpus,
					cur: khzToMhz(p.cur),
					gov: p.governor,
					min: khzToMhz(p.min),
					max: khzToMhz(p.max),
					cfg: s['governor' + p.num] || (p.num === 0 ? s.governor : '') || ''
				}
			}));
		},
		open: (r) => cpufreqPolicyObj(r.pol),
		actions: () => [
			{ text: 'Apply / Restart', click: () => nat.run(() => svcAction('cpufreq', 'restart', [ 'lede_cpufreq' ])) },
			{ text: 'Reset Defaults', click: () => nat.run(async () => {
				const g = data.section('cpufreq', 'global') || data.sections('cpufreq', 'global')[0];

				if (g?.['.name'])
					await data.commit(tr('Reset Defaults') + ': ' + tr('CPU Frequency'), (tx) => tx.set('cpufreq', g['.name'], { set: '0' }));

				await svcAction('cpufreq', 'restart', [ 'lede_cpufreq' ]);
			}) }
		],
		config: () => [ { text: 'Open Full LuCI', config: true, click: () => openLuci('admin/system/cpufreq') } ]
	} ]
};

/* =========================================================== 7. ARP Binding */

function arpBindObj(sid, preset) {
	const s = data.section('arpbind', sid) || {};
	const ipItems = () => uniq((get('neigh4') || []).map((n) => n.dst)).map((ip) => ({ value: ip, text: ip, desc: data.hostName(ip) }));
	const macItems = () => uniq((get('neigh4') || []).map((n) => String(n.lladdr || '').toUpperCase()).concat(Object.keys(get('hints') || {}).map((m) => m.toUpperCase()))).filter(Boolean).map((m) => ({ value: m, text: m, desc: data.hostName(m) }));
	const ifChoices = () => uniq(data.sections('network', 'interface').filter((x) => x['.name'] != 'loopback').map((x) => x['.name']).concat(Object.keys(net.devs()).filter((n) => n != 'lo'))).map((x) => ({ value: x, text: x, icon: 'link' }));

	return uciReload({
		cfg: 'arpbind', type: 'arpbind', sid, kind: 'arpbind', title: 'ARP Binding', icon: 'arp',
		name: s.ipaddr || sid || '', namer: (v) => v.ipaddr,
		preset: Object.assign({ '.on': true, ifname: 'br-lan' }, preset),
		toggle: { o: 'enabled', def: true },
		src: [ 'neigh4', 'hints', 'netdev', 'uci:network' ],
		tabs: [ { title: 'General', fields: [
			{ id: 'ipaddr', label: 'IP Address', type: 'combo', custom: true, req: true, valid: 'ip4', items: ipItems, onchange: (v, f) => {
				const n = (get('neigh4') || []).find((x) => x.dst == v);

				if (n?.lladdr && !f.values.macaddr)
					f.put('macaddr', n.lladdr.toUpperCase());

				if (n?.dev && !f.values.ifname)
					f.put('ifname', n.dev);
			} },
			{ id: 'macaddr', label: 'MAC Address', type: 'combo', custom: true, req: true, valid: 'mac', items: macItems },
			{ id: 'ifname', label: 'Interface', type: 'combo', custom: true, req: true, items: ifChoices }
		] } ]
	}, 'arpbind', 'reload');
}

async function importFromArp() {
	await data.load('neigh4', 'hints').catch(() => {});

	const existing = new Set(data.sections('arpbind', 'arpbind').map((s) => s.ipaddr));
	const cands = (get('neigh4') || []).filter((n) => n.dst && n.lladdr && !existing.has(n.dst) && !list(n.state).includes('NOARP'));

	if (!cands.length)
		return nat.event(tr('No unbound ARP entries found'), 'warn', null, 2500);

	const sel = wb.combo({
		width: 320, value: cands[0].dst,
		items: cands.map((n) => ({ value: n.dst, text: n.dst + '  (' + n.lladdr.toUpperCase() + ')', desc: [ data.hostName(n.lladdr) || data.hostName(n.dst), n.dev ].filter(Boolean).join(' · ') }))
	});

	if (!await wb.dialog({ title: tr('Import from ARP'), ok: tr('Add'), body: E('div', { 'class': 'wbl-grid' }, [ E('label', {}, [ tr('Host') ]), sel ]) }))
		return;

	const pick = cands.find((n) => n.dst == sel.value);

	if (pick)
		nat.openObject(arpBindObj(null, { ipaddr: pick.dst, macaddr: pick.lladdr.toUpperCase(), ifname: pick.dev || 'br-lan' }));
}

const arpbind = {
	id: 'arpbind', title: 'ARP Binding', icon: 'arp', pages: { 'admin/network/arpbind': 'bindings' },
	tabs: [ {
		id: 'bindings', title: 'ARP Bindings', src: [ 'uci:arpbind', 'neigh4', 'hints', 'netdev', 'uci:network' ], wait: [ 'uci:arpbind' ],
		cols: [
			{ id: 'f', text: '' }, { id: 'ip', text: 'IP Address' }, { id: 'mac', text: 'MAC Address' },
			{ id: 'iface', text: 'Interface' }, { id: 'host', text: 'Host' }
		],
		rows: () => data.sections('arpbind', 'arpbind').map((s) => {
			const off = !nat.isOn(s.enabled, true), mac = String(s.macaddr || '').toUpperCase();

			return {
				id: s['.name'], sid: s['.name'], name: s.ipaddr || mac, disabled: off,
				v: {
					f: flag(off ? 'X' : 'S'),
					ip: { t: s.ipaddr || '', icon: 'host', icls: off ? 'fade' : 'green' },
					mac, iface: s.ifname || '', host: data.hostName(mac) || data.hostName(s.ipaddr) || ''
				}
			};
		}),
		add: () => arpBindObj(null),
		open: (r) => arpBindObj(r.sid),
		toggle: (rows, on) => nat.uci.toggle('arpbind', rows, on, { o: 'enabled', def: true }).then(() => svcAction('arpbind', 'reload').catch(() => {})),
		remove: (rows) => nat.uci.remove('arpbind', rows).then(() => svcAction('arpbind', 'reload').catch(() => {})),
		actions: () => [
			{ text: 'Import from ARP', click: () => nat.run(importFromArp) },
			{ text: 'Reload Service', click: () => nat.run(() => svcAction('arpbind', 'reload')) }
		],
		config: () => [ { text: 'Open Full LuCI', config: true, click: () => openLuci('admin/network/arpbind') } ]
	} ]
};

/* ====================================================== 8. Scheduled Reboot */

const arIsLede = () => data.sections('autoreboot', 'login').length > 0 && data.sections('autoreboot', 'schedule').length === 0;

const WEEK_NAMES = [ 'Every Day', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday' ];

function fmtWeek(w) {
	if (w == null || w === '' || w == '*' || w == '0')
		return tr('Every Day');

	return String(w).split(/[\s,]+/).filter(Boolean).map((d) => {
		const n = +d;

		return n >= 0 && n <= 7 ? tr(WEEK_NAMES[n]) : d;
	}).join(', ');
}

function arObj(sid, preset) {
	const lede = arIsLede();
	const s = data.section('autoreboot', sid) || {};
	const weekItems = [
		{ value: lede ? '0' : '*', text: tr('Every Day') },
		{ value: '1', text: tr('Monday') }, { value: '2', text: tr('Tuesday') }, { value: '3', text: tr('Wednesday') },
		{ value: '4', text: tr('Thursday') }, { value: '5', text: tr('Friday') }, { value: '6', text: tr('Saturday') }, { value: '7', text: tr('Sunday') }
	];

	return uciReload({
		cfg: 'autoreboot', type: lede ? 'login' : 'schedule', sid: lede ? () => data.sections('autoreboot', 'login')[0]?.['.name'] : sid,
		virtual: lede ? {} : null, fixed: lede, gone: lede ? () => false : undefined,
		kind: 'autoreboot', title: 'Scheduled Reboot', icon: 'reboot',
		name: sid ? fmtWeek(s.week) + ' ' + String(s.hour ?? '0').padStart(2, '0') + ':' + String(s.minute ?? '0').padStart(2, '0') : '',
		preset: Object.assign({ '.on': true, week: lede ? '0' : '*', hour: '4', minute: '0' }, preset),
		toggle: { o: lede ? 'enable' : 'enabled', def: false },
		tabs: [ { title: 'General', fields: [
			{ id: 'week', label: 'Week Day', type: 'combo', def: lede ? '0' : '*', keep: true, items: weekItems },
			{ id: 'hour', label: 'Hour', req: true, valid: [ 0, 23 ], def: '4', keep: true },
			{ id: 'minute', label: 'Minute', req: true, valid: [ 0, 59 ], def: '0', keep: true }
		] } ]
	}, 'autoreboot', 'restart');
}

const autoreboot = {
	id: 'autoreboot', title: 'Scheduled Reboot', icon: 'reboot', pages: { 'admin/system/autoreboot': 'schedules' },
	tabs: [ {
		id: 'schedules', title: 'Schedules', src: [ 'uci:autoreboot' ],
		cols: [
			{ id: 'f', text: '' }, { id: 'wk', text: 'Week Day' }, { id: 'tm', text: 'Time' }, { id: 'sch', text: 'Schema' }
		],
		rows: () => {
			const lede = arIsLede();
			const secs = lede ? data.sections('autoreboot', 'login') : data.sections('autoreboot', 'schedule');

			return secs.map((s) => {
				const off = !nat.isOn(lede ? s.enable : s.enabled, false);
				const tm = String(s.hour ?? '0').padStart(2, '0') + ':' + String(s.minute ?? '0').padStart(2, '0');

				return {
					id: s['.name'], sid: s['.name'], fixed: lede, name: fmtWeek(s.week) + ' ' + tm, disabled: off,
					v: {
						f: flag(off ? 'X' : 'R'),
						wk: { t: fmtWeek(s.week), icon: 'sched', icls: off ? 'fade' : 'green' },
						tm, sch: lede ? 'LEDE' : 'ImmortalWrt'
					}
				};
			});
		},
		add: () => arObj(null),
		open: (r) => arObj(r.sid),
		toggle: (rows, on) => nat.uci.toggle('autoreboot', rows, on, { o: arIsLede() ? 'enable' : 'enabled', def: false }).then(() => svcAction('autoreboot', 'restart').catch(() => {})),
		remove: (rows) => nat.uci.remove('autoreboot', rows).then(() => svcAction('autoreboot', 'restart').catch(() => {})),
		actions: () => [
			arIsLede() ? { text: 'Edit Schedule', click: () => nat.openObject(arObj(data.sections('autoreboot', 'login')[0]?.['.name'])) } : null,
			{ text: 'Restart Service', click: () => nat.run(() => svcAction('autoreboot', 'restart')) },
			{ text: 'Reboot Now', click: () => nat.open('@reboot') }
		],
		config: () => [ { text: 'Open Full LuCI', config: true, click: () => openLuci('admin/system/autoreboot') } ]
	} ]
};

/* =========================================================== 9. Free Memory */

data.define('lede_meminfo', async () => {
	const raw = await fs.read('/proc/meminfo').catch(() => '');
	const out = {};

	for (const l of String(raw || '').split('\n')) {
		const m = /^(\w+):\s+(\d+)\s*kB/.exec(l);

		if (m)
			out[m[1]] = +m[2] * 1024;
	}

	return out;
}, 2000);

let lastFreedText = '';

function memStats() {
	const mi = get('lede_meminfo') || {}, m = get('info')?.memory || {};
	const total = mi.MemTotal || m.total || 0;
	const free = mi.MemFree ?? m.free ?? 0;
	const buffers = mi.Buffers ?? m.buffered ?? 0;
	const cached = (mi.Cached != null ? mi.Cached + (mi.SReclaimable || 0) : m.cached) || 0;
	const avail = mi.MemAvailable || m.available || (free + buffers + cached);
	const used = Math.max(0, total - avail);

	return { total, free, buffers, cached, avail, used };
}

async function doFreeRam() {
	await data.refresh('info', 'lede_meminfo').catch(() => {});

	const before = memStats();

	await safeExec('/bin/sync', []);

	try {
		await fs.write('/proc/sys/vm/drop_caches', '3\n');
	}
	catch (e) {
		const r = await safeExec('/bin/sh', [ '-c', 'sync && echo 3 > /proc/sys/vm/drop_caches' ]);

		if (r.code !== 0)
			throw new Error((r.stderr || '').trim() || tr('Action failed'));
	}

	await data.sleep(300);
	await data.refresh('info', 'lede_meminfo');

	const after = memStats();
	const delta = Math.max(0, after.free - before.free);
	const mib = (b) => (b / 1048576).toFixed(1) + ' MiB';

	lastFreedText = '+' + mib(delta) + ' (' + mib(before.free) + ' -> ' + mib(after.free) + ')';
	nat.event(tr('Memory freed') + ': ' + lastFreedText, 'ok', null, 3500);
}

const ramfree = {
	id: 'ramfree', title: 'Free Memory', icon: 'cpu', pages: { 'admin/status/release_ram': '', 'admin/status/ramfree': '' },
	src: [ 'info', 'lede_meminfo' ],
	object: () => {
		const pct = (a, b) => b ? 100 * a / b : 0;

		return {
			kind: 'ramfree', title: 'Free Memory', icon: 'cpu', ro: true, read: () => ({}), src: [ 'info', 'lede_meminfo' ],
			actions: [ { text: 'Free Memory Now', icon: 'clear', click: () => doFreeRam() } ],
			config: [
				{ text: 'Resources', click: () => nat.open('@resources') },
				{ text: 'Processes', click: () => nat.open('@processes') }
			],
			tabs: [ { title: 'General', fields: [
				{ label: 'Total Memory', live: () => fmt.bytes(memStats().total) },
				{ label: 'Used Memory', type: 'bar', live: () => { const s = memStats(); return [ fmt.bytes(s.used) + ' (' + Math.round(pct(s.used, s.total)) + '%)', pct(s.used, s.total) ]; } },
				{ label: 'Free Memory', type: 'bar', live: () => { const s = memStats(); return [ fmt.bytes(s.free) + ' (' + Math.round(pct(s.free, s.total)) + '%)', pct(s.free, s.total) ]; } },
				{ label: 'Available Memory', type: 'bar', live: () => { const s = memStats(); return [ fmt.bytes(s.avail) + ' (' + Math.round(pct(s.avail, s.total)) + '%)', pct(s.avail, s.total) ]; } },
				{ type: 'sep' },
				{ label: 'Buffers', live: () => fmt.bytes(memStats().buffers) },
				{ label: 'Cached', live: () => fmt.bytes(memStats().cached) },
				{ label: 'Last Freed', live: () => lastFreedText, show: () => !!lastFreedText },
				{ type: 'sep' },
				{ label: '', type: 'button', text: 'Free Memory Now', click: () => nat.run(doFreeRam) }
			] } ]
		};
	}
};

/* ============================================================ 10. Turbo ACC */

const ubusTaStat = optCall('luci.turboacc', 'getFastPathStat');
const ubusTaFeat = optCall('luci.turboacc', 'getSystemFeatures');

data.define('lede_turboacc', async () => {
	const hasMod = (m) => fs.stat('/sys/module/' + m).then(() => true, () => false);
	const [ stat, feat, cca, availCca, mFc, mSfe, mHnat, mNftFo, mXtFc, mNftFc ] = await Promise.all([
		ubusTaStat().catch(() => null),
		ubusTaFeat().catch(() => null),
		rdSys('/proc/sys/net/ipv4/tcp_congestion_control'),
		rdSys('/proc/sys/net/ipv4/tcp_available_congestion_control'),
		hasMod('fast_classifier'), hasMod('shortcut_fe_cm'), hasMod('mtkhnat'),
		hasMod('nft_flow_offload'), hasMod('xt_FULLCONENAT'), hasMod('nft_fullcone')
	]);
	const hasUbus = !!(feat && Object.keys(feat).length) || !!(stat && Object.keys(stat).length);

	return {
		hasUbus,
		stat: stat || {},
		feat: feat || {},
		cca: cca || '',
		availCca: list(availCca),
		mods: { fc: mFc, sfe: mSfe, hnat: mHnat, nftFo: mNftFo, fullcone: mXtFc || mNftFc }
	};
}, 5000);

function taSchema() {
	const s = data.section('turboacc', 'config') || data.sections('turboacc', 'turboacc')[0] || {};
	const live = get('lede_turboacc') || {};

	if (live.hasUbus || 'fastpath' in s || 'tcpcca' in s || 'fullcone' in s)
		return 'immortalwrt';

	return 'lede';
}

const turboacc = {
	id: 'turboacc', title: 'Turbo ACC', icon: 'queues', pages: { 'admin/network/turboacc': '' },
	src: [ 'uci:turboacc', 'lede_turboacc' ],
	object: () => {
		const sch = taSchema();
		const sec = () => data.section('turboacc', 'config') || data.sections('turboacc', 'turboacc')[0];
		const live = () => get('lede_turboacc') || {};
		const activeFp = () => {
			const l = live(), s = sec() || {};

			if (l.stat?.type && l.stat.type != 'none')
				return l.stat.type;

			if (l.mods?.hnat) return 'MediaTek HNAT';
			if (l.mods?.fc) return 'Fast Classifier';
			if (l.mods?.sfe) return 'Shortcut-FE';
			if (l.mods?.nftFo || nat.isOn(s.sw_flow, false)) return nat.isOn(s.hw_flow, false) || nat.isOn(s.fastpath_fo_hw, false) ? 'Flow Offload (HW)' : 'Flow Offload (SW)';

			return tr('none');
		};
		const ccaItems = () => uniq((live().availCca || []).concat([ 'cubic', 'bbr', 'reno' ]));
		const fields = [
			{ label: 'Schema', live: () => sch == 'immortalwrt' ? 'ImmortalWrt' : 'LEDE' },
			{ label: 'Active Fast Path', live: activeFp },
			{ label: 'TCP Congestion Control', live: () => live().cca || '' },
			{ type: 'sep' }
		];

		if (sch == 'immortalwrt') {
			fields.push(
				{ id: 'fastpath', label: 'Fast Path', type: 'combo', def: 'none', keep: true, items: [
					{ value: 'none', text: tr('none') },
					{ value: 'nft_flow_offload', text: tr('Netfilter Flow Offload') },
					{ value: 'fast_classifier', text: tr('Shortcut-FE (fast-classifier)') },
					{ value: 'shortcut_fe_cm', text: tr('Shortcut-FE (CM)') },
					{ value: 'mediatek_hnat', text: tr('MediaTek HNAT') }
				] },
				{ id: 'fastpath_fo_hw', label: 'HW Flow Offload', type: 'check', def: false, show: (v) => v.fastpath == 'nft_flow_offload' },
				{ id: 'fastpath_fc_br', label: 'Bridge Acceleration', type: 'check', def: false, show: (v) => v.fastpath == 'fast_classifier' },
				{ id: 'fastpath_fc_ipv6', label: 'IPv6 Acceleration', type: 'check', def: false, show: (v) => v.fastpath == 'fast_classifier' },
				{ id: 'fullcone', label: 'FullCone NAT', type: 'combo', def: '0', keep: true, items: [
					{ value: '0', text: tr('Disabled') },
					{ value: '1', text: tr('Compatible (RFC 3489)') },
					{ value: '2', text: tr('High Performance') }
				] },
				{ id: 'tcpcca', label: 'TCP Congestion Control', type: 'combo', custom: true, def: 'cubic', keep: true, items: ccaItems }
			);
		}
		else {
			fields.push(
				{ id: 'sw_flow', label: 'SW Flow Offload', type: 'check', def: false },
				{ id: 'hw_flow', label: 'HW Flow Offload', type: 'check', def: false, show: (v) => v.sw_flow },
				{ id: 'sfe_flow', label: 'Shortcut-FE', type: 'check', def: false },
				{ id: 'sfe_bridge', label: 'Bridge Acceleration', type: 'check', def: false, show: (v) => v.sfe_flow },
				{ id: 'sfe_ipv6', label: 'IPv6 Acceleration', type: 'check', def: false, show: (v) => v.sfe_flow },
				{ id: 'bbr_cca', label: 'BBR Congestion Control', type: 'check', def: false },
				{ id: 'fullcone_nat', label: 'FullCone NAT', type: 'check', def: false },
				{ id: 'dns_caching', label: 'DNS Caching', type: 'check', def: false },
				{ id: 'dns_caching_mode', label: 'DNS Cache Mode', type: 'combo', def: '1', show: (v) => v.dns_caching, items: [
					{ value: '1', text: 'PDNSD' }, { value: '2', text: 'DNSForwarder' }, { value: '3', text: 'DNSProxy' }
				] },
				{ id: 'dns_caching_dns', label: 'Upstream DNS', opt: true, show: (v) => v.dns_caching, placeholder: '114.114.114.114,223.5.5.5,8.8.8.8' }
			);
		}

		return uciReload({
			cfg: 'turboacc', type: 'turboacc', sid: () => sec()?.['.name'], make: () => 'config', virtual: {},
			kind: 'turboacc', title: 'Turbo ACC', icon: 'queues', name: '', fixed: true, gone: () => false,
			src: [ 'lede_turboacc' ],
			flags: () => {
				const l = live(), fp = activeFp() != tr('none');

				return [
					[ 'FastPath', fp ],
					[ 'BBR', /bbr/i.test(l.cca || '') ],
					[ 'FullCone', !!l.mods?.fullcone || (sec()?.fullcone && sec().fullcone != '0') || nat.isOn(sec()?.fullcone_nat, false) ]
				];
			},
			actions: [
				{ text: 'Restart Service', click: () => svcAction('turboacc', 'restart', [ 'lede_turboacc' ]) },
				{ text: 'Open Full LuCI', click: () => openLuci('admin/network/turboacc') }
			],
			tabs: [ { title: 'General', fields } ]
		}, 'turboacc', 'restart', [ 'lede_turboacc' ]);
	}
};

/* ===================================================== 11a. OpenClash Proxy */

function ocCfg() { return data.section('openclash', 'config') || data.sections('openclash', 'openclash')[0] || {}; }

async function clashApi(port, secret, method, path, body) {
	const url = (location.protocol == 'https:' ? 'http://' : location.protocol + '//') + location.hostname + ':' + (port || '9090') + path;
	const headers = {};

	if (secret)
		headers['Authorization'] = 'Bearer ' + secret;

	if (body !== undefined)
		headers['Content-Type'] = 'application/json';

	const res = await data.fetchTimeout(url, {
		method: method || 'GET', headers,
		body: body !== undefined ? JSON.stringify(body) : undefined
	}, 2500);

	if (!res.ok)
		throw new Error('HTTP ' + res.status);

	if (res.status == 204)
		return {};

	const txt = await res.text();

	try { return txt ? JSON.parse(txt) : {}; } catch (e) { return { raw: txt }; }
}

data.define('lede_oc_api', async () => {
	const c = ocCfg(), port = c.cn_port || '9090', sec = c.dashboard_password || '';

	try {
		const [ ver, cfg, prx ] = await Promise.all([
			clashApi(port, sec, 'GET', '/version').catch(() => null),
			clashApi(port, sec, 'GET', '/configs').catch(() => null),
			clashApi(port, sec, 'GET', '/proxies').catch(() => null)
		]);

		return { ok: !!(cfg || prx || ver), version: ver || {}, configs: cfg || {}, proxies: prx?.proxies || {} };
	}
	catch (e) {
		return { ok: false, version: {}, configs: {}, proxies: {} };
	}
}, 4000);

async function ocSwitchGroup(group, all, cur) {
	const c = ocCfg(), sel = wb.combo({ width: 320, value: cur, items: (all || []).map((n) => ({ value: n, text: n })) });

	if (!await wb.dialog({ title: tr('Select Node') + ' - ' + group, ok: tr('Apply'), body: E('div', { 'class': 'wbl-grid' }, [ E('label', {}, [ tr('Group') ]), E('span', {}, [ group ]), E('label', {}, [ tr('Current Node') ]), sel ]) }))
		return;

	if (!sel.value || sel.value == cur)
		return;

	await clashApi(c.cn_port || '9090', c.dashboard_password || '', 'PUT', '/proxies/' + encodeURIComponent(group), { name: sel.value });
	await data.refresh('lede_oc_api');
	nat.event(tr('Node switched') + ': ' + group + ' -> ' + sel.value, 'ok', null, 2000);
}

async function ocSetMode(mode) {
	const c = ocCfg();

	await clashApi(c.cn_port || '9090', c.dashboard_password || '', 'PATCH', '/configs', { mode });
	await data.refresh('lede_oc_api');
	nat.event(tr('Mode switched') + ': ' + mode, 'ok', null, 2000);
}

async function ocFlushFakeIp() {
	const c = ocCfg();

	await clashApi(c.cn_port || '9090', c.dashboard_password || '', 'POST', '/cache/fakeip/flush');
	nat.event(tr('Fake-IP cache flushed'), 'ok', null, 2000);
}

function ocSubObj(sid, preset) {
	const s = data.section('openclash', sid) || {};

	return nat.uciObject({
		cfg: 'openclash', type: 'config_subscribe', sid, kind: 'ocsub', title: 'OpenClash Subscription', icon: 'vpn',
		name: s.name || sid || '', namer: (v) => v.name,
		preset: Object.assign({ '.on': true, sub_convert: false }, preset),
		toggle: { o: 'enabled', def: true },
		tabs: [ { title: 'General', fields: [
			{ id: 'name', label: 'Name', req: true },
			{ id: 'address', label: 'URL', req: true, placeholder: 'https://...' },
			{ id: 'sub_ua', label: 'User-Agent', opt: true, placeholder: 'clash.meta' },
			{ id: 'sub_convert', label: 'Subscribe Convert', type: 'check', def: false }
		] } ]
	});
}

function ocSettingsObj() {
	const c = ocCfg();

	return uciReload({
		cfg: 'openclash', type: 'openclash', sid: () => c['.name'], make: () => 'config', virtual: {},
		kind: 'ocset', title: 'OpenClash Settings', icon: 'vpn', name: '', fixed: true, gone: () => false, path: '@openclash/settings:1',
		tabs: [ { title: 'General', fields: [
			{ id: 'enable', label: 'Enabled', type: 'check', def: false },
			{ id: 'en_mode', label: 'Core Mode', type: 'combo', def: 'fake-ip', items: [
				{ value: 'fake-ip', text: tr('Fake-IP (Redir)') },
				{ value: 'redir-host', text: tr('Redir-Host') },
				{ value: 'fake-ip-tun', text: tr('Fake-IP (TUN)') },
				{ value: 'redir-host-tun', text: tr('Redir-Host (TUN)') },
				{ value: 'fake-ip-mix', text: tr('Fake-IP (Mixed)') },
				{ value: 'redir-host-mix', text: tr('Redir-Host (Mixed)') }
			] },
			{ id: 'cn_port', label: 'API Port', opt: true, valid: 'port', placeholder: '9090' },
			{ id: 'dashboard_password', label: 'Dashboard Secret', type: 'secret', opt: true },
			{ id: 'mixed_port', label: 'Mixed Port', opt: true, valid: 'port', placeholder: '7893' },
			{ id: 'config_path', label: 'Config File', opt: true }
		] } ]
	}, 'openclash', 'restart', [ 'lede_oc_api' ]);
}

const openclash = {
	id: 'openclash', title: 'OpenClash', icon: 'vpn', pages: { 'admin/services/openclash': 'proxies' },
	tabs: [
		{
			id: 'proxies', title: 'Proxy Groups', src: [ 'lede_oc_api', 'uci:openclash', 'rc', 'procs' ], wait: [ 'uci:openclash' ],
			cols: [
				{ id: 'g', text: 'Group' }, { id: 't', text: 'Type' }, { id: 'now', text: 'Current Node' },
				{ id: 'cnt', text: 'Candidates', align: 'right' }, { id: 'd', text: 'Delay', align: 'right' }
			],
			rows: () => {
				const prx = get('lede_oc_api')?.proxies || {};
				const groups = Object.values(prx).filter((p) => Array.isArray(p?.all) && p.all.length && p.name != 'GLOBAL');

				return groups.map((g) => {
					const cur = g.now ? prx[g.now] : null;
					const hist = cur?.history || g.history || [];
					const delay = hist.length ? hist[hist.length - 1].delay : 0;

					return {
						id: g.name, name: g.name, grp: g,
						v: {
							g: { t: g.name, icon: 'globe', icls: g.type == 'Selector' ? 'green' : 'cyan' },
							t: g.type || '', now: g.now || '', cnt: String(g.all.length),
							d: delay > 0 ? delay + ' ms' : ''
						}
					};
				});
			},
			open: (r) => { if (r.grp?.all?.length) nat.run(() => ocSwitchGroup(r.grp.name, r.grp.all, r.grp.now)); },
			actions: (rows) => [
				{ text: 'Select Node', enabled: rows.length == 1 && !!rows[0].grp?.all?.length, click: () => nat.run(() => ocSwitchGroup(rows[0].grp.name, rows[0].grp.all, rows[0].grp.now)) },
				{ text: 'Mode: Rule', click: () => nat.run(() => ocSetMode('rule')) },
				{ text: 'Mode: Global', click: () => nat.run(() => ocSetMode('global')) },
				{ text: 'Mode: Direct', click: () => nat.run(() => ocSetMode('direct')) },
				{ text: 'Flush Fake-IP', click: () => nat.run(ocFlushFakeIp) },
				{ text: 'Start', click: () => nat.run(() => svcAction('openclash', 'start', [ 'lede_oc_api' ])) },
				{ text: 'Stop', click: () => nat.run(() => svcAction('openclash', 'stop', [ 'lede_oc_api' ])) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('openclash', 'restart', [ 'lede_oc_api' ])) },
				{ text: 'View Log', click: () => showLogDialog('OpenClash', () => tailFile('/tmp/openclash.log', 300)) }
			],
			config: () => [
				{ text: 'Dashboard', config: true, click: () => openWebUI(ocCfg().cn_port || '9090', '/ui') },
				{ text: 'Settings', config: true, click: () => nat.openObject(ocSettingsObj()) },
				{ text: 'Open Full LuCI', config: true, click: () => openLuci('admin/services/openclash') }
			]
		},
		{
			id: 'subs', title: 'Subscriptions', src: [ 'uci:openclash' ],
			cols: [ { id: 'f', text: '' }, { id: 'n', text: 'Name' }, { id: 'u', text: 'URL', max: 420 }, { id: 'ua', text: 'User-Agent' } ],
			rows: () => data.sections('openclash', 'config_subscribe').map((s) => {
				const off = !nat.isOn(s.enabled, true);

				return {
					id: s['.name'], sid: s['.name'], name: s.name || s['.name'], disabled: off,
					v: { f: flag(off ? 'X' : 'R'), n: { t: s.name || '', icon: 'link', icls: off ? 'fade' : 'cyan' }, u: s.address || '', ua: s.sub_ua || '' }
				};
			}),
			add: () => ocSubObj(null),
			open: (r) => ocSubObj(r.sid),
			toggle: (rows, on) => nat.uci.toggle('openclash', rows, on, { o: 'enabled', def: true }),
			remove: (rows) => nat.uci.remove('openclash', rows)
		},
		kvTab({
			id: 'status', title: 'Status & Settings', src: [ 'uci:openclash', 'lede_oc_api', 'rc', 'procs' ], wait: [ 'uci:openclash' ],
			cols: KV_COLS,
			rows: () => {
				const c = ocCfg(), api = get('lede_oc_api') || {}, run = api.ok || svcRunning('openclash', /clash|mihomo/i);

				return [
					kvRow('st', 'Status', runText(run), 'svc', run ? 'green' : 'fade'),
					kvRow('ver', 'Version', api.version?.version || '', 'info', 'cyan'),
					kvRow('mode', 'Run Mode', api.configs?.mode || '', 'globe', 'green'),
					kvRow('en', 'Enabled', onOff(nat.isOn(c.enable, false)), 'check', nat.isOn(c.enable, false) ? 'green' : 'fade'),
					kvRow('enm', 'Core Mode', c.en_mode || '', 'wrench', 'cyan'),
					kvRow('port', 'API Port', c.cn_port || '9090', 'link', 'cyan'),
					kvRow('cfg', 'Config File', c.config_path || '', 'file', 'cyan')
				];
			},
			open: () => ocSettingsObj(),
			actions: () => [
				{ text: 'Edit Settings', click: () => nat.openObject(ocSettingsObj()) },
				{ text: 'Dashboard', click: () => openWebUI(ocCfg().cn_port || '9090', '/ui') },
				{ text: 'View Log', click: () => showLogDialog('OpenClash', () => tailFile('/tmp/openclash.log', 300)) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('openclash', 'restart', [ 'lede_oc_api' ])) }
			]
		})
	]
};

/* ========================================================= 11b. Nikki Proxy */

const ubusNikkiVer = optCall('luci.nikki', 'version');
const ubusNikkiApi = optCall('luci.nikki', 'api', [ 'method', 'path', 'body' ]);
const ubusNikkiUpdSub = call('luci.nikki', 'update_subscription', [ 'section_id' ]);
const ubusNikkiLog = optCall('luci.nikki', 'get_log');
const ubusNikkiClearLog = optCall('luci.nikki', 'clear_log');
const ubusMihomoVer = optCall('luci.mihomo', 'version');
const ubusMihomoUpdSub = call('luci.mihomo', 'update_subscription', [ 'section_id' ]);

const nkPkg = () => (data.sections('nikki').length || nat.hasPage('admin/services/nikki')) ? 'nikki' : 'mihomo';
const nkSec = (name) => data.section(nkPkg(), name) || {};

data.define('lede_nikki_info', async () => {
	const pkg = nkPkg();
	const ver = await (pkg == 'nikki' ? ubusNikkiVer() : ubusMihomoVer()).catch(() => null);
	let cfg = null;

	if (pkg == 'nikki')
		cfg = await ubusNikkiApi('GET', '/configs', '').catch(() => null);

	if (!cfg?.mode) {
		const m = nkSec('mixin');

		cfg = await clashApi(m.api_port || '9090', m.api_secret || '', 'GET', '/configs').catch(() => null);
	}

	return { ver: ver || {}, configs: cfg || {} };
}, 5000);

function nkProxySettingsObj() {
	const pkg = nkPkg();

	return uciReload({
		cfg: pkg, type: 'proxy', sid: () => data.section(pkg, 'proxy')?.['.name'], make: () => 'proxy', virtual: {},
		kind: 'nkproxy', title: 'Nikki ' + tr('Proxy Settings'), icon: 'vpn', name: '', fixed: true, gone: () => false, path: '@nikki/proxy:1',
		tabs: [ { title: 'General', fields: [
			{ id: 'transparent_proxy', label: 'Transparent Proxy', type: 'check', def: true },
			{ id: 'tcp_transparent_proxy_mode', label: 'TCP Mode', type: 'combo', def: 'tproxy', items: [ { value: 'redirect', text: tr('Redirect') }, { value: 'tproxy', text: 'TProxy' }, { value: 'tun', text: 'TUN' } ] },
			{ id: 'udp_transparent_proxy_mode', label: 'UDP Mode', type: 'combo', def: 'tproxy', items: [ { value: 'tproxy', text: 'TProxy' }, { value: 'tun', text: 'TUN' } ] },
			{ id: 'ipv4_proxy', label: 'IPv4', type: 'check', def: true },
			{ id: 'ipv6_proxy', label: 'IPv6', type: 'check', def: false },
			{ id: 'router_proxy', label: 'Router Proxy', type: 'check', def: true },
			{ id: 'lan_proxy', label: 'LAN Proxy', type: 'check', def: true }
		] } ]
	}, pkg, 'restart', [ 'lede_nikki_info' ]);
}

function nkSettingsObj() {
	const pkg = nkPkg();

	return uciReload({
		cfg: pkg, type: 'config', sid: () => data.section(pkg, 'config')?.['.name'], make: () => 'config', virtual: {},
		kind: 'nkset', title: 'Nikki ' + tr('Settings'), icon: 'vpn', name: '', fixed: true, gone: () => false, path: '@nikki/settings:1',
		tabs: [ { title: 'General', fields: [
			{ id: 'enabled', label: 'Enabled', type: 'check', def: false },
			{ id: 'profile', label: 'Profile', opt: true },
			{ id: 'scheduled_restart', label: 'Scheduled Restart', type: 'check', def: false },
			{ id: 'cron_expression', label: 'Cron', opt: true, show: (v) => v.scheduled_restart }
		] } ]
	}, pkg, 'restart', [ 'lede_nikki_info' ]);
}

function nkSubObj(sid, preset) {
	const pkg = nkPkg(), s = data.section(pkg, sid) || {};

	return nat.uciObject({
		cfg: pkg, type: 'subscription', sid, kind: 'nksub', title: 'Nikki Subscription', icon: 'vpn',
		name: s.name || sid || '', namer: (v) => v.name, preset,
		tabs: [ { title: 'General', fields: [
			{ id: 'name', label: 'Name', req: true },
			{ id: 'url', label: 'URL', req: true, placeholder: 'https://...' },
			{ id: 'user_agent', label: 'User-Agent', opt: true, placeholder: 'clash.meta' },
			{ id: 'prefer', label: 'Prefer', type: 'combo', def: 'remote', items: [ { value: 'remote', text: tr('Remote') }, { value: 'local', text: tr('Local') } ] }
		] } ]
	});
}

async function nkSetMode(mode) {
	const pkg = nkPkg(), m = nkSec('mixin');
	let ok = false;

	if (pkg == 'nikki') {
		try {
			await ubusNikkiApi('PATCH', '/configs', JSON.stringify({ mode }));
			ok = true;
		}
		catch (e) {}
	}

	if (!ok)
		await clashApi(m.api_port || '9090', m.api_secret || '', 'PATCH', '/configs', { mode });

	await data.refresh('lede_nikki_info');
	nat.event(tr('Mode switched') + ': ' + mode, 'ok', null, 2000);
}

const nikki = {
	id: 'nikki', title: 'Nikki', icon: 'vpn', pages: { 'admin/services/nikki': 'status', 'admin/services/mihomo': 'status' },
	tabs: [
		kvTab({
			id: 'status', title: 'Overview', src: [ 'uci:nikki', 'uci:mihomo', 'lede_nikki_info', 'rc', 'procs' ], wait: [ 'uci:nikki', 'uci:mihomo' ],
			cols: KV_COLS,
			rows: () => {
				const pkg = nkPkg(), c = nkSec('config'), m = nkSec('mixin'), p = nkSec('proxy'), info = get('lede_nikki_info') || {};
				const run = svcRunning(pkg, /mihomo|nikki/i);

				return [
					kvRow('st', 'Status', runText(run), 'svc', run ? 'green' : 'fade'),
					kvRow('ver', 'Version', [ info.ver?.app, info.ver?.core ].filter(Boolean).join(' / '), 'info', 'cyan'),
					kvRow('en', 'Enabled', onOff(nat.isOn(c.enabled, false)), 'check', nat.isOn(c.enabled, false) ? 'green' : 'fade'),
					kvRow('mode', 'Run Mode', info.configs?.mode || m.mode || 'rule', 'globe', 'green'),
					kvRow('prof', 'Profile', c.profile || '', 'file', 'cyan'),
					kvRow('tp', 'Transparent Proxy', onOff(nat.isOn(p.transparent_proxy, true)) + ' (' + [ p.tcp_transparent_proxy_mode || 'tproxy', p.udp_transparent_proxy_mode || 'tproxy' ].join('/') + ')', 'route', 'cyan'),
					kvRow('port', 'API Port', m.api_port || '9090', 'link', 'cyan')
				];
			},
			open: () => nkSettingsObj(),
			actions: () => {
				const pkg = nkPkg();

				return [
					{ text: 'Mode: Rule', click: () => nat.run(() => nkSetMode('rule')) },
					{ text: 'Mode: Global', click: () => nat.run(() => nkSetMode('global')) },
					{ text: 'Mode: Direct', click: () => nat.run(() => nkSetMode('direct')) },
					{ text: 'Start', click: () => nat.run(() => svcAction(pkg, 'start', [ 'lede_nikki_info' ])) },
					{ text: 'Stop', click: () => nat.run(() => svcAction(pkg, 'stop', [ 'lede_nikki_info' ])) },
					{ text: 'Restart', click: () => nat.run(() => svcAction(pkg, 'restart', [ 'lede_nikki_info' ])) },
					{ text: 'View Log', click: () => showLogDialog('Nikki', async () => {
						const r = pkg == 'nikki' ? await ubusNikkiLog().catch(() => null) : null;

						return r?.log || r?.result || await tailFile([ '/var/log/nikki/app.log', '/var/log/nikki/core.log', '/var/log/mihomo/app.log', '/tmp/nikki.log' ], 300);
					}, pkg == 'nikki' ? () => ubusNikkiClearLog() : null) }
				];
			},
			config: () => [
				{ text: 'Dashboard', config: true, click: () => openWebUI(nkSec('mixin').api_port || '9090', '/ui') },
				{ text: 'Settings', config: true, click: () => nat.openObject(nkSettingsObj()) },
				{ text: 'Proxy Settings', config: true, click: () => nat.openObject(nkProxySettingsObj()) },
				{ text: 'Open Full LuCI', config: true, click: () => openLuci([ 'admin/services/nikki', 'admin/services/mihomo' ]) }
			]
		}),
		{
			id: 'subs', title: 'Subscriptions', src: [ 'uci:nikki', 'uci:mihomo' ],
			cols: [ { id: 'n', text: 'Name' }, { id: 'u', text: 'URL', max: 420 }, { id: 'ua', text: 'User-Agent' }, { id: 'p', text: 'Prefer' } ],
			rows: () => data.sections(nkPkg(), 'subscription').map((s) => ({
				id: s['.name'], sid: s['.name'], name: s.name || s['.name'],
				v: { n: { t: s.name || '', icon: 'link', icls: 'cyan' }, u: s.url || '', ua: s.user_agent || '', p: s.prefer || '' }
			})),
			add: () => nkSubObj(null),
			open: (r) => nkSubObj(r.sid),
			remove: (rows) => nat.uci.remove(nkPkg(), rows),
			actions: (rows) => [
				{ text: 'Update Subscription', enabled: rows.length > 0, click: () => nat.run(async () => {
					const fn = nkPkg() == 'nikki' ? ubusNikkiUpdSub : ubusMihomoUpdSub;

					for (const r of rows)
						await fn(r.sid);

					nat.event(tr('Subscription updated'), 'ok', null, 2500);
				}) }
			]
		}
	]
};

/* =================================================== 11c. PassWall / PW2 */

const pwPkg = () => {
	const has1 = nat.hasPage('admin/services/passwall') || data.sections('passwall').length > 0;
	const has2 = nat.hasPage('admin/services/passwall2') || data.sections('passwall2').length > 0;

	return has2 && !has1 ? 'passwall2' : has1 ? 'passwall' : 'passwall2';
};
const pwGlobal = () => data.sections(pwPkg(), 'global')[0] || {};
const pwNodeLabel = (sid) => {
	if (!sid || sid == 'nil' || sid == 'same')
		return sid == 'same' ? tr('Same as TCP') : tr('Disabled');

	const s = data.section(pwPkg(), sid);

	return s ? (s.remarks || [ s.type, s.address, s.port ].filter(Boolean).join(':')) : sid;
};

function pwSettingsObj() {
	const pkg = pwPkg(), is2 = pkg == 'passwall2', g = () => data.sections(pkg, 'global')[0];
	const nodeItems = () => [ { value: 'nil', text: tr('Disabled') } ].concat(data.sections(pkg, 'nodes').map((s) => ({ value: s['.name'], text: s.remarks || s.address || s['.name'], desc: [ s.type, s.group ].filter(Boolean).join(' · ') })));
	const udpItems = () => [ { value: 'nil', text: tr('Disabled') }, { value: 'same', text: tr('Same as TCP') } ].concat(nodeItems().slice(1));
	const fields = [ { id: 'enabled', label: 'Enabled', type: 'check', def: false } ];

	if (is2) {
		fields.push({ id: 'node', label: 'Current Node', type: 'combo', items: nodeItems });
	}
	else {
		const pwModeItems = [
			{ value: 'disable', text: tr('Disabled') },
			{ value: 'gfwlist', text: tr('GFW List') },
			{ value: 'chnroute', text: tr('China Route') },
			{ value: 'returnhome', text: tr('Return Home') },
			{ value: 'global', text: tr('Global') }
		];

		fields.push(
			{ id: 'tcp_node', label: 'TCP Node', type: 'combo', items: nodeItems },
			{ id: 'udp_node', label: 'UDP Node', type: 'combo', items: udpItems },
			{ id: 'tcp_proxy_mode', label: 'TCP Proxy Mode', type: 'combo', def: 'chnroute', items: pwModeItems },
			{ id: 'udp_proxy_mode', label: 'UDP Proxy Mode', type: 'combo', def: 'chnroute', items: pwModeItems }
		);
	}

	fields.push({ id: 'socks_enabled', label: 'SOCKS', type: 'check', def: false });

	return uciReload({
		cfg: pkg, type: 'global', sid: () => g()?.['.name'], virtual: {},
		kind: 'pwset', title: (is2 ? 'PassWall 2' : 'PassWall') + ' ' + tr('Settings'), icon: 'vpn', name: '', fixed: true, gone: () => false, path: '@passwall/settings:1',
		tabs: [ { title: 'General', fields } ]
	}, pkg, 'restart');
}

function pwSubObj(sid, preset) {
	const pkg = pwPkg(), s = data.section(pkg, sid) || {};

	return nat.uciObject({
		cfg: pkg, type: 'subscribe_list', sid, kind: 'pwsub', title: 'PassWall Subscription', icon: 'vpn',
		name: s.remark || sid || '', namer: (v) => v.remark, preset: Object.assign({ auto_update: false }, preset),
		tabs: [ { title: 'General', fields: [
			{ id: 'remark', label: 'Name', req: true },
			{ id: 'url', label: 'URL', req: true, placeholder: 'https://...' },
			{ id: 'auto_update', label: 'Auto Update', type: 'check', def: false },
			{ id: 'ua', label: 'User-Agent', opt: true }
		] } ]
	});
}

async function pwActivate(sid, field) {
	const pkg = pwPkg(), g = pwGlobal();

	if (!g['.name'])
		throw new Error(tr('Global section not found'));

	const key = field || (pkg == 'passwall2' ? 'node' : 'tcp_node');

	await data.commit(tr('Set Active Node') + ': ' + pwNodeLabel(sid), (tx) => tx.set(pkg, g['.name'], { enabled: '1', [key]: sid }));
	await svcAction(pkg, 'restart');
}

const passwall = {
	id: 'passwall', title: 'PassWall', icon: 'vpn',
	pages: { 'admin/services/passwall': 'nodes', 'admin/services/passwall2': 'nodes' },
	tabs: [
		{
			id: 'nodes', title: 'Nodes', src: [ 'uci:passwall', 'uci:passwall2', 'rc', 'procs' ], wait: [ 'uci:passwall', 'uci:passwall2' ],
			cols: [
				{ id: 'f', text: '' }, { id: 'rem', text: 'Name' }, { id: 't', text: 'Type' },
				{ id: 'p', text: 'Protocol' }, { id: 'addr', text: 'Address' }, { id: 'port', text: 'Port', align: 'right' },
				{ id: 'grp', text: 'Group' }
			],
			quickFilter: { id: 'grp', width: 110, title: 'Group', items: (rows) => [ { value: '', text: tr('All groups') } ].concat(uniq(rows.map((r) => r.grp)).sort().map((g) => ({ value: g, text: g }))), match: (r, v) => r.grp == v },
			rows: () => {
				const pkg = pwPkg(), g = pwGlobal(), act1 = pkg == 'passwall2' ? g.node : g.tcp_node, act2 = pkg == 'passwall' ? g.udp_node : null;

				return data.sections(pkg, 'nodes').map((s) => {
					const isAct = s['.name'] == act1 || s['.name'] == act2;

					return {
						id: s['.name'], sid: s['.name'], name: s.remarks || s.address || s['.name'], grp: s.group || 'default',
						v: {
							f: flag(isAct ? 'A' : ''),
							rem: { t: s.remarks || s.address || s['.name'], icon: 'globe', icls: isAct ? 'green' : 'cyan' },
							t: s.type || '', p: s.protocol || '', addr: s.address || '', port: s.port || '', grp: s.group || 'default'
						}
					};
				});
			},
			actions: (rows) => {
				const pkg = pwPkg(), is2 = pkg == 'passwall2';

				return [
					{ text: 'Set Active Node', enabled: rows.length == 1, click: () => nat.run(() => pwActivate(rows[0].sid)) },
					!is2 ? { text: 'Set UDP Node', enabled: rows.length == 1, click: () => nat.run(() => pwActivate(rows[0].sid, 'udp_node')) } : null,
					{ text: 'Start', click: () => nat.run(() => svcAction(pkg, 'start')) },
					{ text: 'Stop', click: () => nat.run(() => svcAction(pkg, 'stop')) },
					{ text: 'Restart', click: () => nat.run(() => svcAction(pkg, 'restart')) },
					{ text: 'View Log', click: () => showLogDialog(is2 ? 'PassWall 2' : 'PassWall', () => tailFile([ '/tmp/log/' + pkg + '.log', '/tmp/log/passwall.log', '/tmp/log/passwall2.log' ], 300)) }
				];
			},
			config: () => [
				{ text: 'Settings', config: true, click: () => nat.openObject(pwSettingsObj()) },
				{ text: 'Open Full LuCI', config: true, click: () => openLuci([ 'admin/services/passwall2', 'admin/services/passwall' ]) }
			]
		},
		{
			id: 'subs', title: 'Subscriptions', src: [ 'uci:passwall', 'uci:passwall2' ],
			cols: [ { id: 'n', text: 'Name' }, { id: 'u', text: 'URL', max: 420 }, { id: 'au', text: 'Auto Update' } ],
			rows: () => data.sections(pwPkg(), 'subscribe_list').map((s) => ({
				id: s['.name'], sid: s['.name'], name: s.remark || s['.name'],
				v: { n: { t: s.remark || '', icon: 'link', icls: 'cyan' }, u: s.url || '', au: yn(nat.isOn(s.auto_update, false)) }
			})),
			add: () => pwSubObj(null),
			open: (r) => pwSubObj(r.sid),
			remove: (rows) => nat.uci.remove(pwPkg(), rows),
			actions: () => [
				{ text: 'Update Subscriptions', click: () => nat.run(async () => {
					const pkg = pwPkg();
					const lua = await findBin('/usr/bin/lua', '/usr/bin/luajit');

					if (!lua)
						throw new Error(tr('Not available'));

					await safeExec(lua, [ '/usr/share/' + pkg + '/subscribe.lua', 'start' ]);
					await data.refresh('uci:' + pkg);
					nat.event(tr('Subscription updated'), 'ok', null, 2500);
				}) }
			]
		},
		kvTab({
			id: 'status', title: 'Status & Settings', src: [ 'uci:passwall', 'uci:passwall2', 'rc', 'procs' ], wait: [ 'uci:passwall', 'uci:passwall2' ],
			cols: KV_COLS,
			rows: () => {
				const pkg = pwPkg(), is2 = pkg == 'passwall2', g = pwGlobal(), run = svcRunning(pkg, /xray|sing-box|v2ray|hysteria|ss-redir|passwall/i);

				return [
					kvRow('eng', 'Engine', is2 ? 'PassWall 2' : 'PassWall', 'info', 'cyan'),
					kvRow('st', 'Status', runText(run), 'svc', run ? 'green' : 'fade'),
					kvRow('en', 'Enabled', onOff(nat.isOn(g.enabled, false)), 'check', nat.isOn(g.enabled, false) ? 'green' : 'fade'),
					is2 ? kvRow('nd', 'Current Node', pwNodeLabel(g.node), 'globe', 'green') : kvRow('tcp', 'TCP Node', pwNodeLabel(g.tcp_node), 'globe', 'green'),
					!is2 ? kvRow('udp', 'UDP Node', pwNodeLabel(g.udp_node), 'globe', 'cyan') : null,
					!is2 ? kvRow('pm', 'Proxy Mode', [ g.tcp_proxy_mode, g.udp_proxy_mode ].filter(Boolean).join(' / '), 'route', 'cyan') : null
				].filter(Boolean);
			},
			open: () => pwSettingsObj(),
			actions: () => [
				{ text: 'Edit Settings', click: () => nat.openObject(pwSettingsObj()) },
				{ text: 'Restart', click: () => nat.run(() => svcAction(pwPkg(), 'restart')) }
			]
		})
	]
};

/* ======================================================== 11d. HomeProxy */

const ubusHpCheck = optCall('luci.homeproxy', 'connection_check', [ 'site' ]);
const ubusHpLogClean = optCall('luci.homeproxy', 'log_clean', [ 'type' ]);

const hpCfg = () => data.section('homeproxy', 'config') || data.sections('homeproxy', 'homeproxy')[0] || {};
const hpNodeName = (sid) => {
	if (!sid || sid == 'nil' || sid == 'same')
		return sid == 'same' ? tr('Same as TCP') : tr('Disabled');

	const s = data.section('homeproxy', sid);

	return s ? (s.label || [ s.type, s.address, s.port ].filter(Boolean).join(':')) : sid;
};

function hpSettingsObj() {
	const nodeItems = () => [ { value: 'nil', text: tr('Disabled') } ].concat(data.sections('homeproxy', 'node').map((s) => ({ value: s['.name'], text: s.label || s.address || s['.name'], desc: s.type })));
	const udpItems = () => [ { value: 'nil', text: tr('Disabled') }, { value: 'same', text: tr('Same as TCP') } ].concat(nodeItems().slice(1));

	return uciReload({
		cfg: 'homeproxy', type: 'homeproxy', sid: () => hpCfg()['.name'], make: () => 'config', virtual: {},
		kind: 'hpset', title: 'HomeProxy ' + tr('Settings'), icon: 'vpn', name: '', fixed: true, gone: () => false, path: '@homeproxy/settings:1',
		tabs: [ { title: 'General', fields: [
			{ id: 'main_node', label: 'Main Node', type: 'combo', items: nodeItems },
			{ id: 'main_udp_node', label: 'Main UDP Node', type: 'combo', items: udpItems },
			{ id: 'routing_mode', label: 'Routing Mode', type: 'combo', def: 'bypass_mainland_china', items: [
				{ value: 'bypass_mainland_china', text: tr('Bypass Mainland China') },
				{ value: 'gfwlist', text: tr('GFW List') },
				{ value: 'proxy_mainland_china', text: tr('Proxy Mainland China') },
				{ value: 'global', text: tr('Global') },
				{ value: 'custom', text: tr('Custom') }
			] },
			{ id: 'proxy_mode', label: 'Proxy Mode', type: 'combo', def: 'redirect_tproxy', items: [
				{ value: 'redirect_tproxy', text: 'Redirect + TProxy' },
				{ value: 'redirect_tun', text: 'Redirect + TUN' },
				{ value: 'tun', text: 'TUN' }
			] },
			{ id: 'ipv6_support', label: 'IPv6 Support', type: 'check', def: false }
		] } ]
	}, 'homeproxy', 'restart');
}

async function hpConnTest() {
	const sites = [ [ 'baidu', 'Baidu' ], [ 'google', 'Google' ], [ 'github', 'GitHub' ], [ 'youtube', 'YouTube' ] ];
	const box = E('div', { 'style': 'display:grid;grid-template-columns:120px 1fr;gap:8px;min-width:260px' });
	const cells = {};

	sites.forEach(([ k, label ]) => {
		const v = E('span', { 'style': 'color:var(--fade)' }, [ tr('Testing...') ]);

		cells[k] = v;
		box.append(E('b', {}, [ label ]), v);
	});

	const run = async () => {
		await Promise.all(sites.map(async ([ k ]) => {
			try {
				const r = await ubusHpCheck(k);
				const ok = !!(r?.result === true || r?.result === 1 || r === true);

				cells[k].textContent = tr(ok ? 'Reachable' : 'Unreachable');
				cells[k].style.color = ok ? 'var(--greenicon)' : 'var(--error)';
			}
			catch (e) {
				cells[k].textContent = tr('Not available');
				cells[k].style.color = 'var(--fade)';
			}
		}));
	};

	run();
	await wb.dialog({ title: tr('Connectivity Test') + ' - HomeProxy', body: box, buttons: [ { text: tr('Refresh'), click: run }, { text: tr('Close'), cls: 'accent', value: true, focus: true } ] });
}

const homeproxy = {
	id: 'homeproxy', title: 'HomeProxy', icon: 'vpn', pages: { 'admin/services/homeproxy': 'nodes' },
	tabs: [
		{
			id: 'nodes', title: 'Nodes', src: [ 'uci:homeproxy', 'rc', 'procs' ], wait: [ 'uci:homeproxy' ],
			cols: [
				{ id: 'f', text: '' }, { id: 'lbl', text: 'Name' }, { id: 't', text: 'Protocol' },
				{ id: 'addr', text: 'Address' }, { id: 'port', text: 'Port', align: 'right' }, { id: 'grp', text: 'Group' }
			],
			rows: () => {
				const c = hpCfg();

				return data.sections('homeproxy', 'node').map((s) => {
					const act = s['.name'] == c.main_node || s['.name'] == c.main_udp_node;

					return {
						id: s['.name'], sid: s['.name'], name: s.label || s.address || s['.name'],
						v: {
							f: flag(act ? 'A' : ''),
							lbl: { t: s.label || s.address || s['.name'], icon: 'globe', icls: act ? 'green' : 'cyan' },
							t: s.type || '', addr: s.address || '', port: s.port || '', grp: s.group || ''
						}
					};
				});
			},
			actions: (rows) => [
				{ text: 'Set Main Node', enabled: rows.length == 1, click: () => nat.run(async () => {
					const c = hpCfg();

					await data.commit(tr('Set Main Node') + ': ' + rows[0].name, (tx) => tx.set('homeproxy', c['.name'] || 'config', { main_node: rows[0].sid }));
					await svcAction('homeproxy', 'restart');
				}) },
				{ text: 'Test Connectivity', click: () => nat.run(hpConnTest) },
				{ text: 'Start', click: () => nat.run(() => svcAction('homeproxy', 'start')) },
				{ text: 'Stop', click: () => nat.run(() => svcAction('homeproxy', 'stop')) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('homeproxy', 'restart')) },
				{ text: 'View Log', click: () => showLogDialog('HomeProxy', () => tailFile([ '/var/run/homeproxy/homeproxy.log', '/var/run/homeproxy/sing-box-c.log' ], 300), async () => {
					await ubusHpLogClean('homeproxy').catch(() => {});
					await ubusHpLogClean('sing-box-c').catch(() => {});
				}) }
			],
			config: () => [
				{ text: 'Settings', config: true, click: () => nat.openObject(hpSettingsObj()) },
				{ text: 'Open Full LuCI', config: true, click: () => openLuci('admin/services/homeproxy') }
			]
		},
		kvTab({
			id: 'status', title: 'Status & Settings', src: [ 'uci:homeproxy', 'rc', 'procs' ], wait: [ 'uci:homeproxy' ],
			cols: KV_COLS,
			rows: () => {
				const c = hpCfg(), srv = data.section('homeproxy', 'server') || {};
				const procs = get('procs') || [];
				const runC = procs.some((p) => /sing-box.*sing-box-c|homeproxy.*client/i.test(String(p.COMMAND || ''))) || svcRunning('homeproxy', /sing-box/i);
				const runS = procs.some((p) => /sing-box.*sing-box-s|homeproxy.*server/i.test(String(p.COMMAND || '')));

				return [
					kvRow('c', 'Client (sing-box-c)', runText(runC), 'svc', runC ? 'green' : 'fade'),
					kvRow('s', 'Server (sing-box-s)', runText(runS), 'svc', runS ? 'green' : 'fade'),
					kvRow('mn', 'Main Node', hpNodeName(c.main_node), 'globe', 'green'),
					kvRow('un', 'Main UDP Node', hpNodeName(c.main_udp_node), 'globe', 'cyan'),
					kvRow('rm', 'Routing Mode', c.routing_mode || '', 'route', 'cyan'),
					kvRow('pm', 'Proxy Mode', c.proxy_mode || '', 'wrench', 'cyan'),
					kvRow('v6', 'IPv6 Support', yn(nat.isOn(c.ipv6_support, false)), 'info', 'cyan'),
					kvRow('se', 'Server Enabled', yn(nat.isOn(srv.enabled, false)), 'info', 'cyan')
				];
			},
			open: () => hpSettingsObj(),
			actions: () => [
				{ text: 'Edit Settings', click: () => nat.openObject(hpSettingsObj()) },
				{ text: 'Test Connectivity', click: () => nat.run(hpConnTest) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('homeproxy', 'restart')) }
			]
		})
	]
};

/* ================================================= 11e. ShadowSocksR Plus+ */

const ssrGlobal = () => data.sections('shadowsocksr', 'global')[0] || {};
const ssrServerName = (sid) => {
	if (!sid || sid == 'nil' || sid == 'same')
		return sid == 'same' ? tr('Same as TCP') : tr('Disabled');

	const s = data.section('shadowsocksr', sid);

	return s ? (s.alias || [ s.type, s.server, s.server_port ].filter(Boolean).join(':')) : sid;
};

function ssrSettingsObj() {
	const g = () => data.sections('shadowsocksr', 'global')[0];
	const items = () => [ { value: 'nil', text: tr('Disabled') } ].concat(data.sections('shadowsocksr', 'servers').map((s) => ({ value: s['.name'], text: s.alias || s.server || s['.name'], desc: s.type })));
	const udpItems = () => [ { value: 'nil', text: tr('Disabled') }, { value: 'same', text: tr('Same as TCP') } ].concat(items().slice(1));

	return uciReload({
		cfg: 'shadowsocksr', type: 'global', sid: () => g()?.['.name'], virtual: {},
		kind: 'ssrset', title: 'ShadowSocksR Plus+ ' + tr('Settings'), icon: 'vpn', name: '', fixed: true, gone: () => false, path: '@ssrplus/settings:1',
		tabs: [ { title: 'General', fields: [
			{ id: 'global_server', label: 'Active Server', type: 'combo', items },
			{ id: 'udp_relay_server', label: 'UDP Relay', type: 'combo', items: udpItems },
			{ id: 'run_mode', label: 'Run Mode', type: 'combo', def: 'router', keep: true, items: [
				{ value: 'gfw', text: tr('GFW List') },
				{ value: 'router', text: tr('Bypass Mainland China') },
				{ value: 'all', text: tr('Global') },
				{ value: 'oversea', text: tr('Return Home') }
			] },
			{ id: 'pdnsd_enable', label: 'DNS Resolve Mode', type: 'combo', def: '1', items: [ { value: '0', text: tr('Use DNS Tunnel') }, { value: '1', text: 'PDNSD' }, { value: '2', text: 'DNS2SOCKS' } ] },
			{ id: 'tunnel_forward', label: 'Upstream DNS', opt: true, placeholder: '8.8.4.4:53' },
			{ id: 'monitor_enable', label: 'Monitor', type: 'check', def: true }
		] } ]
	}, 'shadowsocksr', 'restart');
}

const ssrplus = {
	id: 'ssrplus', title: 'ShadowSocksR Plus+', icon: 'vpn',
	pages: { 'admin/services/shadowsocksr': 'servers', 'admin/services/ssr-plus': 'servers' },
	tabs: [
		{
			id: 'servers', title: 'Servers', src: [ 'uci:shadowsocksr', 'rc', 'procs' ], wait: [ 'uci:shadowsocksr' ],
			cols: [
				{ id: 'f', text: '' }, { id: 'al', text: 'Alias' }, { id: 't', text: 'Type' },
				{ id: 'srv', text: 'Server' }, { id: 'port', text: 'Port', align: 'right' }, { id: 'p', text: 'Protocol' }
			],
			rows: () => {
				const g = ssrGlobal();

				return data.sections('shadowsocksr', 'servers').map((s) => {
					const act = s['.name'] == g.global_server || s['.name'] == g.udp_relay_server;

					return {
						id: s['.name'], sid: s['.name'], name: s.alias || s.server || s['.name'],
						v: {
							f: flag(act ? 'A' : ''),
							al: { t: s.alias || s.server || s['.name'], icon: 'globe', icls: act ? 'green' : 'cyan' },
							t: s.type || '', srv: s.server || '', port: s.server_port || '',
							p: s.v2ray_protocol || s.encrypt_method_ss || s.encrypt_method || ''
						}
					};
				});
			},
			actions: (rows) => [
				{ text: 'Set Active Server', enabled: rows.length == 1, click: () => nat.run(async () => {
					const g = ssrGlobal();

					await data.commit(tr('Set Active Server') + ': ' + rows[0].name, (tx) => tx.set('shadowsocksr', g['.name'], { global_server: rows[0].sid }));
					await svcAction('shadowsocksr', 'restart');
				}) },
				{ text: 'Disable Proxy', click: () => nat.run(async () => {
					const g = ssrGlobal();

					if (g['.name'])
						await data.commit(tr('Disable Proxy'), (tx) => tx.set('shadowsocksr', g['.name'], { global_server: 'nil' }));

					await svcAction('shadowsocksr', 'restart');
				}) },
				{ text: 'Start', click: () => nat.run(() => svcAction('shadowsocksr', 'start')) },
				{ text: 'Stop', click: () => nat.run(() => svcAction('shadowsocksr', 'stop')) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('shadowsocksr', 'restart')) },
				{ text: 'View Log', click: () => showLogDialog('ShadowSocksR Plus+', () => tailFile('/tmp/ssrplus.log', 300)) }
			],
			config: () => [
				{ text: 'Settings', config: true, click: () => nat.openObject(ssrSettingsObj()) },
				{ text: 'Open Full LuCI', config: true, click: () => openLuci([ 'admin/services/shadowsocksr', 'admin/services/ssr-plus' ]) }
			]
		},
		kvTab({
			id: 'status', title: 'Status & Settings', src: [ 'uci:shadowsocksr', 'rc', 'procs' ], wait: [ 'uci:shadowsocksr' ],
			cols: KV_COLS,
			rows: () => {
				const g = ssrGlobal(), run = svcRunning('shadowsocksr', /ssr-redir|ss-redir|xray|v2ray|trojan/i);

				return [
					kvRow('st', 'Status', runText(run), 'svc', run ? 'green' : 'fade'),
					kvRow('srv', 'Active Server', ssrServerName(g.global_server), 'globe', g.global_server && g.global_server != 'nil' ? 'green' : 'fade'),
					kvRow('udp', 'UDP Relay', ssrServerName(g.udp_relay_server), 'globe', 'cyan'),
					kvRow('rm', 'Run Mode', g.run_mode || 'router', 'route', 'cyan'),
					kvRow('dns', 'Upstream DNS', g.tunnel_forward || '', 'info', 'cyan')
				];
			},
			open: () => ssrSettingsObj(),
			actions: () => [
				{ text: 'Edit Settings', click: () => nat.openObject(ssrSettingsObj()) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('shadowsocksr', 'restart')) }
			]
		})
	]
};

/* ======================================================== 12a. AdGuardHome */

function aghSchema() {
	if (data.sections('AdGuardHome').length > 0)
		return { cfg: 'AdGuardHome', type: 'AdGuardHome', init: 'AdGuardHome', camel: true };

	return { cfg: 'adguardhome', type: 'adguardhome', init: 'adguardhome', camel: false };
}

const adguardhome = {
	id: 'adguardhome', title: 'AdGuardHome', icon: 'dns',
	pages: { 'admin/services/adguardhome': '', 'admin/services/AdGuardHome': '' },
	src: [ 'uci:AdGuardHome', 'uci:adguardhome', 'rc', 'procs' ],
	object: () => {
		const sch = aghSchema();
		const sec = () => data.section(sch.cfg, sch.camel ? 'AdGuardHome' : 'config') || data.sections(sch.cfg, sch.type)[0] || {};
		const running = () => svcRunning([ 'AdGuardHome', 'adguardhome' ], /AdGuardHome/i);
		const portOf = () => sec().httpport || sec().port || '3000';

		return uciReload({
			cfg: sch.cfg, type: sch.type, sid: () => sec()['.name'], make: () => sch.camel ? 'AdGuardHome' : 'config', virtual: {},
			kind: 'adguardhome', title: 'AdGuardHome', icon: 'dns', name: '', fixed: true, gone: () => false,
			src: [ 'rc', 'procs' ],
			flags: () => [ [ 'running', running() ], [ 'stopped', !running(), 'd' ] ],
			actions: [
				{ text: 'Open WebUI', click: () => openWebUI(portOf(), '/') },
				{ text: 'Start', click: () => svcAction(sch.init, 'start') },
				{ text: 'Stop', click: () => svcAction(sch.init, 'stop') },
				{ text: 'Restart', click: () => svcAction(sch.init, 'restart') },
				{ text: 'View Log', click: () => showLogDialog('AdGuardHome', () => tailFile([ sec().logfile, sec().log_file, '/var/log/AdGuardHome.log', '/tmp/AdGuardHome.log' ], 300)) },
				{ text: 'Open Full LuCI', click: () => openLuci([ 'admin/services/adguardhome', 'admin/services/AdGuardHome' ]) }
			],
			tabs: [ { title: 'General', fields: [
				{ label: 'Status', live: () => tr(running() ? 'running' : 'stopped') },
				{ label: 'Schema', live: () => sch.camel ? 'AdGuardHome (LEDE)' : 'adguardhome (ImmortalWrt)' },
				{ label: 'WebUI', live: () => 'http://' + location.hostname + ':' + portOf() },
				{ type: 'sep' },
				{ id: 'enabled', label: 'Enabled', type: 'check', def: false },
				{ id: sch.camel ? 'httpport' : 'port', label: 'WebUI Port', opt: true, valid: 'port', placeholder: '3000' },
				{ id: 'redirect', label: 'Redirect Mode', type: 'combo', def: 'none', items: [
					{ value: 'none', text: tr('none') },
					{ value: 'dnsmasq-upstream', text: tr('Dnsmasq Upstream') },
					{ value: 'redirect', text: tr('Redirect Port 53') },
					{ value: 'exchange', text: tr('Replace Dnsmasq on Port 53') }
				] },
				{ id: sch.camel ? 'binpath' : 'bin_path', label: 'Binary Path', opt: true, placeholder: '/usr/bin/AdGuardHome/AdGuardHome' },
				{ id: sch.camel ? 'configpath' : 'config_file', label: 'Config File', opt: true, placeholder: '/etc/AdGuardHome.yaml' },
				{ id: sch.camel ? 'workdir' : 'work_dir', label: 'Work Directory', opt: true, placeholder: '/usr/bin/AdGuardHome' },
				{ id: sch.camel ? 'logfile' : 'log_file', label: 'Log File', opt: true, placeholder: 'syslog' }
			] } ]
		}, sch.init, 'restart');
	}
};

/* =========================================================== 12b. SmartDNS */

const sdSec = () => data.sections('smartdns', 'smartdns')[0] || {};

function sdServerObj(sid, preset) {
	const s = data.section('smartdns', sid) || {};

	return uciReload({
		cfg: 'smartdns', type: 'server', sid, kind: 'sdserver', title: 'SmartDNS Server', icon: 'dns',
		name: s.name || s.ip || sid || '', namer: (v) => v.name || v.ip,
		preset: Object.assign({ '.on': true, type: 'udp' }, preset),
		toggle: { o: 'enabled', def: true },
		tabs: [ { title: 'General', fields: [
			{ id: 'name', label: 'Name', opt: true },
			{ id: 'ip', label: 'Address', req: true, placeholder: '223.5.5.5 or https://dns.alidns.com/dns-query' },
			{ id: 'port', label: 'Port', opt: true, valid: 'port', placeholder: 'default' },
			{ id: 'type', label: 'Type', type: 'combo', def: 'udp', keep: true, items: [ 'udp', 'tcp', 'tls', 'https' ] },
			{ id: 'server_group', label: 'Group', opt: true },
			{ id: 'blacklist_ip', label: 'Blacklist IP', type: 'check', def: false },
			{ id: 'addition_arg', label: 'Additional Arguments', opt: true }
		] } ]
	}, 'smartdns', 'restart');
}

function sdSettingsObj() {
	return uciReload({
		cfg: 'smartdns', type: 'smartdns', sid: () => sdSec()['.name'], virtual: {},
		kind: 'sdset', title: 'SmartDNS ' + tr('Settings'), icon: 'dns', name: '', fixed: true, gone: () => false, path: '@smartdns/settings:1',
		tabs: [ { title: 'General', fields: [
			{ id: 'enabled', label: 'Enabled', type: 'check', def: false },
			{ id: 'server_name', label: 'Name', opt: true, placeholder: 'smartdns' },
			{ id: 'port', label: 'Listen Port', opt: true, valid: 'port', placeholder: '6053' },
			{ id: 'auto_set_dnsmasq', label: 'Auto Set Dnsmasq', type: 'check', def: true },
			{ id: 'cache_size', label: 'Cache Size', opt: true, valid: 'uint', placeholder: '4096' },
			{ id: 'speed_check_mode', label: 'Speed Check Mode', opt: true, placeholder: 'ping,tcp:80,tcp:443' },
			{ id: 'prefetch_domain', label: 'Prefetch Domain', type: 'check', def: false },
			{ id: 'serve_expired', label: 'Serve Expired', type: 'check', def: true },
			{ id: 'dualstack_ip_selection', label: 'Dual-Stack Selection', type: 'check', def: true },
			{ id: 'force_aaaa_soa', label: 'Force AAAA SOA', type: 'check', def: false },
			{ id: 'ui_enable', label: 'WebUI', type: 'check', def: false },
			{ id: 'ui_port', label: 'WebUI Port', opt: true, valid: 'port', placeholder: '6080', show: (v) => v.ui_enable }
		] } ]
	}, 'smartdns', 'restart');
}

async function sdReadLog() {
	const callBin = await findBin('/usr/libexec/smartdns-call', '/usr/bin/smartdns-call');

	if (callBin) {
		const r = await safeExec(callBin, [ 'tail' ]);

		if (!r.code && r.stdout.trim())
			return r.stdout;
	}

	return tailFile([ '/var/log/smartdns/smartdns.log', '/tmp/smartdns.log' ], 300);
}

const smartdns = {
	id: 'smartdns', title: 'SmartDNS', icon: 'dns', pages: { 'admin/services/smartdns': 'servers' },
	tabs: [
		{
			id: 'servers', title: 'Upstream Servers', src: [ 'uci:smartdns', 'rc', 'procs' ], wait: [ 'uci:smartdns' ],
			cols: [
				{ id: 'f', text: '' }, { id: 'n', text: 'Name' }, { id: 'ip', text: 'Address', max: 320 },
				{ id: 'p', text: 'Port', align: 'right' }, { id: 't', text: 'Type' }, { id: 'g', text: 'Group' }
			],
			rows: () => data.sections('smartdns', 'server').map((s) => {
				const off = !nat.isOn(s.enabled, true);

				return {
					id: s['.name'], sid: s['.name'], name: s.name || s.ip || s['.name'], disabled: off,
					v: {
						f: flag(off ? 'X' : 'R'),
						n: { t: s.name || s.ip || '', icon: 'globe', icls: off ? 'fade' : 'green' },
						ip: s.ip || '', p: s.port || '', t: String(s.type || 'udp').toUpperCase(), g: s.server_group || ''
					}
				};
			}),
			add: () => sdServerObj(null),
			open: (r) => sdServerObj(r.sid),
			toggle: (rows, on) => nat.uci.toggle('smartdns', rows, on, { o: 'enabled', def: true }).then(() => svcAction('smartdns', 'restart').catch(() => {})),
			remove: (rows) => nat.uci.remove('smartdns', rows).then(() => svcAction('smartdns', 'restart').catch(() => {})),
			actions: () => [
				{ text: 'Start', click: () => nat.run(() => svcAction('smartdns', 'start')) },
				{ text: 'Stop', click: () => nat.run(() => svcAction('smartdns', 'stop')) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('smartdns', 'restart')) },
				{ text: 'View Log', click: () => showLogDialog('SmartDNS', sdReadLog) }
			],
			config: () => {
				const s = sdSec(), uiOn = nat.isOn(s.ui_enable, false) || !!s.ui_port;

				return [
					uiOn ? { text: 'Open WebUI', config: true, click: () => openWebUI(s.ui_port || '6080', '/') } : null,
					{ text: 'Settings', config: true, click: () => nat.openObject(sdSettingsObj()) },
					{ text: 'Open Full LuCI', config: true, click: () => openLuci('admin/services/smartdns') }
				];
			}
		},
		kvTab({
			id: 'settings', title: 'Settings', src: [ 'uci:smartdns', 'rc', 'procs' ], wait: [ 'uci:smartdns' ],
			cols: KV_COLS,
			rows: () => {
				const s = sdSec(), run = svcRunning('smartdns', /smartdns/i);

				return [
					kvRow('st', 'Status', runText(run), 'svc', run ? 'green' : 'fade'),
					kvRow('en', 'Enabled', onOff(nat.isOn(s.enabled, false)), 'check', nat.isOn(s.enabled, false) ? 'green' : 'fade'),
					kvRow('p', 'Listen Port', s.port || '6053', 'link', 'cyan'),
					kvRow('dm', 'Auto Set Dnsmasq', yn(nat.isOn(s.auto_set_dnsmasq, true)), 'info', 'cyan'),
					kvRow('cs', 'Cache Size', s.cache_size || '4096', 'info', 'cyan'),
					kvRow('sc', 'Speed Check Mode', s.speed_check_mode || 'ping,tcp:80,tcp:443', 'diag', 'cyan'),
					kvRow('pf', 'Prefetch Domain', yn(nat.isOn(s.prefetch_domain, false)), 'info', 'cyan'),
					kvRow('se', 'Serve Expired', yn(nat.isOn(s.serve_expired, true)), 'info', 'cyan'),
					kvRow('ds', 'Dual-Stack Selection', yn(nat.isOn(s.dualstack_ip_selection, true)), 'info', 'cyan')
				];
			},
			open: () => sdSettingsObj(),
			actions: () => [
				{ text: 'Edit Settings', click: () => nat.openObject(sdSettingsObj()) },
				{ text: 'View Log', click: () => showLogDialog('SmartDNS', sdReadLog) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('smartdns', 'restart')) }
			]
		})
	]
};

/* ============================================================= 12c. MosDNS */

const ubusMosStats = optCall('luci.mosdns', 'get_stats');
const ubusMosTop = optCall('luci.mosdns', 'get_top_domains');
const ubusMosLogs = optCall('luci.mosdns', 'get_logs');
const ubusMosFlush = optCall('luci.mosdns', 'flush_cache');

const mosSec = () => data.section('mosdns', 'config') || data.sections('mosdns', 'mosdns')[0] || {};

data.define('lede_mosdns', async () => {
	const [ stats, top ] = await Promise.all([
		ubusMosStats().catch(() => null),
		ubusMosTop().catch(() => null)
	]);

	return {
		stats: stats && typeof(stats) == 'object' ? (stats.result || stats) : {},
		top: Array.isArray(top) ? top : Array.isArray(top?.domains) ? top.domains : Array.isArray(top?.result) ? top.result : []
	};
}, 5000);

function mosSettingsObj() {
	return uciReload({
		cfg: 'mosdns', type: 'mosdns', sid: () => mosSec()['.name'], make: () => 'config', virtual: {},
		kind: 'mosset', title: 'MosDNS ' + tr('Settings'), icon: 'dns', name: '', fixed: true, gone: () => false, path: '@mosdns/settings:1',
		tabs: [ { title: 'General', fields: [
			{ id: 'enabled', label: 'Enabled', type: 'check', def: false },
			{ id: 'listen_port', label: 'Listen Port', opt: true, valid: 'port', placeholder: '5335' },
			{ id: 'redirect', label: 'Redirect Mode', type: 'check', def: true },
			{ id: 'prefer_ipv4', label: 'Prefer IPv4', type: 'check', def: false },
			{ id: 'cache', label: 'DNS Caching', type: 'check', def: true },
			{ id: 'cache_size', label: 'Cache Size', opt: true, valid: 'uint', placeholder: '8000', show: (v) => v.cache },
			{ id: 'lazy_cache_ttl', label: 'Lazy Cache TTL', opt: true, valid: 'uint', post: 's', show: (v) => v.cache },
			{ id: 'log_level', label: 'Log Level', type: 'combo', def: 'info', items: [ { value: 'debug', text: tr('debug') }, { value: 'info', text: tr('info') }, { value: 'warn', text: tr('warning') }, { value: 'error', text: tr('error') } ] },
			{ id: 'log_file', label: 'Log File', opt: true, placeholder: '/var/log/mosdns.log' },
			{ id: 'configfile', label: 'Config File', opt: true },
			{ id: 'geo_auto_update', label: 'Auto Update GeoData', type: 'check', def: false }
		] } ]
	}, 'mosdns', 'restart', [ 'lede_mosdns' ]);
}

const mosdns = {
	id: 'mosdns', title: 'MosDNS', icon: 'dns', pages: { 'admin/services/mosdns': 'status' },
	tabs: [
		kvTab({
			id: 'status', title: 'Overview & Stats', src: [ 'uci:mosdns', 'lede_mosdns', 'rc', 'procs' ], wait: [ 'uci:mosdns' ],
			cols: KV_COLS,
			rows: () => {
				const s = mosSec(), live = get('lede_mosdns')?.stats || {}, run = svcRunning('mosdns', /mosdns/i);
				const out = [
					kvRow('st', 'Status', runText(run), 'svc', run ? 'green' : 'fade'),
					kvRow('en', 'Enabled', onOff(nat.isOn(s.enabled, false)), 'check', nat.isOn(s.enabled, false) ? 'green' : 'fade'),
					kvRow('port', 'Listen Port', s.listen_port || '5335', 'link', 'cyan'),
					kvRow('red', 'Redirect Mode', yn(nat.isOn(s.redirect, true)), 'route', 'cyan'),
					kvRow('cache', 'Cache Size', nat.isOn(s.cache, true) ? (s.cache_size || '8000') : tr('Disabled'), 'info', 'cyan'),
					kvRow('log', 'Log Level', s.log_level || 'info', 'list', 'cyan'),
					kvRow('cfg', 'Config File', s.configfile || '', 'file', 'cyan')
				];

				if (live.total_queries != null || live.queries != null)
					out.push(kvRow('tq', 'Total Queries', fmt.num(live.total_queries ?? live.queries), 'globe', 'green'));

				if (live.cache_hits != null)
					out.push(kvRow('ch', 'Cache Hits', fmt.num(live.cache_hits), 'check', 'green'));

				if (live.hit_ratio != null)
					out.push(kvRow('hr', 'Hit Ratio', String(live.hit_ratio), 'info', 'green'));

				return out;
			},
			open: () => mosSettingsObj(),
			actions: () => [
				{ text: 'Flush Cache', click: () => nat.run(async () => {
					const r = await ubusMosFlush().catch(() => null);

					if (!r)
						await svcAction('mosdns', 'restart', [ 'lede_mosdns' ]);
					else {
						await data.refresh('lede_mosdns');
						nat.event(tr('Cache flushed'), 'ok', null, 2000);
					}
				}) },
				{ text: 'Query Log', click: () => showLogDialog('MosDNS', async () => {
					const r = await ubusMosLogs().catch(() => null);

					if (r?.logs || r?.result)
						return Array.isArray(r.logs || r.result) ? (r.logs || r.result).join('\n') : String(r.logs || r.result);

					return tailFile([ mosSec().log_file, '/var/log/mosdns.log', '/tmp/mosdns.log' ], 300);
				}) },
				{ text: 'Edit Settings', click: () => nat.openObject(mosSettingsObj()) },
				{ text: 'Start', click: () => nat.run(() => svcAction('mosdns', 'start', [ 'lede_mosdns' ])) },
				{ text: 'Stop', click: () => nat.run(() => svcAction('mosdns', 'stop', [ 'lede_mosdns' ])) },
				{ text: 'Restart', click: () => nat.run(() => svcAction('mosdns', 'restart', [ 'lede_mosdns' ])) }
			],
			config: () => [
				{ text: 'Settings', config: true, click: () => nat.openObject(mosSettingsObj()) },
				{ text: 'Open Full LuCI', config: true, click: () => openLuci('admin/services/mosdns') }
			]
		}),
		{
			id: 'top', title: 'Top Domains', src: [ 'lede_mosdns' ],
			cols: [ { id: 'd', text: 'Domain', max: 420 }, { id: 'c', text: 'Count', align: 'right' } ],
			rows: () => (get('lede_mosdns')?.top || []).map((x, i) => {
				const dom = typeof(x) == 'string' ? x : (x.domain || x.name || '');
				const cnt = typeof(x) == 'object' ? (x.count ?? x.hits ?? '') : '';

				return { id: dom || ('d' + i), name: dom, v: { d: { t: dom, icon: 'globe', icls: 'cyan' }, c: cnt !== '' ? fmt.num(cnt) : '' } };
			})
		}
	]
};

/* =========================================================== 13. FRP Tunnel */

function frpInfo() {
	const hasC = data.sections('frpc').length > 0 || nat.hasPage('admin/services/frpc');
	const hasS = data.sections('frps').length > 0 || nat.hasPage('admin/services/frps');
	const hasLede = !hasC && !hasS && (data.sections('frp').length > 0 || nat.hasPage('admin/services/frp'));

	return { hasC, hasS, hasLede };
}

function frpRuleObj(engine, sid, preset) {
	const isLede = engine == 'frp';
	const s = data.section(engine, sid) || {};
	const tfField = (id, label) => ({
		id, label, type: 'check', def: false,
		get: (x) => nat.isOn(x[id], false),
		put: (tx, id0, v) => tx.set(engine, id0, { [id]: isLede ? (v ? '1' : '0') : (v ? 'true' : 'false') })
	});
	const isNew = !sid;

	return uciReload({
		cfg: engine, type: isLede ? 'proxy' : 'conf', sid, kind: 'frprule_' + engine, title: 'FRP Proxy Rule', icon: 'service',
		name: isLede ? (s.remark || sid || '') : (sid || ''),
		namer: (v) => isLede ? v.remark : v.name,
		make: isLede ? null : (v) => v.name,
		preset: Object.assign({ '.on': true, type: 'tcp', local_ip: '127.0.0.1' }, preset),
		toggle: isLede ? { o: 'enable', def: true } : null,
		tabs: [ { title: 'General', fields: [
			isLede ? { id: 'remark', label: 'Name', req: true } : { id: 'name', label: 'Name', req: true, valid: 'id', ro: !isNew, get: () => sid || '', put: () => {} },
			{ id: 'type', label: 'Type', type: 'combo', def: 'tcp', keep: true, items: [ 'tcp', 'udp', 'http', 'https', 'stcp', 'xtcp' ] },
			{ id: 'local_ip', label: 'Local IP', req: true, valid: 'ip', placeholder: '127.0.0.1' },
			{ id: 'local_port', label: 'Local Port', req: true, valid: 'port' },
			{ id: 'remote_port', label: 'Remote Port', opt: true, valid: 'port', show: (v) => v.type == 'tcp' || v.type == 'udp' },
			{ id: 'custom_domains', label: 'Custom Domains', opt: true, show: (v) => v.type == 'http' || v.type == 'https' },
			{ id: 'subdomain', label: 'Subdomain', opt: true, show: (v) => v.type == 'http' || v.type == 'https' },
			tfField('use_encryption', 'Encryption'),
			tfField('use_compression', 'Compression')
		] } ]
	}, engine, 'restart');
}

function frpClientSettingsObj(engine) {
	const isLede = engine == 'frp';
	const sec = () => data.section(engine, 'common') || data.sections(engine, isLede ? 'frp' : 'conf')[0];
	const fields = [];

	if (isLede)
		fields.push({ id: 'enabled', label: 'Enabled', type: 'check', def: false });

	fields.push(
		{ id: 'server_addr', label: 'Server Address', req: true, valid: 'host', placeholder: '0.0.0.0' },
		{ id: 'server_port', label: 'Server Port', req: true, valid: 'port', def: '7000', keep: true },
		{ id: 'token', label: 'Token', type: 'secret', opt: true }
	);

	if (!isLede) {
		fields.push(
			{ id: 'tls_enable', label: 'TLS', type: 'check', def: false, get: (x) => nat.isOn(x.tls_enable, false), put: (tx, id0, v) => tx.set(engine, id0, { tls_enable: v ? 'true' : 'false' }) },
			{ id: 'admin_addr', label: 'Admin Address', opt: true, placeholder: '0.0.0.0' },
			{ id: 'admin_port', label: 'Admin Port', opt: true, valid: 'port', placeholder: '7400' },
			{ id: 'admin_user', label: 'Admin User', opt: true },
			{ id: 'admin_pwd', label: 'Admin Password', type: 'secret', opt: true }
		);
	}
	else {
		fields.push(
			{ id: 'vhost_http_port', label: 'HTTP Port', opt: true, valid: 'port' },
			{ id: 'vhost_https_port', label: 'HTTPS Port', opt: true, valid: 'port' },
			{ id: 'enable_cpool', label: 'Connection Pool', type: 'check', def: false }
		);
	}

	return uciReload({
		cfg: engine, type: isLede ? 'frp' : 'conf', sid: () => sec()?.['.name'], make: () => 'common', virtual: {},
		kind: 'frpcset_' + engine, title: 'FRP ' + tr('Client Settings'), icon: 'service', name: '', fixed: true, gone: () => false,
		path: '@frp/client:' + engine,
		tabs: [ { title: 'General', fields } ]
	}, engine, 'restart');
}

function frpServerSettingsObj() {
	const sec = () => data.section('frps', 'common') || data.sections('frps', 'conf')[0];

	return uciReload({
		cfg: 'frps', type: 'conf', sid: () => sec()?.['.name'], make: () => 'common', virtual: {},
		kind: 'frpsset', title: 'FRP ' + tr('Server Settings'), icon: 'service', name: '', fixed: true, gone: () => false,
		path: '@frp/server:frps',
		tabs: [ { title: 'General', fields: [
			{ id: 'bind_port', label: 'Bind Port', req: true, valid: 'port', def: '7000', keep: true },
			{ id: 'vhost_http_port', label: 'HTTP Port', opt: true, valid: 'port' },
			{ id: 'vhost_https_port', label: 'HTTPS Port', opt: true, valid: 'port' },
			{ id: 'token', label: 'Token', type: 'secret', opt: true },
			{ id: 'dashboard_addr', label: 'Dashboard Address', opt: true, placeholder: '0.0.0.0' },
			{ id: 'dashboard_port', label: 'Dashboard Port', opt: true, valid: 'port', placeholder: '7500' },
			{ id: 'dashboard_user', label: 'Dashboard User', opt: true },
			{ id: 'dashboard_pwd', label: 'Dashboard Password', type: 'secret', opt: true }
		] } ]
	}, 'frps', 'restart');
}

const frp = {
	id: 'frp', title: 'FRP Tunnel', icon: 'service',
	pages: { 'admin/services/frpc': 'rules', 'admin/services/frps': 'settings', 'admin/services/frp': 'rules' },
	tabs: [
		{
			id: 'rules', title: 'Proxy Rules', src: [ 'uci:frpc', 'uci:frps', 'uci:frp', 'rc', 'procs' ], wait: [ 'uci:frpc', 'uci:frp' ],
			cols: [
				{ id: 'f', text: '' }, { id: 'eng', text: 'Engine' }, { id: 'n', text: 'Name' },
				{ id: 't', text: 'Type' }, { id: 'loc', text: 'Local Target' }, { id: 'rem', text: 'Remote / Domain' },
				{ id: 'enc', text: 'Encrypt / Compress' }
			],
			rows: () => {
				const info = frpInfo(), rows = [];

				if (info.hasC) {
					data.sections('frpc', 'conf').filter((s) => s['.name'] != 'common').forEach((s) => {
						rows.push({
							id: 'frpc:' + s['.name'], sid: s['.name'], eng: 'frpc', name: s['.name'],
							v: {
								f: flag('R'), eng: 'frpc',
								n: { t: s['.name'], icon: 'route', icls: 'green' },
								t: String(s.type || 'tcp').toUpperCase(),
								loc: [ s.local_ip || '127.0.0.1', s.local_port ].filter(Boolean).join(':'),
								rem: s.remote_port || s.custom_domains || s.subdomain || '',
								enc: [ nat.isOn(s.use_encryption, false) ? 'E' : '-', nat.isOn(s.use_compression, false) ? 'C' : '-' ].join(' / ')
							}
						});
					});
				}

				if (info.hasLede) {
					data.sections('frp', 'proxy').forEach((s) => {
						const off = !nat.isOn(s.enable, true);

						rows.push({
							id: 'frp:' + s['.name'], sid: s['.name'], eng: 'frp', name: s.remark || s['.name'], disabled: off,
							v: {
								f: flag(off ? 'X' : 'R'), eng: 'frp (LEDE)',
								n: { t: s.remark || s['.name'], icon: 'route', icls: off ? 'fade' : 'green' },
								t: String(s.type || 'tcp').toUpperCase(),
								loc: [ s.local_ip || '127.0.0.1', s.local_port ].filter(Boolean).join(':'),
								rem: s.remote_port || s.custom_domains || s.subdomain || '',
								enc: [ nat.isOn(s.use_encryption, false) ? 'E' : '-', nat.isOn(s.use_compression, false) ? 'C' : '-' ].join(' / ')
							}
						});
					});
				}

				return rows;
			},
			add: () => frpRuleObj(frpInfo().hasLede ? 'frp' : 'frpc', null),
			open: (r) => frpRuleObj(r.eng, r.sid),
			toggle: (rows, on) => {
				const ledeRows = rows.filter((r) => r.eng == 'frp');

				if (!ledeRows.length)
					return nat.event(tr('Per-rule toggle is only supported on LEDE frp schema'), 'warn');

				return nat.uci.toggle('frp', ledeRows, on, { o: 'enable', def: true }).then(() => svcAction('frp', 'restart').catch(() => {}));
			},
			remove: async (rows) => {
				for (const eng of uniq(rows.map((r) => r.eng))) {
					await nat.uci.remove(eng, rows.filter((r) => r.eng == eng));
					await svcAction(eng, 'restart').catch(() => {});
				}
			},
			actions: () => {
				const info = frpInfo();
				const svcs = [ info.hasC && 'frpc', info.hasS && 'frps', info.hasLede && 'frp' ].filter(Boolean);
				const adminPort = data.section('frpc', 'common')?.admin_port || data.section('frps', 'common')?.dashboard_port;

				return [
					adminPort ? { text: 'Admin Dashboard', click: () => openWebUI(adminPort, '/') } : null,
					{ text: 'Start', click: () => nat.run(async () => { for (const s of svcs) await svcAction(s, 'start'); }) },
					{ text: 'Stop', click: () => nat.run(async () => { for (const s of svcs) await svcAction(s, 'stop'); }) },
					{ text: 'Restart', click: () => nat.run(async () => { for (const s of svcs) await svcAction(s, 'restart'); }) }
				];
			},
			config: () => {
				const info = frpInfo();

				return [
					(info.hasC || info.hasLede) ? { text: 'Client Settings', config: true, click: () => nat.openObject(frpClientSettingsObj(info.hasLede ? 'frp' : 'frpc')) } : null,
					info.hasS ? { text: 'Server Settings', config: true, click: () => nat.openObject(frpServerSettingsObj()) } : null,
					{ text: 'Open Full LuCI', config: true, click: () => openLuci([ 'admin/services/frpc', 'admin/services/frps', 'admin/services/frp' ]) }
				];
			}
		},
		kvTab({
			id: 'settings', title: 'Settings', src: [ 'uci:frpc', 'uci:frps', 'uci:frp', 'rc', 'procs' ], wait: [ 'uci:frpc', 'uci:frps', 'uci:frp' ],
			cols: KV_COLS,
			rows: () => {
				const info = frpInfo(), out = [];

				if (info.hasC) {
					const c = data.section('frpc', 'common') || {}, run = svcRunning('frpc', /\bfrpc\b/);

					out.push(
						Object.assign(kvRow('c:st', 'frpc ' + tr('Status'), runText(run), 'svc', run ? 'green' : 'fade'), { edit: () => frpClientSettingsObj('frpc') }),
						Object.assign(kvRow('c:sa', 'frpc · ' + tr('Server Address'), [ c.server_addr, c.server_port ].filter(Boolean).join(':'), 'globe', 'cyan'), { edit: () => frpClientSettingsObj('frpc') }),
						Object.assign(kvRow('c:tls', 'frpc · ' + tr('TLS'), yn(nat.isOn(c.tls_enable, false)), 'key', 'cyan'), { edit: () => frpClientSettingsObj('frpc') }),
						Object.assign(kvRow('c:adm', 'frpc · ' + tr('Admin Dashboard'), c.admin_port ? 'http://' + location.hostname + ':' + c.admin_port : tr('Disabled'), 'link', 'cyan'), { edit: () => frpClientSettingsObj('frpc') })
					);
				}

				if (info.hasS) {
					const s = data.section('frps', 'common') || {}, run = svcRunning('frps', /\bfrps\b/);

					out.push(
						Object.assign(kvRow('s:st', 'frps ' + tr('Status'), runText(run), 'svc', run ? 'green' : 'fade'), { edit: frpServerSettingsObj }),
						Object.assign(kvRow('s:bp', 'frps · ' + tr('Bind Port'), s.bind_port || '7000', 'link', 'cyan'), { edit: frpServerSettingsObj }),
						Object.assign(kvRow('s:db', 'frps · ' + tr('Admin Dashboard'), s.dashboard_port ? 'http://' + location.hostname + ':' + s.dashboard_port : tr('Disabled'), 'link', 'cyan'), { edit: frpServerSettingsObj })
					);
				}

				if (info.hasLede) {
					const c = data.section('frp', 'common') || data.sections('frp', 'frp')[0] || {}, run = svcRunning('frp', /\bfrpc\b/);

					out.push(
						Object.assign(kvRow('l:st', 'frp ' + tr('Status'), runText(run), 'svc', run ? 'green' : 'fade'), { edit: () => frpClientSettingsObj('frp') }),
						Object.assign(kvRow('l:en', 'frp · ' + tr('Enabled'), onOff(nat.isOn(c.enabled, false)), 'check', nat.isOn(c.enabled, false) ? 'green' : 'fade'), { edit: () => frpClientSettingsObj('frp') }),
						Object.assign(kvRow('l:sa', 'frp · ' + tr('Server Address'), [ c.server_addr, c.server_port ].filter(Boolean).join(':'), 'globe', 'cyan'), { edit: () => frpClientSettingsObj('frp') })
					);
				}

				return out;
			},
			open: (r) => r.edit ? r.edit() : null,
			actions: () => {
				const info = frpInfo();

				return [
					(info.hasC || info.hasLede) ? { text: 'Client Settings', click: () => nat.openObject(frpClientSettingsObj(info.hasLede ? 'frp' : 'frpc')) } : null,
					info.hasS ? { text: 'Server Settings', click: () => nat.openObject(frpServerSettingsObj()) } : null
				];
			}
		})
	]
};

/* =============================================================== 14. Docker */

const ubusDkInfo = optCall('docker.info', 'info');
const ubusDkContList = optCall('docker.container', 'list', [ 'all' ]);
const ubusDkContStart = call('docker.container', 'start', [ 'id' ]);
const ubusDkContStop = call('docker.container', 'stop', [ 'id' ]);
const ubusDkContRestart = call('docker.container', 'restart', [ 'id' ]);
const ubusDkContRm = call('docker.container', 'remove', [ 'id', 'force' ]);
const ubusDkContLogs = optCall('docker.container', 'logs', [ 'id', 'tail' ]);
const ubusDkContPrune = call('docker.container', 'prune');
const ubusDkImgList = optCall('docker.image', 'list');
const ubusDkImgRm = call('docker.image', 'remove', [ 'id', 'force' ]);
const ubusDkImgPrune = call('docker.image', 'prune');
const ubusDkNetList = optCall('docker.network', 'list');
const ubusDkNetRm = call('docker.network', 'remove', [ 'id' ]);
const ubusDkVolList = optCall('docker.volume', 'list');
const ubusDkVolRm = call('docker.volume', 'remove', [ 'name' ]);

const DK_BINS = [ '/usr/bin/docker', '/bin/docker' ];
let dkMode = null;

function parseNdJson(txt) {
	const out = [];

	for (const l of String(txt || '').split('\n')) {
		const t = l.trim();

		if (t.startsWith('{')) {
			try { out.push(JSON.parse(t)); } catch (e) {}
		}
	}

	return out;
}

async function dkExec(args) {
	const cmd = await findBin(...DK_BINS);

	if (!cmd)
		throw new Error(tr('Docker CLI is not installed'));

	const r = await safeExec(cmd, args);

	if (r.code !== 0)
		throw new Error((r.stderr || r.stdout || '').trim() || tr('Action failed'));

	return r.stdout;
}

function normCont(c) {
	const rawName = Array.isArray(c.Names) ? (c.Names[0] || '') : (c.Names || c.Name || '');
	const name = String(rawName).replace(/^\//, '');
	const id = String(c.Id || c.ID || '');
	const state = String(c.State || '').toLowerCase() || (/^up\b/i.test(c.Status || '') ? 'running' : 'exited');
	let ports = '';

	if (Array.isArray(c.Ports))
		ports = c.Ports.map((p) => (p.PublicPort ? (p.IP ? p.IP + ':' : '') + p.PublicPort + '->' : '') + (p.PrivatePort || '') + (p.Type ? '/' + p.Type : '')).join(', ');
	else
		ports = String(c.Ports || '');

	return { id, shortId: id.slice(0, 12), name: name || id.slice(0, 12), image: c.Image || '', state, status: c.Status || state, ports };
}

function normImg(i) {
	const id = String(i.Id || i.ID || '').replace(/^sha256:/, '');
	const repo = Array.isArray(i.RepoTags) ? i.RepoTags.join(', ') : [ i.Repository, i.Tag ].filter(Boolean).join(':');
	const size = typeof(i.Size) == 'number' ? fmt.bytes(i.Size) : String(i.Size || '');
	const sizeNum = typeof(i.Size) == 'number' ? i.Size : 0;
	const created = typeof(i.Created) == 'number' ? fmt.date(i.Created * 1000) : String(i.CreatedSince || i.CreatedAt || '');

	return { id, shortId: id.slice(0, 12), repo: repo || '<none>', size, sizeNum, created };
}

function normNet(n) {
	const id = String(n.Id || n.ID || '');
	const sub = (n.IPAM?.Config || []).map((x) => x.Subnet).filter(Boolean).join(', ');

	return { id, shortId: id.slice(0, 12), name: n.Name || '', driver: n.Driver || '', scope: n.Scope || '', subnet: sub };
}

function normVol(v) {
	return { name: v.Name || '', driver: v.Driver || '', mountpoint: v.Mountpoint || '' };
}

async function dkDetect() {
	if (dkMode)
		return dkMode;

	const u = await ubusDkInfo().catch(() => null);

	if (u && typeof(u) == 'object' && Object.keys(u).length)
		return (dkMode = 'ubus');

	if (await findBin(...DK_BINS))
		return (dkMode = 'cli');

	return (dkMode = 'none');
}

data.define('lede_dk_containers', async () => {
	const mode = await dkDetect();

	if (mode == 'ubus') {
		const r = await ubusDkContList(true).catch(() => null);
		const arr = Array.isArray(r) ? r : Array.isArray(r?.containers) ? r.containers : Array.isArray(r?.result) ? r.result : null;

		if (arr)
			return arr.map(normCont);
	}

	const cmd = await findBin(...DK_BINS);

	if (!cmd)
		return [];

	const r = await safeExec(cmd, [ 'ps', '-a', '--no-trunc', '--format', '{{json .}}' ]);

	return parseNdJson(r.stdout).map(normCont);
}, 4000);

data.define('lede_dk_images', async () => {
	const mode = await dkDetect();

	if (mode == 'ubus') {
		const r = await ubusDkImgList().catch(() => null);
		const arr = Array.isArray(r) ? r : Array.isArray(r?.images) ? r.images : Array.isArray(r?.result) ? r.result : null;

		if (arr)
			return arr.map(normImg);
	}

	const cmd = await findBin(...DK_BINS);

	if (!cmd)
		return [];

	const r = await safeExec(cmd, [ 'images', '--no-trunc', '--format', '{{json .}}' ]);

	return parseNdJson(r.stdout).map(normImg);
}, 8000);

data.define('lede_dk_networks', async () => {
	const mode = await dkDetect();

	if (mode == 'ubus') {
		const r = await ubusDkNetList().catch(() => null);
		const arr = Array.isArray(r) ? r : Array.isArray(r?.networks) ? r.networks : Array.isArray(r?.result) ? r.result : null;

		if (arr)
			return arr.map(normNet);
	}

	const cmd = await findBin(...DK_BINS);

	if (!cmd)
		return [];

	const r = await safeExec(cmd, [ 'network', 'ls', '--no-trunc', '--format', '{{json .}}' ]);

	return parseNdJson(r.stdout).map(normNet);
}, 10000);

data.define('lede_dk_volumes', async () => {
	const mode = await dkDetect();

	if (mode == 'ubus') {
		const r = await ubusDkVolList().catch(() => null);
		const arr = Array.isArray(r) ? r : Array.isArray(r?.Volumes) ? r.Volumes : Array.isArray(r?.volumes) ? r.volumes : Array.isArray(r?.result) ? r.result : null;

		if (arr)
			return arr.map(normVol);
	}

	const cmd = await findBin(...DK_BINS);

	if (!cmd)
		return [];

	const r = await safeExec(cmd, [ 'volume', 'ls', '--format', '{{json .}}' ]);

	return parseNdJson(r.stdout).map(normVol);
}, 10000);

data.define('lede_dk_info', async () => {
	const mode = await dkDetect();

	if (mode == 'ubus') {
		const r = await ubusDkInfo().catch(() => null);

		if (r && typeof(r) == 'object' && Object.keys(r).length)
			return Object.assign({ _backend: 'ubus' }, r.info || r);
	}

	const j = await execJson(DK_BINS, [ 'info', '--format', '{{json .}}' ]);

	return j ? Object.assign({ _backend: 'CLI' }, j) : { _backend: mode };
}, 10000);

async function dkContOp(rows, op) {
	const mode = await dkDetect();

	for (const r of rows) {
		if (mode == 'ubus') {
			try {
				if (op == 'start') await ubusDkContStart(r.id);
				else if (op == 'stop') await ubusDkContStop(r.id);
				else if (op == 'restart') await ubusDkContRestart(r.id);
				else if (op == 'rm') await ubusDkContRm(r.id, true);
				continue;
			}
			catch (e) {}
		}

		await dkExec(op == 'rm' ? [ 'rm', '-f', r.id ] : [ op, r.id ]);
	}

	await data.refresh('lede_dk_containers', 'lede_dk_info');
	nat.event('Docker: ' + tr(ACT_LABELS[op] || op), 'ok', null, 2000);
}

const docker = {
	id: 'docker', title: 'Docker', icon: 'docker',
	pages: { 'admin/services/dockerman': 'containers', 'admin/services/docker': 'containers', 'admin/docker': 'containers' },
	tabs: [
		{
			id: 'containers', title: 'Containers', src: [ 'lede_dk_containers' ],
			cols: [
				{ id: 'f', text: '' }, { id: 'n', text: 'Name' }, { id: 'img', text: 'Image', max: 280 },
				{ id: 'st', text: 'State' }, { id: 's', text: 'Status' }, { id: 'p', text: 'Ports', max: 320 }
			],
			quickFilter: { id: 'state', width: 100, title: 'State', items: [ { value: '', text: tr('All') }, { value: 'running', text: tr('running') }, { value: 'exited', text: tr('exited') }, { value: 'paused', text: tr('paused') } ], match: (r, v) => r.state == v },
			rows: () => (get('lede_dk_containers') || []).map((c) => {
				const run = c.state == 'running';

				return {
					id: c.id, name: c.name, state: c.state, disabled: !run,
					v: {
						f: flag(run ? 'R' : 'X'),
						n: { t: c.name, icon: 'svc', icls: run ? 'green' : 'fade' },
						img: c.image, st: tr(c.state), s: c.status, p: c.ports
					}
				};
			}),
			remove: (rows) => dkContOp(rows, 'rm'),
			actions: (rows) => [
				{ text: 'Start', enabled: rows.length > 0, click: () => nat.run(() => dkContOp(rows, 'start')) },
				{ text: 'Stop', enabled: rows.length > 0, click: () => nat.run(() => dkContOp(rows, 'stop')) },
				{ text: 'Restart', enabled: rows.length > 0, click: () => nat.run(() => dkContOp(rows, 'restart')) },
				{ text: 'Logs', enabled: rows.length == 1, click: () => {
					const r = rows[0];

					showLogDialog('Docker ' + tr('Logs') + ' - ' + r.name, async () => {
						if (await dkDetect() == 'ubus') {
							const res = await ubusDkContLogs(r.id, 200).catch(() => null);

							if (res?.logs || res?.result)
								return String(res.logs || res.result);
						}

						const cmd = await findBin(...DK_BINS);
						const out = await safeExec(cmd, [ 'logs', '--tail', '200', r.id ]);

						return (out.stdout || '') + (out.stderr ? '\n' + out.stderr : '');
					});
				} },
				{ text: 'Prune Stopped', click: () => nat.run(async () => {
					if (!await wb.dialog({ body: E('span', {}, [ tr('Remove all stopped containers?') ]) }))
						return;

					if (await dkDetect() == 'ubus')
						await ubusDkContPrune().catch(() => dkExec([ 'container', 'prune', '-f' ]));
					else
						await dkExec([ 'container', 'prune', '-f' ]);

					await data.refresh('lede_dk_containers', 'lede_dk_info');
					nat.event(tr('Prune Stopped') + ': ' + tr('Done'), 'ok', null, 2000);
				}) }
			],
			config: () => [ { text: 'Open Full LuCI', config: true, click: () => openLuci([ 'admin/services/dockerman', 'admin/services/docker', 'admin/docker' ]) } ]
		},
		{
			id: 'images', title: 'Images', src: [ 'lede_dk_images' ],
			cols: [
				{ id: 'r', text: 'Repository / Tag', max: 360 }, { id: 'id', text: 'Image ID' },
				{ id: 'sz', text: 'Size', align: 'right' }, { id: 'cr', text: 'Created' }
			],
			rows: () => (get('lede_dk_images') || []).map((i) => ({
				id: i.id, name: i.repo,
				v: { r: { t: i.repo, icon: 'file', icls: 'cyan' }, id: i.shortId, sz: i.sizeNum ? { t: i.size, k: String(1e15 + i.sizeNum) } : i.size, cr: i.created }
			})),
			remove: async (rows) => {
				const mode = await dkDetect();

				for (const r of rows) {
					if (mode == 'ubus')
						await ubusDkImgRm(r.id, false).catch(() => dkExec([ 'rmi', r.id ]));
					else
						await dkExec([ 'rmi', r.id ]);
				}

				await data.refresh('lede_dk_images', 'lede_dk_info');
			},
			actions: () => [
				{ text: 'Prune Unused', click: () => nat.run(async () => {
					if (!await wb.dialog({ body: E('span', {}, [ tr('Remove all unused images?') ]) }))
						return;

					if (await dkDetect() == 'ubus')
						await ubusDkImgPrune().catch(() => dkExec([ 'image', 'prune', '-f' ]));
					else
						await dkExec([ 'image', 'prune', '-f' ]);

					await data.refresh('lede_dk_images', 'lede_dk_info');
					nat.event(tr('Prune Unused') + ': ' + tr('Done'), 'ok', null, 2000);
				}) }
			]
		},
		{
			id: 'networks', title: 'Networks', src: [ 'lede_dk_networks' ],
			cols: [ { id: 'n', text: 'Name' }, { id: 'id', text: 'Network ID' }, { id: 'd', text: 'Driver' }, { id: 'sc', text: 'Scope' }, { id: 'sub', text: 'Subnet' } ],
			rows: () => (get('lede_dk_networks') || []).map((n) => ({
				id: n.id || n.name, name: n.name, fixed: /^(bridge|host|none)$/.test(n.name),
				v: { n: { t: n.name, icon: 'brdg', icls: 'cyan' }, id: n.shortId, d: n.driver, sc: n.scope, sub: n.subnet }
			})),
			remove: async (rows) => {
				const mode = await dkDetect();

				for (const r of rows) {
					if (mode == 'ubus')
						await ubusDkNetRm(r.id).catch(() => dkExec([ 'network', 'rm', r.id ]));
					else
						await dkExec([ 'network', 'rm', r.id ]);
				}

				await data.refresh('lede_dk_networks');
			}
		},
		{
			id: 'volumes', title: 'Volumes', src: [ 'lede_dk_volumes' ],
			cols: [ { id: 'n', text: 'Name' }, { id: 'd', text: 'Driver' }, { id: 'mp', text: 'Mountpoint', max: 420 } ],
			rows: () => (get('lede_dk_volumes') || []).map((v) => ({
				id: v.name, name: v.name,
				v: { n: { t: v.name, icon: 'disk', icls: 'cyan' }, d: v.driver, mp: v.mountpoint }
			})),
			remove: async (rows) => {
				const mode = await dkDetect();

				for (const r of rows) {
					if (mode == 'ubus')
						await ubusDkVolRm(r.name).catch(() => dkExec([ 'volume', 'rm', r.name ]));
					else
						await dkExec([ 'volume', 'rm', r.name ]);
				}

				await data.refresh('lede_dk_volumes');
			}
		},
		kvTab({
			id: 'info', title: 'Info', src: [ 'lede_dk_info' ],
			cols: KV_COLS,
			rows: () => {
				const d = get('lede_dk_info') || {};

				return [
					kvRow('bk', 'Backend', d._backend || tr('Not available'), 'info', 'cyan'),
					kvRow('ver', 'Engine Version', d.ServerVersion || '', 'info', 'green'),
					kvRow('c', 'Containers', d.Containers != null ? [ d.ContainersRunning ?? 0, d.ContainersPaused ?? 0, d.ContainersStopped ?? 0 ].join(' / ') + ' (' + tr('Total') + ': ' + d.Containers + ')' : '', 'svc', 'cyan'),
					kvRow('img', 'Images', d.Images != null ? String(d.Images) : '', 'file', 'cyan'),
					kvRow('drv', 'Storage Driver', d.Driver || '', 'disk', 'cyan'),
					kvRow('root', 'Docker Root Dir', d.DockerRootDir || '', 'folder', 'cyan'),
					kvRow('cpu', 'CPUs', d.NCPU != null ? String(d.NCPU) : '', 'cpu', 'cyan'),
					kvRow('mem', 'Memory', d.MemTotal ? fmt.bytes(d.MemTotal) : '', 'info', 'cyan'),
					kvRow('os', 'Kernel', [ d.OperatingSystem, d.KernelVersion ].filter(Boolean).join(' · '), 'info', 'cyan')
				];
			}
		})
	]
};

/* ======================================================== 15. Disks & Mounts */

const ubusBlkDevs = optCall('luci', 'getBlockDevices');
let blkBusy = false;
const blkStatus = () => blkBusy ? tr('Loading...') : '';

/* Interval 0: scan only on window open (0 -> 1 watcher) or manual Refresh / F5 to avoid /sbin/block info spamming mtdblock */
data.define('lede_blkdevs', async () => {
	blkBusy = true;
	if (get('lede_blkdevs') !== undefined)
		Promise.resolve().then(() => nat.redraw?.('@diskman'));

	try {
		const [ ubusRes, lsblk ] = await Promise.all([
			ubusBlkDevs().catch(() => null),
			execJson([ '/usr/bin/lsblk', '/bin/lsblk' ], [ '-J', '-b', '-o', 'NAME,KNAME,TYPE,SIZE,FSTYPE,MOUNTPOINT,UUID,LABEL,MODEL,TRAN' ])
		]);

		const map = new Map();
		const put = (dev, info) => {
			const path = dev.startsWith('/dev/') ? dev : '/dev/' + dev;
			const old = map.get(path) || { dev: path, name: path.replace(/^\/dev\//, ''), type: '', model: '', size: 0, fstype: '', mount: '', uuid: '', label: '' };

			for (const k in info)
				if (info[k] != null && info[k] !== '' && info[k] !== 0)
					old[k] = info[k];

			map.set(path, old);
		};

		const walk = (arr, parentModel) => {
			(arr || []).forEach((b) => {
				const mdl = (b.model || '').trim() || parentModel || '';

				put(b.kname || b.name, {
					name: b.name || b.kname, type: b.type || '', model: mdl,
					size: +b.size || 0, fstype: b.fstype || '',
					mount: b.mountpoint || (Array.isArray(b.mountpoints) ? b.mountpoints.filter(Boolean).join(', ') : ''),
					uuid: b.uuid || '', label: b.label || ''
				});

				if (Array.isArray(b.children))
					walk(b.children, mdl);
			});
		};

		if (lsblk?.blockdevices)
			walk(lsblk.blockdevices, '');

		if (ubusRes && typeof(ubusRes) == 'object') {
			Object.keys(ubusRes).forEach((k) => {
				const d = ubusRes[k];

				if (!d || typeof(d) != 'object')
					return;

				put(d.dev || k, {
					type: d.type || (/\d+$/.test(d.dev || k) ? 'part' : 'disk'),
					size: +d.size || 0,
					fstype: d.type && d.type != 'disk' && d.type != 'part' ? d.type : (d.fstype || ''),
					mount: d.mount || '',
					uuid: d.uuid || '',
					label: d.label || ''
				});
			});
		}

		return Array.from(map.values()).sort((a, b) => a.dev < b.dev ? -1 : 1);
	}
	finally {
		blkBusy = false;
		if (get('lede_blkdevs') !== undefined)
			Promise.resolve().then(() => nat.redraw?.('@diskman'));
	}
}, 0);

function fstabMountObj(sid, preset) {
	const s = data.section('fstab', sid) || {};
	const uuidItems = () => (get('lede_blkdevs') || []).filter((d) => d.uuid).map((d) => ({ value: d.uuid, text: d.uuid, desc: [ d.dev, d.fstype, d.label, fmt.bytes(d.size) ].filter(Boolean).join(' · ') }));
	const devItems = () => (get('lede_blkdevs') || []).map((d) => ({ value: d.dev, text: d.dev, desc: [ d.fstype, d.label, fmt.bytes(d.size) ].filter(Boolean).join(' · ') }));

	return nat.uciObject({
		cfg: 'fstab', type: 'mount', sid, kind: 'fstab_mnt', title: 'Mount Point', icon: 'partition',
		name: s.target || s.device || s.uuid || sid || '', namer: (v) => v.target || v.device || v.uuid,
		preset: Object.assign({ '.on': true, options: 'rw,noatime' }, preset),
		toggle: { o: 'enabled', def: false },
		src: [ 'lede_blkdevs' ],
		tabs: [ { title: 'General', fields: [
			{ id: 'uuid', label: 'UUID', type: 'combo', custom: true, opt: true, items: uuidItems },
			{ id: 'device', label: 'Device', type: 'combo', custom: true, opt: true, items: devItems },
			{ id: 'label', label: 'Label', opt: true },
			{ id: 'target', label: 'Target', req: true, placeholder: '/mnt/sda1' },
			{ id: 'fstype', label: 'Filesystem', type: 'combo', custom: true, opt: true, items: [ 'auto', 'ext4', 'btrfs', 'xfs', 'f2fs', 'exfat', 'vfat', 'ntfs', 'ntfs3' ] },
			{ id: 'options', label: 'Options', opt: true, placeholder: 'rw,noatime' },
			{ id: 'enabled_fsck', label: 'FS Check', type: 'check', def: false }
		] } ]
	});
}

function fstabSwapObj(sid, preset) {
	const s = data.section('fstab', sid) || {};
	const devItems = () => (get('lede_blkdevs') || []).map((d) => ({ value: d.dev, text: d.dev, desc: [ d.fstype, fmt.bytes(d.size) ].filter(Boolean).join(' · ') }));

	return nat.uciObject({
		cfg: 'fstab', type: 'swap', sid, kind: 'fstab_swap', title: 'Swap', icon: 'partition',
		name: s.device || s.uuid || sid || '', namer: (v) => v.device || v.uuid,
		preset: Object.assign({ '.on': true }, preset),
		toggle: { o: 'enabled', def: false },
		src: [ 'lede_blkdevs' ],
		tabs: [ { title: 'General', fields: [
			{ id: 'device', label: 'Device', type: 'combo', custom: true, opt: true, items: devItems },
			{ id: 'uuid', label: 'UUID', opt: true },
			{ id: 'label', label: 'Label', opt: true }
		] } ]
	});
}

async function showSmartHealth(dev) {
	const baseDev = dev.replace(/p?\d+$/, '');
	const cmd = await findBin('/usr/sbin/smartctl', '/usr/bin/smartctl');

	if (!cmd)
		return nat.event(tr('smartctl is not installed (install smartmontools)'), 'warn', null, 3000);

	await showLogDialog(tr('SMART Health') + ' - ' + baseDev, async () => {
		const r = await safeExec(cmd, [ '-H', '-i', '-A', baseDev ]);

		return (r.stdout || '') + (r.stderr ? '\n' + r.stderr : '');
	});
}

const diskman = {
	id: 'diskman', title: 'Disks & Mounts', icon: 'partition',
	pages: { 'admin/system/diskman': 'devices', 'admin/system/mounts': 'mounts' },
	tabs: [
		{
			id: 'devices', title: 'Block Devices', src: [ 'lede_blkdevs', 'mounts' ], wait: [ 'lede_blkdevs' ], live: false, status: blkStatus,
			cols: [
				{ id: 'dev', text: 'Device' }, { id: 't', text: 'Type' }, { id: 'mdl', text: 'Model' },
				{ id: 'sz', text: 'Size', align: 'right' }, { id: 'fs', text: 'Filesystem' },
				{ id: 'mnt', text: 'Mount Point' }, { id: 'uuid', text: 'UUID' }, { id: 'lbl', text: 'Label' }
			],
			rows: () => {
				const mnts = new Map((get('mounts') || []).map((m) => [ m.device, m.mount ]));

				return (get('lede_blkdevs') || []).map((d) => {
					const mnt = d.mount || mnts.get(d.dev) || '';

					return {
						id: d.dev, name: d.dev, dev: d, mnt,
						v: {
							dev: { t: d.dev, icon: d.type == 'disk' ? 'disk' : 'partition', icls: mnt ? 'green' : 'cyan' },
							t: d.type, mdl: d.model,
							sz: d.size ? { t: fmt.bytes(d.size), k: String(1e15 + d.size) } : '',
							fs: d.fstype, mnt, uuid: d.uuid, lbl: d.label
						}
					};
				});
			},
			actions: (rows) => [
				{ text: 'Refresh', enabled: !blkBusy, click: () => nat.run(() => data.refresh('lede_blkdevs', 'mounts')) },
				{ text: 'Add Mount Point', enabled: rows.length == 1, click: () => {
					const d = rows[0].dev;

					nat.openObject(fstabMountObj(null, { uuid: d.uuid || '', device: d.uuid ? '' : d.dev, target: '/mnt/' + d.name, fstype: d.fstype || 'auto' }));
				} },
				{ text: 'SMART Health', enabled: rows.length == 1, click: () => nat.run(() => showSmartHealth(rows[0].dev.dev)) },
				{ text: 'Mount All', click: () => nat.run(async () => {
					const r = await safeExec('/sbin/block', [ 'mount' ]);

					if (r.code !== 0 && r.stderr)
						throw new Error(r.stderr.trim());

					await data.refresh('lede_blkdevs', 'mounts');
					nat.event(tr('Mount All') + ': ' + tr('Done'), 'ok', null, 2000);
				}) },
				{ text: 'Unmount', enabled: rows.length == 1 && !!rows[0].mnt, click: () => nat.run(async () => {
					const target = rows[0].mnt;

					if (!await wb.dialog({ body: E('span', {}, [ tr('Unmount') + ' "' + target + '" ?' ]) }))
						return;

					const r = await safeExec('/bin/umount', [ target ]);

					if (r.code !== 0)
						throw new Error((r.stderr || '').trim() || tr('Action failed'));

					await data.refresh('lede_blkdevs', 'mounts');
					nat.event(tr('Unmount') + ': ' + target, 'ok', null, 2000);
				}) },
				{ text: 'Detect Fstab', click: () => showLogDialog(tr('Detect Fstab'), async () => {
					const r = await safeExec('/sbin/block', [ 'detect' ]);

					return r.stdout || r.stderr || '';
				}) }
			],
			config: () => [
				nat.hasPage('admin/system/diskman') ? { text: 'Open DiskMan LuCI', config: true, click: () => openLuci('admin/system/diskman') } : null,
				nat.hasPage('admin/system/mounts') ? { text: 'Mount Points LuCI', config: true, click: () => openLuci('admin/system/mounts') } : null
			]
		},
		{
			id: 'mounts', title: 'Mount Points', src: [ 'uci:fstab', 'lede_blkdevs', 'mounts' ], wait: [ 'uci:fstab' ], status: blkStatus,
			cols: [
				{ id: 'f', text: '' }, { id: 'tgt', text: 'Target' }, { id: 'src', text: 'Device' },
				{ id: 'fs', text: 'Filesystem' }, { id: 'opt', text: 'Options' }, { id: 'ck', text: 'FS Check' }
			],
			rows: () => data.sections('fstab', 'mount').map((s) => {
				const off = !nat.isOn(s.enabled, false);
				const src = s.uuid ? 'UUID=' + s.uuid : s.label ? 'LABEL=' + s.label : (s.device || '');

				return {
					id: s['.name'], sid: s['.name'], name: s.target || src || s['.name'], target: s.target || '', disabled: off,
					v: {
						f: flag(off ? 'X' : 'R'),
						tgt: { t: s.target || '', icon: 'folder', icls: off ? 'fade' : 'green' },
						src, fs: s.fstype || 'auto', opt: s.options || '', ck: yn(nat.isOn(s.enabled_fsck, false))
					}
				};
			}),
			add: () => fstabMountObj(null),
			open: (r) => fstabMountObj(r.sid),
			toggle: (rows, on) => nat.uci.toggle('fstab', rows, on, { o: 'enabled', def: false }),
			remove: (rows) => nat.uci.remove('fstab', rows),
			actions: (rows) => [
				{ text: 'Refresh', enabled: !blkBusy, click: () => nat.run(() => data.refresh('uci:fstab', 'lede_blkdevs', 'mounts')) },
				{ text: 'Mount All', click: () => nat.run(async () => {
					await safeExec('/sbin/block', [ 'mount' ]);
					await data.refresh('lede_blkdevs', 'mounts');
					nat.event(tr('Mount All') + ': ' + tr('Done'), 'ok', null, 2000);
				}) },
				{ text: 'Unmount', enabled: rows.length == 1 && !!rows[0].target, click: () => nat.run(async () => {
					const t = rows[0].target;
					const r = await safeExec('/bin/umount', [ t ]);

					if (r.code !== 0)
						throw new Error((r.stderr || '').trim() || tr('Action failed'));

					await data.refresh('lede_blkdevs', 'mounts');
					nat.event(tr('Unmount') + ': ' + t, 'ok', null, 2000);
				}) }
			]
		},
		{
			id: 'swap', title: 'Swap', src: [ 'uci:fstab', 'lede_blkdevs' ], wait: [ 'uci:fstab' ], status: blkStatus,
			cols: [ { id: 'f', text: '' }, { id: 'src', text: 'Device' }, { id: 'uuid', text: 'UUID' }, { id: 'lbl', text: 'Label' } ],
			rows: () => data.sections('fstab', 'swap').map((s) => {
				const off = !nat.isOn(s.enabled, false);

				return {
					id: s['.name'], sid: s['.name'], name: s.device || s.uuid || s['.name'], disabled: off,
					v: { f: flag(off ? 'X' : 'R'), src: { t: s.device || '', icon: 'disk', icls: off ? 'fade' : 'cyan' }, uuid: s.uuid || '', lbl: s.label || '' }
				};
			}),
			add: () => fstabSwapObj(null),
			open: (r) => fstabSwapObj(r.sid),
			toggle: (rows, on) => nat.uci.toggle('fstab', rows, on, { o: 'enabled', def: false }),
			remove: (rows) => nat.uci.remove('fstab', rows),
			actions: () => [
				{ text: 'Refresh', enabled: !blkBusy, click: () => nat.run(() => data.refresh('uci:fstab', 'lede_blkdevs')) },
				{ text: 'Apply Swap', click: () => nat.run(async () => {
					await safeExec('/sbin/block', [ 'swapon' ]);
					nat.event(tr('Apply Swap') + ': ' + tr('Done'), 'ok', null, 2000);
				}) }
			]
		}
	]
};

/* ============================================================== registration */

let registered = false;

return baseclass.extend({
	__init__() {
		if (registered)
			return;

		registered = true;

		for (const code in I18N)
			wb.i18n.register(code, { fallback: true, strings: I18N[code] });

		nat.define(
			zerotier, upnp, ddns, sqm, shares, cpufreq, arpbind, autoreboot, ramfree, turboacc,
			openclash, nikki, passwall, homeproxy, ssrplus,
			adguardhome, smartdns, mosdns, frp, docker, diskman
		);

		const pages = pm.api || pm;

		pages.registerPlace?.({
			'admin/services/adguardhome': 60, 'admin/services/AdGuardHome': 60,
			'admin/services/smartdns': 60, 'admin/services/mosdns': 60,
			'admin/status/release_ram': 70, 'admin/status/ramfree': 70,
			'admin/system/cpufreq': 70, 'admin/system/autoreboot': 70,
			'admin/services/samba4': 160, 'admin/services/ksmbd': 160, 'admin/nas/samba': 160,
			'admin/services/frpc': 150, 'admin/services/frps': 150, 'admin/services/frp': 150,
			'admin/services/dockerman': 165, 'admin/services/docker': 165, 'admin/docker': 165,
			'admin/system/mounts': 130
		});

		pages.registerMenu?.([
			[ 35, 'zerotier' ],
			[ 55, [ 'VPN', 'vpn', [ 'openclash', 'nikki', 'passwall', 'homeproxy', 'ssrplus' ] ] ],
			[ 60, [ 'IP', 'ip', [ 'upnp', 'ddns', 'arpbind', 'turboacc', 'adguardhome', 'smartdns', 'mosdns' ] ] ],
			[ 70, [ 'System', 'system', [ 'cpufreq', 'autoreboot', 'ramfree' ] ] ],
			[ 80, [ 'Queues', 'queues', [ 'sqm' ] ] ],
			[ 130, 'diskman' ],
			[ 150, [ 'Services', 'service', [ 'frp' ] ] ],
			[ 160, [ 'NAS', 'nas', [ 'shares' ] ] ],
			[ 165, [ 'Docker', 'docker', [ 'docker' ] ] ]
		]);
	}
});
