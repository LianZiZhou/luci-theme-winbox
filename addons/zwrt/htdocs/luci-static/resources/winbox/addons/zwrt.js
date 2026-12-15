'use strict';
'require baseclass';
'require rpc';
'require uci';
'require fs';
'require winbox.wb as wbm';
'require winbox.data as dm';
'require winbox.native as nm';
'require winbox.table as tbl';
'require winbox.form as fm';
'require winbox.pages as pm';
'require winbox.icons as icm';

/*
 * Native WinBox 4 (and Legacy) component suite for ZWRT routers (zero iframes).
 * Activates each window automatically only when its LuCI menu path exists on the router.
 */

const wb = wbm.api;
const data = dm.api;
const nat = nm.api;
const pages = pm.api || pm;
const icons = icm.api || icm;
const fmt = data.fmt;
const NS = 'http://www.w3.org/2000/svg';

/* ============================================================================
 * 6-Language i18n Packs (en, zh-CN, zh-TW, fr, es, ru)
 * ========================================================================== */

const I18N = {
	'en': {
		'PON Access': 'PON Access',
		'FTTR Optical Network': 'FTTR Optical Network',
		'Mesh Network': 'Mesh Network',
		'IPTV Network': 'IPTV Network',
		'ZTE SQM': 'ZTE SQM',
		'NPU Traffic Audit': 'NPU Traffic Audit',
		'Firmware Slots': 'Firmware Slots',
		'Firmware Update': 'Firmware Update',
		'Lumen': 'Lumen',
		'Prism': 'Prism',
		'FlowProxy': 'FlowProxy',
		'Link & Optical': 'Link & Optical',
		'Datapath & Bindings': 'Datapath & Bindings',
		'Parameters': 'Parameters',
		'Diagnostics & Backup': 'Diagnostics & Backup',
		'Overview & ONUs': 'Overview & ONUs',
		'Nodes': 'Nodes',
		'Clients': 'Clients',
		'Wireless & Mesh': 'Wireless & Mesh',
		'WiFi Radios': 'WiFi Radios',
		'Status & Bridge': 'Status & Bridge',
		'Multicast Proxy': 'Multicast Proxy',
		'Unicast Relay (msd)': 'Unicast Relay (msd)',
		'Overview & Queues': 'Overview & Queues',
		'Connections': 'Connections',
		'Live Events': 'Live Events',
		'Top Domains': 'Top Domains',
		'Overview & Logs': 'Overview & Logs',
		'DDNS': 'DDNS',
		'SSL Certificates': 'SSL Certificates',
		'Reverse Proxy': 'Reverse Proxy',
		'Port Forwarding': 'Port Forwarding',
		'Profiles': 'Profiles',
		'ACL Rules': 'ACL Rules',
		'Rules': 'Rules',
		'AdBlock': 'AdBlock',
		'Preview & Logs': 'Preview & Logs',
		'Open Original Page': 'Open Original Page',
		'光猫接入': 'PON Access',
		'PON 接入': 'PON Access',
		'FTTR 全光组网': 'FTTR Optical Network',
		'Mesh 组网': 'Mesh Network',
		'IPTV 专网': 'IPTV Network',
		'NPU 行为审计': 'NPU Traffic Audit',
		'固件槽位': 'Firmware Slots',
		'固件更新': 'Firmware Update'
	},
	'zh-CN': {
		'PON Access': 'PON 接入',
		'FTTR Optical Network': 'FTTR 全光组网',
		'Mesh Network': 'Mesh 组网',
		'IPTV Network': 'IPTV 专网',
		'ZTE SQM': 'ZTE 智能流控',
		'NPU Traffic Audit': 'NPU 行为审计',
		'Firmware Slots': '固件槽位',
		'Firmware Update': '固件更新',
		'Lumen': 'Lumen 网络服务',
		'Prism': 'Prism 代理',
		'FlowProxy': 'FlowProxy 分流',
		'Link & Optical': '链路与光路',
		'Datapath & Bindings': '数据通道与绑定',
		'Parameters': '参数配置',
		'Diagnostics & Backup': '诊断与备份',
		'Overview & ONUs': '概览与从光猫',
		'Settings': '设置',
		'Nodes': '节点管理',
		'Clients': '终端列表',
		'Wireless & Mesh': '无线与组网',
		'WiFi Radios': '无线射频',
		'Advanced': '高级设置',
		'Status & Bridge': '状态与桥接',
		'Multicast Proxy': '组播代理',
		'Unicast Relay (msd)': '单播中继 (msd)',
		'Overview & Queues': '概览与队列',
		'Connections': '实时连接',
		'Live Events': '实时事件',
		'Top Domains': '热门域名',
		'Slots': '固件槽位',
		'Update': '固件更新',
		'Overview & Logs': '概览与日志',
		'Overview': '概览',
		'DDNS': '动态域名',
		'SSL Certificates': 'SSL 证书',
		'Reverse Proxy': '反向代理',
		'Port Forwarding': '端口转发',
		'Profiles': '配置文件',
		'ACL Rules': '访问控制规则',
		'Logs': '日志',
		'Rules': '分流规则',
		'AdBlock': '广告过滤',
		'Preview & Logs': '规则预览与日志',
		'Open Original Page': '打开原版页面',
		'Apply Config': '应用配置',
		'Re-register': '重新注册',
		'Recalibrate': '重新校准',
		'Reinit Port': '重载光口',
		'Stop Laser': '关闭激光',
		'Refresh': '刷新',
		'Auto-refresh': '自动刷新',
		'Save & Apply': '保存并应用',
		'Sync Factory': '同步出厂参数',
		'Reload': '重新加载',
		'Reset Changes': '重置修改',
		'ONU State': 'ONU 状态',
		'OLT & Registration': 'OLT 与注册信息',
		'SFF-8472 DDM Optical Telemetry': 'SFF-8472 DDM 光功率遥测',
		'Optical Power (dBm)': '光功率曲线 (dBm)',
		'PON Traffic': 'PON 实时流量',
		'RX Power': '接收光功率',
		'TX Power': '发射光功率',
		'Bias Current': '偏置电流',
		'Module Temp': '模块温度',
		'Supply Voltage': '供电电压',
		'Calibration': '校准状态',
		'Calibrated': '已校准',
		'Uncalibrated': '未校准',
		'TX Laser': '发射激光',
		'RX LOS': '无光告警',
		'PLL Lock': 'PLL 锁定',
		'CDR Lock': 'CDR 锁定',
		'DS Sync': '下行同步',
		'OMCI Ready': 'OMCI 就绪',
		'OLT Vendor': 'OLT 厂商',
		'OLT Version': 'OLT 版本',
		'ONU-ID': 'ONU ID',
		'EqD': '均衡延迟 EqD',
		'Alloc IDs': 'Alloc ID 列表',
		'GEM IDs': 'GEM ID 列表',
		'LOID Auth': 'LOID 认证',
		'Factory Model / SN': '出厂型号 / SN',
		'GEM / VLAN Datapath Candidates': 'GEM / VLAN 数据通道候选',
		'Managed L2 Bridges': '已托管二层网桥',
		'Bind WAN': '绑定 WAN',
		'Bind IPTV': '绑定 IPTV',
		'Bind Bridge': '绑定网桥',
		'Unbind Bridge': '解绑网桥',
		'Alloc ID': 'Alloc ID',
		'GEM ID': 'GEM ID',
		'UNI VID': 'UNI VLAN',
		'ANI VID': 'ANI VLAN',
		'VLAN Action': 'VLAN 动作',
		'Multicast': '组播',
		'AES': 'AES 加密',
		'Bridge': '网桥',
		'PON Interface': 'PON 接口',
		'VID': 'VLAN ID',
		'Mcast VID': '组播 VLAN',
		'LAN Ports': 'LAN 端口',
		'UGEM TX Pkts': 'UGEM 发送包',
		'DRSMT RX Pkts': 'DRSMT 接收包',
		'Link & Hardware': '链路与硬件',
		'OLT Authentication': 'OLT 认证参数',
		'ONU Identity': 'ONU 设备标识',
		'Security & OMCI': '安全与 OMCI',
		'Enabled': '启用',
		'Mode': '模式',
		'Auto Calibrate': '自动校准',
		'DDM RX Offset': 'DDM 接收偏移',
		'DDM TX Offset': 'DDM 发射偏移',
		'GE Ports': 'GE 端口数',
		'Serial Number': '序列号 SN',
		'LOID': '逻辑标识 LOID',
		'LOID Password': 'LOID 密码',
		'Registration ID': '注册 ID',
		'Operator ID': '运营商 ID',
		'PON MAC Address': 'PON MAC 地址',
		'Vendor ID': '厂商 ID',
		'Equipment ID': '设备型号 ID',
		'Hardware Version': '硬件版本',
		'Software Version A': '软件版本 A',
		'Software Version B': '软件版本 B',
		'OMCC Version': 'OMCC 版本',
		'OAM Operator': 'EPON 运营商',
		'EPON Auth Mode': 'EPON 认证模式',
		'Disable Enhanced Security': '禁用增强安全',
		'Enhanced Security Mode': '增强安全模式',
		'Enhanced Security PSK': '增强安全预共享密钥',
		'OMCI TX Mode': 'OMCI 发送模式',
		'OMCI IK Mode': 'OMCI 密钥模式',
		'Capture OMCI': '抓取 OMCI',
		'Load Events': '加载事件',
		'Read HW Registers': '读取硬件寄存器',
		'Backup Param MTD': '备份参数分区',
		'Backup Calib MTD': '备份校准分区',
		'Collect Debug Bundle': '收集调试包',
		'OMCI Capture': 'OMCI 报文',
		'Events': '事件记录',
		'HW Registers': '硬件寄存器',
		'Direction': '方向',
		'TCI': 'TCI',
		'Action': '动作',
		'ME Name': '管理实体',
		'Class ID': '类 ID',
		'Entity ID': '实体 ID',
		'MIC': 'MIC 校验',
		'Hex': '十六进制',
		'Stop optical TX laser? This will immediately disconnect PON uplink.': '确认关闭光模块发射激光？这将立即断开 PON 上行链路。',
		'Unbind selected bridge "%s"?': '确认解绑所选网桥 “%s”？',
		'Protocol': '协议',
		'Device': '设备',
		'VLAN ID': 'VLAN ID',
		'Username': '用户名',
		'Password': '密码',
		'Enable IPv6': '启用 IPv6',
		'VLAN Tagging': 'VLAN 标签模式',
		'Untagged': '去标签 (Untagged)',
		'Tagged': '带标签 (Tagged)',
		'Bridge Name': '网桥名称',
		'Add ONU': '添加从光猫',
		'Edit ONU': '编辑从光猫',
		'Reboot ONU': '重启从光猫',
		'Isolate': '隔离',
		'Unisolate': '解除隔离',
		'Remove': '删除',
		'Rescan': '重新扫描',
		'Laser ON': '开启激光',
		'Laser OFF': '关闭激光',
		'OLT State': '主光猫 OLT 状态',
		'Sub-ONTs': '从光猫数',
		'OLT TX Power': 'OLT 发光功率',
		'OLT Temp': 'OLT 温度',
		'Alias': '备注名',
		'Model': '型号',
		'State': '状态',
		'Distance': '距离',
		'OLT RX': 'OLT 接收',
		'ONU RX': '从光猫接收',
		'ONU TX': '从光猫发射',
		'GEM': 'GEM',
		'Uptime': '在线时长',
		'Whitelist': '白名单',
		'Auth Mode': '认证模式',
		'Auto Bridge': '自动桥接',
		'Hairpin': '同口回环 (Hairpin)',
		'Rogue ONU Detect': '流氓光猫检测',
		'Guaranteed Bandwidth': '保障带宽',
		'Max Bandwidth': '最大带宽',
		'IPTV VLAN': 'IPTV VLAN',
		'WPS Pair': 'WPS 配对',
		'Open Pair': '开放配对',
		'Sync All': '全网同步',
		'Locate': '闪灯定位',
		'LED On': '开启指示灯',
		'LED Off': '关闭指示灯',
		'Edit Override': '节点覆写',
		'Reboot': '重启',
		'Diagnostics': '诊断信息',
		'Role': '角色',
		'Backhaul': '回程方式',
		'RSSI': '信号强度',
		'Tx / Rx': '发送 / 接收',
		'LED': '指示灯',
		'Set Alias': '设置备注',
		'Steer': '漫游引导',
		'Kick': '踢下线',
		'Ban': '拉黑',
		'Unban': '解除拉黑',
		'Hostname / Alias': '主机名 / 备注',
		'Node': '所属节点',
		'Band / Type': '频段 / 类型',
		'Signal': '信号',
		'Status': '状态',
		'Mesh Mode': '组网模式',
		'Architecture': '组网架构',
		'Smart Connect': '多频合一',
		'MLO': 'Wi-Fi 7 MLO',
		'Guest WiFi': '访客网络',
		'IoT WiFi': '物联网专网',
		'Fast Roaming': '快速漫游',
		'Backhaul & Offload': '回程与硬件加速',
		'Access Control': '访问控制 (ACL)',
		'WoE Offload': 'WoE 硬件卸载',
		'Mesh ID': 'Mesh ID',
		'Apply': '应用',
		'Renew': '重新获取',
		'Disable': '停用',
		'Stop': '停止',
		'Start': '启动',
		'Restart': '重启',
		'Playlist & Relay URLs': '单播中继与播放地址',
		'Reset Stats': '重置统计',
		'Limit Host': '主机限速',
		'Limit App': '应用限速',
		'Limit Flow': '流限速',
		'Clear Limits': '清除限速',
		'Service': '服务状态',
		'Profile': '策略模式',
		'Shaper Rate': '整形带宽',
		'Autorate RTT': '动态探测延迟',
		'Link Load': '链路负载',
		'DPI Flows': 'DPI 识别流',
		'Queue': '队列',
		'Name / Priority': '名称 / 优先级',
		'Weight / Rate': '权重 / 速率',
		'Packets': '数据包',
		'Bytes': '字节数',
		'Dropped': '丢包数',
		'Drop Rate': '丢包率',
		'Path': '转发路径',
		'Source': '源地址',
		'Destination': '目标地址',
		'App / DPI': '应用识别',
		'DSCP': 'DSCP',
		'Rate': '速率',
		'Limit': '限速',
		'Clear Logs': '清空日志',
		'Time': '时间',
		'Client': '终端',
		'Domain / Target': '域名 / 目标',
		'Category': '分类',
		'Hits': '命中次数',
		'Last Seen': '最近活跃',
		'Active Slot': '当前活动槽位',
		'Next Boot': '下次启动槽位',
		'Switch Slot': '切换启动槽位',
		'Switch & Reboot': '切换并立即重启',
		'Slot': '槽位',
		'Active': '当前运行',
		'MTD': 'MTD 分区',
		'Valid': '有效',
		'Version': '版本',
		'Build': '构建信息',
		'Product': '产品型号',
		'Serial': '序列号',
		'Check Now': '立即检查',
		'Download': '下载固件',
		'Cancel': '取消',
		'Flash Upgrade': '刷写升级',
		'Ignore': '忽略此版本',
		'Keep Settings': '保留当前配置',
		'Current Firmware': '当前固件',
		'Available Release': '可用新版本',
		'Download Progress': '下载进度',
		'Release Notes': '更新日志',
		'Sync Now': '立即同步',
		'Issue / Renew': '签发 / 续期',
		'Add': '添加',
		'Edit': '编辑',
		'Provider': '服务商',
		'Domain': '域名',
		'IP Mode': 'IP 类型',
		'Last IP': '当前解析 IP',
		'Updated': '更新时间',
		'Domains': '域名列表',
		'Challenge': '验证方式',
		'Issuer': '颁发机构',
		'Days Left': '剩余天数',
		'Listen Port': '监听端口',
		'Backend URL': '后端地址',
		'TLS / Cert': 'TLS / 证书',
		'Target IP': '目标 IP',
		'Target Port': '目标端口',
		'Update Sub': '更新订阅',
		'Update GeoData': '更新地理库',
		'Update Chnroute': '更新国内路由',
		'Wipe FakeIP': '清除 FakeIP 缓存',
		'Open Dashboard': '打开面板',
		'New Profile': '新建配置',
		'View / Edit': '查看 / 编辑',
		'Activate': '设为当前',
		'Validate': '校验语法',
		'Delete': '删除',
		'Add Rule': '添加规则',
		'Enable': '启用',
		'Update AdBlock': '更新广告规则',
		'Update Service IPs': '更新服务 IP',
		'Enable NPU Offload': '启用 NPU 硬件加速',
		'Add TCP Rule': '添加 TCP 规则',
		'Add UDP Rule': '添加 UDP 规则',
		'Test Domain': '测试域名',
		'Add to Whitelist': '加入白名单',
		'Whitelist Domains': '白名单域名',
		'Recent Blocked': '最近拦截记录',
		'nftables Preview': 'nftables 规则预览',
		'Service Logs': '服务日志',
		'Copy': '复制',
		'Close': '关闭',
		'Running': '运行中',
		'Stopped': '已停止',
		'Online': '在线',
		'Offline': '离线',
		'Saved and applied': '已保存并应用',
		'Operation completed': '操作已完成',
		'Copied to clipboard': '已复制到剪贴板',
		'No data': '暂无数据',
		'Loading...': '加载中...',
		'Confirm': '确认',
		'Clear': '清空',
		/* Additional zh-CN coverage: labels, statuses, combos, dialogs, KPIs */
		'Yes': '是',
		'No': '否',
		'ON': '开启',
		'OFF': '关闭',
		'UP': '已启动',
		'OK': '正常',
		'FAIL': '失败',
		'Error': '错误',
		'Done': '完成',
		'Unknown': '未知',
		'Idle': '空闲',
		'Invalid': '无效',
		'Agent': '子节点 (Agent)',
		'Controller': '主节点 (Controller)',
		'Banned': '已拉黑',
		'Connected': '已连接',
		'BLOCKED': '已拦截',
		'ALLOWED': '已放行',
		'any': '任意',
		'Total': '总计',
		'Default': '默认',
		'Auto': '自动',
		'None': '无',
		'None (Open)': '无加密 (开放)',
		'Open': '开放认证',
		'Wired': '有线回程',
		'Wireless': '无线回程',
		'Disabled': '禁用',
		'Allow (Whitelist)': '允许 (白名单)',
		'Deny (Blacklist)': '拒绝 (黑名单)',
		'Hardware (HW)': '硬件 (HW)',
		'Software (SW)': '软件 (SW)',
		'Default Key': '默认密钥',
		'Custom': '自定义',
		'Serial Number (SN)': '序列号 (SN)',
		'Mode 0 (Disabled)': '模式 0 (禁用)',
		'Mode 1 (Standard)': '模式 1 (标准)',
		'Mode 2 (AES-CMAC)': '模式 2 (AES-CMAC)',
		'Mode 3 (Enhanced)': '模式 3 (增强)',
		'WPA2/WPA3 Mixed': 'WPA2/WPA3 混合',
		'WPA/WPA2 Mixed': 'WPA/WPA2 混合',
		'Unicast': '单播',
		'Route': '路由模式',
		'Global': '全局',
		'Organization': '组织范围',
		'Site': '站点范围',
		'Admin': '管理范围',
		'Realm': '域范围',
		'Balanced': '均衡模式',
		'Gaming': '游戏低延迟',
		'Streaming': '影音流媒体',
		'Bulk': '大流量下载',
		'Stable': '稳定版',
		'Beta': '测试版',
		'Snapshot': '开发快照',
		'Dual Stack': '双栈 (IPv4 + IPv6)',
		'Redirect': '重定向 (Redirect)',
		'Mixed': '混合模式',
		'Rule': '规则分流',
		'Direct': '直连',
		'Proxy': '代理',
		'Reject': '拒绝',
		'IPoE IP / Gateway': 'IPoE IP / 网关',
		'WAN IPv4': 'WAN IPv4',
		'WAN IPv6': 'WAN IPv6',
		'Core': '代理内核',
		'NPU / HW Flows': 'NPU / 硬件流',
		'Rules:': '规则数:',
		'Chnroute (v4 / v6)': '国内路由表 (v4 / v6)',
		'Autorate ON': '动态调速已开启',
		'Autorate OFF': '动态调速已关闭',
		'NPU Offload ON': 'NPU 硬件加速已开启',
		'OMCI Frame #': 'OMCI 帧 #',
		'SSL Certificate': 'SSL 证书',
		'ACL Rule': '访问控制规则',
		'Edit ACL Rule': '编辑访问控制规则',
		'TCP Rule': 'TCP 规则',
		'UDP Rule': 'UDP 规则',
		'Audit Event': '审计事件详情',
		'Mesh Diagnostics': 'Mesh 诊断信息',
		'Offload & Datapath': '硬件加速与数据路径',
		'2.4 GHz': '2.4 GHz',
		'5 GHz': '5 GHz',
		'5 GHz High': '5 GHz 高频',
		'2.4G Channel': '2.4G 信道',
		'5G Channel': '5G 信道',
		'2.4G Roam RSSI': '2.4G 漫游阈值',
		'5G Roam RSSI': '5G 漫游阈值',
		'Kick RSSI': '弱信号踢除阈值',
		'802.11r (Fast BSS)': '802.11r 快速漫游',
		'802.11k (RRM)': '802.11k 邻居测量',
		'802.11v (BTM)': '802.11v 漫游引导',
		'Backhaul Channel': '回程信道',
		'ACL MACs': 'ACL MAC 列表',
		'Encryption': '加密方式',
		'SSID': '无线名称 (SSID)',
		'MAC': 'MAC 地址',
		'SN': '序列号 SN',
		'IP': 'IP 地址',
		'IP Address': 'IP 地址',
		'WAN Interface': 'WAN 接口',
		'Upstream Interface': '上行接口',
		'Downstream Interface': '下行接口',
		'Option 60 Vendor Class': 'Option 60 厂商标识',
		'IGMP Version': 'IGMP 版本',
		'Robustness': '健壮性系数',
		'Query Interval': '查询间隔',
		'Scope': '组播范围',
		'Bind Address': '监听地址',
		'Threads': '工作线程数',
		'Ring Buffer': '环形缓冲区',
		'Precache': '预缓存大小',
		'Rejoin Time': '重连间隔',
		'RTP Relay': 'RTP 中继地址',
		'UDP Relay': 'UDP 中继地址',
		'Playlist': '播放列表地址',
		'Autorate': '动态速率调节',
		'Trust DSCP': '信任 DSCP 标记',
		'OAF App DB': 'OAF 应用特征库',
		'Flow ID': '流 ID',
		'NPU HW': 'NPU 硬件',
		'DDR': 'DDR 加速',
		'CPU': 'CPU 转发',
		'OS / Device': '系统 / 设备类型',
		'Max Events': '最大事件数',
		'Retention': '保留时长',
		'Audit DNS': '审计 DNS',
		'Audit HTTP': '审计 HTTP',
		'Audit TLS SNI': '审计 TLS SNI',
		'Audit QUIC': '审计 QUIC',
		'Ignore LAN-to-LAN': '忽略局域网互访',
		'Exclude IPs': '排除 IP 列表',
		'Level': '级别',
		'List': '规则列表',
		'Published': '发布时间',
		'SHA256': 'SHA256 校验',
		'Auto Check': '自动检查更新',
		'Channel': '更新通道',
		'Repository / URL': '仓库 / 地址',
		'Mirror URL': '镜像地址',
		'HTTP Proxy': 'HTTP 代理',
		'Check Interval': '检查间隔',
		'API Token / Key': 'API 令牌 / 密钥',
		'API Secret': 'API 密钥',
		'Interval': '同步间隔',
		'DNS Provider': 'DNS 服务商',
		'Email': '电子邮箱',
		'Enable TLS': '启用 TLS',
		'Certificate Name': '证书名称',
		'WebSocket': '支持 WebSocket',
		'Core Type': '内核类型',
		'Active Profile': '当前配置文件',
		'Routing Mode': '路由模式',
		'Proxy Mode': '代理模式',
		'DNS Hijack': 'DNS 劫持',
		'NPU Offload': 'NPU 硬件加速',
		'Dashboard Port': '面板端口',
		'Dashboard Secret': '面板密钥',
		'Source IP / CIDR': '源 IP / 网段',
		'Source MAC': '源 MAC 地址',
		'Dest IP / CIDR': '目标 IP / 网段',
		'Dest Ports': '目标端口',
		'Chnroute Bypass': '国内 IP 直连',
		'TProxy Port': 'TProxy 端口',
		'DNS Port': 'DNS 端口',
		'Proxy Port / Mark': '代理端口 / 标记',
		'Downloading': '正在下载',
		'Click "Read HW Registers" to query hardware registers.': '点击“读取硬件寄存器”以查询硬件寄存器状态。',
		'Select a managed L2 bridge first': '请先选择一个已托管的二层网桥',
		'Select an ONU first': '请先选择一个从光猫',
		'Select a node first': '请先选择一个节点',
		'Select a client first': '请先选择一个终端',
		'Select an item first': '请先选择一个条目',
		'Select a certificate first': '请先选择一个证书',
		'Select a profile first': '请先选择一个配置文件',
		'Enter a domain first': '请先输入域名',
		'e.g. 41': '例如 41',
		'owner/repo or https://...': 'owner/repo 或 https://...',
		'Static': '静态 IP',
		'PPPoE': 'PPPoE 拨号',
		'DHCP': 'DHCP 动态获取',
		'RX': '接收 (RX)',
		'TX': '发送 (TX)',
		'TCP': 'TCP',
		'UDP': 'UDP',
		'VPN': 'VPN 代理',
		'#': '排名'
	},
	'zh-TW': {
		'PON Access': 'PON 光纖接取',
		'FTTR Optical Network': 'FTTR 全光網路',
		'Mesh Network': 'Mesh 網狀網路',
		'IPTV Network': 'IPTV 專網',
		'ZTE SQM': 'ZTE 智慧流控',
		'NPU Traffic Audit': 'NPU 流量審計',
		'Firmware Slots': '韌體槽位',
		'Firmware Update': '韌體更新',
		'Lumen': 'Lumen 網路服務',
		'Prism': 'Prism 代理',
		'FlowProxy': 'FlowProxy 分流',
		'Link & Optical': '鏈路與光路',
		'Datapath & Bindings': '資料通道與綁定',
		'Parameters': '參數設定',
		'Diagnostics & Backup': '診斷與備份',
		'Overview & ONUs': '概覽與從光貓',
		'Settings': '設定',
		'Nodes': '節點管理',
		'Clients': '終端列表',
		'Wireless & Mesh': '無線與組網',
		'WiFi Radios': '無線射頻',
		'Advanced': '進階設定',
		'Status & Bridge': '狀態與橋接',
		'Multicast Proxy': '群播代理',
		'Unicast Relay (msd)': '單播中繼 (msd)',
		'Overview & Queues': '概覽與佇列',
		'Connections': '即時連線',
		'Live Events': '即時事件',
		'Top Domains': '熱門網域',
		'Slots': '韌體槽位',
		'Update': '韌體更新',
		'Overview & Logs': '概覽與日誌',
		'Overview': '概覽',
		'DDNS': '動態網域',
		'SSL Certificates': 'SSL 憑證',
		'Reverse Proxy': '反向代理',
		'Port Forwarding': '通訊埠轉發',
		'Profiles': '設定檔',
		'ACL Rules': '存取控制規則',
		'Logs': '日誌',
		'Rules': '分流規則',
		'AdBlock': '廣告過濾',
		'Preview & Logs': '規則預覽與日誌',
		'Open Original Page': '開啟原版頁面',
		'Apply Config': '套用設定',
		'Re-register': '重新註冊',
		'Recalibrate': '重新校準',
		'Reinit Port': '重載光口',
		'Stop Laser': '關閉雷射',
		'Refresh': '重新整理',
		'Auto-refresh': '自動重新整理',
		'Save & Apply': '儲存並套用',
		'Sync Factory': '同步出廠參數',
		'Reload': '重新載入',
		'Reset Changes': '重設變更',
		'ONU State': 'ONU 狀態',
		'OLT & Registration': 'OLT 與註冊資訊',
		'SFF-8472 DDM Optical Telemetry': 'SFF-8472 DDM 光功率遙測',
		'Optical Power (dBm)': '光功率曲線 (dBm)',
		'PON Traffic': 'PON 即時流量',
		'RX Power': '接收光功率',
		'TX Power': '發射光功率',
		'Bias Current': '偏置電流',
		'Module Temp': '模組溫度',
		'Supply Voltage': '供電電壓',
		'Calibration': '校準狀態',
		'Calibrated': '已校準',
		'Uncalibrated': '未校準',
		'Capture OMCI': '擷取 OMCI',
		'Load Events': '載入事件',
		'Read HW Registers': '讀取硬體暫存器',
		'Backup Param MTD': '備份參數分區',
		'Backup Calib MTD': '備份校準分區',
		'Collect Debug Bundle': '收集除錯封包',
		'Bind WAN': '綁定 WAN',
		'Bind IPTV': '綁定 IPTV',
		'Bind Bridge': '綁定網橋',
		'Unbind Bridge': '解綁網橋',
		'Switch Slot': '切換啟動槽位',
		'Switch & Reboot': '切換並重新啟動',
		'Check Now': '立即檢查',
		'Download': '下載韌體',
		'Flash Upgrade': '刷寫升級',
		'Keep Settings': '保留目前設定',
		'Sync Now': '立即同步',
		'Issue / Renew': '簽發 / 續期',
		'Test Domain': '測試網域',
		'Add to Whitelist': '加入白名單',
		'Running': '執行中',
		'Stopped': '已停止',
		'Online': '線上',
		'Offline': '離線',
		'Saved and applied': '已儲存並套用',
		'Operation completed': '操作已完成',
		'Copied to clipboard': '已複製到剪貼簿',
		'No data': '無資料',
		'Loading...': '載入中...',
		'Yes': '是',
		'No': '否',
		'ON': '開啟',
		'OFF': '關閉',
		'UP': '已啟動',
		'OK': '正常',
		'FAIL': '失敗',
		'Error': '錯誤',
		'Done': '完成',
		'Unknown': '未知',
		'Idle': '閒置',
		'Active': '目前執行',
		'Next Boot': '下次啟動槽位',
		'Valid': '有效',
		'Invalid': '無效',
		'Agent': '子節點 (Agent)',
		'Controller': '主節點 (Controller)',
		'Banned': '已封鎖',
		'Connected': '已連線',
		'BLOCKED': '已攔截',
		'ALLOWED': '已放行',
		'Default': '預設',
		'Auto': '自動',
		'None': '無',
		'Wired': '有線回程',
		'Wireless': '無線回程',
		'Slot': '槽位',
		'OMCI Frame #': 'OMCI 訊框 #',
		'IPoE IP / Gateway': 'IPoE IP / 閘道',
		'Core': '代理核心',
		'NPU / HW Flows': 'NPU / 硬體流',
		'Rules:': '規則數:',
		'Chnroute (v4 / v6)': '國內路由表 (v4 / v6)',
		'SSL Certificate': 'SSL 憑證',
		'ACL Rule': '存取控制規則',
		'TCP Rule': 'TCP 規則',
		'UDP Rule': 'UDP 規則'
	},
	'fr': {
		'PON Access': 'Accès PON',
		'FTTR Optical Network': 'Réseau Optique FTTR',
		'Mesh Network': 'Réseau Mesh',
		'IPTV Network': 'Réseau IPTV',
		'ZTE SQM': 'ZTE SQM',
		'NPU Traffic Audit': 'Audit Trafic NPU',
		'Firmware Slots': 'Emplacements Firmware',
		'Firmware Update': 'Mise à jour Firmware',
		'Link & Optical': 'Liaison & Optique',
		'Datapath & Bindings': 'Flux & Liaisons',
		'Parameters': 'Paramètres',
		'Diagnostics & Backup': 'Diagnostics & Sauvegarde',
		'Overview & ONUs': 'Aperçu & ONUs',
		'Settings': 'Paramètres',
		'Nodes': 'Nœuds',
		'Clients': 'Clients',
		'Wireless & Mesh': 'Sans-fil & Mesh',
		'WiFi Radios': 'Radios Wi-Fi',
		'Advanced': 'Avancé',
		'Status & Bridge': 'État & Pont',
		'Multicast Proxy': 'Proxy Multicast',
		'Unicast Relay (msd)': 'Relais Unicast (msd)',
		'Overview & Queues': 'Aperçu & Files',
		'Connections': 'Connexions',
		'Live Events': 'Événements',
		'Top Domains': 'Top Domaines',
		'Overview & Logs': 'Aperçu & Journaux',
		'Overview': 'Aperçu',
		'SSL Certificates': 'Certificats SSL',
		'Reverse Proxy': 'Proxy Inverse',
		'Port Forwarding': 'Redirection de Ports',
		'Profiles': 'Profils',
		'ACL Rules': 'Règles ACL',
		'Logs': 'Journaux',
		'Rules': 'Règles',
		'Preview & Logs': 'Aperçu & Journaux',
		'Open Original Page': 'Ouvrir page originale',
		'Apply Config': 'Appliquer',
		'Re-register': 'Ré-enregistrer',
		'Recalibrate': 'Recalibrer',
		'Reinit Port': 'Réinitialiser port',
		'Stop Laser': 'Arrêter laser',
		'Refresh': 'Actualiser',
		'Auto-refresh': 'Actualisation auto',
		'Save & Apply': 'Enregistrer & Appliquer',
		'Sync Factory': 'Sync. usine',
		'RX Power': 'Puissance RX',
		'TX Power': 'Puissance TX',
		'Bias Current': 'Courant de polarisation',
		'Module Temp': 'Temp. module',
		'Supply Voltage': 'Tension',
		'Bind WAN': 'Lier WAN',
		'Bind IPTV': 'Lier IPTV',
		'Bind Bridge': 'Lier Pont',
		'Unbind Bridge': 'Délier Pont',
		'Capture OMCI': 'Capturer OMCI',
		'Switch Slot': 'Changer d\'emplacement',
		'Switch & Reboot': 'Changer & Redémarrer',
		'Check Now': 'Vérifier',
		'Download': 'Télécharger',
		'Flash Upgrade': 'Installer la mise à jour',
		'Keep Settings': 'Conserver la configuration',
		'Sync Now': 'Synchroniser',
		'Issue / Renew': 'Émettre / Renouveler',
		'Test Domain': 'Tester le domaine',
		'Add to Whitelist': 'Ajouter à la liste blanche',
		'Running': 'Actif',
		'Stopped': 'Arrêté',
		'Online': 'En ligne',
		'Offline': 'Hors ligne',
		'Saved and applied': 'Enregistré et appliqué',
		'Operation completed': 'Opération terminée',
		'Copied to clipboard': 'Copié dans le presse-papiers',
		'No data': 'Aucune donnée',
		'Loading...': 'Chargement...',
		'Yes': 'Oui',
		'No': 'Non',
		'ON': 'Actif',
		'OFF': 'Arrêt',
		'OK': 'OK',
		'FAIL': 'Échec',
		'Active': 'Actif',
		'Next Boot': 'Prochain démarrage',
		'Valid': 'Valide',
		'Invalid': 'Invalide',
		'Banned': 'Banni',
		'Connected': 'Connecté',
		'BLOCKED': 'BLOQUÉ',
		'ALLOWED': 'AUTORISÉ',
		'Default': 'Par défaut',
		'Auto': 'Auto',
		'None': 'Aucun',
		'Wired': 'Filaire',
		'Wireless': 'Sans fil',
		'Slot': 'Emplacement',
		'OMCI Frame #': 'Trame OMCI #'
	},
	'es': {
		'PON Access': 'Acceso PON',
		'FTTR Optical Network': 'Red Óptica FTTR',
		'Mesh Network': 'Red Mesh',
		'IPTV Network': 'Red IPTV',
		'ZTE SQM': 'ZTE SQM',
		'NPU Traffic Audit': 'Auditoría NPU',
		'Firmware Slots': 'Ranuras de Firmware',
		'Firmware Update': 'Actualización Firmware',
		'Link & Optical': 'Enlace y Óptica',
		'Datapath & Bindings': 'Ruta de Datos y Enlaces',
		'Parameters': 'Parámetros',
		'Diagnostics & Backup': 'Diagnóstico y Respaldo',
		'Overview & ONUs': 'Resumen y ONUs',
		'Settings': 'Ajustes',
		'Nodes': 'Nodos',
		'Clients': 'Clientes',
		'Wireless & Mesh': 'Wi-Fi y Mesh',
		'WiFi Radios': 'Radios Wi-Fi',
		'Advanced': 'Avanzado',
		'Status & Bridge': 'Estado y Puente',
		'Multicast Proxy': 'Proxy Multicast',
		'Unicast Relay (msd)': 'Relé Unicast (msd)',
		'Overview & Queues': 'Resumen y Colas',
		'Connections': 'Conexiones',
		'Live Events': 'Eventos en Vivo',
		'Top Domains': 'Dominios Principales',
		'Overview & Logs': 'Resumen y Registros',
		'Overview': 'Resumen',
		'SSL Certificates': 'Certificados SSL',
		'Reverse Proxy': 'Proxy Inverso',
		'Port Forwarding': 'Reenvío de Puertos',
		'Profiles': 'Perfiles',
		'ACL Rules': 'Reglas ACL',
		'Logs': 'Registros',
		'Rules': 'Reglas',
		'Preview & Logs': 'Vista Previa y Registros',
		'Open Original Page': 'Abrir página original',
		'Apply Config': 'Aplicar',
		'Re-register': 'Re-registrar',
		'Recalibrate': 'Recalibrar',
		'Reinit Port': 'Reiniciar puerto',
		'Stop Laser': 'Detener láser',
		'Refresh': 'Actualizar',
		'Auto-refresh': 'Auto-actualizar',
		'Save & Apply': 'Guardar y Aplicar',
		'Sync Factory': 'Sincr. fábrica',
		'RX Power': 'Potencia RX',
		'TX Power': 'Potencia TX',
		'Bias Current': 'Corriente de polarización',
		'Module Temp': 'Temp. módulo',
		'Supply Voltage': 'Voltaje',
		'Bind WAN': 'Enlazar WAN',
		'Bind IPTV': 'Enlazar IPTV',
		'Bind Bridge': 'Enlazar Puente',
		'Unbind Bridge': 'Desenlazar Puente',
		'Capture OMCI': 'Capturar OMCI',
		'Switch Slot': 'Cambiar ranura',
		'Switch & Reboot': 'Cambiar y Reiniciar',
		'Check Now': 'Comprobar ahora',
		'Download': 'Descargar',
		'Flash Upgrade': 'Flashear actualización',
		'Keep Settings': 'Mantener configuración',
		'Sync Now': 'Sincronizar ahora',
		'Issue / Renew': 'Emitir / Renovar',
		'Test Domain': 'Probar dominio',
		'Add to Whitelist': 'Añadir a lista blanca',
		'Running': 'En ejecución',
		'Stopped': 'Detenido',
		'Online': 'En línea',
		'Offline': 'Desconectado',
		'Saved and applied': 'Guardado y aplicado',
		'Operation completed': 'Operación completada',
		'Copied to clipboard': 'Copiado al portapapeles',
		'No data': 'Sin datos',
		'Loading...': 'Cargando...',
		'Yes': 'Sí',
		'No': 'No',
		'ON': 'Activo',
		'OFF': 'Apagado',
		'OK': 'OK',
		'FAIL': 'Error',
		'Active': 'Activo',
		'Next Boot': 'Próximo arranque',
		'Valid': 'Válido',
		'Invalid': 'Inválido',
		'Banned': 'Bloqueado',
		'Connected': 'Conectado',
		'BLOCKED': 'BLOQUEADO',
		'ALLOWED': 'PERMITIDO',
		'Default': 'Predeterminado',
		'Auto': 'Auto',
		'None': 'Ninguno',
		'Wired': 'Cableado',
		'Wireless': 'Inalámbrico',
		'Slot': 'Ranura',
		'OMCI Frame #': 'Trama OMCI #'
	},
	'ru': {
		'PON Access': 'Доступ PON',
		'FTTR Optical Network': 'Оптическая сеть FTTR',
		'Mesh Network': 'Сеть Mesh',
		'IPTV Network': 'Сеть IPTV',
		'ZTE SQM': 'ZTE SQM',
		'NPU Traffic Audit': 'Аудит трафика NPU',
		'Firmware Slots': 'Слоты прошивки',
		'Firmware Update': 'Обновление прошивки',
		'Link & Optical': 'Канал и оптика',
		'Datapath & Bindings': 'Каналы и привязки',
		'Parameters': 'Параметры',
		'Diagnostics & Backup': 'Диагностика и бэкап',
		'Overview & ONUs': 'Обзор и ONU',
		'Settings': 'Настройки',
		'Nodes': 'Узлы',
		'Clients': 'Клиенты',
		'Wireless & Mesh': 'Wi-Fi и Mesh',
		'WiFi Radios': 'Радиомодули Wi-Fi',
		'Advanced': 'Дополнительно',
		'Status & Bridge': 'Статус и мост',
		'Multicast Proxy': 'Мультикаст-прокси',
		'Unicast Relay (msd)': 'Юникаст-ретранслятор (msd)',
		'Overview & Queues': 'Обзор и очереди',
		'Connections': 'Соединения',
		'Live Events': 'События',
		'Top Domains': 'Топ доменов',
		'Overview & Logs': 'Обзор и журнал',
		'Overview': 'Обзор',
		'SSL Certificates': 'SSL-сертификаты',
		'Reverse Proxy': 'Обратный прокси',
		'Port Forwarding': 'Проброс портов',
		'Profiles': 'Профили',
		'ACL Rules': 'Правила ACL',
		'Logs': 'Журнал',
		'Rules': 'Правила',
		'Preview & Logs': 'Предпросмотр и журнал',
		'Open Original Page': 'Открыть оригинал',
		'Apply Config': 'Применить',
		'Re-register': 'Перерегистрация',
		'Recalibrate': 'Калибровка',
		'Reinit Port': 'Перезапуск порта',
		'Stop Laser': 'Отключить лазер',
		'Refresh': 'Обновить',
		'Auto-refresh': 'Автообновление',
		'Save & Apply': 'Сохранить и применить',
		'Sync Factory': 'Заводские параметры',
		'RX Power': 'Мощность RX',
		'TX Power': 'Мощность TX',
		'Bias Current': 'Ток смещения',
		'Module Temp': 'Температура модуля',
		'Supply Voltage': 'Напряжение',
		'Bind WAN': 'Привязать WAN',
		'Bind IPTV': 'Привязать IPTV',
		'Bind Bridge': 'Привязать мост',
		'Unbind Bridge': 'Отвязать мост',
		'Capture OMCI': 'Захват OMCI',
		'Switch Slot': 'Переключить слот',
		'Switch & Reboot': 'Переключить и перезагрузить',
		'Check Now': 'Проверить',
		'Download': 'Скачать',
		'Flash Upgrade': 'Прошить обновление',
		'Keep Settings': 'Сохранить настройки',
		'Sync Now': 'Синхронизировать',
		'Issue / Renew': 'Выпустить / Продлить',
		'Test Domain': 'Проверить домен',
		'Add to Whitelist': 'В белый список',
		'Running': 'Запущено',
		'Stopped': 'Остановлено',
		'Online': 'В сети',
		'Offline': 'Не в сети',
		'Saved and applied': 'Сохранено и применено',
		'Operation completed': 'Операция выполнена',
		'Copied to clipboard': 'Скопировано в буфер обмена',
		'No data': 'Нет данных',
		'Loading...': 'Загрузка...',
		'Yes': 'Да',
		'No': 'Нет',
		'ON': 'Вкл',
		'OFF': 'Выкл',
		'OK': 'ОК',
		'FAIL': 'Ошибка',
		'Active': 'Активен',
		'Next Boot': 'След. загрузка',
		'Valid': 'Корректен',
		'Invalid': 'Некорректен',
		'Banned': 'Заблокирован',
		'Connected': 'Подключён',
		'BLOCKED': 'ЗАБЛОКИРОВАНО',
		'ALLOWED': 'РАЗРЕШЕНО',
		'Default': 'По умолчанию',
		'Auto': 'Авто',
		'None': 'Нет',
		'Wired': 'Проводной',
		'Wireless': 'Беспроводной',
		'Slot': 'Слот',
		'OMCI Frame #': 'Кадр OMCI #'
	}
};

function t(s) {
	if (s == null || s === '')
		return '';

	const k = String(s);
	const loc = wb.i18n?.locale?.() || 'en';

	if (I18N[loc] && Object.prototype.hasOwnProperty.call(I18N[loc], k))
		return I18N[loc][k];

	const v = wb.tr(k);

	if (v !== k)
		return v;

	return I18N.en?.[k] ?? k;
}

/* ============================================================================
 * Scoped WinBox CSS (Auto-syncs WinBox 4 Dark/Light & WinBox Legacy tokens)
 * ========================================================================== */

function ensureStyle() {
	if (document.getElementById('wbz-style'))
		return;

	const css = [
		'.wbz-pane{position:absolute;inset:0;display:flex;flex-direction:column;min-width:0;min-height:0;background:var(--form);color:var(--label);overflow:hidden}',
		'.wbz-bar{display:flex;align-items:center;flex-wrap:wrap;gap:2px;flex:none;padding:3px 6px;background:var(--form);border-bottom:1px solid var(--border);min-height:calc(var(--lh) + 9 * var(--s));user-select:none}',
		'.wbz-bar > .wbb{min-height:calc(var(--lh) + 5 * var(--s));padding:calc(3 * var(--s)) calc(7 * var(--s))}',
		'.wbz-bar > .wbb > .ic{width:var(--i12);height:var(--i12)}',
		'.wbz-bar > .vl{width:1px;align-self:stretch;margin:1px 3px;background:var(--border);flex:none}',
		'.wbz-bar > .sp{flex:1;min-width:6px}',
		'.wbz-bar > .wbsw{margin:0 4px}',
		'.wbz-scroll{flex:1 1 0;min-height:0;overflow:auto;padding:calc(10 * var(--s)) calc(12 * var(--s));display:flex;flex-direction:column;gap:calc(10 * var(--s))}',
		'.wbz-split{flex:1 1 0;min-height:0;display:flex;flex-direction:column;overflow:hidden}',
		'.wbz-split-pane{flex:1 1 0;min-height:0;display:flex;flex-direction:column;overflow:hidden}',
		'.wbz-split-pane + .wbz-split-pane{border-top:1px solid var(--border)}',
		'.wbz-subhd{display:flex;align-items:center;gap:6px;padding:calc(4 * var(--s)) calc(10 * var(--s));background:var(--tbact);border-bottom:1px solid var(--border);font-weight:var(--w6);color:var(--laccent);flex:none}',
		'.wbz-subhd > .sp{flex:1}',
		'.wbz-tblhost{flex:1 1 0;min-height:calc(120 * var(--f));display:flex;position:relative;overflow:hidden}',
		'.wbz-tblhost > .wbt{position:absolute;inset:0}',
		'.wbz-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(calc(165 * var(--f)),1fr));gap:calc(8 * var(--s));flex:none}',
		'.wbz-kpis.cols3{grid-template-columns:repeat(auto-fit,minmax(calc(245 * var(--f)),1fr))}',
		'.wbz-kpi{background:var(--frame);border:1px solid var(--border);border-radius:var(--rad);padding:calc(7 * var(--s)) calc(10 * var(--s));display:flex;flex-direction:column;gap:calc(3 * var(--s));min-width:0}',
		'.wbz-kpi-l{font-size:calc(var(--fs) - 1px);color:var(--fade);font-weight:var(--w5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
		'.wbz-kpi-v{font-size:calc(var(--fs) + 2px);font-weight:var(--w7);color:var(--laccent);font-family:var(--mono);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;user-select:text}',
		'.wbz-kpi-s{font-size:calc(var(--fs) - 1px);color:var(--fade);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
		'.wbz-card{background:var(--frame);border:1px solid var(--border);border-radius:var(--rad);display:flex;flex-direction:column;min-width:0;overflow:hidden}',
		'.wbz-card-hd{display:flex;align-items:center;gap:6px;padding:calc(5 * var(--s)) calc(10 * var(--s));background:var(--tbact);border-bottom:1px solid var(--border);font-weight:var(--w6);color:var(--laccent);flex:none}',
		'.wbz-card-hd > .ic{width:var(--i12);height:var(--i12);flex:none}',
		'.wbz-card-hd > .sp{flex:1}',
		'.wbz-card-hd > .wbz-card-rt{display:inline-flex;align-items:center;gap:6px}',
		'.wbz-card-bd{padding:calc(8 * var(--s)) calc(10 * var(--s));display:flex;flex-direction:column;gap:calc(6 * var(--s));min-width:0}',
		'.wbz-badge{display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border-radius:4px;font-size:calc(var(--fs) - 1px);font-weight:var(--w7);line-height:calc(var(--lh) + 1px);white-space:nowrap;background:var(--tbact);color:var(--label);border:1px solid var(--border)}',
		'.wbz-badge.big{font-size:var(--fs);padding:2px 9px}',
		'.wbz-badge.ok{background:rgba(10,135,84,.16);background:color-mix(in srgb,var(--greendark) 18%,var(--frame));color:var(--greenicon);border-color:color-mix(in srgb,var(--greendark) 45%,var(--border))}',
		'.wbz-badge.warn{background:rgba(255,138,0,.16);background:color-mix(in srgb,var(--orange) 18%,var(--frame));color:var(--orange);border-color:color-mix(in srgb,var(--orange) 45%,var(--border))}',
		'.wbz-badge.err{background:rgba(203,1,13,.16);background:color-mix(in srgb,var(--error) 18%,var(--frame));color:var(--error);border-color:color-mix(in srgb,var(--error) 45%,var(--border))}',
		'.wbz-badge.info{background:rgba(17,146,240,.16);background:color-mix(in srgb,var(--primary) 18%,var(--frame));color:var(--primary);border-color:color-mix(in srgb,var(--primary) 45%,var(--border))}',
		'.wbz-badge.muted{color:var(--fade)}',
		'.wbz-dot{width:7px;height:7px;border-radius:50%;flex:none;background:currentColor}',
		'.wbz-pills{display:flex;flex-wrap:wrap;gap:4px;align-items:center}',
		'.wbz-kv{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:calc(3 * var(--s)) calc(12 * var(--s));align-items:baseline}',
		'.wbz-kv > .k{color:var(--fade);text-align:right;font-size:calc(var(--fs) - 1px);white-space:nowrap}',
		'.wbz-kv > .v{color:var(--label);font-family:var(--mono);font-size:calc(var(--fs) - 1px);overflow-wrap:anywhere;user-select:text}',
		'.wbz-meter{display:flex;flex-direction:column;gap:2px}',
		'.wbz-meter-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:calc(var(--fs) - 1px)}',
		'.wbz-meter-top > .ml{color:var(--fade)}',
		'.wbz-meter-top > .mv{font-family:var(--mono);font-weight:var(--w7);color:var(--laccent)}',
		'.wbz-meter-top > .mv.ok{color:var(--greenicon)}',
		'.wbz-meter-top > .mv.warn{color:var(--orange)}',
		'.wbz-meter-top > .mv.err{color:var(--error)}',
		'.wbz-meter-trk{position:relative;height:6px;border-radius:99px;background:var(--tbact);overflow:hidden}',
		'.wbz-meter-safe{position:absolute;top:0;bottom:0;background:color-mix(in srgb,var(--greendark) 20%,transparent);pointer-events:none}',
		'.wbz-meter-fill{position:relative;height:100%;border-radius:99px;background:var(--primary);transition:width .3s ease}',
		'.wbz-meter-fill.ok{background:var(--greenicon)}',
		'.wbz-meter-fill.warn{background:var(--orange)}',
		'.wbz-meter-fill.err{background:var(--error)}',
		'.wbz-graphs{display:grid;grid-template-columns:repeat(auto-fit,minmax(calc(300 * var(--f)),1fr));gap:calc(8 * var(--s));flex:none}',
		'.wbz-graphs .wbgraph{min-width:0;padding:4px 2px 2px}',
		'.wbz-graphs .wbgraph .gy{width:auto;min-width:68px;padding-left:6px;text-align:right;font-family:var(--mono);font-size:calc(var(--fs) - 1px);font-weight:500;white-space:nowrap}',
		'.wbz-form{display:grid;grid-template-columns:max-content minmax(calc(180 * var(--f)),1fr);gap:calc(5 * var(--s)) calc(10 * var(--s));align-items:center}',
		'.wbz-form > .sec{grid-column:1 / -1;font-weight:var(--w6);color:var(--laccent);padding:calc(6 * var(--s)) 0 calc(3 * var(--s));margin-top:calc(4 * var(--s));border-bottom:1px solid var(--border)}',
		'.wbz-form > .sec:first-child{margin-top:0;padding-top:0}',
		'.wbz-form > .fl{text-align:right;font-weight:var(--w5);color:var(--laccent);white-space:nowrap;user-select:none}',
		'.wbz-form > .fl.chg{color:var(--primary)}',
		'.wbz-form > .fv{min-width:0;display:flex;align-items:center;gap:6px}',
		'.wbz-form > .fv > .wbf,.wbz-form > .fv > .wbcombo,.wbz-form > .fv > textarea{width:100%;flex:1;min-width:0}',
		'.wbz-form > .fv > .wbb.edge{min-width:calc(22 * var(--s));padding:0}',
		'.wbz-form > .fv > .wbb.edge > .ic{width:var(--i12);height:var(--i12)}',
		'.wbz-form > .fv > textarea{min-height:calc(var(--lh) * 4 + 12px);font-family:var(--mono);resize:vertical}',
		'.wbz-form-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(calc(310 * var(--f)),1fr));gap:calc(10 * var(--s));align-items:start}',
		'.wbz-form-cols.cols2{grid-template-columns:repeat(2,minmax(0,1fr))}',
		'.wbz-col{display:flex;flex-direction:column;gap:calc(10 * var(--s));min-width:0}',
		'.wbz-checks{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center}',
		'.wbz-checks > label{display:inline-flex;align-items:center;gap:5px;cursor:pointer;user-select:none}',
		'.wbz-pre{font-family:var(--mono);font-size:calc(var(--fs) - 1px);line-height:calc(var(--lh) + 1px);background:var(--frame);color:var(--label);border:1px solid var(--border);border-radius:var(--rad);padding:calc(8 * var(--s)) calc(10 * var(--s));margin:0;overflow:auto;flex:1 1 0;min-height:calc(160 * var(--f));white-space:pre;user-select:text}',
		'.wbz-pre.wrap{white-space:pre-wrap;overflow-wrap:anywhere}',
		'.wbz-prog{height:calc(10 * var(--f));background:var(--tbact);border:1px solid var(--border);border-radius:99px;overflow:hidden}',
		'.wbz-prog > i{display:block;height:100%;background:var(--primary);border-radius:99px;transition:width .3s ease}',
		'.wbz-prog > i.ok{background:var(--greenicon)}',
		'.wbz-prog > i.err{background:var(--error)}',
		'.wbz-err{padding:calc(6 * var(--s)) calc(10 * var(--s));background:color-mix(in srgb,var(--error) 14%,var(--frame));border:1px solid var(--error);border-radius:var(--rad);color:var(--error);overflow-wrap:anywhere;flex:none}',
		'.wbz-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
		'.wbz-mono{font-family:var(--mono);user-select:text}',
		'.wbz-muted{color:var(--fade);font-size:calc(var(--fs) - 1px)}',
		'.wbz-strip{display:flex;flex-wrap:wrap;align-items:center;gap:calc(6 * var(--s)) calc(12 * var(--s));padding:calc(6 * var(--s)) calc(10 * var(--s));background:var(--frame);border-bottom:1px solid var(--border);flex:none}',
		'.wbz-strip-it{display:inline-flex;align-items:center;gap:5px;font-size:calc(var(--fs) - 1px)}',
		'.wbz-strip-it > .k{color:var(--fade)}',
		'.wbz-strip-it > .v{font-family:var(--mono);font-weight:var(--w6);color:var(--laccent)}',
		'@media (max-width:720px){.wbz-form-cols.cols2{grid-template-columns:1fr}}',
		'@media (max-width:600px){.wbz-form{grid-template-columns:1fr}.wbz-form > .fl{text-align:left}}',
		/* WinBox 3.43 Legacy (authentic Win32 GDI groupboxes, sunken StaticBox readouts, segmented meters) */
		'html[data-legacy="true"] .wbz-pane{background:#F0F0F0 !important;color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif}',
		'html[data-legacy="true"] .wbz-bar{background:#F0F0F0 !important;border-bottom:1px solid #A0A0A0 !important;box-shadow:inset 0 -1px 0 #FFFFFF !important;padding:2px 4px !important;min-height:26px !important;gap:2px !important}',
		'html[data-legacy="true"] .wbz-bar > .wbb{height:22px !important;min-height:22px !important;padding:0 7px !important;border-radius:0 !important;font-weight:400 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;color:#000000 !important;background:#F0F0F0 !important;border:1px solid #A0A0A0 !important;box-shadow:inset 1px 1px 0 #FFFFFF,1px 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wbz-bar > .wbb:hover{background:#E8E8E8 !important}',
		'html[data-legacy="true"] .wbz-bar > .wbb:active,html[data-legacy="true"] .wbz-bar > .wbb.on{background:#DCDCDC !important;box-shadow:inset 1px 1px 0 #808080 !important}',
		'html[data-legacy="true"] .wbz-bar > .wbb.ico{width:22px !important;min-width:22px !important;padding:0 !important}',
		'html[data-legacy="true"] .wbz-pane .wbb:not(.ico):not(.edge) > .ic:not(.ind){display:none !important}',
		'html[data-legacy="true"] .wbz-bar > .vl{width:2px !important;height:18px !important;align-self:center !important;margin:0 2px !important;background:transparent !important;border-left:1px solid #A0A0A0 !important;border-right:1px solid #FFFFFF !important;box-shadow:none !important}',
		'html[data-legacy="true"] .wbz-pane .wbb.accent .ic.white{color:#000000}',
		'html[data-legacy="true"] .wbz-pane .wbrg{gap:0 !important}',
		'html[data-legacy="true"] .wbz-pane .wbrg > button{height:22px !important;padding:0 8px !important;border-radius:0 !important;background:#D8D8D8 !important;color:#000000 !important;border:1px solid #A0A0A0 !important;font-size:11px !important;font-weight:400 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbz-pane .wbrg > button.on{background:#F0F0F0 !important;box-shadow:inset 1px 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wbz-scroll{padding:8px 10px !important;gap:10px !important}',
		'html[data-legacy="true"] .wbz-split-pane + .wbz-split-pane{border-top:1px solid #A0A0A0 !important;box-shadow:inset 0 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wbz-subhd{background:#F0F0F0 !important;color:#000000 !important;padding:3px 8px !important;border-bottom:1px solid #A0A0A0 !important;box-shadow:inset 0 -1px 0 #FFFFFF !important;font-weight:400 !important;font-size:11px !important}',
		'html[data-legacy="true"] .wbz-subhd > .ic{display:none !important}',
		'html[data-legacy="true"] .wbz-strip{background:#F0F0F0 !important;border-bottom:1px solid #A0A0A0 !important;box-shadow:inset 0 -1px 0 #FFFFFF !important;border-radius:0 !important;padding:4px 8px !important}',
		'html[data-legacy="true"] .wbz-strip-it > .k{color:#000000 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbz-strip-it > .v:not(:has(.wbz-badge)){background:#F0F0F0 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;padding:0 5px !important;height:18px !important;line-height:16px !important;display:inline-flex;align-items:center;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;font-size:11px !important;font-weight:400 !important;color:#000000 !important}',
		'html[data-legacy="true"] .wbz-card{background:#F0F0F0 !important;border:1px solid #A0A0A0 !important;box-shadow:inset 1px 1px 0 #FFFFFF,1px 1px 0 #FFFFFF !important;border-radius:0 !important;padding:10px 8px 8px !important;margin-top:6px !important;position:relative;overflow:visible !important}',
		'html[data-legacy="true"] .wbz-card-hd{position:relative;top:-17px;margin-bottom:-10px;width:fit-content;background:#F0F0F0 !important;border:0 !important;box-shadow:none !important;padding:0 4px !important;font-weight:400 !important;font-size:11px !important;color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbz-card-hd > .ic{display:none !important}',
		'html[data-legacy="true"] .wbz-card-hd > .sp{display:none !important}',
		'html[data-legacy="true"] .wbz-card-hd.has-rt{position:static;margin-top:-17px;margin-bottom:0}',
		'html[data-legacy="true"] .wbz-card-hd.has-rt > .wbz-card-rt{position:absolute;top:-10px;right:8px;background:#F0F0F0;padding:0 4px;display:inline-flex;align-items:center;gap:4px}',
		'html[data-legacy="true"] .wbz-card-bd{padding:2px 0 0 !important;gap:6px !important}',
		'html[data-legacy="true"] .wbz-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:4px 12px !important}',
		'html[data-legacy="true"] .wbz-kpis.cols3,html[data-legacy="true"] .wbz-kpis:has(> .wbz-card){grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px 10px !important}',
		'html[data-legacy="true"] .wbz-kpi{display:flex !important;flex-direction:row !important;align-items:center !important;gap:6px !important;background:transparent !important;border:0 !important;box-shadow:none !important;border-radius:0 !important;padding:0 !important}',
		'html[data-legacy="true"] .wbz-kpi-l{text-align:right !important;font-size:11px !important;font-weight:400 !important;color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;flex:none}',
		'html[data-legacy="true"] .wbz-kpi-v{flex:1 !important;min-width:0;height:18px !important;line-height:16px !important;padding:0 4px !important;background:#F0F0F0 !important;color:#000000 !important;font-size:11px !important;font-weight:400 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important}',
		'html[data-legacy="true"] .wbz-kpi > .wbz-row{flex:1;min-width:0}',
		'html[data-legacy="true"] .wbz-kpi > .wbz-row > .wbz-badge{flex:1;min-width:0}',
		'html[data-legacy="true"] .wbz-kpi-s{font-size:11px !important;color:#696969 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;flex:none;max-width:45%}',
		'html[data-legacy="true"] .wbz-kpi-s:empty{display:none !important}',
		'html[data-legacy="true"] .wbz-kv > .k{color:#000000 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbz-kv > .v{color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;font-size:11px !important}',
		'html[data-legacy="true"] .wbz-pre{border-radius:0 !important;background:#FFFFFF !important;color:#000000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;box-shadow:none !important;padding:6px 8px !important;font-family:"Courier New",Consolas,monospace !important}',
		'html[data-legacy="true"] .wbz-meter-top{align-items:center !important}',
		'html[data-legacy="true"] .wbz-meter-top > .ml{color:#000000 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbz-meter-top > .mv{background:#F0F0F0 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;padding:0 5px !important;height:18px !important;line-height:16px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;font-size:11px !important;font-weight:400 !important;color:#000000 !important}',
		'html[data-legacy="true"] .wbz-meter-top > .mv.ok{color:#006400 !important}',
		'html[data-legacy="true"] .wbz-meter-top > .mv.warn{color:#804000 !important}',
		'html[data-legacy="true"] .wbz-meter-top > .mv.err{color:#A00000 !important}',
		'html[data-legacy="true"] .wbz-meter-trk{height:12px !important;padding:1px !important;background:#FFFFFF !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important}',
		'html[data-legacy="true"] .wbz-meter-safe{display:none !important}',
		'html[data-legacy="true"] .wbz-meter-fill{border-radius:0 !important;transition:none !important;background:repeating-linear-gradient(90deg,#000080 0 6px,#FFFFFF 6px 8px) !important}',
		'html[data-legacy="true"] .wbz-meter-fill.err,html[data-legacy="true"] .wbz-meter-fill.bad{background:repeating-linear-gradient(90deg,#A00000 0 6px,#FFFFFF 6px 8px) !important}',
		'html[data-legacy="true"] .wbz-prog{height:12px !important;padding:1px !important;background:#FFFFFF !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important}',
		'html[data-legacy="true"] .wbz-prog > i,html[data-legacy="true"] .wbz-prog-fill{border-radius:0 !important;transition:none !important;background:repeating-linear-gradient(90deg,#000080 0 6px,#FFFFFF 6px 8px) !important}',
		'html[data-legacy="true"] .wbz-prog > i.err,html[data-legacy="true"] .wbz-prog > i.bad,html[data-legacy="true"] .wbz-prog-fill.err,html[data-legacy="true"] .wbz-prog-fill.bad{background:repeating-linear-gradient(90deg,#A00000 0 6px,#FFFFFF 6px 8px) !important}',
		'html[data-legacy="true"] .wbz-pill::before,html[data-legacy="true"] .wbz-badge::before,html[data-legacy="true"] .wbz-dot{display:none !important;border-radius:0 !important}',
		'html[data-legacy="true"] .wbz-pill,html[data-legacy="true"] .wbz-badge,html[data-legacy="true"] .wbz-badge.big{background:#F0F0F0 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;box-shadow:none !important;border-radius:0 !important;padding:0 5px !important;height:18px !important;line-height:16px !important;font-weight:400 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;color:#000000 !important}',
		'html[data-legacy="true"] .wbz-pill.ok,html[data-legacy="true"] .wbz-badge.ok{color:#006400 !important}',
		'html[data-legacy="true"] .wbz-pill.info,html[data-legacy="true"] .wbz-badge.info{color:#000080 !important}',
		'html[data-legacy="true"] .wbz-pill.warn,html[data-legacy="true"] .wbz-badge.warn{color:#804000 !important}',
		'html[data-legacy="true"] .wbz-pill.err,html[data-legacy="true"] .wbz-pill.bad,html[data-legacy="true"] .wbz-badge.err,html[data-legacy="true"] .wbz-badge.bad{color:#A00000 !important}',
		'html[data-legacy="true"] .wbz-pill.muted,html[data-legacy="true"] .wbz-badge.muted{color:#000000 !important}',
		'html[data-legacy="true"] .wbz-graphs .wbgraph .ga{background:#FFFFFF !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important}',
		'html[data-legacy="true"] .wbz-graphs .wbgraph .gy{color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;font-size:11px !important;font-weight:400 !important}',
		'html[data-legacy="true"] .wbz-graphs .wbgraph .gl i{width:14px !important;height:13px !important;border:1px solid #000000 !important;border-radius:0 !important}',
		'html[data-legacy="true"] .wbz-form > .sec{color:#000000 !important;font-weight:400 !important;padding:4px 0 3px !important;border-bottom:1px solid #A0A0A0 !important;box-shadow:0 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wbz-form > .fl{font-weight:400 !important;color:#000000 !important}',
		'html[data-legacy="true"] .wbz-form > .fl.chg{color:#0000FF !important}',
		'html[data-legacy="true"] .wbz-form > .fv > .wbb.edge{width:20px;min-width:20px;height:20px;min-height:20px;padding:0}',
		'html[data-legacy="true"] .wbz-form > .fv > textarea{border-radius:0 !important;background:#FFFFFF !important;color:#000000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;box-shadow:none !important}',
		'html[data-legacy="true"] .wbz-err{border-radius:0 !important;background:#F0F0F0 !important;color:#A00000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;font-weight:400 !important;font-size:11px !important;padding:4px 8px !important}'
	].join('\n');

	document.head.appendChild(E('style', { 'id': 'wbz-style' }, [ css ]));
}

/* ============================================================================
 * RPC, CLI, UCI & Formatting Primitives
 * ========================================================================== */

const rpcCall = (object, method, params) => rpc.declare({ object, method, params: params || [], reject: true });

const cleanErr = (e) => nat.clean ? nat.clean(e) : String(e?.message || e || 'Error');

function asFlag(v) {
	if (typeof(v) == 'boolean') return v;
	if (typeof(v) == 'number') return v !== 0;

	return /^(1|on|true|yes|enabled|up|ok|pass|active)$/i.test(String(v ?? '').trim());
}

function asNum(v) {
	if (v == null || v === '')
		return null;

	const n = parseFloat(String(v).replace(/[^\d.+-]/g, ''));

	return Number.isFinite(n) ? n : null;
}

function pick(obj, keys, def) {
	if (!obj || typeof(obj) != 'object')
		return def;

	for (const k of keys) {
		if (k.includes('.')) {
			let cur = obj;

			for (const p of k.split('.'))
				cur = cur?.[p];

			if (cur !== undefined && cur !== null && cur !== '')
				return cur;
		}
		else if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
			return obj[k];
		}
	}

	return def;
}

function toArr(obj, keys) {
	if (Array.isArray(obj))
		return obj;

	if (!obj || typeof(obj) != 'object')
		return [];

	for (const k of (keys || [ 'items', 'list', 'rows', 'data', 'entries', 'result', 'results' ]))
		if (Array.isArray(obj[k]))
			return obj[k];

	return [];
}

/* Parse ubus responses that may wrap JSON inside { code, stdout, stderr } */
function parseCmdOut(res) {
	if (res == null)
		return { code: 0, data: null, text: '', stderr: '' };

	if (typeof(res) == 'object' && ('stdout' in res || 'code' in res)) {
		const code = +(res.code ?? 0);
		const text = String(res.stdout ?? '');
		const stderr = String(res.stderr ?? '');
		let parsed = null;
		const trimmed = text.trim();

		if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
			try { parsed = JSON.parse(trimmed); } catch (e) {}
		}

		if (code !== 0) {
			const msg = parsed?.error || parsed?.message || stderr.trim() || trimmed || ('Exit code ' + code);

			throw new Error(msg);
		}

		return { code, data: parsed, text, stderr, raw: res };
	}

	return { code: 0, data: res, text: typeof(res) == 'string' ? res : JSON.stringify(res, null, 2), stderr: '', raw: res };
}

async function execCmd(cmd, args) {
	const r = await fs.exec(cmd, args || []);
	const stdout = String(r.stdout || '');
	const stderr = String(r.stderr || '');
	let json = null;
	const s = stdout.trim();

	if (s.startsWith('{') || s.startsWith('[')) {
		try { json = JSON.parse(s); } catch (e) {}
	}

	if (r.code && !json)
		throw new Error(stderr.trim() || s || (cmd + ' failed (' + r.code + ')'));

	return { code: r.code || 0, stdout, stderr, json };
}

async function uciRead(cfg) {
	try {
		await data.refresh('uci:' + cfg);

		const v = data.get('uci:' + cfg);

		if (v && Object.keys(v).length)
			return v;
	}
	catch (e) {}

	try {
		try { uci.unload(cfg); } catch (e) {}
		await uci.load(cfg);

		const out = {};

		uci.sections(cfg).forEach((s, idx) => {
			out[s['.name']] = Object.assign({ '.index': idx }, s);
		});

		return out;
	}
	catch (e) {
		return {};
	}
}

function uciFirst(map, names, types) {
	if (!map || typeof(map) != 'object')
		return null;

	for (const n of (names || []))
		if (map[n])
			return map[n];

	const list = Object.values(map).sort((a, b) => (a['.index'] || 0) - (b['.index'] || 0));

	if (types?.length) {
		const hit = list.find((s) => types.includes(s['.type']));

		if (hit)
			return hit;
	}

	return list[0] || null;
}

function uciList(map, type) {
	return Object.values(map || {}).filter((s) => !type || s['.type'] == type).sort((a, b) => (a['.index'] || 0) - (b['.index'] || 0));
}

function cgiDownload(path, filename, onCleanup) {
	const form = E('form', {
		'method': 'post',
		'action': (L.env.cgi_base || '/cgi-bin') + '/cgi-download',
		'style': 'display:none'
	}, [
		E('input', { 'type': 'hidden', 'name': 'sessionid', 'value': L.env.sessionid || '' }),
		E('input', { 'type': 'hidden', 'name': 'path', 'value': path }),
		E('input', { 'type': 'hidden', 'name': 'filename', 'value': filename || path.split('/').pop() || 'download.bin' }),
		E('input', { 'type': 'hidden', 'name': 'mimetype', 'value': 'application/octet-stream' })
	]);

	document.body.appendChild(form);
	form.submit();
	form.remove();

	if (onCleanup)
		setTimeout(() => Promise.resolve().then(onCleanup).catch(() => {}), 15000);
}

/* ============================================================================
 * Reusable Native WinBox UI Builders
 * ========================================================================== */

function normRow(r) {
	const cells = {};

	for (const k in r.v || {}) {
		const x = r.v[k];

		if (x != null && x !== '')
			cells[k] = typeof(x) == 'object' ? x : { t: String(x) };
	}

	return Object.assign({}, r, { cells });
}

function makeTable(opts, ctx) {
	const table = new tbl.Table(Object.assign({
		oncopy: () => ctx?.event?.(t('Copied to clipboard'), 'ok', null, 1800)
	}, opts));

	table.setRows = (cols, rows, empty) => {
		table.setModel(cols.map((c) => Object.assign({}, c, { text: t(c.text) })), (rows || []).map(normRow), empty ? t(empty) : t('No data'));
	};
	ctx?.onDispose?.(() => table.destroy());

	return table;
}

function badge(text, tone, big) {
	return E('span', { 'class': 'wbz-badge wbz-pill ' + (tone || 'muted') + (big ? ' big' : '') }, [ E('i', { 'class': 'wbz-dot' }), String(text ?? '') ]);
}

function toolbar(items) {
	const bar = E('div', { 'class': 'wbz-bar' });

	(items || []).forEach((it) => {
		if (!it)
			return;

		if (it == '|')
			return bar.appendChild(E('span', { 'class': 'vl' }));

		if (it == '>')
			return bar.appendChild(E('span', { 'class': 'sp' }));

		if (it instanceof Node)
			return bar.appendChild(it);

		bar.appendChild(wb.btn(Object.assign({}, it, {
			text: it.text != null ? t(it.text) : null,
			title: it.title ? t(it.title) : null,
			cls: it.cls ?? 'flat'
		})));
	});

	return bar;
}

function origPageBtn(path, ctx) {
	return wb.btn({
		icon: 'ext', cls: 'flat', title: t('Open Original Page'),
		click: () => (ctx?.open ? ctx.open(path + '?luci') : nat.openPage(path + '?luci'))
	});
}

function card(title, icon, body, right) {
	const rt = (Array.isArray(right) ? right : right ? [ right ] : []).filter(Boolean);
	const hd = E('div', { 'class': 'wbz-card-hd' + (rt.length ? ' has-rt' : '') }, [
		icon ? wb.icon(icon, 's12') : '',
		E('span', {}, [ t(title) ]),
		rt.length ? E('span', { 'class': 'sp' }) : '',
		rt.length ? E('span', { 'class': 'wbz-card-rt' }, rt) : ''
	]);
	const bd = E('div', { 'class': 'wbz-card-bd' }, [].concat(body || []));
	const el = E('div', { 'class': 'wbz-card' }, [ hd, bd ]);

	el.body = bd;
	el.head = hd;

	return el;
}

function kvGrid(rows) {
	const g = E('div', { 'class': 'wbz-kv' });

	g.setRows = (list) => {
		g.replaceChildren(...[].concat(...(list || []).filter(Boolean).map(([ k, v ]) => [
			E('span', { 'class': 'k' }, [ t(k) + ':' ]),
			v instanceof Node ? E('span', { 'class': 'v' }, [ v ]) : E('span', { 'class': 'v' }, [ v == null || v === '' ? '—' : String(v) ])
		])));
	};
	if (rows)
		g.setRows(rows);

	return g;
}

function meterRow(opts) {
	const ml = E('span', { 'class': 'ml' }, [ t(opts.label) ]);
	const mv = E('span', { 'class': 'mv' }, [ '—' ]);
	const safe = E('div', { 'class': 'wbz-meter-safe' });
	const fill = E('div', { 'class': 'wbz-meter-fill', 'style': 'width:0%' });
	const trk = E('div', { 'class': 'wbz-meter-trk' }, [ safe, fill ]);
	const el = E('div', { 'class': 'wbz-meter' }, [ E('div', { 'class': 'wbz-meter-top' }, [ ml, mv ]), trk ]);

	if (opts.safeMin != null && opts.safeMax != null) {
		const p1 = wb.clamp((opts.safeMin - opts.min) / (opts.max - opts.min) * 100, 0, 100);
		const p2 = wb.clamp((opts.safeMax - opts.min) / (opts.max - opts.min) * 100, 0, 100);

		safe.style.left = p1 + '%';
		safe.style.width = Math.max(0, p2 - p1) + '%';
	}

	el.update = (val, text, tone) => {
		mv.textContent = text ?? (val != null ? val + (opts.unit ? ' ' + opts.unit : '') : '—');
		mv.className = 'mv ' + (tone || '');
		fill.className = 'wbz-meter-fill ' + (tone || '');
		fill.style.width = (val == null ? 0 : wb.clamp((val - opts.min) / (opts.max - opts.min) * 100, 0, 100)) + '%';
	};

	return el;
}

/* Native WinBox .wbgraph supporting signed (negative..positive) values for optical dBm telemetry */
const G_COLORS = [ 'var(--cyan)', 'var(--green)', 'var(--orange)', 'var(--error)' ];
const LEGACY_G_COLORS = [ '#0000FF', '#FF0000', '#008000', '#800080' ];
const isLegacyMode = () => !!(wb.legacy || document.documentElement.dataset.legacy === 'true');
const svgEl = (n, a, c) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); (c || []).forEach((x) => e.appendChild(x)); return e; };

function signedGraph(f, ctx) {
	const area = E('div', { 'class': 'ga' }), ys = E('div', { 'class': 'gy' }), lg = E('div', { 'class': 'gl' });
	const el = E('div', { 'class': 'wbgraph' }, [ E('div', { 'class': 'gm' }, [ area, ys ]), lg ]);
	const line = E('i', { 'class': 'gx', 'hidden': true });
	const hidden = f.series.map(() => false);
	const swatches = [];
	const legend = f.series.map((s, i) => {
		const v = E('b', {}, [ '—' ]);
		const leg = isLegacyMode();
		const pal = leg ? LEGACY_G_COLORS : G_COLORS;
		const sw = E('i', { 'style': 'background:' + pal[i % pal.length] + (leg ? ';width:14px;height:13px;border:1px solid #000000;border-radius:0' : '') });
		const item = E('div', { 'click': () => { hidden[i] = !hidden[i]; item.classList.toggle('off', hidden[i]); draw(); } }, [
			sw,
			E('span', {}, [ v, E('small', {}, [ t(s.name) ]) ])
		]);

		swatches.push(sw);
		lg.appendChild(item);

		return v;
	});
	let rows = [], frozen = false;
	const minY = f.min ?? -35, maxY = f.max ?? 10, span = Math.max(1, maxY - minY);
	const yOf = (val, h) => wb.clamp(h - 1.5 - (h - 3) * (val - minY) / span, 1.5, h - 1.5);

	const draw = () => {
		const w = area.clientWidth, h = area.clientHeight;

		if (!w || !h)
			return;

		const leg = isLegacyMode();
		const pal = leg ? LEGACY_G_COLORS : G_COLORS;

		if (leg) {
			area.style.background = '#FFFFFF';
			area.style.border = '1px solid';
			area.style.borderColor = '#A0A0A0 #FFFFFF #FFFFFF #A0A0A0';
		}

		swatches.forEach((sw, i) => {
			sw.style.background = pal[i % pal.length];
			if (leg) {
				sw.style.width = '14px';
				sw.style.height = '13px';
				sw.style.border = '1px solid #000000';
				sw.style.borderRadius = '0';
			}
		});

		const n = Math.ceil(w / 2) + 1, view = rows.slice(-n), off = w - (view.length - 1) * 2;
		const svg = svgEl('svg', { width: w, height: h });

		if (leg) {
			/* WinBox 3.43 miw/graph.cpp: 15px horizontal & vertical #D4D4D4 square gridlines */
			let gd = '';

			for (let y = h - 15; y > 0; y -= 15)
				gd += 'M0 ' + (y + 0.5) + 'H' + w;

			for (let x = w - 15; x > 0; x -= 15)
				gd += 'M' + (x + 0.5) + ' 0V' + h;

			if (gd)
				svg.appendChild(svgEl('path', { d: gd, stroke: '#D4D4D4', 'stroke-width': '1', fill: 'none', 'shape-rendering': 'crispEdges' }));
		}
		else {
			if (f.safeBand) {
				const y1 = yOf(f.safeBand[1], h), y2 = yOf(f.safeBand[0], h);

				svg.appendChild(svgEl('rect', { x: 0, y: y1, width: w, height: Math.max(1, y2 - y1), fill: 'var(--greendark)', opacity: '0.09' }));
			}

			for (let i = 0; i <= 5; i++)
				svg.appendChild(svgEl('path', { d: 'M0 ' + Math.min(h - 1, Math.round(h * i / 5)) + 'H' + w, 'class': 'gg', 'transform': 'translate(0 .5)' }));
		}

		f.series.forEach((s, k) => {
			const col = pal[k % pal.length];

			if (!hidden[k] && view.length > 0) {
				let d = '';

				if (leg) {
					if (f.series.length === 1) {
						view.forEach((r, i) => {
							const val = r[s.i];

							if (val == null || isNaN(val))
								return;

							const px = off + i * 2 + 0.5, py = Math.round(yOf(val, h));

							d += 'M' + px + ' ' + h + 'V' + py;
						});
					}
					else {
						let prevY = null;

						view.forEach((r, i) => {
							const val = r[s.i];

							if (val == null || isNaN(val)) {
								prevY = null;

								return;
							}

							const px = off + i * 2, py = Math.round(yOf(val, h)) + 0.5;

							if (prevY == null)
								d += 'M' + Math.max(0, px - (view.length === 1 ? 2 : 0)) + ' ' + py + (view.length === 1 ? 'H' + px : '');
							else
								d += 'H' + px + 'V' + py;

							prevY = py;
						});
					}

					if (d)
						svg.appendChild(svgEl('path', { d, 'style': 'stroke:' + col + ';stroke-width:1px;fill:none', 'shape-rendering': 'crispEdges' }));
				}
				else if (view.length > 1) {
					view.forEach((r, i) => {
						const val = r[s.i];

						if (val == null || isNaN(val))
							return;

						d += (d ? 'L' : 'M') + (off + i * 2) + ' ' + yOf(val, h).toFixed(1);
					});
					if (d)
						svg.appendChild(svgEl('path', { 'class': 'gs', 'style': 'stroke:' + col, d }));
				}
			}

			const last = view.length ? view[view.length - 1][s.i] : null;

			legend[k].textContent = last != null && !isNaN(last) ? f.fmt(last) : '—';
		});

		area.replaceChildren(svg, line);
		ys.replaceChildren(...[ 5, 4, 3, 2, 1, 0 ].map((i) => E('span', {}, [ f.fmt(minY + span * i / 5) ])));
	};

	const onUp = () => { frozen = false; };

	area.addEventListener('pointerdown', () => { frozen = true; });
	window.addEventListener('pointerup', onUp);
	area.addEventListener('pointermove', (ev) => {
		const b = area.getBoundingClientRect(), ago = Math.round((b.right - ev.clientX) / 2), r = rows[rows.length - 1 - ago];

		line.hidden = !r;
		line.style.left = (ev.clientX - b.left) + 'px';

		if (r)
			wb.showTip([ E('b', {}, [ '-' + ago * (f.step || 5) + ' s' ]), f.series.map((s) => (r[s.i] != null ? f.fmt(r[s.i]) : '—') + ' (' + t(s.name) + ')').join('\n') ], true, [ ev.clientX, ev.clientY ]);
		else
			wb.hideTip();
	});
	area.addEventListener('pointerleave', () => { line.hidden = true; wb.hideTip(); });

	const ro = new ResizeObserver(draw);

	ro.observe(area);

	const inst = {
		el,
		push(sample) {
			rows.push(sample);
			if (rows.length > 360)
				rows.shift();
			if (!frozen)
				draw();
		},
		draw,
		destroy() { window.removeEventListener('pointerup', onUp); ro.disconnect(); }
	};

	ctx?.onDispose?.(() => inst.destroy());

	return inst;
}

/* Native WinBox 2-column form builder (used inline & inside dialogs) */
function makeForm(fields, initValues, opts) {
	const grid = E('div', { 'class': 'wbz-form' });
	let orig = Object.assign({}, initValues || {});
	const vals = Object.assign({}, orig);
	const ctrls = new Map();
	const secrets = [];

	const markDirty = (id) => {
		const c = ctrls.get(id);

		if (!c) return;
		const chg = JSON.stringify(vals[id] ?? '') !== JSON.stringify(orig[id] ?? '');

		c.lb.classList.toggle('chg', chg);
		opts?.onChange?.(vals, id);
	};

	const updateVis = () => {
		ctrls.forEach((c) => {
			const vis = !c.f.show || !!c.f.show(vals);

			c.lb.hidden = !vis;
			c.fv.hidden = !vis;
		});
	};

	fields.forEach((f) => {
		if (!f)
			return;

		if (f.type == 'section') {
			grid.appendChild(E('div', { 'class': 'sec' }, [ t(f.label) ]));

			return;
		}

		const lb = E('label', { 'class': 'fl' }, [ f.label ? t(f.label) : '' ]);
		const fv = E('div', { 'class': 'fv' });

		if (f.help)
			wb.tip(lb, t(f.help));

		let ctrl;

		if (f.type == 'check') {
			const cb = E('input', { 'type': 'checkbox' });

			cb.checked = asFlag(vals[f.id] ?? f.def);
			vals[f.id] = cb.checked;
			orig[f.id] = cb.checked;
			cb.addEventListener('change', () => { vals[f.id] = cb.checked; markDirty(f.id); updateVis(); });
			fv.appendChild(cb);
			if (f.text)
				fv.appendChild(E('span', { 'style': 'cursor:pointer', 'click': () => cb.click() }, [ t(f.text) ]));
			ctrl = {
				get: () => cb.checked,
				set: (v) => { cb.checked = asFlag(v ?? f.def); vals[f.id] = cb.checked; }
			};
		}
		else if (f.type == 'checks') {
			const wrap = E('div', { 'class': 'wbz-checks' });
			const cur = new Set(Array.isArray(vals[f.id]) ? vals[f.id] : String(vals[f.id] || '').split(/[\s,]+/).filter(Boolean));

			vals[f.id] = Array.from(cur);
			orig[f.id] = Array.from(cur);
			const boxes = [];

			(f.items || []).forEach((it) => {
				const val = typeof(it) == 'object' ? it.value : it;
				const txt = typeof(it) == 'object' ? it.text : it;
				const cb = E('input', { 'type': 'checkbox' });

				cb.checked = cur.has(val);
				cb.addEventListener('change', () => {
					vals[f.id] = boxes.filter((x) => x.cb.checked).map((x) => x.val);
					markDirty(f.id);
					updateVis();
				});
				boxes.push({ cb, val });
				wrap.appendChild(E('label', {}, [ cb, String(txt) ]));
			});
			fv.appendChild(wrap);
			ctrl = {
				get: () => boxes.filter((x) => x.cb.checked).map((x) => x.val),
				set: (v) => {
					const s = new Set(Array.isArray(v) ? v : String(v || '').split(/[\s,]+/).filter(Boolean));

					boxes.forEach((x) => { x.cb.checked = s.has(x.val); });
					vals[f.id] = Array.from(s);
				}
			};
		}
		else if (f.type == 'combo') {
			const items = (typeof(f.items) == 'function' ? f.items() : (f.items || [])).map((i) => typeof(i) == 'object' ? Object.assign({}, i, { text: t(i.text) }) : { value: String(i), text: t(String(i)) });
			const init = vals[f.id] ?? f.def ?? (items[0]?.value ?? '');

			vals[f.id] = init;
			orig[f.id] = init;
			const cb = wb.combo({
				items, value: init, editable: !!f.custom, placeholder: f.placeholder ? t(f.placeholder) : '',
				onchange: (v) => { vals[f.id] = v; markDirty(f.id); updateVis(); }
			});

			fv.appendChild(cb);
			ctrl = {
				get: () => cb.value ?? '',
				set: (v) => {
					const x = String(v ?? f.def ?? '');

					if (!f.custom && x !== '' && !cb.items.some((it) => it.value === x))
						cb.setItems(cb.items.concat({ value: x, text: x }), x);
					else
						cb.set(x);
					vals[f.id] = x;
				}
			};
		}
		else if (f.type == 'area') {
			const ta = E('textarea', { 'rows': f.rows || 4, 'spellcheck': 'false', 'placeholder': f.placeholder ? t(f.placeholder) : null });
			const init = String(vals[f.id] ?? f.def ?? '');

			ta.value = init;
			vals[f.id] = init;
			orig[f.id] = init;
			ta.addEventListener('input', () => { vals[f.id] = ta.value; markDirty(f.id); });
			fv.appendChild(ta);
			ctrl = {
				get: () => ta.value,
				set: (v) => { const x = String(v ?? f.def ?? ''); ta.value = x; vals[f.id] = x; }
			};
		}
		else {
			const isSec = f.type == 'secret';
			const inp = E('input', {
				'type': isSec && wb.settings.hidePasswords ? 'password' : 'text',
				'class': 'wbf',
				'spellcheck': 'false',
				'autocomplete': isSec ? 'new-password' : 'off',
				'placeholder': f.placeholder ? t(f.placeholder) : null
			});
			const init = String(vals[f.id] ?? f.def ?? '');

			inp.value = init;
			vals[f.id] = init;
			orig[f.id] = init;
			if (f.ro)
				inp.readOnly = true;
			inp.addEventListener('input', () => { vals[f.id] = inp.value; markDirty(f.id); updateVis(); });
			fv.appendChild(inp);

			if (isSec)
				secrets.push(inp);

			if (f.post)
				fv.appendChild(E('span', { 'class': 'wbz-muted' }, [ f.post ]));

			ctrl = {
				get: () => inp.value.trim(),
				set: (v) => { const x = String(v ?? f.def ?? ''); inp.value = x; vals[f.id] = x; }
			};
		}

		ctrls.set(f.id, { f, lb, fv, ctrl });
		grid.append(lb, fv);
	});

	updateVis();

	let watcher = null, onSecretsEvt = null, wasConnected = false;
	const destroy = () => {
		if (watcher) { wb.unwatch(watcher); watcher = null; }
		if (onSecretsEvt) { window.removeEventListener('wb-secrets', onSecretsEvt); onSecretsEvt = null; }
	};

	if (secrets.length) {
		const syncSecrets = (hide) => {
			if (grid.isConnected)
				wasConnected = true;
			else if (wasConnected)
				return destroy();

			const h = typeof(hide) == 'boolean' ? hide : !!wb.settings.hidePasswords;

			secrets.forEach((inp) => { inp.type = h ? 'password' : 'text'; });
		};

		onSecretsEvt = (ev) => syncSecrets(ev?.detail?.hide);
		watcher = () => syncSecrets(wb.settings.hidePasswords);
		window.addEventListener('wb-secrets', onSecretsEvt);
		wb.watch(watcher);
		opts?.ctx?.onDispose?.(destroy);
	}

	return {
		el: grid,
		values: vals,
		destroy,
		get() {
			const out = {};

			ctrls.forEach((c, id) => { out[id] = c.ctrl.get(); });

			return out;
		},
		set(map, acceptOrig) {
			ctrls.forEach((c, id) => {
				if (map && id in map)
					c.ctrl.set(map[id]);
			});
			if (acceptOrig) {
				orig = this.get();
				ctrls.forEach((c) => c.lb.classList.remove('chg'));
			}
			updateVis();
		},
		reset() {
			this.set(orig, true);
		}
	};
}

async function formDialog(o) {
	const form = makeForm(o.fields, o.values || {});
	const wrap = E('div', { 'style': 'width:calc(' + (o.width || 420) + ' * var(--f));max-width:90vw' }, [ form.el ]);
	const ok = await wb.dialog({
		title: t(o.title),
		ok: t(o.ok || 'OK'),
		body: wrap,
		enter: o.enter !== false
	});
	const res = ok ? form.get() : null;

	form.destroy();

	return res;
}

function textDialog(o) {
	const pre = E('pre', { 'class': 'wbz-pre wrap', 'style': 'width:calc(' + (o.width || 620) + ' * var(--f));max-width:90vw;max-height:60vh' }, [ o.text || '' ]);

	return wb.dialog({
		title: t(o.title),
		body: pre,
		buttons: [
			{ text: t('Copy'), click: () => { wb.copyText(o.text || ''); nat.event(t('Copied to clipboard'), 'ok', null, 1800); } },
			o.filename ? { text: t('Download'), click: () => wb.downloadText(o.filename, o.text || '') } : null,
			{ text: t('Close'), cls: 'accent', value: true, focus: true }
		].filter(Boolean)
	});
}

function confirmDialog(title, msg, okText, danger) {
	return wb.dialog({
		title: t(title || 'Confirmation needed'),
		body: E('span', {}, [ msg ]),
		buttons: [
			{ text: t('Cancel'), value: false },
			{ text: t(okText || 'OK'), cls: danger ? 'red' : 'accent', value: true, focus: true }
		]
	});
}

function createPoller(fn, ms, ctx, watchEl) {
	let timer = null, enabled = false, active = true;

	const schedule = () => {
		clearTimeout(timer);
		timer = null;
		if (!enabled || !active)
			return;
		timer = setTimeout(async () => {
			if (!enabled || !active)
				return;
			if (!document.hidden && (!watchEl || watchEl.isConnected))
				await Promise.resolve().then(fn).catch(() => {});
			schedule();
		}, ms);
	};

	const inst = {
		set(on) { enabled = !!on; on ? schedule() : (clearTimeout(timer), timer = null); },
		setActive(on) { active = !!on; on && enabled ? schedule() : (clearTimeout(timer), timer = null); },
		stop() { enabled = false; active = false; clearTimeout(timer); timer = null; }
	};

	ctx?.onDispose?.(() => inst.stop());

	return inst;
}

async function runAction(ctx, fn, okMsg) {
	try {
		const r = await fn();

		if (okMsg)
			ctx.event(t(okMsg), 'ok', null, 2400);

		return r;
	}
	catch (e) {
		ctx.event(t('Action failed') + ': ' + cleanErr(e), 'bad');

		return null;
	}
}

/* ============================================================================
 * 1. @zte-pon — PON Access (Flagship 1:1 Native WinBox Window)
 * ========================================================================== */

const ponRpc = {
	status_json: rpcCall('luci.zte-pon', 'status_json'),
	bind_context: rpcCall('luci.zte-pon', 'bind_context'),
	l2br_json: rpcCall('luci.zte-pon', 'l2br_json'),
	capture_omci_json: rpcCall('luci.zte-pon', 'capture_omci_json', [ 'duration', 'count' ]),
	events: rpcCall('luci.zte-pon', 'events'),
	hw_regs: rpcCall('luci.zte-pon', 'hw_regs'),
	apply: rpcCall('luci.zte-pon', 'apply'),
	reinit: rpcCall('luci.zte-pon', 'reinit'),
	register: rpcCall('luci.zte-pon', 'register'),
	stop: rpcCall('luci.zte-pon', 'stop'),
	calibrate: rpcCall('luci.zte-pon', 'calibrate'),
	sync_factory: rpcCall('luci.zte-pon', 'sync_factory'),
	backup_param: rpcCall('luci.zte-pon', 'backup_param'),
	backup_calib: rpcCall('luci.zte-pon', 'backup_calib'),
	collect_debug: rpcCall('luci.zte-pon', 'collect_debug'),
	cleanup_download: rpcCall('luci.zte-pon', 'cleanup_download', [ 'path' ]),
	bind_wan: rpcCall('luci.zte-pon', 'bind_wan', [ 'dev', 'vid', 'proto', 'username', 'password', 'ipv6' ]),
	bind_iptv: rpcCall('luci.zte-pon', 'bind_iptv', [ 'mode', 'vid', 'mcast_vid', 'lan_ports' ]),
	bind_bridge: rpcCall('luci.zte-pon', 'bind_bridge', [ 'bridge', 'vid', 'mcast_vid', 'tagged', 'lan_ports' ]),
	unbind_bridge: rpcCall('luci.zte-pon', 'unbind_bridge', [ 'bridge' ])
};

const ONU_STATES = {
	'0': 'O0 (Down)', '1': 'O1 (Initial)', '2': 'O2 (Standby)', '3': 'O3 (Serial Number)',
	'4': 'O4 (Ranging)', '5': 'O5 (Operation)', '6': 'O6 (POPUP)', '7': 'O7 (Emergency Stop)',
	'O1': 'O1 (Initial)', 'O2': 'O2 (Standby)', 'O3': 'O3 (Serial Number)',
	'O4': 'O4 (Ranging)', 'O5': 'O5 (Operation)', 'O6': 'O6 (POPUP)', 'O7': 'O7 (Emergency Stop)'
};

function ponStateTone(str) {
	const s = String(str || '').toUpperCase();

	if (s.includes('O5') || s.includes('OPERAT') || s.includes('REGIST') || s == 'UP')
		return 'ok';
	if (s.includes('O3') || s.includes('O4') || s.includes('O6') || s.includes('RANG') || s.includes('POPUP'))
		return 'warn';
	if (s.includes('O7') || s.includes('LOS') || s.includes('ERR') || s.includes('STOP'))
		return 'err';

	return 'muted';
}

function ztePonDef() {
	const callPon = (name, ...args) => ponRpc[name](...args).then(parseCmdOut);

	return {
		id: 'zte-pon', title: 'PON Access', icon: 'fiber',
		pages: { 'admin/network/zte-pon': '' },
		width: 960, height: 640, minW: 620, minH: 400,
		custom: true,
		tabs: [
			{
				id: 'optical', title: 'Link & Optical',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const stateBadgeWrap = E('div', { 'class': 'wbz-row' });
					const pillBox = E('div', { 'class': 'wbz-pills' });
					const oltKv = kvGrid();
					const rxM = meterRow({ label: 'RX Power', unit: 'dBm', min: -35, max: 0, safeMin: -28, safeMax: -8 });
					const txM = meterRow({ label: 'TX Power', unit: 'dBm', min: -5, max: 8, safeMin: 0.5, safeMax: 5.5 });
					const biasM = meterRow({ label: 'Bias Current', unit: 'mA', min: 0, max: 80, safeMin: 2, safeMax: 60 });
					const tempM = meterRow({ label: 'Module Temp', unit: '°C', min: 0, max: 90, safeMin: 0, safeMax: 65 });
					const vccM = meterRow({ label: 'Supply Voltage', unit: 'V', min: 2.8, max: 3.8, safeMin: 3.1, safeMax: 3.5 });
					const calibLine = E('div', { 'class': 'wbz-row', 'style': 'justify-content:space-between;margin-top:2px' });

					const optGraph = signedGraph({
						min: -35, max: 10, step: 5, safeBand: [ -28, -8 ],
						fmt: (v) => Number(v).toFixed(1) + ' dBm',
						series: [ { name: 'RX Power', i: 0 }, { name: 'TX Power', i: 1 } ]
					}, ctx);

					let ponDev = 'pon';
					const graphCtor = fm.WGraph || fm.graph;
					const trafGraph = graphCtor({
						min: 1000, step: 1, fmt: fmt.bps,
						live: () => data.rates[ponDev]?.hist || [],
						series: [ { name: 'Tx', i: 0 }, { name: 'Rx', i: 1 } ]
					});

					ctx.onDispose(() => trafGraph.destroy());

					const netWatch = data.watch([ 'netdev' ], () => {
						const devs = data.get('netdev') || {};

						if (!devs[ponDev]) {
							const found = Object.keys(devs).find((n) => /^(pon|gpon|xpon|epn|wan)\d*$/i.test(n));

							if (found)
								ponDev = found;
						}

						trafGraph.update();
					});

					ctx.onDispose(() => netWatch.stop());

					const doAct = (name, okMsg, confirmMsg) => async () => {
						if (confirmMsg && !await confirmDialog('PON Access', t(confirmMsg), name == 'stop' ? 'Stop Laser' : 'Confirm', name == 'stop'))
							return;

						await runAction(ctx, () => callPon(name), okMsg);
						await loadStatus();
					};

					const loadStatus = async () => {
						try {
							const res = await callPon('status_json');
							const d = res.data || {};
							const drv = d.driver || d.pon || d.link || d;
							const ddm = d.ddm || d.optical || d.sfp || d;
							const fac = d.factory || d.onu || {};
							const omci = d.omci || {};

							errBox.hidden = true;

							const rawState = pick(drv, [ 'onu_state_str', 'state_str', 'onu_state', 'state' ], t('Unknown'));
							const stateStr = ONU_STATES[String(rawState)] || String(rawState);
							const modeStr = String(pick(drv, [ 'mode', 'pon_mode', 'mode_str' ], pick(d, [ 'mode', 'pon_mode' ], 'PON'))).toUpperCase();

							stateBadgeWrap.replaceChildren(
								badge(stateStr, ponStateTone(stateStr), true),
								badge(modeStr, 'info')
							);

							const pond = d.pond || d.daemon || {};
							const laserOn = asFlag(pick(drv, [ 'tx_enabled', 'tx_laser', 'laser_on', 'tx_enable', 'laser_enable', 'tx_power_en' ], pick(ddm, [ 'tx_enabled', 'tx_enable' ])));
							const rxLos = asFlag(pick(drv, [ 'rx_los', 'los', 'optical_los' ], pick(ddm, [ 'rx_los', 'los' ])));
							const pll = asFlag(pick(drv, [ 'pll_locked', 'pll_lock', 'pll', 'rx_pll_lock' ]));
							const cdr = asFlag(pick(drv, [ 'cdr_locked', 'cdr_lock', 'cdr', 'rx_cdr_lock' ]));
							const dsSyncVal = pick(drv, [ 'ds_synced', 'ds_sync', 'frame_sync', 'ds_frame_sync' ]);
							const dsSync = dsSyncVal != null ? asFlag(dsSyncVal) : (drv.lof != null ? !asFlag(drv.lof) : false);
							const omciOk = asFlag(pick(omci, [ 'ready', 'omci_ready', 'active' ], pick(drv, [ 'omci_ready', 'omci_ok' ])))
								|| pond.backend_state === 'ready' || asFlag(pond.channel_available) || asFlag(drv.omci_mic_verified);

							pillBox.replaceChildren(
								badge(t('TX Laser') + ': ' + t(laserOn ? 'ON' : 'OFF'), laserOn ? 'ok' : 'err'),
								badge(t('RX LOS') + ': ' + (rxLos ? 'LOS' : t('OK')), rxLos ? 'err' : 'ok'),
								badge(t('PLL Lock'), pll ? 'ok' : 'muted'),
								badge(t('CDR Lock'), cdr ? 'ok' : 'muted'),
								badge(t('DS Sync'), dsSync ? 'ok' : 'muted'),
								badge(t('OMCI Ready'), omciOk ? 'ok' : 'warn')
							);

							const cands = Array.isArray(d.datapath?.candidates) ? d.datapath.candidates : [];
							const allocs = pick(d, [ 'alloc_ids', 'driver.alloc_ids', 'tconts', 'omci.alloc_ids' ])
								?? (pond.active_alloc_id != null ? [ ...new Set([ pond.active_alloc_id, ...cands.map((c) => c.alloc_id).filter((x) => x > 0) ]) ] : null);
							const gems = pick(d, [ 'gem_ids', 'driver.gem_ids', 'gems', 'omci.gem_ids' ])
								?? (pond.active_gem_id != null ? [ ...new Set([ pond.active_gem_id, ...cands.map((c) => c.gem_id).filter((x) => x > 0 && x < 65534) ]) ] : null);
							const fmtList = (v) => Array.isArray(v) ? (v.length ? v.join(', ') : '—') : (v ?? '—');

							oltKv.setRows([
								[ 'OLT Vendor', pick(d, [ 'olt_vendor', 'pond.olt_vendor_id', 'omci.olt_vendor', 'olt.vendor' ], '—') ],
								[ 'OLT Version', pick(d, [ 'olt_version', 'pond.olt_version', 'omci.olt_version', 'olt.version' ], '—') ],
								[ 'ONU-ID', pick(drv, [ 'onu_id', 'onuid' ], pick(d, [ 'onu_id' ], '—')) ],
								[ 'EqD', pick(drv, [ 'eqd', 'eqd_val' ], pick(d, [ 'eqd' ], '—')) ],
								[ 'Alloc IDs', fmtList(allocs) ],
								[ 'GEM IDs', fmtList(gems) ],
								[ 'LOID Auth', pick(d, [ 'loid_auth_str', 'loid_auth', 'loid_status', 'pond.authentication_meaning', 'omci.loid_auth' ], '—') ],
								[ 'Factory Model / SN', [ pick(fac, [ 'model', 'product', 'equipment_id' ]), pick(fac, [ 'sn', 'serial_number', 'gpon_sn' ]) ].filter(Boolean).join(' / ') || '—' ]
							]);

							const rx = asNum(pick(ddm, [ 'rx_power_dbm', 'rx_power', 'rx_dbm' ]));
							const tx = asNum(pick(ddm, [ 'tx_power_dbm', 'tx_power', 'tx_dbm' ]));
							const bias = asNum(pick(ddm, [ 'bias_ma', 'tx_bias_ma', 'bias_current', 'bias' ]));
							const temp = asNum(pick(ddm, [ 'temp_c', 'temperature_c', 'temperature', 'temp' ]));
							const vcc = asNum(pick(ddm, [ 'vcc_v', 'voltage_v', 'voltage', 'vcc' ]));

							const rxTone = rxLos || rx == null ? 'err' : (rx >= -28 && rx <= -8) ? 'ok' : (rx >= -30 && rx <= -5) ? 'warn' : 'err';
							const txTone = !laserOn || tx == null ? 'err' : (tx >= 0.5 && tx <= 5.5) ? 'ok' : (tx >= -1 && tx <= 6.5) ? 'warn' : 'err';
							const biasTone = bias == null ? '' : bias <= 60 ? 'ok' : bias <= 75 ? 'warn' : 'err';
							const tempTone = temp == null ? '' : temp <= 65 ? 'ok' : temp <= 75 ? 'warn' : 'err';
							const vccTone = vcc == null ? '' : (vcc >= 3.1 && vcc <= 3.5) ? 'ok' : 'warn';

							rxM.update(rx, rx != null ? rx.toFixed(2) + ' dBm' : (rxLos ? 'LOS' : '—'), rxTone);
							txM.update(tx, tx != null ? tx.toFixed(2) + ' dBm' : '—', txTone);
							biasM.update(bias, bias != null ? bias.toFixed(2) + ' mA' : '—', biasTone);
							tempM.update(temp, temp != null ? temp.toFixed(1) + ' °C' : '—', tempTone);
							vccM.update(vcc, vcc != null ? vcc.toFixed(3) + ' V' : '—', vccTone);

							const calStr = pick(ddm, [ 'calib_status' ], null);
							const cal = calStr ? /^(applied|ok|calibrated|1|true)$/i.test(String(calStr)) : asFlag(pick(ddm, [ 'calibrated', 'ddm_calibrated', 'calib_ok' ], pick(d, [ 'calibrated' ])));

							calibLine.replaceChildren(
								E('span', { 'class': 'wbz-muted' }, [ t('Calibration') ]),
								badge(calStr || t(cal ? 'Calibrated' : 'Uncalibrated'), cal ? 'ok' : 'warn')
							);

							if (rx != null || tx != null)
								optGraph.push([ rx, tx ]);
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const poller = createPoller(loadStatus, 5000, ctx, body);
					const autoSw = wb.toggle(t('Auto-refresh'), true, (on) => poller.set(on));

					poller.set(true);

					const bar = toolbar([
						{ icon: 'play', text: 'Apply Config', cls: 'accent', click: doAct('apply', 'Saved and applied') },
						{ icon: 'reload', text: 'Re-register', click: doAct('register', 'Operation completed') },
						{ icon: 'wrench', text: 'Recalibrate', click: doAct('calibrate', 'Operation completed') },
						{ icon: 'reset', text: 'Reinit Port', click: doAct('reinit', 'Operation completed') },
						{ icon: 'stop', text: 'Stop Laser', icls: 'red', click: doAct('stop', 'Operation completed', 'Stop optical TX laser? This will immediately disconnect PON uplink.') },
						'|',
						{ icon: 'reload', text: 'Refresh', click: loadStatus },
						autoSw,
						'>',
						origPageBtn('admin/network/zte-pon', ctx)
					]);

					const kpiGrid = E('div', { 'class': 'wbz-kpis cols3' }, [
						card('ONU State', 'fiber', [ stateBadgeWrap, pillBox ]),
						card('OLT & Registration', 'link', [ oltKv ]),
						card('SFF-8472 DDM Optical Telemetry', 'temp', [ rxM, txM, biasM, tempM, vccM, calibLine ])
					]);

					const graphRow = E('div', { 'class': 'wbz-graphs' }, [
						card('Optical Power (dBm)', 'graph', [ optGraph.el ]),
						card('PON Traffic', 'conns', [ trafGraph.el ])
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar,
						E('div', { 'class': 'wbz-scroll' }, [ errBox, kpiGrid, graphRow ])
					]));

					loadStatus();

					return {
						refresh: loadStatus,
						show: () => { poller.setActive(true); loadStatus(); },
						dispose: () => poller.stop()
					};
				}
			},
			{
				id: 'datapath', title: 'Datapath & Bindings',
				render(body, ctx) {
					let bindCtx = {};
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const candCols = [
						{ id: 'alloc', text: 'Alloc ID', align: 'right' },
						{ id: 'gem', text: 'GEM ID', align: 'right' },
						{ id: 'uni', text: 'UNI VID', align: 'right' },
						{ id: 'ani', text: 'ANI VID', align: 'right' },
						{ id: 'act', text: 'VLAN Action' },
						{ id: 'mcast', text: 'Multicast' },
						{ id: 'aes', text: 'AES' }
					];
					const brCols = [
						{ id: 'br', text: 'Bridge' },
						{ id: 'pon', text: 'PON Interface' },
						{ id: 'vid', text: 'VID', align: 'right' },
						{ id: 'mvid', text: 'Mcast VID', align: 'right' },
						{ id: 'ports', text: 'LAN Ports' },
						{ id: 'tx', text: 'UGEM TX Pkts', align: 'right' },
						{ id: 'rx', text: 'DRSMT RX Pkts', align: 'right' }
					];

					const candTbl = makeTable({ key: 'z.pon.cand', live: false }, ctx);
					const brTbl = makeTable({ key: 'z.pon.l2br', live: false }, ctx);

					const lanPorts = () => {
						const ctxPorts = toArr(bindCtx, [ 'lan_ports', 'ports' ]);

						if (ctxPorts.length)
							return ctxPorts.map((p) => typeof(p) == 'object' ? (p.name || p.ifname || p.id) : String(p));

						const devs = Object.keys(data.get('netdev') || {}).filter((n) => /^lan\d+$|^eth\d+$/i.test(n)).sort();

						return devs.length ? devs : [ 'lan1', 'lan2', 'lan3', 'lan4' ];
					};

					const selCand = () => candTbl.selected()[0]?.raw || {};
					const selBr = () => brTbl.selected()[0]?.raw || null;

					const loadAll = async () => {
						try {
							const [ cRes, bRes ] = await Promise.all([
								callPon('bind_context').catch(() => ({ data: {} })),
								callPon('l2br_json').catch(() => ({ data: {} }))
							]);

							errBox.hidden = true;
							bindCtx = cRes.data || {};
							const cands = toArr(bindCtx, [ 'candidates', 'datapaths', 'gems', 'items', 'list' ]);

							candTbl.setRows(candCols, cands.map((c, i) => ({
								id: 'c' + i + '_' + (c.gem_id ?? i),
								raw: c,
								v: {
									alloc: c.alloc_id ?? '',
									gem: { t: String(c.gem_id ?? ''), icon: 'fiber', icls: 'cyan' },
									uni: c.uni_vid ?? '',
									ani: c.ani_vid ?? '',
									act: c.vlan_act_str || c.vlan_act || '',
									mcast: t(asFlag(c.multicast) ? 'Yes' : 'No'),
									aes: asFlag(c.aes_enable) ? 'AES-128' : t('OFF')
								}
							})));

							const brs = toArr(bRes.data, [ 'bridges', 'l2br', 'items', 'list' ]);

							brTbl.setRows(brCols, brs.map((b, i) => ({
								id: b.bridge || ('br' + i),
								raw: b,
								v: {
									br: { t: b.bridge || '', icon: 'brdg', icls: 'green' },
									pon: b.pon_ifname || b.pon_dev || '',
									vid: b.vid ?? '',
									mvid: b.mcast_vid ?? '',
									ports: Array.isArray(b.lan_ports) ? b.lan_ports.join(', ') : (b.lan_ports || ''),
									tx: fmt.num(b.ugem_tx_pkts || 0),
									rx: fmt.num(b.drsmt_rx_pkts || 0)
								}
							})));
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const doBindWan = async () => {
						const c = selCand();
						const v = await formDialog({
							title: 'Bind WAN', ok: 'Bind WAN',
							values: { dev: 'pon', vid: c.uni_vid ?? c.ani_vid ?? '', proto: 'pppoe', username: '', password: '', ipv6: true },
							fields: [
								{ id: 'dev', label: 'Device', def: 'pon' },
								{ id: 'vid', label: 'VLAN ID', placeholder: 'e.g. 41' },
								{ id: 'proto', label: 'Protocol', type: 'combo', items: [ { value: 'pppoe', text: 'PPPoE' }, { value: 'dhcp', text: 'DHCP' }, { value: 'static', text: 'Static' } ] },
								{ id: 'username', label: 'Username', show: (x) => x.proto == 'pppoe' },
								{ id: 'password', label: 'Password', type: 'secret', show: (x) => x.proto == 'pppoe' },
								{ id: 'ipv6', label: 'Enable IPv6', type: 'check', def: true }
							]
						});

						if (!v) return;
						await runAction(ctx, () => callPon('bind_wan', v.dev, v.vid ? String(v.vid) : '', v.proto, v.username, v.password, v.ipv6 ? '1' : '0'), 'Operation completed');
						loadAll();
					};

					const doBindIptv = async () => {
						const c = selCand();
						const v = await formDialog({
							title: 'Bind IPTV', ok: 'Bind IPTV',
							values: { mode: 'multicast', vid: c.uni_vid ?? '', mcast_vid: c.ani_vid ?? '', lan_ports: [] },
							fields: [
								{ id: 'mode', label: 'Mode', type: 'combo', items: [ { value: 'unicast', text: 'Unicast' }, { value: 'multicast', text: 'Multicast' }, { value: 'bridge', text: 'Bridge' } ] },
								{ id: 'vid', label: 'VLAN ID' },
								{ id: 'mcast_vid', label: 'Mcast VID' },
								{ id: 'lan_ports', label: 'LAN Ports', type: 'checks', items: lanPorts() }
							]
						});

						if (!v) return;
						await runAction(ctx, () => callPon('bind_iptv', v.mode, String(v.vid || ''), String(v.mcast_vid || ''), (v.lan_ports || []).join(' ')), 'Operation completed');
						loadAll();
					};

					const doBindBridge = async () => {
						const c = selCand();
						const v = await formDialog({
							title: 'Bind Bridge', ok: 'Bind Bridge',
							values: { bridge: c.uni_vid ? 'br-pon' + c.uni_vid : '', vid: c.uni_vid ?? '', mcast_vid: '', tagged: '0', lan_ports: [] },
							fields: [
								{ id: 'bridge', label: 'Bridge Name', placeholder: 'br-pon41' },
								{ id: 'vid', label: 'VLAN ID' },
								{ id: 'mcast_vid', label: 'Mcast VID' },
								{ id: 'tagged', label: 'VLAN Tagging', type: 'combo', items: [ { value: '0', text: 'Untagged' }, { value: '1', text: 'Tagged' } ] },
								{ id: 'lan_ports', label: 'LAN Ports', type: 'checks', items: lanPorts() }
							]
						});

						if (!v) return;
						await runAction(ctx, () => callPon('bind_bridge', v.bridge, String(v.vid || ''), String(v.mcast_vid || ''), v.tagged, (v.lan_ports || []).join(' ')), 'Operation completed');
						loadAll();
					};

					const doUnbind = async () => {
						const b = selBr();

						if (!b?.bridge)
							return ctx.event(t('Select a managed L2 bridge first'), 'warn');

						if (!await confirmDialog('Unbind Bridge', t('Unbind selected bridge "%s"?').replace('%s', b.bridge), 'Unbind Bridge', true))
							return;

						await runAction(ctx, () => callPon('unbind_bridge', b.bridge), 'Operation completed');
						loadAll();
					};

					const bar = toolbar([
						{ icon: 'globe', text: 'Bind WAN', cls: 'accent', click: doBindWan },
						{ icon: 'iptv', text: 'Bind IPTV', click: doBindIptv },
						{ icon: 'brdg', text: 'Bind Bridge', click: doBindBridge },
						{ icon: 'close', text: 'Unbind Bridge', icls: 'red', click: doUnbind },
						'|',
						{ icon: 'reload', text: 'Refresh', click: loadAll }
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar, errBox,
						E('div', { 'class': 'wbz-split' }, [
							E('div', { 'class': 'wbz-split-pane' }, [
								E('div', { 'class': 'wbz-subhd' }, [ wb.icon('fiber', 's12'), E('span', {}, [ t('GEM / VLAN Datapath Candidates') ]) ]),
								E('div', { 'class': 'wbz-tblhost' }, [ candTbl.el ])
							]),
							E('div', { 'class': 'wbz-split-pane' }, [
								E('div', { 'class': 'wbz-subhd' }, [ wb.icon('brdg', 's12'), E('span', {}, [ t('Managed L2 Bridges') ]) ]),
								E('div', { 'class': 'wbz-tblhost' }, [ brTbl.el ])
							])
						])
					]));

					loadAll();

					return { refresh: loadAll, show: loadAll };
				}
			},
			{
				id: 'params', title: 'Parameters',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const fLink = makeForm([
						{ id: 'enabled', label: 'Enabled', type: 'check', def: true },
						{ id: 'mode', label: 'Mode', type: 'combo', items: [
							{ value: 'auto', text: 'Auto' },
							{ value: 'xgpon', text: 'XG-PON' },
							{ value: 'xgspon', text: 'XGS-PON' },
							{ value: 'gpon', text: 'GPON' },
							{ value: 'epon', text: 'EPON' },
							{ value: '10gepon', text: '10G-EPON' }
						] },
						{ id: 'auto_calibrate', label: 'Auto Calibrate', type: 'check', def: true },
						{ id: 'ddm_rx_offset', label: 'DDM RX Offset', post: 'dB' },
						{ id: 'ddm_tx_offset', label: 'DDM TX Offset', post: 'dB' },
						{ id: 'ge_ports', label: 'GE Ports' }
					]);
					const fAuth = makeForm([
						{ id: 'serial_number', label: 'Serial Number' },
						{ id: 'loid', label: 'LOID' },
						{ id: 'loid_password', label: 'LOID Password', type: 'secret' },
						{ id: 'registration_id', label: 'Registration ID' },
						{ id: 'operator_id', label: 'Operator ID' },
						{ id: 'pon_mac', label: 'PON MAC Address', placeholder: 'AA:BB:CC:DD:EE:FF' }
					]);
					const fId = makeForm([
						{ id: 'vendor_id', label: 'Vendor ID' },
						{ id: 'equipment_id', label: 'Equipment ID' },
						{ id: 'hardware_version', label: 'Hardware Version' },
						{ id: 'software_version_a', label: 'Software Version A' },
						{ id: 'software_version_b', label: 'Software Version B' },
						{ id: 'omcc_version', label: 'OMCC Version', type: 'combo', custom: true, items: [ '0x80', '0x86', '0x96', '0xA0', '0xA3', '0xB0', '0xB4' ] },
						{ id: 'oam_operator', label: 'OAM Operator' },
						{ id: 'epon_auth_mode', label: 'EPON Auth Mode', type: 'combo', items: [
							{ value: '', text: 'Default' },
							{ value: 'mac', text: 'MAC' },
							{ value: 'loid', text: 'LOID' },
							{ value: 'ctc', text: 'CTC' },
							{ value: 'none', text: 'None' }
						] }
					]);
					const fSec = makeForm([
						{ id: 'disable_enhanced_security', label: 'Disable Enhanced Security', type: 'check', def: false },
						{ id: 'enh_sec_mode', label: 'Enhanced Security Mode', type: 'combo', items: [
							{ value: '', text: 'Default' },
							{ value: '0', text: 'Mode 0 (Disabled)' },
							{ value: '1', text: 'Mode 1 (Standard)' },
							{ value: '2', text: 'Mode 2 (AES-CMAC)' },
							{ value: '3', text: 'Mode 3 (Enhanced)' }
						] },
						{ id: 'enh_sec_psk', label: 'Enhanced Security PSK', type: 'secret' },
						{ id: 'omci_tx_mode', label: 'OMCI TX Mode', type: 'combo', items: [
							{ value: '', text: 'Default' },
							{ value: 'auto', text: 'Auto' },
							{ value: 'hw', text: 'Hardware (HW)' },
							{ value: 'sw', text: 'Software (SW)' }
						] },
						{ id: 'omci_ik_mode', label: 'OMCI IK Mode', type: 'combo', items: [
							{ value: '', text: 'Default' },
							{ value: 'auto', text: 'Auto' },
							{ value: 'default', text: 'Default Key' },
							{ value: 'custom', text: 'Custom' }
						] }
					]);
					let ponSid = 'main', ponDevSid = null;

					const loadUci = async () => {
						try {
							const [ ponCfg, netCfg ] = await Promise.all([ uciRead('pon'), uciRead('network') ]);
							const main = uciFirst(ponCfg, [ 'main' ], [ 'pon', 'main', 'global' ]) || {};
							const dev = uciList(netCfg, 'device').find((s) => s.name == 'pon') || null;

							errBox.hidden = true;
							ponSid = main['.name'] || 'main';
							ponDevSid = dev ? dev['.name'] : null;

							fLink.set({
								enabled: asFlag(main.enabled ?? '1'),
								mode: main.mode || 'auto',
								auto_calibrate: asFlag(main.auto_calibrate ?? '1'),
								ddm_rx_offset: main.ddm_rx_offset ?? '',
								ddm_tx_offset: main.ddm_tx_offset ?? '',
								ge_ports: main.ge_ports ?? ''
							}, true);
							fAuth.set({
								serial_number: main.serial_number ?? '',
								loid: main.loid ?? '',
								loid_password: main.loid_password ?? '',
								registration_id: main.registration_id ?? '',
								operator_id: main.operator_id ?? '',
								pon_mac: dev?.macaddr ?? ''
							}, true);
							fId.set({
								vendor_id: main.vendor_id ?? '',
								equipment_id: main.equipment_id ?? '',
								hardware_version: main.hardware_version ?? '',
								software_version_a: main.software_version_a ?? '',
								software_version_b: main.software_version_b ?? '',
								omcc_version: main.omcc_version ?? '',
								oam_operator: main.oam_operator ?? '',
								epon_auth_mode: main.epon_auth_mode ?? ''
							}, true);
							fSec.set({
								disable_enhanced_security: asFlag(main.disable_enhanced_security ?? '0'),
								enh_sec_mode: main.enh_sec_mode ?? '',
								enh_sec_psk: main.enh_sec_psk ?? '',
								omci_tx_mode: main.omci_tx_mode ?? '',
								omci_ik_mode: main.omci_ik_mode ?? ''
							}, true);
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const saveAndApply = async () => {
						const v1 = fLink.get(), v2 = fAuth.get(), v3 = fId.get(), v4 = fSec.get();
						const ponVals = {
							enabled: v1.enabled ? '1' : '0',
							mode: v1.mode || null,
							auto_calibrate: v1.auto_calibrate ? '1' : '0',
							ddm_rx_offset: v1.ddm_rx_offset || null,
							ddm_tx_offset: v1.ddm_tx_offset || null,
							ge_ports: v1.ge_ports || null,
							serial_number: v2.serial_number || null,
							loid: v2.loid || null,
							loid_password: v2.loid_password || null,
							registration_id: v2.registration_id || null,
							operator_id: v2.operator_id || null,
							vendor_id: v3.vendor_id || null,
							equipment_id: v3.equipment_id || null,
							hardware_version: v3.hardware_version || null,
							software_version_a: v3.software_version_a || null,
							software_version_b: v3.software_version_b || null,
							omcc_version: v3.omcc_version || null,
							oam_operator: v3.oam_operator || null,
							epon_auth_mode: v3.epon_auth_mode || null,
							disable_enhanced_security: v4.disable_enhanced_security ? '1' : '0',
							enh_sec_mode: v4.enh_sec_mode || null,
							enh_sec_psk: v4.enh_sec_psk || null,
							omci_tx_mode: v4.omci_tx_mode || null,
							omci_ik_mode: v4.omci_ik_mode || null
						};

						await runAction(ctx, async () => {
							await data.commit(t('PON Access') + ': ' + t('Parameters'), (tx) => {
								const ponMap = data.get('uci:pon') || {};

								ponMap[ponSid] ? tx.set('pon', ponSid, ponVals) : tx.add('pon', 'pon', ponSid, ponVals);
								if (v2.pon_mac) {
									if (ponDevSid)
										tx.set('network', ponDevSid, { macaddr: v2.pon_mac });
									else
										tx.add('network', 'device', null, { name: 'pon', macaddr: v2.pon_mac });
								}
								else if (ponDevSid) {
									tx.set('network', ponDevSid, { macaddr: null });
								}
							});
							await callPon('apply');
						}, 'Saved and applied');
						loadUci();
					};

					const syncFactory = async () => {
						await runAction(ctx, () => callPon('sync_factory'), 'Operation completed');
						loadUci();
					};

					const bar = toolbar([
						{ icon: 'check', text: 'Save & Apply', cls: 'accent', click: saveAndApply },
						{ icon: 'reload', text: 'Sync Factory', click: syncFactory },
						'|',
						{ icon: 'reload', text: 'Reload', click: loadUci },
						{ icon: 'reset', text: 'Reset Changes', click: () => { fLink.reset(); fAuth.reset(); fId.reset(); fSec.reset(); } }
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar,
						E('div', { 'class': 'wbz-scroll' }, [
							errBox,
							E('div', { 'class': 'wbz-form-cols cols2' }, [
								card('Link & Hardware', 'fiber', [ fLink.el ]),
								card('OLT Authentication', 'key', [ fAuth.el ]),
								card('ONU Identity', 'info', [ fId.el ]),
								card('Security & OMCI', 'lock', [ fSec.el ])
							])
						])
					]));

					loadUci();

					return { refresh: loadUci };
				}
			},
			{
				id: 'diag', title: 'Diagnostics & Backup',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const omciCols = [
						{ id: 'dir', text: 'Direction' },
						{ id: 'tci', text: 'TCI' },
						{ id: 'act', text: 'Action' },
						{ id: 'me', text: 'ME Name' },
						{ id: 'cls', text: 'Class ID', align: 'right' },
						{ id: 'ent', text: 'Entity ID', align: 'right' },
						{ id: 'mic', text: 'MIC' },
						{ id: 'hex', text: 'Hex', max: 420 }
					];
					const evCols = [
						{ id: 'time', text: 'Time' },
						{ id: 'lvl', text: 'Level' },
						{ id: 'msg', text: 'Message', max: 700 }
					];
					const omciTbl = makeTable({
						key: 'z.pon.omci', live: false,
						quickFilter: {
							id: 'dir', width: 95, value: '',
							items: [ { value: '', text: t('All') }, { value: 'RX', text: 'RX' }, { value: 'TX', text: 'TX' } ],
							match: (r, v) => String(r.dir || '').toUpperCase() == v
						},
						onOpen: (r) => textDialog({ title: t('OMCI Frame #') + r.tci, text: JSON.stringify(r.raw, null, 2) })
					}, ctx);
					const evTbl = makeTable({ key: 'z.pon.events', live: false, stick: true }, ctx);
					const regPre = E('pre', { 'class': 'wbz-pre' }, [ t('Click "Read HW Registers" to query hardware registers.') ]);

					const omciPane = E('div', { 'class': 'wbz-tblhost' }, [ omciTbl.el ]);
					const evPane = E('div', { 'class': 'wbz-tblhost', 'hidden': true }, [ evTbl.el ]);
					const regPane = E('div', { 'class': 'wbz-pane', 'style': 'position:relative;flex:1 1 0;padding:8px;gap:6px', 'hidden': true }, [
						E('div', { 'class': 'wbz-row', 'style': 'justify-content:flex-end' }, [
							wb.btn({ icon: 'copy', text: t('Copy'), cls: 'flat', click: () => { wb.copyText(regPre.textContent); ctx.event(t('Copied to clipboard'), 'ok', null, 1800); } }),
							wb.btn({ icon: 'down', text: t('Download'), cls: 'flat', click: () => wb.downloadText('zte-pon-hw-regs.txt', regPre.textContent) })
						]),
						regPre
					]);

					let curView = 0;
					const setView = (idx) => {
						curView = idx;
						omciPane.hidden = idx != 0;
						evPane.hidden = idx != 1;
						regPane.hidden = idx != 2;
						subRadio.select(idx);
					};
					const subRadio = wb.radio([ t('OMCI Capture'), t('Events'), t('HW Registers') ], 0, setView);

					const captureOmci = async () => {
						setView(0);
						const r = await runAction(ctx, () => callPon('capture_omci_json', 5, 200));

						if (!r) return;
						const frames = toArr(r.data, [ 'frames', 'packets', 'items', 'list', 'omci' ]);

						omciTbl.setRows(omciCols, frames.map((f, i) => {
							const dir = String(f.dir || f.direction || '').toUpperCase();
							const mic = f.mic_ok;

							return {
								id: 'm' + i, dir, tci: f.tci, raw: f,
								cls: mic === false || mic === 0 || mic === '0' ? 'bad' : '',
								v: {
									dir: { t: dir, icon: dir == 'TX' ? 'tx' : 'rx', icls: dir == 'TX' ? 'cyan' : 'green' },
									tci: f.tci ?? '',
									act: f.action_name || f.action || '',
									me: f.me_name || '',
									cls: f.class_id ?? '',
									ent: f.entity_id ?? '',
									mic: mic == null ? '' : t(asFlag(mic) ? 'OK' : 'FAIL'),
									hex: f.hex || ''
								}
							};
						}));
					};

					const loadEvents = async () => {
						setView(1);
						const r = await runAction(ctx, () => callPon('events'));

						if (!r) return;
						const list = Array.isArray(r.data) ? r.data : toArr(r.data, [ 'events', 'items', 'list' ]);
						const rows = list.length ? list.map((e, i) => ({
							id: 'e' + i,
							cls: /err|crit|fail/i.test(e.level || '') ? 'bad' : /warn/i.test(e.level || '') ? 'warn' : '',
							v: { time: e.time || e.timestamp || '', lvl: e.level || e.type || '', msg: e.message || e.msg || JSON.stringify(e) }
						})) : r.text.split('\n').filter((l) => l.trim()).map((l, i) => ({
							id: 'el' + i, v: { time: '', lvl: '', msg: l }
						}));

						evTbl.setRows(evCols, rows);
					};

					const loadRegs = async () => {
						setView(2);
						const r = await runAction(ctx, () => callPon('hw_regs'));

						if (!r) return;
						regPre.textContent = r.text || JSON.stringify(r.data, null, 2) || t('No data');
					};

					const doDownloadRpc = (method, defName) => async () => {
						const r = await runAction(ctx, () => callPon(method));

						if (!r) return;
						const d = r.data || {};
						const p = d.path || d.file || d.download_path;

						if (!p)
							return ctx.event(t('Operation completed') + (r.text ? ': ' + r.text.trim() : ''), 'ok');

						const fname = d.filename || d.name || p.split('/').pop() || defName;

						cgiDownload(p, fname, () => ponRpc.cleanup_download(p));
						ctx.event(t('Downloading') + ' ' + fname, 'ok');
					};

					const bar = toolbar([
						{ icon: 'sniffer', text: 'Capture OMCI', cls: 'accent', click: captureOmci },
						{ icon: 'log', text: 'Load Events', click: loadEvents },
						{ icon: 'cpu', text: 'Read HW Registers', click: loadRegs },
						'|',
						{ icon: 'down', text: 'Backup Param MTD', click: doDownloadRpc('backup_param', 'pon-param.bin') },
						{ icon: 'down', text: 'Backup Calib MTD', click: doDownloadRpc('backup_calib', 'pon-calib.bin') },
						{ icon: 'archive', text: 'Collect Debug Bundle', click: doDownloadRpc('collect_debug', 'pon-debug.tar.gz') },
						'>',
						subRadio
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [ bar, errBox, omciPane, evPane, regPane ]));
					loadEvents();

					return {
						refresh: () => (curView == 0 ? captureOmci() : curView == 1 ? loadEvents() : loadRegs())
					};
				}
			}
		]
	};
}

/* ============================================================================
 * 2. @zte-fttr — FTTR Optical Network
 * ========================================================================== */

const fttrRpc = {
	get_dashboard: rpcCall('luci.zte_fttr', 'get_dashboard'),
	set_global: rpcCall('luci.zte_fttr', 'set_global', [ 'enabled', 'auth_mode', 'auto_bridge', 'hairpin', 'rogue_detect', 'guaranteed_mbps', 'max_mbps', 'iptv_vlan' ]),
	save_onu: rpcCall('luci.zte_fttr', 'save_onu', [ 'sn', 'alias', 'whitelist', 'isolated', 'max_mbps', 'vlan' ]),
	delete_onu: rpcCall('luci.zte_fttr', 'delete_onu', [ 'sn' ]),
	olt_action: rpcCall('luci.zte_fttr', 'olt_action', [ 'action', 'sn' ])
};

function zteFttrDef() {
	let lastDash = {};

	return {
		id: 'zte-fttr', title: 'FTTR Optical Network', icon: 'mesh',
		pages: { 'admin/network/zte-fttr': '' },
		width: 920, height: 580, minW: 580, minH: 360,
		custom: true,
		tabs: [
			{
				id: 'overview', title: 'Overview & ONUs',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const strip = E('div', { 'class': 'wbz-strip' });
					const cols = [
						{ id: 'sn', text: 'SN' },
						{ id: 'alias', text: 'Alias' },
						{ id: 'model', text: 'Model' },
						{ id: 'state', text: 'State' },
						{ id: 'dist', text: 'Distance', align: 'right' },
						{ id: 'oltrx', text: 'OLT RX', align: 'right' },
						{ id: 'onurx', text: 'ONU RX', align: 'right' },
						{ id: 'onutx', text: 'ONU TX', align: 'right' },
						{ id: 'gem', text: 'GEM', align: 'right' },
						{ id: 'up', text: 'Uptime', align: 'right' },
						{ id: 'wl', text: 'Whitelist' }
					];

					const openEdit = async (onu) => {
						const v = await formDialog({
							title: onu ? 'Edit ONU' : 'Add ONU', ok: 'Save & Apply',
							values: {
								sn: onu?.sn || '', alias: onu?.alias || '',
								whitelist: asFlag(onu?.whitelist ?? true), isolated: asFlag(onu?.isolated ?? false),
								max_mbps: onu?.max_mbps ?? '', vlan: onu?.vlan ?? ''
							},
							fields: [
								{ id: 'sn', label: 'Serial Number', ro: !!onu },
								{ id: 'alias', label: 'Alias' },
								{ id: 'whitelist', label: 'Whitelist', type: 'check', def: true },
								{ id: 'isolated', label: 'Isolate', type: 'check', def: false },
								{ id: 'max_mbps', label: 'Max Bandwidth', post: 'Mbps' },
								{ id: 'vlan', label: 'VLAN ID' }
							]
						});

						if (!v || !v.sn) return;
						await runAction(ctx, () => fttrRpc.save_onu(v.sn, v.alias, v.whitelist ? 1 : 0, v.isolated ? 1 : 0, v.max_mbps ? +v.max_mbps : 0, v.vlan ? +v.vlan : 0), 'Saved and applied');
						load();
					};

					const table = makeTable({
						key: 'z.fttr.onus', live: false,
						onOpen: (r) => openEdit(r.raw)
					}, ctx);

					const load = async () => {
						try {
							const res = parseCmdOut(await fttrRpc.get_dashboard());
							const d = lastDash = res.data || {};
							const olt = d.olt || d.optical || d;
							const onus = toArr(d, [ 'onus', 'sub_onts', 'onts', 'items', 'list' ]);

							errBox.hidden = true;
							const laser = asFlag(pick(olt, [ 'laser_on', 'tx_laser', 'laser', 'enabled' ], true));
							const online = onus.filter((o) => /online|up|o5|active|auth/i.test(String(o.state || o.status || ''))).length;

							strip.replaceChildren(
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('OLT State') + ':' ]), badge(pick(olt, [ 'state', 'status' ], t(laser ? 'Online' : 'Offline')), laser ? 'ok' : 'err') ]),
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('Sub-ONTs') + ':' ]), E('span', { 'class': 'v' }, [ online + ' / ' + onus.length ]) ]),
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('OLT TX Power') + ':' ]), E('span', { 'class': 'v' }, [ pick(olt, [ 'tx_power_dbm', 'tx_power' ], '—') + (pick(olt, [ 'tx_power_dbm', 'tx_power' ]) != null ? ' dBm' : '') ]) ]),
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('OLT Temp') + ':' ]), E('span', { 'class': 'v' }, [ pick(olt, [ 'temp_c', 'temperature' ], '—') + (pick(olt, [ 'temp_c', 'temperature' ]) != null ? ' °C' : '') ]) ])
							);

							table.setRows(cols, onus.map((o, i) => {
								const st = String(o.state || o.status || 'offline');
								const up = /online|up|o5|active|auth/i.test(st);
								const iso = asFlag(o.isolated);

								return {
									id: o.sn || ('onu' + i), raw: o,
									disabled: !up,
									cls: iso ? 'warn' : '',
									v: {
										sn: { t: o.sn || '', icon: 'fiber', icls: iso ? 'orange' : up ? 'green' : 'fade' },
										alias: o.alias || '',
										model: o.model || o.product || '',
										state: st + (iso ? ' [ISO]' : ''),
										dist: o.distance_m != null ? o.distance_m + ' m' : (o.distance ?? ''),
										oltrx: o.olt_rx_dbm != null ? Number(o.olt_rx_dbm).toFixed(2) + ' dBm' : (o.olt_rx ?? ''),
										onurx: o.onu_rx_dbm != null ? Number(o.onu_rx_dbm).toFixed(2) + ' dBm' : (o.onu_rx ?? ''),
										onutx: o.onu_tx_dbm != null ? Number(o.onu_tx_dbm).toFixed(2) + ' dBm' : (o.onu_tx ?? ''),
										gem: o.gem_id ?? o.gem ?? '',
										up: typeof(o.uptime) == 'number' ? fmt.time(o.uptime) : (o.uptime || ''),
										wl: t(asFlag(o.whitelist) ? 'Yes' : 'No')
									}
								};
							}));
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const selOnu = () => table.selected()[0]?.raw;
					const OLT_ACT_LABELS = {
						reboot_onu: 'Reboot ONU',
						isolate: 'Isolate',
						unisolate: 'Unisolate',
						rescan: 'Rescan',
						laser_on: 'Laser ON',
						laser_off: 'Laser OFF'
					};
					const oltAct = (action, needOnu, danger) => async () => {
						const o = selOnu();

						if (needOnu && !o?.sn)
							return ctx.event(t('Select an ONU first'), 'warn');

						if (danger && !await confirmDialog('FTTR Optical Network', t(OLT_ACT_LABELS[action] || action) + (o?.sn ? ' (' + o.sn + ')' : '') + '?', 'Confirm', true))
							return;

						await runAction(ctx, () => fttrRpc.olt_action(action, needOnu ? o.sn : ''), 'Operation completed');
						load();
					};

					const poller = createPoller(load, 5000, ctx, body);
					const autoSw = wb.toggle(t('Auto-refresh'), true, (on) => poller.set(on));

					poller.set(true);

					const bar = toolbar([
						{ icon: 'add', text: 'Add ONU', cls: 'accent', click: () => openEdit(null) },
						{ icon: 'edit', text: 'Edit ONU', click: () => { const o = selOnu(); o ? openEdit(o) : ctx.event(t('Select an ONU first'), 'warn'); } },
						{ icon: 'reload', text: 'Reboot ONU', click: oltAct('reboot_onu', true) },
						{ icon: 'ban', text: 'Isolate', click: oltAct('isolate', true) },
						{ icon: 'check', text: 'Unisolate', click: oltAct('unisolate', true) },
						{ icon: 'trash', text: 'Remove', icls: 'red', click: async () => {
							const o = selOnu();

							if (!o?.sn) return ctx.event(t('Select an ONU first'), 'warn');
							if (!await confirmDialog('Remove', o.sn + '?', 'Remove', true)) return;
							await runAction(ctx, () => fttrRpc.delete_onu(o.sn), 'Operation completed');
							load();
						} },
						'|',
						{ icon: 'find', text: 'Rescan', click: oltAct('rescan', false) },
						{ icon: 'play', text: 'Laser ON', icls: 'green', click: oltAct('laser_on', false) },
						{ icon: 'stop', text: 'Laser OFF', icls: 'red', click: oltAct('laser_off', false, true) },
						'|',
						{ icon: 'reload', text: 'Refresh', click: load },
						autoSw
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar, errBox, strip,
						E('div', { 'class': 'wbz-tblhost' }, [ table.el ])
					]));

					load();

					return { refresh: load, show: () => { poller.setActive(true); load(); }, dispose: () => poller.stop() };
				}
			},
			{
				id: 'settings', title: 'Settings',
				render(body, ctx) {
					const form = makeForm([
						{ id: 'enabled', label: 'Enabled', type: 'check', def: true },
						{ id: 'auth_mode', label: 'Auth Mode', type: 'combo', items: [
							{ value: 'open', text: 'Open' },
							{ value: 'whitelist', text: 'Whitelist' },
							{ value: 'sn', text: 'Serial Number (SN)' },
							{ value: 'loid', text: 'LOID' }
						] },
						{ id: 'auto_bridge', label: 'Auto Bridge', type: 'check', def: true },
						{ id: 'hairpin', label: 'Hairpin', type: 'check', def: false },
						{ id: 'rogue_detect', label: 'Rogue ONU Detect', type: 'check', def: true },
						{ id: 'guaranteed_mbps', label: 'Guaranteed Bandwidth', post: 'Mbps' },
						{ id: 'max_mbps', label: 'Max Bandwidth', post: 'Mbps' },
						{ id: 'iptv_vlan', label: 'IPTV VLAN' }
					]);

					const load = async () => {
						const res = await runAction(ctx, () => fttrRpc.get_dashboard().then(parseCmdOut));
						const g = res?.data?.global || res?.data?.config || lastDash?.global || lastDash?.config || {};

						form.set({
							enabled: asFlag(g.enabled ?? 1),
							auth_mode: g.auth_mode || 'open',
							auto_bridge: asFlag(g.auto_bridge ?? 1),
							hairpin: asFlag(g.hairpin ?? 0),
							rogue_detect: asFlag(g.rogue_detect ?? 1),
							guaranteed_mbps: g.guaranteed_mbps ?? '',
							max_mbps: g.max_mbps ?? '',
							iptv_vlan: g.iptv_vlan ?? ''
						}, true);
					};

					const save = async () => {
						const v = form.get();

						await runAction(ctx, () => fttrRpc.set_global(
							v.enabled ? 1 : 0, v.auth_mode, v.auto_bridge ? 1 : 0, v.hairpin ? 1 : 0, v.rogue_detect ? 1 : 0,
							v.guaranteed_mbps ? +v.guaranteed_mbps : 0, v.max_mbps ? +v.max_mbps : 0, v.iptv_vlan ? +v.iptv_vlan : 0
						), 'Saved and applied');
						load();
					};

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						toolbar([
							{ icon: 'check', text: 'Save & Apply', cls: 'accent', click: save },
							{ icon: 'reload', text: 'Reload', click: load }
						]),
						E('div', { 'class': 'wbz-scroll' }, [ card('Settings', 'wrench', [ form.el ]) ])
					]));
					load();

					return { refresh: load, show: load };
				}
			}
		]
	};
}

/* ============================================================================
 * 3. @zte-mesh — Mesh Network
 * ========================================================================== */

const meshRpc = {
	get_dashboard: rpcCall('luci.zte_mesh', 'get_dashboard'),
	get_config: rpcCall('luci.zte_mesh', 'get_config'),
	save_quick: rpcCall('luci.zte_mesh', 'save_quick', [ 'config' ]),
	save_node_override: rpcCall('luci.zte_mesh', 'save_node_override', [ 'mac', 'alias', 'led', 'backhaul_pref', 'channel_2g', 'channel_5g', 'txpower' ]),
	save_advanced: rpcCall('luci.zte_mesh', 'save_advanced', [ 'config' ]),
	mesh_action: rpcCall('luci.zte_mesh', 'mesh_action', [ 'action', 'mac' ]),
	client_action: rpcCall('luci.zte_mesh', 'client_action', [ 'action', 'mac', 'value', 'target_mac', 'band' ]),
	get_diag: rpcCall('luci.zte_mesh', 'get_diag')
};

function zteMeshDef() {
	let dashCache = {};

	return {
		id: 'zte-mesh', title: 'Mesh Network', icon: 'mesh',
		pages: { 'admin/network/zte-mesh': '' },
		width: 960, height: 600, minW: 600, minH: 380,
		custom: true,
		tabs: [
			{
				id: 'nodes', title: 'Nodes',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const strip = E('div', { 'class': 'wbz-strip' });
					const cols = [
						{ id: 'role', text: 'Role' },
						{ id: 'alias', text: 'Alias' },
						{ id: 'model', text: 'Model' },
						{ id: 'ip', text: 'IP' },
						{ id: 'bh', text: 'Backhaul' },
						{ id: 'rssi', text: 'RSSI', align: 'right' },
						{ id: 'rate', text: 'Tx / Rx', align: 'right' },
						{ id: 'cli', text: 'Clients', align: 'right' },
						{ id: 'led', text: 'LED' }
					];

					const editNode = async (n) => {
						if (!n?.mac) return ctx.event(t('Select a node first'), 'warn');
						const v = await formDialog({
							title: 'Edit Override', ok: 'Save & Apply',
							values: {
								mac: n.mac, alias: n.alias || n.name || '', led: asFlag(n.led ?? true) ? '1' : '0',
								backhaul_pref: n.backhaul_pref || 'auto', channel_2g: n.channel_2g || 'auto',
								channel_5g: n.channel_5g || 'auto', txpower: n.txpower || ''
							},
							fields: [
								{ id: 'mac', label: 'MAC', ro: true },
								{ id: 'alias', label: 'Alias' },
								{ id: 'led', label: 'LED', type: 'combo', items: [ { value: '1', text: 'ON' }, { value: '0', text: 'OFF' } ] },
								{ id: 'backhaul_pref', label: 'Backhaul', type: 'combo', items: [
									{ value: 'auto', text: 'Auto' },
									{ value: 'wired', text: 'Wired' },
									{ value: 'wireless', text: 'Wireless' }
								] },
								{ id: 'channel_2g', label: '2.4G Channel' },
								{ id: 'channel_5g', label: '5G Channel' },
								{ id: 'txpower', label: 'Tx Power', post: 'dBm' }
							]
						});

						if (!v) return;
						await runAction(ctx, () => meshRpc.save_node_override(v.mac, v.alias, +v.led, v.backhaul_pref, v.channel_2g, v.channel_5g, v.txpower), 'Saved and applied');
						load();
					};

					const table = makeTable({ key: 'z.mesh.nodes', live: false, onOpen: (r) => editNode(r.raw) }, ctx);
					const selNode = () => table.selected()[0]?.raw;

					const load = async () => {
						try {
							const d = dashCache = parseCmdOut(await meshRpc.get_dashboard()).data || {};
							const nodes = toArr(d, [ 'nodes', 'mesh_nodes', 'devices', 'items' ]);
							const clients = toArr(d, [ 'clients', 'stations' ]);

							errBox.hidden = true;
							const online = nodes.filter((n) => asFlag(n.online ?? true) && !/offline|down/i.test(String(n.state || ''))).length;

							strip.replaceChildren(
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('Status') + ':' ]), badge(asFlag(d.enabled ?? true) ? t('Online') : t('Offline'), asFlag(d.enabled ?? true) ? 'ok' : 'muted') ]),
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('Role') + ':' ]), E('span', { 'class': 'v' }, [ pick(d, [ 'role', 'arch_mode' ], 'controller') ]) ]),
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('Nodes') + ':' ]), E('span', { 'class': 'v' }, [ online + ' / ' + nodes.length ]) ]),
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('Clients') + ':' ]), E('span', { 'class': 'v' }, [ String(d.client_count ?? clients.length) ]) ])
							);

							table.setRows(cols, nodes.map((n, i) => {
								const on = asFlag(n.online ?? true) && !/offline|down/i.test(String(n.state || ''));
								const txr = n.tx_mbps ?? n.tx_rate ?? '', rxr = n.rx_mbps ?? n.rx_rate ?? '';

								return {
									id: n.mac || ('n' + i), raw: n, disabled: !on,
									v: {
										role: { t: n.role || t(i ? 'Agent' : 'Controller'), icon: 'mesh', icls: on ? 'green' : 'fade' },
										alias: n.alias || n.name || n.mac || '',
										model: n.model || n.product || '',
										ip: n.ip || n.ipaddr || '',
										bh: n.backhaul || n.link_type || '',
										rssi: n.rssi != null ? n.rssi + ' dBm' : '',
										rate: (txr !== '' || rxr !== '') ? txr + ' / ' + rxr + ' Mbps' : '',
										cli: n.clients ?? n.client_count ?? 0,
										led: n.led == null ? '' : t(asFlag(n.led) ? 'ON' : 'OFF')
									}
								};
							}));
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const MESH_ACT_LABELS = {
						wps_pair: 'WPS Pair', open_pair: 'Open Pair', sync_all: 'Sync All',
						locate: 'Locate', led_on: 'LED On', led_off: 'LED Off',
						reboot: 'Reboot', remove: 'Remove'
					};
					const act = (action, needNode, danger) => async () => {
						const n = selNode();

						if (needNode && !n?.mac) return ctx.event(t('Select a node first'), 'warn');
						if (danger && !await confirmDialog('Mesh Network', t(MESH_ACT_LABELS[action] || action) + ' ' + (n.alias || n.mac) + '?', 'Confirm', true)) return;
						await runAction(ctx, () => meshRpc.mesh_action(action, needNode ? n.mac : ''), 'Operation completed');
						load();
					};

					const bar = toolbar([
						{ icon: 'wifi', text: 'WPS Pair', cls: 'accent', click: act('wps_pair', false) },
						{ icon: 'link', text: 'Open Pair', click: act('open_pair', false) },
						{ icon: 'reload', text: 'Sync All', click: act('sync_all', false) },
						'|',
						{ icon: 'led', text: 'Locate', click: act('locate', true) },
						{ icon: 'play', text: 'LED On', click: act('led_on', true) },
						{ icon: 'pause', text: 'LED Off', click: act('led_off', true) },
						{ icon: 'edit', text: 'Edit Override', click: () => editNode(selNode()) },
						{ icon: 'reset', text: 'Reboot', click: act('reboot', true, true) },
						{ icon: 'trash', text: 'Remove', icls: 'red', click: act('remove', true, true) },
						'|',
						{ icon: 'diag', text: 'Diagnostics', click: async () => {
							const r = await runAction(ctx, () => meshRpc.get_diag().then(parseCmdOut));

							if (r) textDialog({ title: 'Mesh Diagnostics', text: r.text || JSON.stringify(r.data, null, 2), filename: 'zte-mesh-diag.txt' });
						} },
						{ icon: 'reload', text: 'Refresh', click: load },
						'>',
						origPageBtn('admin/network/zte-mesh', ctx)
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar, errBox, strip,
						E('div', { 'class': 'wbz-tblhost' }, [ table.el ])
					]));
					load();

					return { refresh: load, show: load };
				}
			},
			{
				id: 'clients', title: 'Clients',
				render(body, ctx) {
					const cols = [
						{ id: 'name', text: 'Hostname / Alias' },
						{ id: 'mac', text: 'MAC' },
						{ id: 'ip', text: 'IP' },
						{ id: 'node', text: 'Node' },
						{ id: 'band', text: 'Band / Type' },
						{ id: 'sig', text: 'Signal', align: 'right' },
						{ id: 'rate', text: 'Tx / Rx', align: 'right' },
						{ id: 'st', text: 'Status' }
					];
					const table = makeTable({
						key: 'z.mesh.clients', live: false,
						quickFilter: [
							{ id: 'node', width: 115, value: '', items: (rows) => [ { value: '', text: t('All') } ].concat([ ...new Set(rows.map((r) => r.node).filter(Boolean)) ].sort().map((n) => ({ value: n, text: n }))), match: (r, v) => r.node == v },
							{ id: 'band', width: 100, value: '', items: (rows) => [ { value: '', text: t('All') } ].concat([ ...new Set(rows.map((r) => r.band).filter(Boolean)) ].sort().map((b) => ({ value: b, text: b }))), match: (r, v) => r.band == v }
						]
					}, ctx);
					const selCli = () => table.selected()[0]?.raw;

					const load = async () => {
						const r = await runAction(ctx, () => meshRpc.get_dashboard().then(parseCmdOut));

						if (!r) return;
						dashCache = r.data || {};
						const list = toArr(dashCache, [ 'clients', 'stations', 'items' ]);

						table.setRows(cols, list.map((c, i) => {
							const banned = asFlag(c.banned || c.blocked);
							const txr = c.tx_mbps ?? c.tx_rate ?? '', rxr = c.rx_mbps ?? c.rx_rate ?? '';

							return {
								id: c.mac || ('cl' + i), raw: c,
								node: c.node_alias || c.node_name || c.node || '',
								band: c.band || c.conn_type || c.type || '',
								cls: banned ? 'bad' : '',
								v: {
									name: { t: c.alias || c.hostname || c.name || c.mac || '', icon: 'host', icls: banned ? 'red' : 'cyan' },
									mac: c.mac || '',
									ip: c.ip || c.ipaddr || '',
									node: c.node_alias || c.node_name || c.node || '',
									band: c.band || c.conn_type || c.type || '',
									sig: c.rssi != null ? c.rssi + ' dBm' : (c.signal ?? ''),
									rate: (txr !== '' || rxr !== '') ? txr + ' / ' + rxr + ' Mbps' : '',
									st: banned ? t('Banned') : (c.status || t('Connected'))
								}
							};
						}));
					};

					const bar = toolbar([
						{ icon: 'edit', text: 'Set Alias', click: async () => {
							const c = selCli();

							if (!c?.mac) return ctx.event(t('Select a client first'), 'warn');
							const v = await formDialog({ title: 'Set Alias', values: { alias: c.alias || c.hostname || '' }, fields: [ { id: 'alias', label: 'Alias' } ] });

							if (!v) return;
							await runAction(ctx, () => meshRpc.client_action('alias', c.mac, v.alias, '', ''), 'Operation completed');
							load();
						} },
						{ icon: 'route', text: 'Steer', click: async () => {
							const c = selCli();

							if (!c?.mac) return ctx.event(t('Select a client first'), 'warn');
							const nodes = toArr(dashCache, [ 'nodes', 'mesh_nodes' ]).map((n) => ({ value: n.mac, text: n.alias || n.name || n.mac }));
							const v = await formDialog({
								title: 'Steer',
								values: { target_mac: nodes[0]?.value || '', band: '5g' },
								fields: [
									{ id: 'target_mac', label: 'Node', type: 'combo', custom: true, items: nodes },
									{ id: 'band', label: 'Band / Type', type: 'combo', items: [
										{ value: '2g', text: '2.4 GHz' },
										{ value: '5g', text: '5 GHz' },
										{ value: '5gh', text: '5 GHz High' },
										{ value: 'auto', text: 'Auto' }
									] }
								]
							});

							if (!v) return;
							await runAction(ctx, () => meshRpc.client_action('steer', c.mac, '', v.target_mac, v.band), 'Operation completed');
							load();
						} },
						{ icon: 'close', text: 'Kick', click: async () => {
							const c = selCli();

							if (!c?.mac) return ctx.event(t('Select a client first'), 'warn');
							await runAction(ctx, () => meshRpc.client_action('kick', c.mac, '', '', ''), 'Operation completed');
							load();
						} },
						{ icon: 'ban', text: 'Ban', icls: 'red', click: async () => {
							const c = selCli();

							if (!c?.mac) return ctx.event(t('Select a client first'), 'warn');
							await runAction(ctx, () => meshRpc.client_action('ban', c.mac, '', '', ''), 'Operation completed');
							load();
						} },
						{ icon: 'check', text: 'Unban', click: async () => {
							const c = selCli();

							if (!c?.mac) return ctx.event(t('Select a client first'), 'warn');
							await runAction(ctx, () => meshRpc.client_action('unban', c.mac, '', '', ''), 'Operation completed');
							load();
						} },
						'|',
						{ icon: 'reload', text: 'Refresh', click: load }
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar, E('div', { 'class': 'wbz-tblhost' }, [ table.el ])
					]));
					load();

					return { refresh: load, show: load };
				}
			},
			{
				id: 'wireless', title: 'Wireless & Mesh',
				render(body, ctx) {
					const encItems = [
						{ value: 'sae-mixed', text: 'WPA2/WPA3 Mixed' },
						{ value: 'psk2', text: 'WPA2-PSK' },
						{ value: 'sae', text: 'WPA3-SAE' },
						{ value: 'psk-mixed', text: 'WPA/WPA2 Mixed' },
						{ value: 'none', text: 'None (Open)' }
					];
					const fBase = makeForm([
						{ id: 'enabled', label: 'Enabled', type: 'check', def: true },
						{ id: 'arch_mode', label: 'Architecture', type: 'combo', items: [
							{ value: 'zwrt_hybrid', text: 'ZWRT Hybrid' },
							{ value: 'easymesh', text: 'EasyMesh' },
							{ value: 'wds', text: 'WDS' },
							{ value: 'auto', text: 'Auto' }
						] },
						{ id: 'role', label: 'Role', type: 'combo', items: [
							{ value: 'auto', text: 'Auto' },
							{ value: 'controller', text: 'Controller' },
							{ value: 'agent', text: 'Agent' }
						] },
						{ id: 'smart_connect', label: 'Smart Connect', type: 'check', def: true },
						{ id: 'mlo', label: 'MLO', type: 'check', def: false }
					]);
					const fRadio = makeForm([
						{ type: 'section', label: '2.4 GHz' },
						{ id: 'ssid_2g', label: 'SSID' },
						{ id: 'key_2g', label: 'Password', type: 'secret' },
						{ id: 'encryption_2g', label: 'Encryption', type: 'combo', items: encItems },
						{ type: 'section', label: '5 GHz' },
						{ id: 'ssid_5g', label: 'SSID' },
						{ id: 'key_5g', label: 'Password', type: 'secret' },
						{ id: 'encryption_5g', label: 'Encryption', type: 'combo', items: encItems },
						{ type: 'section', label: '5 GHz High' },
						{ id: 'ssid_5gh', label: 'SSID' },
						{ id: 'key_5gh', label: 'Password', type: 'secret' },
						{ id: 'encryption_5gh', label: 'Encryption', type: 'combo', items: encItems }
					]);
					const fGuest = makeForm([
						{ id: 'guest_enabled', label: 'Enabled', type: 'check', def: false },
						{ id: 'guest_ssid', label: 'SSID' },
						{ id: 'guest_key', label: 'Password', type: 'secret' }
					]);
					const fIot = makeForm([
						{ id: 'iot_enabled', label: 'Enabled', type: 'check', def: false },
						{ id: 'iot_ssid', label: 'SSID' },
						{ id: 'iot_key', label: 'Password', type: 'secret' }
					]);

					const load = async () => {
						const r = await runAction(ctx, () => meshRpc.get_config().then(parseCmdOut));
						const c = r?.data?.quick || r?.data || {};

						fBase.set({ enabled: asFlag(c.enabled ?? 1), arch_mode: c.arch_mode || 'easymesh', role: c.role || 'auto', smart_connect: asFlag(c.smart_connect), mlo: asFlag(c.mlo) }, true);
						fRadio.set({
							ssid_2g: c.ssid_2g ?? '', key_2g: c.key_2g ?? '', encryption_2g: c.encryption_2g || 'sae-mixed',
							ssid_5g: c.ssid_5g ?? '', key_5g: c.key_5g ?? '', encryption_5g: c.encryption_5g || 'sae-mixed',
							ssid_5gh: c.ssid_5gh ?? '', key_5gh: c.key_5gh ?? '', encryption_5gh: c.encryption_5gh || 'sae-mixed'
						}, true);
						fGuest.set({ guest_enabled: asFlag(c.guest_enabled), guest_ssid: c.guest_ssid ?? '', guest_key: c.guest_key ?? '' }, true);
						fIot.set({ iot_enabled: asFlag(c.iot_enabled), iot_ssid: c.iot_ssid ?? '', iot_key: c.iot_key ?? '' }, true);
					};

					const save = async () => {
						const payload = Object.assign({}, fBase.get(), fRadio.get(), fGuest.get(), fIot.get());

						await runAction(ctx, () => meshRpc.save_quick(payload), 'Saved and applied');
						load();
					};

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						toolbar([
							{ icon: 'check', text: 'Save & Apply', cls: 'accent', click: save },
							{ icon: 'reload', text: 'Reload', click: load }
						]),
						E('div', { 'class': 'wbz-scroll' }, [
							E('div', { 'class': 'wbz-form-cols cols2' }, [
								E('div', { 'class': 'wbz-col' }, [
									card('Mesh Mode', 'mesh', [ fBase.el ]),
									card('Guest WiFi', 'wifi', [ fGuest.el ]),
									card('IoT WiFi', 'wifi', [ fIot.el ])
								]),
								card('WiFi Radios', 'wifi', [ fRadio.el ])
							])
						])
					]));
					load();

					return { refresh: load };
				}
			},
			{
				id: 'advanced', title: 'Advanced',
				render(body, ctx) {
					const fRoam = makeForm([
						{ id: 'ieee80211r', label: '802.11r (Fast BSS)', type: 'check', def: true },
						{ id: 'ieee80211k', label: '802.11k (RRM)', type: 'check', def: true },
						{ id: 'ieee80211v', label: '802.11v (BTM)', type: 'check', def: true },
						{ id: 'roam_rssi_2g', label: '2.4G Roam RSSI', post: 'dBm' },
						{ id: 'roam_rssi_5g', label: '5G Roam RSSI', post: 'dBm' },
						{ id: 'kick_rssi', label: 'Kick RSSI', post: 'dBm' }
					]);
					const fBh = makeForm([
						{ id: 'backhaul_mode', label: 'Backhaul', type: 'combo', items: [
							{ value: 'auto', text: 'Auto' },
							{ value: 'wired', text: 'Wired' },
							{ value: 'wireless', text: 'Wireless' }
						] },
						{ id: 'backhaul_channel', label: 'Backhaul Channel' },
						{ id: 'mesh_id', label: 'Mesh ID' },
						{ id: 'woe_offload', label: 'WoE Offload', type: 'check', def: true },
						{ id: 'acl_mode', label: 'Access Control', type: 'combo', items: [
							{ value: 'disabled', text: 'Disabled' },
							{ value: 'allow', text: 'Allow (Whitelist)' },
							{ value: 'deny', text: 'Deny (Blacklist)' }
						] },
						{ id: 'acl_macs', label: 'ACL MACs', type: 'area', rows: 4, placeholder: 'AA:BB:CC:DD:EE:FF' }
					]);

					const load = async () => {
						const r = await runAction(ctx, () => meshRpc.get_config().then(parseCmdOut));
						const c = r?.data?.advanced || r?.data || {};

						fRoam.set({
							ieee80211r: asFlag(c.ieee80211r ?? c.roam_r ?? 1),
							ieee80211k: asFlag(c.ieee80211k ?? c.roam_k ?? 1),
							ieee80211v: asFlag(c.ieee80211v ?? c.roam_v ?? 1),
							roam_rssi_2g: c.roam_rssi_2g ?? '-75',
							roam_rssi_5g: c.roam_rssi_5g ?? '-72',
							kick_rssi: c.kick_rssi ?? '-82'
						}, true);
						fBh.set({
							backhaul_mode: c.backhaul_mode || 'auto',
							backhaul_channel: c.backhaul_channel ?? 'auto',
							mesh_id: c.mesh_id ?? '',
							woe_offload: asFlag(c.woe_offload ?? 1),
							acl_mode: c.acl_mode || 'disabled',
							acl_macs: Array.isArray(c.acl_macs) ? c.acl_macs.join('\n') : (c.acl_macs ?? '')
						}, true);
					};

					const save = async () => {
						const payload = Object.assign({}, fRoam.get(), fBh.get());

						payload.acl_macs = String(payload.acl_macs || '').split(/[\s,;]+/).filter(Boolean);
						await runAction(ctx, () => meshRpc.save_advanced(payload), 'Saved and applied');
						load();
					};

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						toolbar([
							{ icon: 'check', text: 'Save & Apply', cls: 'accent', click: save },
							{ icon: 'reload', text: 'Reload', click: load }
						]),
						E('div', { 'class': 'wbz-scroll' }, [
							E('div', { 'class': 'wbz-form-cols' }, [
								card('Fast Roaming', 'wifi', [ fRoam.el ]),
								card('Backhaul & Offload', 'wrench', [ fBh.el ])
							])
						])
					]));
					load();

					return { refresh: load };
				}
			}
		]
	};
}

/* ============================================================================
 * 4. @zte-iptv — IPTV Network
 * ========================================================================== */

const iptvRpc = {
	status: rpcCall('luci.zte-iptv', 'status')
};

function zteIptvDef() {
	const ctl = (args) => execCmd('/usr/sbin/zte-iptv-ctl', args);

	return {
		id: 'zte-iptv', title: 'IPTV Network', icon: 'iptv',
		pages: { 'admin/network/zte-iptv': '' },
		width: 900, height: 580, minW: 560, minH: 360,
		custom: true,
		tabs: [
			{
				id: 'status', title: 'Status & Bridge',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const kpiRow = E('div', { 'class': 'wbz-kpis' });
					const form = makeForm([
						{ id: 'enabled', label: 'Enabled', type: 'check', def: false },
						{ id: 'mode', label: 'Mode', type: 'combo', items: [
							{ value: 'bridge', text: 'Bridge' },
							{ value: 'ipoe', text: 'IPoE' },
							{ value: 'pppoe', text: 'PPPoE' },
							{ value: 'route', text: 'Route' }
						] },
						{ id: 'wan_ifname', label: 'WAN Interface' },
						{ id: 'vid', label: 'VLAN ID' },
						{ id: 'mcast_vid', label: 'Mcast VID' },
						{ id: 'lan_ports', label: 'LAN Ports', placeholder: 'lan4' },
						{ id: 'vendor_class', label: 'Option 60 Vendor Class' },
						{ id: 'auth_user', label: 'Username' },
						{ id: 'auth_pass', label: 'Password', type: 'secret' },
						{ id: 'macaddr', label: 'MAC Address' },
						{ id: 'igmp_snooping', label: 'IGMP Snooping', type: 'check', def: true }
					]);
					let sid = 'main', secType = 'iptv';

					const load = async () => {
						try {
							const [ stRes, cfg ] = await Promise.all([
								iptvRpc.status().then(parseCmdOut).catch(() => ({ data: {} })),
								uciRead('zte_iptv')
							]);
							const st = stRes.data || {};
							const sec = uciFirst(cfg, [ 'main', 'iptv', 'global' ]) || {};

							errBox.hidden = true;
							sid = sec['.name'] || 'main';
							secType = sec['.type'] || 'iptv';

							const ipoe = st.ipoe || st.wan || st;
							const br = st.bridge || st['br-iptv'] || {};
							const omc = st.omcproxy || {};
							const msd = st.msd || {};
							const brUp = asFlag(pick(br, [ 'up', 'running', 'active', 'exists' ], st.br_iptv_up));
							const omcUp = asFlag(pick(omc, [ 'running', 'active' ], st.omcproxy_running));
							const msdUp = asFlag(pick(msd, [ 'running', 'active' ], st.msd_running));

							kpiRow.replaceChildren(
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('IPoE IP / Gateway') ]),
									E('div', { 'class': 'wbz-kpi-v' }, [ pick(ipoe, [ 'ip', 'ipaddr', 'ipv4' ], '—') ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ 'GW: ' + pick(ipoe, [ 'gateway', 'gw' ], '—') + (ipoe.lease ? ' | ' + ipoe.lease : '') ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ 'br-iptv' ]),
									E('div', { 'class': 'wbz-row' }, [ badge(brUp ? t('Online') : t('Offline'), brUp ? 'ok' : 'muted') ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ Array.isArray(br.ports) ? br.ports.join(', ') : (br.ports || '') ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ 'omcproxy' ]),
									E('div', { 'class': 'wbz-row' }, [ badge(omcUp ? t('Running') : t('Stopped'), omcUp ? 'ok' : 'muted') ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ omc.pid ? 'PID ' + omc.pid : '' ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ 'msd' ]),
									E('div', { 'class': 'wbz-row' }, [ badge(msdUp ? t('Running') : t('Stopped'), msdUp ? 'ok' : 'muted') ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ msd.port ? ':' + msd.port : '' ])
								])
							);

							form.set({
								enabled: asFlag(sec.enabled ?? '0'),
								mode: sec.mode || 'bridge',
								wan_ifname: sec.wan_ifname || sec.wan_dev || sec.ifname || '',
								vid: sec.vid || sec.vlan_id || '',
								mcast_vid: sec.mcast_vid || sec.mcast_vlan || '',
								lan_ports: Array.isArray(sec.lan_ports) ? sec.lan_ports.join(' ') : (sec.lan_ports || ''),
								vendor_class: sec.vendor_class || sec.opt60 || '',
								auth_user: sec.auth_user || sec.username || '',
								auth_pass: sec.auth_pass || sec.password || '',
								macaddr: sec.macaddr || '',
								igmp_snooping: asFlag(sec.igmp_snooping ?? '1')
							}, true);
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const save = async () => {
						const v = form.get();

						await runAction(ctx, async () => {
							await data.commit('IPTV Network', (tx) => {
								const map = data.get('uci:zte_iptv') || {};
								const vals = {
									enabled: v.enabled ? '1' : '0', mode: v.mode || null,
									wan_ifname: v.wan_ifname || null, vid: v.vid || null, mcast_vid: v.mcast_vid || null,
									lan_ports: v.lan_ports || null, vendor_class: v.vendor_class || null,
									auth_user: v.auth_user || null, auth_pass: v.auth_pass || null,
									macaddr: v.macaddr || null, igmp_snooping: v.igmp_snooping ? '1' : '0'
								};

								map[sid] ? tx.set('zte_iptv', sid, vals) : tx.add('zte_iptv', secType, sid, vals);
							});
							await ctl([ 'apply' ]);
						}, 'Saved and applied');
						load();
					};

					const bar = toolbar([
						{ icon: 'check', text: 'Save & Apply', cls: 'accent', click: save },
						{ icon: 'play', text: 'Apply', click: async () => { await runAction(ctx, () => ctl([ 'apply' ]), 'Operation completed'); load(); } },
						{ icon: 'reload', text: 'Renew', click: async () => { await runAction(ctx, () => ctl([ 'renew' ]), 'Operation completed'); load(); } },
						{ icon: 'stop', text: 'Disable', icls: 'red', click: async () => { await runAction(ctx, () => ctl([ 'disable' ]), 'Operation completed'); load(); } },
						'|',
						{ icon: 'reload', text: 'Refresh', click: load }
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar,
						E('div', { 'class': 'wbz-scroll' }, [ errBox, kpiRow, card('Status & Bridge', 'iptv', [ form.el ]) ])
					]));
					load();

					return { refresh: load, show: load };
				}
			},
			{
				id: 'omcproxy', title: 'Multicast Proxy',
				render(body, ctx) {
					const form = makeForm([
						{ id: 'enabled', label: 'Enabled', type: 'check', def: false },
						{ id: 'uplink', label: 'Upstream Interface' },
						{ id: 'downlink', label: 'Downstream Interface' },
						{ id: 'igmp_version', label: 'IGMP Version', type: 'combo', items: [
							{ value: '2', text: 'IGMPv2' },
							{ value: '3', text: 'IGMPv3' }
						] },
						{ id: 'robustness', label: 'Robustness' },
						{ id: 'query_interval', label: 'Query Interval', post: 's' },
						{ id: 'scope', label: 'Scope', type: 'combo', items: [
							{ value: 'global', text: 'Global' },
							{ value: 'organization', text: 'Organization' },
							{ value: 'site', text: 'Site' },
							{ value: 'admin', text: 'Admin' },
							{ value: 'realm', text: 'Realm' }
						] }
					]);
					let sid = 'proxy', secType = 'proxy';

					const load = async () => {
						const cfg = await uciRead('zte_omcproxy');
						const s = uciFirst(cfg, [ 'main', 'proxy', 'global' ]) || {};

						sid = s['.name'] || 'proxy';
						secType = s['.type'] || 'proxy';
						form.set({
							enabled: asFlag(s.enabled ?? '0'),
							uplink: s.uplink || s.upstream || '',
							downlink: s.downlink || s.downstream || 'br-lan',
							igmp_version: String(s.igmp_version || '2'),
							robustness: s.robustness ?? '',
							query_interval: s.query_interval ?? '',
							scope: s.scope || 'global'
						}, true);
					};

					const saveApply = async () => {
						const v = form.get();

						await runAction(ctx, async () => {
							await data.commit('IPTV Multicast Proxy', (tx) => {
								const map = data.get('uci:zte_omcproxy') || {};
								const vals = {
									enabled: v.enabled ? '1' : '0', uplink: v.uplink || null, downlink: v.downlink || null,
									igmp_version: v.igmp_version || null, robustness: v.robustness || null,
									query_interval: v.query_interval || null, scope: v.scope || null
								};

								map[sid] ? tx.set('zte_omcproxy', sid, vals) : tx.add('zte_omcproxy', secType, sid, vals);
							});
							await ctl([ 'omcproxy-apply' ]).catch(() => execCmd('/etc/init.d/zte-omcproxy', [ 'restart' ]));
						}, 'Saved and applied');
						load();
					};

					const stopSvc = async () => {
						await runAction(ctx, () => ctl([ 'omcproxy-stop' ]).catch(() => execCmd('/etc/init.d/zte-omcproxy', [ 'stop' ])), 'Operation completed');
					};

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						toolbar([
							{ icon: 'check', text: 'Save & Apply', cls: 'accent', click: saveApply },
							{ icon: 'stop', text: 'Stop', icls: 'red', click: stopSvc },
							'|',
							{ icon: 'reload', text: 'Refresh', click: load }
						]),
						E('div', { 'class': 'wbz-scroll' }, [ card('Multicast Proxy', 'iptv', [ form.el ]) ])
					]));
					load();

					return { refresh: load };
				}
			},
			{
				id: 'msd', title: 'Unicast Relay (msd)',
				render(body, ctx) {
					const urlKv = kvGrid();
					const form = makeForm([
						{ id: 'enabled', label: 'Enabled', type: 'check', def: false },
						{ id: 'bind_addr', label: 'Bind Address', def: '0.0.0.0' },
						{ id: 'port', label: 'Listen Port', def: '7088' },
						{ id: 'source_if', label: 'Upstream Interface' },
						{ id: 'threads', label: 'Threads' },
						{ id: 'ring_buffer_kb', label: 'Ring Buffer', post: 'KiB' },
						{ id: 'precache_kb', label: 'Precache', post: 'KiB' },
						{ id: 'rejoin_time', label: 'Rejoin Time', post: 's' }
					]);
					let sid = 'msd', secType = 'msd';

					const updateUrls = (port, st) => {
						const host = location.hostname;
						const p = port || '7088';
						const rtp = 'http://' + host + ':' + p + '/rtp/239.x.x.x:port';
						const udp = 'http://' + host + ':' + p + '/udp/239.x.x.x:port';
						const copyRow = (u) => E('span', { 'class': 'wbz-row' }, [
							E('code', {}, [ u ]),
							wb.btn({ icon: 'copy', cls: 'flat', title: t('Copy'), click: () => { wb.copyText(u); ctx.event(t('Copied to clipboard'), 'ok', null, 1800); } })
						]);
						const rows = [
							[ 'RTP Relay', copyRow(rtp) ],
							[ 'UDP Relay', copyRow(udp) ]
						];
						const pl = st?.msd?.playlist_url || st?.playlist_url;

						if (pl)
							rows.push([ 'Playlist', copyRow(pl) ]);
						urlKv.setRows(rows);
					};

					const load = async () => {
						const [ cfg, stRes ] = await Promise.all([
							uciRead('zte_msd'),
							iptvRpc.status().then(parseCmdOut).catch(() => ({ data: {} }))
						]);
						const s = uciFirst(cfg, [ 'main', 'msd', 'global' ]) || {};

						sid = s['.name'] || 'msd';
						secType = s['.type'] || 'msd';
						const port = s.port || s.listen_port || '7088';

						form.set({
							enabled: asFlag(s.enabled ?? '0'),
							bind_addr: s.bind_addr || s.listen || '0.0.0.0',
							port: String(port),
							source_if: s.source_if || s.upstream_ifname || s.ifname || '',
							threads: s.threads ?? '',
							ring_buffer_kb: s.ring_buffer_kb ?? '',
							precache_kb: s.precache_kb ?? '',
							rejoin_time: s.rejoin_time ?? ''
						}, true);
						updateUrls(port, stRes.data);
					};

					const saveApply = async () => {
						const v = form.get();

						await runAction(ctx, async () => {
							await data.commit('IPTV Unicast Relay', (tx) => {
								const map = data.get('uci:zte_msd') || {};
								const vals = {
									enabled: v.enabled ? '1' : '0', bind_addr: v.bind_addr || null, port: v.port || null,
									source_if: v.source_if || null, threads: v.threads || null,
									ring_buffer_kb: v.ring_buffer_kb || null, precache_kb: v.precache_kb || null, rejoin_time: v.rejoin_time || null
								};

								map[sid] ? tx.set('zte_msd', sid, vals) : tx.add('zte_msd', secType, sid, vals);
							});
							await ctl([ 'msd-apply' ]).catch(() => execCmd('/etc/init.d/zte-msd', [ 'restart' ]));
						}, 'Saved and applied');
						load();
					};

					const stopSvc = async () => {
						await runAction(ctx, () => ctl([ 'msd-stop' ]).catch(() => execCmd('/etc/init.d/zte-msd', [ 'stop' ])), 'Operation completed');
					};

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						toolbar([
							{ icon: 'check', text: 'Save & Apply', cls: 'accent', click: saveApply },
							{ icon: 'stop', text: 'Stop', icls: 'red', click: stopSvc },
							'|',
							{ icon: 'reload', text: 'Refresh', click: load }
						]),
						E('div', { 'class': 'wbz-scroll' }, [
							card('Playlist & Relay URLs', 'link', [ urlKv ]),
							card('Unicast Relay (msd)', 'iptv', [ form.el ])
						])
					]));
					load();

					return { refresh: load };
				}
			}
		]
	};
}

/* ============================================================================
 * 5. @zte-sqm — ZTE SQM (NPU Hardware Shaper & Autorate)
 * ========================================================================== */

function zteSqmDef() {
	const ctl = (args) => execCmd('/usr/sbin/sqm-npu-ctl', args);

	return {
		id: 'zte-sqm', title: 'ZTE SQM', icon: 'queues',
		pages: { 'admin/network/zte-sqm': '' },
		width: 960, height: 600, minW: 600, minH: 380,
		custom: true,
		tabs: [
			{
				id: 'overview', title: 'Overview & Queues',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const kpis = E('div', { 'class': 'wbz-kpis' });
					const dpiStrip = E('div', { 'class': 'wbz-strip', 'hidden': true });
					const qCols = [
						{ id: 'q', text: 'Queue', align: 'right' },
						{ id: 'name', text: 'Name / Priority' },
						{ id: 'rate', text: 'Weight / Rate', align: 'right' },
						{ id: 'pkts', text: 'Packets', align: 'right' },
						{ id: 'bytes', text: 'Bytes', align: 'right' },
						{ id: 'drop', text: 'Dropped', align: 'right' },
						{ id: 'drate', text: 'Drop Rate', align: 'right' }
					];
					const qTbl = makeTable({ key: 'z.sqm.queues', live: false }, ctx);

					const load = async () => {
						try {
							const r = await ctl([ 'status' ]);
							const d = r.json || {};
							const ar = d.autorate || {};
							const dpi = d.dpi || d.oaf || {};

							errBox.hidden = true;
							const active = asFlag(pick(d, [ 'running', 'active', 'enabled' ], false));

							kpis.replaceChildren(
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('Service') ]),
									E('div', { 'class': 'wbz-row' }, [ badge(active ? t('Running') : t('Stopped'), active ? 'ok' : 'muted') ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ pick(d, [ 'wan_ifname', 'iface' ], '') ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('Profile') ]),
									E('div', { 'class': 'wbz-kpi-v' }, [ String(pick(d, [ 'profile', 'mode' ], '—')) ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ t('Shaper Rate') + ': ' + (d.download ?? ar.dl_kbps ?? '—') + ' / ' + (d.upload ?? ar.ul_kbps ?? '—') + ' kbps' ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('Autorate RTT') ]),
									E('div', { 'class': 'wbz-kpi-v' }, [ ar.rtt_ms != null ? Number(ar.rtt_ms).toFixed(1) + ' ms' : (d.rtt_ms != null ? d.rtt_ms + ' ms' : '—') ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ ar.baseline_ms != null ? 'Base: ' + Number(ar.baseline_ms).toFixed(1) + ' ms  Δ: ' + Number(ar.delta_ms || 0).toFixed(1) + ' ms' : t(asFlag(ar.enabled) ? 'Autorate ON' : 'Autorate OFF') ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('Link Load') ]),
									E('div', { 'class': 'wbz-kpi-v' }, [ (ar.dl_load_pct ?? d.dl_load ?? '—') + '% / ' + (ar.ul_load_pct ?? d.ul_load ?? '—') + '%' ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ t('DPI Flows') + ': ' + fmt.num(dpi.classified_flows ?? dpi.flows ?? dpi.packets ?? 0) ])
								])
							);

							const queues = toArr(d, [ 'queues', 'hw_queues', 'shaper_queues' ]);

							qTbl.setRows(qCols, queues.map((q, i) => {
								const pkts = +(q.packets ?? q.pkts ?? 0), drop = +(q.dropped ?? q.drops ?? 0);
								const dr = pkts + drop > 0 ? (100 * drop / (pkts + drop)).toFixed(2) + ' %' : '0 %';

								return {
									id: 'q' + (q.id ?? q.queue ?? i),
									cls: drop > 0 && pkts > 0 && drop / (pkts + drop) > 0.05 ? 'warn' : '',
									v: {
										q: String(q.id ?? q.queue ?? i),
										name: { t: q.name || q.label || ('Queue ' + i), icon: 'queues', icls: 'cyan' },
										rate: q.rate_kbps ? q.rate_kbps + ' kbps' : (q.weight != null ? 'W=' + q.weight : (q.rate || '')),
										pkts: fmt.num(pkts),
										bytes: fmt.bytes(q.bytes || 0),
										drop: fmt.num(drop),
										drate: dr
									}
								};
							}));

							const dpiItems = Object.entries(dpi.categories || dpi.counters || {}).slice(0, 8);

							dpiStrip.hidden = !dpiItems.length;
							if (dpiItems.length)
								dpiStrip.replaceChildren(E('b', { 'class': 'wbz-muted' }, [ 'DPI:' ]), ...dpiItems.map(([ k, v ]) => E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ k + ':' ]), E('span', { 'class': 'v' }, [ fmt.num(typeof(v) == 'object' ? (v.packets || v.flows || 0) : v) ]) ])));
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const poller = createPoller(load, 3000, ctx, body);
					const autoSw = wb.toggle(t('Auto-refresh'), true, (on) => poller.set(on));

					poller.set(true);

					const act = (cmd) => async () => { await runAction(ctx, () => ctl([ cmd ]), 'Operation completed'); load(); };

					const bar = toolbar([
						{ icon: 'play', text: 'Start', icls: 'green', click: act('start') },
						{ icon: 'stop', text: 'Stop', icls: 'red', click: act('stop') },
						{ icon: 'check', text: 'Apply', cls: 'accent', click: act('apply') },
						{ icon: 'reset', text: 'Reset Stats', click: act('reset-stats') },
						'|',
						{ icon: 'reload', text: 'Refresh', click: load },
						autoSw,
						'>',
						origPageBtn('admin/network/zte-sqm', ctx)
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar, errBox,
						E('div', { 'style': 'padding:8px 10px;border-bottom:1px solid var(--border);flex:none' }, [ kpis ]),
						dpiStrip,
						E('div', { 'class': 'wbz-tblhost' }, [ qTbl.el ])
					]));
					load();

					return { refresh: load, show: () => { poller.setActive(true); load(); }, dispose: () => poller.stop() };
				}
			},
			{
				id: 'conns', title: 'Connections',
				render(body, ctx) {
					const cols = [
						{ id: 'path', text: 'Path' },
						{ id: 'proto', text: 'Protocol' },
						{ id: 'src', text: 'Source' },
						{ id: 'dst', text: 'Destination' },
						{ id: 'app', text: 'App / DPI' },
						{ id: 'q', text: 'Queue', align: 'right' },
						{ id: 'dscp', text: 'DSCP', align: 'right' },
						{ id: 'pkts', text: 'Packets', align: 'right' },
						{ id: 'bytes', text: 'Bytes', align: 'right' },
						{ id: 'rate', text: 'Rate', align: 'right' },
						{ id: 'lim', text: 'Limit', align: 'right' }
					];
					const table = makeTable({
						key: 'z.sqm.conns', live: false,
						quickFilter: [
							{ id: 'path', width: 95, value: '', items: [ { value: '', text: t('All') }, { value: 'HW', text: 'NPU HW' }, { value: 'DDR', text: 'DDR' }, { value: 'CPU', text: 'CPU' } ], match: (r, v) => String(r.path || '').toUpperCase().includes(v) },
							{ id: 'proto', width: 90, value: '', items: (rows) => [ { value: '', text: t('All') } ].concat([ ...new Set(rows.map((r) => r.proto).filter(Boolean)) ].sort().map((p) => ({ value: p, text: p }))), match: (r, v) => r.proto == v }
						]
					}, ctx);
					const selConn = () => table.selected()[0]?.raw || {};

					const load = async () => {
						const r = await runAction(ctx, () => ctl([ 'connections' ]));

						if (!r) return;
						const list = toArr(r.json, [ 'connections', 'flows', 'items', 'list' ]);

						table.setRows(cols, list.map((c, i) => {
							const path = String(c.path || c.offload || (c.hw ? 'HW' : c.ddr ? 'DDR' : 'CPU')).toUpperCase();
							const proto = String(c.proto || c.protocol || '').toUpperCase();
							const src = (c.src_ip || c.src || '') + (c.src_port || c.sport ? ':' + (c.src_port || c.sport) : '');
							const dst = (c.dst_ip || c.dst || '') + (c.dst_port || c.dport ? ':' + (c.dst_port || c.dport) : '');

							return {
								id: 'f' + i + '_' + src + '_' + dst, raw: c, path, proto,
								v: {
									path: { t: path, icon: 'cpu', icls: path.includes('HW') ? 'green' : path.includes('DDR') ? 'cyan' : 'fade' },
									proto,
									src, dst,
									app: c.app || c.dpi_app || c.category || '',
									q: c.queue ?? '',
									dscp: c.dscp ?? '',
									pkts: fmt.num(c.packets || c.pkts || 0),
									bytes: fmt.bytes(c.bytes || 0),
									rate: c.rate_bps != null ? fmt.bps(c.rate_bps) : (c.rate || ''),
									lim: c.limit_kbps ? c.limit_kbps + ' kbps' : (c.limit || '')
								}
							};
						}));
					};

					const bar = toolbar([
						{ icon: 'host', text: 'Limit Host', click: async () => {
							const c = selConn();
							const v = await formDialog({
								title: 'Limit Host', ok: 'Apply',
								values: { ip: c.src_ip || c.src || '', dl: '', ul: '' },
								fields: [ { id: 'ip', label: 'IP Address' }, { id: 'dl', label: 'Download', post: 'kbps' }, { id: 'ul', label: 'Upload', post: 'kbps' } ]
							});

							if (!v || !v.ip) return;
							await runAction(ctx, () => ctl([ 'host-limit', v.ip, v.dl || '0', v.ul || '0' ]), 'Operation completed');
							load();
						} },
						{ icon: 'queues', text: 'Limit App', click: async () => {
							const c = selConn();
							const v = await formDialog({
								title: 'Limit App', ok: 'Apply',
								values: { app: c.app || c.dpi_app || '', dl: '', ul: '' },
								fields: [ { id: 'app', label: 'App / DPI' }, { id: 'dl', label: 'Download', post: 'kbps' }, { id: 'ul', label: 'Upload', post: 'kbps' } ]
							});

							if (!v || !v.app) return;
							await runAction(ctx, () => ctl([ 'app-limit', v.app, v.dl || '0', v.ul || '0' ]), 'Operation completed');
							load();
						} },
						{ icon: 'conns', text: 'Limit Flow', click: async () => {
							const c = selConn();
							const v = await formDialog({
								title: 'Limit Flow', ok: 'Apply',
								values: { flow: c.flow_id || c.id || '', rate: '' },
								fields: [ { id: 'flow', label: 'Flow ID' }, { id: 'rate', label: 'Rate', post: 'kbps' } ]
							});

							if (!v || !v.flow) return;
							await runAction(ctx, () => ctl([ 'flow-limit', String(v.flow), v.rate || '0' ]), 'Operation completed');
							load();
						} },
						{ icon: 'clear', text: 'Clear Limits', click: async () => {
							await runAction(ctx, () => ctl([ 'host-limit', 'clear' ]).catch(() => ctl([ 'apply' ])), 'Operation completed');
							load();
						} },
						'|',
						{ icon: 'reload', text: 'Refresh', click: load }
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar, E('div', { 'class': 'wbz-tblhost' }, [ table.el ])
					]));
					load();

					return { refresh: load, show: load };
				}
			},
			{
				id: 'settings', title: 'Settings',
				render(body, ctx) {
					const devs = () => Object.keys(data.get('netdev') || {}).filter((n) => n != 'lo').sort();
					const form = makeForm([
						{ id: 'enabled', label: 'Enabled', type: 'check', def: false },
						{ id: 'wan_ifname', label: 'WAN Interface', type: 'combo', custom: true, items: devs },
						{ id: 'download', label: 'Download', post: 'kbps' },
						{ id: 'upload', label: 'Upload', post: 'kbps' },
						{ id: 'profile', label: 'Profile', type: 'combo', items: [
							{ value: 'balanced', text: 'Balanced' },
							{ value: 'gaming', text: 'Gaming' },
							{ value: 'streaming', text: 'Streaming' },
							{ value: 'bulk', text: 'Bulk' },
							{ value: 'custom', text: 'Custom' }
						] },
						{ id: 'autorate', label: 'Autorate', type: 'check', def: false },
						{ id: 'trust_dscp', label: 'Trust DSCP', type: 'check', def: true },
						{ id: 'oaf_db', label: 'OAF App DB', placeholder: '/etc/appfilter/feature.cfg' }
					]);
					let sid = 'wan';

					const load = async () => {
						const cfg = await uciRead('sqm-npu');
						const s = uciFirst(cfg, [ 'wan', 'main', 'global' ]) || {};

						sid = s['.name'] || 'wan';
						form.set({
							enabled: asFlag(s.enabled ?? '0'),
							wan_ifname: s.wan_ifname || s.interface || '',
							download: s.download ?? '',
							upload: s.upload ?? '',
							profile: s.profile || 'balanced',
							autorate: asFlag(s.autorate ?? '0'),
							trust_dscp: asFlag(s.trust_dscp ?? '1'),
							oaf_db: s.oaf_db || s.dpi_db || ''
						}, true);
					};

					const save = async () => {
						const v = form.get();

						await runAction(ctx, async () => {
							await data.commit('ZTE SQM', (tx) => {
								const map = data.get('uci:sqm-npu') || {};
								const vals = {
									enabled: v.enabled ? '1' : '0', wan_ifname: v.wan_ifname || null,
									download: v.download || null, upload: v.upload || null,
									profile: v.profile || null, autorate: v.autorate ? '1' : '0',
									trust_dscp: v.trust_dscp ? '1' : '0', oaf_db: v.oaf_db || null
								};

								map[sid] ? tx.set('sqm-npu', sid, vals) : tx.add('sqm-npu', 'queue', sid, vals);
							});
							await ctl([ 'apply' ]);
						}, 'Saved and applied');
						load();
					};

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						toolbar([
							{ icon: 'check', text: 'Save & Apply', cls: 'accent', click: save },
							{ icon: 'reload', text: 'Reload', click: load }
						]),
						E('div', { 'class': 'wbz-scroll' }, [ card('Settings', 'queues', [ form.el ]) ])
					]));
					load();

					return { refresh: load };
				}
			}
		]
	};
}

/* ============================================================================
 * 6. @zte-audit — NPU Traffic Audit
 * ========================================================================== */

const auditRpc = {
	status: rpcCall('zte.audit', 'status'),
	list: rpcCall('zte.audit', 'list', [ 'limit', 'offset' ]),
	clients: rpcCall('zte.audit', 'clients'),
	domains: rpcCall('zte.audit', 'domains', [ 'limit' ]),
	clear: rpcCall('zte.audit', 'clear'),
	reload: rpcCall('zte.audit', 'reload')
};

function zteAuditDef() {
	return {
		id: 'zte-audit', title: 'NPU Traffic Audit', icon: 'diag',
		pages: { 'admin/services/zte-audit': '' },
		width: 960, height: 600, minW: 600, minH: 380,
		custom: true,
		tabs: [
			{
				id: 'events', title: 'Live Events',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const strip = E('div', { 'class': 'wbz-strip' });
					const cols = [
						{ id: 'time', text: 'Time' },
						{ id: 'cli', text: 'Client' },
						{ id: 'mac', text: 'MAC', autohide: true },
						{ id: 'proto', text: 'Protocol' },
						{ id: 'act', text: 'Action' },
						{ id: 'dom', text: 'Domain / Target', max: 320 },
						{ id: 'dst', text: 'Destination' },
						{ id: 'cat', text: 'Category' },
						{ id: 'bytes', text: 'Bytes', align: 'right' }
					];
					const table = makeTable({
						key: 'z.audit.events', live: false,
						quickFilter: [
							{ id: 'proto', width: 95, value: '', items: (rows) => [ { value: '', text: t('All') } ].concat([ ...new Set(rows.map((r) => r.proto).filter(Boolean)) ].sort().map((p) => ({ value: p, text: p }))), match: (r, v) => r.proto == v },
							{ id: 'act', width: 95, value: '', items: (rows) => [ { value: '', text: t('All') } ].concat([ ...new Set(rows.map((r) => r.act).filter(Boolean)) ].sort().map((a) => ({ value: a, text: a }))), match: (r, v) => r.act == v }
						],
						onOpen: (r) => textDialog({ title: 'Audit Event', text: JSON.stringify(r.raw, null, 2) })
					}, ctx);

					const load = async () => {
						try {
							const [ stRes, evRes ] = await Promise.all([
								auditRpc.status().then(parseCmdOut).catch(() => ({ data: {} })),
								auditRpc.list(300, 0).then(parseCmdOut)
							]);
							const st = stRes.data || {};
							const evs = toArr(evRes.data, [ 'events', 'items', 'list', 'rows' ]);

							errBox.hidden = true;
							const run = asFlag(pick(st, [ 'running', 'enabled', 'active' ], true));

							strip.replaceChildren(
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('Service') + ':' ]), badge(run ? t('Running') : t('Stopped'), run ? 'ok' : 'muted') ]),
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('Events') + ':' ]), E('span', { 'class': 'v' }, [ fmt.num(st.total_events ?? evs.length) ]) ]),
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('Clients') + ':' ]), E('span', { 'class': 'v' }, [ fmt.num(st.clients ?? st.client_count ?? 0) ]) ])
							);

							table.setRows(cols, evs.map((e, i) => {
								const proto = String(e.proto || e.protocol || e.type || '').toUpperCase();
								const act = String(e.action || e.verdict || e.result || 'allow');
								const bad = /block|deny|drop|alert|reject/i.test(act);
								const ts = typeof(e.ts || e.time) == 'number' ? fmt.date((e.ts || e.time) > 1e12 ? (e.ts || e.time) : (e.ts || e.time) * 1000) : String(e.time || e.timestamp || '');

								return {
									id: 'ae' + (e.id ?? i), raw: e, proto, act,
									cls: bad ? 'bad' : '',
									v: {
										time: ts,
										cli: e.hostname || e.client_name || e.src_ip || e.ip || '',
										mac: e.mac || e.src_mac || '',
										proto,
										act: { t: act, icon: bad ? 'ban' : 'check', icls: bad ? 'red' : 'green' },
										dom: e.domain || e.host || e.sni || e.url || '',
										dst: (e.dst_ip || e.dst || '') + (e.dst_port || e.dport ? ':' + (e.dst_port || e.dport) : ''),
										cat: e.category || e.app || '',
										bytes: e.bytes != null ? fmt.bytes(e.bytes) : ''
									}
								};
							}));
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const poller = createPoller(load, 3000, ctx, body);
					const autoSw = wb.toggle(t('Auto-refresh'), true, (on) => poller.set(on));

					poller.set(true);

					const bar = toolbar([
						{ icon: 'reload', text: 'Refresh', click: load },
						{ icon: 'trash', text: 'Clear Logs', icls: 'red', click: async () => {
							if (!await confirmDialog('Clear Logs', t('Clear Logs') + '?', 'Clear', true)) return;
							await runAction(ctx, () => auditRpc.clear(), 'Operation completed');
							load();
						} },
						autoSw
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar, errBox, strip,
						E('div', { 'class': 'wbz-tblhost' }, [ table.el ])
					]));
					load();

					return { refresh: load, show: () => { poller.setActive(true); load(); }, dispose: () => poller.stop() };
				}
			},
			{
				id: 'clients', title: 'Clients',
				render(body, ctx) {
					const cols = [
						{ id: 'name', text: 'Hostname / Alias' },
						{ id: 'ip', text: 'IP' },
						{ id: 'mac', text: 'MAC' },
						{ id: 'os', text: 'OS / Device' },
						{ id: 'ev', text: 'Events', align: 'right' },
						{ id: 'dom', text: 'Domains', align: 'right' },
						{ id: 'bytes', text: 'Bytes', align: 'right' },
						{ id: 'last', text: 'Last Seen' }
					];
					const table = makeTable({ key: 'z.audit.clients', live: false }, ctx);
					const load = async () => {
						const r = await runAction(ctx, () => auditRpc.clients().then(parseCmdOut));

						if (!r) return;
						const list = toArr(r.data, [ 'clients', 'items', 'list' ]);

						table.setRows(cols, list.map((c, i) => ({
							id: c.mac || c.ip || ('ac' + i),
							v: {
								name: { t: c.hostname || c.alias || c.name || c.ip || '', icon: 'host', icls: 'cyan' },
								ip: c.ip || c.ipaddr || '',
								mac: c.mac || '',
								os: c.os || c.vendor || c.device || '',
								ev: fmt.num(c.events ?? c.event_count ?? 0),
								dom: fmt.num(c.domains ?? c.domain_count ?? 0),
								bytes: c.bytes != null ? fmt.bytes(c.bytes) : '',
								last: typeof(c.last_seen) == 'number' ? fmt.date(c.last_seen > 1e12 ? c.last_seen : c.last_seen * 1000) : (c.last_seen || '')
							}
						})));
					};

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						toolbar([ { icon: 'reload', text: 'Refresh', click: load } ]),
						E('div', { 'class': 'wbz-tblhost' }, [ table.el ])
					]));
					load();

					return { refresh: load, show: load };
				}
			},
			{
				id: 'domains', title: 'Top Domains',
				render(body, ctx) {
					const cols = [
						{ id: 'rank', text: '#', align: 'right' },
						{ id: 'dom', text: 'Domain', max: 360 },
						{ id: 'cat', text: 'Category' },
						{ id: 'hits', text: 'Hits', align: 'right' },
						{ id: 'cli', text: 'Clients', align: 'right' },
						{ id: 'bytes', text: 'Bytes', align: 'right' },
						{ id: 'last', text: 'Last Seen' }
					];
					const table = makeTable({ key: 'z.audit.domains', live: false }, ctx);
					const load = async () => {
						const r = await runAction(ctx, () => auditRpc.domains(200).then(parseCmdOut));

						if (!r) return;
						const list = toArr(r.data, [ 'domains', 'items', 'list' ]);

						table.setRows(cols, list.map((d, i) => ({
							id: (d.domain || 'd') + '_' + i,
							v: {
								rank: String(i + 1),
								dom: { t: d.domain || d.host || '', icon: 'globe', icls: 'cyan' },
								cat: d.category || d.app || '',
								hits: fmt.num(d.hits ?? d.count ?? 0),
								cli: fmt.num(d.clients ?? d.client_count ?? 0),
								bytes: d.bytes != null ? fmt.bytes(d.bytes) : '',
								last: typeof(d.last_seen) == 'number' ? fmt.date(d.last_seen > 1e12 ? d.last_seen : d.last_seen * 1000) : (d.last_seen || '')
							}
						})));
					};

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						toolbar([ { icon: 'reload', text: 'Refresh', click: load } ]),
						E('div', { 'class': 'wbz-tblhost' }, [ table.el ])
					]));
					load();

					return { refresh: load, show: load };
				}
			},
			{
				id: 'settings', title: 'Settings',
				render(body, ctx) {
					const form = makeForm([
						{ id: 'enabled', label: 'Enabled', type: 'check', def: true },
						{ id: 'max_events', label: 'Max Events', def: '5000' },
						{ id: 'retention_hours', label: 'Retention', post: 'h' },
						{ id: 'log_dns', label: 'Audit DNS', type: 'check', def: true },
						{ id: 'log_http', label: 'Audit HTTP', type: 'check', def: true },
						{ id: 'log_tls_sni', label: 'Audit TLS SNI', type: 'check', def: true },
						{ id: 'log_quic', label: 'Audit QUIC', type: 'check', def: true },
						{ id: 'ignore_lan', label: 'Ignore LAN-to-LAN', type: 'check', def: true },
						{ id: 'exclude_ips', label: 'Exclude IPs', placeholder: '192.168.1.10 192.168.1.20' }
					]);
					let sid = 'global';

					const load = async () => {
						const cfg = await uciRead('zte_audit');
						const s = uciFirst(cfg, [ 'global', 'main' ]) || {};

						sid = s['.name'] || 'global';
						form.set({
							enabled: asFlag(s.enabled ?? '1'),
							max_events: s.max_events ?? '5000',
							retention_hours: s.retention_hours ?? s.retention_days ?? '',
							log_dns: asFlag(s.log_dns ?? '1'),
							log_http: asFlag(s.log_http ?? '1'),
							log_tls_sni: asFlag(s.log_tls_sni ?? '1'),
							log_quic: asFlag(s.log_quic ?? '1'),
							ignore_lan: asFlag(s.ignore_lan ?? '1'),
							exclude_ips: Array.isArray(s.exclude_ips) ? s.exclude_ips.join(' ') : (s.exclude_ips || '')
						}, true);
					};

					const save = async () => {
						const v = form.get();

						await runAction(ctx, async () => {
							await data.commit('NPU Traffic Audit', (tx) => {
								const map = data.get('uci:zte_audit') || {};
								const vals = {
									enabled: v.enabled ? '1' : '0', max_events: v.max_events || null,
									retention_hours: v.retention_hours || null, log_dns: v.log_dns ? '1' : '0',
									log_http: v.log_http ? '1' : '0', log_tls_sni: v.log_tls_sni ? '1' : '0',
									log_quic: v.log_quic ? '1' : '0', ignore_lan: v.ignore_lan ? '1' : '0',
									exclude_ips: v.exclude_ips || null
								};

								map[sid] ? tx.set('zte_audit', sid, vals) : tx.add('zte_audit', 'global', sid, vals);
							});
							await auditRpc.reload().catch(() => {});
							await execCmd('/etc/init.d/zte-audit', [ 'reload' ]).catch(() => {});
						}, 'Saved and applied');
						load();
					};

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						toolbar([
							{ icon: 'check', text: 'Save & Apply', cls: 'accent', click: save },
							{ icon: 'reload', text: 'Reload', click: load }
						]),
						E('div', { 'class': 'wbz-scroll' }, [ card('Settings', 'diag', [ form.el ]) ])
					]));
					load();

					return { refresh: load };
				}
			}
		]
	};
}

/* ============================================================================
 * 7. @zte-fwslot — Firmware Slots
 * ========================================================================== */

const fwslotRpc = {
	info: rpcCall('luci.zte-fwslot', 'info'),
	switch: rpcCall('luci.zte-fwslot', 'switch', [ 'slot', 'reboot' ])
};

function zteFwslotDef() {
	return {
		id: 'zte-fwslot', title: 'Firmware Slots', icon: 'partition',
		pages: { 'admin/system/zte-fwslot': '' },
		width: 820, height: 420, minW: 520, minH: 300,
		custom: true,
		tabs: [
			{
				id: 'slots', title: 'Slots',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const strip = E('div', { 'class': 'wbz-strip' });
					const cols = [
						{ id: 'slot', text: 'Slot' },
						{ id: 'act', text: 'Active' },
						{ id: 'next', text: 'Next Boot' },
						{ id: 'mtd', text: 'MTD' },
						{ id: 'val', text: 'Valid' },
						{ id: 'ver', text: 'Version' },
						{ id: 'bld', text: 'Build' },
						{ id: 'prod', text: 'Product' },
						{ id: 'sn', text: 'Serial' }
					];
					let curInfo = {};

					const doSwitch = async (reboot) => {
						const sel = table.selected()[0]?.raw;
						const activeSlot = curInfo.active_slot ?? curInfo.active ?? 0;
						const target = sel ? (sel.slot ?? sel.index) : (activeSlot == 0 ? 1 : 0);
						const msg = (reboot ? t('Switch & Reboot') : t('Switch Slot')) + ' -> ' + t('Slot') + ' ' + target + '?';

						if (!await confirmDialog('Firmware Slots', msg, reboot ? 'Switch & Reboot' : 'Switch Slot', reboot))
							return;

						await runAction(ctx, () => fwslotRpc.switch(target, reboot ? 1 : 0).then(parseCmdOut), 'Operation completed');
						if (!reboot)
							load();
					};

					const table = makeTable({ key: 'z.fwslot', live: false, onOpen: () => doSwitch(false) }, ctx);

					const load = async () => {
						try {
							const d = curInfo = parseCmdOut(await fwslotRpc.info()).data || {};
							const slots = toArr(d, [ 'slots', 'items', 'list' ]);

							errBox.hidden = true;
							strip.replaceChildren(
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('Active Slot') + ':' ]), badge(t('Slot') + ' ' + (d.active_slot ?? d.active ?? '0'), 'ok') ]),
								E('span', { 'class': 'wbz-strip-it' }, [ E('span', { 'class': 'k' }, [ t('Next Boot') + ':' ]), badge(t('Slot') + ' ' + (d.next_slot ?? d.next_boot ?? d.active_slot ?? '0'), d.next_slot != null && d.next_slot != d.active_slot ? 'warn' : 'info') ])
							);

							table.setRows(cols, slots.map((s, i) => {
								const idx = s.slot ?? s.index ?? i;
								const isAct = asFlag(s.active ?? (d.active_slot === idx));
								const isNext = asFlag(s.next_boot ?? s.next ?? (d.next_slot === idx));
								const valid = asFlag(s.valid ?? true);

								return {
									id: 'slot' + idx, raw: Object.assign({ slot: idx }, s),
									cls: !valid ? 'bad' : '',
									v: {
										slot: { t: t('Slot') + ' ' + idx, icon: 'partition', icls: isAct ? 'green' : valid ? 'cyan' : 'red' },
										act: isAct ? t('Active') : '',
										next: isNext ? t('Next Boot') : '',
										mtd: s.mtd || s.partition || '',
										val: t(valid ? 'Valid' : 'Invalid'),
										ver: s.version || s.fw_version || '',
										bld: s.build || s.build_date || s.build_time || '',
										prod: s.product || s.model || '',
										sn: s.serial || s.sn || ''
									}
								};
							}));
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const bar = toolbar([
						{ icon: 'partition', text: 'Switch Slot', cls: 'accent', click: () => doSwitch(false) },
						{ icon: 'reboot', text: 'Switch & Reboot', icls: 'red', click: () => doSwitch(true) },
						'|',
						{ icon: 'reload', text: 'Refresh', click: load }
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar, errBox, strip,
						E('div', { 'class': 'wbz-tblhost' }, [ table.el ])
					]));
					load();

					return { refresh: load, show: load };
				}
			}
		]
	};
}

/* ============================================================================
 * 8. @fwupdate — Firmware Update
 * ========================================================================== */

const fwupRpc = {
	status: rpcCall('luci.fwupdate', 'status'),
	check: rpcCall('luci.fwupdate', 'check'),
	download: rpcCall('luci.fwupdate', 'download'),
	cancel: rpcCall('luci.fwupdate', 'cancel'),
	upgrade: rpcCall('luci.fwupdate', 'upgrade', [ 'keep' ]),
	ignore: rpcCall('luci.fwupdate', 'ignore')
};

function fwupdateDef() {
	return {
		id: 'fwupdate', title: 'Firmware Update', icon: 'upgrade',
		pages: { 'admin/system/fwupdate': '' },
		width: 820, height: 560, minW: 540, minH: 360,
		custom: true,
		tabs: [
			{
				id: 'update', title: 'Update',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const curKv = kvGrid();
					const relKv = kvGrid();
					const stateBox = E('div', { 'class': 'wbz-row' });
					const progFill = E('i', { 'style': 'width:0%' });
					const progTxt = E('div', { 'class': 'wbz-row', 'style': 'justify-content:space-between' });
					const progCard = card('Download Progress', 'down', [ progTxt, E('div', { 'class': 'wbz-prog' }, [ progFill ]) ]);
					const notesPre = E('pre', { 'class': 'wbz-pre wrap' }, [ t('No data') ]);
					let keepSettings = true;
					const keepSw = wb.toggle(t('Keep Settings'), true, (on) => { keepSettings = on; });

					const dlBtn = wb.btn({ icon: 'down', text: t('Download'), cls: 'flat', click: async () => { await runAction(ctx, () => fwupRpc.download().then(parseCmdOut), 'Operation completed'); poller.set(true); load(); } });
					const cancelBtn = wb.btn({ icon: 'stop', text: t('Cancel'), cls: 'flat', click: async () => { await runAction(ctx, () => fwupRpc.cancel().then(parseCmdOut), 'Operation completed'); load(); } });
					const flashBtn = wb.btn({ icon: 'upgrade', text: t('Flash Upgrade'), cls: 'red', click: async () => {
						const msg = t('Flash Upgrade') + ' (' + t('Keep Settings') + ': ' + t(keepSettings ? 'ON' : 'OFF') + ')?';

						if (!await confirmDialog('Firmware Update', msg, 'Flash Upgrade', true)) return;
						await runAction(ctx, () => fwupRpc.upgrade(keepSettings ? 1 : 0).then(parseCmdOut), 'Operation completed');
					} });
					const ignBtn = wb.btn({ icon: 'ban', text: t('Ignore'), cls: 'flat', click: async () => { await runAction(ctx, () => fwupRpc.ignore().then(parseCmdOut), 'Operation completed'); load(); } });

					const load = async () => {
						try {
							const d = parseCmdOut(await fwupRpc.status()).data || {};
							const board = data.get('board') || {};

							errBox.hidden = true;
							const st = String(d.state || d.status || 'idle').toLowerCase();
							const busy = /check|download|verify|flash|upgrad/.test(st);
							const hasUp = asFlag(d.available ?? d.update_available) || /available|ready|downloaded/.test(st);
							const ready = /ready|downloaded|verified/.test(st) || asFlag(d.downloaded);

							const tone = /err|fail/.test(st) ? 'err' : ready ? 'ok' : busy || hasUp ? 'warn' : 'info';

							stateBox.replaceChildren(badge(d.state_text || d.state || d.status || t('Idle'), tone, true));

							curKv.setRows([
								[ 'Version', pick(d, [ 'current_version', 'current.version' ], board.release?.version || '—') ],
								[ 'Board', pick(d, [ 'board', 'target', 'current.board' ], board.model || '—') ],
								[ 'Build', pick(d, [ 'current_build', 'current.build' ], board.release?.revision || '—') ],
								[ 'Kernel', board.kernel || '—' ]
							]);

							const rel = d.latest || d.release || d;

							relKv.setRows([
								[ 'Version', pick(rel, [ 'latest_version', 'version', 'tag' ], '—') ],
								[ 'Size', rel.size || d.image_size || d.total_bytes ? fmt.bytes(+(rel.size || d.image_size || d.total_bytes)) : '—' ],
								[ 'SHA256', pick(rel, [ 'sha256', 'checksum' ], '—') ],
								[ 'Published', pick(rel, [ 'published_at', 'date', 'build_date' ], '—') ]
							]);

							const pct = +(d.progress ?? d.percent ?? (d.total_bytes > 0 ? Math.round(100 * (d.downloaded_bytes || 0) / d.total_bytes) : (ready ? 100 : 0)));

							progCard.hidden = !busy && !ready && !pct;
							progFill.style.width = wb.clamp(pct, 0, 100) + '%';
							progFill.className = /err|fail/.test(st) ? 'err' : ready ? 'ok' : '';
							progTxt.replaceChildren(
								E('span', { 'class': 'wbz-mono' }, [ pct + '%' + (d.downloaded_bytes ? ' (' + fmt.bytes(d.downloaded_bytes) + (d.total_bytes ? ' / ' + fmt.bytes(d.total_bytes) : '') + ')' : '') ]),
								E('span', { 'class': 'wbz-muted' }, [ d.speed ? fmt.bytes(d.speed) + '/s' : (d.message || '') ])
							);

							notesPre.textContent = pick(rel, [ 'release_notes', 'notes', 'changelog', 'body' ], t('No data'));

							dlBtn.disabled = !hasUp || busy;
							cancelBtn.disabled = !busy;
							flashBtn.disabled = !ready;
							ignBtn.disabled = !hasUp;
							poller.set(busy);
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const poller = createPoller(load, 1500, ctx, body);

					const bar = toolbar([
						{ icon: 'reload', text: 'Check Now', cls: 'accent', click: async () => { await runAction(ctx, () => fwupRpc.check().then(parseCmdOut)); poller.set(true); load(); } },
						dlBtn, cancelBtn, '|', keepSw, flashBtn, ignBtn, '>',
						{ icon: 'reload', text: 'Refresh', click: load }
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar,
						E('div', { 'class': 'wbz-scroll' }, [
							errBox,
							E('div', { 'class': 'wbz-kpis' }, [
								card('Current Firmware', 'router', [ curKv ]),
								card('Available Release', 'upgrade', [ relKv ], stateBox)
							]),
							progCard,
							card('Release Notes', 'file', [ notesPre ])
						])
					]));
					load();

					return { refresh: load, show: load, dispose: () => poller.stop() };
				}
			},
			{
				id: 'settings', title: 'Settings',
				render(body, ctx) {
					const form = makeForm([
						{ id: 'enabled', label: 'Auto Check', type: 'check', def: true },
						{ id: 'channel', label: 'Channel', type: 'combo', items: [
							{ value: 'stable', text: 'Stable' },
							{ value: 'beta', text: 'Beta' },
							{ value: 'snapshot', text: 'Snapshot' }
						] },
						{ id: 'repo', label: 'Repository / URL', placeholder: 'owner/repo or https://...' },
						{ id: 'mirror', label: 'Mirror URL', placeholder: 'https://...' },
						{ id: 'proxy', label: 'HTTP Proxy', placeholder: 'http://127.0.0.1:7890' },
						{ id: 'check_interval', label: 'Check Interval', post: 'h' },
						{ id: 'keep_config', label: 'Keep Settings', type: 'check', def: true }
					]);
					let sid = 'main', secType = 'fwupdate';

					const load = async () => {
						const cfg = await uciRead('fwupdate');
						const s = uciFirst(cfg, [ 'main', 'config', 'global' ]) || {};

						sid = s['.name'] || 'main';
						secType = s['.type'] || 'fwupdate';
						form.set({
							enabled: asFlag(s.enabled ?? s.auto_check ?? '1'),
							channel: s.channel || 'stable',
							repo: s.repo || s.repo_url || s.github_repo || '',
							mirror: s.mirror || s.mirror_url || '',
							proxy: s.proxy || s.http_proxy || '',
							check_interval: s.check_interval ?? '24',
							keep_config: asFlag(s.keep_config ?? '1')
						}, true);
					};

					const save = async () => {
						const v = form.get();

						await runAction(ctx, () => data.commit('Firmware Update', (tx) => {
							const map = data.get('uci:fwupdate') || {};
							const vals = {
								enabled: v.enabled ? '1' : '0', channel: v.channel || null,
								repo: v.repo || null, mirror: v.mirror || null, proxy: v.proxy || null,
								check_interval: v.check_interval || null, keep_config: v.keep_config ? '1' : '0'
							};

							map[sid] ? tx.set('fwupdate', sid, vals) : tx.add('fwupdate', secType, sid, vals);
						}), 'Saved and applied');
						load();
					};

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						toolbar([
							{ icon: 'check', text: 'Save & Apply', cls: 'accent', click: save },
							{ icon: 'reload', text: 'Reload', click: load }
						]),
						E('div', { 'class': 'wbz-scroll' }, [ card('Settings', 'upgrade', [ form.el ]) ])
					]));
					load();

					return { refresh: load };
				}
			}
		]
	};
}

/* ============================================================================
 * 9. @lumen — Lumen (DDNS, ACME SSL, Reverse Proxy, Port Forwarding)
 * ========================================================================== */

const lumenRpc = {
	status: rpcCall('luci.lumen', 'status'),
	action: rpcCall('luci.lumen', 'action', [ 'action' ]),
	ddns_sync: rpcCall('luci.lumen', 'ddns_sync', [ 'name' ]),
	acme_issue_start: rpcCall('luci.lumen', 'acme_issue_start', [ 'name' ]),
	acme_job_status: rpcCall('luci.lumen', 'acme_job_status', [ 'job_id' ]),
	logs: rpcCall('luci.lumen', 'logs', [ 'lines' ])
};

function lumenDef() {
	let statusCache = {};

	const uciCrudTab = (cfgType, label, cols, mapRow, dialogFields, extraBtns) => ({
		render(body, ctx) {
			const table = makeTable({ key: 'z.lumen.' + cfgType, live: false, onOpen: (r) => openEdit(r.raw) }, ctx);
			const selRow = () => table.selected()[0]?.raw;

			const load = async () => {
				const [ cfg, stRes ] = await Promise.all([
					uciRead('lumen'),
					lumenRpc.status().then(parseCmdOut).catch(() => ({ data: statusCache }))
				]);

				statusCache = stRes.data || statusCache;
				const list = uciList(cfg, cfgType);

				table.setRows(cols, list.map((s) => mapRow(s, statusCache)));
			};

			const openEdit = async (sec) => {
				const init = {};

				dialogFields.forEach((f) => {
					const raw = sec?.[f.id];

					init[f.id] = f.type == 'check' ? asFlag(raw ?? f.def) : (Array.isArray(raw) ? raw.join(' ') : (raw ?? f.def ?? ''));
				});
				const v = await formDialog({ title: t(sec ? 'Edit' : 'Add') + ' ' + t(label), ok: 'Save & Apply', values: init, fields: dialogFields });

				if (!v) return;
				await runAction(ctx, () => data.commit(t('Lumen') + ' ' + t(label), (tx) => {
					const out = {};

					dialogFields.forEach((f) => {
						out[f.id] = f.type == 'check' ? (v[f.id] ? '1' : '0') : (v[f.id] || null);
					});
					sec ? tx.set('lumen', sec['.name'], out) : tx.add('lumen', cfgType, null, out);
				}), 'Saved and applied');
				load();
			};

			const removeSel = async () => {
				const rows = table.selected();

				if (!rows.length) return ctx.event(t('Select an item first'), 'warn');
				if (!await confirmDialog('Remove', rows.map((r) => r.name || r.id).join(', ') + '?', 'Remove', true)) return;
				await runAction(ctx, () => data.commit(t('Remove') + ' ' + t('Lumen') + ' ' + t(label), (tx) => rows.forEach((r) => tx.del('lumen', r.id))), 'Operation completed');
				load();
			};

			const extras = extraBtns ? extraBtns(ctx, selRow, load) : [];
			const bar = toolbar([
				{ icon: 'add', text: 'Add', cls: 'accent', click: () => openEdit(null) },
				{ icon: 'edit', text: 'Edit', click: () => { const s = selRow(); s ? openEdit(s) : ctx.event(t('Select an item first'), 'warn'); } },
				{ icon: 'trash', text: 'Remove', icls: 'red', click: removeSel },
				...(extras.length ? [ '|' ].concat(extras) : []),
				'|',
				{ icon: 'reload', text: 'Refresh', click: load }
			]);

			const topArea = E('div', { 'style': 'display:contents' });

			body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
				bar, topArea, E('div', { 'class': 'wbz-tblhost' }, [ table.el ])
			]));
			if (extras.banner)
				topArea.appendChild(extras.banner);
			load();

			return { refresh: load, show: load };
		}
	});

	return {
		id: 'lumen', title: 'Lumen', icon: 'cert',
		pages: { 'admin/services/lumen': '' },
		width: 960, height: 600, minW: 600, minH: 380,
		custom: true,
		tabs: [
			{
				id: 'overview', title: 'Overview & Logs',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const kpis = E('div', { 'class': 'wbz-kpis' });
					const logPre = E('pre', { 'class': 'wbz-pre' }, [ t('Loading...') ]);

					const load = async () => {
						try {
							const [ stRes, lgRes ] = await Promise.all([
								lumenRpc.status().then(parseCmdOut),
								lumenRpc.logs(200).then(parseCmdOut).catch(() => ({ text: '' }))
							]);
							const d = statusCache = stRes.data || {};
							const run = asFlag(pick(d, [ 'running', 'active', 'enabled' ], false));

							errBox.hidden = true;
							kpis.replaceChildren(
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('Service') ]),
									E('div', { 'class': 'wbz-row' }, [ badge(run ? t('Running') : t('Stopped'), run ? 'ok' : 'muted') ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ d.version ? 'v' + d.version : '' ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('WAN IPv4') ]),
									E('div', { 'class': 'wbz-kpi-v' }, [ pick(d, [ 'wan_ipv4', 'ipv4', 'wan.ipv4' ], '—') ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('WAN IPv6') ]),
									E('div', { 'class': 'wbz-kpi-v' }, [ pick(d, [ 'wan_ipv6', 'ipv6', 'wan.ipv6' ], '—') ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('DDNS') + ' / ' + t('SSL Certificates') ]),
									E('div', { 'class': 'wbz-kpi-v' }, [ (d.ddns_count ?? toArr(d.ddns).length) + ' / ' + (d.cert_count ?? toArr(d.certs).length) ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ t('Reverse Proxy') + ': ' + (d.proxy_count ?? 0) + '  ' + t('Port Forwarding') + ': ' + (d.portfwd_count ?? 0) ])
								])
							);

							const logTxt = typeof(lgRes.data) == 'string' ? lgRes.data : (lgRes.data?.logs || lgRes.data?.log || lgRes.text || '');

							logPre.textContent = Array.isArray(logTxt) ? logTxt.join('\n') : (logTxt || t('No data'));
							logPre.scrollTop = logPre.scrollHeight;
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const act = (a) => async () => { await runAction(ctx, () => lumenRpc.action(a).then(parseCmdOut), 'Operation completed'); load(); };
					const poller = createPoller(load, 5000, ctx, body);
					const autoSw = wb.toggle(t('Auto-refresh'), false, (on) => poller.set(on));

					const bar = toolbar([
						{ icon: 'play', text: 'Start', icls: 'green', click: act('start') },
						{ icon: 'reload', text: 'Restart', click: act('restart') },
						{ icon: 'stop', text: 'Stop', icls: 'red', click: act('stop') },
						'|',
						{ icon: 'reload', text: 'Refresh', click: load },
						{ icon: 'copy', text: 'Copy', click: () => { wb.copyText(logPre.textContent); ctx.event(t('Copied to clipboard'), 'ok', null, 1800); } },
						autoSw,
						'>',
						origPageBtn('admin/services/lumen', ctx)
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar, errBox,
						E('div', { 'style': 'padding:8px 10px;border-bottom:1px solid var(--border);flex:none' }, [ kpis ]),
						E('div', { 'style': 'flex:1 1 0;min-height:0;display:flex;padding:8px 10px' }, [ logPre ])
					]));
					load();

					return { refresh: load, show: load, dispose: () => poller.stop() };
				}
			},
			Object.assign({ id: 'ddns', title: 'DDNS' }, uciCrudTab(
				'ddns', 'DDNS',
				[
					{ id: 'name', text: 'Name' },
					{ id: 'en', text: 'Enabled' },
					{ id: 'prov', text: 'Provider' },
					{ id: 'dom', text: 'Domain' },
					{ id: 'ipm', text: 'IP Mode' },
					{ id: 'ip', text: 'Last IP' },
					{ id: 'st', text: 'Status' }
				],
				(s, st) => {
					const on = asFlag(s.enabled ?? '1');
					const rt = (st.ddns && !Array.isArray(st.ddns) ? st.ddns[s['.name']] : toArr(st.ddns).find((x) => x.name == s['.name'] || x.domain == s.domain)) || {};

					return {
						id: s['.name'], name: s.name || s.domain || s['.name'], raw: s, disabled: !on,
						v: {
							name: { t: s.name || s['.name'], icon: 'ddns', icls: on ? 'green' : 'fade' },
							en: t(on ? 'Yes' : 'No'),
							prov: s.provider || s.dns_provider || '',
							dom: s.domain || s.domains || '',
							ipm: s.ip_version || s.ip_mode || s.family || 'ipv4',
							ip: rt.last_ip || rt.ip || '',
							st: rt.status || rt.state || ''
						}
					};
				},
				[
					{ id: 'enabled', label: 'Enabled', type: 'check', def: true },
					{ id: 'name', label: 'Name' },
					{ id: 'provider', label: 'Provider', type: 'combo', custom: true, items: [ 'cloudflare', 'alidns', 'dnspod', 'duckdns', 'dynv6', 'porkbun', 'custom' ] },
					{ id: 'domain', label: 'Domain' },
					{ id: 'ip_version', label: 'IP Mode', type: 'combo', items: [
						{ value: 'ipv4', text: 'IPv4' },
						{ value: 'ipv6', text: 'IPv6' },
						{ value: 'dual', text: 'Dual Stack' }
					] },
					{ id: 'api_token', label: 'API Token / Key', type: 'secret' },
					{ id: 'api_secret', label: 'API Secret', type: 'secret' },
					{ id: 'interval', label: 'Interval', post: 's', def: '300' }
				],
				(ctx, selRow, load) => [
					{ icon: 'reload', text: 'Sync Now', click: async () => {
						const s = selRow();

						await runAction(ctx, () => lumenRpc.ddns_sync(s ? s['.name'] : '').then(parseCmdOut), 'Operation completed');
						load();
					} }
				]
			)),
			Object.assign({ id: 'cert', title: 'SSL Certificates' }, uciCrudTab(
				'cert', 'SSL Certificate',
				[
					{ id: 'name', text: 'Name' },
					{ id: 'en', text: 'Enabled' },
					{ id: 'dom', text: 'Domains' },
					{ id: 'chal', text: 'Challenge' },
					{ id: 'ca', text: 'Issuer' },
					{ id: 'days', text: 'Days Left', align: 'right' },
					{ id: 'st', text: 'Status' }
				],
				(s, st) => {
					const on = asFlag(s.enabled ?? '1');
					const rt = (st.certs && !Array.isArray(st.certs) ? st.certs[s['.name']] : toArr(st.certs).find((x) => x.name == s['.name'])) || {};
					const days = rt.days_left ?? rt.remaining_days;

					return {
						id: s['.name'], name: s.name || s['.name'], raw: s, disabled: !on,
						cls: days != null && days <= 7 ? 'bad' : days != null && days <= 30 ? 'warn' : '',
						v: {
							name: { t: s.name || s['.name'], icon: 'cert', icls: days != null && days <= 7 ? 'red' : days != null && days <= 30 ? 'orange' : on ? 'green' : 'fade' },
							en: t(on ? 'Yes' : 'No'),
							dom: Array.isArray(s.domains) ? s.domains.join(', ') : (s.domains || s.domain || ''),
							chal: s.dns_provider || s.challenge || 'dns',
							ca: rt.issuer || s.ca || 'letsencrypt',
							days: days != null ? days + ' d' : '',
							st: rt.status || rt.state || ''
						}
					};
				},
				[
					{ id: 'enabled', label: 'Enabled', type: 'check', def: true },
					{ id: 'name', label: 'Name' },
					{ id: 'domains', label: 'Domains', placeholder: 'example.com *.example.com' },
					{ id: 'ca', label: 'Issuer', type: 'combo', items: [
						{ value: 'letsencrypt', text: "Let's Encrypt" },
						{ value: 'zerossl', text: 'ZeroSSL' },
						{ value: 'buypass', text: 'Buypass' },
						{ value: 'google', text: 'Google Trust Services' }
					] },
					{ id: 'challenge', label: 'Challenge', type: 'combo', items: [
						{ value: 'dns', text: 'DNS-01' },
						{ value: 'http', text: 'HTTP-01' }
					] },
					{ id: 'dns_provider', label: 'DNS Provider', type: 'combo', custom: true, items: [ 'cloudflare', 'alidns', 'dnspod', 'porkbun', 'godaddy' ] },
					{ id: 'api_token', label: 'API Token / Key', type: 'secret' },
					{ id: 'api_secret', label: 'API Secret', type: 'secret' },
					{ id: 'email', label: 'Email' },
					{ id: 'key_type', label: 'Key Type', type: 'combo', items: [
						{ value: 'ec256', text: 'ECDSA P-256' },
						{ value: 'ec384', text: 'ECDSA P-384' },
						{ value: 'rsa2048', text: 'RSA 2048' },
						{ value: 'rsa4096', text: 'RSA 4096' }
					] }
				],
				(ctx, selRow, load) => {
					const jobBar = E('div', { 'class': 'wbz-strip', 'hidden': true });
					let jobTimer = null;

					ctx.onDispose(() => clearTimeout(jobTimer));
					const btns = [
						{ icon: 'cert', text: 'Issue / Renew', click: async () => {
							const s = selRow();

							if (!s) return ctx.event(t('Select a certificate first'), 'warn');
							const r = await runAction(ctx, () => lumenRpc.acme_issue_start(s['.name']).then(parseCmdOut));

							if (!r) return;
							const jobId = r.data?.job_id || r.data?.id || s['.name'];

							jobBar.hidden = false;
							jobBar.replaceChildren(badge('ACME: ' + s['.name'] + '...', 'warn'));

							const poll = async () => {
								try {
									const jr = parseCmdOut(await lumenRpc.acme_job_status(jobId)).data || {};
									const done = asFlag(jr.done) || /done|ok|success|fail|err/i.test(String(jr.status || jr.state || ''));
									const ok = /ok|success|done/i.test(String(jr.status || jr.state || '')) && !jr.error;

									jobBar.replaceChildren(badge('ACME: ' + (jr.status || jr.state || t('Running')), done ? (ok ? 'ok' : 'err') : 'warn'), E('span', { 'class': 'wbz-muted' }, [ jr.message || jr.error || '' ]));
									if (done) {
										load();
										ctx.event('ACME: ' + (jr.message || jr.status || t('Done')), ok ? 'ok' : 'bad');

										return;
									}
								}
								catch (e) { return; }

								jobTimer = setTimeout(poll, 2000);
							};

							poll();
						} }
					];

					btns.banner = jobBar;

					return btns;
				}
			)),
			Object.assign({ id: 'proxy', title: 'Reverse Proxy' }, uciCrudTab(
				'proxy', 'Reverse Proxy',
				[
					{ id: 'name', text: 'Name' },
					{ id: 'en', text: 'Enabled' },
					{ id: 'port', text: 'Listen Port', align: 'right' },
					{ id: 'host', text: 'Domain' },
					{ id: 'back', text: 'Backend URL' },
					{ id: 'tls', text: 'TLS / Cert' }
				],
				(s) => {
					const on = asFlag(s.enabled ?? '1');

					return {
						id: s['.name'], name: s.name || s['.name'], raw: s, disabled: !on,
						v: {
							name: { t: s.name || s['.name'], icon: 'globe', icls: on ? 'cyan' : 'fade' },
							en: t(on ? 'Yes' : 'No'),
							port: s.listen_port || s.port || '',
							host: s.domain || s.host || s.server_name || '',
							back: s.backend || s.target || s.upstream || '',
							tls: s.cert || (asFlag(s.tls) ? 'TLS' : 'HTTP')
						}
					};
				},
				[
					{ id: 'enabled', label: 'Enabled', type: 'check', def: true },
					{ id: 'name', label: 'Name' },
					{ id: 'listen_port', label: 'Listen Port', def: '443' },
					{ id: 'domain', label: 'Domain' },
					{ id: 'backend', label: 'Backend URL', placeholder: 'http://127.0.0.1:8080' },
					{ id: 'tls', label: 'Enable TLS', type: 'check', def: true },
					{ id: 'cert', label: 'Certificate Name' },
					{ id: 'websocket', label: 'WebSocket', type: 'check', def: true }
				]
			)),
			Object.assign({ id: 'portfwd', title: 'Port Forwarding' }, uciCrudTab(
				'portfwd', 'Port Forwarding',
				[
					{ id: 'name', text: 'Name' },
					{ id: 'en', text: 'Enabled' },
					{ id: 'proto', text: 'Protocol' },
					{ id: 'lport', text: 'Listen Port', align: 'right' },
					{ id: 'tip', text: 'Target IP' },
					{ id: 'tport', text: 'Target Port', align: 'right' }
				],
				(s) => {
					const on = asFlag(s.enabled ?? '1');

					return {
						id: s['.name'], name: s.name || s['.name'], raw: s, disabled: !on,
						v: {
							name: { t: s.name || s['.name'], icon: 'natin', icls: on ? 'green' : 'fade' },
							en: t(on ? 'Yes' : 'No'),
							proto: s.proto || 'tcp+udp',
							lport: s.listen_port || s.src_dport || '',
							tip: s.target_ip || s.dest_ip || '',
							tport: s.target_port || s.dest_port || ''
						}
					};
				},
				[
					{ id: 'enabled', label: 'Enabled', type: 'check', def: true },
					{ id: 'name', label: 'Name' },
					{ id: 'proto', label: 'Protocol', type: 'combo', items: [
						{ value: 'tcp+udp', text: 'TCP + UDP' },
						{ value: 'tcp', text: 'TCP' },
						{ value: 'udp', text: 'UDP' }
					] },
					{ id: 'listen_port', label: 'Listen Port' },
					{ id: 'target_ip', label: 'Target IP' },
					{ id: 'target_port', label: 'Target Port' },
					{ id: 'ipv6', label: 'Enable IPv6', type: 'check', def: false }
				]
			))
		]
	};
}

/* ============================================================================
 * 10. @prism — Prism Proxy Engine
 * ========================================================================== */

const prismRpc = {
	status: rpcCall('luci.prism', 'status'),
	list_profiles: rpcCall('luci.prism', 'list_profiles'),
	action: rpcCall('luci.prism', 'action', [ 'action', 'name' ]),
	get_profile: rpcCall('luci.prism', 'get_profile', [ 'name' ]),
	save_profile: rpcCall('luci.prism', 'save_profile', [ 'name', 'content' ]),
	validate_profile: rpcCall('luci.prism', 'validate_profile', [ 'name', 'content' ]),
	delete_profile: rpcCall('luci.prism', 'delete_profile', [ 'name' ]),
	logs: rpcCall('luci.prism', 'logs', [ 'lines' ])
};

function prismDef() {
	let dashUrl = '';

	return {
		id: 'prism', title: 'Prism', icon: 'vpn',
		pages: { 'admin/services/prism': '' },
		width: 960, height: 600, minW: 600, minH: 380,
		custom: true,
		tabs: [
			{
				id: 'overview', title: 'Overview',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const kpis = E('div', { 'class': 'wbz-kpis' });
					const pills = E('div', { 'class': 'wbz-pills' });
					const form = makeForm([
						{ id: 'enabled', label: 'Enabled', type: 'check', def: false },
						{ id: 'core_type', label: 'Core Type', type: 'combo', items: [
							{ value: 'mihomo', text: 'Mihomo' },
							{ value: 'sing-box', text: 'sing-box' },
							{ value: 'clash', text: 'Clash' }
						] },
						{ id: 'profile', label: 'Active Profile' },
						{ id: 'routing_mode', label: 'Routing Mode', type: 'combo', items: [
							{ value: 'tun', text: 'TUN' },
							{ value: 'tproxy', text: 'TProxy' },
							{ value: 'redirect', text: 'Redirect' },
							{ value: 'mixed', text: 'Mixed' }
						] },
						{ id: 'proxy_mode', label: 'Proxy Mode', type: 'combo', items: [
							{ value: 'rule', text: 'Rule' },
							{ value: 'global', text: 'Global' },
							{ value: 'direct', text: 'Direct' }
						] },
						{ id: 'ipv6', label: 'Enable IPv6', type: 'check', def: true },
						{ id: 'dns_hijack', label: 'DNS Hijack', type: 'check', def: true },
						{ id: 'npu_offload', label: 'NPU Offload', type: 'check', def: true },
						{ id: 'dashboard_port', label: 'Dashboard Port', def: '9090' },
						{ id: 'dashboard_secret', label: 'Dashboard Secret', type: 'secret' }
					]);
					let sid = 'main', secType = 'prism';

					const load = async () => {
						try {
							const [ stRes, cfg ] = await Promise.all([
								prismRpc.status().then(parseCmdOut),
								uciRead('prism')
							]);
							const d = stRes.data || {};
							const s = uciFirst(cfg, [ 'main', 'config', 'global' ]) || {};

							errBox.hidden = true;
							sid = s['.name'] || 'main';
							secType = s['.type'] || 'prism';

							const run = asFlag(pick(d, [ 'running', 'active' ], false));
							const core = pick(d, [ 'core_type', 'core' ], s.core_type || '—');
							const ver = pick(d, [ 'core_version', 'version' ], '');
							const dport = d.dashboard_port || s.dashboard_port || '9090';

							dashUrl = d.dashboard_url || ('http://' + location.hostname + ':' + dport + '/ui/');

							kpis.replaceChildren(
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('Service') ]),
									E('div', { 'class': 'wbz-row' }, [ badge(run ? t('Running') : t('Stopped'), run ? 'ok' : 'muted') ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ d.pid ? 'PID ' + d.pid : '' ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('Core') ]),
									E('div', { 'class': 'wbz-kpi-v' }, [ String(core) ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ String(ver) ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('Profile') ]),
									E('div', { 'class': 'wbz-kpi-v' }, [ String(d.profile || s.profile || '—') ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ String(d.routing_mode || s.routing_mode || '') ])
								])
							);

							pills.replaceChildren(
								badge('TUN: ' + t(asFlag(d.tun_up ?? d.tun) ? 'UP' : 'OFF'), asFlag(d.tun_up ?? d.tun) ? 'ok' : 'muted'),
								badge('NPU: ' + t(asFlag(d.npu_offload ?? d.npu) ? 'ON' : 'OFF'), asFlag(d.npu_offload ?? d.npu) ? 'ok' : 'muted'),
								badge('SEC: ' + t(asFlag(d.sec_offload ?? d.sec) ? 'ON' : 'OFF'), asFlag(d.sec_offload ?? d.sec) ? 'info' : 'muted'),
								badge('SE-DDR: ' + t(asFlag(d.seddr_offload ?? d.se_ddr ?? d.seddr) ? 'ON' : 'OFF'), asFlag(d.seddr_offload ?? d.se_ddr ?? d.seddr) ? 'info' : 'muted')
							);

							form.set({
								enabled: asFlag(s.enabled ?? '0'),
								core_type: s.core_type || s.core || 'mihomo',
								profile: s.profile || '',
								routing_mode: s.routing_mode || s.mode || 'tun',
								proxy_mode: s.proxy_mode || 'rule',
								ipv6: asFlag(s.ipv6 ?? '1'),
								dns_hijack: asFlag(s.dns_hijack ?? '1'),
								npu_offload: asFlag(s.npu_offload ?? '1'),
								dashboard_port: String(s.dashboard_port || '9090'),
								dashboard_secret: s.dashboard_secret || ''
							}, true);
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const act = (a) => async () => { await runAction(ctx, () => prismRpc.action(a, '').then(parseCmdOut), 'Operation completed'); load(); };

					const save = async () => {
						const v = form.get();

						await runAction(ctx, async () => {
							await data.commit('Prism', (tx) => {
								const map = data.get('uci:prism') || {};
								const vals = {
									enabled: v.enabled ? '1' : '0', core_type: v.core_type || null, profile: v.profile || null,
									routing_mode: v.routing_mode || null, proxy_mode: v.proxy_mode || null,
									ipv6: v.ipv6 ? '1' : '0', dns_hijack: v.dns_hijack ? '1' : '0',
									npu_offload: v.npu_offload ? '1' : '0', dashboard_port: v.dashboard_port || null,
									dashboard_secret: v.dashboard_secret || null
								};

								map[sid] ? tx.set('prism', sid, vals) : tx.add('prism', secType, sid, vals);
							});
							await prismRpc.action('restart', '').catch(() => {});
						}, 'Saved and applied');
						load();
					};

					const bar = toolbar([
						{ icon: 'play', text: 'Start', icls: 'green', click: act('start') },
						{ icon: 'reload', text: 'Restart', click: act('restart') },
						{ icon: 'stop', text: 'Stop', icls: 'red', click: act('stop') },
						'|',
						{ icon: 'down', text: 'Update Sub', click: act('update_sub') },
						{ icon: 'globe', text: 'Update GeoData', click: act('update_geodata') },
						{ icon: 'routes', text: 'Update Chnroute', click: act('update_chnroute') },
						{ icon: 'clear', text: 'Wipe FakeIP', click: act('wipe_fakeip') },
						{ icon: 'ext', text: 'Open Dashboard', click: () => dashUrl && window.open(dashUrl, '_blank', 'noopener') },
						'|',
						{ icon: 'check', text: 'Save & Apply', cls: 'accent', click: save },
						{ icon: 'reload', text: 'Refresh', click: load },
						'>',
						origPageBtn('admin/services/prism', ctx)
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar,
						E('div', { 'class': 'wbz-scroll' }, [
							errBox, kpis,
							card('Offload & Datapath', 'cpu', [ pills ]),
							card('Settings', 'vpn', [ form.el ])
						])
					]));
					load();

					return { refresh: load, show: load };
				}
			},
			{
				id: 'profiles', title: 'Profiles',
				render(body, ctx) {
					const cols = [
						{ id: 'name', text: 'Name' },
						{ id: 'act', text: 'Active' },
						{ id: 'type', text: 'Type' },
						{ id: 'size', text: 'Size', align: 'right' },
						{ id: 'mtime', text: 'Updated' }
					];

					const openEditor = async (name) => {
						let content = '';

						if (name) {
							const r = await runAction(ctx, () => prismRpc.get_profile(name).then(parseCmdOut));

							if (!r) return;
							content = typeof(r.data) == 'string' ? r.data : (r.data?.content ?? r.text ?? '');
						}

						const nameInp = E('input', { 'type': 'text', 'class': 'wbf', 'value': name || '', 'placeholder': 'config.yaml', 'readonly': !!name });
						const ta = E('textarea', { 'rows': 18, 'spellcheck': 'false', 'style': 'width:100%;font-family:var(--mono);resize:vertical' });
						const valOut = E('div', { 'class': 'wbz-muted' });

						ta.value = content;
						const dlgBody = E('div', { 'style': 'width:calc(680 * var(--f));max-width:92vw;display:flex;flex-direction:column;gap:8px' }, [
							E('div', { 'class': 'wbz-row' }, [ E('label', {}, [ t('Name') + ':' ]), nameInp ]),
							ta, valOut
						]);

						await wb.dialog({
							title: name ? t('Edit') + ': ' + name : t('New Profile'),
							body: dlgBody,
							buttons: [
								{ text: t('Validate'), click: async () => {
									const n = nameInp.value.trim() || 'draft.yaml';
									const vr = await runAction(ctx, () => prismRpc.validate_profile(n, ta.value).then(parseCmdOut));

									if (vr) {
										const ok = vr.data?.valid !== false && !vr.data?.error;

										valOut.textContent = (ok ? t('OK') + ': ' : t('Error') + ': ') + (vr.data?.message || vr.data?.error || vr.text || t('Valid'));
										valOut.style.color = ok ? 'var(--greenicon)' : 'var(--error)';
									}
								} },
								{ text: t('Cancel'), value: false },
								{ text: t('Save & Apply'), cls: 'accent', click: async (done) => {
									const n = nameInp.value.trim();

									if (!n) return;
									await runAction(ctx, () => prismRpc.save_profile(n, ta.value).then(parseCmdOut), 'Saved and applied');
									done(true);
									load();
								} }
							]
						});
					};

					const table = makeTable({ key: 'z.prism.profiles', live: false, onOpen: (r) => openEditor(r.id) }, ctx);
					const selName = () => table.selected()[0]?.id;

					const load = async () => {
						const r = await runAction(ctx, () => prismRpc.list_profiles().then(parseCmdOut));

						if (!r) return;
						const list = toArr(r.data, [ 'profiles', 'items', 'list' ]);

						table.setRows(cols, list.map((p) => {
							const name = typeof(p) == 'string' ? p : (p.name || p.file || '');
							const act = asFlag(p.active);

							return {
								id: name,
								v: {
									name: { t: name, icon: 'file', icls: act ? 'green' : 'cyan' },
									act: act ? t('Active') : '',
									type: p.type || (name.endsWith('.json') ? 'JSON' : 'YAML'),
									size: p.size != null ? fmt.bytes(p.size) : '',
									mtime: typeof(p.mtime) == 'number' ? fmt.date(p.mtime * 1000) : (p.mtime || p.updated || '')
								}
							};
						}));
					};

					const bar = toolbar([
						{ icon: 'add', text: 'New Profile', cls: 'accent', click: () => openEditor(null) },
						{ icon: 'edit', text: 'View / Edit', click: () => { const n = selName(); n ? openEditor(n) : ctx.event(t('Select a profile first'), 'warn'); } },
						{ icon: 'check', text: 'Activate', click: async () => {
							const n = selName();

							if (!n) return ctx.event(t('Select a profile first'), 'warn');
							await runAction(ctx, () => prismRpc.action('activate', n).then(parseCmdOut), 'Operation completed');
							load();
						} },
						{ icon: 'diag', text: 'Validate', click: async () => {
							const n = selName();

							if (!n) return ctx.event(t('Select a profile first'), 'warn');
							const r = await runAction(ctx, () => prismRpc.validate_profile(n, '').then(parseCmdOut));

							if (r) ctx.event(r.data?.message || r.text || t('Valid'), r.data?.valid === false ? 'bad' : 'ok');
						} },
						{ icon: 'trash', text: 'Delete', icls: 'red', click: async () => {
							const n = selName();

							if (!n) return ctx.event(t('Select a profile first'), 'warn');
							if (!await confirmDialog('Delete', n + '?', 'Delete', true)) return;
							await runAction(ctx, () => prismRpc.delete_profile(n).then(parseCmdOut), 'Operation completed');
							load();
						} },
						'|',
						{ icon: 'reload', text: 'Refresh', click: load }
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar, E('div', { 'class': 'wbz-tblhost' }, [ table.el ])
					]));
					load();

					return { refresh: load, show: load };
				}
			},
			{
				id: 'acl', title: 'ACL Rules',
				render(body, ctx) {
					const cols = [
						{ id: 'name', text: 'Name' },
						{ id: 'en', text: 'Enabled' },
						{ id: 'src', text: 'Source' },
						{ id: 'dst', text: 'Destination' },
						{ id: 'act', text: 'Action' }
					];
					const fields = [
						{ id: 'enabled', label: 'Enabled', type: 'check', def: true },
						{ id: 'name', label: 'Name' },
						{ id: 'src_ip', label: 'Source IP / CIDR' },
						{ id: 'src_mac', label: 'Source MAC' },
						{ id: 'dst_ports', label: 'Dest Ports' },
						{ id: 'action', label: 'Action', type: 'combo', items: [
							{ value: 'proxy', text: 'Proxy' },
							{ value: 'direct', text: 'Direct' },
							{ value: 'reject', text: 'Reject' }
						] }
					];

					const openEdit = async (sec) => {
						const init = {};

						fields.forEach((f) => { init[f.id] = f.type == 'check' ? asFlag(sec?.[f.id] ?? f.def) : (sec?.[f.id] ?? f.def ?? ''); });
						const v = await formDialog({ title: sec ? (t('Edit') + ' ' + t('ACL Rule')) : t('Add Rule'), ok: 'Save & Apply', values: init, fields });

						if (!v) return;
						await runAction(ctx, () => data.commit('Prism ACL', (tx) => {
							const out = { enabled: v.enabled ? '1' : '0', name: v.name || null, src_ip: v.src_ip || null, src_mac: v.src_mac || null, dst_ports: v.dst_ports || null, action: v.action || null };

							sec ? tx.set('prism', sec['.name'], out) : tx.add('prism', 'acl_rule', null, out);
						}), 'Saved and applied');
						load();
					};

					const table = makeTable({ key: 'z.prism.acl', live: false, onOpen: (r) => openEdit(r.raw) }, ctx);
					const load = async () => {
						const cfg = await uciRead('prism');

						table.setRows(cols, uciList(cfg, 'acl_rule').map((s) => {
							const on = asFlag(s.enabled ?? '1');

							return {
								id: s['.name'], name: s.name || s['.name'], raw: s, disabled: !on,
								v: {
									name: { t: s.name || s['.name'], icon: 'mark', icls: on ? 'cyan' : 'fade' },
									en: t(on ? 'Yes' : 'No'),
									src: [ s.src_ip, s.src_mac ].filter(Boolean).join(' / ') || t('any'),
									dst: s.dst_ports || s.dst_ip || t('any'),
									act: s.action || 'proxy'
								}
							};
						}));
					};

					const toggleSel = (on) => async () => {
						const rows = table.selected();

						if (!rows.length) return;
						await runAction(ctx, () => data.commit('Prism ACL', (tx) => rows.forEach((r) => tx.set('prism', r.id, { enabled: on ? '1' : '0' }))), 'Saved and applied');
						load();
					};

					const bar = toolbar([
						{ icon: 'add', text: 'Add Rule', cls: 'accent', click: () => openEdit(null) },
						{ icon: 'edit', text: 'Edit', click: () => { const s = table.selected()[0]?.raw; s && openEdit(s); } },
						{ icon: 'play', text: 'Enable', icls: 'green', click: toggleSel(true) },
						{ icon: 'pause', text: 'Disable', click: toggleSel(false) },
						{ icon: 'trash', text: 'Remove', icls: 'red', click: async () => {
							const rows = table.selected();

							if (!rows.length) return;
							if (!await confirmDialog('Remove', rows.map((r) => r.name).join(', ') + '?', 'Remove', true)) return;
							await runAction(ctx, () => data.commit('Remove Prism ACL', (tx) => rows.forEach((r) => tx.del('prism', r.id))), 'Operation completed');
							load();
						} },
						'|',
						{ icon: 'reload', text: 'Refresh', click: load }
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [ bar, E('div', { 'class': 'wbz-tblhost' }, [ table.el ]) ]));
					load();

					return { refresh: load, show: load };
				}
			},
			{
				id: 'logs', title: 'Logs',
				render(body, ctx) {
					const pre = E('pre', { 'class': 'wbz-pre' }, [ t('Loading...') ]);
					const load = async () => {
						const r = await runAction(ctx, () => prismRpc.logs(300).then(parseCmdOut));

						if (!r) return;
						const txt = typeof(r.data) == 'string' ? r.data : (r.data?.logs || r.data?.log || r.text || '');

						pre.textContent = Array.isArray(txt) ? txt.join('\n') : (txt || t('No data'));
						pre.scrollTop = pre.scrollHeight;
					};
					const poller = createPoller(load, 3000, ctx, body);
					const autoSw = wb.toggle(t('Auto-refresh'), false, (on) => poller.set(on));

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						toolbar([
							{ icon: 'reload', text: 'Refresh', click: load },
							{ icon: 'trash', text: 'Clear', icls: 'red', click: async () => { await runAction(ctx, () => prismRpc.action('clear_logs', '').then(parseCmdOut), 'Operation completed'); load(); } },
							{ icon: 'copy', text: 'Copy', click: () => { wb.copyText(pre.textContent); ctx.event(t('Copied to clipboard'), 'ok', null, 1800); } },
							{ icon: 'down', text: 'Download', click: () => wb.downloadText('prism.log', pre.textContent) },
							autoSw
						]),
						E('div', { 'style': 'flex:1 1 0;min-height:0;display:flex;padding:8px 10px' }, [ pre ])
					]));
					load();

					return { refresh: load, show: load, dispose: () => poller.stop() };
				}
			}
		]
	};
}

/* ============================================================================
 * 11. @flowproxy — FlowProxy Transparent Proxy & AdBlock
 * ========================================================================== */

const fpRpc = {
	get_status: rpcCall('luci.flowproxy', 'get_status'),
	start_service: rpcCall('luci.flowproxy', 'start_service'),
	stop_service: rpcCall('luci.flowproxy', 'stop_service'),
	restart_service: rpcCall('luci.flowproxy', 'restart_service'),
	get_logs: rpcCall('luci.flowproxy', 'get_logs', [ 'lines' ]),
	clear_logs: rpcCall('luci.flowproxy', 'clear_logs'),
	generate_nft_config: rpcCall('luci.flowproxy', 'generate_nft_config'),
	start_update: rpcCall('luci.flowproxy', 'start_update', [ 'target' ]),
	test_adblock: rpcCall('luci.flowproxy', 'test_adblock', [ 'domain' ]),
	add_adblock_whitelist: rpcCall('luci.flowproxy', 'add_adblock_whitelist', [ 'domain' ]),
	enable_npu_offload: rpcCall('luci.flowproxy', 'enable_npu_offload')
};

function flowproxyDef() {
	let lastStatus = {};

	return {
		id: 'flowproxy', title: 'FlowProxy', icon: 'vpn',
		pages: { 'admin/services/flowproxy': '' },
		width: 960, height: 600, minW: 600, minH: 380,
		custom: true,
		tabs: [
			{
				id: 'overview', title: 'Overview',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const kpis = E('div', { 'class': 'wbz-kpis' });
					const form = makeForm([
						{ id: 'enabled', label: 'Enabled', type: 'check', def: false },
						{ id: 'mode', label: 'Mode', type: 'combo', items: [
							{ value: 'tproxy', text: 'TProxy' },
							{ value: 'redirect', text: 'Redirect' },
							{ value: 'tun', text: 'TUN' }
						] },
						{ id: 'ipv6_enable', label: 'Enable IPv6', type: 'check', def: true },
						{ id: 'chnroute_enable', label: 'Chnroute Bypass', type: 'check', def: true },
						{ id: 'adblock_enable', label: 'AdBlock', type: 'check', def: true },
						{ id: 'npu_offload', label: 'NPU Offload', type: 'check', def: true },
						{ id: 'tproxy_port', label: 'TProxy Port', def: '12345' },
						{ id: 'dns_port', label: 'DNS Port', def: '5353' }
					]);
					let sid = 'global', secType = 'global';

					const load = async () => {
						try {
							const [ stRes, cfg ] = await Promise.all([
								fpRpc.get_status().then(parseCmdOut),
								uciRead('flowproxy')
							]);
							const d = lastStatus = stRes.data || {};
							const s = uciFirst(cfg, [ 'global', 'main', 'config' ]) || {};

							errBox.hidden = true;
							sid = s['.name'] || 'global';
							secType = s['.type'] || 'global';

							const run = asFlag(pick(d, [ 'running', 'active', 'service_running' ], false));
							const rawHealth = pick(d, [ 'health', 'status_text' ], null);
							const health = rawHealth && typeof(rawHealth) == 'object'
								? String(rawHealth.state || rawHealth.status || t(run ? 'Running' : 'Stopped'))
								: String(rawHealth || t(run ? 'Running' : 'Stopped'));
							const npuOn = asFlag(d.npu?.fw4_hw_offload ?? d.npu_offload ?? false);
							const hwFlows = pick(d, [ 'npu.total_hw_flows', 'hw_flows', 'npu_flows', 'flows.hw' ], 0);
							const zcamFlows = pick(d, [ 'npu.zcam_flows' ], null);
							const ddrFlows = pick(d, [ 'npu.ddr_flows' ], null);
							const flowSub = zcamFlows != null || ddrFlows != null
								? ('ZCAM: ' + fmt.num(zcamFlows || 0) + ' / DDR: ' + fmt.num(ddrFlows || 0))
								: (t('Total') + ': ' + fmt.num(pick(d, [ 'total_flows', 'flows.total' ], 0)));
							const chn4 = pick(d, [ 'chnroute.count', 'chnroute_v4', 'chnroute.v4' ], 0);
							const chn6 = pick(d, [ 'chnroute6.count', 'chnroute_v6', 'chnroute.v6' ], 0);

							kpis.replaceChildren(
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('Service') ]),
									E('div', { 'class': 'wbz-row' }, [ badge(health, run ? 'ok' : 'muted') ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ npuOn ? t('NPU Offload ON') : '' ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('NPU / HW Flows') ]),
									E('div', { 'class': 'wbz-kpi-v' }, [ fmt.num(hwFlows) ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ flowSub ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('AdBlock') ]),
									E('div', { 'class': 'wbz-kpi-v' }, [ fmt.num(pick(d, [ 'adblock.hits', 'adblock_hits' ], 0)) ]),
									E('div', { 'class': 'wbz-kpi-s' }, [ t('Rules:') + ' ' + fmt.num(pick(d, [ 'adblock.rules', 'adblock_rules' ], 0)) ])
								]),
								E('div', { 'class': 'wbz-kpi' }, [
									E('div', { 'class': 'wbz-kpi-l' }, [ t('Chnroute (v4 / v6)') ]),
									E('div', { 'class': 'wbz-kpi-v' }, [ fmt.num(chn4) + ' / ' + fmt.num(chn6) ])
								])
							);

							form.set({
								enabled: asFlag(s.enabled ?? '0'),
								mode: s.mode || 'tproxy',
								ipv6_enable: asFlag(s.ipv6_enable ?? s.ipv6 ?? '1'),
								chnroute_enable: asFlag(s.chnroute_enable ?? '1'),
								adblock_enable: asFlag(s.adblock_enable ?? '1'),
								npu_offload: asFlag(s.npu_offload ?? '1'),
								tproxy_port: s.tproxy_port ?? '12345',
								dns_port: s.dns_port ?? '5353'
							}, true);
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const save = async () => {
						const v = form.get();

						await runAction(ctx, async () => {
							await data.commit('FlowProxy', (tx) => {
								const map = data.get('uci:flowproxy') || {};
								const vals = {
									enabled: v.enabled ? '1' : '0', mode: v.mode || null,
									ipv6_enable: v.ipv6_enable ? '1' : '0', chnroute_enable: v.chnroute_enable ? '1' : '0',
									adblock_enable: v.adblock_enable ? '1' : '0', npu_offload: v.npu_offload ? '1' : '0',
									tproxy_port: v.tproxy_port || null, dns_port: v.dns_port || null
								};

								map[sid] ? tx.set('flowproxy', sid, vals) : tx.add('flowproxy', secType, sid, vals);
							});
							await fpRpc.restart_service().catch(() => {});
						}, 'Saved and applied');
						load();
					};

					const bar = toolbar([
						{ icon: 'play', text: 'Start', icls: 'green', click: async () => { await runAction(ctx, () => fpRpc.start_service().then(parseCmdOut), 'Operation completed'); load(); } },
						{ icon: 'reload', text: 'Restart', click: async () => { await runAction(ctx, () => fpRpc.restart_service().then(parseCmdOut), 'Operation completed'); load(); } },
						{ icon: 'stop', text: 'Stop', icls: 'red', click: async () => { await runAction(ctx, () => fpRpc.stop_service().then(parseCmdOut), 'Operation completed'); load(); } },
						'|',
						{ icon: 'routes', text: 'Update Chnroute', click: () => runAction(ctx, () => fpRpc.start_update('chnroute').then(parseCmdOut), 'Operation completed') },
						{ icon: 'block', text: 'Update AdBlock', click: () => runAction(ctx, () => fpRpc.start_update('adblock').then(parseCmdOut), 'Operation completed') },
						{ icon: 'globe', text: 'Update Service IPs', click: () => runAction(ctx, () => fpRpc.start_update('service_ips').then(parseCmdOut), 'Operation completed') },
						{ icon: 'cpu', text: 'Enable NPU Offload', click: async () => { await runAction(ctx, () => fpRpc.enable_npu_offload().then(parseCmdOut), 'Operation completed'); load(); } },
						'|',
						{ icon: 'check', text: 'Save & Apply', cls: 'accent', click: save },
						{ icon: 'reload', text: 'Refresh', click: load },
						'>',
						origPageBtn('admin/services/flowproxy', ctx)
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar,
						E('div', { 'class': 'wbz-scroll' }, [ errBox, kpis, card('Settings', 'vpn', [ form.el ]) ])
					]));
					load();

					return { refresh: load, show: load };
				}
			},
			{
				id: 'rules', title: 'Rules',
				render(body, ctx) {
					const cols = [
						{ id: 'proto', text: 'Protocol' },
						{ id: 'name', text: 'Name' },
						{ id: 'en', text: 'Enabled' },
						{ id: 'src', text: 'Source' },
						{ id: 'dst', text: 'Destination' },
						{ id: 'ports', text: 'Ports' },
						{ id: 'act', text: 'Action' }
					];
					const fields = [
						{ id: 'enabled', label: 'Enabled', type: 'check', def: true },
						{ id: 'name', label: 'Name' },
						{ id: 'src_ip', label: 'Source IP / CIDR' },
						{ id: 'dst_ip', label: 'Dest IP / CIDR' },
						{ id: 'dst_ports', label: 'Ports', placeholder: '80,443' },
						{ id: 'action', label: 'Action', type: 'combo', items: [
							{ value: 'proxy', text: 'Proxy' },
							{ value: 'direct', text: 'Direct' },
							{ value: 'reject', text: 'Reject' },
							{ value: 'tproxy', text: 'TProxy' }
						] },
						{ id: 'proxy_port', label: 'Proxy Port / Mark' }
					];

					const openEdit = async (ruleType, sec) => {
						const init = {};

						fields.forEach((f) => { init[f.id] = f.type == 'check' ? asFlag(sec?.[f.id] ?? f.def) : (sec?.[f.id] ?? f.def ?? ''); });
						const v = await formDialog({ title: t(sec ? 'Edit' : 'Add') + ' ' + t(ruleType == 'udp_rule' ? 'UDP Rule' : 'TCP Rule'), ok: 'Save & Apply', values: init, fields });

						if (!v) return;
						await runAction(ctx, () => data.commit('FlowProxy Rules', (tx) => {
							const out = { enabled: v.enabled ? '1' : '0', name: v.name || null, src_ip: v.src_ip || null, dst_ip: v.dst_ip || null, dst_ports: v.dst_ports || null, action: v.action || null, proxy_port: v.proxy_port || null };

							sec ? tx.set('flowproxy', sec['.name'], out) : tx.add('flowproxy', ruleType, null, out);
						}), 'Saved and applied');
						load();
					};

					const table = makeTable({
						key: 'z.fp.rules', live: false,
						quickFilter: {
							id: 'proto', width: 95, value: '',
							items: [ { value: '', text: t('All') }, { value: 'TCP', text: 'TCP' }, { value: 'UDP', text: 'UDP' } ],
							match: (r, v) => r.proto == v
						},
						onOpen: (r) => openEdit(r.raw['.type'], r.raw)
					}, ctx);

					const load = async () => {
						const cfg = await uciRead('flowproxy');
						const rows = uciList(cfg, 'tcp_rule').concat(uciList(cfg, 'udp_rule')).map((s) => {
							const on = asFlag(s.enabled ?? '1');
							const proto = s['.type'] == 'udp_rule' ? 'UDP' : 'TCP';

							return {
								id: s['.name'], name: s.name || s['.name'], proto, raw: s, disabled: !on,
								v: {
									proto: { t: proto, icon: 'route', icls: proto == 'TCP' ? 'cyan' : 'orange' },
									name: s.name || s['.name'],
									en: t(on ? 'Yes' : 'No'),
									src: s.src_ip || t('any'),
									dst: s.dst_ip || t('any'),
									ports: s.dst_ports || s.ports || t('any'),
									act: s.action || 'proxy'
								}
							};
						});

						table.setRows(cols, rows);
					};

					const toggleSel = (on) => async () => {
						const rows = table.selected();

						if (!rows.length) return;
						await runAction(ctx, () => data.commit('FlowProxy Rules', (tx) => rows.forEach((r) => tx.set('flowproxy', r.id, { enabled: on ? '1' : '0' }))), 'Saved and applied');
						load();
					};

					const bar = toolbar([
						{ icon: 'add', text: 'Add TCP Rule', cls: 'accent', click: () => openEdit('tcp_rule', null) },
						{ icon: 'add', text: 'Add UDP Rule', click: () => openEdit('udp_rule', null) },
						{ icon: 'edit', text: 'Edit', click: () => { const s = table.selected()[0]?.raw; s && openEdit(s['.type'], s); } },
						{ icon: 'play', text: 'Enable', icls: 'green', click: toggleSel(true) },
						{ icon: 'pause', text: 'Disable', click: toggleSel(false) },
						{ icon: 'trash', text: 'Remove', icls: 'red', click: async () => {
							const rows = table.selected();

							if (!rows.length) return;
							if (!await confirmDialog('Remove', rows.map((r) => r.name).join(', ') + '?', 'Remove', true)) return;
							await runAction(ctx, () => data.commit('Remove FlowProxy Rules', (tx) => rows.forEach((r) => tx.del('flowproxy', r.id))), 'Operation completed');
							load();
						} },
						'|',
						{ icon: 'reload', text: 'Refresh', click: load }
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [ bar, E('div', { 'class': 'wbz-tblhost' }, [ table.el ]) ]));
					load();

					return { refresh: load, show: load };
				}
			},
			{
				id: 'adblock', title: 'AdBlock',
				render(body, ctx) {
					const domInp = E('input', { 'type': 'text', 'class': 'wbf', 'placeholder': 'ads.example.com', 'style': 'min-width:calc(220 * var(--f))' });
					const testOut = E('span', { 'class': 'wbz-row' });
					const wlCols = [ { id: 'dom', text: 'Domain' } ];
					const blkCols = [ { id: 'time', text: 'Time' }, { id: 'dom', text: 'Domain' }, { id: 'cli', text: 'Client' }, { id: 'list', text: 'List' } ];
					const wlTbl = makeTable({ key: 'z.fp.wl', live: false }, ctx);
					const blkTbl = makeTable({ key: 'z.fp.blk', live: false }, ctx);

					const doTest = async () => {
						const dom = domInp.value.trim();

						if (!dom) return;
						const r = await runAction(ctx, () => fpRpc.test_adblock(dom).then(parseCmdOut));

						if (!r) return;
						const d = r.data || {};
						const blocked = asFlag(d.blocked ?? d.matched);

						testOut.replaceChildren(
							badge(t(blocked ? 'BLOCKED' : 'ALLOWED'), blocked ? 'err' : 'ok'),
							E('span', { 'class': 'wbz-muted' }, [ d.rule || d.list || d.message || '' ])
						);
					};

					const doWhitelist = async (domain) => {
						const dom = (domain || domInp.value || '').trim();

						if (!dom) return ctx.event(t('Enter a domain first'), 'warn');
						await runAction(ctx, () => fpRpc.add_adblock_whitelist(dom).then(parseCmdOut), 'Operation completed');
						load();
					};

					const load = async () => {
						const [ stRes, cfg ] = await Promise.all([
							fpRpc.get_status().then(parseCmdOut).catch(() => ({ data: lastStatus })),
							uciRead('flowproxy')
						]);
						const d = lastStatus = stRes.data || {};
						const g = uciFirst(cfg, [ 'global', 'main', 'adblock' ]) || {};
						const wl = toArr(d.adblock_whitelist || d.whitelist || g.adblock_whitelist || g.whitelist);

						wlTbl.setRows(wlCols, wl.map((w, i) => ({ id: 'w' + i, dom: String(w), v: { dom: { t: String(w), icon: 'check', icls: 'green' } } })));

						const blk = toArr(d, [ 'recent_blocked', 'adblock_recent', 'blocked' ]);

						blkTbl.setRows(blkCols, blk.map((b, i) => {
							const dom = typeof(b) == 'string' ? b : (b.domain || b.host || '');

							return {
								id: 'b' + i, dom,
								v: {
									time: b.time || b.timestamp || '',
									dom: { t: dom, icon: 'ban', icls: 'red' },
									cli: b.client || b.src_ip || '',
									list: b.list || b.rule || ''
								}
							};
						}));
					};

					domInp.addEventListener('keydown', (ev) => { if (ev.key == 'Enter') doTest(); });

					const bar = toolbar([
						domInp,
						{ icon: 'find', text: 'Test Domain', cls: 'accent', click: doTest },
						{ icon: 'add', text: 'Add to Whitelist', click: () => doWhitelist(domInp.value || blkTbl.selected()[0]?.dom) },
						testOut,
						'>',
						{ icon: 'reload', text: 'Refresh', click: load }
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar,
						E('div', { 'class': 'wbz-split' }, [
							E('div', { 'class': 'wbz-split-pane' }, [
								E('div', { 'class': 'wbz-subhd' }, [ wb.icon('ban', 's12'), E('span', {}, [ t('Recent Blocked') ]) ]),
								E('div', { 'class': 'wbz-tblhost' }, [ blkTbl.el ])
							]),
							E('div', { 'class': 'wbz-split-pane' }, [
								E('div', { 'class': 'wbz-subhd' }, [ wb.icon('check', 's12'), E('span', {}, [ t('Whitelist Domains') ]) ]),
								E('div', { 'class': 'wbz-tblhost' }, [ wlTbl.el ])
							])
						])
					]));
					load();

					return { refresh: load, show: load };
				}
			},
			{
				id: 'preview', title: 'Preview & Logs',
				render(body, ctx) {
					const nftPre = E('pre', { 'class': 'wbz-pre' }, [ t('Loading...') ]);
					const logPre = E('pre', { 'class': 'wbz-pre', 'hidden': true }, [ t('Loading...') ]);
					let mode = 0;

					const loadNft = async () => {
						const r = await runAction(ctx, () => fpRpc.generate_nft_config().then(parseCmdOut));

						if (r)
							nftPre.textContent = typeof(r.data) == 'string' ? r.data : (r.data?.config || r.data?.nft || r.text || t('No data'));
					};

					const loadLogs = async () => {
						const r = await runAction(ctx, () => fpRpc.get_logs(300).then(parseCmdOut));

						if (r) {
							const txt = typeof(r.data) == 'string' ? r.data : (r.data?.logs || r.data?.log || r.text || '');

							logPre.textContent = Array.isArray(txt) ? txt.join('\n') : (txt || t('No data'));
							logPre.scrollTop = logPre.scrollHeight;
						}
					};

					const setMode = (idx) => {
						mode = idx;
						nftPre.hidden = idx != 0;
						logPre.hidden = idx != 1;
						idx == 0 ? loadNft() : loadLogs();
					};

					const radio = wb.radio([ t('nftables Preview'), t('Service Logs') ], 0, setMode);
					const activePre = () => mode == 0 ? nftPre : logPre;

					const bar = toolbar([
						radio, '|',
						{ icon: 'reload', text: 'Refresh', click: () => (mode == 0 ? loadNft() : loadLogs()) },
						{ icon: 'trash', text: 'Clear Logs', icls: 'red', click: async () => { await runAction(ctx, () => fpRpc.clear_logs().then(parseCmdOut), 'Operation completed'); loadLogs(); } },
						{ icon: 'copy', text: 'Copy', click: () => { wb.copyText(activePre().textContent); ctx.event(t('Copied to clipboard'), 'ok', null, 1800); } },
						{ icon: 'down', text: 'Download', click: () => wb.downloadText(mode == 0 ? 'flowproxy.nft' : 'flowproxy.log', activePre().textContent) }
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar,
						E('div', { 'style': 'flex:1 1 0;min-height:0;display:flex;padding:8px 10px' }, [ nftPre, logPre ])
					]));
					loadNft();

					return { refresh: () => (mode == 0 ? loadNft() : loadLogs()) };
				}
			}
		]
	};
}

/* ============================================================================
 * Addon Registration (Idempotent)
 * ========================================================================== */

let registered = false;

return baseclass.extend({
	__init__() {
		if (registered)
			return;

		registered = true;
		ensureStyle();

		for (const code in I18N)
			wb.i18n?.register?.(code, { fallback: true, strings: I18N[code] });

		if (icons?.extend) {
			icons.extend({
				big: {},
				small: {}
			});
		}

		nat.define(
			ztePonDef(),
			zteFttrDef(),
			zteMeshDef(),
			zteIptvDef(),
			zteSqmDef(),
			zteAuditDef(),
			zteFwslotDef(),
			fwupdateDef(),
			lumenDef(),
			prismDef(),
			flowproxyDef()
		);

		pages.registerPlace?.({
			'admin/network/zte-pon': 25,
			'admin/network/zte-fttr': 26,
			'admin/network/zte-mesh': 47,
			'admin/network/zte-iptv': 48,
			'admin/services/prism': 55,
			'admin/services/flowproxy': 55,
			'admin/system/zte-fwslot': 70,
			'admin/system/fwupdate': 70,
			'admin/network/zte-sqm': 80,
			'admin/services/zte-audit': 150,
			'admin/services/lumen': 150
		});

		pages.registerIcons?.([
			[ /zte-pon/, 'fiber' ],
			[ /zte-fttr|zte-mesh/, 'mesh' ],
			[ /zte-iptv/, 'iptv' ],
			[ /zte-sqm/, 'queues' ],
			[ /zte-audit/, 'diag' ],
			[ /zte-fwslot/, 'partition' ],
			[ /fwupdate/, 'upgrade' ],
			[ /lumen/, 'cert' ],
			[ /prism|flowproxy/, 'vpn' ]
		]);

		pages.registerMenu?.([
			[ 25, 'zte-pon' ],
			[ 26, 'zte-fttr' ],
			[ 47, 'zte-mesh' ],
			[ 48, 'zte-iptv' ],
			[ 55, [ 'VPN', 'vpn', [ 'prism', 'flowproxy' ] ] ],
			[ 70, [ 'System', 'system', [ 'zte-fwslot', 'fwupdate' ] ] ],
			[ 80, [ 'Queues', 'queues', [ 'zte-sqm' ] ] ],
			[ 150, [ 'Services', 'service', [ 'zte-audit', 'lumen' ] ] ]
		]);
	}
});
