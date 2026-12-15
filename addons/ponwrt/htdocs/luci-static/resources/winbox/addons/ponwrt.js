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

/*
 * Native WinBox 4 (Dark / Light) and WinBox 3.43 Legacy addon for PonWrt
 * (Airoha AN7581 / AN7583 luci-app-pon + luci-app-iptv, zero iframes).
 *
 * Activates @ponwrt-pon and @ponwrt-iptv automatically when their LuCI menu
 * paths exist on the router, with zero collisions with addon-zwrt.
 */

const wb = wbm.api;
const data = dm.api;
const nat = nm.api;
const pages = pm.api || pm;
const fmt = data.fmt;
const NS = 'http://www.w3.org/2000/svg';

const PONCTL = '/usr/sbin/ponctl';
const PONDCTL = '/usr/bin/pondctl';
const PON_DATA = '/usr/libexec/airoha-pon-data';
const PON_IDENT = '/usr/libexec/pon-board-identity';
const PON_DEBUG = '/usr/libexec/airoha-pon-debug';
const DEBUG_BUNDLE = '/tmp/pon-debug.tar.gz';
const DEBUGFS_FILES = [ 'line', 'frontend', 'pcs', 'mac', 'crypto', 'registration', 'datapath' ];

/* ============================================================================
 * 6-Language i18n Packs (en, zh-CN, zh-TW, fr, es, ru)
 * ========================================================================== */

const I18N = {
	'en': {
		'PON': 'PON',
		'IPTV': 'IPTV',
		'Status & Optical': 'Status & Optical',
		'Datapath & Events': 'Datapath & Events',
		'Configuration': 'Configuration',
		'Hardware Identity': 'Hardware Identity',
		'Diagnostics': 'Diagnostics',
		'Open Original Page': 'Open Original Page',
		'Refresh': 'Refresh',
		'Auto-refresh': 'Auto-refresh',
		'Auto-poll': 'Auto-poll',
		'Restart PON Line': 'Restart PON Line',
		'Save & Apply': 'Save & Apply',
		'Reload': 'Reload',
		'Reset Changes': 'Reset Changes',
		'Write to Flash': 'Write to Flash',
		'Copy': 'Copy',
		'Copy JSONL': 'Copy JSONL',
		'Export JSONL': 'Export JSONL',
		'Download': 'Download',
		'Download Backup': 'Download Backup',
		'Clear': 'Clear',
		'Close': 'Close',
		'Cancel': 'Cancel',
		'Confirm': 'Confirm',
		'OK': 'OK',
		'Loading...': 'Loading...',
		'No data': 'No data',
		'Saved and applied': 'Saved and applied',
		'Operation completed': 'Operation completed',
		'Copied to clipboard': 'Copied to clipboard',
		'Action failed': 'Action failed',
		'Yes': 'Yes',
		'No': 'No',
		'Unknown': 'Unknown',
		'Online': 'Online',
		'Offline': 'Offline',
		'Up': 'Up',
		'Down': 'Down',
		'Inactive': 'Inactive',
		'Active': 'Active',
		'Applied': 'Applied',
		'Driver default': 'Driver default',
		'Not active': 'Not active',
		'Not assigned': 'Not assigned',
		'Not configured': 'Not configured',
		'Not provisioned': 'Not provisioned',
		'Not negotiated': 'Not negotiated',
		'Not supported': 'Not supported',
		'Not applicable': 'Not applicable',
		'Read failed': 'Read failed',
		'Unchanged': 'Unchanged',
		'Any VLAN (transparent)': 'Any VLAN (transparent)',
		'Any (All VLANs)': 'Any (All VLANs)',
		'Line & Registration': 'Line & Registration',
		'SFF-8472 DDM Optical Telemetry': 'SFF-8472 DDM Optical Telemetry',
		'Optical Power (dBm)': 'Optical Power (dBm)',
		'PON Traffic': 'PON Traffic',
		'Protocol Status': 'Protocol Status',
		'OMCI Protocol Status': 'OMCI Protocol Status',
		'EPON OAM Protocol Status': 'EPON OAM Protocol Status',
		'ITU-T PON Counters & Diagnostics': 'ITU-T PON Counters & Diagnostics',
		'EPON Line Counters & Diagnostics': 'EPON Line Counters & Diagnostics',
		'Mode Pending Banner': 'Configured line mode (%s) differs from active mode (%s). Restart the PON line to apply.',
		'Active Mode': 'Active Mode',
		'Configured Mode': 'Configured Mode',
		'Lifecycle': 'Lifecycle',
		'Optical Signal': 'Optical Signal',
		'TX Gate': 'TX Gate',
		'Upstream TX Armed': 'Upstream TX Armed',
		'PHY Ready': 'PHY Ready',
		'PCS Sync': 'PCS Sync',
		'GTC Sync': 'GTC Sync',
		'XGTC Sync': 'XGTC Sync',
		'ONU State': 'ONU State',
		'ONU-ID': 'ONU-ID',
		'MPCP State': 'MPCP State',
		'LLID': 'LLID',
		'Calibration': 'Calibration',
		'Data Path': 'Data Path',
		'Data Path Configured': 'Data Path Configured',
		'Service Ready': 'Service Ready',
		'RX Optical Power': 'RX Optical Power',
		'TX Optical Power': 'TX Optical Power',
		'Module Temperature': 'Module Temperature',
		'Supply Voltage': 'Supply Voltage',
		'TX Bias Current': 'TX Bias Current',
		'RX Power': 'RX Power',
		'TX Power': 'TX Power',
		'Tx': 'Tx',
		'Rx': 'Rx',
		'Loaded': 'Loaded',
		'Missing': 'Missing',
		'Invalid format': 'Invalid format',
		'Not required': 'Not required',
		'Stopped': 'Stopped',
		'Waiting for optical signal': 'Waiting for optical signal',
		'PMA configured': 'PMA configured',
		'Waiting for line synchronization': 'Waiting for line synchronization',
		'Protocol activation in progress': 'Protocol activation in progress',
		'Operational': 'Operational',
		'Error': 'Error',
		'O1 — Initial': 'O1 — Initial',
		'O2-3 — Serial number': 'O2-3 — Serial number',
		'O4 — Ranging': 'O4 — Ranging',
		'O5 — Operation': 'O5 — Operation',
		'O7 — Emergency stop': 'O7 — Emergency stop',
		'Waiting for discovery': 'Waiting for discovery',
		'Waiting for Discovery Gate': 'Waiting for Discovery Gate',
		'Register Request sent': 'Register Request sent',
		'Register received; ACK pending': 'Register received; ACK pending',
		'Registered': 'Registered',
		'Registration denied': 'Registration denied',
		'Hunt': 'Hunt',
		'Pre-sync': 'Pre-sync',
		'Synchronized': 'Synchronized',
		'Re-synchronizing': 'Re-synchronizing',
		'OLT did not request authentication': 'OLT did not request authentication',
		'Pending': 'Pending',
		'Not reported': 'Not reported',
		'Not authenticated': 'Not authenticated',
		'Accepted': 'Accepted',
		'Rejected': 'Rejected',
		'LOID does not exist': 'LOID does not exist',
		'LOID exists, but the password is incorrect': 'LOID exists, but the password is incorrect',
		'LOID is already authenticated by another ONU': 'LOID is already authenticated by another ONU',
		'Reserved authentication status': 'Reserved authentication status',
		'PON line stopped': 'PON line stopped',
		'Waiting for GEM configuration': 'Waiting for GEM configuration',
		'Waiting for PLOAM Alloc-ID assignment': 'Waiting for PLOAM Alloc-ID assignment',
		'PLOAM did not assign the Alloc-IDs in time': 'PLOAM did not assign the Alloc-IDs in time',
		'Existing kernel mapping': 'Existing kernel mapping',
		'Multiple data paths require packet classification': 'Multiple data paths require packet classification',
		'Ambiguous GEM VLAN/P-bit mapping': 'Ambiguous GEM VLAN/P-bit mapping',
		'Failed to apply mapping': 'Failed to apply mapping',
		'Failed to clear mapping': 'Failed to clear mapping',
		'Waiting for CTC discovery': 'Waiting for CTC discovery',
		'CTC version offered': 'CTC version offered',
		'Transparent': 'Transparent',
		'Add tag': 'Add tag',
		'Replace TCI': 'Replace TCI',
		'Replace VID': 'Replace VID',
		'Tag': 'Tag',
		'Translation': 'Translation',
		'N:1 aggregation': 'N:1 aggregation',
		'Trunk': 'Trunk',
		'OMCI Channel': 'OMCI Channel',
		'OAM Channel': 'OAM Channel',
		'LOID Configured': 'LOID Configured',
		'LOID Authentication': 'LOID Authentication',
		'OLT Vendor ID': 'OLT Vendor ID',
		'OLT Equipment ID': 'OLT Equipment ID',
		'OLT Version': 'OLT Version',
		'Data Path State': 'Data Path State',
		'Active Alloc-ID': 'Active Alloc-ID',
		'Active GEM-ID': 'Active GEM-ID',
		'OMCI VLAN IDs': 'OMCI VLAN IDs',
		'Multicast VLAN IDs': 'Multicast VLAN IDs',
		'IGMP Upstream Tag Control': 'IGMP Upstream Tag Control',
		'IGMP Upstream VLAN IDs': 'IGMP Upstream VLAN IDs',
		'Enhanced Security / Keys': 'Enhanced Security / Keys',
		'Enhanced security disabled': 'Enhanced security disabled',
		'Key index %s': 'Key index %s',
		'MIB Counts': 'MIB Counts',
		'Messages (RX / TX / Err)': 'Messages (RX / TX / Err)',
		'Last Transaction': 'Last Transaction',
		'IEEE OAM Discovery': 'IEEE OAM Discovery',
		'OAM Profile': 'OAM Profile',
		'CTC Discovery': 'CTC Discovery',
		'CTC Version': 'CTC Version',
		'CTC VLAN Mode': 'CTC VLAN Mode',
		'CTC VLAN IDs': 'CTC VLAN IDs',
		'CTC Requests (GET / SET / Unsup)': 'CTC Requests (GET / SET / Unsup)',
		'Frames (Info RX / Org RX)': 'Frames (Info RX / Org RX)',
		'Downstream Transport Frames': 'Downstream Transport Frames',
		'Upstream Bursts TX': 'Upstream Bursts TX',
		'Downstream PLOAMd RX': 'Downstream PLOAMd RX',
		'Upstream PLOAMu TX': 'Upstream PLOAMu TX',
		'Downstream GEM Frames': 'Downstream GEM Frames',
		'Upstream GEM Frames': 'Upstream GEM Frames',
		'Discovery Gates RX': 'Discovery Gates RX',
		'Register Requests': 'Register Requests',
		'Register Messages RX': 'Register Messages RX',
		'Register ACKs TX': 'Register ACKs TX',
		'Register NACKs': 'Register NACKs',
		'MPCP Timeouts': 'MPCP Timeouts',
		'MAC Errors': 'MAC Errors',
		'Receiver Activations': 'Receiver Activations',
		'Sync Losses': 'Sync Losses',
		'Recoveries': 'Recoveries',
		'Full Reinitializations': 'Full Reinitializations',
		'Last Start Error': 'Last Start Error',
		'PCS Profile': 'PCS Profile',
		'Serial Configured': 'Serial Configured',
		'Registration-ID Configured': 'Registration-ID Configured',
		'No PON instances are configured.': 'No PON instances are configured.',
		'Device unavailable': 'Device unavailable',
		'Invalid status response': 'Invalid status response',
		'Unable to read protocol status': 'Unable to read protocol status',
		'GEM / VLAN Data Paths': 'GEM / VLAN Data Paths',
		'Live Protocol Events': 'Live Protocol Events',
		'GEM / VLAN Candidates': 'GEM / VLAN Candidates',
		'OMCI Provisioning Entities': 'OMCI Provisioning Entities',
		'Kernel Active Data Path': 'Kernel Active Data Path',
		'Alloc ID': 'Alloc ID',
		'GEM ID': 'GEM ID',
		'VLAN ID': 'VLAN ID',
		'P-bit Mask': 'P-bit Mask',
		'Type': 'Type',
		'Unicast': 'Unicast',
		'Multicast': 'Multicast',
		'Class ID': 'Class ID',
		'Class Name': 'Class Name',
		'Entity ID': 'Entity ID',
		'Attributes': 'Attributes',
		'Entity Details': 'Entity Details',
		'Event Details': 'Event Details',
		'Seq': 'Seq',
		'Time': 'Time',
		'Kind': 'Kind',
		'Message': 'Message',
		'All Kinds': 'All Kinds',
		'No events recorded': 'No events recorded',
		'EPON OAM datapath note': 'OMCI GEM/VLAN data paths apply to ITU-T PON (GPON/XG-PON/XGS-PON) lines. Active kernel path details are shown above.',
		'PON Line': 'PON Line',
		'PON Interface': 'PON Interface',
		'Line Mode': 'Line Mode',
		'Serial Number (SN)': 'Serial Number (SN)',
		'Board serial number': 'Board serial number',
		'Registration-ID': 'Registration-ID',
		'Active SN': 'Active SN',
		'Pending SN': 'Pending SN',
		'Line config note': 'Line mode and registration identity take effect after the PON interface restarts.',
		'RegID hint': 'Optional; printable ASCII (1–36 bytes), 72 hex digits, or hex:<72hex>. Sent as all zeros when empty.',
		'OMCI Settings': 'OMCI Settings',
		'EPON OAM Settings': 'EPON OAM Settings',
		'Authentication': 'Authentication',
		'ONU Identity': 'ONU Identity',
		'Compatibility': 'Compatibility',
		'XG-PON Configuration': 'XG-PON Configuration',
		'EPON Configuration': 'EPON Configuration',
		'OMCI Interface': 'OMCI Interface',
		'OAM Interface': 'OAM Interface',
		'LOID': 'LOID',
		'LOID Password': 'LOID Password',
		'Vendor ID': 'Vendor ID',
		'Vendor ID hint': 'Usually the same as the first four characters of the serial number.',
		'Equipment ID': 'Equipment ID',
		'Hardware Version': 'Hardware Version',
		'Software Version': 'Software Version',
		'Firmware Version': 'Firmware Version',
		'Operator ID': 'Operator ID',
		'OMCC Version': 'OMCC Version',
		'OMCC Huawei hint': 'If the ONU cannot register with a Huawei OLT, try OMCC version 0x86.',
		'Disable Enhanced Security (Class 332)': 'Disable Enhanced Security (Class 332)',
		'Alloc-ID Wait Timeout': 'Alloc-ID Wait Timeout',
		'Alloc timeout hint': 'Seconds a data path may wait for PLOAM Alloc-ID assignment before reporting failure (0 disables timeout).',
		'ONU Short Model': 'ONU Short Model',
		'Chipset ID': 'Chipset ID',
		'Ethernet Port Count': 'Ethernet Port Count',
		'CTC OUI': 'CTC OUI',
		'CTC Versions': 'CTC Versions',
		'PON Board Data': 'PON Board Data',
		'Target Storage': 'Target Storage',
		'Upload & Write': 'Upload & Write',
		'Board data confirm': 'Write "%s" (%s) to flash target "%s"? Flashing an incompatible image may break PON calibration or hardware identity until restored from backup.',
		'Board data written': 'Board data written to %s and verified. Reboot the device to apply it.',
		'Uploading...': 'Uploading...',
		'Writing to flash...': 'Writing to flash...',
		'PON Serial Number': 'PON Serial Number',
		'Device Serial Number': 'Device Serial Number',
		'PON MAC Address': 'PON MAC Address',
		'Board MAC Address': 'Board MAC Address',
		'LAN Base MAC Address': 'LAN Base MAC Address',
		'Hardware identity note': 'Fields are read sequentially from flash partitions. Changes take effect after reboot.',
		'Reading identity fields': 'Reading hardware identity fields (%d/%d)...',
		'No changes to write': 'No changes to write.',
		'Identity write confirm': 'Write the following hardware identity changes to flash? A backup of each original image is kept in /tmp until reboot.',
		'Identity written': 'Hardware identity written and verified. Reboot the device to use the new values.',
		'Debug Capture': 'Debug Capture',
		'Debug Mode': 'Debug Mode',
		'Debug mode note': 'Debug mode continuously keeps recent raw PON, OMCI and OAM packets in RAM (limited to 20 MB). Enabling starts packet capture before a full PON restart. The setting remains enabled after reboot.',
		'Capture Buffer': 'Capture Buffer',
		'Diagnostic Operations': 'Diagnostic Operations',
		'Diagnostic ops note': 'The package contains raw packet captures, PON state, system logs and network configuration.',
		'Download Diagnostic Package': 'Download Diagnostic Package',
		'Collecting bundle...': 'Collecting diagnostic package...',
		'Restart confirm': 'The PON line and OMCI/OAM interfaces will be stopped and restarted. Continue?',
		'PON restart completed.': 'PON restart completed.',
		'PON restart failed.': 'PON restart failed.',
		'Kernel DebugFS Inspector': 'Kernel DebugFS Inspector',
		'IPTV Bridge Status': 'IPTV Bridge Status',
		'IPTV Configuration': 'IPTV Configuration',
		'IPTV description': 'Bind one LAN port to the operator IPTV VLAN. Applying the configuration removes the selected port from br-lan.',
		'Enable IPTV Bridge': 'Enable IPTV Bridge',
		'IPTV LAN Port': 'IPTV LAN Port',
		'LAN port detach hint': 'The selected port is dedicated to the set-top box and will be removed from br-lan.',
		'Uplink Device': 'Uplink Device',
		'Uplink hint': 'Network device carrying the operator VLANs, normally pon0.',
		'Service VLAN': 'Service VLAN',
		'Service VLAN hint': 'Carries DHCP, authentication, VoD and (when no separate multicast VLAN is set) multicast traffic.',
		'Multicast VLAN': 'Multicast VLAN',
		'Multicast VLAN hint': 'Optional. Separate downstream IPv4 multicast VLAN (leave empty if same as Service VLAN).',
		'IGMP Upstream VLAN': 'IGMP Upstream VLAN',
		'IGMP VLAN hint': 'Optional. Leave empty to use the multicast VLAN, or the service VLAN when no multicast VLAN is set.',
		'Same as multicast traffic': 'Same as multicast traffic',
		'Err ASCII': 'Only printable ASCII characters are allowed.',
		'Err exact bytes': 'Must contain exactly %d bytes.',
		'Err range bytes': 'Must contain between %d and %d bytes.',
		'Err SN': 'Use 16 hex digits or 4-character vendor ID followed by 8 hex digits.',
		'Err RegID': 'Use 1–36 printable ASCII bytes, 72 hex digits, or hex:<72hex>.',
		'Err Chipset': 'Use exactly 16 hexadecimal digits.',
		'Err OUI': 'Use 6 hexadecimal digits (e.g. 111111).',
		'Err CTC versions': 'Use space- or comma-separated hex bytes (e.g. 21 30).',
		'Err uint': 'Must be a non-negative integer.',
		'Err range': 'Must be an integer between %d and %d.',
		'Err MAC': 'Must be a valid unicast non-zero MAC address (XX:XX:XX:XX:XX:XX).',
		'Err PON SN': 'Must be 4 alphanumeric characters followed by 8 hex digits.',
		'Err ifname': 'Use a Linux network device name (1–15 characters: letters, digits, _ . : -).',
		'Err same dev': 'Uplink device must be different from the selected LAN port.',
		'Err same mcast': 'Leave Multicast VLAN empty when both services use the same VLAN.',
		'Err required': 'This field is required.',
		'Err img size': 'Image size (%s) exceeds target capacity (%s).',
		'Unavailable': 'Unavailable',
		'Not available': 'Not available'
	},
	'zh-CN': {
		'PON': 'PON 光猫',
		'IPTV': 'IPTV 专网',
		'Status & Optical': '状态与光路',
		'Datapath & Events': '数据通路与事件',
		'Configuration': '参数配置',
		'Hardware Identity': '硬件身份',
		'Diagnostics': '诊断工具',
		'Open Original Page': '打开原版页面',
		'Refresh': '刷新',
		'Auto-refresh': '自动刷新',
		'Auto-poll': '自动轮询',
		'Restart PON Line': '重启 PON 线路',
		'Save & Apply': '保存并应用',
		'Reload': '重新加载',
		'Reset Changes': '重置修改',
		'Write to Flash': '写入闪存',
		'Copy': '复制',
		'Copy JSONL': '复制 JSONL',
		'Export JSONL': '导出 JSONL',
		'Download': '下载',
		'Download Backup': '下载备份',
		'Clear': '清空',
		'Close': '关闭',
		'Cancel': '取消',
		'Confirm': '确认',
		'OK': '确定',
		'Loading...': '加载中...',
		'No data': '暂无数据',
		'Saved and applied': '已保存并应用',
		'Operation completed': '操作已完成',
		'Copied to clipboard': '已复制到剪贴板',
		'Action failed': '操作失败',
		'Yes': '是',
		'No': '否',
		'Unknown': '未知',
		'Online': '在线',
		'Offline': '离线',
		'Up': '已启动',
		'Down': '已断开',
		'Inactive': '未启用',
		'Active': '运行中',
		'Applied': '已应用',
		'Driver default': '驱动默认值',
		'Not active': '未运行',
		'Not assigned': '未分配',
		'Not configured': '未配置',
		'Not provisioned': '尚未下发',
		'Not negotiated': '尚未协商',
		'Not supported': '不支持',
		'Not applicable': '不适用',
		'Read failed': '读取失败',
		'Unchanged': '保持不变',
		'Any VLAN (transparent)': '任意 VLAN（透明传输）',
		'Any (All VLANs)': '任意（全部 VLAN）',
		'Line & Registration': '线路与注册状态',
		'SFF-8472 DDM Optical Telemetry': 'SFF-8472 DDM 光模块遥测',
		'Optical Power (dBm)': '光功率实时曲线 (dBm)',
		'PON Traffic': 'PON 接口实时流量',
		'Protocol Status': '协议状态',
		'OMCI Protocol Status': 'OMCI 协议状态',
		'EPON OAM Protocol Status': 'EPON OAM 协议状态',
		'ITU-T PON Counters & Diagnostics': 'ITU-T PON 线路计数与诊断',
		'EPON Line Counters & Diagnostics': 'EPON 线路计数与诊断',
		'Mode Pending Banner': '已配置的线路模式（%s）与当前生效模式（%s）不一致，重启 PON 线路后生效。',
		'Active Mode': '当前线路模式',
		'Configured Mode': '配置线路模式',
		'Lifecycle': '线路生命周期',
		'Optical Signal': '光信号检测',
		'TX Gate': '光发射门控',
		'Upstream TX Armed': '上行突发就绪',
		'PHY Ready': 'PHY 就绪',
		'PCS Sync': 'PCS 同步',
		'GTC Sync': 'GTC 同步状态',
		'XGTC Sync': 'XGTC 同步状态',
		'ONU State': 'ONU 状态',
		'ONU-ID': 'ONU-ID',
		'MPCP State': 'MPCP 状态',
		'LLID': 'LLID',
		'Calibration': '校准状态',
		'Data Path': '数据通路',
		'Data Path Configured': '内核数据通路',
		'Service Ready': '业务就绪',
		'RX Optical Power': '接收光功率',
		'TX Optical Power': '发射光功率',
		'Module Temperature': '光模块温度',
		'Supply Voltage': '供电电压',
		'TX Bias Current': '发射偏置电流',
		'RX Power': '接收光功率',
		'TX Power': '发射光功率',
		'Tx': '发送',
		'Rx': '接收',
		'Loaded': '已加载',
		'Missing': '缺失',
		'Invalid format': '格式无效',
		'Not required': '无需校准',
		'Stopped': '已停止',
		'Waiting for optical signal': '等待光信号',
		'PMA configured': 'PMA 已配置',
		'Waiting for line synchronization': '等待线路同步',
		'Protocol activation in progress': '正在激活线路协议',
		'Operational': '运行中',
		'Error': '错误',
		'O1 — Initial': 'O1 — 初始状态',
		'O2-3 — Serial number': 'O2-3 — 序列号状态',
		'O4 — Ranging': 'O4 — 测距状态',
		'O5 — Operation': 'O5 — 运行状态',
		'O7 — Emergency stop': 'O7 — 紧急停止',
		'Waiting for discovery': '等待发现',
		'Waiting for Discovery Gate': '等待 Discovery Gate',
		'Register Request sent': '已发送 Register Request',
		'Register received; ACK pending': '已收到 Register，等待发送 ACK',
		'Registered': '已注册',
		'Registration denied': '注册被拒绝',
		'Hunt': '正在搜索同步',
		'Pre-sync': '预同步',
		'Synchronized': '已同步',
		'Re-synchronizing': '正在重新同步',
		'OLT did not request authentication': 'OLT 未请求认证',
		'Pending': '等待结果',
		'Not reported': 'OLT 尚未上报',
		'Not authenticated': '尚未认证',
		'Accepted': '认证通过',
		'Rejected': '认证被拒',
		'LOID does not exist': 'LOID 不存在',
		'LOID exists, but the password is incorrect': 'LOID 存在，但密码错误',
		'LOID is already authenticated by another ONU': '该 LOID 已被其他 ONU 认证',
		'Reserved authentication status': '保留的认证状态',
		'PON line stopped': 'PON 线路已停止',
		'Waiting for GEM configuration': '等待 GEM 配置',
		'Waiting for PLOAM Alloc-ID assignment': '等待 PLOAM 分配 Alloc-ID',
		'PLOAM did not assign the Alloc-IDs in time': 'PLOAM 超时未分配 Alloc-ID',
		'Existing kernel mapping': '内核已有映射',
		'Multiple data paths require packet classification': '多条数据通路需要报文分类支持',
		'Ambiguous GEM VLAN/P-bit mapping': '多条 GEM 通路的 VLAN / P-bit 规则冲突',
		'Failed to apply mapping': '应用映射失败',
		'Failed to clear mapping': '清除映射失败',
		'Waiting for CTC discovery': '等待 CTC 发现',
		'CTC version offered': '已上报 CTC 版本',
		'Transparent': '透明',
		'Add tag': '添加标签',
		'Replace TCI': '替换 TCI',
		'Replace VID': '替换 VID',
		'Tag': '标记',
		'Translation': '转换',
		'N:1 aggregation': 'N:1 聚合',
		'Trunk': 'Trunk',
		'OMCI Channel': 'OMCI 通道',
		'OAM Channel': 'OAM 通道',
		'LOID Configured': '已配置 LOID',
		'LOID Authentication': 'LOID 认证状态',
		'OLT Vendor ID': 'OLT 厂商 ID',
		'OLT Equipment ID': 'OLT 设备型号',
		'OLT Version': 'OLT 版本',
		'Data Path State': '数据通路状态',
		'Active Alloc-ID': '当前 Alloc-ID',
		'Active GEM-ID': '当前 GEM-ID',
		'OMCI VLAN IDs': 'OMCI VLAN ID',
		'Multicast VLAN IDs': '组播下行 VLAN',
		'IGMP Upstream Tag Control': 'IGMP 上行标签动作',
		'IGMP Upstream VLAN IDs': 'IGMP 上行 VLAN',
		'Enhanced Security / Keys': '增强安全 / 广播密钥',
		'Enhanced security disabled': '增强安全已禁用',
		'Key index %s': '密钥索引 %s',
		'MIB Counts': 'MIB 实体统计',
		'Messages (RX / TX / Err)': '报文（接收 / 发送 / 错误）',
		'Last Transaction': '最近 OMCI 事务',
		'IEEE OAM Discovery': 'IEEE OAM 发现',
		'OAM Profile': 'OAM 协议配置',
		'CTC Discovery': 'CTC 发现状态',
		'CTC Version': 'CTC 协商版本',
		'CTC VLAN Mode': 'CTC VLAN 模式',
		'CTC VLAN IDs': 'CTC VLAN ID',
		'CTC Requests (GET / SET / Unsup)': 'CTC 请求（GET / SET / 未支持）',
		'Frames (Info RX / Org RX)': '帧统计（Info RX / Org RX）',
		'Downstream Transport Frames': '下行传输帧',
		'Upstream Bursts TX': '上行发送突发',
		'Downstream PLOAMd RX': '下行 PLOAMd 接收',
		'Upstream PLOAMu TX': '上行 PLOAMu 发送',
		'Downstream GEM Frames': '下行 GEM 帧',
		'Upstream GEM Frames': '上行 GEM 帧',
		'Discovery Gates RX': '收到 Discovery Gate',
		'Register Requests': '发送 Register Request',
		'Register Messages RX': '收到 Register 报文',
		'Register ACKs TX': '发送 Register ACK',
		'Register NACKs': 'Register NACK',
		'MPCP Timeouts': 'MPCP 超时',
		'MAC Errors': 'MAC 错误计数',
		'Receiver Activations': '接收启动次数',
		'Sync Losses': '失步次数',
		'Recoveries': '恢复次数',
		'Full Reinitializations': 'PMA 完整重初始化',
		'Last Start Error': '最近启动错误',
		'PCS Profile': 'PCS 配置档',
		'Serial Configured': '已配置自定义 SN',
		'Registration-ID Configured': '已配置 Registration-ID',
		'No PON instances are configured.': '未配置任何 PON 实例。',
		'Device unavailable': '设备不可用',
		'Invalid status response': '状态响应格式无效',
		'Unable to read protocol status': '无法读取协议守护进程状态',
		'GEM / VLAN Data Paths': 'GEM / VLAN 数据通路',
		'Live Protocol Events': '实时协议事件',
		'GEM / VLAN Candidates': 'GEM / VLAN 数据通路候选',
		'OMCI Provisioning Entities': 'OMCI 配置实体 (MIB)',
		'Kernel Active Data Path': '内核当前数据通路',
		'Alloc ID': 'Alloc ID',
		'GEM ID': 'GEM ID',
		'VLAN ID': 'VLAN ID',
		'P-bit Mask': 'P-bit 掩码',
		'Type': '类型',
		'Unicast': '单播',
		'Multicast': '组播',
		'Class ID': '类 ID',
		'Class Name': '管理实体类名称',
		'Entity ID': '实体 ID',
		'Attributes': '属性数',
		'Entity Details': 'OMCI 实体详情',
		'Event Details': '协议事件详情',
		'Seq': '序号',
		'Time': '时间',
		'Kind': '类型',
		'Message': '消息内容',
		'All Kinds': '全部类型',
		'No events recorded': '暂无协议事件',
		'EPON OAM datapath note': 'OMCI GEM/VLAN 数据通路仅适用于 ITU-T PON（GPON/XG-PON/XGS-PON）线路；上方展示内核当前数据通路信息。',
		'PON Line': 'PON 线路',
		'PON Interface': 'PON 接口',
		'Line Mode': '线路模式',
		'Serial Number (SN)': '序列号 (SN)',
		'Board serial number': '板载序列号',
		'Registration-ID': 'Registration-ID',
		'Active SN': '生效 SN',
		'Pending SN': '待生效 SN',
		'Line config note': '线路模式和注册身份在 PON 接口重启后生效。',
		'RegID hint': '可选；支持 1–36 字节可打印 ASCII、72 位十六进制或 hex:<72位十六进制>。留空按全零上报。',
		'OMCI Settings': 'OMCI 设置',
		'EPON OAM Settings': 'EPON OAM 设置',
		'Authentication': '认证参数',
		'ONU Identity': 'ONU 身份信息',
		'Compatibility': '兼容性选项',
		'XG-PON Configuration': 'XG-PON 线路配置',
		'EPON Configuration': 'EPON 线路配置',
		'OMCI Interface': 'OMCI 接口',
		'OAM Interface': 'OAM 接口',
		'LOID': 'LOID',
		'LOID Password': 'LOID 密码',
		'Vendor ID': '厂商 ID',
		'Vendor ID hint': '通常与序列号前四个字符相同。',
		'Equipment ID': '设备型号 ID',
		'Hardware Version': '硬件版本',
		'Software Version': '软件版本',
		'Firmware Version': '固件版本',
		'Operator ID': '运营商 ID',
		'OMCC Version': 'OMCC 版本',
		'OMCC Huawei hint': '如在华为 OLT 下无法正常注册，请尝试切换为 0x86。',
		'Disable Enhanced Security (Class 332)': '禁用增强安全 (Class 332)',
		'Alloc-ID Wait Timeout': 'Alloc-ID 等待超时',
		'Alloc timeout hint': '等待 PLOAM 分配 Alloc-ID 的超时秒数（填 0 表示永不超时）。',
		'ONU Short Model': 'ONU 短型号',
		'Chipset ID': '芯片 ID',
		'Ethernet Port Count': '以太网口数量',
		'CTC OUI': 'CTC OUI',
		'CTC Versions': 'CTC 版本列表',
		'PON Board Data': 'PON 板级数据',
		'Target Storage': '目标存储分区',
		'Upload & Write': '上传并写入',
		'Board data confirm': '确认将 “%s”（%s）写入闪存目标 “%s”？写入不兼容的镜像可能损坏光校准数据或硬件身份，请谨慎操作（原分区将自动备份到 /tmp）。',
		'Board data written': '板级数据已写入 %s 并通过读回校验，请重启设备使其生效。',
		'Uploading...': '正在上传...',
		'Writing to flash...': '正在写入并校验闪存...',
		'PON Serial Number': 'PON 序列号',
		'Device Serial Number': '设备序列号',
		'PON MAC Address': 'PON MAC 地址',
		'Board MAC Address': '板载 MAC 地址',
		'LAN Base MAC Address': 'LAN 基础 MAC 地址',
		'Hardware identity note': '字段按顺序逐项从闪存读取以避免并发锁冲突，写入后需重启设备生效。',
		'Reading identity fields': '正在顺序读取硬件身份字段（%d/%d）...',
		'No changes to write': '没有需要写入的更改。',
		'Identity write confirm': '确认将以下硬件身份修改写入闪存？系统会在 /tmp 下自动保留原分区备份直至重启。',
		'Identity written': '硬件身份已写入并校验通过，请重启设备使用新值。',
		'Debug Capture': '调试抓包',
		'Debug Mode': '调试模式',
		'Debug mode note': '调试模式会在内存中持续保留最近的 PON、OMCI 和 OAM 原始报文（上限 20 MB）。开启时会先启动抓包再执行完整 PON 重启，重启后配置仍保留。',
		'Capture Buffer': '已缓存抓包大小',
		'Diagnostic Operations': '诊断操作',
		'Diagnostic ops note': '诊断包包含原始抓包、PON 状态、系统日志和网络配置。',
		'Download Diagnostic Package': '下载诊断包',
		'Collecting bundle...': '正在生成诊断包...',
		'Restart confirm': 'PON 线路和 OMCI/OAM 接口将被停止并重新启动，是否继续？',
		'PON restart completed.': 'PON 线路重启已完成。',
		'PON restart failed.': 'PON 线路重启失败。',
		'Kernel DebugFS Inspector': '内核 DebugFS 寄存器与状态查看器',
		'IPTV Bridge Status': 'IPTV 网桥实时状态',
		'IPTV Configuration': 'IPTV 网桥配置',
		'IPTV description': '将一个 LAN 口绑定到运营商 IPTV VLAN。应用配置时会自动把所选端口移出 br-lan。',
		'Enable IPTV Bridge': '启用 IPTV 专网桥接',
		'IPTV LAN Port': 'IPTV LAN 口',
		'LAN port detach hint': '所选端口将专用于机顶盒，应用后将从 br-lan 中移除。',
		'Uplink Device': '上联设备',
		'Uplink hint': '承载运营商 VLAN 的网络设备，通常为 pon0。',
		'Service VLAN': '业务 VLAN',
		'Service VLAN hint': '承载 DHCP、鉴权和点播；未设置独立组播 VLAN 时也承载组播流量。',
		'Multicast VLAN': '组播 VLAN',
		'Multicast VLAN hint': '可选。独立组播 VLAN 模式下用于 IPv4 组播下行并放行 IGMP 上行。',
		'IGMP Upstream VLAN': 'IGMP 上行 VLAN',
		'IGMP VLAN hint': '可选。留空时使用组播 VLAN；未设置独立组播 VLAN 时使用业务 VLAN。',
		'Same as multicast traffic': '与组播流量相同',
		'Err ASCII': '仅允许可打印 ASCII 字符。',
		'Err exact bytes': '必须恰好为 %d 字节。',
		'Err range bytes': '必须为 %d 到 %d 字节。',
		'Err SN': '请输入 16 位十六进制，或 4 字符厂商前缀加 8 位十六进制。',
		'Err RegID': '请输入 1–36 字节可打印 ASCII、72 位十六进制或 hex:<72位十六进制>。',
		'Err Chipset': '请输入恰好 16 位十六进制。',
		'Err OUI': '请输入 6 位十六进制（例如 111111）。',
		'Err CTC versions': '请输入空格或逗号分隔的十六进制字节（例如 21 30）。',
		'Err uint': '必须为非负整数。',
		'Err range': '必须为 %d 到 %d 之间的整数。',
		'Err MAC': '请输入有效的单播非零 MAC 地址（XX:XX:XX:XX:XX:XX）。',
		'Err PON SN': '必须为 4 位字母数字前缀加 8 位十六进制。',
		'Err ifname': '请输入 1–15 个字符的 Linux 网络设备名（字母、数字、_ . : -）。',
		'Err same dev': '上联设备不能与所选 IPTV LAN 口相同。',
		'Err same mcast': '两种业务共用同一 VLAN 时，请将组播 VLAN 留空。',
		'Err required': '此字段为必填项。',
		'Err img size': '镜像大小（%s）超过目标分区容量（%s）。',
		'Unavailable': '不可用',
		'Not available': '无数据'
	},
	'zh-TW': {
		'PON': 'PON 光纖',
		'IPTV': 'IPTV 專網',
		'Status & Optical': '狀態與光路',
		'Datapath & Events': '資料通路與事件',
		'Configuration': '參數設定',
		'Hardware Identity': '硬體身分',
		'Diagnostics': '診斷工具',
		'Open Original Page': '開啟原版頁面',
		'Refresh': '重新整理',
		'Auto-refresh': '自動重新整理',
		'Auto-poll': '自動輪詢',
		'Restart PON Line': '重新啟動 PON 線路',
		'Save & Apply': '儲存並套用',
		'Reload': '重新載入',
		'Reset Changes': '重設變更',
		'Write to Flash': '寫入快閃記憶體',
		'Copy': '複製',
		'Copy JSONL': '複製 JSONL',
		'Export JSONL': '匯出 JSONL',
		'Download': '下載',
		'Download Backup': '下載備份',
		'Clear': '清除',
		'Close': '關閉',
		'Cancel': '取消',
		'Confirm': '確認',
		'OK': '確定',
		'Loading...': '載入中...',
		'No data': '無資料',
		'Saved and applied': '已儲存並套用',
		'Operation completed': '操作已完成',
		'Copied to clipboard': '已複製到剪貼簿',
		'Action failed': '操作失敗',
		'Yes': '是',
		'No': '否',
		'Unknown': '未知',
		'Online': '線上',
		'Offline': '離線',
		'Up': '已啟用',
		'Down': '已斷線',
		'Inactive': '未啟用',
		'Active': '執行中',
		'Applied': '已套用',
		'Driver default': '驅動預設值',
		'Not active': '未執行',
		'Not assigned': '未指派',
		'Not configured': '未設定',
		'Not provisioned': '尚未下發',
		'Not negotiated': '尚未協商',
		'Not supported': '不支援',
		'Not applicable': '不適用',
		'Read failed': '讀取失敗',
		'Unchanged': '保持不變',
		'Any VLAN (transparent)': '任意 VLAN（透明傳輸）',
		'Any (All VLANs)': '任意（全部 VLAN）',
		'Line & Registration': '線路與註冊狀態',
		'SFF-8472 DDM Optical Telemetry': 'SFF-8472 DDM 光模組遙測',
		'Optical Power (dBm)': '光功率即時曲線 (dBm)',
		'PON Traffic': 'PON 介面即時流量',
		'Protocol Status': '協定狀態',
		'OMCI Protocol Status': 'OMCI 協定狀態',
		'EPON OAM Protocol Status': 'EPON OAM 協定狀態',
		'ITU-T PON Counters & Diagnostics': 'ITU-T PON 線路計數與診斷',
		'EPON Line Counters & Diagnostics': 'EPON 線路計數與診斷',
		'Mode Pending Banner': '已設定的線路模式（%s）與目前生效模式（%s）不同，重新啟動 PON 線路後生效。',
		'Active Mode': '目前線路模式',
		'Configured Mode': '設定線路模式',
		'Lifecycle': '線路生命週期',
		'Optical Signal': '光訊號偵測',
		'TX Gate': '光發射閘控',
		'Upstream TX Armed': '上行突發就緒',
		'PHY Ready': 'PHY 就緒',
		'PCS Sync': 'PCS 同步',
		'GTC Sync': 'GTC 同步狀態',
		'XGTC Sync': 'XGTC 同步狀態',
		'ONU State': 'ONU 狀態',
		'ONU-ID': 'ONU-ID',
		'MPCP State': 'MPCP 狀態',
		'LLID': 'LLID',
		'Calibration': '校準狀態',
		'Data Path': '資料通路',
		'Data Path Configured': '核心資料通路',
		'Service Ready': '服務就緒',
		'RX Optical Power': '接收光功率',
		'TX Optical Power': '發射光功率',
		'Module Temperature': '光模組溫度',
		'Supply Voltage': '供電電壓',
		'TX Bias Current': '發射偏置電流',
		'RX Power': '接收光功率',
		'TX Power': '發射光功率',
		'Tx': '傳送',
		'Rx': '接收',
		'Loaded': '已載入',
		'Missing': '遺失',
		'Invalid format': '格式無效',
		'Not required': '無需校準',
		'Stopped': '已停止',
		'Waiting for optical signal': '等待光訊號',
		'PMA configured': 'PMA 已設定',
		'Waiting for line synchronization': '等待線路同步',
		'Protocol activation in progress': '正在啟用線路協定',
		'Operational': '執行中',
		'Error': '錯誤',
		'O1 — Initial': 'O1 — 初始狀態',
		'O2-3 — Serial number': 'O2-3 — 序號狀態',
		'O4 — Ranging': 'O4 — 測距狀態',
		'O5 — Operation': 'O5 — 執行狀態',
		'O7 — Emergency stop': 'O7 — 緊急停止',
		'Waiting for discovery': '等待探索',
		'Waiting for Discovery Gate': '等待 Discovery Gate',
		'Register Request sent': '已傳送 Register Request',
		'Register received; ACK pending': '已收到 Register，等待傳送 ACK',
		'Registered': '已註冊',
		'Registration denied': '註冊遭拒',
		'Hunt': '正在搜尋同步',
		'Pre-sync': '預同步',
		'Synchronized': '已同步',
		'Re-synchronizing': '正在重新同步',
		'OLT did not request authentication': 'OLT 未要求驗證',
		'Pending': '等待結果',
		'Not reported': 'OLT 尚未回報',
		'Not authenticated': '尚未驗證',
		'Accepted': '驗證通過',
		'Rejected': '驗證遭拒',
		'LOID does not exist': 'LOID 不存在',
		'LOID exists, but the password is incorrect': 'LOID 存在，但密碼錯誤',
		'LOID is already authenticated by another ONU': '此 LOID 已被其他 ONU 驗證',
		'Reserved authentication status': '保留的驗證狀態',
		'PON line stopped': 'PON 線路已停止',
		'Waiting for GEM configuration': '等待 GEM 設定',
		'Waiting for PLOAM Alloc-ID assignment': '等待 PLOAM 指派 Alloc-ID',
		'PLOAM did not assign the Alloc-IDs in time': 'PLOAM 逾時未指派 Alloc-ID',
		'Existing kernel mapping': '核心已有對應',
		'Multiple data paths require packet classification': '多條資料通路需要封包分類支援',
		'Ambiguous GEM VLAN/P-bit mapping': '多條 GEM 通路的 VLAN / P-bit 規則衝突',
		'Failed to apply mapping': '套用對應失敗',
		'Failed to clear mapping': '清除對應失敗',
		'Waiting for CTC discovery': '等待 CTC 探索',
		'CTC version offered': '已回報 CTC 版本',
		'Transparent': '透明',
		'Add tag': '新增標籤',
		'Replace TCI': '取代 TCI',
		'Replace VID': '取代 VID',
		'Tag': '標記',
		'Translation': '轉換',
		'N:1 aggregation': 'N:1 彙整',
		'Trunk': 'Trunk',
		'OMCI Channel': 'OMCI 通道',
		'OAM Channel': 'OAM 通道',
		'LOID Configured': '已設定 LOID',
		'LOID Authentication': 'LOID 驗證狀態',
		'OLT Vendor ID': 'OLT 廠商 ID',
		'OLT Equipment ID': 'OLT 設備型號',
		'OLT Version': 'OLT 版本',
		'Data Path State': '資料通路狀態',
		'Active Alloc-ID': '目前 Alloc-ID',
		'Active GEM-ID': '目前 GEM-ID',
		'OMCI VLAN IDs': 'OMCI VLAN ID',
		'Multicast VLAN IDs': '群播下行 VLAN',
		'IGMP Upstream Tag Control': 'IGMP 上行標籤動作',
		'IGMP Upstream VLAN IDs': 'IGMP 上行 VLAN',
		'Enhanced Security / Keys': '增強安全 / 廣播金鑰',
		'Enhanced security disabled': '增強安全已停用',
		'Key index %s': '金鑰索引 %s',
		'MIB Counts': 'MIB 實體統計',
		'Messages (RX / TX / Err)': '訊息（接收 / 傳送 / 錯誤）',
		'Last Transaction': '最近 OMCI 交易',
		'IEEE OAM Discovery': 'IEEE OAM 探索',
		'OAM Profile': 'OAM 協定設定',
		'CTC Discovery': 'CTC 探索狀態',
		'CTC Version': 'CTC 協商版本',
		'CTC VLAN Mode': 'CTC VLAN 模式',
		'CTC VLAN IDs': 'CTC VLAN ID',
		'CTC Requests (GET / SET / Unsup)': 'CTC 請求（GET / SET / 未支援）',
		'Frames (Info RX / Org RX)': '訊框統計（Info RX / Org RX）',
		'Downstream Transport Frames': '下行傳輸訊框',
		'Upstream Bursts TX': '上行傳送突發',
		'Downstream PLOAMd RX': '下行 PLOAMd 接收',
		'Upstream PLOAMu TX': '上行 PLOAMu 傳送',
		'Downstream GEM Frames': '下行 GEM 訊框',
		'Upstream GEM Frames': '上行 GEM 訊框',
		'Discovery Gates RX': '收到 Discovery Gate',
		'Register Requests': '傳送 Register Request',
		'Register Messages RX': '收到 Register 訊息',
		'Register ACKs TX': '傳送 Register ACK',
		'Register NACKs': 'Register NACK',
		'MPCP Timeouts': 'MPCP 逾時',
		'MAC Errors': 'MAC 錯誤計數',
		'Receiver Activations': '接收啟動次數',
		'Sync Losses': '失步次數',
		'Recoveries': '復原次數',
		'Full Reinitializations': 'PMA 完整重新初始化',
		'Last Start Error': '最近啟動錯誤',
		'PCS Profile': 'PCS 設定檔',
		'Serial Configured': '已設定自訂 SN',
		'Registration-ID Configured': '已設定 Registration-ID',
		'No PON instances are configured.': '尚未設定任何 PON 執行個體。',
		'Device unavailable': '裝置無法使用',
		'Invalid status response': '狀態回應格式無效',
		'Unable to read protocol status': '無法讀取協定背景服務狀態',
		'GEM / VLAN Data Paths': 'GEM / VLAN 資料通路',
		'Live Protocol Events': '即時協定事件',
		'GEM / VLAN Candidates': 'GEM / VLAN 資料通路候選',
		'OMCI Provisioning Entities': 'OMCI 設定實體 (MIB)',
		'Kernel Active Data Path': '核心目前資料通路',
		'Alloc ID': 'Alloc ID',
		'GEM ID': 'GEM ID',
		'VLAN ID': 'VLAN ID',
		'P-bit Mask': 'P-bit 遮罩',
		'Type': '類型',
		'Unicast': '單播',
		'Multicast': '群播',
		'Class ID': '類別 ID',
		'Class Name': '管理實體類別名稱',
		'Entity ID': '實體 ID',
		'Attributes': '屬性數',
		'Entity Details': 'OMCI 實體詳情',
		'Event Details': '協定事件詳情',
		'Seq': '序號',
		'Time': '時間',
		'Kind': '類型',
		'Message': '訊息內容',
		'All Kinds': '全部類型',
		'No events recorded': '尚無協定事件',
		'EPON OAM datapath note': 'OMCI GEM/VLAN 資料通路僅適用於 ITU-T PON 線路；上方顯示核心目前資料通路資訊。',
		'PON Line': 'PON 線路',
		'PON Interface': 'PON 介面',
		'Line Mode': '線路模式',
		'Serial Number (SN)': '序號 (SN)',
		'Board serial number': '主機板序號',
		'Registration-ID': 'Registration-ID',
		'Active SN': '生效 SN',
		'Pending SN': '待生效 SN',
		'Line config note': '線路模式與註冊身分在 PON 介面重新啟動後生效。',
		'RegID hint': '選填；支援 1–36 位元組可列印 ASCII、72 位十六進位或 hex:<72位>。留空則以全零上報。',
		'OMCI Settings': 'OMCI 設定',
		'EPON OAM Settings': 'EPON OAM 設定',
		'Authentication': '驗證參數',
		'ONU Identity': 'ONU 身分資訊',
		'Compatibility': '相容性選項',
		'XG-PON Configuration': 'XG-PON 線路設定',
		'EPON Configuration': 'EPON 線路設定',
		'OMCI Interface': 'OMCI 介面',
		'OAM Interface': 'OAM 介面',
		'LOID': 'LOID',
		'LOID Password': 'LOID 密碼',
		'Vendor ID': '廠商 ID',
		'Vendor ID hint': '通常與序號前四個字元相同。',
		'Equipment ID': '設備型號 ID',
		'Hardware Version': '硬體版本',
		'Software Version': '軟體版本',
		'Firmware Version': '韌體版本',
		'Operator ID': '電信商 ID',
		'OMCC Version': 'OMCC 版本',
		'OMCC Huawei hint': '若在華為 OLT 下無法註冊，請嘗試改用 0x86。',
		'Disable Enhanced Security (Class 332)': '停用增強安全 (Class 332)',
		'Alloc-ID Wait Timeout': 'Alloc-ID 等待逾時',
		'Alloc timeout hint': '等待 PLOAM 指派 Alloc-ID 的逾時秒數（0 表示停用逾時）。',
		'ONU Short Model': 'ONU 短型號',
		'Chipset ID': '晶片 ID',
		'Ethernet Port Count': '乙太網路埠數量',
		'CTC OUI': 'CTC OUI',
		'CTC Versions': 'CTC 版本清單',
		'PON Board Data': 'PON 主機板資料',
		'Target Storage': '目標儲存分區',
		'Upload & Write': '上傳並寫入',
		'Board data confirm': '確定將「%s」（%s）寫入快閃目標「%s」？寫入不相容映像可能損壞光校準或硬體身分（原分區會自動備份於 /tmp）。',
		'Board data written': '主機板資料已寫入 %s 並通過驗證，請重新啟動裝置套用。',
		'Uploading...': '上傳中...',
		'Writing to flash...': '正在寫入並驗證快閃記憶體...',
		'PON Serial Number': 'PON 序號',
		'Device Serial Number': '裝置序號',
		'PON MAC Address': 'PON MAC 位址',
		'Board MAC Address': '主機板 MAC 位址',
		'LAN Base MAC Address': 'LAN 基礎 MAC 位址',
		'Hardware identity note': '欄位會依序逐一從快閃分區讀取以避免鎖定衝突，寫入後需重新啟動生效。',
		'Reading identity fields': '正在依序讀取硬體身分欄位（%d/%d）...',
		'No changes to write': '沒有需要寫入的變更。',
		'Identity write confirm': '確定將以下硬體身分變更寫入快閃記憶體？原始映像備份將保留在 /tmp 直至重新啟動。',
		'Identity written': '硬體身分已寫入並驗證通過，請重新啟動裝置套用新值。',
		'Debug Capture': '除錯擷取',
		'Debug Mode': '除錯模式',
		'Debug mode note': '除錯模式會於記憶體持續保留最近的 PON、OMCI 與 OAM 原始封包（上限 20 MB）。啟用時會先啟動擷取再重新啟動 PON，重開機後仍保留設定。',
		'Capture Buffer': '已快取擷取大小',
		'Diagnostic Operations': '診斷操作',
		'Diagnostic ops note': '診斷封包包含原始封包擷取、PON 狀態、系統日誌與網路設定。',
		'Download Diagnostic Package': '下載診斷封包',
		'Collecting bundle...': '正在產生診斷封包...',
		'Restart confirm': 'PON 線路與 OMCI/OAM 介面將停止並重新啟動，是否繼續？',
		'PON restart completed.': 'PON 線路重新啟動完成。',
		'PON restart failed.': 'PON 線路重新啟動失敗。',
		'Kernel DebugFS Inspector': '核心 DebugFS 檢視器',
		'IPTV Bridge Status': 'IPTV 網橋即時狀態',
		'IPTV Configuration': 'IPTV 網橋設定',
		'IPTV description': '將一個 LAN 埠綁定至電信商 IPTV VLAN。套用設定時會將所選埠移出 br-lan。',
		'Enable IPTV Bridge': '啟用 IPTV 專網橋接',
		'IPTV LAN Port': 'IPTV LAN 埠',
		'LAN port detach hint': '所選埠將專用於機上盒，套用後會自 br-lan 移除。',
		'Uplink Device': '上聯裝置',
		'Uplink hint': '承載電信商 VLAN 的網路裝置，通常為 pon0。',
		'Service VLAN': '服務 VLAN',
		'Service VLAN hint': '承載 DHCP、驗證與隨選視訊；未設獨立群播 VLAN 時亦承載群播流量。',
		'Multicast VLAN': '群播 VLAN',
		'Multicast VLAN hint': '選填。獨立群播 VLAN 模式供 IPv4 群播下行並允許 IGMP 上行。',
		'IGMP Upstream VLAN': 'IGMP 上行 VLAN',
		'IGMP VLAN hint': '選填。留空使用群播 VLAN；未設群播 VLAN 時使用服務 VLAN。',
		'Same as multicast traffic': '與群播流量相同',
		'Err ASCII': '僅允許使用可列印 ASCII 字元。',
		'Err exact bytes': '必須恰好為 %d 位元組。',
		'Err range bytes': '必須介於 %d 與 %d 位元組之間。',
		'Err SN': '請輸入 16 位十六進位，或 4 字元廠商前綴加 8 位十六進位。',
		'Err RegID': '請輸入 1–36 位元組可列印 ASCII、72 位十六進位或 hex:<72位>。',
		'Err Chipset': '請輸入恰好 16 位十六進位。',
		'Err OUI': '請輸入 6 位十六進位（例如 111111）。',
		'Err CTC versions': '請輸入以空白或逗號分隔的十六進位位元組（例如 21 30）。',
		'Err uint': '必須為非負整數。',
		'Err range': '必須為 %d 到 %d 之間的整數。',
		'Err MAC': '必須為有效的單播非零 MAC 位址（XX:XX:XX:XX:XX:XX）。',
		'Err PON SN': '必須為 4 位英數前綴加 8 位十六進位。',
		'Err ifname': '請輸入 1–15 個字元的 Linux 網路裝置名稱。',
		'Err same dev': '上聯裝置不得與所選 IPTV LAN 埠相同。',
		'Err same mcast': '兩種服務共用相同 VLAN 時請將群播 VLAN 留空。',
		'Err required': '此欄位為必填。',
		'Err img size': '映像大小（%s）超出目標分區容量（%s）。',
		'Unavailable': '無法使用',
		'Not available': '無資料'
	},
	'fr': {
		'PON': 'PON',
		'IPTV': 'IPTV',
		'Status & Optical': 'État & Optique',
		'Datapath & Events': 'Flux & Événements',
		'Configuration': 'Configuration',
		'Hardware Identity': 'Identité Matérielle',
		'Diagnostics': 'Diagnostics',
		'Open Original Page': 'Ouvrir la page originale',
		'Refresh': 'Actualiser',
		'Auto-refresh': 'Actualisation auto',
		'Auto-poll': 'Sondage auto',
		'Restart PON Line': 'Redémarrer la ligne PON',
		'Save & Apply': 'Enregistrer & Appliquer',
		'Reload': 'Recharger',
		'Reset Changes': 'Réinitialiser',
		'Write to Flash': 'Écrire en Flash',
		'Copy': 'Copier',
		'Copy JSONL': 'Copier JSONL',
		'Export JSONL': 'Exporter JSONL',
		'Download': 'Télécharger',
		'Download Backup': 'Télécharger la sauvegarde',
		'Clear': 'Effacer',
		'Close': 'Fermer',
		'Cancel': 'Annuler',
		'Confirm': 'Confirmer',
		'OK': 'OK',
		'Loading...': 'Chargement...',
		'No data': 'Aucune donnée',
		'Saved and applied': 'Enregistré et appliqué',
		'Operation completed': 'Opération terminée',
		'Copied to clipboard': 'Copié dans le presse-papiers',
		'Action failed': 'Échec de l’opération',
		'Yes': 'Oui',
		'No': 'Non',
		'Unknown': 'Inconnu',
		'Online': 'En ligne',
		'Offline': 'Hors ligne',
		'Up': 'Actif',
		'Down': 'Inactif',
		'Inactive': 'Inactif',
		'Active': 'Actif',
		'Applied': 'Appliqué',
		'Driver default': 'Par défaut (pilote)',
		'Not active': 'Non actif',
		'Not assigned': 'Non attribué',
		'Not configured': 'Non configuré',
		'Not provisioned': 'Non provisionné',
		'Not negotiated': 'Non négocié',
		'Not supported': 'Non pris en charge',
		'Not applicable': 'Non applicable',
		'Read failed': 'Échec de lecture',
		'Unchanged': 'Inchangé',
		'Any VLAN (transparent)': 'Tout VLAN (transparent)',
		'Any (All VLANs)': 'Tous les VLANs',
		'Line & Registration': 'Ligne & Enregistrement',
		'SFF-8472 DDM Optical Telemetry': 'Télémétrie Optique DDM SFF-8472',
		'Optical Power (dBm)': 'Puissance Optique (dBm)',
		'PON Traffic': 'Trafic PON',
		'Protocol Status': 'État du protocole',
		'OMCI Protocol Status': 'État du protocole OMCI',
		'EPON OAM Protocol Status': 'État du protocole EPON OAM',
		'ITU-T PON Counters & Diagnostics': 'Compteurs & Diagnostics PON ITU-T',
		'EPON Line Counters & Diagnostics': 'Compteurs & Diagnostics EPON',
		'Mode Pending Banner': 'Le mode configuré (%s) diffère du mode actif (%s). Redémarrez la ligne PON pour appliquer.',
		'Active Mode': 'Mode actif',
		'Configured Mode': 'Mode configuré',
		'Lifecycle': 'Cycle de vie',
		'Optical Signal': 'Signal optique',
		'TX Gate': 'Porte TX',
		'Upstream TX Armed': 'TX montant armé',
		'PHY Ready': 'PHY prêt',
		'PCS Sync': 'Synchro PCS',
		'GTC Sync': 'Synchro GTC',
		'XGTC Sync': 'Synchro XGTC',
		'ONU State': 'État ONU',
		'ONU-ID': 'ONU-ID',
		'MPCP State': 'État MPCP',
		'LLID': 'LLID',
		'Calibration': 'Calibration',
		'Data Path': 'Chemin de données',
		'Data Path Configured': 'Chemin noyau configuré',
		'Service Ready': 'Service prêt',
		'RX Optical Power': 'Puissance RX',
		'TX Optical Power': 'Puissance TX',
		'Module Temperature': 'Température module',
		'Supply Voltage': 'Tension',
		'TX Bias Current': 'Courant de polarisation',
		'RX Power': 'Puissance RX',
		'TX Power': 'Puissance TX',
		'Tx': 'Tx',
		'Rx': 'Rx',
		'Loaded': 'Chargée',
		'Missing': 'Manquante',
		'Invalid format': 'Format invalide',
		'Not required': 'Non requise',
		'Stopped': 'Arrêté',
		'Waiting for optical signal': 'En attente du signal optique',
		'PMA configured': 'PMA configuré',
		'Waiting for line synchronization': 'En attente de synchronisation',
		'Protocol activation in progress': 'Activation du protocole en cours',
		'Operational': 'Opérationnel',
		'Error': 'Erreur',
		'Accepted': 'Accepté',
		'Rejected': 'Rejeté',
		'Pending': 'En attente',
		'Registered': 'Enregistré',
		'Registration denied': 'Enregistrement refusé',
		'GEM / VLAN Data Paths': 'Chemins GEM / VLAN',
		'Live Protocol Events': 'Événements en direct',
		'GEM / VLAN Candidates': 'Candidats GEM / VLAN',
		'OMCI Provisioning Entities': 'Entités OMCI (MIB)',
		'Kernel Active Data Path': 'Chemin actif noyau',
		'Unicast': 'Unicast',
		'Multicast': 'Multicast',
		'All Kinds': 'Tous types',
		'No events recorded': 'Aucun événement enregistré',
		'PON Line': 'Ligne PON',
		'PON Interface': 'Interface PON',
		'Line Mode': 'Mode de ligne',
		'Serial Number (SN)': 'Numéro de série (SN)',
		'OMCI Settings': 'Paramètres OMCI',
		'EPON OAM Settings': 'Paramètres EPON OAM',
		'Authentication': 'Authentification',
		'ONU Identity': 'Identité ONU',
		'Compatibility': 'Compatibilité',
		'PON Board Data': 'Données carte PON',
		'Target Storage': 'Stockage cible',
		'Upload & Write': 'Téléverser & Écrire',
		'Debug Capture': 'Capture de débogage',
		'Debug Mode': 'Mode débogage',
		'Capture Buffer': 'Tampon de capture',
		'Diagnostic Operations': 'Opérations de diagnostic',
		'Download Diagnostic Package': 'Télécharger le pack de diagnostic',
		'Kernel DebugFS Inspector': 'Inspecteur DebugFS noyau',
		'IPTV Bridge Status': 'État du pont IPTV',
		'IPTV Configuration': 'Configuration IPTV',
		'Enable IPTV Bridge': 'Activer le pont IPTV',
		'IPTV LAN Port': 'Port LAN IPTV',
		'Uplink Device': 'Interface montante',
		'Service VLAN': 'VLAN de service',
		'Multicast VLAN': 'VLAN Multicast',
		'IGMP Upstream VLAN': 'VLAN IGMP montant',
		'Same as multicast traffic': 'Identique au trafic multicast',
		'PON restart completed.': 'Redémarrage PON terminé.',
		'PON restart failed.': 'Échec du redémarrage PON.',
		'Unavailable': 'Indisponible',
		'Not available': 'Non disponible',
		'O1 — Initial': 'O1 — Initial',
		'O2-3 — Serial number': 'O2-3 — Numéro de série',
		'O4 — Ranging': 'O4 — Mesure de distance',
		'O5 — Operation': 'O5 — Opérationnel',
		'O7 — Emergency stop': 'O7 — Arrêt d’urgence',
		'Waiting for discovery': 'En attente de découverte',
		'Waiting for Discovery Gate': 'En attente de Discovery Gate',
		'Register Request sent': 'Register Request envoyé',
		'Register received; ACK pending': 'Register reçu ; ACK en attente',
		'Hunt': 'Recherche de synchro',
		'Pre-sync': 'Pré-synchro',
		'Synchronized': 'Synchronisé',
		'Re-synchronizing': 'Re-synchronisation',
		'OLT did not request authentication': 'L’OLT n’a pas demandé d’authentification',
		'Not reported': 'Non signalé',
		'Not authenticated': 'Non authentifié',
		'LOID does not exist': 'Le LOID n’existe pas',
		'LOID exists, but the password is incorrect': 'Le LOID existe mais le mot de passe est incorrect',
		'LOID is already authenticated by another ONU': 'Le LOID est déjà authentifié par un autre ONU',
		'Reserved authentication status': 'Statut d’authentification réservé',
		'PON line stopped': 'Ligne PON arrêtée',
		'Waiting for GEM configuration': 'En attente de configuration GEM',
		'Waiting for PLOAM Alloc-ID assignment': 'En attente d’attribution Alloc-ID PLOAM',
		'PLOAM did not assign the Alloc-IDs in time': 'Délai dépassé pour l’attribution Alloc-ID',
		'Existing kernel mapping': 'Mappage noyau existant',
		'Multiple data paths require packet classification': 'Plusieurs flux nécessitent une classification',
		'Ambiguous GEM VLAN/P-bit mapping': 'Mappage GEM VLAN/P-bit ambigu',
		'Failed to apply mapping': 'Échec d’application du mappage',
		'Failed to clear mapping': 'Échec de suppression du mappage',
		'Waiting for CTC discovery': 'En attente de découverte CTC',
		'CTC version offered': 'Version CTC proposée',
		'Transparent': 'Transparent',
		'Add tag': 'Ajouter balise',
		'Replace TCI': 'Remplacer TCI',
		'Replace VID': 'Remplacer VID',
		'Tag': 'Balise',
		'Translation': 'Translation',
		'N:1 aggregation': 'Agrégation N:1',
		'Trunk': 'Trunk',
		'OMCI Channel': 'Canal OMCI',
		'OAM Channel': 'Canal OAM',
		'LOID Configured': 'LOID configuré',
		'LOID Authentication': 'Authentification LOID',
		'OLT Vendor ID': 'ID fabricant OLT',
		'OLT Equipment ID': 'ID équipement OLT',
		'OLT Version': 'Version OLT',
		'Data Path State': 'État du chemin de données',
		'Active Alloc-ID': 'Alloc-ID actif',
		'Active GEM-ID': 'GEM-ID actif',
		'OMCI VLAN IDs': 'VLAN ID OMCI',
		'Multicast VLAN IDs': 'VLAN ID Multicast',
		'IGMP Upstream Tag Control': 'Action balise IGMP montant',
		'IGMP Upstream VLAN IDs': 'VLAN ID IGMP montant',
		'Enhanced Security / Keys': 'Sécurité renforcée / Clés',
		'Enhanced security disabled': 'Sécurité renforcée désactivée',
		'Key index %s': 'Index de clé %s',
		'MIB Counts': 'Compteurs MIB',
		'Messages (RX / TX / Err)': 'Messages (RX / TX / Err)',
		'Last Transaction': 'Dernière transaction',
		'IEEE OAM Discovery': 'Découverte OAM IEEE',
		'OAM Profile': 'Profil OAM',
		'CTC Discovery': 'Découverte CTC',
		'CTC Version': 'Version CTC',
		'CTC VLAN Mode': 'Mode VLAN CTC',
		'CTC VLAN IDs': 'VLAN ID CTC',
		'CTC Requests (GET / SET / Unsup)': 'Requêtes CTC (GET / SET / Non supp.)',
		'Frames (Info RX / Org RX)': 'Trames (Info RX / Org RX)',
		'Downstream Transport Frames': 'Trames de transport descendantes',
		'Upstream Bursts TX': 'Rafales montantes TX',
		'Downstream PLOAMd RX': 'PLOAMd reçus',
		'Upstream PLOAMu TX': 'PLOAMu émis',
		'Downstream GEM Frames': 'Trames GEM descendantes',
		'Upstream GEM Frames': 'Trames GEM montantes',
		'Discovery Gates RX': 'Discovery Gates reçus',
		'Register Requests': 'Requêtes Register',
		'Register Messages RX': 'Messages Register reçus',
		'Register ACKs TX': 'ACK Register émis',
		'Register NACKs': 'NACK Register',
		'MPCP Timeouts': 'Délais MPCP expirés',
		'MAC Errors': 'Erreurs MAC',
		'Receiver Activations': 'Activations récepteur',
		'Sync Losses': 'Pertes de synchro',
		'Recoveries': 'Reprises',
		'Full Reinitializations': 'Réinitialisations complètes PMA',
		'Last Start Error': 'Dernière erreur démarrage',
		'PCS Profile': 'Profil PCS',
		'Serial Configured': 'SN configuré',
		'Registration-ID Configured': 'Registration-ID configuré',
		'No PON instances are configured.': 'Aucune instance PON configurée.',
		'Device unavailable': 'Périphérique indisponible',
		'Invalid status response': 'Réponse d’état invalide',
		'Unable to read protocol status': 'Impossible de lire l’état du protocole',
		'Alloc ID': 'Alloc ID',
		'GEM ID': 'GEM ID',
		'VLAN ID': 'VLAN ID',
		'P-bit Mask': 'Masque P-bit',
		'Type': 'Type',
		'Class ID': 'ID Classe',
		'Class Name': 'Nom de classe',
		'Entity ID': 'ID Entité',
		'Attributes': 'Attributs',
		'Entity Details': 'Détails de l’entité',
		'Event Details': 'Détails de l’événement',
		'Seq': 'Seq',
		'Time': 'Heure',
		'Kind': 'Type',
		'Message': 'Message',
		'EPON OAM datapath note': 'Les chemins GEM/VLAN OMCI concernent les lignes PON ITU-T. Le chemin noyau actif est affiché ci-dessus.',
		'Board serial number': 'Numéro de série carte',
		'Registration-ID': 'Registration-ID',
		'Active SN': 'SN actif',
		'Pending SN': 'SN en attente',
		'Line config note': 'Le mode de ligne et l’identité prennent effet après le redémarrage de l’interface PON.',
		'RegID hint': 'Optionnel ; ASCII imprimable (1–36 octets), 72 hex ou hex:<72hex>. Envoyé à zéro si vide.',
		'XG-PON Configuration': 'Configuration XG-PON',
		'EPON Configuration': 'Configuration EPON',
		'OMCI Interface': 'Interface OMCI',
		'OAM Interface': 'Interface OAM',
		'LOID': 'LOID',
		'LOID Password': 'Mot de passe LOID',
		'Vendor ID': 'ID fabricant',
		'Vendor ID hint': 'Généralement identique aux 4 premiers caractères du numéro de série.',
		'Equipment ID': 'ID équipement',
		'Hardware Version': 'Version matérielle',
		'Software Version': 'Version logicielle',
		'Firmware Version': 'Version firmware',
		'Operator ID': 'ID opérateur',
		'OMCC Version': 'Version OMCC',
		'OMCC Huawei hint': 'Si l’ONU ne s’enregistre pas sur un OLT Huawei, essayez 0x86.',
		'Disable Enhanced Security (Class 332)': 'Désactiver sécurité renforcée (Class 332)',
		'Alloc-ID Wait Timeout': 'Délai d’attente Alloc-ID',
		'Alloc timeout hint': 'Secondes d’attente avant échec d’attribution Alloc-ID (0 désactive).',
		'ONU Short Model': 'Modèle court ONU',
		'Chipset ID': 'ID chipset',
		'Ethernet Port Count': 'Nombre de ports Ethernet',
		'CTC OUI': 'OUI CTC',
		'CTC Versions': 'Versions CTC',
		'Board data confirm': 'Écrire « %s » (%s) sur la cible flash « %s » ? Une image incompatible peut casser la calibration ou l’identité.',
		'Board data written': 'Données écrites sur %s et vérifiées. Redémarrez l’appareil pour appliquer.',
		'Uploading...': 'Téléversement...',
		'Writing to flash...': 'Écriture en flash...',
		'PON Serial Number': 'Numéro de série PON',
		'Device Serial Number': 'Numéro de série appareil',
		'PON MAC Address': 'Adresse MAC PON',
		'Board MAC Address': 'Adresse MAC carte',
		'LAN Base MAC Address': 'Adresse MAC de base LAN',
		'Hardware identity note': 'Les champs sont lus séquentiellement en flash. Redémarrez pour appliquer.',
		'Reading identity fields': 'Lecture séquentielle des champs (%d/%d)...',
		'No changes to write': 'Aucune modification à écrire.',
		'Identity write confirm': 'Écrire ces modifications d’identité en flash ? Une sauvegarde est conservée dans /tmp.',
		'Identity written': 'Identité matérielle écrite et vérifiée. Redémarrez pour utiliser les nouvelles valeurs.',
		'Debug mode note': 'Le mode débogage conserve les paquets PON/OMCI/OAM en RAM (max 20 Mo) et persiste après redémarrage. L’activation redémarre le PON.',
		'Diagnostic ops note': 'Le pack contient captures brutes, état PON, journaux système et configuration réseau.',
		'Collecting bundle...': 'Création du pack de diagnostic...',
		'Restart confirm': 'La ligne PON et les interfaces OMCI/OAM seront arrêtées puis redémarrées. Continuer ?',
		'IPTV description': 'Lie un port LAN au VLAN IPTV opérateur et retire ce port de br-lan.',
		'LAN port detach hint': 'Le port choisi est dédié au décodeur et sera retiré de br-lan.',
		'Uplink hint': 'Interface réseau portant les VLANs opérateur, normalement pon0.',
		'Service VLAN hint': 'Transporte DHCP, authentification, VoD et multicast si aucun VLAN dédié.',
		'Multicast VLAN hint': 'Optionnel. VLAN séparé pour le flux multicast IPv4 descendant.',
		'IGMP VLAN hint': 'Optionnel. Laissez vide pour utiliser le VLAN multicast ou de service.',
		'Err ASCII': 'Seuls les caractères ASCII imprimables sont autorisés.',
		'Err exact bytes': 'Doit contenir exactement %d octets.',
		'Err range bytes': 'Doit contenir entre %d et %d octets.',
		'Err SN': 'Utilisez 16 chiffres hexadécimaux ou 4 caractères vendeur + 8 hex.',
		'Err RegID': 'Utilisez 1–36 octets ASCII, 72 hex ou hex:<72hex>.',
		'Err Chipset': 'Utilisez exactement 16 chiffres hexadécimaux.',
		'Err OUI': 'Utilisez 6 chiffres hexadécimaux (ex. 111111).',
		'Err CTC versions': 'Utilisez des octets hex séparés par espace ou virgule (ex. 21 30).',
		'Err uint': 'Doit être un entier non négatif.',
		'Err range': 'Doit être un entier entre %d et %d.',
		'Err MAC': 'Doit être une adresse MAC unicast non nulle valide.',
		'Err PON SN': 'Doit contenir 4 caractères alphanumériques suivis de 8 hex.',
		'Err ifname': 'Nom d’interface Linux valide requis (1–15 caractères).',
		'Err same dev': 'L’interface montante doit différer du port LAN IPTV.',
		'Err same mcast': 'Laissez le VLAN multicast vide s’il est identique au VLAN de service.',
		'Err required': 'Ce champ est obligatoire.',
		'Err img size': 'La taille de l’image (%s) dépasse la capacité (%s).'
	},
	'es': {
		'PON': 'PON',
		'IPTV': 'IPTV',
		'Status & Optical': 'Estado y Óptica',
		'Datapath & Events': 'Ruta de Datos y Eventos',
		'Configuration': 'Configuración',
		'Hardware Identity': 'Identidad de Hardware',
		'Diagnostics': 'Diagnóstico',
		'Open Original Page': 'Abrir página original',
		'Refresh': 'Actualizar',
		'Auto-refresh': 'Auto-actualizar',
		'Auto-poll': 'Sondeo auto',
		'Restart PON Line': 'Reiniciar línea PON',
		'Save & Apply': 'Guardar y Aplicar',
		'Reload': 'Recargar',
		'Reset Changes': 'Restablecer',
		'Write to Flash': 'Escribir en Flash',
		'Copy': 'Copiar',
		'Copy JSONL': 'Copiar JSONL',
		'Export JSONL': 'Exportar JSONL',
		'Download': 'Descargar',
		'Download Backup': 'Descargar copia',
		'Clear': 'Limpiar',
		'Close': 'Cerrar',
		'Cancel': 'Cancelar',
		'Confirm': 'Confirmar',
		'OK': 'Aceptar',
		'Loading...': 'Cargando...',
		'No data': 'Sin datos',
		'Saved and applied': 'Guardado y aplicado',
		'Operation completed': 'Operación completada',
		'Copied to clipboard': 'Copiado al portapapeles',
		'Action failed': 'Error en la operación',
		'Yes': 'Sí',
		'No': 'No',
		'Unknown': 'Desconocido',
		'Online': 'En línea',
		'Offline': 'Desconectado',
		'Up': 'Activo',
		'Down': 'Inactivo',
		'Inactive': 'Inactivo',
		'Active': 'Activo',
		'Applied': 'Aplicado',
		'Driver default': 'Predeterminado del controlador',
		'Not active': 'Inactivo',
		'Not assigned': 'No asignado',
		'Not configured': 'No configurado',
		'Not provisioned': 'No aprovisionado',
		'Not negotiated': 'No negociado',
		'Not supported': 'No compatible',
		'Not applicable': 'No aplicable',
		'Read failed': 'Error de lectura',
		'Unchanged': 'Sin cambios',
		'Any VLAN (transparent)': 'Cualquier VLAN (transparente)',
		'Any (All VLANs)': 'Todas las VLANs',
		'Line & Registration': 'Línea y Registro',
		'SFF-8472 DDM Optical Telemetry': 'Telemetría Óptica DDM SFF-8472',
		'Optical Power (dBm)': 'Potencia Óptica (dBm)',
		'PON Traffic': 'Tráfico PON',
		'Protocol Status': 'Estado del protocolo',
		'OMCI Protocol Status': 'Estado del protocolo OMCI',
		'EPON OAM Protocol Status': 'Estado del protocolo EPON OAM',
		'ITU-T PON Counters & Diagnostics': 'Contadores y Diagnóstico PON ITU-T',
		'EPON Line Counters & Diagnostics': 'Contadores y Diagnóstico EPON',
		'Mode Pending Banner': 'El modo configurado (%s) difiere del modo activo (%s). Reinicie la línea PON para aplicar.',
		'Active Mode': 'Modo activo',
		'Configured Mode': 'Modo configurado',
		'Lifecycle': 'Ciclo de vida',
		'Optical Signal': 'Señal óptica',
		'TX Gate': 'Compuerta TX',
		'Upstream TX Armed': 'TX ascendente listo',
		'PHY Ready': 'PHY listo',
		'PCS Sync': 'Sincronía PCS',
		'GTC Sync': 'Sincronía GTC',
		'XGTC Sync': 'Sincronía XGTC',
		'ONU State': 'Estado ONU',
		'ONU-ID': 'ONU-ID',
		'MPCP State': 'Estado MPCP',
		'LLID': 'LLID',
		'Calibration': 'Calibración',
		'Data Path': 'Ruta de datos',
		'Data Path Configured': 'Ruta del núcleo configurada',
		'Service Ready': 'Servicio listo',
		'RX Optical Power': 'Potencia RX',
		'TX Optical Power': 'Potencia TX',
		'Module Temperature': 'Temperatura del módulo',
		'Supply Voltage': 'Voltaje',
		'TX Bias Current': 'Corriente de polarización',
		'RX Power': 'Potencia RX',
		'TX Power': 'Potencia TX',
		'Tx': 'Tx',
		'Rx': 'Rx',
		'Loaded': 'Cargada',
		'Missing': 'Faltante',
		'Invalid format': 'Formato inválido',
		'Not required': 'No requerida',
		'Stopped': 'Detenido',
		'Waiting for optical signal': 'Esperando señal óptica',
		'PMA configured': 'PMA configurado',
		'Waiting for line synchronization': 'Esperando sincronización de línea',
		'Protocol activation in progress': 'Activando protocolo',
		'Operational': 'Operativo',
		'Error': 'Error',
		'Accepted': 'Aceptado',
		'Rejected': 'Rechazado',
		'Pending': 'Pendiente',
		'Registered': 'Registrado',
		'Registration denied': 'Registro denegado',
		'GEM / VLAN Data Paths': 'Rutas GEM / VLAN',
		'Live Protocol Events': 'Eventos en vivo',
		'GEM / VLAN Candidates': 'Candidatos GEM / VLAN',
		'OMCI Provisioning Entities': 'Entidades OMCI (MIB)',
		'Kernel Active Data Path': 'Ruta activa del núcleo',
		'Unicast': 'Unicast',
		'Multicast': 'Multicast',
		'All Kinds': 'Todos los tipos',
		'No events recorded': 'No hay eventos registrados',
		'PON Line': 'Línea PON',
		'PON Interface': 'Interfaz PON',
		'Line Mode': 'Modo de línea',
		'Serial Number (SN)': 'Número de serie (SN)',
		'OMCI Settings': 'Ajustes OMCI',
		'EPON OAM Settings': 'Ajustes EPON OAM',
		'Authentication': 'Autenticación',
		'ONU Identity': 'Identidad ONU',
		'Compatibility': 'Compatibilidad',
		'PON Board Data': 'Datos de placa PON',
		'Target Storage': 'Almacenamiento destino',
		'Upload & Write': 'Subir y escribir',
		'Debug Capture': 'Captura de depuración',
		'Debug Mode': 'Modo depuración',
		'Capture Buffer': 'Búfer de captura',
		'Diagnostic Operations': 'Operaciones de diagnóstico',
		'Download Diagnostic Package': 'Descargar paquete de diagnóstico',
		'Kernel DebugFS Inspector': 'Inspector DebugFS del núcleo',
		'IPTV Bridge Status': 'Estado del puente IPTV',
		'IPTV Configuration': 'Configuración IPTV',
		'Enable IPTV Bridge': 'Habilitar puente IPTV',
		'IPTV LAN Port': 'Puerto LAN IPTV',
		'Uplink Device': 'Dispositivo ascendente',
		'Service VLAN': 'VLAN de servicio',
		'Multicast VLAN': 'VLAN Multicast',
		'IGMP Upstream VLAN': 'VLAN IGMP ascendente',
		'Same as multicast traffic': 'Igual que el tráfico multicast',
		'PON restart completed.': 'Reinicio de PON completado.',
		'PON restart failed.': 'Error al reiniciar PON.',
		'Unavailable': 'No disponible',
		'Not available': 'No disponible',
		'O1 — Initial': 'O1 — Inicial',
		'O2-3 — Serial number': 'O2-3 — Número de serie',
		'O4 — Ranging': 'O4 — Calibración de distancia',
		'O5 — Operation': 'O5 — Operación',
		'O7 — Emergency stop': 'O7 — Parada de emergencia',
		'Waiting for discovery': 'Esperando descubrimiento',
		'Waiting for Discovery Gate': 'Esperando Discovery Gate',
		'Register Request sent': 'Register Request enviado',
		'Register received; ACK pending': 'Register recibido; ACK pendiente',
		'Hunt': 'Buscando sincronía',
		'Pre-sync': 'Pre-sincronía',
		'Synchronized': 'Sincronizado',
		'Re-synchronizing': 'Re-sincronizando',
		'OLT did not request authentication': 'El OLT no solicitó autenticación',
		'Not reported': 'No reportado',
		'Not authenticated': 'No autenticado',
		'LOID does not exist': 'El LOID no existe',
		'LOID exists, but the password is incorrect': 'El LOID existe pero la contraseña es incorrecta',
		'LOID is already authenticated by another ONU': 'El LOID ya está autenticado por otra ONU',
		'Reserved authentication status': 'Estado de autenticación reservado',
		'PON line stopped': 'Línea PON detenida',
		'Waiting for GEM configuration': 'Esperando configuración GEM',
		'Waiting for PLOAM Alloc-ID assignment': 'Esperando asignación Alloc-ID PLOAM',
		'PLOAM did not assign the Alloc-IDs in time': 'Tiempo agotado esperando Alloc-ID',
		'Existing kernel mapping': 'Mapeo de núcleo existente',
		'Multiple data paths require packet classification': 'Múltiples rutas requieren clasificación de paquetes',
		'Ambiguous GEM VLAN/P-bit mapping': 'Mapeo GEM VLAN/P-bit ambiguo',
		'Failed to apply mapping': 'Error al aplicar mapeo',
		'Failed to clear mapping': 'Error al limpiar mapeo',
		'Waiting for CTC discovery': 'Esperando descubrimiento CTC',
		'CTC version offered': 'Versión CTC ofrecida',
		'Transparent': 'Transparente',
		'Add tag': 'Añadir etiqueta',
		'Replace TCI': 'Reemplazar TCI',
		'Replace VID': 'Reemplazar VID',
		'Tag': 'Etiqueta',
		'Translation': 'Traducción',
		'N:1 aggregation': 'Agregación N:1',
		'Trunk': 'Trunk',
		'OMCI Channel': 'Canal OMCI',
		'OAM Channel': 'Canal OAM',
		'LOID Configured': 'LOID configurado',
		'LOID Authentication': 'Autenticación LOID',
		'OLT Vendor ID': 'ID fabricante OLT',
		'OLT Equipment ID': 'ID equipo OLT',
		'OLT Version': 'Versión OLT',
		'Data Path State': 'Estado de ruta de datos',
		'Active Alloc-ID': 'Alloc-ID activo',
		'Active GEM-ID': 'GEM-ID activo',
		'OMCI VLAN IDs': 'VLAN IDs OMCI',
		'Multicast VLAN IDs': 'VLAN IDs Multicast',
		'IGMP Upstream Tag Control': 'Acción etiqueta IGMP ascendente',
		'IGMP Upstream VLAN IDs': 'VLAN IDs IGMP ascendente',
		'Enhanced Security / Keys': 'Seguridad mejorada / Claves',
		'Enhanced security disabled': 'Seguridad mejorada deshabilitada',
		'Key index %s': 'Índice de clave %s',
		'MIB Counts': 'Contadores MIB',
		'Messages (RX / TX / Err)': 'Mensajes (RX / TX / Err)',
		'Last Transaction': 'Última transacción',
		'IEEE OAM Discovery': 'Descubrimiento OAM IEEE',
		'OAM Profile': 'Perfil OAM',
		'CTC Discovery': 'Descubrimiento CTC',
		'CTC Version': 'Versión CTC',
		'CTC VLAN Mode': 'Modo VLAN CTC',
		'CTC VLAN IDs': 'VLAN IDs CTC',
		'CTC Requests (GET / SET / Unsup)': 'Solicitudes CTC (GET / SET / No sop.)',
		'Frames (Info RX / Org RX)': 'Tramas (Info RX / Org RX)',
		'Downstream Transport Frames': 'Tramas de transporte descendentes',
		'Upstream Bursts TX': 'Ráfagas ascendentes TX',
		'Downstream PLOAMd RX': 'PLOAMd recibidos',
		'Upstream PLOAMu TX': 'PLOAMu transmitidos',
		'Downstream GEM Frames': 'Tramas GEM descendentes',
		'Upstream GEM Frames': 'Tramas GEM ascendentes',
		'Discovery Gates RX': 'Discovery Gates recibidos',
		'Register Requests': 'Solicitudes Register',
		'Register Messages RX': 'Mensajes Register recibidos',
		'Register ACKs TX': 'ACKs Register enviados',
		'Register NACKs': 'NACKs Register',
		'MPCP Timeouts': 'Tiempos agotados MPCP',
		'MAC Errors': 'Errores MAC',
		'Receiver Activations': 'Activaciones del receptor',
		'Sync Losses': 'Pérdidas de sincronía',
		'Recoveries': 'Recuperaciones',
		'Full Reinitializations': 'Reinicializaciones PMA',
		'Last Start Error': 'Último error de inicio',
		'PCS Profile': 'Perfil PCS',
		'Serial Configured': 'SN configurado',
		'Registration-ID Configured': 'Registration-ID configurado',
		'No PON instances are configured.': 'No hay instancias PON configuradas.',
		'Device unavailable': 'Dispositivo no disponible',
		'Invalid status response': 'Respuesta de estado inválida',
		'Unable to read protocol status': 'No se pudo leer el estado del protocolo',
		'Alloc ID': 'Alloc ID',
		'GEM ID': 'GEM ID',
		'VLAN ID': 'VLAN ID',
		'P-bit Mask': 'Máscara P-bit',
		'Type': 'Tipo',
		'Class ID': 'ID Clase',
		'Class Name': 'Nombre de clase',
		'Entity ID': 'ID Entidad',
		'Attributes': 'Atributos',
		'Entity Details': 'Detalles de entidad',
		'Event Details': 'Detalles de evento',
		'Seq': 'Seq',
		'Time': 'Hora',
		'Kind': 'Tipo',
		'Message': 'Mensaje',
		'EPON OAM datapath note': 'Las rutas GEM/VLAN OMCI aplican a líneas PON ITU-T. Arriba se muestra la ruta activa del núcleo.',
		'Board serial number': 'Número de serie de placa',
		'Registration-ID': 'Registration-ID',
		'Active SN': 'SN activo',
		'Pending SN': 'SN pendiente',
		'Line config note': 'El modo de línea y la identidad entran en vigor tras reiniciar la interfaz PON.',
		'RegID hint': 'Opcional; ASCII imprimible (1–36 bytes), 72 hex o hex:<72hex>. Vacío envía ceros.',
		'XG-PON Configuration': 'Configuración XG-PON',
		'EPON Configuration': 'Configuración EPON',
		'OMCI Interface': 'Interfaz OMCI',
		'OAM Interface': 'Interfaz OAM',
		'LOID': 'LOID',
		'LOID Password': 'Contraseña LOID',
		'Vendor ID': 'ID fabricante',
		'Vendor ID hint': 'Normalmente igual a los 4 primeros caracteres del número de serie.',
		'Equipment ID': 'ID equipo',
		'Hardware Version': 'Versión hardware',
		'Software Version': 'Versión software',
		'Firmware Version': 'Versión firmware',
		'Operator ID': 'ID operador',
		'OMCC Version': 'Versión OMCC',
		'OMCC Huawei hint': 'Si la ONU no registra en un OLT Huawei, pruebe 0x86.',
		'Disable Enhanced Security (Class 332)': 'Deshabilitar seguridad mejorada (Class 332)',
		'Alloc-ID Wait Timeout': 'Espera Alloc-ID',
		'Alloc timeout hint': 'Segundos de espera para asignación PLOAM Alloc-ID (0 desactiva).',
		'ONU Short Model': 'Modelo corto ONU',
		'Chipset ID': 'ID chipset',
		'Ethernet Port Count': 'Puertos Ethernet',
		'CTC OUI': 'OUI CTC',
		'CTC Versions': 'Versiones CTC',
		'Board data confirm': '¿Escribir "%s" (%s) en flash "%s"? Una imagen incompatible puede dañar la calibración o identidad.',
		'Board data written': 'Datos escritos en %s y verificados. Reinicie el dispositivo para aplicar.',
		'Uploading...': 'Subiendo...',
		'Writing to flash...': 'Escribiendo en flash...',
		'PON Serial Number': 'Número de serie PON',
		'Device Serial Number': 'Número de serie dispositivo',
		'PON MAC Address': 'Dirección MAC PON',
		'Board MAC Address': 'Dirección MAC de placa',
		'LAN Base MAC Address': 'Dirección MAC base LAN',
		'Hardware identity note': 'Los campos se leen secuencialmente de flash. Los cambios aplican tras reiniciar.',
		'Reading identity fields': 'Leyendo campos de identidad (%d/%d)...',
		'No changes to write': 'No hay cambios para escribir.',
		'Identity write confirm': '¿Escribir estos cambios de identidad en flash? Se guarda copia de seguridad en /tmp.',
		'Identity written': 'Identidad escrita y verificada. Reinicie el dispositivo para usar los nuevos valores.',
		'Debug mode note': 'El modo depuración guarda paquetes PON/OMCI/OAM en RAM (máx. 20 MB) y persiste tras reiniciar. Activarlo reinicia PON.',
		'Diagnostic ops note': 'El paquete incluye capturas, estado PON, registros del sistema y configuración de red.',
		'Collecting bundle...': 'Recopilando paquete de diagnóstico...',
		'Restart confirm': 'La línea PON y las interfaces OMCI/OAM se detendrán y reiniciarán. ¿Continuar?',
		'IPTV description': 'Asocia un puerto LAN a la VLAN IPTV del operador y lo retira de br-lan.',
		'LAN port detach hint': 'El puerto seleccionado se dedica al decodificador y se retira de br-lan.',
		'Uplink hint': 'Dispositivo de red con las VLANs del operador, normalmente pon0.',
		'Service VLAN hint': 'Transporta DHCP, autenticación, VoD y multicast si no hay VLAN dedicada.',
		'Multicast VLAN hint': 'Opcional. VLAN separada para tráfico multicast IPv4 descendente.',
		'IGMP VLAN hint': 'Opcional. Déjelo vacío para usar la VLAN multicast o de servicio.',
		'Err ASCII': 'Solo se permiten caracteres ASCII imprimibles.',
		'Err exact bytes': 'Debe contener exactamente %d bytes.',
		'Err range bytes': 'Debe contener entre %d y %d bytes.',
		'Err SN': 'Use 16 dígitos hexadecimales o 4 caracteres de fabricante + 8 hex.',
		'Err RegID': 'Use 1–36 bytes ASCII, 72 hex o hex:<72hex>.',
		'Err Chipset': 'Use exactamente 16 dígitos hexadecimales.',
		'Err OUI': 'Use 6 dígitos hexadecimales (ej. 111111).',
		'Err CTC versions': 'Use bytes hex separados por espacios o comas (ej. 21 30).',
		'Err uint': 'Debe ser un entero no negativo.',
		'Err range': 'Debe ser un entero entre %d y %d.',
		'Err MAC': 'Debe ser una dirección MAC unicast no nula válida.',
		'Err PON SN': 'Debe ser 4 caracteres alfanuméricos seguidos de 8 hex.',
		'Err ifname': 'Use un nombre de dispositivo Linux válido (1–15 caracteres).',
		'Err same dev': 'El dispositivo ascendente debe ser distinto al puerto LAN IPTV.',
		'Err same mcast': 'Deje la VLAN multicast vacía si coincide con la VLAN de servicio.',
		'Err required': 'Este campo es obligatorio.',
		'Err img size': 'El tamaño de la imagen (%s) excede la capacidad (%s).'
	},
	'ru': {
		'PON': 'PON',
		'IPTV': 'IPTV',
		'Status & Optical': 'Статус и оптика',
		'Datapath & Events': 'Каналы и события',
		'Configuration': 'Конфигурация',
		'Hardware Identity': 'Аппаратный ID',
		'Diagnostics': 'Диагностика',
		'Open Original Page': 'Открыть оригинал',
		'Refresh': 'Обновить',
		'Auto-refresh': 'Автообновление',
		'Auto-poll': 'Автоопрос',
		'Restart PON Line': 'Перезапустить линию PON',
		'Save & Apply': 'Сохранить и применить',
		'Reload': 'Перезагрузить',
		'Reset Changes': 'Сбросить',
		'Write to Flash': 'Записать во Flash',
		'Copy': 'Копировать',
		'Copy JSONL': 'Копировать JSONL',
		'Export JSONL': 'Экспорт JSONL',
		'Download': 'Скачать',
		'Download Backup': 'Скачать бэкап',
		'Clear': 'Очистить',
		'Close': 'Закрыть',
		'Cancel': 'Отмена',
		'Confirm': 'Подтвердить',
		'OK': 'OK',
		'Loading...': 'Загрузка...',
		'No data': 'Нет данных',
		'Saved and applied': 'Сохранено и применено',
		'Operation completed': 'Операция выполнена',
		'Copied to clipboard': 'Скопировано в буфер обмена',
		'Action failed': 'Ошибка операции',
		'Yes': 'Да',
		'No': 'Нет',
		'Unknown': 'Неизвестно',
		'Online': 'В сети',
		'Offline': 'Не в сети',
		'Up': 'Поднят',
		'Down': 'Отключён',
		'Inactive': 'Неактивно',
		'Active': 'Активно',
		'Applied': 'Применено',
		'Driver default': 'По умолчанию (драйвер)',
		'Not active': 'Не активно',
		'Not assigned': 'Не назначено',
		'Not configured': 'Не настроено',
		'Not provisioned': 'Не выдано',
		'Not negotiated': 'Не согласовано',
		'Not supported': 'Не поддерживается',
		'Not applicable': 'Неприменимо',
		'Read failed': 'Ошибка чтения',
		'Unchanged': 'Без изменений',
		'Any VLAN (transparent)': 'Любой VLAN (прозрачно)',
		'Any (All VLANs)': 'Любой (все VLAN)',
		'Line & Registration': 'Линия и регистрация',
		'SFF-8472 DDM Optical Telemetry': 'Оптическая телеметрия SFF-8472 DDM',
		'Optical Power (dBm)': 'Оптическая мощность (дБм)',
		'PON Traffic': 'Трафик PON',
		'Protocol Status': 'Статус протокола',
		'OMCI Protocol Status': 'Статус протокола OMCI',
		'EPON OAM Protocol Status': 'Статус протокола EPON OAM',
		'ITU-T PON Counters & Diagnostics': 'Счётчики и диагностика ITU-T PON',
		'EPON Line Counters & Diagnostics': 'Счётчики и диагностика EPON',
		'Mode Pending Banner': 'Настроенный режим (%s) отличается от активного (%s). Перезапустите линию PON для применения.',
		'Active Mode': 'Активный режим',
		'Configured Mode': 'Настроенный режим',
		'Lifecycle': 'Состояние линии',
		'Optical Signal': 'Оптический сигнал',
		'TX Gate': 'Затвор TX',
		'Upstream TX Armed': 'Передатчик готов',
		'PHY Ready': 'PHY готов',
		'PCS Sync': 'Синхронизация PCS',
		'GTC Sync': 'Синхронизация GTC',
		'XGTC Sync': 'Синхронизация XGTC',
		'ONU State': 'Состояние ONU',
		'ONU-ID': 'ONU-ID',
		'MPCP State': 'Состояние MPCP',
		'LLID': 'LLID',
		'Calibration': 'Калибровка',
		'Data Path': 'Канал данных',
		'Data Path Configured': 'Канал ядра настроен',
		'Service Ready': 'Сервис готов',
		'RX Optical Power': 'Мощность RX',
		'TX Optical Power': 'Мощность TX',
		'Module Temperature': 'Температура модуля',
		'Supply Voltage': 'Напряжение питания',
		'TX Bias Current': 'Ток смещения TX',
		'RX Power': 'Мощность RX',
		'TX Power': 'Мощность TX',
		'Tx': 'Tx',
		'Rx': 'Rx',
		'Loaded': 'Загружена',
		'Missing': 'Отсутствует',
		'Invalid format': 'Неверный формат',
		'Not required': 'Не требуется',
		'Stopped': 'Остановлено',
		'Waiting for optical signal': 'Ожидание оптического сигнала',
		'PMA configured': 'PMA настроен',
		'Waiting for line synchronization': 'Ожидание синхронизации линии',
		'Protocol activation in progress': 'Активация протокола',
		'Operational': 'Работает',
		'Error': 'Ошибка',
		'Accepted': 'Принято',
		'Rejected': 'Отклонено',
		'Pending': 'Ожидание',
		'Registered': 'Зарегистрирован',
		'Registration denied': 'Регистрация отклонена',
		'GEM / VLAN Data Paths': 'Каналы GEM / VLAN',
		'Live Protocol Events': 'События протокола',
		'GEM / VLAN Candidates': 'Кандидаты GEM / VLAN',
		'OMCI Provisioning Entities': 'Сущности OMCI (MIB)',
		'Kernel Active Data Path': 'Активный канал ядра',
		'Unicast': 'Юникаст',
		'Multicast': 'Мультикаст',
		'All Kinds': 'Все типы',
		'No events recorded': 'События отсутствуют',
		'PON Line': 'Линия PON',
		'PON Interface': 'Интерфейс PON',
		'Line Mode': 'Режим линии',
		'Serial Number (SN)': 'Серийный номер (SN)',
		'OMCI Settings': 'Настройки OMCI',
		'EPON OAM Settings': 'Настройки EPON OAM',
		'Authentication': 'Аутентификация',
		'ONU Identity': 'Идентификация ONU',
		'Compatibility': 'Совместимость',
		'PON Board Data': 'Данные платы PON',
		'Target Storage': 'Целевое хранилище',
		'Upload & Write': 'Загрузить и записать',
		'Debug Capture': 'Отладочный захват',
		'Debug Mode': 'Режим отладки',
		'Capture Buffer': 'Буфер захвата',
		'Diagnostic Operations': 'Операции диагностики',
		'Download Diagnostic Package': 'Скачать пакет диагностики',
		'Kernel DebugFS Inspector': 'Инспектор DebugFS ядра',
		'IPTV Bridge Status': 'Статус моста IPTV',
		'IPTV Configuration': 'Конфигурация IPTV',
		'Enable IPTV Bridge': 'Включить мост IPTV',
		'IPTV LAN Port': 'LAN-порт IPTV',
		'Uplink Device': 'Аплинк-интерфейс',
		'Service VLAN': 'Сервисный VLAN',
		'Multicast VLAN': 'Мультикаст VLAN',
		'IGMP Upstream VLAN': 'Исходящий IGMP VLAN',
		'Same as multicast traffic': 'Как для мультикаст-трафика',
		'PON restart completed.': 'Перезапуск PON завершён.',
		'PON restart failed.': 'Ошибка перезапуска PON.',
		'Unavailable': 'Недоступно',
		'Not available': 'Недоступно',
		'O1 — Initial': 'O1 — Начальное',
		'O2-3 — Serial number': 'O2-3 — Серийный номер',
		'O4 — Ranging': 'O4 — Измерение задержки',
		'O5 — Operation': 'O5 — Рабочее',
		'O7 — Emergency stop': 'O7 — Аварийная остановка',
		'Waiting for discovery': 'Ожидание обнаружения',
		'Waiting for Discovery Gate': 'Ожидание Discovery Gate',
		'Register Request sent': 'Отправлен Register Request',
		'Register received; ACK pending': 'Получен Register; ожидание ACK',
		'Hunt': 'Поиск синхронизации',
		'Pre-sync': 'Предсинхронизация',
		'Synchronized': 'Синхронизировано',
		'Re-synchronizing': 'Повторная синхронизация',
		'OLT did not request authentication': 'OLT не запрашивал аутентификацию',
		'Not reported': 'Не сообщено',
		'Not authenticated': 'Не аутентифицировано',
		'LOID does not exist': 'LOID не существует',
		'LOID exists, but the password is incorrect': 'LOID существует, но пароль неверен',
		'LOID is already authenticated by another ONU': 'LOID уже используется другим ONU',
		'Reserved authentication status': 'Зарезервированный статус',
		'PON line stopped': 'Линия PON остановлена',
		'Waiting for GEM configuration': 'Ожидание конфигурации GEM',
		'Waiting for PLOAM Alloc-ID assignment': 'Ожидание назначения Alloc-ID по PLOAM',
		'PLOAM did not assign the Alloc-IDs in time': 'Таймаут назначения Alloc-ID',
		'Existing kernel mapping': 'Существующее отображение ядра',
		'Multiple data paths require packet classification': 'Несколько каналов требуют классификации',
		'Ambiguous GEM VLAN/P-bit mapping': 'Конфликт правил GEM VLAN/P-bit',
		'Failed to apply mapping': 'Ошибка применения отображения',
		'Failed to clear mapping': 'Ошибка очистки отображения',
		'Waiting for CTC discovery': 'Ожидание обнаружения CTC',
		'CTC version offered': 'Предложена версия CTC',
		'Transparent': 'Прозрачно',
		'Add tag': 'Добавить тег',
		'Replace TCI': 'Заменить TCI',
		'Replace VID': 'Заменить VID',
		'Tag': 'Тег',
		'Translation': 'Трансляция',
		'N:1 aggregation': 'Агрегация N:1',
		'Trunk': 'Trunk',
		'OMCI Channel': 'Канал OMCI',
		'OAM Channel': 'Канал OAM',
		'LOID Configured': 'LOID задан',
		'LOID Authentication': 'Аутентификация LOID',
		'OLT Vendor ID': 'ID производителя OLT',
		'OLT Equipment ID': 'ID оборудования OLT',
		'OLT Version': 'Версия OLT',
		'Data Path State': 'Состояние канала данных',
		'Active Alloc-ID': 'Активный Alloc-ID',
		'Active GEM-ID': 'Активный GEM-ID',
		'OMCI VLAN IDs': 'OMCI VLAN ID',
		'Multicast VLAN IDs': 'Мультикаст VLAN ID',
		'IGMP Upstream Tag Control': 'Действие тега IGMP вверх',
		'IGMP Upstream VLAN IDs': 'Исходящие IGMP VLAN ID',
		'Enhanced Security / Keys': 'Усиленная защита / Ключи',
		'Enhanced security disabled': 'Усиленная защита отключена',
		'Key index %s': 'Индекс ключа %s',
		'MIB Counts': 'Счётчики MIB',
		'Messages (RX / TX / Err)': 'Сообщения (RX / TX / Ошибки)',
		'Last Transaction': 'Последняя транзакция',
		'IEEE OAM Discovery': 'Обнаружение IEEE OAM',
		'OAM Profile': 'Профиль OAM',
		'CTC Discovery': 'Обнаружение CTC',
		'CTC Version': 'Версия CTC',
		'CTC VLAN Mode': 'Режим CTC VLAN',
		'CTC VLAN IDs': 'CTC VLAN ID',
		'CTC Requests (GET / SET / Unsup)': 'Запросы CTC (GET / SET / Неподд.)',
		'Frames (Info RX / Org RX)': 'Кадры (Info RX / Org RX)',
		'Downstream Transport Frames': 'Входящие транспортные кадры',
		'Upstream Bursts TX': 'Исходящие пакеты (bursts)',
		'Downstream PLOAMd RX': 'Принятые PLOAMd',
		'Upstream PLOAMu TX': 'Переданные PLOAMu',
		'Downstream GEM Frames': 'Входящие кадры GEM',
		'Upstream GEM Frames': 'Исходящие кадры GEM',
		'Discovery Gates RX': 'Получено Discovery Gate',
		'Register Requests': 'Запросы Register',
		'Register Messages RX': 'Получено сообщений Register',
		'Register ACKs TX': 'Отправлено Register ACK',
		'Register NACKs': 'Register NACK',
		'MPCP Timeouts': 'Таймауты MPCP',
		'MAC Errors': 'Ошибки MAC',
		'Receiver Activations': 'Запуски приёмника',
		'Sync Losses': 'Потери синхронизации',
		'Recoveries': 'Восстановления',
		'Full Reinitializations': 'Полные реинициализации PMA',
		'Last Start Error': 'Последняя ошибка запуска',
		'PCS Profile': 'Профиль PCS',
		'Serial Configured': 'Задан SN',
		'Registration-ID Configured': 'Задан Registration-ID',
		'No PON instances are configured.': 'Экземпляры PON не настроены.',
		'Device unavailable': 'Устройство недоступно',
		'Invalid status response': 'Некорректный ответ статуса',
		'Unable to read protocol status': 'Не удалось прочитать статус протокола',
		'Alloc ID': 'Alloc ID',
		'GEM ID': 'GEM ID',
		'VLAN ID': 'VLAN ID',
		'P-bit Mask': 'Маска P-bit',
		'Type': 'Тип',
		'Class ID': 'ID класса',
		'Class Name': 'Имя класса',
		'Entity ID': 'ID сущности',
		'Attributes': 'Атрибуты',
		'Entity Details': 'Детали сущности',
		'Event Details': 'Детали события',
		'Seq': '№',
		'Time': 'Время',
		'Kind': 'Тип',
		'Message': 'Сообщение',
		'EPON OAM datapath note': 'Каналы GEM/VLAN OMCI относятся к линиям ITU-T PON. Выше показан активный канал ядра.',
		'Board serial number': 'Заводской серийный номер',
		'Registration-ID': 'Registration-ID',
		'Active SN': 'Активный SN',
		'Pending SN': 'Ожидающий SN',
		'Line config note': 'Режим линии и идентификация вступают в силу после перезапуска интерфейса PON.',
		'RegID hint': 'Опционально; печатный ASCII (1–36 байт), 72 hex или hex:<72hex>. Пустое отправляет нули.',
		'XG-PON Configuration': 'Конфигурация XG-PON',
		'EPON Configuration': 'Конфигурация EPON',
		'OMCI Interface': 'Интерфейс OMCI',
		'OAM Interface': 'Интерфейс OAM',
		'LOID': 'LOID',
		'LOID Password': 'Пароль LOID',
		'Vendor ID': 'ID производителя',
		'Vendor ID hint': 'Обычно совпадает с первыми 4 символами серийного номера.',
		'Equipment ID': 'ID оборудования',
		'Hardware Version': 'Аппаратная версия',
		'Software Version': 'Программная версия',
		'Firmware Version': 'Версия прошивки',
		'Operator ID': 'ID оператора',
		'OMCC Version': 'Версия OMCC',
		'OMCC Huawei hint': 'Если ONU не регистрируется на OLT Huawei, попробуйте 0x86.',
		'Disable Enhanced Security (Class 332)': 'Отключить усиленную защиту (Class 332)',
		'Alloc-ID Wait Timeout': 'Таймаут ожидания Alloc-ID',
		'Alloc timeout hint': 'Секунд ожидания Alloc-ID от PLOAM (0 отключает таймаут).',
		'ONU Short Model': 'Краткая модель ONU',
		'Chipset ID': 'ID чипсета',
		'Ethernet Port Count': 'Количество Ethernet-портов',
		'CTC OUI': 'CTC OUI',
		'CTC Versions': 'Версии CTC',
		'Board data confirm': 'Записать «%s» (%s) во flash «%s»? Несовместимый образ может повредить калибровку или идентификацию.',
		'Board data written': 'Данные записаны в %s и проверены. Перезагрузите устройство.',
		'Uploading...': 'Загрузка...',
		'Writing to flash...': 'Запись во flash...',
		'PON Serial Number': 'Серийный номер PON',
		'Device Serial Number': 'Серийный номер устройства',
		'PON MAC Address': 'MAC-адрес PON',
		'Board MAC Address': 'MAC-адрес платы',
		'LAN Base MAC Address': 'Базовый MAC-адрес LAN',
		'Hardware identity note': 'Поля читаются последовательно из flash. Изменения вступят в силу после перезагрузки.',
		'Reading identity fields': 'Последовательное чтение полей (%d/%d)...',
		'No changes to write': 'Нет изменений для записи.',
		'Identity write confirm': 'Записать изменения аппаратного ID во flash? Бэкап сохраняется в /tmp до перезагрузки.',
		'Identity written': 'Аппаратный ID записан и проверен. Перезагрузите устройство.',
		'Debug mode note': 'Режим отладки хранит пакеты PON/OMCI/OAM в ОЗУ (до 20 МБ) и сохраняется после перезагрузки. Включение перезапускает PON.',
		'Diagnostic ops note': 'Пакет содержит дампы пакетов, состояние PON, системные журналы и сетевую конфигурацию.',
		'Collecting bundle...': 'Сбор пакета диагностики...',
		'Restart confirm': 'Линия PON и интерфейсы OMCI/OAM будут остановлены и перезапущены. Продолжить?',
		'IPTV description': 'Привязывает один порт LAN к IPTV VLAN оператора и удаляет его из br-lan.',
		'LAN port detach hint': 'Выбранный порт выделяется для приставки и удаляется из br-lan.',
		'Uplink hint': 'Сетевой интерфейс с VLAN оператора, обычно pon0.',
		'Service VLAN hint': 'Переносит DHCP, авторизацию, VoD и мультикаст, если нет отдельного VLAN.',
		'Multicast VLAN hint': 'Опционально. Отдельный VLAN для входящего IPv4-мультикаста.',
		'IGMP VLAN hint': 'Опционально. Оставьте пустым для использования мультикаст- или сервисного VLAN.',
		'Err ASCII': 'Допустимы только печатные символы ASCII.',
		'Err exact bytes': 'Должно быть ровно %d байт.',
		'Err range bytes': 'Должно быть от %d до %d байт.',
		'Err SN': 'Введите 16 hex-цифр или 4 символа вендора + 8 hex-цифр.',
		'Err RegID': 'Введите 1–36 байт ASCII, 72 hex или hex:<72hex>.',
		'Err Chipset': 'Введите ровно 16 шестнадцатеричных цифр.',
		'Err OUI': 'Введите 6 hex-цифр (например, 111111).',
		'Err CTC versions': 'Введите hex-байты через пробел или запятую (например, 21 30).',
		'Err uint': 'Должно быть неотрицательным целым числом.',
		'Err range': 'Должно быть целым числом от %d до %d.',
		'Err MAC': 'Введите корректный ненулевой unicast MAC-адрес.',
		'Err PON SN': 'Должно быть 4 буквенно-цифровых символа и 8 hex-цифр.',
		'Err ifname': 'Введите корректное имя интерфейса Linux (1–15 символов).',
		'Err same dev': 'Аплинк должен отличаться от выбранного LAN-порта IPTV.',
		'Err same mcast': 'Оставьте мультикаст VLAN пустым, если он совпадает с сервисным VLAN.',
		'Err required': 'Обязательное поле.',
		'Err img size': 'Размер образа (%s) превышает ёмкость раздела (%s).'
	}
};

/* Local-first translation lookup: addon pack -> core wb.tr -> English fallback */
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

function fmtStr(tpl, ...args) {
	let i = 0;

	return String(tpl ?? '').replace(/%[sd]/g, () => (i < args.length ? String(args[i++]) : ''));
}

/* ============================================================================
 * Scoped Styles (#wbp-style): WinBox 4 Dark/Light + WinBox 3.43 Legacy Win32
 * ========================================================================== */

function ensureStyle() {
	if (document.getElementById('wbp-style'))
		return;

	const css = [
		'.wbp-pane{position:absolute;inset:0;display:flex;flex-direction:column;min-width:0;min-height:0;background:var(--form);color:var(--label);overflow:hidden}',
		'.wbp-bar{display:flex;align-items:center;flex-wrap:wrap;gap:2px;flex:none;padding:3px 6px;background:var(--form);border-bottom:1px solid var(--border);min-height:calc(var(--lh) + 9 * var(--s));user-select:none}',
		'.wbp-bar > .wbb{min-height:calc(var(--lh) + 5 * var(--s));padding:calc(3 * var(--s)) calc(7 * var(--s))}',
		'.wbp-pane .wbb > .ic{width:var(--i12);height:var(--i12)}',
		'.wbp-bar > .vl{width:1px;align-self:stretch;margin:1px 3px;background:var(--border);flex:none}',
		'.wbp-bar > .sp{flex:1;min-width:6px}',
		'.wbp-bar > .wbsw{margin:0 4px}',
		'.wbp-bar > .wbcombo{min-width:calc(130 * var(--f))}',
		'.wbp-scroll{flex:1 1 0;min-height:0;overflow:auto;padding:calc(10 * var(--s)) calc(12 * var(--s));display:flex;flex-direction:column;gap:calc(10 * var(--s))}',
		'.wbp-cols2{display:grid;grid-template-columns:repeat(auto-fit,minmax(calc(340 * var(--f)),1fr));gap:calc(10 * var(--s));align-items:start}',
		'.wbp-col{display:flex;flex-direction:column;gap:calc(10 * var(--s));min-width:0}',
		'.wbp-split{flex:1 1 0;min-height:0;display:flex;flex-direction:column;overflow:hidden}',
		'.wbp-split-pane{flex:1 1 0;min-height:0;display:flex;flex-direction:column;overflow:hidden}',
		'.wbp-split-pane + .wbp-split-pane{border-top:1px solid var(--border)}',
		'.wbp-subhd{display:flex;align-items:center;gap:6px;padding:calc(4 * var(--s)) calc(10 * var(--s));background:var(--tbact);border-bottom:1px solid var(--border);font-weight:var(--w6);color:var(--laccent);flex:none}',
		'.wbp-subhd > .sp{flex:1}',
		'.wbp-tblhost{flex:1 1 0;min-height:calc(130 * var(--f));display:flex;position:relative;overflow:hidden}',
		'.wbp-tblhost > .wbt{position:absolute;inset:0}',
		'.wbp-card{background:var(--frame);border:1px solid var(--border);border-radius:var(--rad);display:flex;flex-direction:column;min-width:0;overflow:hidden}',
		'.wbp-card-hd{display:flex;align-items:center;gap:6px;padding:calc(5 * var(--s)) calc(10 * var(--s));background:var(--tbact);border-bottom:1px solid var(--border);font-weight:var(--w6);color:var(--laccent);flex:none}',
		'.wbp-card-hd > .sp{flex:1}',
		'.wbp-card-hd > .wbp-card-rt{display:inline-flex;align-items:center;gap:6px}',
		'.wbp-card-hd.click{cursor:pointer;user-select:none}',
		'.wbp-card-hd.click:hover{filter:brightness(1.04)}',
		'.wbp-card-bd{padding:calc(8 * var(--s)) calc(10 * var(--s));display:flex;flex-direction:column;gap:calc(7 * var(--s));min-width:0}',
		'.wbp-chev{display:inline-flex;transition:transform .14s ease}',
		'.wbp-chev.open{transform:rotate(180deg)}',
		'.wbp-banner{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:calc(6 * var(--s)) calc(10 * var(--s));border-radius:var(--rad);border:1px solid var(--border);background:var(--frame);color:var(--label);flex:none}',
		'.wbp-banner > .tx{flex:1 1 220px;min-width:0;line-height:calc(var(--lh) + 2px);overflow-wrap:anywhere}',
		'.wbp-banner.warn{background:rgba(255,138,0,.14);background:color-mix(in srgb,var(--orange) 14%,var(--frame));border-color:var(--orange);color:var(--laccent)}',
		'.wbp-banner.err{background:rgba(203,1,13,.14);background:color-mix(in srgb,var(--error) 14%,var(--frame));border-color:var(--error);color:var(--error)}',
		'.wbp-banner.ok{background:rgba(10,135,84,.14);background:color-mix(in srgb,var(--greendark) 14%,var(--frame));border-color:var(--greendark);color:var(--greenicon)}',
		'.wbp-banner.info{background:rgba(17,146,240,.12);background:color-mix(in srgb,var(--primary) 12%,var(--frame));border-color:var(--primary);color:var(--label)}',
		'.wbp-badge{display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border-radius:4px;font-size:calc(var(--fs) - 1px);font-weight:var(--w7);line-height:calc(var(--lh) + 1px);white-space:nowrap;background:var(--tbact);color:var(--label);border:1px solid var(--border)}',
		'.wbp-badge.big{font-size:var(--fs);padding:2px 9px}',
		'.wbp-badge.ok{background:rgba(10,135,84,.16);background:color-mix(in srgb,var(--greendark) 18%,var(--frame));color:var(--greenicon);border-color:color-mix(in srgb,var(--greendark) 45%,var(--border))}',
		'.wbp-badge.warn{background:rgba(255,138,0,.16);background:color-mix(in srgb,var(--orange) 18%,var(--frame));color:var(--orange);border-color:color-mix(in srgb,var(--orange) 45%,var(--border))}',
		'.wbp-badge.err{background:rgba(203,1,13,.16);background:color-mix(in srgb,var(--error) 18%,var(--frame));color:var(--error);border-color:color-mix(in srgb,var(--error) 45%,var(--border))}',
		'.wbp-badge.info{background:rgba(17,146,240,.16);background:color-mix(in srgb,var(--primary) 18%,var(--frame));color:var(--primary);border-color:color-mix(in srgb,var(--primary) 45%,var(--border))}',
		'.wbp-badge.muted{color:var(--fade)}',
		'.wbp-dot{width:7px;height:7px;border-radius:50%;flex:none;background:currentColor}',
		'.wbp-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}',
		'.wbp-pills{display:flex;flex-wrap:wrap;gap:4px;align-items:center}',
		'.wbp-kv{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:calc(4 * var(--s)) calc(12 * var(--s));align-items:baseline}',
		'.wbp-kv > .k{color:var(--fade);text-align:right;font-size:calc(var(--fs) - 1px);white-space:nowrap}',
		'.wbp-kv > .v{color:var(--label);font-family:var(--mono);font-size:calc(var(--fs) - 1px);overflow-wrap:anywhere;user-select:text}',
		'.wbp-kv2{display:grid;grid-template-columns:repeat(auto-fit,minmax(calc(280 * var(--f)),1fr));gap:calc(8 * var(--s)) calc(18 * var(--s));align-items:start}',
		'.wbp-meter{display:flex;flex-direction:column;gap:2px}',
		'.wbp-meter-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:calc(var(--fs) - 1px)}',
		'.wbp-meter-top > .ml{color:var(--fade)}',
		'.wbp-meter-top > .mv{font-family:var(--mono);font-weight:var(--w7);color:var(--laccent);font-variant-numeric:tabular-nums}',
		'.wbp-meter-top > .mv.ok{color:var(--greenicon)}',
		'.wbp-meter-top > .mv.warn{color:var(--orange)}',
		'.wbp-meter-top > .mv.err{color:var(--error)}',
		'.wbp-meter-top > .mv.muted{color:var(--fade);font-weight:var(--w5)}',
		'.wbp-meter-trk{position:relative;height:6px;border-radius:99px;background:var(--tbact);overflow:hidden}',
		'.wbp-meter-safe{position:absolute;top:0;bottom:0;background:color-mix(in srgb,var(--greendark) 20%,transparent);pointer-events:none}',
		'.wbp-meter-fill{position:relative;height:100%;border-radius:99px;background:var(--primary);transition:width .25s ease}',
		'.wbp-meter-fill.ok{background:var(--greenicon)}',
		'.wbp-meter-fill.warn{background:var(--orange)}',
		'.wbp-meter-fill.err{background:var(--error)}',
		'.wbp-meter-fill.muted{background:var(--fade)}',
		'.wbp-graphs{display:grid;grid-template-columns:repeat(auto-fit,minmax(calc(300 * var(--f)),1fr));gap:calc(10 * var(--s));flex:none}',
		'.wbp-graphs .wbgraph{min-width:0;padding:4px 2px 2px}',
		'.wbp-graphs .wbgraph .gy{width:auto;min-width:74px;padding-left:6px;text-align:right;font-family:var(--mono);font-size:11px;font-weight:500;white-space:nowrap;font-variant-numeric:tabular-nums}',
		'.wbp-strip{display:flex;flex-wrap:wrap;align-items:center;gap:calc(6 * var(--s)) calc(12 * var(--s));padding:calc(6 * var(--s)) calc(10 * var(--s));background:var(--frame);border-bottom:1px solid var(--border);flex:none}',
		'.wbp-strip-it{display:inline-flex;align-items:center;gap:5px;font-size:calc(var(--fs) - 1px)}',
		'.wbp-strip-it > .k{color:var(--fade)}',
		'.wbp-strip-it > .v{font-family:var(--mono);font-weight:var(--w6);color:var(--laccent);user-select:text}',
		'.wbp-form{display:grid;grid-template-columns:max-content minmax(calc(160 * var(--f)),1fr);gap:calc(5 * var(--s)) calc(10 * var(--s));align-items:center}',
		'.wbp-form > .sec{grid-column:1 / -1;font-weight:var(--w6);color:var(--laccent);padding:calc(6 * var(--s)) 0 calc(3 * var(--s));margin-top:calc(4 * var(--s));border-bottom:1px solid var(--border)}',
		'.wbp-form > .sec:first-child{margin-top:0;padding-top:0}',
		'.wbp-form > .fl{text-align:right;font-weight:var(--w5);color:var(--laccent);white-space:nowrap;user-select:none}',
		'.wbp-form > .fl.chg{color:var(--primary)}',
		'.wbp-form > .fl.bad{color:var(--error)}',
		'.wbp-form > .fv{min-width:0;display:flex;align-items:center;gap:6px}',
		'.wbp-form > .fv > .wbf,.wbp-form > .fv > .wbcombo{width:100%;flex:1;min-width:0}',
		'.wbp-form > .fv > .wbf.err,.wbp-form > .fv > .wbcombo.err{border-color:var(--error)}',
		'.wbp-form > .hint{grid-column:2;font-size:calc(var(--fs) - 1px);color:var(--fade);margin-top:-2px;line-height:calc(var(--lh) + 1px)}',
		'.wbp-form > .err-msg{grid-column:2;font-size:calc(var(--fs) - 1px);color:var(--error);margin-top:-2px;line-height:calc(var(--lh) + 1px)}',
		'.wbp-enc{font-family:var(--mono);font-size:calc(var(--fs) - 1.5px);color:var(--fade);background:var(--tbact);border:1px solid var(--border);border-radius:3px;padding:1px 5px;white-space:nowrap;flex:none}',
		'.wbp-pre{font-family:var(--mono);font-size:calc(var(--fs) - 1px);line-height:calc(var(--lh) + 2px);background:var(--form);color:var(--label);border:1px solid var(--border);border-radius:var(--rad);padding:calc(8 * var(--s)) calc(10 * var(--s));margin:0;overflow:auto;min-height:calc(160 * var(--f));max-height:calc(320 * var(--f));white-space:pre;user-select:text}',
		'.wbp-pre.wrap{white-space:pre-wrap;overflow-wrap:anywhere}',
		'.wbp-muted{color:var(--fade);font-size:calc(var(--fs) - 1px);line-height:calc(var(--lh) + 1px)}',
		'.wbp-mono{font-family:var(--mono);user-select:text}',
		'@media (max-width:620px){.wbp-form{grid-template-columns:1fr}.wbp-form > .fl{text-align:left}.wbp-form > .hint,.wbp-form > .err-msg{grid-column:1}.wbp-cols2{grid-template-columns:1fr}}',

		/* WinBox 3.43 Legacy (authentic Win32 GDI groupboxes, sunken StaticBox cells, segmented meters) */
		'html[data-legacy="true"] .wbp-pane{background:#F0F0F0 !important;color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif}',
		'html[data-legacy="true"] .wbp-bar{background:#F0F0F0 !important;border-bottom:1px solid #A0A0A0 !important;box-shadow:inset 0 -1px 0 #FFFFFF !important;padding:2px 4px !important;min-height:26px !important;gap:2px !important}',
		'html[data-legacy="true"] .wbp-bar > .wbb{height:22px !important;min-height:22px !important;padding:0 7px !important;border-radius:0 !important;font-weight:400 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;color:#000000 !important;background:#F0F0F0 !important;border:1px solid #A0A0A0 !important;box-shadow:inset 1px 1px 0 #FFFFFF,1px 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wbp-bar > .wbb:hover{background:#E8E8E8 !important}',
		'html[data-legacy="true"] .wbp-bar > .wbb:active,html[data-legacy="true"] .wbp-bar > .wbb.on{background:#DCDCDC !important;box-shadow:inset 1px 1px 0 #808080 !important}',
		'html[data-legacy="true"] .wbp-bar > .wbb.ico{width:22px !important;min-width:22px !important;padding:0 !important}',
		'html[data-legacy="true"] .wbp-pane .wbb:not(.ico) > .ic:not(.ind){display:none !important}',
		'html[data-legacy="true"] .wbp-bar > .vl{width:2px !important;height:18px !important;align-self:center !important;margin:0 2px !important;background:transparent !important;border-left:1px solid #A0A0A0 !important;border-right:1px solid #FFFFFF !important;box-shadow:none !important}',
		'html[data-legacy="true"] .wbp-pane .wbrg{gap:0 !important}',
		'html[data-legacy="true"] .wbp-pane .wbrg > button{height:22px !important;padding:0 8px !important;border-radius:0 !important;background:#D8D8D8 !important;color:#000000 !important;border:1px solid #A0A0A0 !important;font-size:11px !important;font-weight:400 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbp-pane .wbrg > button.on{background:#F0F0F0 !important;box-shadow:inset 1px 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wbp-scroll{padding:8px 10px !important;gap:10px !important}',
		'html[data-legacy="true"] .wbp-split-pane + .wbp-split-pane{border-top:1px solid #A0A0A0 !important;box-shadow:inset 0 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wbp-card{background:#F0F0F0 !important;border:1px solid #A0A0A0 !important;box-shadow:inset 1px 1px 0 #FFFFFF,1px 1px 0 #FFFFFF !important;border-radius:0 !important;padding:10px 8px 8px !important;margin-top:6px !important;position:relative;overflow:visible !important}',
		'html[data-legacy="true"] .wbp-card-hd{position:relative;top:-17px;margin-bottom:-10px;width:fit-content;background:#F0F0F0 !important;border:0 !important;box-shadow:none !important;padding:0 4px !important;font-weight:400 !important;font-size:11px !important;color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbp-card-hd > .ic{display:none !important}',
		'html[data-legacy="true"] .wbp-card-hd > .sp{display:none !important}',
		'html[data-legacy="true"] .wbp-card-hd.has-rt{position:static;margin-top:-17px;margin-bottom:0}',
		'html[data-legacy="true"] .wbp-card-hd.has-rt > .wbp-card-rt{position:absolute;top:-10px;right:8px;background:#F0F0F0;padding:0 4px;display:inline-flex;align-items:center;gap:4px}',
		'html[data-legacy="true"] .wbp-card-bd{padding:2px 0 0 !important;gap:6px !important}',
		'html[data-legacy="true"] .wbp-subhd{background:#F0F0F0 !important;border-bottom:1px solid #A0A0A0 !important;box-shadow:inset 0 -1px 0 #FFFFFF !important;color:#000000 !important;font-weight:400 !important;font-size:11px !important;padding:3px 8px !important}',
		'html[data-legacy="true"] .wbp-subhd > .ic{display:none !important}',
		'html[data-legacy="true"] .wbp-strip{background:#F0F0F0 !important;border-bottom:1px solid #A0A0A0 !important;box-shadow:inset 0 -1px 0 #FFFFFF !important;border-radius:0 !important;padding:4px 8px !important}',
		'html[data-legacy="true"] .wbp-strip-it > .k{color:#000000 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbp-strip-it > .v:not(:has(.wbp-badge)){background:#F0F0F0 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;padding:0 5px !important;height:18px !important;line-height:16px !important;display:inline-flex;align-items:center;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;font-size:11px !important;font-weight:400 !important;color:#000000 !important}',
		'html[data-legacy="true"] .wbp-pill::before,html[data-legacy="true"] .wbp-badge::before,html[data-legacy="true"] .wbp-dot{display:none !important;border-radius:0 !important}',
		'html[data-legacy="true"] .wbp-pill,html[data-legacy="true"] .wbp-badge,html[data-legacy="true"] .wbp-badge.big{background:#F0F0F0 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;box-shadow:none !important;border-radius:0 !important;padding:0 5px !important;height:18px !important;line-height:16px !important;font-size:11px !important;font-weight:400 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;color:#000000 !important}',
		'html[data-legacy="true"] .wbp-pill.ok,html[data-legacy="true"] .wbp-badge.ok{color:#006400 !important}',
		'html[data-legacy="true"] .wbp-pill.info,html[data-legacy="true"] .wbp-badge.info{color:#000080 !important}',
		'html[data-legacy="true"] .wbp-pill.warn,html[data-legacy="true"] .wbp-badge.warn{color:#804000 !important}',
		'html[data-legacy="true"] .wbp-pill.err,html[data-legacy="true"] .wbp-pill.bad,html[data-legacy="true"] .wbp-badge.err,html[data-legacy="true"] .wbp-badge.bad{color:#A00000 !important}',
		'html[data-legacy="true"] .wbp-pill.muted,html[data-legacy="true"] .wbp-badge.muted{color:#000000 !important}',
		'html[data-legacy="true"] .wbp-banner{background:#F0F0F0 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important;padding:4px 8px !important;color:#000000 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbp-banner.ok{color:#006400 !important}',
		'html[data-legacy="true"] .wbp-banner.info{color:#000080 !important}',
		'html[data-legacy="true"] .wbp-banner.warn{color:#804000 !important}',
		'html[data-legacy="true"] .wbp-banner.err{color:#A00000 !important}',
		'html[data-legacy="true"] .wbp-banner > .ic{display:none !important}',
		'html[data-legacy="true"] .wbp-kv > .k{color:#000000 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbp-kv > .v{color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;font-size:11px !important}',
		'html[data-legacy="true"] .wbp-meter-top{align-items:center !important}',
		'html[data-legacy="true"] .wbp-meter-top > .ml{color:#000000 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbp-meter-top > .mv{background:#F0F0F0 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;padding:0 5px !important;height:18px !important;line-height:16px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;font-size:11px !important;font-weight:400 !important;color:#000000 !important}',
		'html[data-legacy="true"] .wbp-meter-top > .mv.ok{color:#006400 !important}',
		'html[data-legacy="true"] .wbp-meter-top > .mv.warn{color:#804000 !important}',
		'html[data-legacy="true"] .wbp-meter-top > .mv.err{color:#A00000 !important}',
		'html[data-legacy="true"] .wbp-meter-trk{height:12px !important;background:#FFFFFF !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important;padding:1px !important}',
		'html[data-legacy="true"] .wbp-meter-safe{display:none !important}',
		'html[data-legacy="true"] .wbp-meter-fill{border-radius:0 !important;transition:none !important;background:repeating-linear-gradient(90deg,#000080 0 6px,#FFFFFF 6px 8px) !important}',
		'html[data-legacy="true"] .wbp-meter-fill.err,html[data-legacy="true"] .wbp-meter-fill.bad{background:repeating-linear-gradient(90deg,#A00000 0 6px,#FFFFFF 6px 8px) !important}',
		'html[data-legacy="true"] .wbp-graphs .wbgraph .ga{background:#FFFFFF !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important}',
		'html[data-legacy="true"] .wbp-graphs .wbgraph .gy{color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;font-size:11px !important;font-weight:400 !important}',
		'html[data-legacy="true"] .wbp-graphs .wbgraph .gl i{width:14px !important;height:13px !important;border:1px solid #000000 !important;border-radius:0 !important}',
		'html[data-legacy="true"] .wbp-pre{border-radius:0 !important;background:#FFFFFF !important;color:#000000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;box-shadow:none !important;font-family:"Courier New",Consolas,monospace !important}',
		'html[data-legacy="true"] .wbp-enc{border-radius:0 !important;background:#F0F0F0 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;height:18px !important;line-height:16px !important;padding:0 4px !important;color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbp-form > .sec{color:#000000 !important;font-weight:400 !important;border-bottom:1px solid #A0A0A0 !important;box-shadow:0 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wbp-form > .fl{color:#000000 !important;font-weight:400 !important}',
		'html[data-legacy="true"] .wbp-form > .fl.chg{color:#0000FF !important}',
		'html[data-legacy="true"] .wbp-form > .fl.bad{color:#A00000 !important}'
	].join('\n');

	document.head.appendChild(E('style', { 'id': 'wbp-style' }, [ css ]));
}

/* ============================================================================
 * Core CLI, UCI, Upload/Download & Formatting Primitives
 * ========================================================================== */

const cleanErr = (e) => nat.clean ? nat.clean(e) : String(e?.message || e || 'Error');

async function execRaw(cmd, args) {
	const r = await fs.exec(cmd, args || []);

	return {
		code: +(r?.code ?? 0),
		stdout: String(r?.stdout || ''),
		stderr: String(r?.stderr || '')
	};
}

async function execOk(cmd, args, fallbackMsg) {
	const r = await execRaw(cmd, args);

	if (r.code !== 0)
		throw new Error(r.stderr.trim() || r.stdout.trim() || fallbackMsg || (cmd + ' failed (' + r.code + ')'));

	return r;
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

/* Strictly filter PonWrt UCI sections: ONLY 'xpon', 'omci', 'oam' (never ZWRT 'pon' sections) */
function ponSections(cfgMap, type) {
	if (type !== 'xpon' && type !== 'omci' && type !== 'oam')
		return [];

	return Object.values(cfgMap || {})
		.filter((s) => s && s['.type'] === type)
		.sort((a, b) => (a['.index'] || 0) - (b['.index'] || 0));
}

/* Precision-safe u64 integer formatter (never coerces 64-bit counter strings through Number()) */
function fmtU64(v) {
	if (v == null || v === '')
		return '—';

	const s = String(v).trim();

	if (/^\d+$/.test(s))
		return s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

	return s;
}

function fmtStorageSize(bytes) {
	const units = [ 'B', 'KiB', 'MiB', 'GiB' ];
	let size = Number(bytes) || 0, unit = 0;

	while (size >= 1024 && unit < units.length - 1) {
		size /= 1024;
		unit++;
	}

	return (size >= 10 || unit === 0 ? size.toFixed(0) : size.toFixed(1)) + ' ' + units[unit];
}

function fmtTimestampMs(ms) {
	const n = Number(ms);

	if (!Number.isFinite(n) || n <= 0)
		return '—';

	const d = new Date(n);
	const p2 = (x) => String(x).padStart(2, '0');
	const p3 = (x) => String(x).padStart(3, '0');

	return p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()) + '.' + p3(d.getMilliseconds());
}

async function cgiUpload(destPath, file) {
	const fd = new FormData();

	fd.append('sessionid', L.env.sessionid || '');
	fd.append('filename', destPath);
	fd.append('filemode', '0600');
	fd.append('filedata', file);

	const res = await fetch((L.env.cgi_base || '/cgi-bin') + '/cgi-upload', { method: 'post', body: fd });
	const json = await res.json().catch(() => ({}));

	if (!res.ok || json.failure)
		throw new Error(json.message || res.statusText || 'Upload failed');

	return json;
}

function cgiDownload(path, filename) {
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
}

async function downloadFileBlob(path, filename) {
	if (typeof(fs.read_direct) == 'function') {
		try {
			const blob = await fs.read_direct(path, 'blob');
			const url = URL.createObjectURL(blob);
			const a = E('a', { 'href': url, 'download': filename, 'style': 'display:none' });

			document.body.appendChild(a);
			a.click();
			a.remove();
			setTimeout(() => URL.revokeObjectURL(url), 2500);

			return;
		}
		catch (e) {}
	}

	cgiDownload(path, filename);
}

/* ============================================================================
 * PonWrt Domain Formatters, Tones & Validators
 * ========================================================================== */

function isEponMode(mode) {
	return String(mode || '').startsWith('epon-');
}

function modeLabel(mode, forConfig) {
	switch (mode) {
	case 'gpon': return 'GPON';
	case 'xgpon': return 'XG-PON';
	case 'xgspon': return 'XGS-PON';
	case 'epon-1g': return 'EPON 1G/1G';
	case 'epon-10g-1g': return '10G-EPON 10G/1G';
	case 'epon-10g-10g': return '10G-EPON 10G/10G';
	case 'none': return t('Not active');
	case '': return forConfig ? t('Driver default') : t('Not active');
	default: return mode ? String(mode) : (forConfig ? t('Driver default') : t('Not active'));
	}
}

function displayBool(v) {
	if (v === true || v === 1 || v === '1') return t('Yes');
	if (v === false || v === 0 || v === '0') return t('No');

	return t('Unknown');
}

function lifecycleInfo(v) {
	switch (v) {
	case 'operational': return [ t('Operational'), 'ok' ];
	case 'wait-optical-signal': return [ t('Waiting for optical signal'), 'warn' ];
	case 'pma-configured': return [ t('PMA configured'), 'warn' ];
	case 'wait-line-sync': return [ t('Waiting for line synchronization'), 'warn' ];
	case 'protocol-activating': return [ t('Protocol activation in progress'), 'warn' ];
	case 'stopped': return [ t('Stopped'), 'err' ];
	case 'error': return [ t('Error'), 'err' ];
	default: return [ v || t('Unknown'), 'muted' ];
	}
}

function onuStateInfo(v) {
	switch (v) {
	case 'O5': return [ t('O5 — Operation'), 'ok' ];
	case 'O2_3': return [ t('O2-3 — Serial number'), 'warn' ];
	case 'O4': return [ t('O4 — Ranging'), 'warn' ];
	case 'O1': return [ t('O1 — Initial'), 'err' ];
	case 'O7': return [ t('O7 — Emergency stop'), 'err' ];
	default: return [ v || t('Unknown'), 'muted' ];
	}
}

function mpcpStateInfo(v) {
	switch (v) {
	case 'registered': return [ t('Registered'), 'ok' ];
	case 'wait': return [ t('Waiting for discovery'), 'warn' ];
	case 'registering': return [ t('Waiting for Discovery Gate'), 'warn' ];
	case 'register-request': return [ t('Register Request sent'), 'warn' ];
	case 'register-pending': return [ t('Register received; ACK pending'), 'warn' ];
	case 'denied': return [ t('Registration denied'), 'err' ];
	default: return [ v || t('Unknown'), 'muted' ];
	}
}

function syncLabel(v) {
	switch (v) {
	case 'not-applicable': return t('Not applicable');
	case 'hunt': return t('Hunt');
	case 'pre-sync': return t('Pre-sync');
	case 'in-sync': return t('Synchronized');
	case 're-sync': return t('Re-synchronizing');
	default: return v || t('Unknown');
	}
}

function calibrationInfo(v) {
	switch (v) {
	case 'ready': return [ t('Loaded'), 'ok' ];
	case 'not-required': return [ t('Not required'), 'info' ];
	case 'missing': return [ t('Missing'), 'warn' ];
	case 'invalid': return [ t('Invalid format'), 'err' ];
	default: return [ v || t('Unknown'), 'muted' ];
	}
}

function authInfo(v, failCode) {
	const suffix = failCode != null ? ' (0x' + Number(failCode).toString(16).padStart(2, '0') + ')' : '';

	switch (v) {
	case 'accepted': return [ t('Accepted'), 'ok' ];
	case 'pending': return [ t('Pending'), 'warn' ];
	case 'not-requested': return [ t('OLT did not request authentication'), 'muted' ];
	case 'not-reported': return [ t('Not reported'), 'muted' ];
	case 'not-authenticated': return [ t('Not authenticated'), 'warn' ];
	case 'rejected': return [ t('Rejected') + suffix, 'err' ];
	case 'loid-not-found': return [ t('LOID does not exist'), 'err' ];
	case 'password-mismatch': return [ t('LOID exists, but the password is incorrect'), 'err' ];
	case 'loid-conflict': return [ t('LOID is already authenticated by another ONU'), 'err' ];
	case 'reserved-status': return [ t('Reserved authentication status'), 'warn' ];
	default: return [ (v || t('Unknown')) + suffix, 'muted' ];
	}
}

function backendStateInfo(v) {
	switch (v) {
	case 'applied': return [ t('Applied'), 'ok' ];
	case 'kernel-mapping-present': return [ t('Existing kernel mapping'), 'info' ];
	case 'waiting-for-gem': return [ t('Waiting for GEM configuration'), 'warn' ];
	case 'waiting-for-alloc-id': return [ t('Waiting for PLOAM Alloc-ID assignment'), 'warn' ];
	case 'inactive': return [ t('PON line stopped'), 'muted' ];
	case 'alloc-id-timeout': return [ t('PLOAM did not assign the Alloc-IDs in time'), 'err' ];
	case 'multiple-gems-unsupported': return [ t('Multiple data paths require packet classification'), 'err' ];
	case 'ambiguous-gem-mapping': return [ t('Ambiguous GEM VLAN/P-bit mapping'), 'err' ];
	case 'apply-failed': return [ t('Failed to apply mapping'), 'err' ];
	case 'clear-failed': return [ t('Failed to clear mapping'), 'err' ];
	default: return [ v || t('Unknown'), 'muted' ];
	}
}

function ctcDiscoveryLabel(v) {
	switch (v) {
	case 'passive-wait': return t('Waiting for CTC discovery');
	case 'version-offered': return t('CTC version offered');
	case 'operational': return t('Operational');
	default: return v || t('Unknown');
	}
}

function ctcVlanModeLabel(v) {
	switch (v) {
	case 0: return t('Transparent');
	case 1: return t('Tag');
	case 2: return t('Translation');
	case 3: return t('N:1 aggregation');
	case 4: return t('Trunk');
	default: return t('Not provisioned');
	}
}

function fmtIgmpTagControls(vals) {
	const labels = { 0: t('Transparent'), 1: t('Add tag'), 2: t('Replace TCI'), 3: t('Replace VID') };

	return Array.isArray(vals?.igmp_upstream_tag_controls) && vals.igmp_upstream_tag_controls.length
		? vals.igmp_upstream_tag_controls.map((v) => labels[v] || String(v)).join(', ')
		: t('Not provisioned');
}

function fmtIgmpUpstreamVlans(vals) {
	if (Array.isArray(vals?.igmp_upstream_vlan_ids) && vals.igmp_upstream_vlan_ids.length)
		return vals.igmp_upstream_vlan_ids.join(', ');

	if (Array.isArray(vals?.igmp_upstream_tag_controls) && vals.igmp_upstream_tag_controls.includes(0))
		return t('Unchanged');

	return t('Not provisioned');
}

function fmtOmciVlans(vals) {
	if (Array.isArray(vals?.vlan_ids) && vals.vlan_ids.length)
		return vals.vlan_ids.join(', ');

	if (vals?.data_path_all_vlans === true)
		return t('Any VLAN (transparent)');

	return t('Not provisioned');
}

function fmtBroadcastKeys(vals) {
	if (!vals?.enhanced_security)
		return t('Enhanced security disabled');

	return Array.isArray(vals.broadcast_key_indexes) && vals.broadcast_key_indexes.length
		? fmtStr(t('Key index %s'), vals.broadcast_key_indexes.join(', '))
		: t('Not provisioned');
}

function fmtLastTx(tx) {
	if (!tx || typeof(tx) != 'object')
		return '—';

	const hex = (n, w) => '0x' + Number(n || 0).toString(16).padStart(w, '0');
	const parts = [
		'TCI ' + hex(tx.tci, 4),
		'Act ' + hex(tx.action, 2),
		'Cls ' + tx.class_id,
		'Inst ' + tx.entity_id
	];

	if (tx.result != null)
		parts.push('Res ' + hex(tx.result, 2));

	return parts.join(' · ');
}

/* Validation helpers matching PonWrt config.js, ponctl, oam/config.rs, identity-image.c, iptv-apply */
function valPrintableAscii(v, min, max) {
	if (v == null || v === '')
		return null;

	if (!/^[\x20-\x7e]+$/.test(v))
		return t('Err ASCII');

	if (v.length < min || v.length > max)
		return min === max ? fmtStr(t('Err exact bytes'), max) : fmtStr(t('Err range bytes'), min, max);

	return null;
}

function valSerialNumber(v) {
	if (v == null || v === '')
		return null;

	return (/^[0-9a-fA-F]{16}$/.test(v) || /^[A-Za-z0-9]{4}[0-9a-fA-F]{8}$/.test(v)) ? null : t('Err SN');
}

function valRegistrationId(v) {
	if (v == null || v === '')
		return null;

	if (v.startsWith('hex:'))
		return /^[0-9a-fA-F]{72}$/.test(v.slice(4)) ? null : t('Err RegID');

	if (/^[0-9a-fA-F]{72}$/.test(v))
		return null;

	const body = v.startsWith('text:') ? v.slice(5) : v;

	if (/^[\x20-\x7e]{1,36}$/.test(body))
		return null;

	return t('Err RegID');
}

function valChipsetId(v) {
	if (v == null || v === '')
		return null;

	return /^[0-9a-fA-F]{16}$/.test(v) ? null : t('Err Chipset');
}

function valCtcOui(v) {
	if (v == null || v === '')
		return null;

	return /^(?:0x)?[0-9a-fA-F]{6}$/i.test(v) ? null : t('Err OUI');
}

function valCtcVersions(v) {
	if (v == null || v === '')
		return null;

	return /^(?:(?:0x)?[0-9a-fA-F]{1,2})(?:[\s,]+(?:0x)?[0-9a-fA-F]{1,2})*$/i.test(v.trim()) ? null : t('Err CTC versions');
}

function valUint(v) {
	if (v == null || v === '')
		return null;

	return /^\d+$/.test(v) ? null : t('Err uint');
}

function valIntRange(v, min, max, req) {
	if (v == null || v === '')
		return req ? t('Err required') : null;

	if (!/^\d+$/.test(v))
		return fmtStr(t('Err range'), min, max);

	const n = Number(v);

	return (n >= min && n <= max) ? null : fmtStr(t('Err range'), min, max);
}

function valUnicastMac(v) {
	if (v == null || v === '')
		return null;

	const hex = String(v).replace(/[:-]/g, '');

	if (!/^[0-9a-fA-F]{12}$/.test(hex))
		return t('Err MAC');

	const bytes = [];

	for (let i = 0; i < 6; i++)
		bytes.push(parseInt(hex.slice(i * 2, i * 2 + 2), 16));

	if ((bytes[0] & 1) !== 0 || bytes.every((b) => b === 0))
		return t('Err MAC');

	return null;
}

function valPonSn12(v) {
	if (v == null || v === '')
		return null;

	return /^[A-Za-z0-9]{4}[0-9a-fA-F]{8}$/.test(v) ? null : t('Err PON SN');
}

function valIfname(v, req) {
	if (v == null || v === '')
		return req ? t('Err required') : null;

	return /^[A-Za-z0-9_.:-]{1,15}$/.test(v) ? null : t('Err ifname');
}

/* ============================================================================
 * Reusable Native WinBox UI Builders
 * ========================================================================== */

function badge(text, tone, big) {
	return E('span', { 'class': 'wbp-badge wbp-pill ' + (tone || 'muted') + (big ? ' big' : '') }, [
		E('i', { 'class': 'wbp-dot' }),
		String(text ?? '')
	]);
}

function toolbar(items) {
	const bar = E('div', { 'class': 'wbp-bar' });

	(items || []).forEach((it) => {
		if (!it) return;
		if (it === '|') return bar.appendChild(E('span', { 'class': 'vl' }));
		if (it === '>') return bar.appendChild(E('span', { 'class': 'sp' }));
		if (it instanceof Node) return bar.appendChild(it);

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
	const titleSpan = E('span', {}, [ t(title) ]);
	const rt = (Array.isArray(right) ? right : right ? [ right ] : []).filter(Boolean);
	const hd = E('div', { 'class': 'wbp-card-hd' + (rt.length ? ' has-rt' : '') }, [
		icon ? wb.icon(icon, 's12') : '',
		titleSpan,
		E('span', { 'class': 'sp' }),
		rt.length ? E('span', { 'class': 'wbp-card-rt' }, rt) : ''
	]);
	const bd = E('div', { 'class': 'wbp-card-bd' }, [].concat(body || []));
	const el = E('div', { 'class': 'wbp-card' }, [ hd, bd ]);

	el.head = hd;
	el.body = bd;
	el.titleEl = titleSpan;

	return el;
}

function collapsibleCard(title, icon, body, initialOpen) {
	let opened = !!initialOpen;
	const chev = E('span', { 'class': 'wbp-chev' + (opened ? ' open' : '') }, [ wb.icon('chev', 's12') ]);
	const c = card(title, icon, body, chev);

	c.head.classList.add('click');
	c.body.hidden = !opened;
	c.head.addEventListener('click', () => {
		opened = !opened;
		c.body.hidden = !opened;
		chev.classList.toggle('open', opened);
	});
	c.isOpen = () => opened;
	c.setOpen = (v) => { opened = !!v; c.body.hidden = !opened; chev.classList.toggle('open', opened); };

	return c;
}

function kvGrid(rows) {
	const g = E('div', { 'class': 'wbp-kv' });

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
	const mv = E('span', { 'class': 'mv muted' }, [ '—' ]);
	const safe = E('div', { 'class': 'wbp-meter-safe' });
	const fill = E('div', { 'class': 'wbp-meter-fill muted', 'style': 'width:0%' });
	const trk = E('div', { 'class': 'wbp-meter-trk' }, [ safe, fill ]);
	const el = E('div', { 'class': 'wbp-meter' }, [ E('div', { 'class': 'wbp-meter-top' }, [ ml, mv ]), trk ]);

	if (opts.safeMin != null && opts.safeMax != null) {
		const p1 = wb.clamp((opts.safeMin - opts.min) / (opts.max - opts.min) * 100, 0, 100);
		const p2 = wb.clamp((opts.safeMax - opts.min) / (opts.max - opts.min) * 100, 0, 100);

		safe.style.left = p1 + '%';
		safe.style.width = Math.max(0, p2 - p1) + '%';
	}

	el.update = (val, text, tone) => {
		mv.textContent = text ?? (val != null ? Number(val).toFixed(opts.dec ?? 2) + (opts.unit ? ' ' + opts.unit : '') : '—');
		mv.className = 'mv ' + (tone || 'muted');
		fill.className = 'wbp-meter-fill ' + (tone || 'muted');
		fill.style.width = (val == null || isNaN(val) ? 0 : wb.clamp((val - opts.min) / (opts.max - opts.min) * 100, 0, 100)) + '%';
	};

	return el;
}

const G_COLORS = [ 'var(--cyan)', 'var(--green)', 'var(--orange)', 'var(--error)' ];
const LEGACY_G_COLORS = [ '#0000FF', '#FF0000', '#008000', '#800080' ];
const isLegacyMode = () => !!(wb.legacy || document.documentElement.dataset.legacy === 'true');
const svgEl = (n, a, c) => {
	const e = document.createElementNS(NS, n);

	for (const k in a)
		e.setAttribute(k, a[k]);

	(c || []).forEach((x) => e.appendChild(x));

	return e;
};

/* Signed WinBox .wbgraph for negative..positive dBm optical telemetry */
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

				svg.appendChild(svgEl('rect', { x: 0, y: y1, width: w, height: Math.max(1, y2 - y1), fill: 'var(--greendark)', opacity: '0.10' }));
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
			wb.showTip([ E('b', {}, [ '-' + ago * (f.step || 3) + ' s' ]), f.series.map((s) => (r[s.i] != null ? f.fmt(r[s.i]) : '—') + ' (' + t(s.name) + ')').join('\n') ], true, [ ev.clientX, ev.clientY ]);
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
		clear() { rows = []; draw(); },
		draw,
		destroy() { window.removeEventListener('pointerup', onUp); ro.disconnect(); }
	};

	ctx?.onDispose?.(() => inst.destroy());

	return inst;
}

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

function textDialog(o) {
	const pre = E('pre', { 'class': 'wbp-pre wrap', 'style': 'width:calc(' + (o.width || 640) + ' * var(--f));max-width:90vw;max-height:62vh' }, [ o.text || '' ]);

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
		title: t(title || 'Confirm'),
		body: msg instanceof Node ? msg : E('div', { 'style': 'max-width:calc(440 * var(--f));line-height:calc(var(--lh) + 3px)' }, [ String(msg) ]),
		buttons: [
			{ text: t('Cancel'), value: false },
			{ text: t(okText || 'Confirm'), cls: danger ? 'red' : 'accent', value: true, focus: true }
		]
	});
}

/* Tab-aware poller: skips execution when hidden or detached from DOM */
function createPoller(fn, ms, ctx, watchEl) {
	let timer = null, enabled = false, active = true, busy = false;

	const schedule = () => {
		clearTimeout(timer);
		timer = null;
		if (!enabled || !active)
			return;
		timer = setTimeout(async () => {
			if (!enabled || !active)
				return;
			if (!document.hidden && (!watchEl || watchEl.isConnected) && !busy) {
				busy = true;
				try { await Promise.resolve().then(fn); } catch (e) {}
				busy = false;
			}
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

/* Declarative WinBox form builder with inline hints, live validation & dirty tracking */
function makeForm(fields, initValues, opts) {
	const grid = E('div', { 'class': 'wbp-form' });
	let orig = Object.assign({}, initValues || {});
	const vals = Object.assign({}, orig);
	const ctrls = new Map();
	const secrets = [];

	const setFieldErr = (id, msg) => {
		const c = ctrls.get(id);

		if (!c) return;
		c.errEl.hidden = !msg;
		c.errEl.textContent = msg || '';
		c.lb.classList.toggle('bad', !!msg);
		c.ctrl.setErr?.(!!msg);
	};

	const markDirty = (id) => {
		const c = ctrls.get(id);

		if (!c) return;
		const chg = JSON.stringify(vals[id] ?? '') !== JSON.stringify(orig[id] ?? '');

		c.lb.classList.toggle('chg', chg);
		if (c.f.valid)
			setFieldErr(id, c.f.valid(vals[id], vals));
		opts?.onChange?.(vals, id);
	};

	const updateVis = () => {
		ctrls.forEach((c) => {
			const vis = !c.f.show || !!c.f.show(vals);

			c.lb.hidden = !vis;
			c.fv.hidden = !vis;
			if (c.hintEl)
				c.hintEl.hidden = !vis;
			if (!vis) {
				c.errEl.hidden = true;
				c.lb.classList.remove('bad');
				c.ctrl.setErr?.(false);
			}
		});
	};

	fields.forEach((f) => {
		if (!f) return;

		if (f.type === 'section') {
			grid.appendChild(E('div', { 'class': 'sec' }, [ t(f.label) ]));

			return;
		}

		const lb = E('label', { 'class': 'fl' }, [ f.label ? t(f.label) : '' ]);
		const fv = E('div', { 'class': 'fv' });
		const hintEl = f.hint ? E('div', { 'class': 'hint' }, [ t(f.hint) ]) : null;
		const errEl = E('div', { 'class': 'err-msg', 'hidden': true });

		if (f.help)
			wb.tip(lb, t(f.help));

		let ctrl;

		if (f.type === 'check') {
			const cb = E('input', { 'type': 'checkbox' });
			const init = !!(vals[f.id] === true || vals[f.id] === 1 || vals[f.id] === '1' || (vals[f.id] == null && f.def));

			cb.checked = init;
			vals[f.id] = init;
			orig[f.id] = init;
			cb.addEventListener('change', () => { vals[f.id] = cb.checked; markDirty(f.id); updateVis(); });
			fv.appendChild(cb);
			if (f.text)
				fv.appendChild(E('span', { 'style': 'cursor:pointer', 'click': () => cb.click() }, [ t(f.text) ]));
			ctrl = {
				get: () => cb.checked,
				set: (v) => { const on = !!(v === true || v === 1 || v === '1'); cb.checked = on; vals[f.id] = on; }
			};
		}
		else if (f.type === 'switch') {
			const init = !!(vals[f.id] === true || vals[f.id] === 1 || vals[f.id] === '1' || (vals[f.id] == null && f.def));
			const sw = wb.toggle(f.text ? t(f.text) : '', init, (on) => { vals[f.id] = on; markDirty(f.id); updateVis(); });

			vals[f.id] = init;
			orig[f.id] = init;
			fv.appendChild(sw);
			ctrl = {
				get: () => !!sw.on,
				set: (v) => { const on = !!(v === true || v === 1 || v === '1'); sw.set(on); vals[f.id] = on; }
			};
		}
		else if (f.type === 'combo') {
			const getItems = () => (typeof(f.items) == 'function' ? f.items(vals) : (f.items || [])).map((i) => typeof(i) == 'object' ? Object.assign({}, i, { text: i.rawText ? i.text : t(i.text) }) : { value: String(i), text: String(i) });
			const items = getItems();
			const init = vals[f.id] ?? f.def ?? (items[0]?.value ?? '');

			vals[f.id] = init;
			orig[f.id] = init;
			const cb = wb.combo({
				items, value: init, editable: !!f.custom, placeholder: f.placeholder ? t(f.placeholder) : '',
				reload: typeof(f.items) == 'function' ? getItems : null,
				onchange: (v) => { vals[f.id] = v; markDirty(f.id); updateVis(); }
			});

			fv.appendChild(cb);
			ctrl = {
				get: () => (cb.value ?? '').trim(),
				set: (v) => { const x = v ?? f.def ?? ''; cb.setItems(getItems(), x); vals[f.id] = x; },
				setItems: (its, v) => { cb.setItems(its, v !== undefined ? v : vals[f.id]); if (v !== undefined) vals[f.id] = v; },
				setErr: (on) => cb.classList.toggle('err', on)
			};
		}
		else {
			const isSec = f.type === 'secret';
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

			if (f.enc)
				fv.appendChild(E('span', { 'class': 'wbp-enc' }, [ f.enc ]));

			if (f.post)
				fv.appendChild(E('span', { 'class': 'wbp-muted' }, [ f.post ]));

			ctrl = {
				get: () => f.keepSpaces ? inp.value : inp.value.trim(),
				set: (v) => { const x = String(v ?? f.def ?? ''); inp.value = x; vals[f.id] = x; },
				setErr: (on) => inp.classList.toggle('err', on),
				focus: () => inp.focus()
			};
		}

		ctrls.set(f.id, { f, lb, fv, hintEl, errEl, ctrl });
		grid.append(lb, fv);
		if (hintEl)
			grid.append(hintEl);
		grid.append(errEl);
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
		ctrls,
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
				ctrls.forEach((c, id) => {
					c.lb.classList.remove('chg');
					setFieldErr(id, null);
				});
			}
			updateVis();
		},
		reset() {
			this.set(orig, true);
		},
		isDirty() {
			const cur = this.get();

			for (const id of ctrls.keys())
				if (JSON.stringify(cur[id] ?? '') !== JSON.stringify(orig[id] ?? ''))
					return true;

			return false;
		},
		validate() {
			let ok = true, first = null;
			const cur = this.get();

			ctrls.forEach((c, id) => {
				if (c.fv.hidden) {
					setFieldErr(id, null);

					return;
				}
				const err = c.f.valid ? c.f.valid(cur[id], cur) : null;

				setFieldErr(id, err);
				if (err) {
					ok = false;
					if (!first)
						first = c;
				}
			});
			first?.ctrl?.focus?.();

			return ok;
		}
	};
}

async function restartPonLine(ctx, onDone) {
	if (!await confirmDialog('Restart PON Line', t('Restart confirm'), 'Restart PON Line', true))
		return false;

	try {
		const r = await execOk(PON_DEBUG, [ 'restart' ], t('PON restart failed.'));
		let parsed = null;

		try { parsed = JSON.parse(r.stdout.trim()); } catch (e) {}

		if (parsed && parsed.ok === false)
			throw new Error(t('PON restart failed.'));

		ctx.event(t('PON restart completed.'), 'ok', null, 3000);
		if (onDone)
			await onDone();

		return true;
	}
	catch (e) {
		ctx.event(t('Action failed') + ': ' + cleanErr(e), 'bad');

		return false;
	}
}

/* ============================================================================
 * Window 1: @ponwrt-pon — Tab 1 (Status & Optical)
 * ========================================================================== */

function renderPonStatusTab(body, ctx) {
	let lines = [], curLineName = '', curDev = '', lastLineKey = '';
	let hasDiag = !!nat.hasPage?.('admin/network/pon/diagnostics');

	const lineSel = wb.combo({
		items: [], value: '',
		onchange: (v) => {
			curLineName = v;
			optGraph.clear();
			loadAll();
		}
	});

	lineSel.hidden = true;

	const errBanner = E('div', { 'class': 'wbp-banner err', 'hidden': true });
	const pendingBanner = E('div', { 'class': 'wbp-banner warn', 'hidden': true });

	/* Card 1: Line & Registration */
	const lineBadges = E('div', { 'class': 'wbp-row' });
	const linePills = E('div', { 'class': 'wbp-pills' });
	const lineKv = kvGrid();
	const lineCard = card('Line & Registration', 'fiber', [ lineBadges, linePills, lineKv ]);

	/* Card 2: SFF-8472 DDM Optical Telemetry (ALL 5 gauges) */
	const rxM = meterRow({ label: 'RX Optical Power', unit: 'dBm', min: -35, max: 0, safeMin: -27, safeMax: -8, dec: 2 });
	const txM = meterRow({ label: 'TX Optical Power', unit: 'dBm', min: -5, max: 10, safeMin: 0.5, safeMax: 5, dec: 2 });
	const tempM = meterRow({ label: 'Module Temperature', unit: '°C', min: 0, max: 95, safeMin: 0, safeMax: 65, dec: 2 });
	const voltM = meterRow({ label: 'Supply Voltage', unit: 'V', min: 2.8, max: 3.8, safeMin: 3.1, safeMax: 3.5, dec: 3 });
	const biasM = meterRow({ label: 'TX Bias Current', unit: 'mA', min: 0, max: 100, safeMin: 2, safeMax: 70, dec: 2 });
	const ddmFoot = E('div', { 'class': 'wbp-row', 'style': 'justify-content:space-between;margin-top:2px' });
	const ddmCard = card('SFF-8472 DDM Optical Telemetry', 'temp', [ rxM, txM, tempM, voltM, biasM, ddmFoot ]);

	/* Dual Live Sparkline Graphs */
	const optGraph = signedGraph({
		min: -35, max: 10, step: 3, safeBand: [ -27, -8 ],
		fmt: (v) => (v > 0 ? '+' : '') + Number(v).toFixed(1) + ' dBm',
		series: [ { name: 'RX Power', i: 0 }, { name: 'TX Power', i: 1 } ]
	}, ctx);

	const graphCtor = fm.WGraph || fm.graph;
	const trafGraph = graphCtor({
		min: 1000, step: 1, fmt: fmt.bps,
		live: () => (curDev && data.rates[curDev]?.hist) || [],
		series: [ { name: 'Tx', i: 0 }, { name: 'Rx', i: 1 } ]
	});

	ctx.onDispose(() => trafGraph.destroy());

	const netWatch = data.watch([ 'netdev' ], () => {
		if (!body.isConnected)
			return;
		if (!curDev) {
			const devs = data.get('netdev') || {};
			const found = Object.keys(devs).find((n) => /^pon\d*$/i.test(n));

			if (found)
				curDev = found;
		}
		trafGraph.update();
	});

	ctx.onDispose(() => netWatch.stop());

	const graphRow = E('div', { 'class': 'wbp-graphs' }, [
		card('Optical Power (dBm)', 'graph', [ optGraph.el ]),
		card('PON Traffic', 'conns', [ trafGraph.el ])
	]);

	/* Card 3: Protocol Status (Dynamic OMCI vs EPON OAM) */
	const protoBadges = E('div', { 'class': 'wbp-row' });
	const protoAlert = E('div', { 'class': 'wbp-banner err', 'hidden': true });
	const protoKvLeft = kvGrid();
	const protoKvRight = kvGrid();
	const protoCard = card('Protocol Status', 'link', [
		protoAlert,
		E('div', { 'class': 'wbp-kv2' }, [ protoKvLeft, protoKvRight ])
	], protoBadges);

	/* Card 4: Collapsible Line Counters & Diagnostics */
	const cntKvLeft = kvGrid();
	const cntKvRight = kvGrid();
	const cntCard = collapsibleCard('ITU-T PON Counters & Diagnostics', 'diag', [
		E('div', { 'class': 'wbp-kv2' }, [ cntKvLeft, cntKvRight ])
	], false);

	const updateDdmMetric = (meter, frontend, field, unit, dec, toneFn) => {
		if (frontend && frontend.error != null && Number(frontend.error) !== 0)
			return meter.update(null, t('Read failed'), 'err');

		if (!frontend || !Object.prototype.hasOwnProperty.call(frontend, field))
			return meter.update(null, t('Not supported'), 'muted');

		const v = Number(frontend[field]);

		if (!Number.isFinite(v))
			return meter.update(null, '—', 'muted');

		meter.update(v, v.toFixed(dec) + ' ' + unit, toneFn(v));

		return v;
	};

	const renderProtocol = (isEpon, protoRes, protoSecName, protoDev) => {
		protoCard.titleEl.textContent = t(isEpon ? 'EPON OAM Protocol Status' : 'OMCI Protocol Status') +
			(protoSecName ? ' · ' + protoSecName + (protoDev ? ' (' + protoDev + ')' : '') : '');

		if (protoRes.error) {
			protoBadges.replaceChildren(badge(t('Unavailable'), 'err'));
			protoAlert.hidden = false;
			protoAlert.replaceChildren(wb.icon('excl', 's12'), E('span', { 'class': 'tx' }, [ protoRes.error ]));
			protoKvLeft.setRows([]);
			protoKvRight.setRows([]);

			return;
		}

		const v = protoRes.values || {};
		const chanOn = v.channel_available === true;

		if (!isEpon) {
			const [ bkText, bkTone ] = backendStateInfo(v.backend_state);
			const [ auText, auTone ] = authInfo(v.authentication_meaning);

			protoBadges.replaceChildren(
				badge('OMCI', 'info'),
				badge(t('OMCI Channel') + ': ' + t(chanOn ? 'Online' : (v.channel_available === false ? 'Offline' : 'Unknown')), chanOn ? 'ok' : (v.channel_available === false ? 'err' : 'muted')),
				badge(bkText, bkTone)
			);

			const isBadState = v.backend_state === 'ambiguous-gem-mapping' ||
				v.backend_state === 'multiple-gems-unsupported' ||
				v.backend_state === 'apply-failed' ||
				v.backend_state === 'clear-failed' ||
				v.backend_state === 'alloc-id-timeout';

			if (v.backend_error || isBadState) {
				protoAlert.hidden = false;
				protoAlert.replaceChildren(
					wb.icon('excl', 's12'),
					E('span', { 'class': 'tx' }, [ v.backend_error ? (bkText + ': ' + v.backend_error) : bkText ])
				);
			}
			else {
				protoAlert.hidden = true;
			}

			protoKvLeft.setRows([
				[ 'OMCI Channel', badge(displayBool(v.channel_available), chanOn ? 'ok' : (v.channel_available === false ? 'err' : 'muted')) ],
				[ 'LOID Configured', displayBool(v.loid_configured) ],
				[ 'LOID Authentication', badge(auText, auTone) ],
				[ 'OLT Vendor ID', v.olt_vendor_id || '—' ],
				[ 'OLT Equipment ID', v.olt_equipment_id || '—' ],
				[ 'OLT Version', v.olt_version || '—' ],
				[ 'Data Path State', badge(bkText, bkTone) ],
				[ 'Active Alloc-ID', v.active_alloc_id != null ? String(v.active_alloc_id) : '—' ],
				[ 'Active GEM-ID', v.active_gem_id != null ? String(v.active_gem_id) : '—' ]
			]);

			const mibParts = [
				'T-CONT: ' + (v.tcont_count ?? 0),
				'GEM: ' + (v.gem_port_count ?? 0),
				'IWTP: ' + (v.gem_iwtp_count ?? 0),
				'VLAN: ' + (v.vlan_rule_count ?? 0)
			].join(' · ');

			protoKvRight.setRows([
				[ 'OMCI VLAN IDs', fmtOmciVlans(v) ],
				[ 'Multicast VLAN IDs', Array.isArray(v.multicast_vlan_ids) && v.multicast_vlan_ids.length ? v.multicast_vlan_ids.join(', ') : t('Not provisioned') ],
				[ 'IGMP Upstream Tag Control', fmtIgmpTagControls(v) ],
				[ 'IGMP Upstream VLAN IDs', fmtIgmpUpstreamVlans(v) ],
				[ 'Enhanced Security / Keys', fmtBroadcastKeys(v) ],
				[ 'MIB Counts', mibParts ],
				[ 'Messages (RX / TX / Err)', [ v.rx_messages ?? 0, v.tx_messages ?? 0, v.parse_errors ?? 0 ].map(fmtU64).join(' / ') ],
				[ 'Last Transaction', fmtLastTx(v.last_transaction) ]
			]);
		}
		else {
			const isCtc = v.operator === 'ctc';
			const [ auText, auTone ] = authInfo(v.authentication_status, v.authentication_failure);

			protoBadges.replaceChildren(
				badge(isCtc ? 'IEEE 802.3ah + CTC' : 'IEEE 802.3ah', 'info'),
				badge(t('OAM Channel') + ': ' + t(chanOn ? 'Online' : (v.channel_available === false ? 'Offline' : 'Unknown')), chanOn ? 'ok' : (v.channel_available === false ? 'err' : 'muted'))
			);

			if (v.authentication_status === 'rejected') {
				protoAlert.hidden = false;
				protoAlert.replaceChildren(wb.icon('excl', 's12'), E('span', { 'class': 'tx' }, [ t('LOID Authentication') + ': ' + auText ]));
			}
			else {
				protoAlert.hidden = true;
			}

			const leftRows = [
				[ 'OAM Channel', badge(displayBool(v.channel_available), chanOn ? 'ok' : (v.channel_available === false ? 'err' : 'muted')) ],
				[ 'IEEE OAM Discovery', badge(displayBool(v.ieee_discovery_completed), v.ieee_discovery_completed ? 'ok' : 'warn') ],
				[ 'OAM Profile', isCtc ? 'IEEE 802.3ah + CTC' : 'IEEE 802.3ah' ]
			];

			if (isCtc) {
				leftRows.push(
					[ 'CTC Discovery', ctcDiscoveryLabel(v.ctc_discovery_state) ],
					[ 'CTC Version', v.ctc_version != null ? '0x' + Number(v.ctc_version).toString(16) : t('Not negotiated') ],
					[ 'LOID Configured', displayBool(v.loid_configured) ],
					[ 'LOID Authentication', badge(auText, auTone) ]
				);
			}

			const rightRows = [];

			if (isCtc) {
				rightRows.push(
					[ 'CTC VLAN Mode', ctcVlanModeLabel(v.vlan_mode) ],
					[ 'CTC VLAN IDs', Array.isArray(v.vlan_ids) && v.vlan_ids.length ? v.vlan_ids.join(', ') : t('Not provisioned') ],
					[ 'CTC Requests (GET / SET / Unsup)', [ v.ctc_get_requests ?? 0, v.ctc_set_requests ?? 0, v.ctc_unsupported_requests ?? 0 ].map(fmtU64).join(' / ') ]
				);
			}

			rightRows.push(
				[ 'Messages (RX / TX / Err)', [ v.rx_messages ?? 0, v.tx_messages ?? 0, v.parse_errors ?? 0 ].map(fmtU64).join(' / ') ],
				[ 'Frames (Info RX / Org RX)', [ v.information_rx ?? 0, v.organization_rx ?? 0 ].map(fmtU64).join(' / ') ]
			);

			protoKvLeft.setRows(leftRows);
			protoKvRight.setRows(rightRows);
		}
	};

	const loadAll = async () => {
		try {
			const cfg = await uciRead('pon');

			lines = ponSections(cfg, 'xpon');
			const omciSecs = ponSections(cfg, 'omci');
			const oamSecs = ponSections(cfg, 'oam');

			if (!lines.length) {
				lineSel.hidden = true;
				errBanner.hidden = false;
				errBanner.replaceChildren(wb.icon('info', 's12'), E('span', { 'class': 'tx' }, [ t('No PON instances are configured.') ]));
				pendingBanner.hidden = true;

				return;
			}

			if (!curLineName || !lines.some((s) => s['.name'] === curLineName))
				curLineName = lines[0]['.name'];

			const selItems = lines.map((s) => ({
				value: s['.name'],
				text: s['.name'] + (s.device ? ' (' + s.device + ')' : '')
			}));

			lineSel.setItems(selItems, curLineName);
			lineSel.hidden = lines.length <= 1;

			const lineSec = lines.find((s) => s['.name'] === curLineName) || lines[0];
			const dev = lineSec.device || '';

			curDev = dev;
			if (lastLineKey && lastLineKey !== curLineName)
				optGraph.clear();
			lastLineKey = curLineName;

			if (!dev) {
				errBanner.hidden = false;
				errBanner.replaceChildren(wb.icon('excl', 's12'), E('span', { 'class': 'tx' }, [ t('Device unavailable') ]));

				return;
			}

			const [ ctlRes, pondRes ] = await Promise.all([
				execRaw(PONCTL, [ '--device', dev, 'status', '--json' ]).catch((e) => ({ code: -1, stdout: '', stderr: cleanErr(e) })),
				execRaw(PONDCTL, [ 'status', '--line', curLineName ]).catch((e) => ({ code: -1, stdout: '', stderr: cleanErr(e) }))
			]);

			let snap = null;

			if (ctlRes.code === 0 && ctlRes.stdout.trim()) {
				try {
					const j = JSON.parse(ctlRes.stdout.trim());

					if (j && j.schema_version === 1 && j.line)
						snap = j;
				}
				catch (e) {}
			}

			if (!snap) {
				errBanner.hidden = false;
				errBanner.replaceChildren(
					wb.icon('excl', 's12'),
					E('span', { 'class': 'tx' }, [ ctlRes.stderr.trim() || (ctlRes.code !== 0 ? t('Device unavailable') : t('Invalid status response')) ])
				);
			}
			else {
				errBanner.hidden = true;
			}

			const line = snap?.line || {};
			const frontend = snap?.frontend || {};
			const reg = snap?.registration || {};
			const dp = snap?.datapath || {};
			const cnt = snap?.counters || {};

			const cfgMode = line.configured_mode || lineSec.mode || '';
			const actMode = line.active_mode === 'none' ? '' : (line.active_mode || '');
			const shownMode = actMode || cfgMode;
			const isEpon = isEponMode(shownMode);
			const pending = line.mode_pending === true;

			/* Mode-pending amber banner with one-click Restart PON Line */
			if (pending) {
				hasDiag = !!nat.hasPage?.('admin/network/pon/diagnostics');
				pendingBanner.hidden = false;
				pendingBanner.replaceChildren(
					wb.icon('excl', 's12'),
					E('span', { 'class': 'tx' }, [ fmtStr(t('Mode Pending Banner'), modeLabel(cfgMode, true), modeLabel(actMode)) ]),
					hasDiag ? wb.btn({
						icon: 'reboot', icls: 's12 white', text: t('Restart PON Line'), cls: 'accent',
						click: () => restartPonLine(ctx, loadAll)
					}) : ''
				);
			}
			else {
				pendingBanner.hidden = true;
			}

			/* Line & Registration KPI Card */
			const [ lcText, lcTone ] = lifecycleInfo(line.lifecycle);
			const [ regText, regTone ] = isEpon ? mpcpStateInfo(reg.mpcp_state) : onuStateInfo(reg.onu_state);
			const [ calText, calTone ] = calibrationInfo(frontend.calibration);
			const txGateErr = frontend.error != null && Number(frontend.error) !== 0;

			lineCard.titleEl.textContent = t('Line & Registration') + ' · ' + curLineName + ' (' + dev + ')';

			const topBadges = [
				badge(lcText, lcTone, true),
				badge(regText, regTone, true),
				badge(modeLabel(shownMode), 'info')
			];

			if (!isEpon && reg.onu_id_valid === true)
				topBadges.push(badge('ONU-ID ' + reg.onu_id, 'info'));
			if (isEpon && reg.llid_valid === true)
				topBadges.push(badge('LLID ' + reg.llid, 'info'));
			lineBadges.replaceChildren(...topBadges);

			linePills.replaceChildren(
				badge(t('Optical Signal') + ': ' + displayBool(line.optical_signal), line.optical_signal ? 'ok' : 'err'),
				badge(t('TX Gate') + ': ' + (txGateErr ? t('Read failed') : displayBool(frontend.tx_gate_enabled)), txGateErr ? 'err' : (frontend.tx_gate_enabled ? 'ok' : 'muted')),
				badge(t('Upstream TX Armed') + ': ' + displayBool(reg.upstream_tx_armed), reg.upstream_tx_armed ? 'ok' : 'muted'),
				badge(t('Data Path') + ': ' + displayBool(dp.data_path_configured), dp.data_path_configured ? 'ok' : 'muted'),
				badge(t('Service Ready') + ': ' + displayBool(dp.service_ready), dp.service_ready ? 'ok' : 'muted')
			);

			const lineRows = [
				[ 'Active Mode', modeLabel(actMode) ],
				[ 'Configured Mode', modeLabel(cfgMode, true) ],
				[ 'Lifecycle', lcText ]
			];

			if (isEpon) {
				lineRows.push(
					[ 'PCS Sync', displayBool(line.pcs_sync) ],
					[ 'MPCP State', regText ],
					[ 'LLID', reg.llid_valid === true ? String(reg.llid) : t('Not assigned') ]
				);
			}
			else {
				lineRows.push(
					[ 'PHY Ready', displayBool(line.phy_ready) ],
					[ shownMode === 'gpon' ? 'GTC Sync' : 'XGTC Sync', syncLabel(line.xgtc_sync) ],
					[ 'ONU State', regText ],
					[ 'ONU-ID', reg.onu_id_valid === true ? String(reg.onu_id) : t('Not assigned') ]
				);
			}

			lineRows.push(
				[ 'Calibration', badge(calText, calTone) ],
				[ 'Data Path Configured', displayBool(dp.data_path_configured) ],
				[ 'Service Ready', displayBool(dp.service_ready) ]
			);
			lineKv.setRows(lineRows);

			/* SFF-8472 DDM Optical Telemetry (ALL 5 gauges) */
			const rxVal = updateDdmMetric(rxM, frontend, 'rx_power_dbm', 'dBm', 2, (v) => (v >= -27 && v <= -8) ? 'ok' : ((v >= -30 && v < -27) || (v > -8 && v <= -5)) ? 'warn' : 'err');
			const txVal = updateDdmMetric(txM, frontend, 'tx_power_dbm', 'dBm', 2, (v) => (v >= 0.5 && v <= 5) ? 'ok' : ((v >= -1 && v < 0.5) || (v > 5 && v <= 6.5)) ? 'warn' : 'err');

			updateDdmMetric(tempM, frontend, 'temperature_celsius', '°C', 2, (v) => v < 65 ? 'ok' : v <= 78 ? 'warn' : 'err');
			updateDdmMetric(voltM, frontend, 'voltage_volts', 'V', 3, (v) => (v >= 3.1 && v <= 3.5) ? 'ok' : ((v >= 2.95 && v < 3.1) || (v > 3.5 && v <= 3.65)) ? 'warn' : 'err');
			updateDdmMetric(biasM, frontend, 'tx_bias_ma', 'mA', 2, (v) => v <= 70 ? 'ok' : v <= 85 ? 'warn' : 'err');

			ddmFoot.replaceChildren(
				E('span', { 'class': 'wbp-row' }, [ E('span', { 'class': 'wbp-muted' }, [ t('Calibration') + ':' ]), badge(calText, calTone) ]),
				E('span', { 'class': 'wbp-row' }, [ E('span', { 'class': 'wbp-muted' }, [ t('TX Gate') + ':' ]), badge(txGateErr ? t('Read failed') : displayBool(frontend.tx_gate_enabled), txGateErr ? 'err' : (frontend.tx_gate_enabled ? 'ok' : 'muted')) ])
			);

			if (typeof(rxVal) == 'number' || typeof(txVal) == 'number')
				optGraph.push([ typeof(rxVal) == 'number' ? rxVal : null, typeof(txVal) == 'number' ? txVal : null ]);

			/* Protocol Status Card (OMCI vs EPON OAM) */
			let protoRes = { values: {}, error: null };

			if (pondRes.code !== 0 || !pondRes.stdout.trim()) {
				protoRes.error = pondRes.stderr.trim() || t('Unable to read protocol status');
			}
			else {
				try { protoRes.values = JSON.parse(pondRes.stdout.trim()); }
				catch (e) { protoRes.error = t('Invalid status response'); }
			}

			const protoSec = (isEpon ? oamSecs : omciSecs).find((s) => s.line === curLineName) || null;

			renderProtocol(isEpon, protoRes, protoSec?.['.name'], protoSec?.device || protoRes.values?.interface);

			/* Collapsible Line Counters & Diagnostics Card (u64 precision-safe!) */
			cntCard.titleEl.textContent = t(isEpon ? 'EPON Line Counters & Diagnostics' : 'ITU-T PON Counters & Diagnostics');
			if (isEpon) {
				cntKvLeft.setRows([
					[ 'Discovery Gates RX', fmtU64(cnt.discovery_gates) ],
					[ 'Register Requests', fmtU64(cnt.register_requests) ],
					[ 'Register Messages RX', fmtU64(cnt.register_messages) ],
					[ 'Register ACKs TX', fmtU64(cnt.register_acks) ],
					[ 'Register NACKs', fmtU64(cnt.register_nacks) ],
					[ 'MPCP Timeouts', fmtU64(cnt.mpcp_timeouts) ],
					[ 'MAC Errors', fmtU64(cnt.mac_errors) ]
				]);
				cntKvRight.setRows([
					[ 'Receiver Activations', fmtU64(cnt.rx_start_count) ],
					[ 'Sync Losses', fmtU64(cnt.sync_losses) ],
					[ 'Recoveries', fmtU64(cnt.recoveries) ],
					[ 'Full Reinitializations', fmtU64(cnt.full_reinitializations) ],
					[ 'Last Start Error', line.last_start_error != null ? String(line.last_start_error) : '—' ],
					[ 'PCS Profile', line.pcs_profile_valid ? (line.pcs_profile || '—') : t('Not configured') ],
					[ 'Serial Configured', displayBool(reg.serial_configured) ],
					[ 'Registration-ID Configured', displayBool(reg.registration_id_configured) ]
				]);
			}
			else {
				cntKvLeft.setRows([
					[ 'Downstream Transport Frames', fmtU64(cnt.xgtc_rx) ],
					[ 'Upstream Bursts TX', fmtU64(cnt.upstream_bursts_tx) ],
					[ 'Downstream PLOAMd RX', fmtU64(cnt.ploamd_rx) ],
					[ 'Upstream PLOAMu TX', fmtU64(cnt.ploamu_tx) ],
					[ 'Downstream GEM Frames', fmtU64(cnt.xgem_rx) ],
					[ 'Upstream GEM Frames', fmtU64(cnt.xgem_tx) ]
				]);
				cntKvRight.setRows([
					[ 'Receiver Activations', fmtU64(cnt.rx_start_count) ],
					[ 'Sync Losses', fmtU64(cnt.sync_losses) ],
					[ 'Recoveries', fmtU64(cnt.recoveries) ],
					[ 'Full Reinitializations', fmtU64(cnt.full_reinitializations) ],
					[ 'Last Start Error', line.last_start_error != null ? String(line.last_start_error) : '—' ],
					[ 'PCS Profile', line.pcs_profile_valid ? (line.pcs_profile || '—') : t('Not configured') ],
					[ 'Serial Configured', displayBool(reg.serial_configured) ],
					[ 'Registration-ID Configured', displayBool(reg.registration_id_configured) ]
				]);
			}

			trafGraph.update();
		}
		catch (e) {
			errBanner.hidden = false;
			errBanner.replaceChildren(wb.icon('excl', 's12'), E('span', { 'class': 'tx' }, [ cleanErr(e) ]));
		}
	};

	const poller = createPoller(loadAll, 3000, ctx, body);
	const autoSw = wb.toggle(t('Auto-refresh'), true, (on) => poller.set(on));

	poller.set(true);

	const bar = toolbar([
		lineSel,
		{ icon: 'reload', text: 'Refresh', click: loadAll },
		autoSw,
		hasDiag ? '|' : null,
		hasDiag ? { icon: 'reboot', text: 'Restart PON Line', icls: 's12 red', click: () => restartPonLine(ctx, loadAll) } : null,
		'>',
		origPageBtn('admin/network/pon/status', ctx)
	]);

	body.replaceChildren(E('div', { 'class': 'wbp-pane' }, [
		bar,
		E('div', { 'class': 'wbp-scroll' }, [
			errBanner,
			pendingBanner,
			E('div', { 'class': 'wbp-cols2' }, [ lineCard, ddmCard ]),
			graphRow,
			protoCard,
			cntCard
		])
	]));

	loadAll();

	return {
		refresh: loadAll,
		show: () => { poller.setActive(true); loadAll(); },
		dispose: () => poller.stop()
	};
}

/* ============================================================================
 * Window 1: @ponwrt-pon — Tab 2 (Datapath & Events)
 * ========================================================================== */

function renderPonDatapathTab(body, ctx) {
	let lines = [], curLineName = '', curDev = '', subMode = 0;
	let lastSeq = 0, events = [], eventSeen = new Set();

	const lineSel = wb.combo({
		items: [], value: '',
		onchange: (v) => {
			curLineName = v;
			lastSeq = 0;
			events = [];
			eventSeen = new Set();
			loadCurrent();
		}
	});

	lineSel.hidden = true;

	/* --- Sub-view 0: GEM / VLAN Data Paths --- */
	const kernelStrip = E('div', { 'class': 'wbp-strip' });
	const dpAlert = E('div', { 'class': 'wbp-banner info', 'hidden': true, 'style': 'margin:6px 10px' });

	const candCols = [
		{ id: 'alloc', text: 'Alloc ID', align: 'right' },
		{ id: 'gem', text: 'GEM ID', align: 'right' },
		{ id: 'vlan', text: 'VLAN ID', align: 'right' },
		{ id: 'pbit', text: 'P-bit Mask', align: 'right' },
		{ id: 'type', text: 'Type' }
	];
	const entCols = [
		{ id: 'cid', text: 'Class ID', align: 'right' },
		{ id: 'cname', text: 'Class Name' },
		{ id: 'eid', text: 'Entity ID', align: 'right' },
		{ id: 'acnt', text: 'Attributes', align: 'right' }
	];

	const candTbl = makeTable({ key: 'pw.pon.cand', live: false }, ctx);
	const entTbl = makeTable({
		key: 'pw.pon.ent', live: false,
		onOpen: (r) => {
			if (!r?.raw) return;
			const ent = r.raw;
			const title = t('Entity Details') + ' — ' + (ent.class_name || ('Class ' + ent.class_id)) + ' #' + ent.entity_id;

			textDialog({
				title,
				width: 680,
				filename: 'omci-entity-' + ent.class_id + '-' + ent.entity_id + '.json',
				text: JSON.stringify(ent, null, 2)
			});
		}
	}, ctx);

	const dpView = E('div', { 'class': 'wbp-split' }, [
		kernelStrip,
		dpAlert,
		E('div', { 'class': 'wbp-split-pane' }, [
			E('div', { 'class': 'wbp-subhd' }, [ wb.icon('fiber', 's12'), E('span', {}, [ t('GEM / VLAN Candidates') ]) ]),
			E('div', { 'class': 'wbp-tblhost' }, [ candTbl.el ])
		]),
		E('div', { 'class': 'wbp-split-pane' }, [
			E('div', { 'class': 'wbp-subhd' }, [ wb.icon('list', 's12'), E('span', {}, [ t('OMCI Provisioning Entities') ]), E('span', { 'class': 'sp' }), E('span', { 'class': 'wbp-muted' }, [ '2× Click → JSON' ]) ]),
			E('div', { 'class': 'wbp-tblhost' }, [ entTbl.el ])
		])
	]);

	/* --- Sub-view 1: Live Protocol Events --- */
	const evCols = [
		{ id: 'seq', text: 'Seq', align: 'right' },
		{ id: 'time', text: 'Time' },
		{ id: 'kind', text: 'Kind' },
		{ id: 'msg', text: 'Message', max: 720 }
	];

	const evKindIcon = (kind) => {
		const k = String(kind || '');

		if (k.includes('error')) return [ 'excl', 'red' ];
		if (k === 'authentication') return [ 'key', 'green' ];
		if (k === 'lifecycle' || k === 'ieee-oam') return [ 'info', 'cyan' ];
		if (k === 'tx') return [ 'tx', 'cyan' ];
		if (k === 'rx') return [ 'rx', 'green' ];

		return [ 'list', 'fade' ];
	};

	const evTbl = makeTable({
		key: 'pw.pon.ev', live: false, stick: true,
		quickFilter: {
			value: '',
			items: (rows) => {
				const kinds = Array.from(new Set((rows || []).map((r) => r.kind).filter(Boolean))).sort();

				return [ { value: '', text: t('All Kinds') } ].concat(kinds.map((k) => ({ value: k, text: k })));
			},
			match: (r, val) => !val || r.kind === val
		},
		onOpen: (r) => {
			if (!r?.raw) return;
			textDialog({
				title: t('Event Details') + ' #' + r.raw.sequence,
				width: 600,
				text: JSON.stringify(r.raw, null, 2)
			});
		}
	}, ctx);

	const evView = E('div', { 'class': 'wbp-split', 'hidden': true }, [
		E('div', { 'class': 'wbp-tblhost' }, [ evTbl.el ])
	]);

	const syncLines = async () => {
		const cfg = await uciRead('pon');

		lines = ponSections(cfg, 'xpon');
		if (!lines.length) {
			lineSel.hidden = true;
			curLineName = '';
			curDev = '';

			return null;
		}
		if (!curLineName || !lines.some((s) => s['.name'] === curLineName))
			curLineName = lines[0]['.name'];

		lineSel.setItems(lines.map((s) => ({ value: s['.name'], text: s['.name'] + (s.device ? ' (' + s.device + ')' : '') })), curLineName);
		lineSel.hidden = lines.length <= 1;

		const sec = lines.find((s) => s['.name'] === curLineName) || lines[0];

		curDev = sec.device || '';

		return sec;
	};

	const parseKernelDataPath = (text) => {
		const tokens = String(text || '').trim().split(/\s+/).filter(Boolean);
		let configured = false;
		const paths = [];

		tokens.forEach((tok) => {
			if (tok === 'configured=1') configured = true;
			else if (tok.startsWith('path=')) paths.push(tok.slice(5));
		});

		return { configured, paths, raw: String(text || '').trim() };
	};

	const loadDatapath = async () => {
		const sec = await syncLines();

		if (!sec) {
			kernelStrip.replaceChildren(E('span', { 'class': 'wbp-muted' }, [ t('No PON instances are configured.') ]));
			candTbl.setRows(candCols, [], 'No data');
			entTbl.setRows(entCols, [], 'No data');

			return;
		}

		const [ dpRes, kRes ] = await Promise.all([
			execRaw(PONDCTL, [ 'datapath', '--line', curLineName ]).catch((e) => ({ code: -1, stdout: '', stderr: cleanErr(e) })),
			curDev ? execRaw(PONCTL, [ '--device', curDev, 'data-path', 'show' ]).catch((e) => ({ code: -1, stdout: '', stderr: cleanErr(e) })) : Promise.resolve({ code: -1, stdout: '', stderr: '' })
		]);

		let dpJson = null;

		if (dpRes.code === 0 && dpRes.stdout.trim()) {
			try { dpJson = JSON.parse(dpRes.stdout.trim()); } catch (e) {}
		}

		const kernel = parseKernelDataPath(kRes.code === 0 ? kRes.stdout : '');
		const stripItems = [
			E('span', { 'class': 'wbp-strip-it' }, [
				E('span', { 'class': 'k' }, [ t('Kernel Active Data Path') + ':' ]),
				badge(kernel.configured ? t('Active') : t('Inactive'), kernel.configured ? 'ok' : 'muted')
			])
		];

		if (dpJson?.backend_state) {
			const [ bkText, bkTone ] = backendStateInfo(dpJson.backend_state);

			stripItems.push(E('span', { 'class': 'wbp-strip-it' }, [
				E('span', { 'class': 'k' }, [ t('Data Path State') + ':' ]),
				badge(bkText, bkTone)
			]));
		}

		if (dpJson?.data_path_all_vlans === true)
			stripItems.push(badge(t('Any VLAN (transparent)'), 'info'));

		kernel.paths.forEach((p) => {
			const [ alloc, gem, vid, pbit, mcast ] = p.split(':');
			const vStr = vid === '65535' ? 'ANY' : ('VID ' + vid);
			const mStr = mcast === '1' ? ' MCAST' : '';

			stripItems.push(E('span', { 'class': 'wbp-strip-it' }, [
				badge('A:' + alloc + ' G:' + gem + ' ' + vStr + ' P:0x' + (pbit || 'ff') + mStr, mcast === '1' ? 'warn' : 'ok')
			]));
		});

		if (!kernel.paths.length && kernel.raw) {
			stripItems.push(E('span', { 'class': 'wbp-strip-it' }, [ E('span', { 'class': 'v' }, [ kernel.raw ]) ]));
		}

		kernelStrip.replaceChildren(...stripItems);

		if (dpJson?.error && /unsupported/i.test(dpJson.error)) {
			dpAlert.hidden = false;
			dpAlert.className = 'wbp-banner info';
			dpAlert.replaceChildren(wb.icon('info', 's12'), E('span', { 'class': 'tx' }, [ t('EPON OAM datapath note') ]));
			candTbl.setRows(candCols, [], 'No data');
			entTbl.setRows(entCols, [], 'No data');

			return;
		}

		if (dpJson?.backend_error) {
			dpAlert.hidden = false;
			dpAlert.className = 'wbp-banner err';
			dpAlert.replaceChildren(wb.icon('excl', 's12'), E('span', { 'class': 'tx' }, [ dpJson.backend_error ]));
		}
		else if (!dpJson && (dpRes.stderr.trim() || dpRes.code !== 0)) {
			dpAlert.hidden = false;
			dpAlert.className = 'wbp-banner warn';
			dpAlert.replaceChildren(wb.icon('excl', 's12'), E('span', { 'class': 'tx' }, [ dpRes.stderr.trim() || t('Unable to read protocol status') ]));
		}
		else {
			dpAlert.hidden = true;
		}

		const cands = Array.isArray(dpJson?.candidates) ? dpJson.candidates : [];

		candTbl.setRows(candCols, cands.map((c, i) => ({
			id: 'c_' + i + '_' + c.alloc_id + '_' + c.gem_id + '_' + c.vlan_id,
			raw: c,
			v: {
				alloc: String(c.alloc_id ?? ''),
				gem: { t: String(c.gem_id ?? ''), icon: 'fiber', icls: c.multicast ? 'orange' : 'cyan' },
				vlan: Number(c.vlan_id) === 65535 ? t('Any (All VLANs)') : String(c.vlan_id ?? ''),
				pbit: '0x' + Number(c.pbit_mask ?? 0).toString(16).padStart(2, '0'),
				type: { t: t(c.multicast ? 'Multicast' : 'Unicast'), icon: c.multicast ? 'globe' : 'link', icls: c.multicast ? 'orange' : 'green' }
			}
		})), 'No data');

		const ents = Array.isArray(dpJson?.entities) ? dpJson.entities : [];

		entTbl.setRows(entCols, ents.map((e, i) => {
			const attrs = Array.isArray(e.attributes) ? e.attributes : [];
			const rowCnt = attrs.reduce((acc, a) => acc + (Array.isArray(a.table_rows) ? a.table_rows.length : 0), 0);

			return {
				id: 'e_' + i + '_' + e.class_id + '_' + e.entity_id,
				raw: e,
				v: {
					cid: String(e.class_id ?? ''),
					cname: { t: e.class_name || ('Class ' + e.class_id), icon: 'list', icls: 'cyan' },
					eid: String(e.entity_id ?? '') + ' (0x' + Number(e.entity_id ?? 0).toString(16).padStart(4, '0') + ')',
					acnt: attrs.length + (rowCnt ? ' (' + rowCnt + ' rows)' : '')
				}
			};
		}), 'No data');
	};

	const renderEvents = () => {
		evTbl.setRows(evCols, events.map((ev) => {
			const [ ic, icls ] = evKindIcon(ev.kind);

			return {
				id: 'ev_' + ev.sequence,
				kind: ev.kind || '',
				raw: ev,
				v: {
					seq: String(ev.sequence ?? ''),
					time: fmtTimestampMs(ev.timestamp_ms),
					kind: { t: ev.kind || '', icon: ic, icls },
					msg: ev.message || ''
				}
			};
		}), 'No events recorded');
	};

	const pollEvents = async (reset) => {
		const sec = await syncLines();

		if (!sec) {
			renderEvents();

			return;
		}
		if (reset) {
			lastSeq = 0;
			events = [];
			eventSeen = new Set();
		}

		const r = await execRaw(PONDCTL, [ 'events', '--line', curLineName, '--after', String(lastSeq) ]).catch(() => ({ code: -1, stdout: '', stderr: '' }));

		if (r.code !== 0)
			return;

		let added = false;

		for (const rawLine of r.stdout.split('\n')) {
			const line = rawLine.trim();

			if (!line || line[0] !== '{')
				continue;

			try {
				const obj = JSON.parse(line);

				if (obj.sequence != null && !eventSeen.has(obj.sequence)) {
					eventSeen.add(obj.sequence);
					events.push(obj);
					if (Number(obj.sequence) > lastSeq)
						lastSeq = Number(obj.sequence);
					added = true;
				}
			}
			catch (e) {}
		}

		if (events.length > 1000) {
			const dropped = events.splice(0, events.length - 1000);

			dropped.forEach((d) => eventSeen.delete(d.sequence));
		}

		if (added || reset || !events.length)
			renderEvents();
	};

	const eventsJsonl = () => events.map((e) => JSON.stringify(e)).join('\n');

	const loadCurrent = () => (subMode === 0 ? loadDatapath() : pollEvents(false));

	const evPoller = createPoller(() => {
		if (subMode === 1)
			return pollEvents(false);
	}, 2000, ctx, body);
	const evAutoSw = wb.toggle(t('Auto-poll'), true, (on) => evPoller.set(on));
	const clearBtn = wb.btn({
		icon: 'trash', text: t('Clear'), cls: 'flat',
		click: () => { events = []; eventSeen = new Set(); renderEvents(); }
	});
	const copyBtn = wb.btn({
		icon: 'copy', text: t('Copy JSONL'), cls: 'flat',
		click: () => { wb.copyText(eventsJsonl()); ctx.event(t('Copied to clipboard'), 'ok', null, 1800); }
	});
	const exportBtn = wb.btn({
		icon: 'down', text: t('Export JSONL'), cls: 'flat',
		click: () => wb.downloadText('pon-events-' + (curLineName || 'line0') + '.jsonl', eventsJsonl(), 'application/x-ndjson;charset=utf-8')
	});
	const evOnlyEls = [ evAutoSw, clearBtn, copyBtn, exportBtn ];

	const setSubMode = (idx) => {
		subMode = idx;
		dpView.hidden = idx !== 0;
		evView.hidden = idx !== 1;
		evOnlyEls.forEach((el) => { el.hidden = idx !== 1; });
		evPoller.setActive(idx === 1);
		if (idx === 0) {
			loadDatapath();
			candTbl.refresh();
			entTbl.refresh();
		}
		else {
			pollEvents(false);
			evTbl.refresh();
		}
	};

	const modeRadio = wb.radio([ t('GEM / VLAN Data Paths'), t('Live Protocol Events') ], 0, setSubMode);

	evPoller.set(true);
	evPoller.setActive(false);
	evOnlyEls.forEach((el) => { el.hidden = true; });

	const bar = toolbar([
		lineSel,
		modeRadio,
		'|',
		{ icon: 'reload', text: 'Refresh', click: () => (subMode === 0 ? loadDatapath() : pollEvents(false)) },
		evAutoSw,
		clearBtn,
		copyBtn,
		exportBtn
	]);

	body.replaceChildren(E('div', { 'class': 'wbp-pane' }, [ bar, dpView, evView ]));

	loadDatapath();

	return {
		refresh: loadCurrent,
		show: () => {
			evPoller.setActive(subMode === 1);
			loadCurrent();
		},
		dispose: () => evPoller.stop()
	};
}

/* ============================================================================
 * Window 1: @ponwrt-pon — Tab 3 (Configuration + PON Board Data)
 * ========================================================================== */

function renderPonConfigTab(body, ctx) {
	let cfgMap = {}, lines = [], curLineName = '', curOmciSid = null, curOamSid = null;
	let storages = [], saving = false;

	const lineSel = wb.combo({
		items: [], value: '',
		onchange: (v) => { curLineName = v; populateForms(); }
	});

	lineSel.hidden = true;

	const errBanner = E('div', { 'class': 'wbp-banner err', 'hidden': true });
	const snBadgeRow = E('div', { 'class': 'wbp-row' });

	const updateProtoSwitch = (mode) => {
		const epon = isEponMode(mode);

		omciCard.hidden = epon;
		oamCard.hidden = !epon;
	};

	/* Form 1: PON Line (xpon) */
	const lineForm = makeForm([
		{ id: 'device', label: 'PON Interface', ro: true },
		{
			id: 'mode', label: 'Line Mode', type: 'combo', def: '',
			items: [
				{ value: '', text: 'Driver default' },
				{ value: 'xgpon', text: 'XG-PON', rawText: true },
				{ value: 'xgspon', text: 'XGS-PON', rawText: true },
				{ value: 'gpon', text: 'GPON', rawText: true },
				{ value: 'epon-10g-1g', text: '10G-EPON 10G/1G', rawText: true },
				{ value: 'epon-10g-10g', text: '10G-EPON 10G/10G', rawText: true },
				{ value: 'epon-1g', text: 'EPON 1G/1G', rawText: true }
			]
		},
		{
			id: 'serial_number', label: 'Serial Number (SN)', placeholder: 'Board serial number',
			show: (v) => !isEponMode(v.mode),
			valid: (v) => valSerialNumber(v)
		},
		{
			id: 'registration_id', label: 'Registration-ID', type: 'secret',
			hint: 'RegID hint',
			show: (v) => !isEponMode(v.mode),
			valid: (v) => valRegistrationId(v)
		}
	], {}, {
		onChange: (vals, id) => {
			if (id === 'mode')
				updateProtoSwitch(vals.mode);
		}
	});

	const lineCard = card('PON Line', 'fiber', [
		E('div', { 'class': 'wbp-muted' }, [ t('Line config note') ]),
		snBadgeRow,
		lineForm.el
	]);

	/* Form 2a: OMCI Settings (omci) */
	const omciForm = makeForm([
		{ type: 'section', label: 'Authentication' },
		{ id: 'line', label: 'XG-PON Configuration', ro: true },
		{ id: 'device', label: 'OMCI Interface', ro: true },
		{ id: 'loid', label: 'LOID', valid: (v) => valPrintableAscii(v, 1, 24) },
		{ id: 'loid_password', label: 'LOID Password', type: 'secret', valid: (v) => valPrintableAscii(v, 1, 12) },

		{ type: 'section', label: 'ONU Identity' },
		{ id: 'vendor_id', label: 'Vendor ID', hint: 'Vendor ID hint', valid: (v) => valPrintableAscii(v, 4, 4) },
		{ id: 'equipment_id', label: 'Equipment ID', valid: (v) => valPrintableAscii(v, 1, 20) },
		{ id: 'hardware_version', label: 'Hardware Version', valid: (v) => valPrintableAscii(v, 1, 14) },
		{ id: 'software_version', label: 'Software Version', valid: (v) => valPrintableAscii(v, 1, 14) },
		{ id: 'operator_id', label: 'Operator ID', valid: (v) => valPrintableAscii(v, 1, 4) },

		{ type: 'section', label: 'Compatibility' },
		{
			id: 'omcc_version', label: 'OMCC Version', type: 'combo', def: '0xb0', hint: 'OMCC Huawei hint',
			items: [ { value: '0xb0', text: '0xb0', rawText: true }, { value: '0x86', text: '0x86', rawText: true } ]
		},
		{ id: 'disable_enhanced_security', label: 'Disable Enhanced Security (Class 332)', type: 'check', def: false },
		{ id: 'alloc_id_timeout', label: 'Alloc-ID Wait Timeout', placeholder: '30', post: 's', hint: 'Alloc timeout hint', valid: (v) => valUint(v) }
	], {});

	const omciCard = card('OMCI Settings', 'link', [ omciForm.el ]);

	/* Form 2b: EPON OAM Settings (oam) */
	const oamForm = makeForm([
		{ type: 'section', label: 'Authentication' },
		{ id: 'line', label: 'EPON Configuration', ro: true },
		{ id: 'device', label: 'OAM Interface', ro: true },
		{
			id: 'operator', label: 'OAM Profile', type: 'combo', def: 'ctc',
			items: [
				{ value: 'ieee', text: 'IEEE 802.3ah', rawText: true },
				{ value: 'ctc', text: 'IEEE 802.3ah + CTC', rawText: true }
			]
		},
		{ id: 'loid', label: 'LOID', show: (v) => v.operator === 'ctc', valid: (v) => valPrintableAscii(v, 1, 24) },
		{ id: 'loid_password', label: 'LOID Password', type: 'secret', show: (v) => v.operator === 'ctc', valid: (v) => valPrintableAscii(v, 1, 12) },
		{ id: 'ctc_oui', label: 'CTC OUI', placeholder: '111111', show: (v) => v.operator === 'ctc', valid: (v) => valCtcOui(v) },
		{ id: 'ctc_versions', label: 'CTC Versions', placeholder: '21 30', show: (v) => v.operator === 'ctc', valid: (v) => valCtcVersions(v) },

		{ type: 'section', label: 'ONU Identity' },
		{ id: 'vendor_id', label: 'Vendor ID', valid: (v) => valPrintableAscii(v, 4, 4) },
		{ id: 'model', label: 'ONU Short Model', valid: (v) => valPrintableAscii(v, 4, 4) },
		{ id: 'equipment_id', label: 'Equipment ID', valid: (v) => valPrintableAscii(v, 1, 16) },
		{ id: 'hardware_version', label: 'Hardware Version', valid: (v) => valPrintableAscii(v, 1, 8) },
		{ id: 'software_version', label: 'Software Version', valid: (v) => valPrintableAscii(v, 1, 16) },
		{ id: 'firmware_version', label: 'Firmware Version', valid: (v) => valPrintableAscii(v, 1, 127) },
		{ id: 'chipset_id', label: 'Chipset ID', valid: (v) => valChipsetId(v) },
		{ id: 'ge_ports', label: 'Ethernet Port Count', def: '1', valid: (v) => valIntRange(v, 1, 64, false) }
	], {});

	const oamCard = card('EPON OAM Settings', 'link', [ oamForm.el ]);

	oamCard.hidden = true;

	/* Card 3: PON Board Data (airoha-pon-data) — shown only when ≥1 storage target */
	const targetSel = wb.combo({ items: [], value: '' });
	const boardOut = E('div', { 'class': 'wbp-banner ok', 'hidden': true });
	const uploadBtn = wb.btn({
		icon: 'up', icls: 's12 white', text: t('Upload & Write'), cls: 'accent',
		click: async () => {
			const storage = storages.find((s) => s.id === targetSel.value) || storages[0];

			if (!storage) return;

			const file = await wb.pickFile('.bin,*/*');

			if (!file) return;

			if (storage.size && file.size > storage.size) {
				ctx.event(fmtStr(t('Err img size'), fmtStorageSize(file.size), fmtStorageSize(storage.size)), 'bad');

				return;
			}

			const ok = await confirmDialog(
				'PON Board Data',
				fmtStr(t('Board data confirm'), file.name, fmtStorageSize(file.size), storage.label),
				'Upload & Write',
				true
			);

			if (!ok) return;

			uploadBtn.disabled = true;
			boardOut.hidden = false;
			boardOut.className = 'wbp-banner info';
			boardOut.replaceChildren(E('span', { 'class': 'tx' }, [ t('Uploading...') ]));

			try {
				await cgiUpload('/tmp/pon-board-data.bin', file);
				boardOut.replaceChildren(E('span', { 'class': 'tx' }, [ t('Writing to flash...') ]));

				const res = await execOk(PON_DATA, [ 'write', storage.id ], 'Write failed');
				const outText = res.stdout.trim();
				const bMatch = /Backup:\s*(\/tmp\/pon-board-data\.[^\s]+)/.exec(outText);
				const backupPath = bMatch ? bMatch[1] : null;

				boardOut.className = 'wbp-banner ok';
				boardOut.replaceChildren(
					wb.icon('check', 's12'),
					E('span', { 'class': 'tx' }, [
						fmtStr(t('Board data written'), storage.label),
						outText ? E('div', { 'class': 'wbp-mono', 'style': 'margin-top:3px' }, [ outText ]) : ''
					]),
					backupPath ? wb.btn({
						icon: 'down', icls: 's12 white', text: t('Download Backup'), cls: 'accent',
						click: () => cgiDownload(backupPath, backupPath.split('/').pop())
					}) : ''
				);
				ctx.event(t('Operation completed'), 'ok', null, 3000);
			}
			catch (e) {
				boardOut.className = 'wbp-banner err';
				boardOut.replaceChildren(wb.icon('excl', 's12'), E('span', { 'class': 'tx' }, [ cleanErr(e) ]));
				ctx.event(t('Action failed') + ': ' + cleanErr(e), 'bad');
			}
			finally {
				uploadBtn.disabled = false;
			}
		}
	});

	const boardCard = card('PON Board Data', 'flash', [
		E('div', { 'class': 'wbp-row' }, [
			E('span', { 'class': 'wbp-muted' }, [ t('Target Storage') + ':' ]),
			E('div', { 'style': 'flex:1 1 200px;min-width:0' }, [ targetSel ]),
			uploadBtn
		]),
		boardOut
	]);

	boardCard.hidden = true;

	const loadIdentityBadges = async (dev) => {
		snBadgeRow.replaceChildren();
		if (!dev) return;

		const r = await execRaw(PONCTL, [ '--device', dev, 'identity', 'show' ]).catch(() => ({ code: -1, stdout: '' }));

		if (r.code !== 0 || !r.stdout.trim())
			return;

		const kv = {};

		r.stdout.split('\n').forEach((l) => {
			const m = /^([a-z_]+):\s*(.*)$/.exec(l.trim());

			if (m) kv[m[1]] = m[2].trim();
		});

		const items = [];

		if (kv.active_serial_number)
			items.push(badge(t('Active SN') + ': ' + kv.active_serial_number, kv.active_serial_number === 'none' ? 'muted' : 'ok'));

		if (kv.serial_number && kv.active_serial_number && kv.serial_number !== kv.active_serial_number && kv.serial_number !== 'default')
			items.push(badge(t('Pending SN') + ': ' + kv.serial_number, 'warn'));

		snBadgeRow.replaceChildren(...items);
	};

	const populateForms = () => {
		const lineSec = lines.find((s) => s['.name'] === curLineName) || lines[0];

		if (!lineSec)
			return;

		const omciSec = ponSections(cfgMap, 'omci').find((s) => s.line === curLineName) || null;
		const oamSec = ponSections(cfgMap, 'oam').find((s) => s.line === curLineName) || null;

		curOmciSid = omciSec?.['.name'] || null;
		curOamSid = oamSec?.['.name'] || null;

		const mode = lineSec.mode || '';

		lineForm.set({
			device: lineSec.device || '-',
			mode,
			serial_number: lineSec.serial_number || '',
			registration_id: lineSec.registration_id || ''
		}, true);

		omciForm.set({
			line: omciSec?.line || curLineName,
			device: omciSec?.device || '-',
			loid: omciSec?.loid || '',
			loid_password: omciSec?.loid_password || '',
			vendor_id: omciSec?.vendor_id || '',
			equipment_id: omciSec?.equipment_id || '',
			hardware_version: omciSec?.hardware_version || '',
			software_version: omciSec?.software_version || '',
			operator_id: omciSec?.operator_id || '',
			omcc_version: omciSec?.omcc_version || '0xb0',
			disable_enhanced_security: omciSec?.disable_enhanced_security === '1',
			alloc_id_timeout: omciSec?.alloc_id_timeout ?? ''
		}, true);

		oamForm.set({
			line: oamSec?.line || curLineName,
			device: oamSec?.device || '-',
			operator: oamSec?.operator || 'ctc',
			loid: oamSec?.loid || '',
			loid_password: oamSec?.loid_password || '',
			ctc_oui: oamSec?.ctc_oui || '',
			ctc_versions: oamSec?.ctc_versions || '',
			vendor_id: oamSec?.vendor_id || '',
			model: oamSec?.model || '',
			equipment_id: oamSec?.equipment_id || '',
			hardware_version: oamSec?.hardware_version || '',
			software_version: oamSec?.software_version || '',
			firmware_version: oamSec?.firmware_version || '',
			chipset_id: oamSec?.chipset_id || '',
			ge_ports: oamSec?.ge_ports || '1'
		}, true);

		updateProtoSwitch(mode);
		loadIdentityBadges(lineSec.device || '');
	};

	const loadStorages = async () => {
		const r = await execRaw(PON_DATA, [ 'list' ]).catch(() => ({ code: -1, stdout: '' }));

		storages = [];
		if (r.code === 0 && r.stdout.trim()) {
			try {
				const raw = JSON.parse(r.stdout.trim());

				storages = Object.keys(raw || {}).map((name) => {
					const target = raw[name] || {};

					return {
						id: name,
						type: String(target.type || '').toUpperCase(),
						size: Number(target.size) || 0,
						label: name + ' · ' + String(target.type || '').toUpperCase() + ' · ' + fmtStorageSize(target.size)
					};
				});
			}
			catch (e) {}
		}

		if (storages.length) {
			targetSel.setItems(storages.map((s) => ({ value: s.id, text: s.label })), storages[0].id);
			boardCard.hidden = false;
		}
		else {
			boardCard.hidden = true;
		}
	};

	const loadAll = async () => {
		errBanner.hidden = true;
		cfgMap = await uciRead('pon');
		lines = ponSections(cfgMap, 'xpon');

		if (!lines.length) {
			errBanner.hidden = false;
			errBanner.replaceChildren(wb.icon('info', 's12'), E('span', { 'class': 'tx' }, [ t('No PON instances are configured.') ]));
			lineSel.hidden = true;
		}
		else {
			if (!curLineName || !lines.some((s) => s['.name'] === curLineName))
				curLineName = lines[0]['.name'];
			lineSel.setItems(lines.map((s) => ({ value: s['.name'], text: s['.name'] + (s.device ? ' (' + s.device + ')' : '') })), curLineName);
			lineSel.hidden = lines.length <= 1;
			populateForms();
		}

		await loadStorages();
	};

	const saveConfig = async () => {
		if (saving || !curLineName)
			return;

		const lv = lineForm.get();
		const isEpon = isEponMode(lv.mode);

		if (!lineForm.validate())
			return;

		if (!isEpon && curOmciSid && !omciForm.validate())
			return;

		if (isEpon && curOamSid && !oamForm.validate())
			return;

		saving = true;
		saveBtn.disabled = true;

		try {
			await data.commit('change: PON ' + curLineName, (tx) => {
				/* Strictly write ONLY to the 'xpon', 'omci', or 'oam' sections */
				const xponVals = { mode: lv.mode || null };

				if (!isEpon) {
					xponVals.serial_number = lv.serial_number || null;
					xponVals.registration_id = lv.registration_id || null;
				}
				tx.set('pon', curLineName, xponVals);

				if (!isEpon && curOmciSid) {
					const ov = omciForm.get();

					tx.set('pon', curOmciSid, {
						loid: ov.loid || null,
						loid_password: ov.loid_password || null,
						vendor_id: ov.vendor_id || null,
						equipment_id: ov.equipment_id || null,
						hardware_version: ov.hardware_version || null,
						software_version: ov.software_version || null,
						operator_id: ov.operator_id || null,
						omcc_version: ov.omcc_version || '0xb0',
						disable_enhanced_security: ov.disable_enhanced_security ? '1' : '0',
						alloc_id_timeout: ov.alloc_id_timeout !== '' ? ov.alloc_id_timeout : null
					});
				}
				else if (isEpon && curOamSid) {
					const av = oamForm.get();

					tx.set('pon', curOamSid, {
						operator: av.operator || 'ctc',
						loid: av.operator === 'ctc' ? (av.loid || null) : null,
						loid_password: av.operator === 'ctc' ? (av.loid_password || null) : null,
						ctc_oui: av.operator === 'ctc' ? (av.ctc_oui || null) : null,
						ctc_versions: av.operator === 'ctc' ? (av.ctc_versions || null) : null,
						vendor_id: av.vendor_id || null,
						model: av.model || null,
						equipment_id: av.equipment_id || null,
						hardware_version: av.hardware_version || null,
						software_version: av.software_version || null,
						firmware_version: av.firmware_version || null,
						chipset_id: av.chipset_id || null,
						ge_ports: av.ge_ports || '1'
					});
				}
			});

			ctx.event(t('Saved and applied'), 'ok', null, 2500);
			await loadAll();
		}
		catch (e) {
			ctx.event(t('Action failed') + ': ' + cleanErr(e), 'bad');
		}
		finally {
			saving = false;
			saveBtn.disabled = false;
		}
	};

	const saveBtn = wb.btn({ icon: 'check', icls: 's12 white', text: t('Save & Apply'), cls: 'accent', click: saveConfig });
	const bar = toolbar([
		lineSel,
		saveBtn,
		{ icon: 'reload', text: 'Reload', click: loadAll },
		{ icon: 'reset', text: 'Reset Changes', click: () => { lineForm.reset(); omciForm.reset(); oamForm.reset(); updateProtoSwitch(lineForm.get().mode); } },
		'>',
		origPageBtn('admin/network/pon/config', ctx)
	]);

	/* Balanced 2-column stack (.wbp-cols2 > .wbp-col + .wbp-col) */
	const leftCol = E('div', { 'class': 'wbp-col' }, [ lineCard, boardCard ]);
	const rightCol = E('div', { 'class': 'wbp-col' }, [ omciCard, oamCard ]);

	body.replaceChildren(E('div', { 'class': 'wbp-pane' }, [
		bar,
		E('div', { 'class': 'wbp-scroll' }, [
			errBanner,
			E('div', { 'class': 'wbp-cols2' }, [ leftCol, rightCol ])
		])
	]));

	loadAll();

	return {
		refresh: loadAll,
		show: () => loadIdentityBadges(lineForm.get().device !== '-' ? lineForm.get().device : '')
	};
}

/* ============================================================================
 * Window 1: @ponwrt-pon — Tab 4 (Hardware Identity)
 * ========================================================================== */

const IDENTITY_LABELS = {
	pon_sn: 'PON Serial Number',
	device_sn: 'Device Serial Number',
	pon_mac: 'PON MAC Address',
	board_mac: 'Board MAC Address',
	lan_base_mac: 'LAN Base MAC Address'
};

function renderPonHardwareTab(body, ctx) {
	let layout = null, original = {}, forms = new Map(), busy = false;

	const statusBanner = E('div', { 'class': 'wbp-banner info', 'hidden': true });
	const cardsHost = E('div', { 'class': 'wbp-cols2' });

	const runIdentity = async (args) => {
		const r = await execOk(PON_IDENT, args, 'Board identity operation failed.');

		return r.stdout.trim();
	};

	const fieldValidator = (spec) => {
		const kind = String(spec?.kind || '');
		const enc = String(spec?.encoding || '');
		const maxLen = Number(spec?.size) || 0;

		return (v) => {
			if (v == null || v === '')
				return null;

			if (kind === 'mac' || enc.startsWith('mac-'))
				return valUnicastMac(v);

			if (kind === 'pon-sn' || enc.startsWith('pon-'))
				return valPonSn12(v);

			if (enc === 'serial-text' && maxLen > 0)
				return valPrintableAscii(v, 1, maxLen);

			return valPrintableAscii(v, 1, maxLen || 255);
		};
	};

	const loadAll = async () => {
		if (busy) return;
		busy = true;
		writeBtn.disabled = true;
		reloadBtn.disabled = true;
		statusBanner.hidden = false;
		statusBanner.className = 'wbp-banner info';
		statusBanner.replaceChildren(E('span', { 'class': 'tx' }, [ t('Loading...') ]));
		cardsHost.replaceChildren();
		forms = new Map();
		original = {};

		try {
			const listOut = await runIdentity([ 'list' ]);

			layout = JSON.parse(listOut);
			const targets = Object.keys(layout?.targets || {});
			let total = 0, done = 0;

			targets.forEach((tg) => { total += Object.keys(layout.targets[tg]?.fields || {}).length; });

			const loaded = {};

			/* STRICTLY SEQUENTIAL reads to respect /tmp/airoha-pon-data.lock */
			for (const target of targets) {
				loaded[target] = {};
				const fields = Object.keys(layout.targets[target]?.fields || {});

				for (const field of fields) {
					done++;
					statusBanner.replaceChildren(E('span', { 'class': 'tx' }, [ fmtStr(t('Reading identity fields'), done, total) ]));
					loaded[target][field] = await runIdentity([ 'read', target, field ]);
				}
			}

			original = JSON.parse(JSON.stringify(loaded));
			statusBanner.hidden = true;

			const cardNodes = targets.map((target) => {
				const tSpec = layout.targets[target] || {};
				const fMap = tSpec.fields || {};
				const formFields = Object.keys(fMap).map((field) => {
					const spec = fMap[field] || {};
					const encInfo = spec.encoding ? (spec.encoding + (spec.size ? ' · ' + spec.size + 'B' : '')) : null;
					const helpStr = [
						spec.encoding ? 'Encoding: ' + spec.encoding : '',
						spec.offset != null ? 'Offset: 0x' + Number(spec.offset).toString(16) : '',
						spec.size != null ? 'Size: ' + spec.size + ' B' : '',
						spec.vssn_offset != null ? 'VSSN mirror: 0x' + Number(spec.vssn_offset).toString(16) : ''
					].filter(Boolean).join(', ');

					return {
						id: field,
						label: IDENTITY_LABELS[field] || field,
						enc: encInfo,
						help: helpStr || null,
						valid: fieldValidator(spec)
					};
				});

				const form = makeForm(formFields, loaded[target]);

				forms.set(target, form);

				const right = tSpec.codec ? badge(tSpec.codec, 'info') : null;

				return card(target, 'key', [ form.el ], right);
			});

			cardsHost.className = cardNodes.length > 1 ? 'wbp-cols2' : 'wbp-col';
			cardsHost.replaceChildren(...cardNodes);
		}
		catch (e) {
			statusBanner.hidden = false;
			statusBanner.className = 'wbp-banner err';
			statusBanner.replaceChildren(wb.icon('excl', 's12'), E('span', { 'class': 'tx' }, [ cleanErr(e) ]));
		}
		finally {
			busy = false;
			writeBtn.disabled = false;
			reloadBtn.disabled = false;
		}
	};

	const writeAll = async () => {
		if (busy || !layout)
			return;

		let valid = true;
		const writes = [];
		const summaryLines = [];

		for (const [ target, form ] of forms.entries()) {
			if (!form.validate())
				valid = false;

			const cur = form.get();
			const pairs = [];

			for (const field of Object.keys(layout.targets[target]?.fields || {})) {
				const nv = cur[field] || '';
				const ov = original[target]?.[field] || '';

				if (nv !== ov) {
					pairs.push(field + '=' + nv);
					summaryLines.push(target + '.' + field + ': ' + (ov || '—') + ' → ' + (nv || '—'));
				}
			}

			if (pairs.length)
				writes.push({ target, pairs, values: cur });
		}

		if (!valid)
			return;

		if (!writes.length) {
			ctx.event(t('No changes to write'), 'ok', null, 2000);

			return;
		}

		const confirmBody = E('div', { 'style': 'max-width:calc(460 * var(--f));display:flex;flex-direction:column;gap:8px' }, [
			E('div', {}, [ t('Identity write confirm') ]),
			E('pre', { 'class': 'wbp-pre wrap', 'style': 'min-height:auto;max-height:180px' }, [ summaryLines.join('\n') ])
		]);

		if (!await confirmDialog('Write to Flash', confirmBody, 'Write to Flash', true))
			return;

		busy = true;
		writeBtn.disabled = true;
		reloadBtn.disabled = true;
		statusBanner.hidden = false;
		statusBanner.className = 'wbp-banner info';
		statusBanner.replaceChildren(E('span', { 'class': 'tx' }, [ t('Writing to flash...') ]));

		const outputs = [], backups = [];

		try {
			/* STRICTLY SEQUENTIAL writes per target */
			for (const w of writes) {
				const out = await runIdentity([ 'write', w.target ].concat(w.pairs));

				outputs.push(w.target + ': ' + out);
				const bm = /Backup:\s*(\/tmp\/pon-board-identity\.[^\s]+)/.exec(out);

				if (bm)
					backups.push(bm[1]);

				original[w.target] = Object.assign({}, w.values);
				forms.get(w.target)?.set(w.values, true);
			}

			statusBanner.className = 'wbp-banner ok';
			statusBanner.replaceChildren(
				wb.icon('check', 's12'),
				E('span', { 'class': 'tx' }, [
					t('Identity written'),
					outputs.length ? E('div', { 'class': 'wbp-mono', 'style': 'margin-top:3px' }, [ outputs.join('\n') ]) : ''
				]),
				...backups.map((bp) => wb.btn({
					icon: 'down', icls: 's12 white', text: t('Download Backup') + (backups.length > 1 ? ' (' + bp.split('.')[1] + ')' : ''),
					cls: 'accent',
					click: () => cgiDownload(bp, bp.split('/').pop())
				}))
			);
			ctx.event(t('Operation completed'), 'ok', null, 3000);
		}
		catch (e) {
			statusBanner.className = 'wbp-banner err';
			statusBanner.replaceChildren(wb.icon('excl', 's12'), E('span', { 'class': 'tx' }, [ cleanErr(e) ]));
			ctx.event(t('Action failed') + ': ' + cleanErr(e), 'bad');
		}
		finally {
			busy = false;
			writeBtn.disabled = false;
			reloadBtn.disabled = false;
		}
	};

	const writeBtn = wb.btn({ icon: 'flash', icls: 's12 white', text: t('Write to Flash'), cls: 'accent', click: writeAll });
	const reloadBtn = wb.btn({ icon: 'reload', text: t('Reload'), cls: 'flat', click: loadAll });
	const bar = toolbar([
		writeBtn,
		reloadBtn,
		{ icon: 'reset', text: 'Reset Changes', click: () => forms.forEach((f) => f.reset()) },
		'>',
		origPageBtn('admin/network/pon/hardware', ctx)
	]);

	body.replaceChildren(E('div', { 'class': 'wbp-pane' }, [
		bar,
		E('div', { 'class': 'wbp-scroll' }, [
			E('div', { 'class': 'wbp-muted' }, [ t('Hardware identity note') ]),
			statusBanner,
			cardsHost
		])
	]));

	loadAll();

	return { refresh: loadAll };
}

/* ============================================================================
 * Window 1: @ponwrt-pon — Tab 5 (Diagnostics + Kernel DebugFS Inspector)
 * ========================================================================== */

function renderPonDiagnosticsTab(body, ctx) {
	let debugDevices = [], curDbgDev = '', curDbgFile = DEBUGFS_FILES[0], saving = false;

	const capIfacesEl = E('span', { 'class': 'wbp-mono' }, [ '-' ]);
	const capBytesBadge = E('span', { 'class': 'wbp-row' });
	const dbgSwitch = wb.toggle(t('Debug Mode'), false, () => {});

	const saveDebug = async () => {
		if (saving) return;
		saving = true;
		saveBtn.disabled = true;
		cardSaveBtn.disabled = true;

		try {
			const cfg = await uciRead('airoha-pon-debug');
			const val = dbgSwitch.on ? '1' : '0';

			await data.commit('change: PON diagnostics', (tx) => {
				if (cfg.capture)
					tx.set('airoha-pon-debug', 'capture', { enabled: val });
				else
					tx.add('airoha-pon-debug', 'capture', 'capture', { enabled: val });
			});

			ctx.event(t('Saved and applied'), 'ok', null, 2500);
			await loadDebugStatus();
		}
		catch (e) {
			ctx.event(t('Action failed') + ': ' + cleanErr(e), 'bad');
		}
		finally {
			saving = false;
			saveBtn.disabled = false;
			cardSaveBtn.disabled = false;
		}
	};

	const cardSaveBtn = wb.btn({ icon: 'check', icls: 's12 white', text: t('Save & Apply'), cls: 'accent', click: saveDebug });
	const capCard = card('Debug Capture', 'diag', [
		E('div', { 'class': 'wbp-kv' }, [
			E('span', { 'class': 'k' }, [ t('PON Interface') + ':' ]), E('span', { 'class': 'v' }, [ capIfacesEl ]),
			E('span', { 'class': 'k' }, [ t('Debug Mode') + ':' ]), E('span', { 'class': 'v' }, [ dbgSwitch ]),
			E('span', { 'class': 'k' }, [ t('Capture Buffer') + ':' ]), E('span', { 'class': 'v' }, [ capBytesBadge ])
		]),
		E('div', { 'class': 'wbp-banner warn' }, [
			wb.icon('excl', 's12'),
			E('span', { 'class': 'tx' }, [ t('Debug mode note') ])
		]),
		E('div', { 'class': 'wbp-row' }, [ cardSaveBtn ])
	]);

	/* Card 2: Diagnostic Operations */
	const opsStatus = E('div', { 'class': 'wbp-banner info', 'hidden': true });
	const dlBtn = wb.btn({
		icon: 'down', icls: 's12 white', text: t('Download Diagnostic Package'), cls: 'accent',
		click: async () => {
			dlBtn.disabled = true;
			opsStatus.hidden = false;
			opsStatus.className = 'wbp-banner info';
			opsStatus.replaceChildren(E('span', { 'class': 'tx' }, [ t('Collecting bundle...') ]));

			try {
				const res = await execOk(PON_DEBUG, [ 'collect' ], 'Unable to create diagnostic package');
				let bundlePath = DEBUG_BUNDLE, sizeText = '';

				try {
					const j = JSON.parse(res.stdout.trim());

					if (j?.path) bundlePath = j.path;
					if (j?.size != null) sizeText = ' (' + fmtStorageSize(j.size) + ')';
				}
				catch (e) {}

				const stamp = new Date().toISOString().replace(/[:.]/g, '-');
				const fname = 'pon-debug-' + stamp + '.tar.gz';

				await downloadFileBlob(bundlePath, fname);
				opsStatus.className = 'wbp-banner ok';
				opsStatus.replaceChildren(wb.icon('check', 's12'), E('span', { 'class': 'tx' }, [ fname + sizeText ]));
				ctx.event(t('Operation completed'), 'ok', null, 2500);
			}
			catch (e) {
				opsStatus.className = 'wbp-banner err';
				opsStatus.replaceChildren(wb.icon('excl', 's12'), E('span', { 'class': 'tx' }, [ cleanErr(e) ]));
				ctx.event(t('Action failed') + ': ' + cleanErr(e), 'bad');
			}
			finally {
				dlBtn.disabled = false;
			}
		}
	});

	const rstBtn = wb.btn({
		icon: 'reboot', icls: 's12 white', text: t('Restart PON Line'), cls: 'red',
		click: async () => {
			rstBtn.disabled = true;
			try { await restartPonLine(ctx, loadDebugStatus); }
			finally { rstBtn.disabled = false; }
		}
	});

	const opsCard = card('Diagnostic Operations', 'supout', [
		E('div', { 'class': 'wbp-muted' }, [ t('Diagnostic ops note') ]),
		E('div', { 'class': 'wbp-row' }, [ dlBtn, rstBtn ]),
		opsStatus
	]);

	/* Card 3: On-Demand Kernel DebugFS Inspector (silently hidden if unavailable) */
	const dbgDevSel = wb.combo({
		items: [], value: '',
		onchange: (v) => { curDbgDev = v; probeAndReadDebugfs(); }
	});

	dbgDevSel.hidden = true;

	const dbgPre = E('pre', { 'class': 'wbp-pre' }, [ '' ]);
	const dbgRadio = wb.radio(DEBUGFS_FILES, 0, (idx) => {
		curDbgFile = DEBUGFS_FILES[idx];
		readDebugfsFile();
	});

	const readDebugfsFile = async () => {
		if (!curDbgDev || !curDbgFile)
			return false;

		const path = '/sys/kernel/debug/airoha-xpon-' + curDbgDev + '/' + curDbgFile;

		try {
			const txt = await fs.read(path);

			if (txt == null)
				return false;

			dbgPre.textContent = String(txt) || t('No data');

			return true;
		}
		catch (e) {
			return false;
		}
	};

	const probeAndReadDebugfs = async () => {
		if (!curDbgDev) {
			dbgCard.hidden = true;

			return;
		}

		const ok = await readDebugfsFile();

		if (ok) {
			dbgCard.hidden = false;

			return;
		}

		/* Probe 'line' as fallback if current sub-tab isn't exposed on this mode/kernel */
		if (curDbgFile !== 'line') {
			try {
				const probe = await fs.read('/sys/kernel/debug/airoha-xpon-' + curDbgDev + '/line');

				if (probe != null) {
					dbgCard.hidden = false;
					dbgPre.textContent = t('Not available');

					return;
				}
			}
			catch (e) {}
		}

		dbgCard.hidden = true;
	};

	const dbgCard = card('Kernel DebugFS Inspector', 'cmd', [
		E('div', { 'class': 'wbp-row' }, [
			dbgDevSel,
			dbgRadio,
			E('span', { 'style': 'flex:1' }),
			wb.btn({ icon: 'reload', text: t('Refresh'), cls: 'flat', click: readDebugfsFile }),
			wb.btn({ icon: 'copy', text: t('Copy'), cls: 'flat', click: () => { wb.copyText(dbgPre.textContent); ctx.event(t('Copied to clipboard'), 'ok', null, 1800); } }),
			wb.btn({ icon: 'down', text: t('Download'), cls: 'flat', click: () => wb.downloadText('airoha-xpon-' + curDbgDev + '-' + curDbgFile + '.txt', dbgPre.textContent) })
		]),
		dbgPre
	]);

	dbgCard.hidden = true;

	const loadDebugStatus = async () => {
		const [ ponCfg, dbgCfg, stRes ] = await Promise.all([
			uciRead('pon'),
			uciRead('airoha-pon-debug'),
			execRaw(PON_DEBUG, [ 'status' ]).catch(() => ({ code: -1, stdout: '' }))
		]);

		const lines = ponSections(ponCfg, 'xpon');

		debugDevices = lines.map((l) => l.device).filter(Boolean);
		capIfacesEl.textContent = lines.map((l) => l.device || l['.name']).join(', ') || '-';
		dbgSwitch.set(dbgCfg?.capture?.enabled === '1');

		let bytes = null;

		if (stRes.code === 0 && stRes.stdout) {
			const m = /^capture_bytes=(\d+)/m.exec(stRes.stdout);

			if (m) bytes = Number(m[1]);
		}

		capBytesBadge.replaceChildren(
			badge(bytes != null ? fmtStorageSize(bytes) : '—', bytes > 0 ? 'info' : 'muted')
		);

		if (debugDevices.length) {
			if (!curDbgDev || !debugDevices.includes(curDbgDev))
				curDbgDev = debugDevices[0];
			dbgDevSel.setItems(debugDevices.map((d) => ({ value: d, text: d })), curDbgDev);
			dbgDevSel.hidden = debugDevices.length <= 1;
			probeAndReadDebugfs();
		}
		else {
			dbgCard.hidden = true;
		}
	};

	const saveBtn = wb.btn({ icon: 'check', icls: 's12 white', text: t('Save & Apply'), cls: 'accent', click: saveDebug });
	const bar = toolbar([
		saveBtn,
		{ icon: 'reload', text: 'Reload', click: loadDebugStatus },
		'>',
		origPageBtn('admin/network/pon/diagnostics', ctx)
	]);

	body.replaceChildren(E('div', { 'class': 'wbp-pane' }, [
		bar,
		E('div', { 'class': 'wbp-scroll' }, [
			E('div', { 'class': 'wbp-cols2' }, [ capCard, opsCard ]),
			dbgCard
		])
	]));

	loadDebugStatus();

	return { refresh: loadDebugStatus };
}

/* ============================================================================
 * Window 1 Definition: @ponwrt-pon
 * ========================================================================== */

function ponDef() {
	return {
		id: 'ponwrt-pon',
		title: 'PON',
		icon: 'fiber',
		width: 900, height: 600, minW: 640, minH: 420,
		custom: true,
		pages: {
			'admin/network/pon': 'status',
			'admin/network/pon/status': 'status',
			'admin/network/pon/config': 'config',
			'admin/network/pon/hardware': 'hardware',
			'admin/network/pon/diagnostics': 'diagnostics'
		},
		tabs: [
			{ id: 'status', title: 'Status & Optical', render: renderPonStatusTab },
			{ id: 'datapath', title: 'Datapath & Events', render: renderPonDatapathTab },
			{ id: 'config', title: 'Configuration', render: renderPonConfigTab },
			{ id: 'hardware', title: 'Hardware Identity', need: () => nat.hasPage('admin/network/pon/hardware'), render: renderPonHardwareTab },
			{ id: 'diagnostics', title: 'Diagnostics', need: () => nat.hasPage('admin/network/pon/diagnostics'), render: renderPonDiagnosticsTab }
		]
	};
}

/* ============================================================================
 * Window 2: @ponwrt-iptv (IPTV Bridge)
 * ========================================================================== */

function iptvDef() {
	return {
		id: 'ponwrt-iptv',
		title: 'IPTV',
		icon: 'iptv',
		width: 660, height: 480, minW: 480, minH: 360,
		custom: true,
		pages: { 'admin/network/iptv': '' },
		render(body, ctx) {
			let saving = false, lanPortOpts = [], uplinkOpts = [ 'pon0' ];

			const errBanner = E('div', { 'class': 'wbp-banner err', 'hidden': true });
			const bridgeStrip = E('div', { 'class': 'wbp-strip' });

			const iptvForm = makeForm([
				{ id: 'enabled', label: 'Enable IPTV Bridge', type: 'switch', def: false },
				{
					id: 'lan_port', label: 'IPTV LAN Port', type: 'combo',
					items: () => lanPortOpts.map((n) => ({ value: n, text: n, rawText: true })),
					hint: 'LAN port detach hint',
					show: (v) => !!v.enabled,
					valid: (v, all) => all.enabled ? valIfname(v, true) : null
				},
				{
					id: 'uplink', label: 'Uplink Device', type: 'combo', custom: true, def: 'pon0',
					items: () => uplinkOpts.map((n) => ({ value: n, text: n, rawText: true })),
					hint: 'Uplink hint',
					show: (v) => !!v.enabled,
					valid: (v, all) => {
						if (!all.enabled) return null;
						const e = valIfname(v, true);

						if (e) return e;

						return v === all.lan_port ? t('Err same dev') : null;
					}
				},
				{
					id: 'service_vlan', label: 'Service VLAN', placeholder: '43',
					hint: 'Service VLAN hint',
					show: (v) => !!v.enabled,
					valid: (v, all) => all.enabled ? valIntRange(v, 1, 4094, true) : null
				},
				{
					id: 'multicast_vlan', label: 'Multicast VLAN', placeholder: '40',
					hint: 'Multicast VLAN hint',
					show: (v) => !!v.enabled,
					valid: (v, all) => {
						if (!all.enabled || !v) return null;
						const e = valIntRange(v, 1, 4094, false);

						if (e) return e;

						return String(v) === String(all.service_vlan) ? t('Err same mcast') : null;
					}
				},
				{
					id: 'igmp_vlan', label: 'IGMP Upstream VLAN', placeholder: 'Same as multicast traffic',
					hint: 'IGMP VLAN hint',
					show: (v) => !!v.enabled,
					valid: (v, all) => (all.enabled && v) ? valIntRange(v, 1, 4094, false) : null
				}
			], {});

			const renderBridgeStatus = (devstat, netCfg) => {
				const items = [];
				const br = devstat?.['br-iptv'];
				const brUci = netCfg?.luci_iptv_bridge;
				const svc = devstat?.['ct-iptv-svc'];
				const mc = devstat?.['ct-iptv-mc'];
				const igmp = devstat?.['ct-iptv-igmp'];

				const mkDevBadge = (name, dev, vid) => {
					const up = !!(dev && (dev.up || dev.carrier));
					const lbl = name + (vid ? ' (VID ' + vid + ')' : '') + ': ' + t(dev ? (up ? 'Up' : 'Down') : 'Inactive');

					return E('span', { 'class': 'wbp-strip-it' }, [
						badge(lbl, dev ? (up ? 'ok' : 'warn') : 'muted')
					]);
				};

				const brPorts = Array.isArray(br?.['bridge-members'])
					? br['bridge-members']
					: data.list(brUci?.ports);

				items.push(E('span', { 'class': 'wbp-strip-it' }, [
					E('span', { 'class': 'k' }, [ t('IPTV Bridge Status') + ':' ]),
					badge('br-iptv: ' + t(br ? (br.up ? 'Up' : 'Down') : 'Inactive'), br ? (br.up ? 'ok' : 'warn') : 'muted')
				]));

				if (brPorts.length)
					items.push(E('span', { 'class': 'wbp-strip-it' }, [ E('span', { 'class': 'v' }, [ '[' + brPorts.join(', ') + ']' ]) ]));

				items.push(mkDevBadge('ct-iptv-svc', svc, netCfg?.luci_iptv_service_vlan?.vid));

				if (mc || netCfg?.luci_iptv_multicast_vlan)
					items.push(mkDevBadge('ct-iptv-mc', mc, netCfg?.luci_iptv_multicast_vlan?.vid));

				if (igmp || netCfg?.luci_iptv_igmp_vlan)
					items.push(mkDevBadge('ct-iptv-igmp', igmp, netCfg?.luci_iptv_igmp_vlan?.vid));

				bridgeStrip.replaceChildren(...items);
			};

			const loadAll = async () => {
				errBanner.hidden = true;
				try {
					const [ iptvCfg, netCfg, devstat ] = await Promise.all([
						uciRead('iptv'),
						uciRead('network'),
						data.ubus.devstat().catch(() => ({}))
					]);

					const sec = iptvCfg.config || Object.values(iptvCfg).find((s) => s['.type'] === 'iptv') || {};
					const currentPort = sec.lan_port || '';
					const devNames = Object.keys(devstat || {});

					lanPortOpts = devNames.filter((n) => /^lan[0-9]+$/.test(n)).sort();
					if (currentPort && !lanPortOpts.includes(currentPort))
						lanPortOpts.push(currentPort);

					const upSet = new Set([ 'pon0' ]);

					devNames.filter((n) => /^(pon|wan|eth)\d*$/i.test(n)).sort().forEach((n) => upSet.add(n));
					if (sec.uplink)
						upSet.add(sec.uplink);
					uplinkOpts = Array.from(upSet);

					iptvForm.set({
						enabled: sec.enabled === '1',
						lan_port: currentPort || lanPortOpts[0] || '',
						uplink: sec.uplink || 'pon0',
						service_vlan: sec.service_vlan || '',
						multicast_vlan: sec.multicast_vlan || '',
						igmp_vlan: sec.igmp_vlan || ''
					}, true);

					renderBridgeStatus(devstat, netCfg);
				}
				catch (e) {
					errBanner.hidden = false;
					errBanner.replaceChildren(wb.icon('excl', 's12'), E('span', { 'class': 'tx' }, [ cleanErr(e) ]));
				}
			};

			const saveIptv = async () => {
				if (saving) return;

				if (!iptvForm.validate())
					return;

				const v = iptvForm.get();

				saving = true;
				saveBtn.disabled = true;

				try {
					const curCfg = await uciRead('iptv');
					const payload = v.enabled ? {
						enabled: '1',
						lan_port: v.lan_port,
						uplink: v.uplink || 'pon0',
						service_vlan: v.service_vlan,
						multicast_vlan: v.multicast_vlan || null,
						igmp_vlan: v.igmp_vlan || null
					} : {
						enabled: '0'
					};

					await data.commit('change: IPTV', (tx) => {
						if (curCfg.config)
							tx.set('iptv', 'config', payload);
						else
							tx.add('iptv', 'iptv', 'config', payload);
					});

					ctx.event(t('Saved and applied'), 'ok', null, 2500);
					await loadAll();
				}
				catch (e) {
					ctx.event(t('Action failed') + ': ' + cleanErr(e), 'bad');
				}
				finally {
					saving = false;
					saveBtn.disabled = false;
				}
			};

			const saveBtn = wb.btn({ icon: 'check', icls: 's12 white', text: t('Save & Apply'), cls: 'accent', click: saveIptv });
			const bar = toolbar([
				saveBtn,
				{ icon: 'reload', text: 'Reload', click: loadAll },
				{ icon: 'reset', text: 'Reset Changes', click: () => iptvForm.reset() },
				'>',
				origPageBtn('admin/network/iptv', ctx)
			]);

			const cfgCard = card('IPTV Configuration', 'iptv', [
				E('div', { 'class': 'wbp-banner info' }, [
					wb.icon('info', 's12'),
					E('span', { 'class': 'tx' }, [ t('IPTV description') ])
				]),
				iptvForm.el
			]);

			body.replaceChildren(E('div', { 'class': 'wbp-pane' }, [
				bar,
				bridgeStrip,
				E('div', { 'class': 'wbp-scroll' }, [ errBanner, cfgCard ])
			]));

			loadAll();

			return { refresh: loadAll, show: loadAll };
		}
	};
}

/* ============================================================================
 * Canonical Addon Registration (Idempotent)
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

		nat.define(ponDef(), iptvDef());

		pages.registerPlace?.({
			'admin/network/pon': 25,
			'admin/network/pon/status': 25,
			'admin/network/pon/config': 25,
			'admin/network/pon/hardware': 25,
			'admin/network/pon/diagnostics': 25,
			'admin/network/iptv': 48
		});

		pages.registerIcons?.([
			[ /^admin\/network\/pon(\/|$)/, 'fiber' ],
			[ /^admin\/network\/iptv(\/|$)/, 'iptv' ]
		]);

		pages.registerMenu?.([
			[ 25, 'ponwrt-pon' ],
			[ 48, 'ponwrt-iptv' ]
		]);
	}
});
