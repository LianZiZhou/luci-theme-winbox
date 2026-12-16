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
		'PON Disabled': 'PON 已关闭',
		'Driver Unavailable': '驱动不可用',
		'Master Switch OFF': '总开关已关闭',
		'Datapath Ready': '数据通路就绪',
		'Provisioning': '正在下发配置',
		'Signal Present': '光信号正常',
		'Optical LOS': '光信号丢失 (LOS)',
		'TX Laser ON': '发射激光: 开启',
		'TX Laser OFF': '发射激光: 关闭',
		'OLT Vendor / Ver': 'OLT 厂商 / 版本',
		'Alloc / GEM': '当前 Alloc / GEM',
		'LOID / Auth': 'LOID / 认证状态',
		'Control Plane': '控制面协议',
		'Initial': '初始态',
		'Success': '认证成功',
		'LOID Not Found': 'LOID 不存在',
		'Password Mismatch': '密码错误',
		'Duplicate LOID': 'LOID 冲突',
		'Unreported': '未上报',
		'TX Bias Current': '发射偏置电流',
		'Optical Transceiver Telemetry (SFF-8472 DDM)': '光模块数字诊断遥测 (SFF-8472 DDM)',
		'Physical Layer & Security': '物理层与安全状态',
		'Protocol & Reliability Counters': '协议与可靠性计数器',
		'SerDes Sequence': 'SerDes 序列',
		'Init Stage': '初始化阶段',
		'PON Tag': 'PON 标签',
		'Enhanced Security': '增强安全状态',
		'OMCI TX / IK Mode': 'OMCI 发送 / IK 模式',
		'PLOAM RX / TX': 'PLOAM 收 / 发',
		'Last PLOAM ID': '最近 PLOAM ID',
		'OMCI RX / TX': 'OMCI 收 / 发',
		'UGEM OMCC TX': 'UGEM OMCC 发送',
		'Hardware IRQs': '硬件中断计数',
		'Key Ctrl / Reports': '密钥控制 / 上报',
		'Deactivate / Disable-SN': '去激活 / 禁用 SN',
		'FIFO / O5 Recoveries': 'FIFO / O5 恢复计数',
		'T-CONT / GEM / VLAN Rules': 'T-CONT / GEM / VLAN 规则数',
		'OMCI Parse Errors': 'OMCI 解析错误',
		'Assigned LLID': '分配 LLID',
		'MPCP GATE (Disc / Norm)': 'MPCP GATE (发现 / 常规)',
		'MPCP Reg / Req / Ack / Rpt': 'MPCP 注册 / 请求 / 确认 / 上报',
		'OAM Discovery': 'OAM 发现状态',
		'OAM RX / TX': 'OAM 收 / 发',
		'Triple Churning': '三重搅动加密',
		'FEC / Codewords': 'FEC / 码字统计',
		'DS Sync / LLID Ctrl': '下行同步 / LLID 控制',
		'Tx (Upstream)': '上行 (Tx)',
		'Rx (Downstream)': '下行 (Rx)',
		'D-13 HW Offload': 'D-13 硬件桥接加速',
		'Provisioned XGEM / T-CONT / VLAN Flows': 'OLT 下发 XGEM / T-CONT / VLAN 流表',
		'Optical L2 Bridge Hardware Offload (D-13)': '全光二层桥接硬件加速 (D-13)',
		'PON Network Interfaces & VLAN Offload': 'PON 网络接口与 VLAN 硬件卸载',
		'Type': '类型',
		'Unicast': '单播',
		'P-Bit Mask': 'P-Bit 掩码',
		'Encryption': '加密',
		'Current Binding': '当前绑定占用',
		'Unbound': '未绑定',
		'Plain': '明文',
		'Any': '任意',
		'Modify WAN': '修改 WAN',
		'Bind IPTV Multicast': '绑定组播 IPTV',
		'Bridge to LAN': '桥接到 LAN (D-13)',
		'Configure Bridge': '配置 D-13 网桥',
		'Unbind & Restore': '解绑并恢复端口',
		'PPU Armed': 'PPU 硬件加速已就绪',
		'Standby': '待命',
		'PON Port': 'PON 端口',
		'LAN Trunk / Ports': 'LAN 端口 / Trunk',
		'UNI → ANI VLAN': 'UNI → ANI VLAN',
		'GEM / USCH QID': 'GEM / 调度队列',
		'HW FDB': '硬件转发表',
		'HW GEM RX / TX': '硬件 GEM 收 / 发',
		'Interface': '接口',
		'Role': '角色与绑定',
		'Link State': '链路状态',
		'Carrier': '载波',
		'RX Packets / Bytes': '接收包 / 字节',
		'TX Packets / Bytes': '发送包 / 字节',
		'PON Base': 'PON 主接口',
		'VLAN Subif': 'VLAN 子接口',
		'Hardware Identity & Quick Sync': '出厂硬件标识与快速同步',
		'Fill Empty Fields from Factory': '从出厂分区填充空字段',
		'Factory Model': '出厂型号',
		'Factory SN': '出厂 SN',
		'Hardware Ver': '硬件版本',
		'Factory MAC': '出厂 MAC',
		'Detected PON Netdev': 'PON 网卡名',
		'PON Optical Master Switch': 'PON 光口总开关',
		'PON Operating Mode': 'PON 工作模式',
		'PON Network Interface': 'PON 网络接口名',
		'Auto-Apply BOSA Calibration': '启动自动加载 BOSA 校准',
		'Optical I2C Bus Override': '光模块 I2C 总线覆盖',
		'RX Optical Power Offset (dB)': '接收光功率补偿偏移 (dB)',
		'TX Optical Power Offset (dB)': '发射光功率补偿偏移 (dB)',
		'Reported UNI GE Ports': '上报 UNI 千兆端口数',
		'PON Serial Number (SN)': 'PON 序列号 (SN)',
		'LOID (Logical ONU ID)': '逻辑标识 (LOID)',
		'Registration ID / PLOAM Password': '注册 ID / PLOAM 密码',
		'Operator ID (OMCI ME 256)': '运营商标识 (ME 256)',
		'Vendor ID (4 ASCII chars)': '厂商标识 (4 字符)',
		'Equipment ID / Model': '设备型号标识 (ME 257)',
		'Software Version (Bank A)': '软件版本 (分区 A)',
		'Software Version (Bank B)': '软件版本 (分区 B)',
		'OMCC Protocol Version': 'OMCC 协议版本',
		'EPON OAM Profile': 'EPON OAM 运营商规范',
		'EPON Authentication Mode': 'EPON 认证模式',
		'EPON Extended OAM OUI': 'EPON 扩展 OAM OUI',
		'EPON Short Model (c7/0001)': 'EPON 短型号 (c7/0001)',
		'Security & Channel': '安全握手与通道',
		'Disable Enhanced Security (ME 332)': '禁用增强安全握手 (ME 332)',
		'Enhanced Security Handshake Mode': '增强安全握手模式',
		'Kernel OMCI TX Channel': '内核 OMCI 发送通道',
		'OMCI Integrity Key (IK) Activation': 'OMCI 完整性密钥 (IK) 激活时机',
		'Factory & Backup': '出厂信息与备份',
		'Factory Identity (TAGH0201) & Backup Center': '出厂标识 (TAGH0201) 与分区备份中心',
		'Parameter Partition': '参数分区',
		'Calibration Partition': '校准分区',
		'Vendor ID / VSSN': '厂商 ID / VSSN',
		'Factory LOID Password': '出厂 LOID 密码',
		'Present (Protected)': '已内置 (受保护)',
		'Not Set': '未设置',
		'Download Parameter MTD': '下载参数分区备份',
		'Download Calibration MTD': '下载校准分区备份',
		'Export Debug Archive': '导出完整诊断包',
		'Quick Bind WAN Interface': '快速绑定 WAN 上联接口',
		'Bind IPTV Service VLAN': '绑定 IPTV 业务 VLAN',
		'Bind IPTV Multicast VLAN': '绑定 IPTV 组播 VLAN',
		'Configure D-13 Optical L2 Bridge / Trunk': '配置 D-13 全光二层桥接 / VLAN Trunk',
		'Unbind D-13 Optical Bridge': '解绑 D-13 全光二层网桥',
		'Controlled Backend Action Preview:': '受控后端执行命令预览:',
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
		'.wbz-banner{display:flex;flex-direction:column;gap:4px;padding:calc(6 * var(--s)) calc(10 * var(--s));border:1px solid var(--border);border-radius:var(--rad);background:var(--frame);font-size:calc(var(--fs) - 1px);line-height:calc(var(--lh) + 2px)}',
		'.wbz-banner.info{border-color:color-mix(in srgb,var(--primary) 45%,var(--border));background:color-mix(in srgb,var(--primary) 10%,var(--frame))}',
		'.wbz-banner.warn{border-color:color-mix(in srgb,var(--orange) 48%,var(--border));background:color-mix(in srgb,var(--orange) 12%,var(--frame))}',
		'.wbz-banner.err{border-color:var(--error);background:color-mix(in srgb,var(--error) 14%,var(--frame));color:var(--error)}',
		'.wbz-banner.ok{border-color:color-mix(in srgb,var(--greendark) 48%,var(--border));background:color-mix(in srgb,var(--greendark) 12%,var(--frame))}',
		'.wbz-siggrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(calc(105 * var(--f)),1fr));gap:calc(4 * var(--s))}',
		'.wbz-sig{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:calc(3 * var(--s)) calc(7 * var(--s));background:var(--tbact);border:1px solid var(--border);border-radius:4px;font-size:calc(var(--fs) - 1px)}',
		'.wbz-sig > .sk{font-family:var(--mono);font-weight:var(--w6);color:var(--laccent)}',
		'.wbz-bosa{display:flex;flex-wrap:wrap;gap:calc(4 * var(--s)) calc(12 * var(--s));padding-top:calc(5 * var(--s));margin-top:calc(3 * var(--s));border-top:1px solid var(--border);font-size:calc(var(--fs) - 1px);color:var(--fade)}',
		'.wbz-bosa b{color:var(--label);font-family:var(--mono);font-weight:var(--w6)}',
		'.wbz-port-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(calc(105 * var(--f)),1fr));gap:calc(6 * var(--s));width:100%}',
		'.wbz-port-chip{display:flex;flex-direction:column;gap:2px;padding:calc(5 * var(--s)) calc(8 * var(--s));border:1px solid var(--border);border-radius:var(--rad);background:var(--frame);cursor:pointer;user-select:none}',
		'.wbz-port-chip.sel{border-color:var(--primary);background:color-mix(in srgb,var(--primary) 16%,var(--frame))}',
		'.wbz-port-chip.dis{opacity:.5;cursor:not-allowed}',
		'.wbz-port-chip-top{display:flex;align-items:center;justify-content:space-between;gap:6px;font-family:var(--mono);font-weight:var(--w7);color:var(--laccent)}',
		'.wbz-port-chip-role{font-size:calc(var(--fs) - 2px);color:var(--fade);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
		'.wbz-cli{font-family:var(--mono);font-size:calc(var(--fs) - 1px);line-height:calc(var(--lh) + 1px);background:var(--tbact);color:var(--label);border:1px solid var(--border);border-radius:var(--rad);padding:calc(6 * var(--s)) calc(8 * var(--s));margin:0;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}',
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
		'html[data-legacy="true"] .wbz-err{border-radius:0 !important;background:#F0F0F0 !important;color:#A00000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;font-weight:400 !important;font-size:11px !important;padding:4px 8px !important}',
		'html[data-legacy="true"] .wbz-banner{border-radius:0 !important;background:#F0F0F0 !important;color:#000000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;padding:5px 8px !important;font-size:11px !important}',
		'html[data-legacy="true"] .wbz-banner.err{color:#A00000 !important}',
		'html[data-legacy="true"] .wbz-banner.warn{color:#804000 !important}',
		'html[data-legacy="true"] .wbz-sig{border-radius:0 !important;background:#F0F0F0 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;padding:2px 5px !important}',
		'html[data-legacy="true"] .wbz-bosa{border-top:1px solid #A0A0A0 !important;box-shadow:inset 0 1px 0 #FFFFFF !important;color:#000000 !important}',
		'html[data-legacy="true"] .wbz-port-chip{border-radius:0 !important;background:#F0F0F0 !important;border:1px solid #A0A0A0 !important;box-shadow:inset 1px 1px 0 #FFFFFF,1px 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wbz-port-chip.sel{background:#9DB9EB !important;border-color:#4D4FCC !important;box-shadow:none !important}',
		'html[data-legacy="true"] .wbz-cli{border-radius:0 !important;background:#FFFFFF !important;color:#000000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important}'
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
	capture_omci_json: rpcCall('luci.zte-pon', 'capture_omci_json'),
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
	bind_wan: rpcCall('luci.zte-pon', 'bind_wan', [ 'payload' ]),
	bind_iptv: rpcCall('luci.zte-pon', 'bind_iptv', [ 'payload' ]),
	bind_bridge: rpcCall('luci.zte-pon', 'bind_bridge', [ 'payload' ]),
	unbind_bridge: rpcCall('luci.zte-pon', 'unbind_bridge', [ 'payload' ])
};

function serializePonBindReq(params) {
	const src = (params && typeof(params) == 'object') ? params : {};
	const lines = [];

	Object.keys(src).forEach((key) => {
		if (!/^[a-z0-9_]+$/.test(key))
			return;

		const raw = src[key];

		if (raw === null || raw === undefined)
			return;

		let val;

		if (typeof(raw) == 'boolean')
			val = raw ? '1' : '0';
		else if (Array.isArray(raw))
			val = raw.join(' ');
		else
			val = String(raw);

		lines.push(key + '=' + val.replace(/[\r\n]+/g, ''));
	});

	return lines.join('\n') + '\n';
}

async function downloadPonTmpFile(tmpPath, filename) {
	try {
		if (typeof(fs.read_direct) == 'function') {
			const blob = await fs.read_direct(tmpPath, 'blob');
			const url = window.URL.createObjectURL(blob);
			const a = E('a', { 'style': 'display:none', 'href': url, 'download': filename });

			document.body.appendChild(a);
			a.click();
			setTimeout(() => { a.remove(); window.URL.revokeObjectURL(url); }, 1500);
			await ponRpc.cleanup_download(tmpPath).catch(() => {});

			return;
		}
	}
	catch (e) {}

	cgiDownload(tmpPath, filename, () => ponRpc.cleanup_download(tmpPath));
}

const ONU_STATES = {
	'0': 'O0 (Down)', '1': 'O1 (Initial)', '2': 'O2 (Standby)', '3': 'O3 (Serial Number)',
	'4': 'O4 (Ranging)', '5': 'O5 (Operation)', '6': 'O6 (POPUP)', '7': 'O7 (Emergency Stop)',
	'O1': 'O1 (Initial)', 'O2': 'O2 (Standby)', 'O3': 'O3 (Serial Number)',
	'O4': 'O4 (Ranging)', 'O5': 'O5 (Operation)', 'O6': 'O6 (POPUP)', 'O7': 'O7 (Emergency Stop)'
};

const PON_MODE_ORDER = [ 'xgpon', 'gpon', 'xgspon', 'epon', '10gepon_asym', '10gepon_sym' ];

function normalizePonMode(val) {
	const v = String(val ?? '').trim().toLowerCase();

	if (!v) return '';
	if (v === '0' || v === 'epon' || v === '1gepon' || v === 'epon-1g') return 'epon';
	if (v === '1' || v === '10gepon' || v === '10gepon_asym' || v === '10gepon-asym' || v === 'epon-10g' || v === 'xepon') return '10gepon_asym';
	if (v === '4' || v === '10gepon_sym' || v === '10gepon-sym') return '10gepon_sym';
	if (v === '6' || v === 'gpon' || v === '2.5g-gpon') return 'gpon';
	if (v === '7' || v === 'xgpon' || v === 'xg-pon' || v === '10gpon') return 'xgpon';
	if (v === '8' || v === 'xgspon' || v === 'xgs-pon') return 'xgspon';

	return v;
}

function ponModeLabel(mode, longFmt) {
	const k = normalizePonMode(mode);
	const shortMap = {
		xgpon: 'XG-PON (10G / 2.5G)',
		gpon: 'GPON (2.5G / 1.25G)',
		xgspon: 'XGS-PON (10G / 10G)',
		epon: '1G-EPON (1.25G)',
		'10gepon_asym': '10G-EPON Asym (10G / 1G)',
		'10gepon_sym': '10G-EPON Sym (10G / 10G)'
	};
	const longMap = {
		xgpon: 'XG-PON (10G Downstream / 2.5G Upstream)',
		gpon: 'GPON (2.5G Downstream / 1.25G Upstream)',
		xgspon: 'XGS-PON (10G Symmetric)',
		epon: '1G-EPON (1.25G Symmetric)',
		'10gepon_asym': '10G-EPON Asymmetric (10G / 1G)',
		'10gepon_sym': '10G-EPON Symmetric (10G / 10G)'
	};

	return (longFmt ? longMap[k] : shortMap[k]) || (mode ? String(mode).toUpperCase() : '—');
}

function resolveSupportedPonModes(st) {
	const caps = st?.capabilities || {};
	const raw = Array.isArray(caps.supported_modes) ? caps.supported_modes : [];
	const allowed = new Set(raw.map(normalizePonMode).filter((m) => PON_MODE_ORDER.includes(m)));
	const ordered = PON_MODE_ORDER.filter((m) => allowed.has(m));

	if (ordered.length)
		return ordered;

	return asFlag(caps.dual_bob) ? [ 'xgpon', 'gpon', '10gepon_asym' ] : [ 'xgpon', '10gepon_asym' ];
}

function clampSupportedPonMode(mode, supported) {
	const list = (Array.isArray(supported) && supported.length) ? supported : [ 'xgpon', '10gepon_asym' ];
	const norm = normalizePonMode(mode);

	if (norm && list.includes(norm))
		return norm;

	const pref = (norm === 'epon' || norm === '10gepon_sym')
		? [ '10gepon_asym', 'epon', '10gepon_sym', 'xgpon', 'gpon', 'xgspon' ]
		: [ 'xgpon', 'gpon', 'xgspon', '10gepon_asym', 'epon', '10gepon_sym' ];

	return pref.find((m) => list.includes(m)) || list[0];
}

function ponStateTone(drv) {
	if (!drv || drv.present === false)
		return 'err';

	if (asFlag(drv.rx_los))
		return 'err';

	const s = String(drv.onu_state || drv.onu_state_str || drv.state || '');

	if (/^O5\b/i.test(s) || /EPON_LINK_UP|REGISTERED|OPERATION/i.test(s))
		return asFlag(drv.service_ready) ? 'ok' : 'info';

	if (/^O[2346]\b/i.test(s) || /WAIT_LINK|RANGING|STANDBY|SERIAL|DISCOVERY|POPUP/i.test(s))
		return 'warn';

	return 'err';
}

function isValidPonVid(v) {
	const n = Number(v);

	return Number.isFinite(n) && Math.floor(n) === n && n >= 1 && n <= 4094;
}

function formatPonVid(v) {
	const n = Number(v);

	if (!Number.isFinite(n) || n === 0 || n === 4096 || n === 65535)
		return t('Any');

	if (n === 65534)
		return 'Untagged';

	return String(n);
}

function formatPonPbitMask(mask) {
	const m = Number(mask);

	if (!Number.isFinite(m) || m <= 0)
		return '—';

	if ((m & 0xff) === 0xff)
		return t('Any');

	const bits = [];

	for (let i = 0; i < 8; i++)
		if (m & (1 << i))
			bits.push(i);

	return 'P' + bits.join(',');
}

function formatPonAuthStatus(drv, pond) {
	const code = (pond && pond.authentication_status != null)
		? Number(pond.authentication_status)
		: (drv && drv.loid_auth_status !== '' && drv.loid_auth_status != null ? Number(drv.loid_auth_status) : NaN);
	const map = { 0: 'Initial', 1: 'Success', 2: 'LOID Not Found', 3: 'Password Mismatch', 4: 'Duplicate LOID' };

	if (Number.isFinite(code) && map[code])
		return t(map[code]);

	if (pond?.authentication_meaning && pond.authentication_meaning !== 'unreported')
		return pond.authentication_meaning;

	return t('Unreported');
}

function formatPonEnhSecurity(pond) {
	if (!pond)
		return '—';

	if (!pond.enhanced_security && !pond.enh_sec_enabled)
		return t('Disabled');

	const st = Number(pond.enhanced_security_state ?? pond.enh_sec_state ?? 0);
	const mode = String(pond.enhanced_security_mode || pond.enh_sec_mode || 'auto').toUpperCase();
	const msk = pond.msk_active ? ' · MSK' : '';

	return t('State') + ' ' + st + ' (' + mode + msk + ')';
}

function resolvePonFlowSpec(flow, baseDev) {
	const base = baseDev || 'pon';
	const act = String(flow?.vlan_act_str || 'PASS').toUpperCase();
	const rawUni = flow?.uni_vid !== undefined ? Number(flow.uni_vid) : Number(flow?.vlan_id);
	const rawAni = flow?.ani_vid !== undefined ? Number(flow.ani_vid) : Number(flow?.vlan_id);
	const uniOk = isValidPonVid(rawUni);
	const aniOk = isValidPonVid(rawAni);

	if (act === 'PUSH_ANI' && aniOk) {
		return {
			vid: rawAni, dev: base + '.' + rawAni, barePon: false, isTranslate: false,
			uniVid: rawUni, aniVid: rawAni,
			ruleTag: 'PUSH_ANI → ANI VID ' + rawAni,
			hint: 'UNI is Untagged and ANI is ' + rawAni + ' (PUSH_ANI): binds ' + base + '.' + rawAni + ' directly on the 420 driver fastpath.'
		};
	}

	if (aniOk && uniOk && rawUni !== rawAni) {
		return {
			vid: rawAni, dev: base + '.' + rawAni, barePon: false, isTranslate: true,
			uniVid: rawUni, aniVid: rawAni,
			ruleTag: 'TRANSLATE (UNI ' + rawUni + ' ↔ ANI ' + rawAni + ')',
			hint: 'OLT VLAN translation detected (UNI ' + rawUni + ' ↔ ANI ' + rawAni + '): defaults to ANI VID ' + base + '.' + rawAni + ' for zero-rewrite hardware offload.'
		};
	}

	if (aniOk) {
		return {
			vid: rawAni, dev: base + '.' + rawAni, barePon: false, isTranslate: false,
			uniVid: rawUni, aniVid: rawAni,
			ruleTag: 'PASS → ' + base + '.' + rawAni,
			hint: 'Standard 802.1Q subinterface ' + base + '.' + rawAni + ' with automatic NPU hardware offload.'
		};
	}

	if (uniOk) {
		return {
			vid: rawUni, dev: base + '.' + rawUni, barePon: false, isTranslate: false,
			uniVid: rawUni, aniVid: rawAni,
			ruleTag: 'UNI → ' + base + '.' + rawUni,
			hint: 'Binds 802.1Q subinterface ' + base + '.' + rawUni + ' based on UNI VID.'
		};
	}

	return {
		vid: null, dev: base, barePon: true, isTranslate: false,
		uniVid: rawUni, aniVid: rawAni,
		ruleTag: 'Untagged → ' + base,
		hint: 'Both UNI and ANI are Untagged: WAN binds directly to the bare ' + base + ' netdev without an 802.1Q tag.'
	};
}

function isPonDsaReserved(vid, ctx) {
	return vid != null && Array.isArray(ctx?.dsa_reserved_vids) && ctx.dsa_reserved_vids.includes(Number(vid));
}

function findPonManagedBridgesForVid(vid, isMc, ctx) {
	if (vid == null || !Array.isArray(ctx?.managed_bridges))
		return [];

	const num = Number(vid);

	return ctx.managed_bridges.filter((b) => Number(b.vid) === num || (isMc && Number(b.mcast_vid) === num));
}

function matchPonIptvVid(vid, role, isMc, ponDev, ctx) {
	if (vid == null || !ctx?.iptv?.installed)
		return false;

	const iptv = ctx.iptv;
	const base = ponDev || ctx.pon_dev || 'pon';
	const devName = base + '.' + vid;
	const wanDev = String(iptv.wan_dev || '');
	const wanOnPon = (wanDev === base || wanDev.startsWith(base + '.'));
	const activeDevs = Array.isArray(iptv.active_pon_devs) ? iptv.active_pon_devs : [];
	const inActive = activeDevs.includes(devName);

	if (!wanOnPon && !inActive)
		return false;

	if (role === 'unicast') {
		if (!isMc && String(iptv.vlan_id || '') === String(vid))
			return true;

		return !isMc && inActive && String(iptv.mcast_vlan || '') !== String(vid);
	}

	if (role === 'multicast') {
		if (String(iptv.mcast_vlan || '') === String(vid))
			return true;

		return !!isMc && inActive && String(iptv.vlan_id || '') !== String(vid);
	}

	return false;
}

function isPonDevName(dev, ponDev) {
	const d = String(dev || ''), base = String(ponDev || 'pon');

	return d === base || d.startsWith(base + '.');
}

function getPonWanIpv6Suffix(wan) {
	if (!wan) return '';
	if (wan.wan6_bound) return '+wan6';
	const v6 = String(wan.ipv6 || '').trim();
	if (wan.proto === 'pppoe' && (!v6 || v6 === 'auto')) return '+wan_6';

	return '';
}

function getPonWanFirewallIssue(ctx, ponDev) {
	const wan = ctx?.wan;

	if (!ctx?.ok || !wan?.exists || !wan.auto || !isPonDevName(wan.device, ponDev))
		return null;

	const missingWan = !wan.in_firewall_wan;
	const missingWan6 = !!(wan.wan6_bound && !wan.wan6_in_firewall_wan);

	if (!missingWan && !missingWan6)
		return null;

	const ifaces = [];

	if (missingWan) ifaces.push('wan');
	if (missingWan6) ifaces.push('wan6');

	return { missingWan, missingWan6, noWanZone: !ctx.firewall_wan_zone_exists, ifaces, device: wan.device };
}

function findPonCustomL3ForDev(dev, ctx) {
	if (!dev || !Array.isArray(ctx?.custom_l3_ifaces))
		return [];

	return ctx.custom_l3_ifaces.filter((c) => c && c.device === dev);
}

function createPonTrafficMeter(getState, onUpdate) {
	const hist = [];
	let prev = null;
	let curLabel = 'pon';
	let curTx = 0, curRx = 0;

	const sampleDev = (devs, name) => {
		const st = devs?.[name]?.stats;

		if (!st) return null;

		return {
			rx: Number(st.rx_bytes || 0),
			tx: Number(st.tx_bytes || 0)
		};
	};

	const tick = () => {
		const devs = data.get('netdev') || {};
		const ifaces = data.get('ifdump') || [];
		const { status, bindCtx } = getState() || {};
		const baseDev = bindCtx?.pon_dev || status?.netdevs?.pon?.name || 'pon';
		const now = Date.now();
		const snap = {};

		Object.keys(devs).forEach((k) => {
			const s = sampleDev(devs, k);

			if (s) snap[k] = s;
		});

		const labels = [];
		const d13Ports = new Map();
		const brLanName = bindCtx?.br_lan_name || 'br-lan';
		const brLanSet = new Set(Array.isArray(bindCtx?.br_lan_ports) ? bindCtx.br_lan_ports : []);
		const lanPool = Array.isArray(bindCtx?.lan_pool) ? bindCtx.lan_pool : [];

		const l2Slots = Array.isArray(status?.l2br?.slots) ? status.l2br.slots : [];
		const managedBrs = Array.isArray(bindCtx?.managed_bridges) ? bindCtx.managed_bridges : [];

		managedBrs.forEach((m) => {
			(m.lan_ifnames || m.lan_ports || []).forEach((tok) => {
				const base = String(tok || '').split('.')[0];

				if (!base || !snap[base]) return;
				const rec = d13Ports.get(base) || { inBrLan: brLanSet.has(base) || m.mode === 'tagged', bridges: new Set() };

				if (m.mode === 'tagged' || brLanSet.has(base)) rec.inBrLan = true;
				if (m.bridge) rec.bridges.add(m.bridge);
				d13Ports.set(base, rec);
			});
		});

		l2Slots.forEach((s) => {
			String(s.lan_ports || '').split(/[\s,]+/).filter(Boolean).forEach((tok) => {
				const base = tok.split('.')[0];

				if (!base || !snap[base]) return;
				const rec = d13Ports.get(base) || { inBrLan: tok.includes('.') || brLanSet.has(base), bridges: new Set() };

				if (tok.includes('.') || brLanSet.has(base)) rec.inBrLan = true;
				if (s.bridge) rec.bridges.add(s.bridge);
				d13Ports.set(base, rec);
			});
		});

		const d13PonDevs = new Set();

		managedBrs.forEach((m) => {
			if (m.pon_dev) d13PonDevs.add(m.pon_dev);
			if (m.mcast_dev) d13PonDevs.add(m.mcast_dev);
		});
		l2Slots.forEach((s) => {
			if (s.pon_ifname) d13PonDevs.add(s.pon_ifname);
			if (s.mcast_ifname) d13PonDevs.add(s.mcast_ifname);
		});

		const l3Devs = new Set();
		const coveredUnderlying = new Set();

		(Array.isArray(ifaces) ? ifaces : []).forEach((ifc) => {
			if (!ifc?.up) return;
			const phys = String(ifc.device || '');
			const l3 = String(ifc.l3_device || phys);

			if (!isPonDevName(phys, baseDev) || d13PonDevs.has(phys))
				return;

			if (phys === baseDev && bindCtx?.wan?.device !== baseDev)
				return;

			if (l3 && l3 !== phys && snap[l3]) {
				l3Devs.add(l3);
				coveredUnderlying.add(phys);
			}
			else if (snap[phys]) {
				l3Devs.add(phys);
			}
		});

		Object.keys(snap).forEach((k) => {
			if (k.startsWith(baseDev + '.') && !d13PonDevs.has(k) && !coveredUnderlying.has(k))
				l3Devs.add(k);
		});

		if (d13Ports.size) {
			const brSet = new Set();

			d13Ports.forEach((v) => v.bridges.forEach((b) => brSet.add(b)));
			labels.push(([ ...brSet ].join(', ') || 'br-pon') + ' (' + t('D-13 HW Offload') + ')');
		}

		if (l3Devs.size)
			labels.push([ ...l3Devs ].join(' + '));

		curLabel = labels.length ? labels.join(' · ') : (baseDev + ' (' + t('Idle') + ')');

		if (prev && now > prev.at) {
			const dt = (now - prev.at) / 1000;
			const delta = (dev, dir) => {
				const c = snap[dev], p = prev.snap[dev];

				if (!c || !p || c[dir] < p[dir]) return 0;

				return c[dir] - p[dir];
			};

			let rxBytes = 0, txBytes = 0;

			if (d13Ports.size) {
				let activeBrLanPorts = lanPool.filter((p) => p.in_br_lan && p.carrier).map((p) => p.name);

				if (!activeBrLanPorts.length)
					activeBrLanPorts = [ ...brLanSet ].filter((n) => devs[n]?.up || devs[n]?.carrier);

				const brShare = Math.max(1, activeBrLanPorts.length);
				const brLanRxDelta = snap[brLanName] ? delta(brLanName, 'rx') : 0;
				const brLanTxDelta = snap[brLanName] ? delta(brLanName, 'tx') : 0;

				d13Ports.forEach((info, portName) => {
					let pDownRx = delta(portName, 'tx');
					let pUpTx = delta(portName, 'rx');

					if (info.inBrLan && snap[brLanName]) {
						pDownRx = Math.max(0, pDownRx - brLanTxDelta / brShare);
						pUpTx = Math.max(0, pUpTx - brLanRxDelta / brShare);
					}

					rxBytes += pDownRx;
					txBytes += pUpTx;
				});
			}

			l3Devs.forEach((dev) => {
				rxBytes += delta(dev, 'rx');
				txBytes += delta(dev, 'tx');
			});

			curRx = (rxBytes / dt) * 8;
			curTx = (txBytes / dt) * 8;
			hist.push([ curTx, curRx ]);
			if (hist.length > 360)
				hist.shift();
		}

		prev = { at: now, snap };
		onUpdate?.({ hist, tx: curTx, rx: curRx, label: curLabel });
	};

	return {
		hist,
		tick,
		get label() { return curLabel; },
		get tx() { return curTx; },
		get rx() { return curRx; }
	};
}

function ztePonDef() {
	const callPon = (name, ...args) => ponRpc[name](...args).then(parseCmdOut);
	const callPonBind = (name, params) => ponRpc[name](serializePonBindReq(params)).then(parseCmdOut);
	const shared = { status: null, bindCtx: null, ponUci: null };
	const getBaseDev = () => shared.bindCtx?.pon_dev || shared.status?.netdevs?.pon?.name || shared.ponUci?.device || 'pon';

	const detectMcastVids = (flows, baseDev, ctx) => {
		const out = [];

		(flows || []).forEach((c) => {
			if (!asFlag(c.multicast)) return;
			const sp = resolvePonFlowSpec(c, baseDev);

			if (sp.vid != null && isValidPonVid(sp.vid) && !isPonDsaReserved(sp.vid, ctx) && !out.includes(Number(sp.vid)))
				out.push(Number(sp.vid));
		});

		return out;
	};

	const openWanBindDialog = async (ctx, flow, spec, flows, onDone) => {
		const bc = shared.bindCtx || {};
		const baseDev = getBaseDev();
		const wan = bc.wan || {};
		const iptv = bc.iptv || {};
		const dsaBlocked = isPonDsaReserved(spec.vid, bc);
		const conflictBridges = (bc.managed_bridges || [])
			.filter((b) => (spec.vid != null && Number(b.vid) === Number(spec.vid)) || (Array.isArray(b.ports) && b.ports.includes(spec.dev)))
			.map((b) => b.bridge);
		const activeIptvDevs = Array.isArray(iptv.active_pon_devs) ? iptv.active_pon_devs : [];
		const iptvWan = String(iptv.wan_dev || '');
		const iptvOnPon = (!iptvWan || isPonDevName(iptvWan, baseDev));
		const conflictIptv = activeIptvDevs.includes(spec.dev)
			|| !!(spec.vid != null && iptv.enabled && iptvOnPon && (String(iptv.vlan_id || '') === String(spec.vid) || String(iptv.mcast_vlan || '') === String(spec.vid)));
		const hasConflict = conflictBridges.length > 0 || conflictIptv;
		const customL3 = findPonCustomL3ForDev(spec.dev, bc);
		const wanIpv6 = String(wan.ipv6 || '').trim();
		const isDynWan6 = !!(wan.exists && wan.proto === 'pppoe' && !wan.wan6_bound && (!wanIpv6 || wanIpv6 === 'auto'));
		const initPppoeV6 = isDynWan6 ? 'auto' : ((wan.wan6_bound || !wan.exists || (wan.proto === 'pppoe' && wanIpv6 === '1')) ? 'wan6' : 'off');
		const initDhcpV6 = wan.exists ? (!!wan.wan6_bound || isDynWan6) : true;

		const cliPre = E('pre', { 'class': 'wbz-cli' });
		const errBanner = E('div', { 'class': 'wbz-banner err', 'hidden': true });
		const form = makeForm([
			{ id: 'dev', label: 'Device', ro: true },
			{ id: 'proto', label: 'Protocol', type: 'combo', items: [
				{ value: 'pppoe', text: 'PPPoE' },
				{ value: 'dhcp', text: 'DHCP' }
			] },
			{ id: 'username', label: 'PPPoE User', placeholder: 'e.g. user@isp', show: (v) => v.proto === 'pppoe' },
			{ id: 'password', label: 'PPPoE Password', type: 'secret', placeholder: wan.has_password ? 'Leave blank to keep existing password' : '', show: (v) => v.proto === 'pppoe' },
			{ id: 'pppoe_v6', label: 'IPv6 Mode', type: 'combo', show: (v) => v.proto === 'pppoe', items: [
				{ value: 'wan6', text: 'Static wan6 (wan.ipv6=1)' },
				{ value: 'auto', text: 'Automatic IPv6 (dynamic wan_6)' },
				{ value: 'off', text: 'Disable IPv6 (wan.ipv6=0)' }
			] },
			{ id: 'dhcp_v6', label: 'Enable IPv6', type: 'check', text: 'Bind wan6 (DHCPv6 on @wan)', show: (v) => v.proto === 'dhcp' },
			hasConflict ? { id: 'detach_conflict', label: 'Conflict', type: 'check', text: 'Unbind conflicting L2 bridge / IPTV automatically' } : null
		].filter(Boolean), {
			dev: spec.dev,
			proto: (wan.proto === 'dhcp' || wan.proto === 'pppoe') ? wan.proto : 'pppoe',
			username: wan.username || '',
			password: '',
			pppoe_v6: initPppoeV6,
			dhcp_v6: initDhcpV6,
			detach_conflict: false
		}, {
			onChange: () => syncPreview()
		});

		const getBindWan6 = (v) => v.proto === 'pppoe' ? (v.pppoe_v6 === 'auto' ? 'auto' : (v.pppoe_v6 === 'wan6' ? '1' : '0')) : (v.dhcp_v6 ? '1' : '0');

		function syncPreview() {
			const v = form.get();
			const lines = [ 'zte-pon-mgr bind-wan', '  dev=' + spec.dev + ' proto=' + v.proto + ' bind_wan6=' + getBindWan6(v) ];

			if (v.proto === 'pppoe')
				lines.push('  username=' + (v.username || '<required>') + ' password=' + (v.password ? '********' : (wan.has_password ? '<keep existing>' : '<required>')));
			if (hasConflict)
				lines.push('  detach_conflict=' + (v.detach_conflict ? 1 : 0));

			cliPre.textContent = lines.join(' \\\n');
		}

		syncPreview();

		const banners = [
			E('div', { 'class': 'wbz-banner info' }, [
				E('div', { 'class': 'wbz-row' }, [ E('b', {}, [ spec.dev ]), badge(spec.ruleTag, 'info') ]),
				E('span', {}, [ spec.hint ])
			]),
			spec.isTranslate ? E('div', { 'class': 'wbz-banner warn' }, [
				E('b', {}, [ 'OLT VLAN Translation: UNI ' + spec.uniVid + ' ↔ ANI ' + spec.aniVid ])
			]) : '',
			dsaBlocked ? E('div', { 'class': 'wbz-banner err' }, [
				E('b', {}, [ 'Reserved Switch S-VLAN Blocked: VID ' + spec.vid + ' (' + (bc.dsa_reserved_vids || []).join(', ') + ')' ])
			]) : '',
			customL3.length ? E('div', { 'class': 'wbz-banner err' }, [
				E('b', {}, [ 'Occupied by Custom L3 Interface: ' + customL3.map((c) => c.name).join(', ') ])
			]) : '',
			hasConflict ? E('div', { 'class': 'wbz-banner warn' }, [
				E('span', {}, [ spec.dev + ' is currently used by ' + [ conflictBridges.join(', '), conflictIptv ? 'IPTV' : '' ].filter(Boolean).join(' + ') ])
			]) : '',
			errBanner
		].filter(Boolean);

		const wrap = E('div', { 'style': 'width:calc(480 * var(--f));max-width:92vw;display:flex;flex-direction:column;gap:8px' }, [
			...banners,
			form.el,
			E('div', { 'class': 'wbz-muted' }, [ t('Controlled Backend Action Preview:') ]),
			cliPre
		]);

		const ok = await wb.dialog({
			title: t('Quick Bind WAN Interface'),
			ok: t('Bind WAN'),
			body: wrap
		});

		const v = form.get();

		form.destroy();
		if (!ok || dsaBlocked || customL3.length)
			return;
		if (hasConflict && !v.detach_conflict)
			return ctx.event('Check automatic conflict unbind before binding WAN.', 'warn');
		if (v.proto === 'pppoe' && !v.username)
			return ctx.event('Please enter PPPoE username.', 'warn');
		if (v.proto === 'pppoe' && !v.password && !wan.has_password)
			return ctx.event('Please enter PPPoE password.', 'warn');

		const r = await runAction(ctx, () => callPonBind('bind_wan', {
			dev: spec.dev,
			vid: spec.vid != null ? spec.vid : 0,
			proto: v.proto,
			username: v.proto === 'pppoe' ? v.username : '',
			password: v.proto === 'pppoe' ? v.password : '',
			bind_wan6: getBindWan6(v),
			detach_conflict: v.detach_conflict ? 1 : 0
		}), 'Saved and applied');

		if (r) onDone?.();
	};

	const openIptvBindDialog = async (ctx, flow, spec, role, flows, onDone) => {
		const bc = shared.bindCtx || {};
		const baseDev = getBaseDev();
		const iptv = bc.iptv || {};
		const dsaBlocked = isPonDsaReserved(spec.vid, bc);
		const mcList = detectMcastVids(flows, baseDev, bc).filter((v) => Number(v) !== Number(spec.vid));
		const detectedMc = role === 'unicast' && mcList.length ? mcList[0] : null;
		const curMcast = iptv.mcast_vlan != null ? String(iptv.mcast_vlan).trim() : '';
		const initMcast = role === 'unicast' ? (curMcast || (detectedMc != null ? String(detectedMc) : '')) : String(spec.vid || '');

		const cliPre = E('pre', { 'class': 'wbz-cli' });
		const form = makeForm([
			{ id: 'target', label: 'Device', ro: true },
			role === 'unicast' ? { id: 'mcast_vid', label: 'Mcast VID', placeholder: detectedMc != null ? 'Detected OLT Multicast: ' + detectedMc : 'Optional (1–4094)' } : null
		].filter(Boolean), {
			target: spec.dev + ' (VID ' + spec.vid + ')',
			mcast_vid: initMcast
		}, {
			onChange: () => syncPreview()
		});

		function syncPreview() {
			const v = form.get();

			if (role === 'multicast')
				cliPre.textContent = 'zte-pon-mgr bind-iptv \\\n  role=multicast wan_dev=' + baseDev + ' mcast_vid=' + spec.vid;
			else
				cliPre.textContent = 'zte-pon-mgr bind-iptv \\\n  role=unicast wan_dev=' + baseDev + ' vid=' + spec.vid + ' set_mcast=1 mcast_vid=' + (v.mcast_vid || '""');
		}

		syncPreview();

		const quickRow = (role === 'unicast' && detectedMc != null) ? E('div', { 'class': 'wbz-row' }, [
			wb.btn({ text: 'Use OLT Multicast (' + detectedMc + ')', cls: 'flat', click: () => { form.set({ mcast_vid: String(detectedMc) }); syncPreview(); } }),
			wb.btn({ text: t('Clear'), cls: 'flat', click: () => { form.set({ mcast_vid: '' }); syncPreview(); } })
		]) : '';

		const wrap = E('div', { 'style': 'width:calc(460 * var(--f));max-width:92vw;display:flex;flex-direction:column;gap:8px' }, [
			E('div', { 'class': 'wbz-banner info' }, [
				E('div', { 'class': 'wbz-row' }, [ E('b', {}, [ 'VID ' + spec.vid ]), badge(spec.ruleTag, 'info') ]),
				E('span', {}, [ spec.hint ])
			]),
			form.el,
			quickRow,
			E('div', { 'class': 'wbz-muted' }, [ t('Controlled Backend Action Preview:') ]),
			cliPre
		]);

		const ok = await wb.dialog({
			title: t(role === 'multicast' ? 'Bind IPTV Multicast VLAN' : 'Bind IPTV Service VLAN'),
			ok: t('Bind IPTV'),
			body: wrap
		});

		const vals = form.get();

		form.destroy();
		if (!ok || dsaBlocked || !isValidPonVid(spec.vid))
			return;

		const payload = { role, wan_dev: baseDev, vid: spec.vid };

		if (role === 'multicast') {
			payload.mcast_vid = spec.vid;
		}
		else {
			payload.set_mcast = '1';
			payload.mcast_vid = vals.mcast_vid !== '' ? Number(vals.mcast_vid) : '';
		}

		const r = await runAction(ctx, () => callPonBind('bind_iptv', payload), 'Saved and applied');

		if (r) {
			onDone?.();
			if (nat.defs['zte-iptv'] && await confirmDialog('IPTV Network', 'Parameters written to /etc/config/zte_iptv. Open IPTV Network settings now?', 'Open'))
				nat.open('@zte-iptv');
		}
	};

	const openBridgeBindDialog = async (ctx, flow, spec, flows, onDone) => {
		const bc = shared.bindCtx || {};
		const baseDev = getBaseDev();
		const maxBridges = Number(bc.max_l2_bridges || 4);
		const managedList = Array.isArray(bc.managed_bridges) ? bc.managed_bridges : [];
		const existingBr = managedList.find((b) => Number(b.vid) === Number(spec.vid)) || null;
		const lanPool = Array.isArray(bc.lan_pool) ? bc.lan_pool : [];
		const brLanPorts = Array.isArray(bc.br_lan_ports) ? bc.br_lan_ports.slice() : [];
		const targetBrName = 'br-pon-' + spec.vid;
		const mcCandidates = detectMcastVids(flows, baseDev, bc).filter((v) => Number(v) !== Number(spec.vid));
		const otherUnicast = [];
		const seenExtra = new Set();

		(flows || []).forEach((c) => {
			if (asFlag(c.multicast)) return;
			const sp = resolvePonFlowSpec(c, baseDev);

			if (sp.vid != null && isValidPonVid(sp.vid) && Number(sp.vid) !== Number(spec.vid) && !isPonDsaReserved(sp.vid, bc) && !seenExtra.has(Number(sp.vid))) {
				seenExtra.add(Number(sp.vid));
				otherUnicast.push({ vid: Number(sp.vid), dev: sp.dev, gemId: c.gem_id });
			}
		});

		let defaultPorts = [];

		if (existingBr?.lan_ports?.length) {
			defaultPorts = existingBr.lan_ports.slice();
		}
		else {
			const cands = lanPool.filter((p) => p.in_br_lan && !p.in_br_iptv && !p.other_bridge && !p.is_wan && !p.in_managed_bridge);

			if (cands.length >= 1 && brLanPorts.length > 1)
				defaultPorts = [ cands[cands.length - 1].name ];
		}

		const draft = {
			mode: existingBr?.mode === 'tagged' ? 'tagged' : 'untagged',
			lanVid: String(existingBr?.lan_vid || spec.vid || ''),
			ports: defaultPorts,
			extraChecked: {},
			extraLanVids: Object.fromEntries(otherUnicast.map((u) => [ u.vid, String(u.vid) ])),
			includeMcast: existingBr ? Number(existingBr.mcast_vid) > 0 : false,
			mcastVid: existingBr?.mcast_vid ? Number(existingBr.mcast_vid) : (mcCandidates[0] ?? null),
			detachWan: false
		};

		const portGridHost = E('div', {});
		const extraHost = E('div', {});
		const warnBanner = E('div', { 'class': 'wbz-banner warn', 'hidden': true });
		const cliPre = E('pre', { 'class': 'wbz-cli' });

		const form = makeForm([
			{ id: 'mode', label: 'Mode', type: 'combo', items: [
				{ value: 'untagged', text: 'Mode A: Untagged Direct (Downstream PPPoE without VLAN)' },
				{ value: 'tagged', text: 'Mode B: Tagged Trunk (Single-Wire Multi-VLAN; keeps br-lan)' }
			] },
			{ id: 'lan_vid', label: 'LAN Trunk VID', show: (v) => v.mode === 'tagged' },
			mcCandidates.length ? { id: 'include_mcast', label: 'Multicast', type: 'check', text: 'Join multicast VLAN ' + (draft.mcastVid || mcCandidates[0]) + ' into ' + targetBrName } : null,
			(bc.wan?.exists && bc.wan.auto && bc.wan.device === spec.dev) ? { id: 'detach_wan', label: 'WAN Conflict', type: 'check', text: 'Disable local network.wan before activating L2 bridge' } : null
		].filter(Boolean), {
			mode: draft.mode,
			lan_vid: draft.lanVid,
			include_mcast: draft.includeMcast,
			detach_wan: draft.detachWan
		}, {
			onChange: (vals) => {
				draft.mode = vals.mode;
				draft.lanVid = vals.lan_vid;
				draft.includeMcast = !!vals.include_mcast;
				draft.detachWan = !!vals.detach_wan;
				renderDynamic();
			}
		});

		function renderDynamic() {
			const chips = lanPool.map((p) => {
				const dis = p.in_br_iptv ? 'br-iptv' : p.other_bridge ? p.other_bridge : p.is_wan ? 'Ethernet WAN'
					: (draft.mode === 'untagged' && p.in_managed_bridge && p.in_managed_bridge !== targetBrName) ? p.in_managed_bridge : '';
				const sel = !dis && draft.ports.includes(p.name);
				const spd = p.carrier && p.speed > 0 ? (p.speed + 'M') : t('Down');
				const role = dis || (p.in_br_lan ? 'br-lan' : (p.in_managed_bridge || 'Idle'));

				return E('div', {
					'class': 'wbz-port-chip' + (sel ? ' sel' : '') + (dis ? ' dis' : ''),
					'click': dis ? null : () => {
						const idx = draft.ports.indexOf(p.name);

						if (idx === -1) draft.ports.push(p.name);
						else draft.ports.splice(idx, 1);
						renderDynamic();
					}
				}, [
					E('div', { 'class': 'wbz-port-chip-top' }, [ E('span', {}, [ p.name ]), E('span', {}, [ spd ]) ]),
					E('div', { 'class': 'wbz-port-chip-role' }, [ role ])
				]);
			});

			const availPool = [ ...new Set(brLanPorts.concat(existingBr?.mode === 'untagged' ? (existingBr.lan_ports || []) : [])) ];
			const remBrLan = draft.mode === 'untagged' ? availPool.filter((n) => !draft.ports.includes(n)) : availPool;

			portGridHost.replaceChildren(
				E('div', { 'class': 'wbz-muted', 'style': 'margin-bottom:4px' }, [ t('LAN Ports') + ':' ]),
				E('div', { 'class': 'wbz-port-grid' }, chips),
				draft.mode === 'untagged'
					? E('div', { 'class': 'wbz-muted', 'style': 'margin-top:4px' }, [ 'Remaining br-lan management ports: ' + (remBrLan.length ? remBrLan.join(', ') : '0 (anti-lockout blocked!)') ])
					: ''
			);

			if (draft.mode === 'tagged' && otherUnicast.length) {
				extraHost.replaceChildren(
					E('div', { 'class': 'wbz-muted', 'style': 'margin-bottom:4px' }, [ 'Batch Trunk VLANs (Single-Wire Multi-Service):' ]),
					...otherUnicast.map((u) => {
						const cb = E('input', { 'type': 'checkbox' });
						const inp = E('input', { 'type': 'text', 'class': 'wbf', 'style': 'width:80px', 'value': draft.extraLanVids[u.vid] });

						cb.checked = !!draft.extraChecked[u.vid];
						cb.addEventListener('change', () => { draft.extraChecked[u.vid] = cb.checked; syncCli(); });
						inp.addEventListener('input', () => { draft.extraLanVids[u.vid] = inp.value.trim(); syncCli(); });

						return E('div', { 'class': 'wbz-row', 'style': 'margin-bottom:4px' }, [
							cb, E('span', { 'class': 'wbz-mono' }, [ u.dev + ' (GEM ' + u.gemId + ') → LAN VID:' ]), inp
						]);
					})
				);
			}
			else {
				extraHost.replaceChildren();
			}

			if (draft.mode === 'untagged' && remBrLan.length < 1) {
				warnBanner.hidden = false;
				warnBanner.textContent = 'Anti-lockout guard: br-lan must retain at least 1 physical management port.';
			}
			else {
				warnBanner.hidden = true;
			}

			syncCli();
		}

		function getExtraPairs() {
			if (draft.mode !== 'tagged') return [];

			return otherUnicast.filter((u) => draft.extraChecked[u.vid]).map((u) => u.vid + ':' + (draft.extraLanVids[u.vid] || u.vid));
		}

		function syncCli() {
			const extra = getExtraPairs();
			const lines = [
				'zte-pon-mgr bind-bridge',
				'  mode=' + draft.mode + ' vid=' + spec.vid + (draft.mode === 'tagged' ? ' lan_vid=' + (draft.lanVid || spec.vid) : ''),
				'  ports="' + (draft.ports.join(' ') || '<none>') + '"'
			];

			if (extra.length) lines.push('  extra_vids="' + extra.join(',') + '"');
			if (draft.includeMcast && draft.mcastVid) lines.push('  mcast_vid=' + draft.mcastVid);
			if (bc.wan?.device === spec.dev) lines.push('  detach_wan=' + (draft.detachWan ? 1 : 0));

			cliPre.textContent = lines.join(' \\\n');
		}

		renderDynamic();

		const wrap = E('div', { 'style': 'width:calc(520 * var(--f));max-width:94vw;display:flex;flex-direction:column;gap:8px' }, [
			E('div', { 'class': 'wbz-banner info' }, [
				E('div', { 'class': 'wbz-row' }, [ E('b', {}, [ spec.dev + ' → ' + targetBrName ]), badge('PPU PC 607 · Max ' + maxBridges, 'ok') ]),
				E('span', {}, [ spec.hint ])
			]),
			warnBanner,
			form.el,
			portGridHost,
			extraHost,
			E('div', { 'class': 'wbz-muted' }, [ t('Controlled Backend Action Preview:') ]),
			cliPre
		]);

		const ok = await wb.dialog({
			title: t('Configure D-13 Optical L2 Bridge / Trunk'),
			ok: t('Bind Bridge'),
			body: wrap
		});

		form.destroy();
		if (!ok) return;

		if (!draft.ports.length)
			return ctx.event('Please select at least 1 physical LAN port.', 'warn');

		const availPool = [ ...new Set(brLanPorts.concat(existingBr?.mode === 'untagged' ? (existingBr.lan_ports || []) : [])) ];

		if (draft.mode === 'untagged' && availPool.filter((n) => !draft.ports.includes(n)).length < 1)
			return ctx.event('Anti-lockout guard: br-lan must retain at least 1 physical management port.', 'bad');

		const payload = {
			mode: draft.mode,
			vid: spec.vid,
			ports: draft.ports.join(' '),
			detach_wan: draft.detachWan ? 1 : 0
		};

		if (draft.mode === 'tagged') {
			payload.lan_vid = Number(draft.lanVid || spec.vid);
			const extra = getExtraPairs();

			if (extra.length) payload.extra_vids = extra.join(',');
		}
		if (draft.includeMcast && draft.mcastVid)
			payload.mcast_vid = draft.mcastVid;

		const r = await runAction(ctx, () => callPonBind('bind_bridge', payload), 'Saved and applied');

		if (r) onDone?.();
	};

	const openUnbindBridgeDialog = async (ctx, brInfo, onDone) => {
		const brName = brInfo?.bridge || ('br-pon-' + brInfo?.vid);
		const rawVid = brInfo?.vid != null && brInfo.vid !== '' ? Number(brInfo.vid) : (/^br-pon-([1-9]\d*)$/.test(brName) ? Number(brName.replace(/^br-pon-/, '')) : NaN);

		if (!isValidPonVid(rawVid))
			return ctx.event('Invalid managed bridge VLAN ID.', 'bad');

		const msg = t('Unbind selected bridge "%s"?').replace('%s', brName + ' (VLAN ' + rawVid + ')');

		if (!await confirmDialog('Unbind D-13 Optical Bridge', msg, 'Unbind & Restore', true))
			return;

		const r = await runAction(ctx, () => callPonBind('unbind_bridge', { vid: rawVid, bridge: brName }), 'Operation completed');

		if (r) onDone?.();
	};

	return {
		id: 'zte-pon', title: 'PON Access', icon: 'fiber',
		pages: { 'admin/network/zte-pon': '' },
		width: 1020, height: 680, minW: 640, minH: 420,
		custom: true,
		tabs: [
			{
				id: 'optical', title: 'Link & Optical',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const stateBadgeWrap = E('div', { 'class': 'wbz-row' });
					const pillBox = E('div', { 'class': 'wbz-pills' });
					const oltKv = kvGrid();
					const calibBadgeHost = E('span', {});
					const bosaStrip = E('div', { 'class': 'wbz-bosa' });
					const calibHint = E('div', { 'class': 'wbz-muted', 'hidden': true });

					const rxM = meterRow({ label: 'RX Power', unit: 'dBm', min: -35, max: -2, safeMin: -28, safeMax: -8 });
					const txM = meterRow({ label: 'TX Power', unit: 'dBm', min: -4, max: 8, safeMin: 0.5, safeMax: 5.5 });
					const biasM = meterRow({ label: 'TX Bias Current', unit: 'mA', min: 0, max: 90, safeMin: 5, safeMax: 70 });
					const tempM = meterRow({ label: 'Module Temp', unit: '°C', min: -10, max: 90, safeMin: 0, safeMax: 70 });
					const vccM = meterRow({ label: 'Supply Voltage', unit: 'V', min: 2.9, max: 3.7, safeMin: 3.13, safeMax: 3.47 });

					const sigGrid = E('div', { 'class': 'wbz-siggrid' });
					const physKv = kvGrid();
					const protoKv = kvGrid();

					const optGraph = signedGraph({
						min: -35, max: 10, step: 5, safeBand: [ -28, -8 ],
						fmt: (v) => Number(v).toFixed(1) + ' dBm',
						series: [ { name: 'RX Power', i: 0 }, { name: 'TX Power', i: 1 } ]
					}, ctx);

					const trafPathBadge = badge('pon', 'info');
					const graphCtor = fm.WGraph || fm.graph;
					let trafGraph = null;
					const trafMeter = createPonTrafficMeter(
						() => ({ status: shared.status, bindCtx: shared.bindCtx }),
						({ label }) => {
							trafPathBadge.replaceChildren(E('i', { 'class': 'wbz-dot' }), label);
							trafGraph?.update();
						}
					);

					trafGraph = graphCtor({
						min: 1000, step: 1, fmt: fmt.bps,
						live: () => trafMeter.hist,
						series: [ { name: 'Tx (Upstream)', i: 0 }, { name: 'Rx (Downstream)', i: 1 } ]
					});

					ctx.onDispose(() => trafGraph.destroy());

					const netWatch = data.watch([ 'netdev', 'ifdump' ], () => trafMeter.tick());

					ctx.onDispose(() => netWatch.stop());

					const sigCell = (label, ok, okTxt, badTxt, warnBad) => E('div', { 'class': 'wbz-sig' }, [
						E('span', { 'class': 'sk' }, [ label ]),
						badge(t(ok ? okTxt : badTxt), ok ? 'ok' : (warnBad ? 'warn' : 'err'))
					]);

					const doAct = (name, okMsg, confirmMsg) => async () => {
						if (confirmMsg && !await confirmDialog('PON Access', t(confirmMsg), name === 'stop' ? 'Stop Laser' : 'Confirm', name === 'stop' || name === 'reinit'))
							return;

						await runAction(ctx, () => callPon(name), okMsg);
						await loadStatus();
					};

					const loadStatus = async () => {
						try {
							const [ sRes, bRes, ponMap ] = await Promise.all([
								callPon('status_json'),
								callPon('bind_context').catch(() => ({ data: null })),
								uciRead('pon').catch(() => ({}))
							]);

							const d = sRes.data || {};
							const drv = d.driver || d.pon || d.link || {};
							const opt = d.optical || d.ddm || d.sfp || {};
							const fac = d.factory || d.onu || {};
							const pond = d.pond || d.daemon || null;
							const mainUci = uciFirst(ponMap, [ 'main' ], [ 'pon', 'main' ]) || {};

							shared.status = d;
							if (bRes?.data) shared.bindCtx = bRes.data;
							shared.ponUci = mainUci;
							errBox.hidden = true;

							const ponEnabled = asFlag(mainUci.enabled ?? '1');
							const txOn = asFlag(pick(drv, [ 'tx_enabled', 'tx_laser', 'laser_on' ]));
							const rxLos = drv.present === false || asFlag(pick(drv, [ 'rx_los', 'los' ]));
							const srvReady = asFlag(drv.service_ready) || pond?.backend_state === 'ready';
							const rawState = pick(drv, [ 'onu_state', 'onu_state_str', 'state_str', 'state' ], t('Stopped'));
							const stateStr = !drv.present ? t('Driver Unavailable')
								: (!ponEnabled && !txOn) ? t('PON Disabled')
								: (ONU_STATES[String(rawState)] || String(rawState));
							const stateTone = (!ponEnabled && !txOn) ? 'muted' : ponStateTone(drv);
							const modeText = ponModeLabel(drv.mode || mainUci.mode || 'xgpon', false);
							const modelStr = [ fac.model, fac.hw_ver ? '(' + fac.hw_ver + ')' : '' ].filter(Boolean).join(' ');
							const snStr = drv.sn || fac.sn || '';

							stateBadgeWrap.replaceChildren(
								badge(stateStr, stateTone, true),
								badge(modeText, 'info'),
								(!ponEnabled && !txOn) ? badge(t('Master Switch OFF'), 'muted') : badge(t(srvReady ? 'Datapath Ready' : 'Provisioning'), srvReady ? 'ok' : 'warn')
							);

							pillBox.replaceChildren(...[
								(!ponEnabled && !txOn) ? null : badge(t(rxLos ? 'Optical LOS' : 'Signal Present'), rxLos ? 'err' : 'ok'),
								badge(t(txOn ? 'TX Laser ON' : 'TX Laser OFF'), txOn ? 'ok' : 'muted'),
								modelStr ? badge(modelStr, 'muted') : null,
								snStr ? badge('SN: ' + snStr, 'muted') : null
							].filter(Boolean));

							const oltParts = pond ? [ pond.olt_vendor_id, pond.olt_equipment_id, pond.olt_version ].filter(Boolean) : [];
							const allocGem = (pond && (pond.active_alloc_id != null || pond.active_gem_id != null))
								? ((pond.active_alloc_id ?? '—') + ' / ' + (pond.active_gem_id ?? '—'))
								: '—';
							const loidLabel = (drv.loid ? (drv.loid + ' · ') : '') + formatPonAuthStatus(drv, pond);
							const ctrlPlane = pond ? (String(pond.protocol || 'omci').toUpperCase() + ' · ' + (pond.backend_state || 'idle')) : t('Stopped');

							oltKv.setRows([
								[ 'OLT Vendor / Ver', oltParts.length ? oltParts.join(' / ') : '—' ],
								[ 'ONU-ID', drv.onu_id || '—' ],
								[ 'EqD', drv.eqd !== undefined ? String(drv.eqd) : '—' ],
								[ 'Alloc / GEM', allocGem ],
								[ 'LOID / Auth', loidLabel ],
								[ 'Control Plane', ctrlPlane ],
								[ 'Factory Model / SN', [ fac.model, fac.sn ].filter(Boolean).join(' / ') || '—' ]
							]);

							const rx = asNum(pick(opt, [ 'rx_power_dbm', 'rx_power' ]));
							const tx = asNum(pick(opt, [ 'tx_power_dbm', 'tx_power' ]));
							const bias = asNum(pick(opt, [ 'tx_bias_ma', 'bias_ma', 'bias_current' ]));
							const temp = asNum(pick(opt, [ 'temp_c', 'temperature_c', 'temp' ]));
							const vcc = asNum(pick(opt, [ 'vcc_v', 'voltage_v', 'vcc' ]));
							const toneOf = (val, sMin, sMax, wMin, wMax) => val == null ? 'muted' : (val >= sMin && val <= sMax) ? 'ok' : (val >= wMin && val <= wMax) ? 'warn' : 'err';

							rxM.update(rx, rx != null ? rx.toFixed(2) + ' dBm' : (rxLos ? 'LOS' : '—'), rxLos ? 'err' : toneOf(rx, -28, -8, -30, -6));
							txM.update(tx, tx != null ? tx.toFixed(2) + ' dBm' : '—', !txOn ? 'muted' : toneOf(tx, 0.5, 5.5, -1, 6.5));
							biasM.update(bias, bias != null ? bias.toFixed(2) + ' mA' : '—', toneOf(bias, 5, 70, 2, 80));
							tempM.update(temp, temp != null ? temp.toFixed(1) + ' °C' : '—', toneOf(temp, 0, 70, -5, 80));
							vccM.update(vcc, vcc != null ? vcc.toFixed(3) + ' V' : '—', toneOf(vcc, 3.13, 3.47, 3.05, 3.55));

							const calStatus = opt.calib_busy ? 'busy' : (opt.calib_status || 'unknown');
							const calTone = (opt.calib_status === 'applied' || opt.calib_status === 'already_calibrated') ? 'ok'
								: (opt.calib_status === 'partition_present' || opt.calib_busy) ? 'warn' : 'err';

							calibBadgeHost.replaceChildren(badge(t('Calibration') + ': ' + calStatus, calTone));

							const bosaParts = [
								[ 'Chip', opt.chip || opt.calib_chip || '—' ],
								[ 'I2C', opt.i2c_bus !== undefined ? String(opt.i2c_bus) : '—' ],
								[ 'MTD', opt.calib_partition || '—' ],
								[ 'Bytes', opt.calib_bytes !== undefined ? String(opt.calib_bytes) : '—' ],
								[ 'A2', (opt.a2_status || '—') + (opt.a2_page ? ' (' + opt.a2_page + ')' : '') ],
								[ 'APD LUT', opt.apd_lut_head || '—' ]
							];

							if (opt.calib_source && opt.calib_source !== 'none')
								bosaParts.push([ 'Calib File', opt.calib_source + (opt.calib_mode_fallback ? ' (fallback)' : '') ]);

							const rxOff = Number(opt.ddm_rx_offset || 0), txOff = Number(opt.ddm_tx_offset || 0);

							if (Math.abs(rxOff) >= 0.005 || Math.abs(txOff) >= 0.005) {
								let offTxt = 'RX ' + (rxOff >= 0 ? '+' : '') + rxOff.toFixed(2) + ' / TX ' + (txOff >= 0 ? '+' : '') + txOff.toFixed(2) + ' dB';

								if (typeof(opt.rx_power_raw_dbm) == 'number' && typeof(opt.tx_power_raw_dbm) == 'number')
									offTxt += ' (raw ' + opt.rx_power_raw_dbm.toFixed(2) + ' / ' + opt.tx_power_raw_dbm.toFixed(2) + ' dBm)';
								bosaParts.push([ 'Offset', offTxt ]);
							}

							bosaStrip.replaceChildren(...bosaParts.map(([ k, v ]) => E('span', {}, [ k + ': ', E('b', {}, [ v ]) ])));
							calibHint.hidden = !(opt.calib_mode_fallback && opt.calib_source);
							if (!calibHint.hidden)
								calibHint.textContent = 'Single-mode XG-PON BOSA: using factory ' + opt.calib_source + ' for shared 1270 nm / 1577 nm optics.';

							const isEpon = !!(drv.epon || pond?.protocol === 'oam');
							const epon = drv.epon || {};
							const sigs = [
								sigCell('LOS', !asFlag(drv.rx_los), 'OK', 'ALARM', false),
								sigCell('OPSD', asFlag(drv.bosa_opsd), 'ON', 'OFF', true),
								sigCell('TX', txOn, 'ON', 'OFF', true),
								sigCell('PLL', asFlag(drv.pll_locked), 'LOCKED', 'UNLOCKED', false),
								sigCell('CDR', asFlag(drv.cdr_locked), 'LOCKED', 'UNLOCKED', true),
								sigCell('SYNC', asFlag(drv.ds_synced), 'LOCKED', 'UNLOCKED', true)
							];

							if (!isEpon) {
								sigs.push(sigCell('KEYS', asFlag(drv.keys_derived), 'OK', 'PENDING', true));
								sigs.push(sigCell('MIC', asFlag(drv.omci_mic_verified), 'VERIFIED', 'PENDING', true));
							}
							sigGrid.replaceChildren(...sigs);

							const omccHex = (pond && Number.isFinite(Number(pond.omcc_version))) ? ('0x' + Number(pond.omcc_version).toString(16)) : '—';

							if (isEpon) {
								physKv.setRows([
									[ 'SerDes Sequence', drv.serdes_sequence || '—' ],
									[ 'Init Stage', drv.init_stage || '—' ],
									epon.uopc_pre_gap !== undefined ? [ 'UOPC Gap / Sel0', (epon.uopc_pre_gap || '—') + ' / ' + (epon.uopc_fifo_sel0 || '—') ] : null,
									epon.red_fec_en !== undefined ? [ 'NPPT RED US FEC', t(epon.red_fec_en ? 'Enabled' : 'Disabled') ] : null
								]);

								const llidStr = (epon.registered && epon.assigned_llid !== undefined && epon.assigned_llid !== 65535)
									? (epon.assigned_llid + ' (0x' + Number(epon.assigned_llid).toString(16) + ')') : '—';
								const ctcStr = pond
									? ((pond.oam_discovery_complete ? 'Complete' : 'Pending') + ' · ' + (pond.oam_ctc_supported ? ('CTC ' + (pond.oam_ctc_version || '')) : (pond.oam_profile || 'ctc')))
									: '—';
								const churnStr = epon.churning_active
									? ('Active (idx=' + (epon.churning_key_idx || 0) + ', keys=' + fmt.num(epon.churning_keys_set || 0) + ')')
									: 'Inactive';
								const fecStr = (epon.fec_rx_en ? 'RX:ON' : 'RX:OFF') + ' / ' + (epon.fec_tx_en ? 'TX:ON' : 'TX:OFF')
									+ ' (corr=' + fmt.num(epon.fec_corr_cwds || 0) + ', uncorr=' + fmt.num(epon.fec_uncorr_blks || 0) + ')';

								protoKv.setRows([
									[ 'Assigned LLID', llidStr ],
									[ 'MPCP GATE (Disc / Norm)', fmt.num(epon.mpcp_rx_disgate || 0) + ' / ' + fmt.num(epon.mpcp_rx_norgate || 0) ],
									[ 'MPCP Reg / Req / Ack / Rpt', [ epon.mpcp_rx_register, epon.mpcp_tx_reg_req, epon.mpcp_tx_reg_ack, epon.mpcp_tx_report ].map((x) => fmt.num(x || 0)).join(' / ') ],
									[ 'OAM Discovery', ctcStr ],
									[ 'OAM RX / TX', fmt.num(epon.rx_oam_cnt ?? drv.omci_rx_cnt ?? 0) + ' / ' + fmt.num(epon.tx_oam_cnt ?? drv.omci_tx_cnt ?? 0) ],
									[ 'Triple Churning', churnStr ],
									[ 'FEC / Codewords', fecStr ],
									[ 'DS Sync / LLID Ctrl', (epon.dn_sync_reg || '—') + ' / ' + (epon.reg_state_reg || '—') ],
									[ 'Hardware IRQs', fmt.num(drv.irq_cnt || 0) ]
								]);
							}
							else {
								physKv.setRows([
									[ 'SerDes Sequence', drv.serdes_sequence || '—' ],
									[ 'Init Stage', drv.init_stage || '—' ],
									[ 'PON Tag', drv.pon_tag || '—' ],
									[ 'Enhanced Security', formatPonEnhSecurity(pond) ],
									[ 'OMCI TX / IK Mode', (drv.omci_tx_mode ?? '—') + ' / ' + (drv.omci_ik_mode ?? '—') ],
									[ 'OMCC Version', omccHex ]
								]);

								const rulesCnt = pond ? [ pond.tcont_count || 0, pond.gem_port_count || 0, pond.vlan_rule_count || 0 ].join(' / ') : '—';

								protoKv.setRows([
									[ 'PLOAM RX / TX', fmt.num(drv.ploam_rx_cnt || 0) + ' / ' + fmt.num(drv.ploam_tx_cnt || 0) ],
									[ 'Last PLOAM ID', drv.last_ploam_id || '—' ],
									[ 'OMCI RX / TX', fmt.num(drv.omci_rx_cnt || 0) + ' / ' + fmt.num(drv.omci_tx_cnt || 0) ],
									[ 'UGEM OMCC TX', fmt.num(drv.ugem_omcc_tx_pkts || 0) ],
									[ 'Hardware IRQs', fmt.num(drv.irq_cnt || 0) ],
									[ 'Key Ctrl / Reports', fmt.num(drv.key_ctrl_rx || 0) + ' / ' + fmt.num(drv.key_report_tx || 0) ],
									[ 'Deactivate / Disable-SN', fmt.num(drv.deactivate_cnt || 0) + ' / ' + fmt.num(drv.disable_sn_cnt || 0) ],
									[ 'FIFO / O5 Recoveries', fmt.num(drv.fifo_recoveries || 0) + ' / ' + fmt.num(drv.o5_stall_recoveries || 0) ],
									[ 'T-CONT / GEM / VLAN Rules', rulesCnt ],
									[ 'OMCI Parse Errors', fmt.num(pond?.parse_errors || 0) ]
								]);
							}

							if (rx != null || tx != null)
								optGraph.push([ rx, tx ]);

							trafMeter.tick();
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
						{ icon: 'reset', text: 'Reinit Port', click: doAct('reinit', 'Operation completed', 'Re-initializing the PON MAC & SerDes will temporarily drop the optical link and PPPoE sessions. Continue?') },
						{ icon: 'stop', text: 'Stop Laser', icls: 'red', click: doAct('stop', 'Operation completed', 'Stop optical TX laser? This will immediately disconnect PON uplink.') },
						'|',
						{ icon: 'reload', text: 'Refresh', click: loadStatus },
						autoSw,
						'>',
						origPageBtn('admin/network/zte-pon', ctx)
					]);

					const topRow = E('div', { 'class': 'wbz-kpis cols3' }, [
						card('ONU State', 'fiber', [ stateBadgeWrap, pillBox, oltKv ]),
						card('Optical Transceiver Telemetry (SFF-8472 DDM)', 'temp', [ rxM, txM, biasM, tempM, vccM, bosaStrip, calibHint ], [ calibBadgeHost ])
					]);

					const midRow = E('div', { 'class': 'wbz-form-cols cols2' }, [
						card('Physical Layer & Security', 'lock', [ sigGrid, physKv ]),
						card('Protocol & Reliability Counters', 'diag', [ protoKv ])
					]);

					const graphRow = E('div', { 'class': 'wbz-graphs' }, [
						card('Optical Power (dBm)', 'graph', [ optGraph.el ]),
						card('PON Traffic', 'conns', [ trafGraph.el ], [ trafPathBadge ])
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar,
						E('div', { 'class': 'wbz-scroll' }, [ errBox, topRow, midRow, graphRow ])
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
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const diagHost = E('div', { 'style': 'display:flex;flex-direction:column;gap:6px' });
					const oltVlanBadge = E('span', {});
					const l2MetaHost = E('span', { 'class': 'wbz-row' });

					const flowCols = [
						{ id: 'type', text: 'Type' },
						{ id: 'alloc', text: 'Alloc ID', align: 'right' },
						{ id: 'gem', text: 'GEM ID' },
						{ id: 'uni', text: 'UNI VID', align: 'right' },
						{ id: 'ani', text: 'ANI VID', align: 'right' },
						{ id: 'act', text: 'VLAN Action' },
						{ id: 'pbit', text: 'P-Bit Mask' },
						{ id: 'aes', text: 'Encryption' },
						{ id: 'occ', text: 'Current Binding' }
					];
					const brCols = [
						{ id: 'br', text: 'Bridge' },
						{ id: 'pon', text: 'PON Port' },
						{ id: 'ports', text: 'LAN Trunk / Ports' },
						{ id: 'vlan', text: 'UNI → ANI VLAN' },
						{ id: 'gem', text: 'GEM / USCH QID' },
						{ id: 'fdb', text: 'HW FDB' },
						{ id: 'cnt', text: 'HW GEM RX / TX' }
					];
					const ndCols = [
						{ id: 'name', text: 'Interface' },
						{ id: 'role', text: 'Role' },
						{ id: 'state', text: 'Link State' },
						{ id: 'car', text: 'Carrier' },
						{ id: 'rx', text: 'RX Packets / Bytes', align: 'right' },
						{ id: 'tx', text: 'TX Packets / Bytes', align: 'right' }
					];

					let curFlows = [];
					const flowTbl = makeTable({
						key: 'z.pon.flows', live: false,
						onOpen: (r) => {
							const f = r.raw;
							const sp = resolvePonFlowSpec(f, getBaseDev());

							if (asFlag(f.multicast))
								openIptvBindDialog(ctx, f, sp, 'multicast', curFlows, loadAll);
							else
								openWanBindDialog(ctx, f, sp, curFlows, loadAll);
						}
					}, ctx);
					const brTbl = makeTable({
						key: 'z.pon.l2br', live: false,
						onOpen: (r) => r.raw && openUnbindBridgeDialog(ctx, r.raw, loadAll)
					}, ctx);
					const ndTbl = makeTable({ key: 'z.pon.nd', live: false }, ctx);

					const getFlowOccText = (flow, spec, st, bc) => {
						const ponDev = getBaseDev();
						const isMc = asFlag(flow.multicast);
						const parts = [];
						const wan = bc.wan || {};

						if (!isMc && wan.exists && wan.auto && wan.device === spec.dev) {
							parts.push('WAN (' + String(wan.proto || 'dhcp').toUpperCase() + getPonWanIpv6Suffix(wan) + ')');
							if (getPonWanFirewallIssue(bc, ponDev))
								parts.push('!No FW WAN');
						}

						findPonCustomL3ForDev(spec.dev, bc).forEach((c) => {
							parts.push(c.name + ' (' + String(c.proto || 'l3').toUpperCase() + ')');
						});

						if (spec.vid != null) {
							if (matchPonIptvVid(spec.vid, 'unicast', isMc, ponDev, bc))
								parts.push('IPTV VLAN');
							if (matchPonIptvVid(spec.vid, 'multicast', isMc, ponDev, bc))
								parts.push('IPTV Multicast');

							const seen = new Set();

							findPonManagedBridgesForVid(spec.vid, isMc, bc).forEach((b) => {
								seen.add(b.bridge);
								const modeTxt = b.mode === 'tagged' ? 'Trunk' : 'Untagged';
								const pTxt = b.lan_ports?.length ? b.lan_ports.join(',') : b.bridge;

								parts.push('D-13 (' + pTxt + ' ' + modeTxt + ')');
							});

							(st?.l2br?.slots || []).forEach((s) => {
								if (!seen.has(s.bridge) && (s.pon_ifname === spec.dev || (isMc && s.mcast_ifname === spec.dev))) {
									seen.add(s.bridge);
									parts.push('D-13 (' + s.bridge + ')');
								}
							});
						}

						return parts.length ? parts.join(' · ') : t('Unbound');
					};

					const loadAll = async () => {
						try {
							const [ sRes, cRes, lRes ] = await Promise.all([
								callPon('status_json'),
								callPon('bind_context').catch(() => ({ data: {} })),
								callPon('l2br_json').catch(() => ({ data: {} }))
							]);

							errBox.hidden = true;
							const st = sRes.data || {};
							const bc = cRes.data || {};
							const l2 = lRes.data || st.l2br || {};

							st.l2br = l2;
							shared.status = st;
							shared.bindCtx = bc;

							const baseDev = getBaseDev();

							curFlows = Array.isArray(st.datapath?.candidates) ? st.datapath.candidates : [];

							const banners = [];
							const fwIssue = getPonWanFirewallIssue(bc, baseDev);

							if (fwIssue) {
								banners.push(E('div', { 'class': 'wbz-banner warn' }, [
									E('div', { 'class': 'wbz-row' }, [
										E('b', {}, [ 'Missing Firewall WAN Zone: ' + fwIssue.ifaces.join(', ') + ' (' + fwIssue.device + ')' ]),
										!fwIssue.noWanZone ? wb.btn({
											text: 'Fix via Quick Bind WAN', cls: 'accent',
											click: () => {
												const hit = curFlows.find((f) => !asFlag(f.multicast) && resolvePonFlowSpec(f, baseDev).dev === fwIssue.device) || { gem_id: '-', multicast: 0 };
												const sp = resolvePonFlowSpec(hit, baseDev);

												openWanBindDialog(ctx, hit, sp.dev === fwIssue.device ? sp : Object.assign({}, sp, { dev: fwIssue.device }), curFlows, loadAll);
											}
										}) : '',
										wb.btn({ text: t('Firewall'), cls: 'flat', click: () => nat.open('@firewall') })
									])
								]));
							}

							const unzonedL3 = Array.isArray(bc.custom_l3_ifaces) ? bc.custom_l3_ifaces.filter((c) => c?.name && !c.firewall_zone) : [];

							if (unzonedL3.length) {
								banners.push(E('div', { 'class': 'wbz-banner warn' }, [
									E('span', {}, [ 'Custom PON L3 interface without firewall zone: ' + unzonedL3.map((c) => c.name + ' (' + c.device + ')').join(', ') ])
								]));
							}
							diagHost.replaceChildren(...banners);

							const derivedVids = [];

							curFlows.forEach((f) => {
								const sp = resolvePonFlowSpec(f, baseDev);

								if (sp.vid != null && !derivedVids.includes(sp.vid))
									derivedVids.push(sp.vid);
							});
							const oltVlans = st.pond?.vlan_ids?.length ? st.pond.vlan_ids.join(', ') : derivedVids.join(', ');

							oltVlanBadge.replaceChildren(oltVlans ? badge('OLT VLANs: ' + oltVlans, 'info') : '');

							flowTbl.setRows(flowCols, curFlows.map((f, i) => {
								const isMc = asFlag(f.multicast);
								const sp = resolvePonFlowSpec(f, baseDev);
								const occ = getFlowOccText(f, sp, st, bc);

								return {
									id: 'f' + i + '_' + (f.gem_id ?? i),
									raw: f,
									spec: sp,
									v: {
										type: { t: t(isMc ? 'Multicast' : 'Unicast'), icon: 'fiber', icls: isMc ? 'orange' : 'cyan' },
										alloc: isMc ? '—' : String(f.alloc_id ?? ''),
										gem: String(f.gem_id ?? '') + ' (0x' + Number(f.gem_id || 0).toString(16) + ')',
										uni: formatPonVid(f.uni_vid !== undefined ? f.uni_vid : f.vlan_id),
										ani: formatPonVid(f.ani_vid !== undefined ? f.ani_vid : f.vlan_id),
										act: String(f.vlan_act_str || 'PASS').toUpperCase(),
										pbit: formatPonPbitMask(f.pbit_mask),
										aes: asFlag(f.aes_enable) ? 'AES-128' : t('Plain'),
										occ
									}
								};
							}), 'Waiting for OLT OMCI/OAM provisioning...');

							const managed = Array.isArray(bc.managed_bridges) ? bc.managed_bridges : [];
							const slots = Array.isArray(l2.slots) ? l2.slots : [];
							const slotMap = Object.fromEntries(slots.filter((s) => s?.bridge).map((s) => [ s.bridge, s ]));
							const merged = [];
							const seenBr = new Set();

							managed.forEach((m) => { seenBr.add(m.bridge); merged.push({ m, s: slotMap[m.bridge] || null }); });
							slots.forEach((s) => { if (s?.bridge && !seenBr.has(s.bridge)) { seenBr.add(s.bridge); merged.push({ m: null, s }); } });

							const armed = asFlag(l2.ppu_armed);

							l2MetaHost.replaceChildren(
								badge(t(armed ? 'PPU Armed' : 'Standby'), armed ? 'ok' : 'warn'),
								badge('HW FDB: ' + Number(l2.fdb_hw_programmed || 0) + ' / ' + Number(l2.fdb_cache_used || 0), 'info'),
								bc.br_lan_ports?.length ? badge('br-lan: ' + bc.br_lan_ports.join(','), 'muted') : ''
							);

							brTbl.setRows(brCols, merged.map(({ m, s }, idx) => {
								const brName = m?.bridge || s?.bridge || ('br' + idx);
								const ponPort = ((s?.pon_ifname || m?.pon_dev || '—') + ((s?.mcast_ifname || m?.mcast_dev) ? ' + ' + (s?.mcast_ifname || m?.mcast_dev) : ''));
								const lanPortsTxt = m?.lan_ifnames?.length
									? (m.lan_ifnames.join(', ') + (m.mode === 'tagged' ? ' (Trunk)' : ' (' + t('Untagged') + ')'))
									: (s?.lan_ports || '—');
								const vlanTxt = s
									? ((s.uni_vid ? s.uni_vid : 'Untagged') + ' → ' + (s.wire_vid ?? '—') + ' (' + String(s.vlan_act || 'pass').toUpperCase() + ', P' + Number(s.pon_pcp || 0) + ')')
									: (m ? ((m.mode === 'tagged' ? 'VID ' + m.lan_vid : 'Untagged') + ' → ' + m.vid) : '—');
								const gemTxt = s ? ((s.gem_id ?? 0) + ' / Q' + (s.usch_qid ?? 0)) : 'Pending';
								const fdbTxt = s ? ((s.fdb_hw_active || 0) + ' / ' + (s.fdb_learned || 0)) : '0 / 0';
								const cntTxt = s
									? ((Number(s.tx_mon_slot) >= 0 || Number(s.rx_mon_slot) >= 0)
										? (fmt.num(s.drsmt_rx_pkts || 0) + ' / ' + fmt.num(s.ugem_tx_pkts || 0))
										: (fmt.num(l2.pon_sta_rx_pkts || 0) + ' / ' + fmt.num(l2.pon_sta_tx_pkts || 0)))
									: '—';
								const fbVid = (!m && /^br-pon-([1-9]\d*)$/.test(brName)) ? Number(brName.replace(/^br-pon-/, '')) : NaN;

								return {
									id: brName,
									raw: m || (isValidPonVid(fbVid) ? { bridge: brName, vid: fbVid } : null),
									v: {
										br: { t: brName, icon: 'brdg', icls: 'green' },
										pon: ponPort,
										ports: lanPortsTxt,
										vlan: vlanTxt,
										gem: gemTxt,
										fdb: fdbTxt,
										cnt: cntTxt
									}
								};
							}), 'No pure-L2 optical bridge active.');

							const ndRows = [];
							const nets = st.netdevs || {};

							if (nets.pon?.present)
								ndRows.push({ role: t('PON Base'), d: nets.pon });
							(nets.vlans || []).forEach((v) => ndRows.push({ role: t('VLAN Subif'), d: v }));

							const roleMap = {};
							const addRole = (dev, r) => {
								if (!dev || !r) return;
								(roleMap[dev] = roleMap[dev] || []);
								if (!roleMap[dev].includes(r)) roleMap[dev].push(r);
							};

							if (bc.wan?.exists && bc.wan.auto && bc.wan.device)
								addRole(bc.wan.device, 'wan' + getPonWanIpv6Suffix(bc.wan));
							(bc.custom_l3_ifaces || []).forEach((c) => addRole(c.device, c.name + ' (' + String(c.proto || 'l3').toUpperCase() + ')'));
							if (bc.iptv?.installed) {
								if (bc.iptv.vlan_id) addRole(baseDev + '.' + bc.iptv.vlan_id, 'zte_iptv');
								if (bc.iptv.mcast_vlan) addRole(baseDev + '.' + bc.iptv.mcast_vlan, 'zte_iptv (mcast)');
							}
							managed.forEach((b) => {
								if (b.pon_dev) addRole(b.pon_dev, b.bridge);
								if (b.mcast_dev) addRole(b.mcast_dev, b.bridge + ' (mcast)');
							});

							ndTbl.setRows(ndCols, ndRows.map(({ role, d: nd }) => {
								const extra = roleMap[nd.name] || [];

								return {
									id: nd.name,
									v: {
										name: { t: nd.name, icon: 'iface', icls: (nd.operstate === 'up' || nd.carrier === 1) ? 'green' : 'fade' },
										role: role + (extra.length ? ' (' + extra.join(' · ') + ')' : ''),
										state: String(nd.operstate || 'down').toUpperCase(),
										car: nd.carrier === 1 ? 'UP' : 'NO CARRIER',
										rx: fmt.num(nd.rx_packets || 0) + ' / ' + fmt.bytes(nd.rx_bytes || 0),
										tx: fmt.num(nd.tx_packets || 0) + ' / ' + fmt.bytes(nd.tx_bytes || 0)
									}
								};
							}));
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const pickFlow = (wantMcast) => {
						const sel = flowTbl.selected()[0];

						if (sel?.raw && (wantMcast == null || asFlag(sel.raw.multicast) === wantMcast))
							return { flow: sel.raw, spec: sel.spec };

						const hit = curFlows.find((f) => wantMcast == null || asFlag(f.multicast) === wantMcast) || curFlows[0];

						if (!hit) {
							const baseDev = getBaseDev();

							return { flow: { gem_id: '-', multicast: !!wantMcast }, spec: resolvePonFlowSpec({}, baseDev) };
						}

						return { flow: hit, spec: resolvePonFlowSpec(hit, getBaseDev()) };
					};

					const bar = toolbar([
						{ icon: 'globe', text: 'Bind WAN', cls: 'accent', click: () => { const p = pickFlow(false); openWanBindDialog(ctx, p.flow, p.spec, curFlows, loadAll); } },
						{ icon: 'iptv', text: 'Bind IPTV', click: () => {
							const sel = flowTbl.selected()[0];

							if (sel?.raw && asFlag(sel.raw.multicast))
								return openIptvBindDialog(ctx, sel.raw, sel.spec, 'multicast', curFlows, loadAll);
							const p = pickFlow(false);

							if (p.spec.vid == null)
								return ctx.event('Select a tagged VLAN flow (1–4094) first.', 'warn');
							openIptvBindDialog(ctx, p.flow, p.spec, 'unicast', curFlows, loadAll);
						} },
						{ icon: 'brdg', text: 'Bridge to LAN', click: () => {
							const p = pickFlow(false);

							if (p.spec.vid == null)
								return ctx.event('Select a tagged unicast VLAN flow (1–4094) to configure a D-13 bridge.', 'warn');
							openBridgeBindDialog(ctx, p.flow, p.spec, curFlows, loadAll);
						} },
						{ icon: 'close', text: 'Unbind & Restore', icls: 'red', click: () => {
							const b = brTbl.selected()[0]?.raw || (shared.bindCtx?.managed_bridges || [])[0];

							if (!b)
								return ctx.event('Select an active managed D-13 bridge first.', 'warn');
							openUnbindBridgeDialog(ctx, b, loadAll);
						} },
						'|',
						{ icon: 'reload', text: 'Refresh', click: loadAll },
						'>',
						origPageBtn('admin/network/zte-pon', ctx)
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar,
						E('div', { 'class': 'wbz-scroll' }, [
							errBox,
							diagHost,
							card('Provisioned XGEM / T-CONT / VLAN Flows', 'fiber', [
								E('div', { 'class': 'wbz-tblhost', 'style': 'min-height:165px;height:185px' }, [ flowTbl.el ])
							], [ oltVlanBadge ]),
							card('Optical L2 Bridge Hardware Offload (D-13)', 'brdg', [
								E('div', { 'class': 'wbz-tblhost', 'style': 'min-height:120px;height:135px' }, [ brTbl.el ])
							], [ l2MetaHost ]),
							card('PON Network Interfaces & VLAN Offload', 'iface', [
								E('div', { 'class': 'wbz-tblhost', 'style': 'min-height:115px;height:130px' }, [ ndTbl.el ])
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
					const modeWarnBox = E('div', { 'class': 'wbz-banner warn', 'hidden': true });
					const facStrip = E('div', { 'class': 'wbz-strip' });

					let ponSid = 'main';
					let supportedModes = PON_MODE_ORDER.slice();
					let curMode = 'xgpon';
					const isEponMode = () => [ 'epon', '10gepon_asym', '10gepon_sym' ].includes(curMode);
					const isXponMode = () => !isEponMode();

					const onModeSync = (vals) => {
						if (vals && vals.mode) {
							curMode = normalizePonMode(vals.mode) || 'xgpon';
							fId.set({}, false);
							fSec.set({}, false);
						}
					};

					const fLink = makeForm([
						{ id: 'enabled', label: 'PON Optical Master Switch', type: 'check', text: 'Enabled', def: false },
						{ id: 'mode', label: 'PON Operating Mode', type: 'combo', items: PON_MODE_ORDER.map((m) => ({ value: m, text: ponModeLabel(m, true) })) },
						{ id: 'device', label: 'PON Network Interface', placeholder: 'pon' },
						{ id: 'auto_calibrate', label: 'Auto-Apply BOSA Calibration', type: 'check', text: 'Enabled', def: true },
						{ id: 'i2c_bus', label: 'Optical I2C Bus Override', placeholder: 'Auto-detect' },
						{ id: 'ddm_rx_offset', label: 'RX Optical Power Offset (dB)', placeholder: '0', post: 'dB' },
						{ id: 'ddm_tx_offset', label: 'TX Optical Power Offset (dB)', placeholder: '0', post: 'dB' },
						{ id: 'ge_ports', label: 'Reported UNI GE Ports', placeholder: '4' }
					], {}, { onChange: onModeSync });

					const fAuth = makeForm([
						{ id: 'serial_number', label: 'PON Serial Number (SN)', placeholder: '12-char ASCII+Hex or 16-hex' },
						{ id: 'pon_mac', label: 'PON MAC Address', placeholder: 'AA:BB:CC:DD:EE:FF' },
						{ id: 'loid', label: 'LOID (Logical ONU ID)' },
						{ id: 'loid_password', label: 'LOID Password', type: 'secret', ctx },
						{ id: 'registration_id', label: 'Registration ID / PLOAM Password', type: 'secret', ctx },
						{ id: 'operator_id', label: 'Operator ID (OMCI ME 256)', placeholder: 'CTC' }
					], {}, { ctx });

					const fId = makeForm([
						{ id: 'vendor_id', label: 'Vendor ID (4 ASCII chars)', placeholder: 'ZTEG' },
						{ id: 'equipment_id', label: 'Equipment ID / Model', placeholder: 'ZX279133-ONU' },
						{ id: 'hardware_version', label: 'Hardware Version', placeholder: 'V1.1' },
						{ id: 'software_version_a', label: 'Software Version (Bank A)', placeholder: 'V6.0.10P1N1' },
						{ id: 'software_version_b', label: 'Software Version (Bank B)', placeholder: 'V6.0.10P1N1' },
						{ id: 'omcc_version', label: 'OMCC Protocol Version', type: 'combo', custom: true, show: () => isXponMode(), items: [
							{ value: '', text: 'Auto (Mode Default)' },
							{ value: '0x86', text: '0x86 (ITU-T G.984/G.988 Baseline)' },
							{ value: '0xa0', text: '0xa0 (ITU-T G.988 Base / GPON)' },
							{ value: '0xb0', text: '0xb0 (G.988 Extended)' },
							{ value: '0xb4', text: '0xb4 (G.988 XG-PON / XGS-PON)' },
							{ value: '0xc0', text: '0xc0 (G.988 Extended v2)' }
						] },
						{ id: 'oam_operator', label: 'EPON OAM Profile', type: 'combo', show: () => isEponMode(), items: [
							{ value: 'ctc', text: 'China Telecom (CTC)' },
							{ value: 'cmcc', text: 'China Mobile (CMCC)' },
							{ value: 'cucc', text: 'China Unicom (CUCC)' },
							{ value: 'standard', text: 'IEEE 802.3ah Standard' }
						] },
						{ id: 'epon_auth_mode', label: 'EPON Authentication Mode', type: 'combo', show: () => isEponMode(), items: [
							{ value: 'auto', text: 'Auto (LOID if configured, else MAC NAK)' },
							{ value: 'loid', text: 'CTC LOID + Password' },
							{ value: 'mac', text: 'MAC-only (skip CTC LOID & 60s silence)' }
						] },
						{ id: 'ctc_oui', label: 'EPON Extended OAM OUI', placeholder: '111111', show: () => isEponMode() },
						{ id: 'onu_model', label: 'EPON Short Model (c7/0001)', placeholder: '769E', show: () => isEponMode() }
					]);

					const fSec = makeForm([
						{ id: 'disable_enhanced_security', label: 'Disable Enhanced Security (ME 332)', type: 'check', text: 'Enabled', def: false, show: () => isXponMode() },
						{ id: 'enh_sec_mode', label: 'Enhanced Security Handshake Mode', type: 'combo', show: () => isXponMode(), items: [
							{ value: 'auto', text: 'Auto (Recommended)' },
							{ value: 'itu-hmac-sha256', text: 'ITU-HMAC-SHA256 (Huawei MA5800)' },
							{ value: 'itu', text: 'Standard ITU-T G.988 (16-byte)' },
							{ value: 'zte', text: 'ZTE OLT Compatibility (17-byte)' }
						] },
						{ id: 'enh_sec_psk', label: 'Enhanced Security PSK', type: 'secret', placeholder: 'sn_sn', show: () => isXponMode(), ctx },
						{ id: 'omci_tx_mode', label: 'Kernel OMCI TX Channel', type: 'combo', show: () => isXponMode(), items: [
							{ value: '5', text: '5 — Dual Auto (Recommended)' },
							{ value: '0', text: '0 — Native Hardware FIFO' },
							{ value: '1', text: '1 — UGEM DMA Ring' },
							{ value: '2', text: '2 — Hybrid Mirror' }
						] },
						{ id: 'omci_ik_mode', label: 'OMCI Integrity Key (IK) Activation', type: 'combo', show: () => isXponMode(), items: [
							{ value: '1', text: '1 — Activate After Next TX (Recommended)' },
							{ value: '0', text: '0 — Activate Immediately' },
							{ value: '2', text: '2 — Delayed Compatibility' }
						] }
					], {}, { ctx });

					const stripItem = (k, v) => E('span', { 'class': 'wbz-strip-it' }, [
						E('span', { 'class': 'k' }, [ t(k) + ':' ]),
						E('span', { 'class': 'v' }, [ v || '—' ])
					]);

					const normalizeMac = (s) => {
						const raw = String(s || '').trim();

						if (!raw) return '';
						const hex = raw.replace(/[:-]/g, '').toUpperCase();

						return /^[0-9A-F]{12}$/.test(hex) ? hex.match(/.{2}/g).join(':') : raw.toUpperCase();
					};

					const validateParams = (v1, v2, v3, v4) => {
						if (v1.device && !/^[a-zA-Z0-9_.-]{1,15}$/.test(v1.device))
							return 'Invalid PON Linux interface name (1–15 chars).';
						if (v1.i2c_bus && !/^\d+$/.test(v1.i2c_bus))
							return 'Optical I2C bus must be a non-negative integer.';
						for (const [ lbl, dv ] of [ [ 'RX offset', v1.ddm_rx_offset ], [ 'TX offset', v1.ddm_tx_offset ] ]) {
							if (dv !== '') {
								const n = Number(dv);

								if (!/^[+-]?(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(dv) || !Number.isFinite(n) || n < -20 || n > 20)
									return lbl + ' must be between -20 and +20 dB (up to 2 decimal places).';
							}
						}
						if (v1.ge_ports && (!/^[1-8]$/.test(v1.ge_ports)))
							return 'Reported UNI GE Ports must be an integer between 1 and 8.';
						if (v2.serial_number && !(/^[A-Za-z0-9]{4}[0-9A-Fa-f]{8}$/.test(v2.serial_number) || /^[0-9A-Fa-f]{16}$/.test(v2.serial_number)))
							return 'PON Serial Number must be 12-char ASCII+Hex (e.g. ZTEG12345678) or 16-digit Hex.';
						if (v2.pon_mac) {
							const hex = v2.pon_mac.replace(/[:-]/g, '');

							if (!/^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$|^[0-9A-Fa-f]{12}$/.test(v2.pon_mac) || /^0{12}$/.test(hex) || (parseInt(hex.slice(0, 2), 16) & 1) !== 0)
								return 'PON MAC Address must be a valid non-zero unicast MAC address.';
						}
						if (v2.registration_id && !(v2.registration_id.length <= 36 || (/^[0-9A-Fa-f]{2,72}$/.test(v2.registration_id) && v2.registration_id.length % 2 === 0)))
							return 'Registration ID must be up to 36 ASCII chars or an even-length hex string (max 72 hex chars).';
						if (v3.vendor_id && v3.vendor_id.length !== 4)
							return 'Vendor ID must be exactly 4 ASCII characters.';
						if (isXponMode() && v3.omcc_version) {
							const n = Number(v3.omcc_version);

							if (!Number.isFinite(n) || Math.floor(n) !== n || n < 0x80 || n > 0xff)
								return 'OMCC Version must be between 0x80 and 0xff (e.g. 0xa0 or 0xb4).';
						}
						if (isEponMode() && v3.ctc_oui && !/^[0-9A-Fa-f]{6}$/.test(v3.ctc_oui))
							return 'EPON Extended OAM OUI must be 6 hexadecimal digits (e.g. 111111).';
						if (isXponMode() && v4.enh_sec_psk && !(/^(sn_sn|auto|zero|zeros)$/i.test(v4.enh_sec_psk) || /^[0-9A-Fa-f]{32}$/.test(v4.enh_sec_psk)))
							return 'Enhanced Security PSK must be "sn_sn", "zero", or a 32-character hex key.';

						return '';
					};

					const loadUci = async () => {
						try {
							const [ sRes, ponCfg, netCfg ] = await Promise.all([
								callPon('status_json').catch(() => ({ data: shared.status || {} })),
								uciRead('pon'),
								uciRead('network')
							]);

							const st = sRes.data || {};
							const fac = st.factory || {};
							const ponName = st.netdevs?.pon?.name || 'pon';
							const main = uciFirst(ponCfg, [ 'main' ], [ 'pon', 'main', 'global' ]) || {};

							shared.status = st;
							shared.ponUci = main;
							errBox.hidden = true;
							ponSid = main['.name'] || 'main';
							supportedModes = resolveSupportedPonModes(st);

							const modeCombo = fLink.el.querySelector('.wbcombo');

							if (modeCombo?.setItems)
								modeCombo.setItems(supportedModes.map((m) => ({ value: m, text: ponModeLabel(m, true) })), clampSupportedPonMode(main.mode || 'xgpon', supportedModes));

							facStrip.replaceChildren(
								stripItem('Factory Model', fac.model),
								stripItem('Factory SN', fac.sn),
								stripItem('Hardware Ver', fac.hw_ver),
								stripItem('Vendor ID', fac.vendor_id),
								stripItem('Factory MAC', fac.mac),
								stripItem('Detected PON Netdev', ponName)
							);

							const rawSavedMode = normalizePonMode(main.mode);
							const clampedMode = clampSupportedPonMode(rawSavedMode || 'xgpon', supportedModes);

							curMode = clampedMode;
							if (rawSavedMode && !supportedModes.includes(rawSavedMode)) {
								modeWarnBox.hidden = false;
								modeWarnBox.textContent = 'Unsupported saved PON mode "' + ponModeLabel(rawSavedMode, true) + '" for this optical module; switched to "' + ponModeLabel(clampedMode, true) + '". Click Save & Apply to update.';
							}
							else {
								modeWarnBox.hidden = true;
							}

							const targetDev = String(main.device || ponName || 'pon').trim() || 'pon';
							const devSecs = uciList(netCfg, 'device').filter((s) => s.name === targetDev);
							const bareIfSecs = uciList(netCfg, 'interface').filter((s) => (s.device || s.ifname) === targetDev && s.proto && s.proto !== 'none');
							const curMac = (devSecs.slice().reverse().find((s) => s.macaddr)?.macaddr)
								|| (bareIfSecs.slice().reverse().find((s) => s.macaddr)?.macaddr)
								|| main.macaddr || main.pon_mac || '';

							fLink.set({
								enabled: asFlag(main.enabled ?? '0'),
								mode: clampedMode,
								device: main.device ?? '',
								auto_calibrate: asFlag(main.auto_calibrate ?? '1'),
								i2c_bus: main.i2c_bus ?? '',
								ddm_rx_offset: main.ddm_rx_offset ?? '',
								ddm_tx_offset: main.ddm_tx_offset ?? '',
								ge_ports: main.ge_ports ?? ''
							}, true);

							fAuth.set({
								serial_number: main.serial_number ?? '',
								pon_mac: curMac,
								loid: main.loid ?? '',
								loid_password: main.loid_password ?? '',
								registration_id: main.registration_id ?? '',
								operator_id: main.operator_id ?? ''
							}, true);

							fId.set({
								vendor_id: main.vendor_id ?? '',
								equipment_id: main.equipment_id ?? '',
								hardware_version: main.hardware_version ?? '',
								software_version_a: main.software_version_a ?? '',
								software_version_b: main.software_version_b ?? '',
								omcc_version: main.omcc_version ?? '',
								oam_operator: main.oam_operator || 'ctc',
								epon_auth_mode: main.epon_auth_mode || 'auto',
								ctc_oui: main.ctc_oui ?? '',
								onu_model: main.onu_model ?? ''
							}, true);

							fSec.set({
								disable_enhanced_security: asFlag(main.disable_enhanced_security ?? '0'),
								enh_sec_mode: main.enh_sec_mode || 'auto',
								enh_sec_psk: main.enh_sec_psk ?? '',
								omci_tx_mode: main.omci_tx_mode || '5',
								omci_ik_mode: main.omci_ik_mode || '1'
							}, true);
						}
						catch (e) {
							errBox.hidden = false;
							errBox.textContent = cleanErr(e);
						}
					};

					const saveAndApply = async () => {
						const v1 = fLink.get(), v2 = fAuth.get(), v3 = fId.get(), v4 = fSec.get();
						const valErr = validateParams(v1, v2, v3, v4);

						if (valErr) {
							errBox.hidden = false;
							errBox.textContent = valErr;

							return;
						}

						errBox.hidden = true;
						const ponName = shared.status?.netdevs?.pon?.name || 'pon';
						const targetDev = String(v1.device || ponName || 'pon').trim() || 'pon';
						const macNorm = normalizeMac(v2.pon_mac);

						const ponVals = {
							enabled: v1.enabled ? '1' : '0',
							mode: clampSupportedPonMode(v1.mode, supportedModes),
							device: v1.device || null,
							auto_calibrate: v1.auto_calibrate ? '1' : '0',
							i2c_bus: v1.i2c_bus || null,
							ddm_rx_offset: v1.ddm_rx_offset || null,
							ddm_tx_offset: v1.ddm_tx_offset || null,
							ge_ports: v1.ge_ports || null,
							serial_number: v2.serial_number || null,
							macaddr: null,
							pon_mac: null,
							loid: v2.loid || null,
							loid_password: v2.loid_password || null,
							registration_id: v2.registration_id || null,
							operator_id: v2.operator_id || null,
							vendor_id: v3.vendor_id || null,
							equipment_id: v3.equipment_id || null,
							hardware_version: v3.hardware_version || null,
							software_version_a: v3.software_version_a || null,
							software_version_b: v3.software_version_b || null,
							omcc_version: isXponMode() ? (v3.omcc_version || null) : null,
							oam_operator: isEponMode() ? (v3.oam_operator || null) : null,
							epon_auth_mode: isEponMode() ? (v3.epon_auth_mode || null) : null,
							ctc_oui: isEponMode() ? (v3.ctc_oui || null) : null,
							onu_model: isEponMode() ? (v3.onu_model || null) : null,
							disable_enhanced_security: isXponMode() ? (v4.disable_enhanced_security ? '1' : '0') : null,
							enh_sec_mode: isXponMode() ? (v4.enh_sec_mode || 'auto') : null,
							enh_sec_psk: isXponMode() ? (v4.enh_sec_psk || null) : null,
							omci_tx_mode: isXponMode() ? (v4.omci_tx_mode || '5') : null,
							omci_ik_mode: isXponMode() ? (v4.omci_ik_mode || '1') : null
						};

						await runAction(ctx, async () => {
							const netCfg = await uciRead('network');
							const devSecs = uciList(netCfg, 'device').filter((s) => s.name === targetDev);
							const bareIfSecs = uciList(netCfg, 'interface').filter((s) => (s.device || s.ifname) === targetDev && s.macaddr);

							await data.commit(t('PON Access') + ': ' + t('Parameters'), (tx) => {
								const ponMap = data.get('uci:pon') || {};

								ponMap[ponSid] ? tx.set('pon', ponSid, ponVals) : tx.add('pon', 'pon', ponSid, ponVals);
								if (macNorm) {
									if (devSecs.length) {
										devSecs.slice(0, -1).forEach((s) => tx.set('network', s['.name'], { macaddr: null }));
										tx.set('network', devSecs[devSecs.length - 1]['.name'], { macaddr: macNorm });
									}
									else {
										tx.add('network', 'device', null, { name: targetDev, macaddr: macNorm });
									}
								}
								else {
									devSecs.forEach((s) => tx.set('network', s['.name'], { macaddr: null }));
								}
								bareIfSecs.forEach((s) => tx.set('network', s['.name'], { macaddr: null }));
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
						{ icon: 'reload', text: 'Fill Empty Fields from Factory', click: syncFactory },
						'|',
						{ icon: 'reload', text: 'Reload', click: loadUci },
						{ icon: 'reset', text: 'Reset Changes', click: () => { fLink.reset(); fAuth.reset(); fId.reset(); fSec.reset(); errBox.hidden = true; } },
						'>',
						origPageBtn('admin/network/zte-pon/config', ctx)
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [
						bar,
						facStrip,
						E('div', { 'class': 'wbz-scroll' }, [
							errBox,
							modeWarnBox,
							E('div', { 'class': 'wbz-form-cols cols2' }, [
								card('Link & Hardware', 'fiber', [ fLink.el ]),
								card('OLT Authentication', 'key', [ fAuth.el ]),
								card('ONU Identity', 'info', [ fId.el ]),
								card('Security & Channel', 'lock', [ fSec.el ])
							])
						])
					]));

					loadUci();

					return { refresh: loadUci, dispose: () => { fAuth.destroy(); fSec.destroy(); } };
				}
			},
			{
				id: 'diag', title: 'Diagnostics & Backup',
				render(body, ctx) {
					const errBox = E('div', { 'class': 'wbz-err', 'hidden': true });
					const omciStatBadge = badge('Captured: 0 · Showing: 0', 'info');

					const omciCols = [
						{ id: 'idx', text: '#', align: 'right' },
						{ id: 'ts', text: 'Time (s)', align: 'right' },
						{ id: 'dir', text: 'Direction' },
						{ id: 'mic', text: 'MIC' },
						{ id: 'tci', text: 'TCI' },
						{ id: 'act', text: 'Action' },
						{ id: 'me', text: 'ME Name' },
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
							id: 'dir', width: 100, value: '',
							items: [ { value: '', text: t('All') }, { value: 'RX', text: 'RX (OLT→ONU)' }, { value: 'TX', text: 'TX (ONU→OLT)' } ],
							match: (r, v) => String(r.dir || '').toUpperCase() === v
						},
						onOpen: (r) => textDialog({ title: t('OMCI Frame #') + r.tci, text: JSON.stringify(r.raw, null, 2), filename: 'omci-frame-' + r.tci + '.json' })
					}, ctx);
					const evTbl = makeTable({ key: 'z.pon.events', live: false }, ctx);
					const facKv = kvGrid();
					const regPre = E('pre', { 'class': 'wbz-pre' }, [ t('Click "Read HW Registers" to query hardware registers.') ]);

					const doDownloadRpc = (method, defName) => async () => {
						const r = await runAction(ctx, () => callPon(method));

						if (!r) return;
						const d = r.data || {};
						const p = d.path || d.file || d.download_path;

						if (!p)
							return ctx.event(t('Operation completed') + (r.text ? ': ' + r.text.trim() : ''), 'ok');

						const fname = (d.filename && String(d.filename).trim()) || p.split('/').pop() || defName;

						await downloadPonTmpFile(p, fname);
						ctx.event(t('Downloading') + ' ' + fname, 'ok');
					};

					const omciPane = E('div', { 'class': 'wbz-split' }, [
						E('div', { 'class': 'wbz-subhd' }, [ wb.icon('sniffer', 's12'), E('span', {}, [ 'Live OMCI Frame Capture Ring (/dev/zte-pon)' ]), E('span', { 'class': 'sp' }), omciStatBadge ]),
						E('div', { 'class': 'wbz-tblhost' }, [ omciTbl.el ])
					]);
					const evPane = E('div', { 'class': 'wbz-tblhost', 'hidden': true }, [ evTbl.el ]);
					const facPane = E('div', { 'class': 'wbz-scroll', 'hidden': true }, [
						card('Factory Identity (TAGH0201) & Backup Center', 'archive', [
							facKv,
							E('div', { 'class': 'wbz-row', 'style': 'margin-top:6px' }, [
								wb.btn({ icon: 'down', text: t('Download Parameter MTD'), click: doDownloadRpc('backup_param', 'zte-pon-mtd-param.bin') }),
								wb.btn({ icon: 'down', text: t('Download Calibration MTD'), click: doDownloadRpc('backup_calib', 'zte-pon-mtd-calib.bin') }),
								wb.btn({ icon: 'archive', text: t('Export Debug Archive'), cls: 'accent', click: doDownloadRpc('collect_debug', 'zte-pon-debug.tar.gz') })
							])
						])
					]);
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
						omciPane.hidden = idx !== 0;
						evPane.hidden = idx !== 1;
						facPane.hidden = idx !== 2;
						regPane.hidden = idx !== 3;
						subRadio.select(idx);
					};
					const subRadio = wb.radio([ t('OMCI Capture'), t('Events'), t('Factory & Backup'), t('HW Registers') ], 0, setView);

					const fmtEvSeqTime = (ev) => {
						const seq = ev.sequence ?? ev.seq;
						const tsMs = Number(ev.timestamp_ms ?? ev.ts);
						const seqStr = seq != null ? ('#' + seq) : '';
						let tsStr = '';

						if (Number.isFinite(tsMs) && tsMs > 0) {
							if (tsMs >= 1e12) {
								const dt = new Date(tsMs);
								const p = (n) => String(n).padStart(2, '0');

								tsStr = p(dt.getHours()) + ':' + p(dt.getMinutes()) + ':' + p(dt.getSeconds());
							}
							else {
								tsStr = (tsMs / 1000).toFixed(1) + 's';
							}
						}

						return [ seqStr, tsStr ].filter(Boolean).join(' · ') || ev.time || '—';
					};

					const loadFactoryInfo = async () => {
						const r = await callPon('status_json').catch(() => ({ data: shared.status || {} }));
						const st = r.data || {};
						const fac = st.factory || {};
						const opt = st.optical || {};

						shared.status = st;
						facKv.setRows([
							[ 'Parameter Partition', fac.param_partition || '—' ],
							[ 'Calibration Partition', opt.calib_partition || '—' ],
							[ 'Model', fac.model || '—' ],
							[ 'Hardware Version', fac.hw_ver || '—' ],
							[ 'Factory SN', fac.sn || '—' ],
							[ 'Vendor ID / VSSN', [ fac.vendor_id || '—', fac.vssn || '—' ].join(' / ') ],
							[ 'Factory MAC', fac.mac || '—' ],
							[ 'Factory LOID Password', t(fac.has_loid_password ? 'Present (Protected)' : 'Not Set') ]
						]);
					};

					const captureOmci = async (switchTab = true) => {
						if (switchTab) setView(0);
						const r = await runAction(ctx, () => callPon('capture_omci_json'));

						if (!r) return;
						const d = r.data || {};
						const frames = toArr(d, [ 'frames', 'packets', 'items', 'list', 'omci' ]);

						omciStatBadge.replaceChildren(E('i', { 'class': 'wbz-dot' }), 'Captured: ' + (d.total_captured ?? frames.length) + ' · Showing: ' + (d.count ?? frames.length));
						omciTbl.setRows(omciCols, frames.map((f, i) => {
							const dir = String(f.dir || f.direction || '').toUpperCase();
							const ts = Number.isFinite(Number(f.mono_ns)) ? (Number(f.mono_ns) / 1e9).toFixed(3) : '—';
							const tciHex = Number.isFinite(Number(f.tci)) ? ('0x' + Number(f.tci).toString(16).padStart(4, '0')) : String(f.tci ?? '—');
							const eidHex = Number.isFinite(Number(f.entity_id)) ? ('0x' + Number(f.entity_id).toString(16).padStart(4, '0')) : String(f.entity_id ?? '—');
							const actLbl = (f.action_name || String(f.action || '—')) + (f.ak ? ' Resp' : '');

							return {
								id: 'm' + i, dir, tci: tciHex, raw: f,
								v: {
									idx: String(i + 1),
									ts,
									dir: { t: dir, icon: dir === 'TX' ? 'tx' : 'rx', icls: dir === 'TX' ? 'cyan' : 'green' },
									mic: asFlag(f.mic_ok) ? 'OK' : 'N/A',
									tci: tciHex,
									act: actLbl,
									me: (f.me_name || 'ME') + '(' + (f.class_id ?? '') + '):' + eidHex,
									hex: f.hex || ''
								}
							};
						}), 'No OMCI frames captured in kernel ring buffer yet.');
					};

					const loadEvents = async (switchTab = true) => {
						if (switchTab) setView(1);
						const r = await runAction(ctx, () => callPon('events'));

						if (!r) return;
						const list = Array.isArray(r.data) ? r.data : toArr(r.data, [ 'events', 'items', 'list' ]);
						const rows = list.length ? list.slice(-100).reverse().map((ev, i) => {
							const kind = String(ev.kind || ev.type || ev.event || ev.name || 'event');
							let detail = ev.message || ev.detail || ev.msg || '';

							if (!detail) {
								const cp = Object.assign({}, ev);

								delete cp.sequence; delete cp.seq; delete cp.timestamp_ms; delete cp.ts; delete cp.kind; delete cp.type; delete cp.event;
								detail = JSON.stringify(cp);
							}

							return {
								id: 'e' + i,
								cls: /err|crit|fail/i.test(kind) ? 'bad' : /auth|warn/i.test(kind) ? 'warn' : '',
								v: { time: fmtEvSeqTime(ev), lvl: kind, msg: String(detail) }
							};
						}) : r.text.split('\n').filter((l) => l.trim()).map((l, i) => ({
							id: 'el' + i, v: { time: '#' + (i + 1), lvl: 'log', msg: l }
						}));

						evTbl.setRows(evCols, rows, 'No zte-pond daemon events recorded yet.');
					};

					const loadRegs = async (switchTab = true) => {
						if (switchTab) setView(3);
						const r = await runAction(ctx, () => callPon('hw_regs'));

						if (!r) return;
						regPre.textContent = r.text || JSON.stringify(r.data, null, 2) || t('No data');
					};

					const bar = toolbar([
						{ icon: 'sniffer', text: 'Capture OMCI', cls: 'accent', click: () => captureOmci(true) },
						{ icon: 'log', text: 'Load Events', click: () => loadEvents(true) },
						{ icon: 'cpu', text: 'Read HW Registers', click: () => loadRegs(true) },
						'|',
						{ icon: 'down', text: 'Backup Param MTD', click: doDownloadRpc('backup_param', 'zte-pon-mtd-param.bin') },
						{ icon: 'down', text: 'Backup Calib MTD', click: doDownloadRpc('backup_calib', 'zte-pon-mtd-calib.bin') },
						{ icon: 'archive', text: 'Collect Debug Bundle', click: doDownloadRpc('collect_debug', 'zte-pon-debug.tar.gz') },
						'>',
						subRadio,
						origPageBtn('admin/network/zte-pon/diagnostics', ctx)
					]);

					body.replaceChildren(E('div', { 'class': 'wbz-pane' }, [ bar, errBox, omciPane, evPane, facPane, regPane ]));
					Promise.all([ captureOmci(false), loadEvents(false), loadFactoryInfo() ]);

					return {
						refresh: () => (curView === 0 ? captureOmci(false) : curView === 1 ? loadEvents(false) : curView === 2 ? loadFactoryInfo() : loadRegs(false))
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
