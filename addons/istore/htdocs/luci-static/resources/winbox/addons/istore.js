'use strict';
'require baseclass';
'require ui';
'require fs';
'require uci';
'require winbox.wb as wbm';
'require winbox.data as dm';
'require winbox.table as tbl';
'require winbox.native as nm';
'require winbox.pages as pm';
'require winbox.icons as icm';

/*
 * Native WinBox 4 / Legacy iStore (iStoreOS App Store) addon.
 * Zero Vue <iframe>: speaks directly to LuCI /cgi-bin/luci/admin/store/*,
 * Taskd /cgi-bin/luci/admin/system/tasks/*, and https://istore.istoreos.com/api/store/*.
 */

const wb = wbm.api;
const data = dm.api;
const nat = nm.api;
const pages = pm.api || pm;
const icons = icm.api || icm;
const fmt = data.fmt;

const REMOTE_BASE = 'https://istore.istoreos.com';
const ICON_CDN = 'https://istore.linkease.com.cdn.koolcenter.com';
const DEFAULT_TAGS = [
	'ai', 'dev', 'download', 'system', 'docker', 'monitor',
	'networking', 'service', 'tool', 'nas', 'net', 'multimedia'
];

/* -------------------------------------------------------------------- i18n */

const I18N = {
	'en': {
		'iStore': 'iStore',
		'Installed': 'Installed',
		'All Apps': 'All Apps',
		'Manual Install': 'Manual Install',
		'Maintenance': 'Maintenance',
		'Status': 'Status',
		'Name': 'Name',
		'Version': 'Version',
		'Available': 'Available',
		'Author': 'Author',
		'Tags': 'Tags',
		'Description': 'Description',
		'All': 'All',
		'Upgradable': 'Upgradable',
		'Not Installed': 'Not Installed',
		'All Tags': 'All Tags',
		'All Status': 'All Status',
		'Sort: Default': 'Sort: Default',
		'Sort: Name': 'Sort: Name',
		'Sort: Popular': 'Sort: Popular',
		'Sort: Updated': 'Sort: Updated',
		'Install': 'Install',
		'Upgrade': 'Upgrade',
		'Reinstall': 'Reinstall',
		'Remove': 'Remove',
		'Open': 'Open',
		'Details': 'Details',
		'Update Index': 'Update Index',
		'Refresh': 'Refresh',
		'Task Log': 'Task Log',
		'Retry': 'Retry',
		'Close': 'Close',
		'Cancel': 'Cancel',
		'Copy': 'Copy',
		'Clear': 'Clear',
		'Save': 'Save',
		'OK': 'OK',
		'Loading...': 'Loading...',
		'No installed apps': 'No installed apps',
		'No apps available': 'No apps available',
		'No run records': 'No run records',
		'Remote catalog unreachable': 'Remote iStore catalog is unreachable (offline or WAN unavailable). Installed apps, Manual Install, and Maintenance remain fully functional locally.',
		'App Details': 'App Details',
		'Package': 'Package',
		'Installed Version': 'Installed Version',
		'Latest Version': 'Latest Version',
		'Dependencies': 'Dependencies',
		'LuCI Entry': 'LuCI Entry',
		'Tutorial': 'Tutorial',
		'Website': 'Website',
		'Links': 'Links',
		'Install App': 'Install App',
		'Auto-Configure': 'Auto-Configure',
		'Run auto-configuration after install': 'Run auto-configuration after install',
		'Data Path': 'Data Path',
		'Enable / Auto-start': 'Enable / Auto-start',
		'Start service automatically after install': 'Start service automatically after install',
		'Select mounted volume...': 'Select mounted volume...',
		'Remove App': 'Remove App',
		'Confirm remove app': 'Are you sure you want to remove "%s"?',
		'Confirm remove apps': 'Are you sure you want to remove %d selected apps?',
		'Upload & Install Package': 'Upload & Install Package',
		'Drop package hint': 'Drag and drop a .run, .ipk, or .apk package here, or click "Select File" to upload and install.',
		'Select File': 'Select File',
		'Upload & Install': 'Upload & Install',
		'Uploading...': 'Uploading...',
		'Unsupported file type': 'Please select a .run, .ipk, or .apk file.',
		'Run Records': 'Run Records',
		'ID': 'ID',
		'Time': 'Time',
		'Undo / Uninstall': 'Undo / Uninstall',
		'Delete Record': 'Delete Record',
		'Confirm undo record': 'Run undo / uninstall for record "%s"?',
		'Confirm delete record': 'Delete run record "%s"?',
		'iStore Status & Self-Upgrade': 'iStore Status & Self-Upgrade',
		'iStore Version': 'iStore Version',
		'Architecture': 'Architecture',
		'Device ID': 'Device ID',
		'Upgrade Status': 'Upgrade Status',
		'Not checked': 'Not checked',
		'Up to date': 'Up to date',
		'Update available': 'Update available',
		'Check Update': 'Check Update',
		'Upgrade iStore': 'Upgrade iStore',
		'Confirm self upgrade': 'Upgrade iStore itself now?',
		'Preferences': 'Preferences',
		'Hide Docker Apps': 'Hide Docker Apps',
		'Hide Docker Apps desc': 'Hide Docker-based apps from the All Apps catalog',
		'Ignore Architecture Check': 'Ignore Architecture Check',
		'Ignore Architecture Check desc': 'Allow installing packages without matching CPU architecture',
		'Prefer IPv4': 'Prefer IPv4',
		'Prefer IPv4 desc': 'Prefer IPv4 connections when downloading packages',
		'Preference updated': 'Preference updated',
		'Backup & Restore': 'Backup & Restore',
		'Light Backup & Download': 'Light Backup & Download',
		'Download Last Backup': 'Download Last Backup',
		'Light Restore (.tar.gz)': 'Light Restore (.tar.gz)',
		'Confirm light restore': 'Restore iStore configuration from "%s"?',
		'Local Backup Directory': 'Local Backup Directory',
		'Save Path': 'Save Path',
		'Path saved': 'Backup directory saved',
		'Backup iStore': 'Backup iStore',
		'Available Backups': 'Available Backups',
		'Restore iStore': 'Restore iStore',
		'No backups found': 'No backups found',
		'Confirm local backup': 'Create a local iStore backup in the configured directory?',
		'Confirm local restore': 'Restore iStore from backup "%s"?',
		'Backup feature unsupported': 'Some backup features are not supported on this device.',
		'Docker Data Directory Migration': 'Docker Data Directory Migration',
		'Current Status': 'Current Status',
		'Check Status': 'Check Status',
		'Target Directory': 'Target Directory',
		'Mounted Devices': 'Mounted Devices',
		'Check Path': 'Check Path',
		'Migrate Docker': 'Migrate Docker',
		'Path valid for migration': 'Target path is valid for migration.',
		'Confirm docker migrate': 'Migrate Docker data directory to "%s"? Running containers will be temporarily stopped during migration.',
		'Enter target path': 'Please enter a target directory path.',
		'Running...': 'Running...',
		'Completed': 'Completed',
		'Failed': 'Failed',
		'Exit code: %d': 'Exit code: %d',
		'Stop Task': 'Stop Task',
		'Stop task sent': 'Stop signal sent to task',
		'Copy Log': 'Copy Log',
		'No active task': 'No task is currently running.',
		'Task already running': 'Another iStore task is already running. Showing live task log.',
		'Reload': 'Reload',
		'Tag:ai': 'AI',
		'Tag:dev': 'Development',
		'Tag:download': 'Download',
		'Tag:system': 'System',
		'Tag:docker': 'Docker',
		'Tag:monitor': 'Monitor',
		'Tag:networking': 'Networking',
		'Tag:service': 'Service',
		'Tag:tool': 'Tools',
		'Tag:nas': 'NAS',
		'Tag:net': 'Network',
		'Tag:multimedia': 'Multimedia',
		'Summary installed': '%d installed, %d upgradable',
		'Summary catalog': '%d apps (%d installed, %d upgradable)',
		'Offline mode': 'Offline mode',
		'Waiting for task output...': 'Waiting for task output...',
		'Copied to clipboard': 'Copied to clipboard',
		'Action failed': 'Action failed'
	},
	'zh-CN': {
		'iStore': 'iStore 商店',
		'Installed': '已安装',
		'All Apps': '全部软件',
		'Manual Install': '手动安装',
		'Maintenance': '系统维护',
		'Status': '状态',
		'Name': '名称',
		'Version': '版本',
		'Available': '可更新版本',
		'Author': '作者',
		'Tags': '分类',
		'Description': '描述',
		'All': '全部',
		'Upgradable': '可更新',
		'Not Installed': '未安装',
		'All Tags': '全部分类',
		'All Status': '全部状态',
		'Sort: Default': '排序：默认',
		'Sort: Name': '排序：名称',
		'Sort: Popular': '排序：热门',
		'Sort: Updated': '排序：最新更新',
		'Install': '安装',
		'Upgrade': '更新',
		'Reinstall': '重新安装',
		'Remove': '卸载',
		'Open': '打开',
		'Details': '详情',
		'Update Index': '更新索引',
		'Refresh': '刷新',
		'Task Log': '任务日志',
		'Retry': '重试',
		'Close': '关闭',
		'Cancel': '取消',
		'Copy': '复制',
		'Clear': '清除',
		'Save': '保存',
		'OK': '确定',
		'Loading...': '加载中...',
		'No installed apps': '暂无已安装软件',
		'No apps available': '暂无可用软件',
		'No run records': '暂无手动安装记录',
		'Remote catalog unreachable': '无法连接远程 iStore 目录（离线或外网不可达）。“已安装”、“手动安装”与“系统维护”仍可在本地完整使用。',
		'App Details': '应用详情',
		'Package': '软件包名',
		'Installed Version': '已安装版本',
		'Latest Version': '最新版本',
		'Dependencies': '依赖项',
		'LuCI Entry': 'LuCI 入口',
		'Tutorial': '教程',
		'Website': '官网',
		'Links': '相关链接',
		'Install App': '安装应用',
		'Auto-Configure': '自动配置',
		'Run auto-configuration after install': '安装后执行自动配置',
		'Data Path': '数据路径',
		'Enable / Auto-start': '启用 / 开机自启',
		'Start service automatically after install': '安装后自动启用并启动服务',
		'Select mounted volume...': '选择已挂载存储卷...',
		'Remove App': '卸载应用',
		'Confirm remove app': '确定要卸载“%s”吗？',
		'Confirm remove apps': '确定要卸载选中的 %d 个应用吗？',
		'Upload & Install Package': '上传并安装软件包',
		'Drop package hint': '将 .run、.ipk 或 .apk 安装包拖拽到此处，或点击“选择文件”上传安装。',
		'Select File': '选择文件',
		'Upload & Install': '上传并安装',
		'Uploading...': '正在上传...',
		'Unsupported file type': '请选择 .run、.ipk 或 .apk 文件。',
		'Run Records': '手动安装记录',
		'ID': '编号',
		'Time': '时间',
		'Undo / Uninstall': '撤销 / 卸载',
		'Delete Record': '删除记录',
		'Confirm undo record': '确定要对记录“%s”执行撤销/卸载操作吗？',
		'Confirm delete record': '确定要删除记录“%s”吗？',
		'iStore Status & Self-Upgrade': 'iStore 状态与自身更新',
		'iStore Version': 'iStore 版本',
		'Architecture': '系统架构',
		'Device ID': '设备标识',
		'Upgrade Status': '更新状态',
		'Not checked': '尚未检查',
		'Up to date': '已是最新',
		'Update available': '发现新版本',
		'Check Update': '检查更新',
		'Upgrade iStore': '更新 iStore',
		'Confirm self upgrade': '确定现在升级 iStore 自身吗？',
		'Preferences': '偏好设置',
		'Hide Docker Apps': '隐藏 Docker 应用',
		'Hide Docker Apps desc': '在全部软件目录中隐藏基于 Docker 的应用',
		'Ignore Architecture Check': '忽略架构检查',
		'Ignore Architecture Check desc': '允许安装不匹配当前 CPU 架构的软件包',
		'Prefer IPv4': '优先使用 IPv4',
		'Prefer IPv4 desc': '下载软件包时优先使用 IPv4 网络',
		'Preference updated': '设置已更新',
		'Backup & Restore': '备份与恢复',
		'Light Backup & Download': '轻量备份并下载',
		'Download Last Backup': '下载上次备份',
		'Light Restore (.tar.gz)': '轻量恢复 (.tar.gz)',
		'Confirm light restore': '确定从“%s”恢复 iStore 配置吗？',
		'Local Backup Directory': '本地备份目录',
		'Save Path': '保存路径',
		'Path saved': '备份目录已保存',
		'Backup iStore': '备份 iStore',
		'Available Backups': '可用备份文件',
		'Restore iStore': '恢复 iStore',
		'No backups found': '未找到备份文件',
		'Confirm local backup': '确定在已配置目录中创建本地 iStore 备份吗？',
		'Confirm local restore': '确定从备份“%s”恢复 iStore 吗？',
		'Backup feature unsupported': '当前设备不支持部分备份功能。',
		'Docker Data Directory Migration': 'Docker 数据目录迁移',
		'Current Status': '当前状态',
		'Check Status': '检查状态',
		'Target Directory': '目标目录',
		'Mounted Devices': '已挂载磁盘',
		'Check Path': '检查路径',
		'Migrate Docker': '迁移 Docker',
		'Path valid for migration': '目标路径校验通过，可以迁移。',
		'Confirm docker migrate': '确定将 Docker 数据目录迁移到“%s”吗？迁移期间运行中的容器将会暂时停止。',
		'Enter target path': '请输入目标目录路径。',
		'Running...': '运行中...',
		'Completed': '已完成',
		'Failed': '失败',
		'Exit code: %d': '退出码：%d',
		'Stop Task': '停止任务',
		'Stop task sent': '已发送停止任务信号',
		'Copy Log': '复制日志',
		'No active task': '当前没有正在运行的任务。',
		'Task already running': '已有 iStore 任务正在运行，正在显示实时日志。',
		'Reload': '重新加载',
		'Tag:ai': 'AI 智能',
		'Tag:dev': '开发工具',
		'Tag:download': '下载工具',
		'Tag:system': '系统工具',
		'Tag:docker': 'Docker',
		'Tag:monitor': '监控',
		'Tag:networking': '网络服务',
		'Tag:service': '服务',
		'Tag:tool': '实用工具',
		'Tag:nas': 'NAS 存储',
		'Tag:net': '网络',
		'Tag:multimedia': '多媒体',
		'Summary installed': '已安装 %d 个，可更新 %d 个',
		'Summary catalog': '共 %d 个应用（已安装 %d，可更新 %d）',
		'Offline mode': '离线模式',
		'Waiting for task output...': '等待任务输出...',
		'Copied to clipboard': '已复制到剪贴板',
		'Action failed': '操作失败'
	},
	'zh-TW': {
		'iStore': 'iStore 商店',
		'Installed': '已安裝',
		'All Apps': '全部軟體',
		'Manual Install': '手動安裝',
		'Maintenance': '系統維護',
		'Status': '狀態',
		'Name': '名稱',
		'Version': '版本',
		'Available': '可更新版本',
		'Author': '作者',
		'Tags': '分類',
		'Description': '說明',
		'All': '全部',
		'Upgradable': '可更新',
		'Not Installed': '未安裝',
		'All Tags': '全部分類',
		'All Status': '全部狀態',
		'Sort: Default': '排序：預設',
		'Sort: Name': '排序：名稱',
		'Sort: Popular': '排序：熱門',
		'Sort: Updated': '排序：最新更新',
		'Install': '安裝',
		'Upgrade': '更新',
		'Reinstall': '重新安裝',
		'Remove': '解除安裝',
		'Open': '開啟',
		'Details': '詳情',
		'Update Index': '更新索引',
		'Refresh': '重新整理',
		'Task Log': '任務日誌',
		'Retry': '重試',
		'Close': '關閉',
		'Cancel': '取消',
		'Copy': '複製',
		'Clear': '清除',
		'Save': '儲存',
		'OK': '確定',
		'Loading...': '載入中...',
		'No installed apps': '尚無已安裝軟體',
		'No apps available': '尚無可用軟體',
		'No run records': '尚無手動安裝紀錄',
		'Remote catalog unreachable': '無法連線至遠端 iStore 目錄（離線或外網不可達）。「已安裝」、「手動安裝」與「系統維護」仍可於本機完整使用。',
		'App Details': '應用程式詳情',
		'Package': '套件名稱',
		'Installed Version': '已安裝版本',
		'Latest Version': '最新版本',
		'Dependencies': '相依項目',
		'LuCI Entry': 'LuCI 入口',
		'Tutorial': '教學',
		'Website': '網站',
		'Links': '相關連結',
		'Install App': '安裝應用程式',
		'Auto-Configure': '自動設定',
		'Run auto-configuration after install': '安裝後執行自動設定',
		'Data Path': '資料路徑',
		'Enable / Auto-start': '啟用 / 開機自啟',
		'Start service automatically after install': '安裝後自動啟用並啟動服務',
		'Select mounted volume...': '選擇已掛載磁碟區...',
		'Remove App': '解除安裝應用程式',
		'Confirm remove app': '確定要解除安裝「%s」嗎？',
		'Confirm remove apps': '確定要解除安裝選取的 %d 個應用程式嗎？',
		'Upload & Install Package': '上傳並安裝套件',
		'Drop package hint': '將 .run、.ipk 或 .apk 安裝檔拖曳至此，或點擊「選擇檔案」上傳安裝。',
		'Select File': '選擇檔案',
		'Upload & Install': '上傳並安裝',
		'Uploading...': '上傳中...',
		'Unsupported file type': '請選擇 .run、.ipk 或 .apk 檔案。',
		'Run Records': '手動安裝紀錄',
		'ID': '編號',
		'Time': '時間',
		'Undo / Uninstall': '復原 / 解除安裝',
		'Delete Record': '刪除紀錄',
		'Confirm undo record': '確定要對紀錄「%s」執行復原／解除安裝嗎？',
		'Confirm delete record': '確定要刪除紀錄「%s」嗎？',
		'iStore Status & Self-Upgrade': 'iStore 狀態與自身更新',
		'iStore Version': 'iStore 版本',
		'Architecture': '系統架構',
		'Device ID': '裝置識別碼',
		'Upgrade Status': '更新狀態',
		'Not checked': '尚未檢查',
		'Up to date': '已是最新',
		'Update available': '有新版本可用',
		'Check Update': '檢查更新',
		'Upgrade iStore': '更新 iStore',
		'Confirm self upgrade': '確定立即升級 iStore 自身嗎？',
		'Preferences': '偏好設定',
		'Hide Docker Apps': '隱藏 Docker 應用',
		'Hide Docker Apps desc': '在全部軟體目錄中隱藏基於 Docker 的應用程式',
		'Ignore Architecture Check': '忽略架構檢查',
		'Ignore Architecture Check desc': '允許安裝不符目前 CPU 架構的套件',
		'Prefer IPv4': '優先使用 IPv4',
		'Prefer IPv4 desc': '下載套件時優先使用 IPv4 連線',
		'Preference updated': '設定已更新',
		'Backup & Restore': '備份與還原',
		'Light Backup & Download': '輕量備份並下載',
		'Download Last Backup': '下載上次備份',
		'Light Restore (.tar.gz)': '輕量還原 (.tar.gz)',
		'Confirm light restore': '確定從「%s」還原 iStore 設定嗎？',
		'Local Backup Directory': '本機備份目錄',
		'Save Path': '儲存路徑',
		'Path saved': '備份目錄已儲存',
		'Backup iStore': '備份 iStore',
		'Available Backups': '可用備份檔案',
		'Restore iStore': '還原 iStore',
		'No backups found': '找不到備份檔案',
		'Confirm local backup': '確定在已設定目錄建立本機 iStore 備份嗎？',
		'Confirm local restore': '確定從備份「%s」還原 iStore 嗎？',
		'Backup feature unsupported': '此裝置不支援部分備份功能。',
		'Docker Data Directory Migration': 'Docker 資料目錄遷移',
		'Current Status': '目前狀態',
		'Check Status': '檢查狀態',
		'Target Directory': '目標目錄',
		'Mounted Devices': '已掛載裝置',
		'Check Path': '檢查路徑',
		'Migrate Docker': '遷移 Docker',
		'Path valid for migration': '目標路徑檢查通過，可進行遷移。',
		'Confirm docker migrate': '確定將 Docker 資料目錄遷移至「%s」嗎？遷移期間執行中的容器將暫時停止。',
		'Enter target path': '請輸入目標目錄路徑。',
		'Running...': '執行中...',
		'Completed': '已完成',
		'Failed': '失敗',
		'Exit code: %d': '結束代碼：%d',
		'Stop Task': '停止任務',
		'Stop task sent': '已傳送停止任務訊號',
		'Copy Log': '複製日誌',
		'No active task': '目前沒有執行中的任務。',
		'Task already running': '已有 iStore 任務正在執行，正在顯示即時日誌。',
		'Reload': '重新載入',
		'Tag:ai': 'AI 智慧',
		'Tag:dev': '開發工具',
		'Tag:download': '下載工具',
		'Tag:system': '系統工具',
		'Tag:docker': 'Docker',
		'Tag:monitor': '監控',
		'Tag:networking': '網路服務',
		'Tag:service': '服務',
		'Tag:tool': '實用工具',
		'Tag:nas': 'NAS 儲存',
		'Tag:net': '網路',
		'Tag:multimedia': '多媒體',
		'Summary installed': '已安裝 %d 個，可更新 %d 個',
		'Summary catalog': '共 %d 個應用（已安裝 %d，可更新 %d）',
		'Offline mode': '離線模式',
		'Waiting for task output...': '等待任務輸出...',
		'Copied to clipboard': '已複製到剪貼簿',
		'Action failed': '操作失敗'
	},
	'fr': {
		'iStore': 'iStore',
		'Installed': 'Installées',
		'All Apps': 'Toutes les apps',
		'Manual Install': 'Installation manuelle',
		'Maintenance': 'Maintenance',
		'Status': 'État',
		'Name': 'Nom',
		'Version': 'Version',
		'Available': 'Disponible',
		'Author': 'Auteur',
		'Tags': 'Catégories',
		'Description': 'Description',
		'All': 'Toutes',
		'Upgradable': 'Mises à jour',
		'Not Installed': 'Non installées',
		'All Tags': 'Toutes catégories',
		'All Status': 'Tous les états',
		'Sort: Default': 'Tri : Défaut',
		'Sort: Name': 'Tri : Nom',
		'Sort: Popular': 'Tri : Populaire',
		'Sort: Updated': 'Tri : Récents',
		'Install': 'Installer',
		'Upgrade': 'Mettre à jour',
		'Reinstall': 'Réinstaller',
		'Remove': 'Supprimer',
		'Open': 'Ouvrir',
		'Details': 'Détails',
		'Update Index': 'Mettre à jour l’index',
		'Refresh': 'Actualiser',
		'Task Log': 'Journal',
		'Retry': 'Réessayer',
		'Close': 'Fermer',
		'Cancel': 'Annuler',
		'Copy': 'Copier',
		'Clear': 'Effacer',
		'Save': 'Enregistrer',
		'OK': 'OK',
		'Loading...': 'Chargement...',
		'No installed apps': 'Aucune application installée',
		'No apps available': 'Aucune application disponible',
		'No run records': 'Aucun historique d’installation',
		'Remote catalog unreachable': 'Le catalogue iStore distant est inaccessible (hors ligne ou WAN indisponible). Les onglets Installées, Installation manuelle et Maintenance restent pleinement fonctionnels.',
		'App Details': 'Détails de l’application',
		'Package': 'Paquet',
		'Installed Version': 'Version installée',
		'Latest Version': 'Dernière version',
		'Dependencies': 'Dépendances',
		'LuCI Entry': 'Entrée LuCI',
		'Tutorial': 'Tutoriel',
		'Website': 'Site web',
		'Links': 'Liens',
		'Install App': 'Installer l’application',
		'Auto-Configure': 'Configuration auto',
		'Run auto-configuration after install': 'Exécuter la configuration automatique après l’installation',
		'Data Path': 'Chemin des données',
		'Enable / Auto-start': 'Activer / Démarrage auto',
		'Start service automatically after install': 'Démarrer le service automatiquement après l’installation',
		'Select mounted volume...': 'Choisir un volume monté...',
		'Remove App': 'Supprimer l’application',
		'Confirm remove app': 'Voulez-vous vraiment supprimer « %s » ?',
		'Confirm remove apps': 'Voulez-vous vraiment supprimer les %d applications sélectionnées ?',
		'Upload & Install Package': 'Téléverser et installer un paquet',
		'Drop package hint': 'Glissez-déposez un fichier .run, .ipk ou .apk ici, ou cliquez sur « Sélectionner un fichier ».',
		'Select File': 'Sélectionner un fichier',
		'Upload & Install': 'Téléverser et installer',
		'Uploading...': 'Téléversement...',
		'Unsupported file type': 'Veuillez sélectionner un fichier .run, .ipk ou .apk.',
		'Run Records': 'Historique des installations',
		'ID': 'ID',
		'Time': 'Date',
		'Undo / Uninstall': 'Annuler / Désinstaller',
		'Delete Record': 'Supprimer l’entrée',
		'Confirm undo record': 'Annuler / désinstaller l’entrée « %s » ?',
		'Confirm delete record': 'Supprimer l’entrée d’historique « %s » ?',
		'iStore Status & Self-Upgrade': 'État iStore et mise à niveau',
		'iStore Version': 'Version iStore',
		'Architecture': 'Architecture',
		'Device ID': 'ID de l’appareil',
		'Upgrade Status': 'État des mises à jour',
		'Not checked': 'Non vérifié',
		'Up to date': 'À jour',
		'Update available': 'Mise à jour disponible',
		'Check Update': 'Vérifier',
		'Upgrade iStore': 'Mettre à jour iStore',
		'Confirm self upgrade': 'Mettre à jour iStore maintenant ?',
		'Preferences': 'Préférences',
		'Hide Docker Apps': 'Masquer les apps Docker',
		'Hide Docker Apps desc': 'Masquer les applications Docker dans le catalogue',
		'Ignore Architecture Check': 'Ignorer le contrôle d’architecture',
		'Ignore Architecture Check desc': 'Autoriser l’installation de paquets d’une autre architecture CPU',
		'Prefer IPv4': 'Préférer IPv4',
		'Prefer IPv4 desc': 'Privilégier les connexions IPv4 pour les téléchargements',
		'Preference updated': 'Préférence enregistrée',
		'Backup & Restore': 'Sauvegarde et restauration',
		'Light Backup & Download': 'Sauvegarde légère et téléchargement',
		'Download Last Backup': 'Télécharger la dernière sauvegarde',
		'Light Restore (.tar.gz)': 'Restauration légère (.tar.gz)',
		'Confirm light restore': 'Restaurer la configuration iStore depuis « %s » ?',
		'Local Backup Directory': 'Répertoire de sauvegarde locale',
		'Save Path': 'Enregistrer le chemin',
		'Path saved': 'Répertoire de sauvegarde enregistré',
		'Backup iStore': 'Sauvegarder iStore',
		'Available Backups': 'Sauvegardes disponibles',
		'Restore iStore': 'Restaurer iStore',
		'No backups found': 'Aucune sauvegarde trouvée',
		'Confirm local backup': 'Créer une sauvegarde locale d’iStore dans le répertoire configuré ?',
		'Confirm local restore': 'Restaurer iStore depuis « %s » ?',
		'Backup feature unsupported': 'Certaines fonctions de sauvegarde ne sont pas prises en charge sur cet appareil.',
		'Docker Data Directory Migration': 'Migration du répertoire Docker',
		'Current Status': 'État actuel',
		'Check Status': 'Vérifier l’état',
		'Target Directory': 'Répertoire cible',
		'Mounted Devices': 'Périphériques montés',
		'Check Path': 'Vérifier le chemin',
		'Migrate Docker': 'Migrer Docker',
		'Path valid for migration': 'Chemin cible valide pour la migration.',
		'Confirm docker migrate': 'Migrer le répertoire de données Docker vers « %s » ? Les conteneurs en cours seront arrêtés temporairement.',
		'Enter target path': 'Veuillez saisir un répertoire cible.',
		'Running...': 'En cours...',
		'Completed': 'Terminé',
		'Failed': 'Échec',
		'Exit code: %d': 'Code de sortie : %d',
		'Stop Task': 'Arrêter',
		'Stop task sent': 'Signal d’arrêt envoyé',
		'Copy Log': 'Copier le journal',
		'No active task': 'Aucune tâche en cours.',
		'Task already running': 'Une tâche iStore est déjà en cours. Affichage du journal en direct.',
		'Reload': 'Recharger',
		'Tag:ai': 'IA',
		'Tag:dev': 'Développement',
		'Tag:download': 'Téléchargement',
		'Tag:system': 'Système',
		'Tag:docker': 'Docker',
		'Tag:monitor': 'Surveillance',
		'Tag:networking': 'Réseau avancé',
		'Tag:service': 'Services',
		'Tag:tool': 'Outils',
		'Tag:nas': 'NAS',
		'Tag:net': 'Réseau',
		'Tag:multimedia': 'Multimédia',
		'Summary installed': '%d installées, %d à mettre à jour',
		'Summary catalog': '%d apps (%d installées, %d à mettre à jour)',
		'Offline mode': 'Mode hors ligne',
		'Waiting for task output...': 'En attente de la sortie...',
		'Copied to clipboard': 'Copié dans le presse-papiers',
		'Action failed': 'Échec de l’action'
	},
	'es': {
		'iStore': 'iStore',
		'Installed': 'Instaladas',
		'All Apps': 'Todas las apps',
		'Manual Install': 'Instalación manual',
		'Maintenance': 'Mantenimiento',
		'Status': 'Estado',
		'Name': 'Nombre',
		'Version': 'Versión',
		'Available': 'Disponible',
		'Author': 'Autor',
		'Tags': 'Categorías',
		'Description': 'Descripción',
		'All': 'Todas',
		'Upgradable': 'Actualizables',
		'Not Installed': 'No instaladas',
		'All Tags': 'Todas las categorías',
		'All Status': 'Todos los estados',
		'Sort: Default': 'Orden: Predeterminado',
		'Sort: Name': 'Orden: Nombre',
		'Sort: Popular': 'Orden: Popular',
		'Sort: Updated': 'Orden: Reciente',
		'Install': 'Instalar',
		'Upgrade': 'Actualizar',
		'Reinstall': 'Reinstalar',
		'Remove': 'Eliminar',
		'Open': 'Abrir',
		'Details': 'Detalles',
		'Update Index': 'Actualizar índice',
		'Refresh': 'Actualizar',
		'Task Log': 'Registro',
		'Retry': 'Reintentar',
		'Close': 'Cerrar',
		'Cancel': 'Cancelar',
		'Copy': 'Copiar',
		'Clear': 'Limpiar',
		'Save': 'Guardar',
		'OK': 'Aceptar',
		'Loading...': 'Cargando...',
		'No installed apps': 'No hay aplicaciones instaladas',
		'No apps available': 'No hay aplicaciones disponibles',
		'No run records': 'No hay registros de ejecución',
		'Remote catalog unreachable': 'El catálogo remoto de iStore no está disponible (sin conexión o sin WAN). Instaladas, Instalación manual y Mantenimiento siguen funcionando localmente.',
		'App Details': 'Detalles de la aplicación',
		'Package': 'Paquete',
		'Installed Version': 'Versión instalada',
		'Latest Version': 'Última versión',
		'Dependencies': 'Dependencias',
		'LuCI Entry': 'Entrada LuCI',
		'Tutorial': 'Tutorial',
		'Website': 'Sitio web',
		'Links': 'Enlaces',
		'Install App': 'Instalar aplicación',
		'Auto-Configure': 'Autoconfigurar',
		'Run auto-configuration after install': 'Ejecutar configuración automática tras instalar',
		'Data Path': 'Ruta de datos',
		'Enable / Auto-start': 'Habilitar / Inicio auto',
		'Start service automatically after install': 'Iniciar servicio automáticamente tras instalar',
		'Select mounted volume...': 'Seleccionar volumen montado...',
		'Remove App': 'Eliminar aplicación',
		'Confirm remove app': '¿Seguro que deseas eliminar "%s"?',
		'Confirm remove apps': '¿Seguro que deseas eliminar las %d aplicaciones seleccionadas?',
		'Upload & Install Package': 'Subir e instalar paquete',
		'Drop package hint': 'Arrastra y suelta un archivo .run, .ipk o .apk aquí, o haz clic en "Seleccionar archivo".',
		'Select File': 'Seleccionar archivo',
		'Upload & Install': 'Subir e instalar',
		'Uploading...': 'Subiendo...',
		'Unsupported file type': 'Selecciona un archivo .run, .ipk o .apk.',
		'Run Records': 'Registros de instalación',
		'ID': 'ID',
		'Time': 'Fecha',
		'Undo / Uninstall': 'Deshacer / Desinstalar',
		'Delete Record': 'Eliminar registro',
		'Confirm undo record': '¿Deshacer / desinstalar el registro "%s"?',
		'Confirm delete record': '¿Eliminar el registro "%s"?',
		'iStore Status & Self-Upgrade': 'Estado y autoactualización de iStore',
		'iStore Version': 'Versión de iStore',
		'Architecture': 'Arquitectura',
		'Device ID': 'ID del dispositivo',
		'Upgrade Status': 'Estado de actualización',
		'Not checked': 'Sin comprobar',
		'Up to date': 'Actualizado',
		'Update available': 'Actualización disponible',
		'Check Update': 'Comprobar',
		'Upgrade iStore': 'Actualizar iStore',
		'Confirm self upgrade': '¿Actualizar iStore ahora?',
		'Preferences': 'Preferencias',
		'Hide Docker Apps': 'Ocultar apps de Docker',
		'Hide Docker Apps desc': 'Ocultar aplicaciones basadas en Docker del catálogo',
		'Ignore Architecture Check': 'Ignorar comprobación de arquitectura',
		'Ignore Architecture Check desc': 'Permitir instalar paquetes sin coincidencia de arquitectura CPU',
		'Prefer IPv4': 'Preferir IPv4',
		'Prefer IPv4 desc': 'Preferir conexiones IPv4 al descargar paquetes',
		'Preference updated': 'Preferencia actualizada',
		'Backup & Restore': 'Copia de seguridad y restauración',
		'Light Backup & Download': 'Copia ligera y descarga',
		'Download Last Backup': 'Descargar última copia',
		'Light Restore (.tar.gz)': 'Restauración ligera (.tar.gz)',
		'Confirm light restore': '¿Restaurar la configuración de iStore desde "%s"?',
		'Local Backup Directory': 'Directorio de copia local',
		'Save Path': 'Guardar ruta',
		'Path saved': 'Directorio de copia guardado',
		'Backup iStore': 'Respaldar iStore',
		'Available Backups': 'Copias disponibles',
		'Restore iStore': 'Restaurar iStore',
		'No backups found': 'No se encontraron copias',
		'Confirm local backup': '¿Crear una copia de seguridad local de iStore?',
		'Confirm local restore': '¿Restaurar iStore desde la copia "%s"?',
		'Backup feature unsupported': 'Algunas funciones de copia no son compatibles en este dispositivo.',
		'Docker Data Directory Migration': 'Migración del directorio de Docker',
		'Current Status': 'Estado actual',
		'Check Status': 'Comprobar estado',
		'Target Directory': 'Directorio destino',
		'Mounted Devices': 'Dispositivos montados',
		'Check Path': 'Comprobar ruta',
		'Migrate Docker': 'Migrar Docker',
		'Path valid for migration': 'La ruta destino es válida para la migración.',
		'Confirm docker migrate': '¿Migrar los datos de Docker a "%s"? Los contenedores activos se detendrán temporalmente.',
		'Enter target path': 'Introduce una ruta de destino.',
		'Running...': 'En ejecución...',
		'Completed': 'Completado',
		'Failed': 'Error',
		'Exit code: %d': 'Código de salida: %d',
		'Stop Task': 'Detener tarea',
		'Stop task sent': 'Señal de detención enviada',
		'Copy Log': 'Copiar registro',
		'No active task': 'No hay ninguna tarea activa.',
		'Task already running': 'Ya hay una tarea de iStore en ejecución. Mostrando registro en vivo.',
		'Reload': 'Recargar',
		'Tag:ai': 'IA',
		'Tag:dev': 'Desarrollo',
		'Tag:download': 'Descargas',
		'Tag:system': 'Sistema',
		'Tag:docker': 'Docker',
		'Tag:monitor': 'Monitor',
		'Tag:networking': 'Redes',
		'Tag:service': 'Servicios',
		'Tag:tool': 'Herramientas',
		'Tag:nas': 'NAS',
		'Tag:net': 'Red',
		'Tag:multimedia': 'Multimedia',
		'Summary installed': '%d instaladas, %d actualizables',
		'Summary catalog': '%d apps (%d instaladas, %d actualizables)',
		'Offline mode': 'Modo sin conexión',
		'Waiting for task output...': 'Esperando salida de la tarea...',
		'Copied to clipboard': 'Copiado al portapapeles',
		'Action failed': 'Error en la acción'
	},
	'ru': {
		'iStore': 'iStore',
		'Installed': 'Установлено',
		'All Apps': 'Все приложения',
		'Manual Install': 'Ручная установка',
		'Maintenance': 'Обслуживание',
		'Status': 'Статус',
		'Name': 'Название',
		'Version': 'Версия',
		'Available': 'Доступно',
		'Author': 'Автор',
		'Tags': 'Категории',
		'Description': 'Описание',
		'All': 'Все',
		'Upgradable': 'Обновляемые',
		'Not Installed': 'Не установлены',
		'All Tags': 'Все категории',
		'All Status': 'Все статусы',
		'Sort: Default': 'Сортировка: По умолчанию',
		'Sort: Name': 'Сортировка: По имени',
		'Sort: Popular': 'Сортировка: Популярные',
		'Sort: Updated': 'Сортировка: Обновлённые',
		'Install': 'Установить',
		'Upgrade': 'Обновить',
		'Reinstall': 'Переустановить',
		'Remove': 'Удалить',
		'Open': 'Открыть',
		'Details': 'Подробнее',
		'Update Index': 'Обновить индекс',
		'Refresh': 'Обновить',
		'Task Log': 'Журнал задач',
		'Retry': 'Повторить',
		'Close': 'Закрыть',
		'Cancel': 'Отмена',
		'Copy': 'Копировать',
		'Clear': 'Очистить',
		'Save': 'Сохранить',
		'OK': 'OK',
		'Loading...': 'Загрузка...',
		'No installed apps': 'Нет установленных приложений',
		'No apps available': 'Нет доступных приложений',
		'No run records': 'Нет записей ручной установки',
		'Remote catalog unreachable': 'Удалённый каталог iStore недоступен (нет сети или WAN). Вкладки «Установлено», «Ручная установка» и «Обслуживание» продолжают работать локально.',
		'App Details': 'О приложении',
		'Package': 'Пакет',
		'Installed Version': 'Установленная версия',
		'Latest Version': 'Последняя версия',
		'Dependencies': 'Зависимости',
		'LuCI Entry': 'Раздел LuCI',
		'Tutorial': 'Инструкция',
		'Website': 'Сайт',
		'Links': 'Ссылки',
		'Install App': 'Установка приложения',
		'Auto-Configure': 'Автонастройка',
		'Run auto-configuration after install': 'Выполнить автонастройку после установки',
		'Data Path': 'Путь к данным',
		'Enable / Auto-start': 'Автозапуск',
		'Start service automatically after install': 'Автоматически запускать службу после установки',
		'Select mounted volume...': 'Выберите смонтированный том...',
		'Remove App': 'Удаление приложения',
		'Confirm remove app': 'Вы действительно хотите удалить «%s»?',
		'Confirm remove apps': 'Вы действительно хотите удалить выбранные приложения (%d)?',
		'Upload & Install Package': 'Загрузка и установка пакета',
		'Drop package hint': 'Перетащите файл .run, .ipk или .apk сюда или нажмите «Выбрать файл» для установки.',
		'Select File': 'Выбрать файл',
		'Upload & Install': 'Загрузить и установить',
		'Uploading...': 'Загрузка...',
		'Unsupported file type': 'Выберите файл .run, .ipk или .apk.',
		'Run Records': 'История установок',
		'ID': 'ID',
		'Time': 'Время',
		'Undo / Uninstall': 'Откатить / Удалить',
		'Delete Record': 'Удалить запись',
		'Confirm undo record': 'Выполнить откат / удаление для записи «%s»?',
		'Confirm delete record': 'Удалить запись «%s»?',
		'iStore Status & Self-Upgrade': 'Состояние и обновление iStore',
		'iStore Version': 'Версия iStore',
		'Architecture': 'Архитектура',
		'Device ID': 'ID устройства',
		'Upgrade Status': 'Статус обновления',
		'Not checked': 'Не проверялось',
		'Up to date': 'Актуально',
		'Update available': 'Доступно обновление',
		'Check Update': 'Проверить',
		'Upgrade iStore': 'Обновить iStore',
		'Confirm self upgrade': 'Обновить сам iStore сейчас?',
		'Preferences': 'Настройки',
		'Hide Docker Apps': 'Скрыть Docker-приложения',
		'Hide Docker Apps desc': 'Скрыть приложения на базе Docker в общем каталоге',
		'Ignore Architecture Check': 'Игнорировать проверку архитектуры',
		'Ignore Architecture Check desc': 'Разрешить установку пакетов без проверки архитектуры ЦП',
		'Prefer IPv4': 'Предпочитать IPv4',
		'Prefer IPv4 desc': 'Использовать IPv4 при загрузке пакетов',
		'Preference updated': 'Настройка сохранена',
		'Backup & Restore': 'Резервное копирование и восстановление',
		'Light Backup & Download': 'Лёгкая копия и загрузка',
		'Download Last Backup': 'Скачать последнюю копию',
		'Light Restore (.tar.gz)': 'Лёгкое восстановление (.tar.gz)',
		'Confirm light restore': 'Восстановить конфигурацию iStore из «%s»?',
		'Local Backup Directory': 'Каталог локальных копий',
		'Save Path': 'Сохранить путь',
		'Path saved': 'Каталог сохранён',
		'Backup iStore': 'Создать копию iStore',
		'Available Backups': 'Доступные копии',
		'Restore iStore': 'Восстановить iStore',
		'No backups found': 'Резервные копии не найдены',
		'Confirm local backup': 'Создать локальную резервную копию iStore в указанном каталоге?',
		'Confirm local restore': 'Восстановить iStore из резервной копии «%s»?',
		'Backup feature unsupported': 'Некоторые функции резервного копирования не поддерживаются на этом устройстве.',
		'Docker Data Directory Migration': 'Миграция каталога данных Docker',
		'Current Status': 'Текущее состояние',
		'Check Status': 'Проверить',
		'Target Directory': 'Целевой каталог',
		'Mounted Devices': 'Смонтированные диски',
		'Check Path': 'Проверить путь',
		'Migrate Docker': 'Перенести Docker',
		'Path valid for migration': 'Целевой путь подходит для миграции.',
		'Confirm docker migrate': 'Перенести каталог данных Docker в «%s»? Работающие контейнеры будут временно остановлены.',
		'Enter target path': 'Введите путь к целевому каталогу.',
		'Running...': 'Выполняется...',
		'Completed': 'Завершено',
		'Failed': 'Ошибка',
		'Exit code: %d': 'Код выхода: %d',
		'Stop Task': 'Остановить',
		'Stop task sent': 'Сигнал остановки отправлен',
		'Copy Log': 'Копировать журнал',
		'No active task': 'Нет активной задачи.',
		'Task already running': 'Задача iStore уже выполняется. Открыт журнал в реальном времени.',
		'Reload': 'Перезагрузить',
		'Tag:ai': 'ИИ',
		'Tag:dev': 'Разработка',
		'Tag:download': 'Загрузки',
		'Tag:system': 'Система',
		'Tag:docker': 'Docker',
		'Tag:monitor': 'Мониторинг',
		'Tag:networking': 'Сеть (сервисы)',
		'Tag:service': 'Службы',
		'Tag:tool': 'Инструменты',
		'Tag:nas': 'NAS',
		'Tag:net': 'Сеть',
		'Tag:multimedia': 'Мультимедиа',
		'Summary installed': 'Установлено: %d, обновлений: %d',
		'Summary catalog': 'Приложений: %d (установлено: %d, обновлений: %d)',
		'Offline mode': 'Автономный режим',
		'Waiting for task output...': 'Ожидание вывода задачи...',
		'Copied to clipboard': 'Скопировано в буфер обмена',
		'Action failed': 'Ошибка операции'
	}
};

function t(key) {
	if (key == null || key === '')
		return '';

	const s = String(key);
	const lc = wb.i18n?.locale?.() || 'en';

	if (I18N[lc] && Object.prototype.hasOwnProperty.call(I18N[lc], s))
		return I18N[lc][s];

	const out = wb.tr(s);

	if (out && out !== s)
		return out;

	return I18N.en[s] ?? s;
}

function tagLabel(tag) {
	const k = 'Tag:' + String(tag || '').toLowerCase();
	const v = t(k);

	return v === k ? String(tag || '') : v;
}

function registerI18n() {
	if (!wb.i18n?.register)
		return;

	for (const code in I18N)
		wb.i18n.register(code, { fallback: true, strings: I18N[code] });
}

/* ----------------------------------------------------------- scoped styles */

function ensureStyle() {
	if (document.getElementById('wb-istore-style'))
		return;

	const css = [
		':where(.wb-is-pane){position:absolute;inset:0;display:flex;flex-direction:column;min-width:0;min-height:0;background:var(--form);color:var(--label);overflow:hidden}',
		':where(.wb-is-table-wrap){position:relative;flex:1 1 0;min-height:0;min-width:0;display:flex;flex-direction:column}',
		':where(.wb-is-table-wrap > .wbt){flex:1 1 0;min-height:0}',
		':where(.wb-is-banner){display:flex;align-items:center;gap:8px;flex:none;padding:calc(6 * var(--s)) calc(10 * var(--s));background:var(--tbact2);border-bottom:1px solid var(--border);color:var(--label)}',
		':where(.wb-is-banner.warn){background:rgba(255,138,0,.14);border-bottom-color:var(--border)}',
		':where(.wb-is-banner > .tx){flex:1;min-width:0;line-height:var(--lh)}',
		':where(.wb-is-scroll){flex:1 1 0;min-height:0;overflow:auto;padding:calc(10 * var(--s)) calc(14 * var(--s));display:flex;flex-direction:column;gap:calc(10 * var(--s))}',
		':where(.wb-is-card){background:var(--frame);border:1px solid var(--border);border-radius:var(--rad);overflow:hidden;flex:none}',
		':where(.wb-is-card-h){display:flex;align-items:center;justify-content:space-between;gap:8px;padding:calc(6 * var(--s)) calc(10 * var(--s));background:var(--tbact);border-bottom:1px solid var(--border);font-weight:var(--w6);color:var(--laccent)}',
		':where(.wb-is-card-h .hl){display:inline-flex;align-items:center;gap:6px}',
		':where(.wb-is-card-h .hl > .ic, .wb-is-row > .wbb > .ic, .wb-is-drop .wbb > .ic, .wb-is-logfoot .wbb > .ic){width:var(--i12);height:var(--i12);flex:none}',
		':where(.wb-is-card-b){padding:calc(10 * var(--s));display:flex;flex-direction:column;gap:calc(8 * var(--s))}',
		':where(.wb-is-grid){display:grid;grid-template-columns:max-content minmax(0,1fr);gap:calc(6 * var(--s)) calc(12 * var(--s));align-items:center}',
		':where(.wb-is-grid > label){text-align:right;font-weight:var(--w5);color:var(--laccent);white-space:nowrap}',
		':where(.wb-is-row){display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}',
		':where(.wb-is-row > .wbf),:where(.wb-is-row > .wbcombo){flex:1 1 180px;min-width:0}',
		':where(.wb-is-mono){font-family:var(--mono);font-size:calc(var(--fs) - 1px);user-select:text;word-break:break-all}',
		':where(.wb-is-fade){color:var(--fade);font-size:calc(var(--fs) - 1px)}',
		':where(.wb-is-pref){display:flex;align-items:center;justify-content:space-between;gap:12px;padding:calc(4 * var(--s)) 0;border-bottom:1px solid var(--borderlight)}',
		':where(.wb-is-pref:last-child){border-bottom:0;padding-bottom:0}',
		':where(.wb-is-pref-t){display:flex;flex-direction:column;gap:2px;min-width:0}',
		':where(.wb-is-pref-t > b){font-weight:var(--w6);color:var(--laccent)}',
		':where(.wb-is-drop){display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:calc(14 * var(--s)) calc(12 * var(--s));border:1px dashed var(--border);border-radius:var(--rad);background:var(--form);text-align:center;transition:border-color .12s,background .12s}',
		':where(.wb-is-drop.over){border-color:var(--focus);background:var(--tselected)}',
		':where(.wb-is-drop-file){display:inline-flex;align-items:center;gap:6px;padding:3px 8px;border-radius:var(--rad);background:var(--frame);border:1px solid var(--border);font-family:var(--mono);font-size:calc(var(--fs) - 1px);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
		':where(.wb-is-prog){width:100%;max-width:360px;height:6px;border-radius:4px;background:var(--tbact);overflow:hidden}',
		':where(.wb-is-prog > i){display:block;height:100%;width:0%;background:var(--primary);transition:width .15s}',
		':where(.wb-is-secbar){display:flex;align-items:center;justify-content:space-between;gap:8px;padding:calc(5 * var(--s)) calc(10 * var(--s));background:var(--tbact);border-top:1px solid var(--border);border-bottom:1px solid var(--border);font-weight:var(--w6);color:var(--laccent);flex:none}',
		':where(.wb-is-badge){display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border-radius:4px;font-size:calc(var(--fs) - 1px);font-weight:var(--w6);line-height:var(--lh);white-space:nowrap}',
		':where(.wb-is-badge.ok){background:var(--greendark);color:#fff}',
		':where(.wb-is-badge.warn){background:var(--orange);color:#fff}',
		':where(.wb-is-badge.bad){background:var(--error);color:#fff}',
		':where(.wb-is-badge.info){background:var(--primary);color:#fff}',
		':where(.wb-is-badge.muted){background:rgb(var(--base) / .12);color:var(--label)}',
		':where(.wb-is-det){width:calc(560 * var(--f));max-width:100%;display:flex;flex-direction:column;gap:12px}',
		':where(.wb-is-det-top){display:flex;align-items:flex-start;gap:12px}',
		':where(.wb-is-ico){width:calc(48 * var(--f));height:calc(48 * var(--f));flex:none;border-radius:8px;background:var(--frame);border:1px solid var(--border);display:grid;place-items:center;overflow:hidden}',
		':where(.wb-is-ico > img){width:100%;height:100%;object-fit:contain;padding:4px}',
		':where(.wb-is-ico > .ic){width:28px;height:28px}',
		':where(.wb-is-det-meta){flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}',
		':where(.wb-is-det-title){display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:calc(var(--fs) + 3px);font-weight:var(--w7);color:var(--laccent)}',
		':where(.wb-is-tags){display:flex;flex-wrap:wrap;gap:4px}',
		':where(.wb-is-desc){padding:8px 10px;background:var(--frame);border:1px solid var(--border);border-radius:var(--rad);line-height:calc(var(--lh) + 3px);white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}',
		':where(.wb-is-links){display:flex;flex-wrap:wrap;gap:10px}',
		':where(.wb-is-links a){display:inline-flex;align-items:center;gap:4px;color:var(--primary);text-decoration:none;font-weight:var(--w5)}',
		':where(.wb-is-links a:hover){text-decoration:underline}',
		':where(.wb-is-logdlg){width:min(94vw,calc(740 * var(--f)));max-width:94vw}',
		':where(.wb-is-logpre){margin:0;padding:10px 12px;height:min(56vh,calc(420 * var(--f)));overflow:auto;background:#181F26;color:#DEE0E2;border:1px solid var(--border);border-radius:var(--rad);font-family:var(--mono);font-size:calc(var(--fs) - 0.5px);line-height:calc(var(--lh) + 1px);white-space:pre-wrap;word-break:break-word;user-select:text;-webkit-user-select:text}',
		':where(.wb-is-logpre .wb-is-fade){color:#8B939A}',
		':where(.wb-is-logfoot){display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%}',
		':where(.wb-is-msgbox){padding:6px 10px;border-radius:var(--rad);border:1px solid var(--border);background:var(--form);font-family:var(--mono);font-size:calc(var(--fs) - 1px);white-space:pre-wrap;word-break:break-word;user-select:text}',
		':where(.wb-is-msgbox.ok){border-color:var(--greendark);color:var(--greenicon)}',
		':where(.wb-is-msgbox.bad){border-color:var(--error);color:var(--error)}',
		':where(.wbi-cats){display:flex;align-items:center;flex-wrap:wrap;gap:4px;padding:calc(5 * var(--s)) calc(8 * var(--s));background:var(--form);border-bottom:1px solid var(--border);flex:none;user-select:none}',
		':where(.wbi-cat){border:1px solid var(--border);border-radius:99px;background:var(--frame);color:var(--label);padding:2px 9px;font-size:calc(var(--fs) - 1px);font-weight:var(--w5);line-height:calc(var(--lh) + 1px);cursor:pointer;white-space:nowrap}',
		':where(.wbi-cat:hover){background:var(--inputhov)}',
		':where(.wbi-cat.on){background:var(--primary);border-color:var(--primary);color:#fff}',
		':where(.wbi-grid){flex:1 1 0;min-height:0;overflow:auto;padding:calc(8 * var(--s)) calc(10 * var(--s));display:grid;grid-template-columns:repeat(auto-fill,minmax(calc(290 * var(--f)),1fr));gap:calc(8 * var(--s));align-content:start}',
		':where(.wbi-card){display:flex;align-items:center;gap:10px;padding:calc(8 * var(--s)) calc(10 * var(--s));background:var(--frame);border:1px solid var(--border);border-radius:var(--rad);min-width:0}',
		':where(.wbi-card > .wb-is-ico){width:calc(38 * var(--f));height:calc(38 * var(--f))}',
		':where(.wbi-card-bd){flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;cursor:pointer}',
		':where(.wbi-card-ti){display:flex;align-items:center;gap:6px;font-weight:var(--w6);color:var(--laccent);min-width:0}',
		':where(.wbi-card-ti > b){overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:inherit}',
		':where(.wbi-card-ds){color:var(--fade);font-size:calc(var(--fs) - 1px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
		':where(.wbi-card-act){display:flex;align-items:center;gap:4px;flex:none}',
		'@media (max-width:600px){:where(.wb-is-grid){grid-template-columns:1fr}:where(.wb-is-grid > label){text-align:left}}',
		/* WinBox 3.43 Legacy (authentic Win32 Package Manager chrome) */
		'html[data-legacy="true"] .wb-is-pane{background:#F0F0F0 !important;color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif}',
		'html[data-legacy="true"] .wb-is-scroll{padding:8px 10px !important;gap:10px !important}',
		'html[data-legacy="true"] .wb-is-banner{background:#F0F0F0 !important;color:#000000 !important;border-bottom:1px solid #A0A0A0 !important;box-shadow:inset 0 -1px 0 #FFFFFF !important;padding:4px 8px !important;font-size:11px !important}',
		'html[data-legacy="true"] .wb-is-banner.warn{color:#804000 !important}',
		'html[data-legacy="true"] .wb-is-banner > .ic{display:none !important}',
		'html[data-legacy="true"] .wbb.accent .ic.white{color:#000000}',
		'html[data-legacy="true"] .wb-is-card,html[data-legacy="true"] .wbi-mcard{background:#F0F0F0 !important;border:1px solid #A0A0A0 !important;box-shadow:inset 1px 1px 0 #FFFFFF,1px 1px 0 #FFFFFF !important;border-radius:0 !important;padding:10px 8px 8px !important;margin-top:6px !important;position:relative;overflow:visible !important}',
		'html[data-legacy="true"] .wb-is-card-h,html[data-legacy="true"] .wbi-mcard-h{position:relative;top:-17px;margin-bottom:-10px;width:fit-content;background:#F0F0F0 !important;border:0 !important;box-shadow:none !important;padding:0 4px !important;font-weight:400 !important;font-size:11px !important;color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wb-is-card-h .hl > .ic,html[data-legacy="true"] .wbi-mcard-h .hl > .ic,html[data-legacy="true"] .wb-is-card-h > .ic{display:none !important}',
		'html[data-legacy="true"] .wb-is-card-h.has-rt,html[data-legacy="true"] .wbi-mcard-h.has-rt{position:static;margin-top:-17px;margin-bottom:0}',
		'html[data-legacy="true"] .wb-is-card-h.has-rt > .wbb,html[data-legacy="true"] .wbi-mcard-h.has-rt > .wbb{position:absolute;top:-11px;right:8px}',
		'html[data-legacy="true"] .wb-is-card-b{padding:2px 0 0 !important;gap:6px !important}',
		'html[data-legacy="true"] .wb-is-grid > label,html[data-legacy="true"] .wbi-kv > label{font-weight:400 !important;font-size:11px !important;color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wb-is-card .wbf[readonly],html[data-legacy="true"] .wbi-mcard .wbf[readonly]{background:#F0F0F0 !important;color:#000000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important;height:18px !important;line-height:16px !important;padding:0 5px !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wb-is-card .wbb:not(.ico),html[data-legacy="true"] .wbi-mcard .wbb:not(.ico),html[data-legacy="true"] .wb-is-drop .wbb:not(.ico),html[data-legacy="true"] .wb-is-logfoot .wbb:not(.ico){height:22px !important;min-height:22px !important;padding:0 8px !important;border-radius:0 !important;font-weight:400 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;background:#F0F0F0 !important;color:#000000 !important;border:1px solid #A0A0A0 !important;box-shadow:inset 1px 1px 0 #FFFFFF,1px 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wb-is-card .wbb:not(.ico):hover,html[data-legacy="true"] .wbi-mcard .wbb:not(.ico):hover,html[data-legacy="true"] .wb-is-drop .wbb:not(.ico):hover,html[data-legacy="true"] .wb-is-logfoot .wbb:not(.ico):hover{background:#E8E8E8 !important}',
		'html[data-legacy="true"] .wb-is-card .wbb:not(.ico):active,html[data-legacy="true"] .wbi-mcard .wbb:not(.ico):active{background:#DCDCDC !important;box-shadow:inset 1px 1px 0 #808080 !important}',
		'html[data-legacy="true"] .wb-is-card .wbb:not(.ico) > .ic,html[data-legacy="true"] .wbi-mcard .wbb:not(.ico) > .ic,html[data-legacy="true"] .wb-is-drop .wbb:not(.ico) > .ic,html[data-legacy="true"] .wb-is-logfoot .wbb:not(.ico) > .ic{display:none !important}',
		'html[data-legacy="true"] .wb-is-pref,html[data-legacy="true"] .wbi-pref{border-bottom:1px solid #A0A0A0 !important;box-shadow:0 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wb-is-pref:last-child,html[data-legacy="true"] .wbi-pref:last-child{border-bottom:0 !important;box-shadow:none !important}',
		'html[data-legacy="true"] .wb-is-pref-t > b{font-weight:400 !important;font-size:11px !important;color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wb-is-secbar{background:#F0F0F0 !important;color:#000000 !important;padding:3px 8px !important;border-top:1px solid #A0A0A0 !important;border-bottom:1px solid #A0A0A0 !important;box-shadow:inset 0 1px 0 #FFFFFF !important;font-weight:400 !important;font-size:11px !important}',
		'html[data-legacy="true"] .wb-is-secbar .ic{display:none !important}',
		'html[data-legacy="true"] .wb-is-drop{background:#FFFFFF !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important;padding:10px !important}',
		'html[data-legacy="true"] .wb-is-drop > .ic{display:none !important}',
		'html[data-legacy="true"] .wb-is-drop.over{background:#EDF4FC !important}',
		'html[data-legacy="true"] .wb-is-drop-file{background:#F0F0F0 !important;color:#000000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important;height:18px !important;line-height:16px !important;padding:0 5px !important}',
		'html[data-legacy="true"] .wb-is-prog,html[data-legacy="true"] .wbi-prog{max-width:none !important;height:12px !important;padding:1px !important;background:#FFFFFF !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important}',
		'html[data-legacy="true"] .wb-is-prog > i,html[data-legacy="true"] .wbi-prog > i{border-radius:0 !important;transition:none !important;background:repeating-linear-gradient(90deg,#000080 0 6px,#FFFFFF 6px 8px) !important}',
		'html[data-legacy="true"] .wb-is-prog > i.bad,html[data-legacy="true"] .wb-is-prog > i.err,html[data-legacy="true"] .wbi-prog > i.bad{background:repeating-linear-gradient(90deg,#A00000 0 6px,#FFFFFF 6px 8px) !important}',
		'html[data-legacy="true"] .wb-is-badge,html[data-legacy="true"] .wbi-tag{background:#F0F0F0 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;box-shadow:none !important;border-radius:0 !important;padding:0 5px !important;height:18px !important;line-height:16px !important;font-weight:400 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;color:#000000 !important}',
		'html[data-legacy="true"] .wb-is-badge.ok,html[data-legacy="true"] .wbi-tag.ok{color:#006400 !important}',
		'html[data-legacy="true"] .wb-is-badge.warn,html[data-legacy="true"] .wbi-tag.warn{color:#804000 !important}',
		'html[data-legacy="true"] .wb-is-badge.bad,html[data-legacy="true"] .wb-is-badge.err,html[data-legacy="true"] .wbi-tag.bad,html[data-legacy="true"] .wbi-tag.err{color:#A00000 !important}',
		'html[data-legacy="true"] .wb-is-badge.info,html[data-legacy="true"] .wbi-tag.info{color:#000080 !important}',
		'html[data-legacy="true"] .wb-is-badge.muted,html[data-legacy="true"] .wbi-tag.muted{color:#000000 !important}',
		'html[data-legacy="true"] .wbdlg > .t .wb-is-badge{height:16px !important;line-height:14px !important;padding:0 4px !important;font-size:10px !important}',
		'html[data-legacy="true"] .wbi-cats{background:#F0F0F0 !important;border-bottom:1px solid #A0A0A0 !important;padding:4px 6px 0 !important;gap:1px !important}',
		'html[data-legacy="true"] .wbi-cat{background:#D8D8D8 !important;color:#000000 !important;border:1px solid #A0A0A0 !important;border-bottom:0 !important;border-radius:0 !important;height:20px !important;line-height:18px !important;padding:0 8px !important;font-size:11px !important;font-weight:400 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;box-shadow:inset 1px 1px 0 #EAEAEA !important}',
		'html[data-legacy="true"] .wbi-cat:hover{background:#E4E4E4 !important}',
		'html[data-legacy="true"] .wbi-cat.on{background:#F0F0F0 !important;position:relative;top:1px;height:21px !important;margin-top:-1px;border-bottom:1px solid #F0F0F0 !important;box-shadow:inset 1px 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wbi-grid{background:#F0F0F0 !important;padding:6px !important;gap:4px !important;grid-template-columns:repeat(auto-fill,minmax(270px,1fr)) !important}',
		'html[data-legacy="true"] .wbi-card{background:#FFFFFF !important;color:#000000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important;padding:5px 8px !important;gap:8px !important}',
		'html[data-legacy="true"] .wbi-card-ti{font-weight:400 !important;font-size:11px !important;color:#000000 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbi-card-ds{font-size:11px !important;color:#696969 !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wbi-card .wbb{height:21px !important;min-height:21px !important;padding:0 7px !important;border-radius:0 !important;font-weight:400 !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important;background:#F0F0F0 !important;color:#000000 !important;border:1px solid #A0A0A0 !important;box-shadow:inset 1px 1px 0 #FFFFFF,1px 1px 0 #FFFFFF !important}',
		'html[data-legacy="true"] .wbi-card .wbb:hover{background:#E8E8E8 !important}',
		'html[data-legacy="true"] .wbi-card .wbb > .ic{display:none !important}',
		'html[data-legacy="true"] .wb-is-ico,html[data-legacy="true"] .wbi-ico{width:32px !important;height:32px !important;border-radius:0 !important;background:#FFFFFF !important;border:1px solid #A0A0A0 !important;box-shadow:none !important}',
		'html[data-legacy="true"] .wb-is-ico > img,html[data-legacy="true"] .wbi-ico > img{padding:2px !important}',
		'html[data-legacy="true"] .wb-is-ico > .ic,html[data-legacy="true"] .wbi-ico > .ic{width:20px !important;height:20px !important}',
		'html[data-legacy="true"] .wb-is-desc{background:#FFFFFF !important;color:#000000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important;padding:6px 8px !important;font-size:11px !important}',
		'html[data-legacy="true"] .wb-is-links a{color:#000080 !important}',
		'html[data-legacy="true"] .wb-is-links a:hover{color:#0000FF !important}',
		'html[data-legacy="true"] .wb-is-logpre{background:#FFFFFF !important;color:#000000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important;padding:6px 8px !important;font-family:"Courier New",Courier,monospace !important;font-size:11px !important}',
		'html[data-legacy="true"] .wb-is-logpre .wb-is-fade{color:#696969 !important}',
		'html[data-legacy="true"] .wb-is-msgbox,html[data-legacy="true"] .wbi-json{background:#F0F0F0 !important;color:#000000 !important;border:1px solid !important;border-color:#A0A0A0 #FFFFFF #FFFFFF #A0A0A0 !important;border-radius:0 !important;box-shadow:none !important;min-height:18px !important;padding:2px 5px !important;font-size:11px !important;font-family:Tahoma,"Microsoft Sans Serif",sans-serif !important}',
		'html[data-legacy="true"] .wb-is-msgbox.ok,html[data-legacy="true"] .wbi-json.ok{color:#006400 !important}',
		'html[data-legacy="true"] .wb-is-msgbox.bad,html[data-legacy="true"] .wbi-json.bad{color:#A00000 !important}'
	].join('\n');

	document.head.appendChild(E('style', { 'id': 'wb-istore-style' }, [ css ]));
}

/* ---------------------------------------------------------------- helpers */

function compareVersion(a, b) {
	const x = String(a || '').match(/\d+|[a-z]+|~/gi) || [];
	const y = String(b || '').match(/\d+|[a-z]+|~/gi) || [];

	for (let i = 0; i < Math.max(x.length, y.length); i++) {
		const p = x[i], q = y[i];

		if (p === q) continue;
		if (p == null) return q == '~' ? 1 : -1;
		if (q == null) return p == '~' ? -1 : 1;

		const n = /^\d/.test(p) && /^\d/.test(q) ? Number(p) - Number(q) : (p < q ? -1 : 1);

		if (n) return n;
	}

	return 0;
}

function isTruthy(v) {
	return v === true || v === 1 || /^(1|on|true|yes|enabled)$/i.test(String(v ?? '').trim());
}

function normKey(name) {
	return String(name || '').trim().replace(/^app-meta-/, '');
}

function resolveIconUrl(icon) {
	const s = String(icon || '').trim();

	if (!s)
		return '';

	if (/^(?:https?:|data:)/i.test(s))
		return s;

	if (s.startsWith('//'))
		return 'https:' + s;

	if (s.startsWith('/'))
		return ICON_CDN + s;

	return ICON_CDN + '/' + s;
}

function extractList(j) {
	if (Array.isArray(j))
		return j;

	if (!j || typeof(j) != 'object')
		return [];

	for (const k of [ 'data', 'list', 'apps', 'metas', 'items', 'records', 'devices', 'blockdevices', 'files', 'result', 'tags' ]) {
		const v = j[k];

		if (Array.isArray(v))
			return v;

		if (v && typeof(v) == 'object') {
			for (const k2 of [ 'list', 'apps', 'metas', 'items', 'records', 'files', 'tags', 'data' ])
				if (Array.isArray(v[k2]))
					return v[k2];
		}
	}

	return [];
}

function normalizeTags(raw) {
	if (!raw)
		return [];

	const arr = Array.isArray(raw) ? raw : String(raw).split(/[\s,;]+/);

	return Array.from(new Set(arr.map((x) => {
		if (typeof(x) == 'string')
			return x.trim().toLowerCase();

		if (x && typeof(x) == 'object')
			return String(x.id || x.name || x.tag || x.key || '').trim().toLowerCase();

		return '';
	}).filter(Boolean)));
}

function normalizeDepends(raw) {
	if (!raw)
		return [];

	if (Array.isArray(raw))
		return raw.map((x) => String(x || '').trim()).filter(Boolean);

	return String(raw).split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
}

function normalizeApp(raw, fromInstalled) {
	if (!raw || typeof(raw) != 'object')
		return null;

	const pkg = String(raw.pkg || raw.meta || raw.package || raw.name || raw.id || '').trim();

	if (!pkg)
		return null;

	const slug = normKey(pkg);
	const tags = normalizeTags(raw.tags || raw.tag || raw.categories || raw.category);
	const depends = normalizeDepends(raw.depends || raw.deps);
	const isDocker = tags.includes('docker') || !!raw.docker || !!raw.is_docker ||
		depends.some((d) => /docker/i.test(d)) || /docker/i.test(String(raw.type || ''));
	const version = String(raw.version || raw.ver || raw.installedVersion || '').trim();
	const entry = String(raw.entry || raw.luci_entry || raw.path || '').trim();

	return {
		pkg,
		slug,
		title: String(raw.title || raw.display_name || raw.name || pkg).trim(),
		version,
		author: String(raw.author || raw.maintainer || '').trim(),
		tags,
		desc: String(raw.description || raw.desc || raw.summary || raw.brief || '').trim(),
		icon: resolveIconUrl(raw.icon || raw.logo || raw.img),
		entry,
		tutorial: String(raw.tutorial || raw.doc || raw.docs || raw.guide || '').trim(),
		website: String(raw.website || raw.homepage || raw.url || raw.repo || '').trim(),
		depends,
		autoconf: raw.autoconf ?? raw.auto_conf ?? null,
		downloads: +(raw.downloads || raw.download_count || raw.stars || raw.hot || 0) || 0,
		updated: String(raw.update_time || raw.updated_at || raw.updated || raw.mtime || raw.time || '').trim(),
		arch: Array.isArray(raw.arch) ? raw.arch.join(', ') : String(raw.arch || '').trim(),
		isDocker,
		installed: !!fromInstalled,
		installedVersion: fromInstalled ? version : '',
		availVersion: fromInstalled ? '' : version,
		upgradable: false
	};
}

function formatEntryPath(entry) {
	const raw = String(entry || '').trim();

	if (!raw)
		return null;

	if (/^https?:\/\//i.test(raw))
		return { external: true, url: raw };

	if (/^:\d+/.test(raw))
		return { external: true, url: location.protocol + '//' + location.hostname + raw };

	const cleaned = raw
		.replace(/^\/cgi-bin\/luci\/?/, '')
		.replace(/^\/+/, '')
		.replace(/\/+$/, '');

	if (!cleaned)
		return null;

	return { external: false, path: cleaned };
}

function openAppEntry(app, ctx) {
	const target = formatEntryPath(app?.entry);

	if (!target)
		return;

	if (target.external) {
		window.open(target.url, '_blank', 'noopener');

		return;
	}

	if (ctx?.open)
		ctx.open(target.path);
	else
		nat.openPage(target.path);
}

function makeAppIcon(url) {
	const box = E('div', { 'class': 'wb-is-ico wbi-ico' });
	const fallback = () => box.replaceChildren(wb.icon('store', 'two'));

	if (!url) {
		fallback();

		return box;
	}

	const img = E('img', { 'src': url, 'alt': '', 'loading': 'lazy', 'referrerpolicy': 'no-referrer' });

	img.addEventListener('error', fallback, { once: true });
	box.appendChild(img);

	return box;
}

function formatRecordTime(v) {
	if (v == null || v === '')
		return '';

	if (typeof(v) == 'number' || /^\d{9,13}$/.test(String(v).trim())) {
		const n = Number(v);
		const ms = n < 1e12 ? n * 1000 : n;

		return fmt.date(ms);
	}

	return String(v);
}

function makeFlag(text) {
	return text ? { t: text, flag: 1 } : '';
}

function notify(ctx, msg, cls, acts, ms) {
	if (ctx?.event)
		ctx.event(msg, cls, acts, ms);
	else if (nat.event)
		nat.event(msg, cls, acts, ms);
}

/* --------------------------------------------------------- iStore API client */

let cachedToken = null;

function storeUrl(action, params) {
	const base = L.url('admin/store/' + action);

	if (!params)
		return base;

	const qs = new URLSearchParams();

	for (const k in params) {
		if (params[k] != null && params[k] !== '')
			qs.set(k, String(params[k]));
	}

	const s = qs.toString();

	return s ? base + (base.includes('?') ? '&' : '?') + s : base;
}

function tasksUrl(action, params) {
	const base = L.url('admin/system/tasks/' + action);

	if (!params)
		return base;

	const qs = new URLSearchParams();

	for (const k in params) {
		if (params[k] != null && params[k] !== '')
			qs.set(k, String(params[k]));
	}

	const s = qs.toString();

	return s ? base + (base.includes('?') ? '&' : '?') + s : base;
}

async function getToken(force) {
	if (!force && L.env?.token)
		return L.env.token;

	if (!force && cachedToken)
		return cachedToken;

	try {
		const r = await fetch(storeUrl('token'), { credentials: 'same-origin', headers: { 'Accept': 'application/json' } });

		if (r.ok) {
			const j = await r.json().catch(() => null);

			if (j?.token)
				return (cachedToken = String(j.token));
		}
	}
	catch (e) {}

	return L.env?.token || cachedToken || '';
}

function checkStoreResult(j) {
	if (!j || typeof(j) != 'object')
		return j;

	if (typeof(j.success) == 'number' && j.success !== 0)
		throw new Error(String(j.msg || j.error || j.message || ('Error ' + j.success)));

	if (j.success === false)
		throw new Error(String(j.msg || j.error || j.message || t('Action failed')));

	if (typeof(j.error) == 'string' && j.error)
		throw new Error(j.error);

	return j;
}

async function storeGet(action, params, opts) {
	const r = await fetch(storeUrl(action, params), {
		method: 'GET',
		credentials: 'same-origin',
		headers: { 'Accept': 'application/json' },
		signal: opts?.signal
	});

	if (!r.ok) {
		const txt = await r.text().catch(() => '');

		throw new Error(txt.trim() || ('HTTP ' + r.status));
	}

	const ct = r.headers.get('content-type') || '';

	if (ct.includes('application/json'))
		return r.json();

	const txt = await r.text();

	try { return JSON.parse(txt); }
	catch (e) { return { msg: txt }; }
}

async function storePost(action, fields, opts) {
	const send = async (tok) => {
		const body = new URLSearchParams();

		if (tok)
			body.set('token', tok);

		for (const k in fields || {}) {
			if (fields[k] != null)
				body.set(k, String(fields[k]));
		}

		return fetch(storeUrl(action), {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', 'Accept': 'application/json' },
			body: body.toString(),
			signal: opts?.signal
		});
	};

	let tok = await getToken(false);
	let r = await send(tok);

	if (r.status == 403) {
		tok = await getToken(true);
		r = await send(tok);
	}

	if (!r.ok) {
		const txt = await r.text().catch(() => '');

		throw new Error(txt.trim() || ('HTTP ' + r.status));
	}

	const txt = await r.text();

	if (!txt.trim())
		return { success: 0 };

	let j = null;

	try { j = JSON.parse(txt); }
	catch (e) { return { success: 0, msg: txt }; }

	return opts?.raw ? j : checkStoreResult(j);
}

function storeUpload(action, file, onProgress) {
	return new Promise(async (resolve, reject) => {
		const tok = await getToken(false);
		const url = storeUrl(action, tok ? { token: tok } : null);
		const fd = new FormData();

		if (tok)
			fd.append('token', tok);

		fd.append('file', file, file.name);

		const xhr = new XMLHttpRequest();

		xhr.open('POST', url, true);
		xhr.withCredentials = true;

		if (xhr.upload && onProgress) {
			xhr.upload.addEventListener('progress', (ev) => {
				if (ev.lengthComputable && ev.total > 0)
					onProgress(Math.round(ev.loaded * 100 / ev.total));
			});
		}

		xhr.onload = () => {
			if (xhr.status < 200 || xhr.status >= 300)
				return reject(new Error(xhr.responseText?.trim() || ('HTTP ' + xhr.status)));

			const txt = (xhr.responseText || '').trim();

			if (!txt)
				return resolve({ success: 0 });

			try { resolve(checkStoreResult(JSON.parse(txt))); }
			catch (e) { resolve({ success: 0, msg: txt }); }
		};

		xhr.onerror = () => reject(new Error('Upload network error'));
		xhr.onabort = () => reject(new Error('Upload cancelled'));
		xhr.send(fd);
	});
}

async function fetchWithTimeout(url, opts, ms) {
	const ctrl = typeof(AbortController) == 'function' ? new AbortController() : null;
	const timer = ctrl ? setTimeout(() => ctrl.abort(), ms || 10000) : null;

	try {
		return await fetch(url, Object.assign({}, opts, ctrl ? { signal: ctrl.signal } : null));
	}
	finally {
		if (timer) clearTimeout(timer);
	}
}

async function detectFeatures(uidInfo) {
	const feats = new Set();

	if (Array.isArray(uidInfo?.feature))
		uidInfo.feature.forEach((f) => f && feats.add(String(f)));
	else if (Array.isArray(uidInfo?.features))
		uidInfo.features.forEach((f) => f && feats.add(String(f)));

	const statOk = (p) => fs.stat(p).then(() => true, () => false);
	const [ hasApk, hasBackup, hasExtOverlay, hasDockerd, hasDocker ] = await Promise.all([
		statOk('/etc/apk/arch'),
		statOk('/usr/libexec/istore/backup'),
		statOk('/ext_overlay'),
		statOk('/usr/bin/dockerd'),
		statOk('/usr/bin/docker')
	]);

	if (hasApk) feats.add('apk');
	if (hasBackup) feats.add('backup');
	if (hasExtOverlay) feats.add('ext_overlay');
	if (hasDockerd || hasDocker) feats.add('docker');

	return {
		list: Array.from(feats),
		hasApk,
		hasBackup,
		hasExtOverlay,
		hasDocker: hasDockerd || hasDocker
	};
}

async function remoteGetTags(uidInfo) {
	const qs = new URLSearchParams();

	if (uidInfo?.arch) qs.set('modelArch', uidInfo.arch);
	if (uidInfo?.uid) qs.set('deviceId', uidInfo.uid);
	if (uidInfo?.channel) qs.set('channel', uidInfo.channel);

	const url = REMOTE_BASE + '/api/store/tags' + (qs.toString() ? '?' + qs.toString() : '');
	const r = await fetchWithTimeout(url, { method: 'GET', headers: { 'Accept': 'application/json' } }, 9000);

	if (!r.ok)
		throw new Error('HTTP ' + r.status);

	const j = await r.json();
	const raw = extractList(j);

	return raw.map((item) => {
		if (typeof(item) == 'string')
			return { id: item.toLowerCase(), label: tagLabel(item) };

		if (item && typeof(item) == 'object') {
			const id = String(item.id || item.tag || item.name || item.key || '').trim().toLowerCase();
			const label = String(item.title || item.label || '').trim() || tagLabel(id);

			return id ? { id, label } : null;
		}

		return null;
	}).filter((x) => x && x.id != 'default' && x.id != 'all');
}

async function remoteListApps(uidInfo, features, opts) {
	const limit = 200;
	const sort = opts?.sort || 'default';
	const tag = opts?.tag || 'default';
	const search = opts?.search || '';
	const all = [];
	const body = JSON.stringify({
		deviceId: uidInfo?.uid || '',
		arch: uidInfo?.arch || '',
		ver: uidInfo?.version || '',
		feature: features || []
	});

	for (let page = 0; page < 5; page++) {
		const offset = page * limit;
		const qs = new URLSearchParams({
			tag,
			sort,
			search,
			limit: String(limit),
			offset: String(offset)
		});

		if (uidInfo?.arch) qs.set('modelArch', uidInfo.arch);
		if (uidInfo?.uid) qs.set('deviceId', uidInfo.uid);
		if (uidInfo?.channel) qs.set('channel', uidInfo.channel);

		const url = REMOTE_BASE + '/api/store/list?' + qs.toString();
		const r = await fetchWithTimeout(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
			body
		}, 12000);

		if (!r.ok)
			throw new Error('HTTP ' + r.status);

		const j = await r.json();
		const batch = extractList(j);

		all.push(...batch);

		const total = +(j?.total ?? j?.data?.total ?? 0) || 0;

		if (batch.length < limit || (total > 0 && all.length >= total))
			break;
	}

	return all;
}

/* ------------------------------------------- Taskd real-time log streaming */

const ANSI_COLORS = {
	30: '#636C74', 31: '#E3434D', 32: '#42C97B', 33: '#E5A50A',
	34: '#2B9AF3', 35: '#C074E8', 36: '#2CC6D4', 37: '#DEE0E2',
	90: '#8B939A', 91: '#FF6B73', 92: '#6EE7A0', 93: '#FFCA4B',
	94: '#60B9FF', 95: '#DCA2FA', 96: '#67E3EE', 97: '#FFFFFF'
};

const ANSI_COLORS_LIGHT = {
	30: '#000000', 31: '#C00000', 32: '#007000', 33: '#9A6000',
	34: '#0000C0', 35: '#800080', 36: '#007080', 37: '#404040',
	90: '#696969', 91: '#D80000', 92: '#008800', 93: '#B06800',
	94: '#0048CC', 95: '#990099', 96: '#008899', 97: '#202020'
};

function createAnsiRenderer(pre) {
	let fg = null, bold = false, dim = false;
	let curLine = null, carry = '', hadOutput = false;

	const startLine = () => {
		curLine = E('div', { 'style': 'min-height:1em' });
		pre.appendChild(curLine);
	};

	const reset = () => {
		fg = null;
		bold = false;
		dim = false;
		curLine = null;
		carry = '';
		hadOutput = false;
		pre.replaceChildren();
	};

	const pushSegment = (text) => {
		if (!text)
			return;

		if (!curLine)
			startLine();

		const styles = [];

		if (fg) styles.push('color:' + fg);
		if (bold) styles.push('font-weight:700');
		if (dim) styles.push('opacity:.65');

		if (styles.length)
			curLine.appendChild(E('span', { 'style': styles.join(';') }, [ text ]));
		else
			curLine.appendChild(document.createTextNode(text));
	};

	const applySgr = (params) => {
		const nums = params === '' ? [ 0 ] : params.split(';').map((x) => parseInt(x, 10));
		const palette = document.documentElement.dataset.legacy === 'true' ? ANSI_COLORS_LIGHT : ANSI_COLORS;

		for (let i = 0; i < nums.length; i++) {
			const c = isNaN(nums[i]) ? 0 : nums[i];

			if (c === 0) { fg = null; bold = false; dim = false; }
			else if (c === 1) bold = true;
			else if (c === 2) dim = true;
			else if (c === 22) { bold = false; dim = false; }
			else if (c === 39) fg = null;
			else if (c in palette) fg = palette[c];
			else if (c === 38 && nums[i + 1] === 5 && nums[i + 2] != null) i += 2;
			else if (c === 38 && nums[i + 1] === 2 && nums[i + 4] != null) {
				fg = 'rgb(' + nums[i + 2] + ',' + nums[i + 3] + ',' + nums[i + 4] + ')';
				i += 4;
			}
		}
	};

	const write = (chunk) => {
		if (!chunk)
			return;

		if (!hadOutput) {
			hadOutput = true;
			pre.replaceChildren();
		}

		/* Keep trailing partial escape sequence for next chunk */
		let s = carry + chunk;

		carry = '';
		const tailEsc = /\x1b(?:\[[0-9;?]*|\][^\x07\x1b]*)?$/.exec(s);

		if (tailEsc) {
			carry = tailEsc[0];
			s = s.slice(0, tailEsc.index);
		}

		/* Strip OSC sequences and normalize CRLF */
		s = s.replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '').replace(/\r\n/g, '\n');

		const re = /\x1b\[([0-9;?]*)([A-Za-z])|(\n)|(\r)/g;
		let last = 0, m;

		while ((m = re.exec(s)) !== null) {
			if (m.index > last)
				pushSegment(s.slice(last, m.index));

			if (m[2] !== undefined) {
				if (m[2] == 'm')
					applySgr(m[1]);
			}
			else if (m[3] !== undefined) {
				startLine();
			}
			else if (m[4] !== undefined) {
				if (curLine)
					curLine.replaceChildren();
			}

			last = re.lastIndex;
		}

		if (last < s.length)
			pushSegment(s.slice(last));
	};

	return {
		write,
		reset,
		getText: () => pre.innerText || pre.textContent || ''
	};
}

async function getTaskStatus(taskId, signal) {
	const r = await fetch(tasksUrl('status', { task_id: taskId }), {
		method: 'GET',
		credentials: 'same-origin',
		headers: { 'Accept': 'application/json' },
		signal
	});

	if (!r.ok)
		throw new Error('HTTP ' + r.status);

	return r.json();
}

async function stopTask(taskId) {
	const tok = await getToken(false);
	const body = new URLSearchParams();

	if (tok)
		body.set('token', tok);

	body.set('task_id', taskId);

	const r = await fetch(tasksUrl('stop', { task_id: taskId }), {
		method: 'POST',
		credentials: 'same-origin',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
		body: body.toString()
	});

	if (!r.ok)
		throw new Error('HTTP ' + r.status);

	return r.json().catch(() => ({}));
}

let activeTaskModal = null;

function watchTask(taskId, title, opts) {
	if (activeTaskModal) {
		activeTaskModal.focus();

		return activeTaskModal.promise;
	}

	const id = taskId || 'istore';
	const heading = title || t('Task Log');

	const p = new Promise((resolve) => {
		let closed = false, finished = false, exitCode = null, offset = 0;
		let stickBottom = true, sawRunning = false;
		const startedAt = Date.now();
		let ctrl = null, timer = null;
		let decoder = new TextDecoder('utf-8');

		const badge = E('span', { 'class': 'wb-is-badge wbi-tag info' }, [ t('Running...') ]);
		const taskProgFill = E('i', { 'style': 'width:16%' });
		const taskProg = E('div', { 'class': 'wb-is-prog wbi-prog', 'style': 'max-width:none;margin-bottom:6px' }, [ taskProgFill ]);
		const pre = E('pre', { 'class': 'wb-is-logpre' }, [ E('span', { 'class': 'wb-is-fade' }, [ t('Waiting for task output...') ]) ]);
		const ansi = createAnsiRenderer(pre);

		pre.addEventListener('scroll', () => {
			stickBottom = (pre.scrollTop + pre.clientHeight) >= (pre.scrollHeight - 24);
		}, { passive: true });

		const scrollEnd = () => {
			if (stickBottom)
				pre.scrollTop = pre.scrollHeight;
		};

		const copyBtn = wb.btn({
			icon: 'copy',
			text: t('Copy Log'),
			click: async () => {
				if (await wb.copyText(ansi.getText()))
					notify(opts?.ctx, t('Copied to clipboard'), 'ok', null, 1800);
			}
		});

		const stopBtn = wb.btn({
			icon: 'stopf',
			icls: 'white',
			text: t('Stop Task'),
			cls: 'red',
			click: async () => {
				stopBtn.disabled = true;
				try {
					await stopTask(id);
					notify(opts?.ctx, t('Stop task sent'), 'ok', null, 2000);
				}
				catch (e) {
					stopBtn.disabled = false;
					notify(opts?.ctx, t('Action failed') + ': ' + nat.clean(e), 'bad');
				}
			}
		});

		const closeBtn = wb.btn({
			text: t('Close'),
			cls: 'w64',
			click: () => cleanup()
		});

		const titleBar = E('div', { 'class': 't' }, [
			E('span', { 'style': 'display:inline-flex;align-items:center;gap:8px;min-width:0' }, [
				wb.icon('store', 's12'),
				E('span', { 'style': 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, [ heading ]),
				badge
			]),
			wb.btn({ icon: 'close', cls: 'flat', title: t('Close'), click: () => cleanup() })
		]);

		const dlg = E('div', { 'class': 'wbdlg wb-is-logdlg', 'role': 'dialog', 'aria-modal': 'true' }, [
			titleBar,
			E('div', { 'class': 'c', 'style': 'padding:10px' }, [ taskProg, pre ]),
			E('div', { 'class': 'b' }, [
				E('div', { 'class': 'wb-is-logfoot' }, [
					copyBtn,
					E('div', { 'style': 'display:flex;gap:6px' }, [ stopBtn, closeBtn ])
				])
			])
		]);

		/* Draggable titlebar matching wb.dialog */
		let drag = null;

		titleBar.addEventListener('pointerdown', (ev) => {
			if (ev.button || ev.target.closest('button'))
				return;

			const r = dlg.getBoundingClientRect();

			drag = { px: ev.clientX, py: ev.clientY, x: r.left, y: r.top };
			titleBar.setPointerCapture(ev.pointerId);
		});
		titleBar.addEventListener('pointermove', (ev) => {
			if (!drag)
				return;

			dlg.style.position = 'fixed';
			dlg.style.left = wb.clamp(drag.x + ev.clientX - drag.px, 0, Math.max(0, innerWidth - dlg.offsetWidth)) + 'px';
			dlg.style.top = wb.clamp(drag.y + ev.clientY - drag.py, 0, Math.max(0, innerHeight - dlg.offsetHeight)) + 'px';
		});
		titleBar.addEventListener('pointerup', () => { drag = null; });
		titleBar.addEventListener('pointercancel', () => { drag = null; });

		const ov = E('div', { 'class': 'wbov' }, [ dlg ]);

		const onKey = (ev) => {
			if (ev.key == 'Escape' && finished) {
				ev.preventDefault();
				ev.stopPropagation();
				cleanup();
			}
		};

		const cleanup = () => {
			if (closed)
				return;

			closed = true;
			clearTimeout(timer);
			try { ctrl?.abort(); } catch (e) {}
			document.removeEventListener('keydown', onKey, true);
			ov.remove();
			wb.ondialog?.(-1);
			if (activeTaskModal?.ov === ov)
				activeTaskModal = null;
			resolve({ finished, exitCode });
		};

		const markDone = (code, msg) => {
			if (finished)
				return;

			finished = true;
			exitCode = code;

			const tail = decoder.decode();

			if (tail) {
				ansi.write(tail);
				scrollEnd();
			}

			const ok = code === 0;

			badge.className = 'wb-is-badge wbi-tag ' + (ok ? 'ok' : 'bad');
			badge.textContent = msg || t('Exit code: %d').replace('%d', code ?? 0);
			taskProgFill.style.width = '100%';
			taskProgFill.className = ok ? 'ok' : 'bad';
			stopBtn.disabled = true;
			closeBtn.classList.add('accent');
			closeBtn.focus();

			/* Auto-refresh local state & LuCI menu cache */
			try { ui.menu?.flushCache?.(); } catch (e) {}
			store.refreshLocal().catch(() => {});
			opts?.onFinish?.(code);

			const reloadAct = ok && opts?.mayChangeMenu ? { text: t('Reload'), click: () => location.reload() } : null;

			notify(opts?.ctx, heading + ': ' + (ok ? t('Completed') : t('Exit code: %d').replace('%d', code)), ok ? 'ok' : 'bad', reloadAct);
		};

		const poll = async () => {
			if (closed || finished)
				return;

			ctrl = typeof(AbortController) == 'function' ? new AbortController() : null;

			try {
				const res = await fetch(tasksUrl('log', { task_id: id, offset: String(offset) }), {
					method: 'GET',
					credentials: 'same-origin',
					signal: ctrl?.signal
				});

				if (closed)
					return;

				if (res.status === 200) {
					const buf = await res.arrayBuffer();

					if (closed)
						return;

					if (buf.byteLength > 0) {
						offset += buf.byteLength;
						sawRunning = true;
						if (!finished)
							taskProgFill.style.width = Math.min(92, 16 + Math.round(Math.log2(offset + 1) * 5)) + '%';

						const txt = decoder.decode(buf, { stream: true });

						if (txt) {
							ansi.write(txt);
							scrollEnd();
						}
					}

					timer = setTimeout(poll, 80);

					return;
				}

				if (res.status === 205) {
					offset = 0;
					decoder = new TextDecoder('utf-8');
					ansi.reset();
					timer = setTimeout(poll, 100);

					return;
				}

				if (res.status === 204 || res.status === 404) {
					const st = await getTaskStatus(id, ctrl?.signal).catch(() => null);

					if (closed)
						return;

					if (st && st.running) {
						sawRunning = true;
						timer = setTimeout(poll, 350);

						return;
					}

					/* Brief grace period right after POST launch before taskd reports running */
					if (!sawRunning && offset === 0 && (Date.now() - startedAt) < 900 && !opts?.attachOnly) {
						timer = setTimeout(poll, 300);

						return;
					}

					if (!st && res.status === 404 && offset === 0) {
						ansi.write('\x1b[90m' + t('No active task') + '\x1b[0m\n');
						markDone(0, t('Completed'));

						return;
					}

					const code = st ? (st.exit_code ?? st.exitcode ?? st.code ?? 0) : 0;

					markDone(Number(code) || 0);

					return;
				}

				throw new Error('HTTP ' + res.status);
			}
			catch (e) {
				if (closed || e?.name == 'AbortError')
					return;

				const st = await getTaskStatus(id).catch(() => null);

				if (closed)
					return;

				if (st && st.running) {
					timer = setTimeout(poll, 600);

					return;
				}

				ansi.write('\n\x1b[31m[' + t('Action failed') + '] ' + nat.clean(e) + '\x1b[0m\n');
				markDone(st ? (Number(st.exit_code ?? st.exitcode ?? st.code) || 1) : 1);
			}
		};

		wb.closePopups();
		document.body.appendChild(ov);
		document.addEventListener('keydown', onKey, true);
		wb.ondialog?.(1);
		closeBtn.focus();

		const modalRef = {
			ov,
			focus: () => closeBtn.focus(),
			promise: null
		};

		activeTaskModal = modalRef;
		poll();
	});

	if (activeTaskModal)
		activeTaskModal.promise = p;

	return p;
}

async function runStoreTask(action, params, title, ctx, opts) {
	try {
		const st = await getTaskStatus('istore').catch(() => null);

		if (st?.running) {
			notify(ctx, t('Task already running'), '', null, 3000);

			return watchTask('istore', title, { ctx, attachOnly: true, mayChangeMenu: opts?.mayChangeMenu, onFinish: opts?.onFinish });
		}

		await storePost(action, params);

		return watchTask('istore', title, { ctx, mayChangeMenu: opts?.mayChangeMenu, onFinish: opts?.onFinish });
	}
	catch (e) {
		notify(ctx, t('Action failed') + ': ' + nat.clean(e), 'bad');

		return null;
	}
}

/* ----------------------------------------------------- shared store state */

const store = {
	loaded: false,
	uidInfo: { arch: '', uid: '', version: '', channel: '' },
	features: { list: [], hasApk: false, hasBackup: false, hasExtOverlay: false, hasDocker: false },
	prefs: { hideDocker: false, ignoreArch: false, ipv4: false },
	installedRaw: [],
	catalogRaw: [],
	tags: DEFAULT_TAGS.map((id) => ({ id, label: tagLabel(id) })),
	runRecords: [],
	blockDevices: [],
	backupFeatures: null,
	localBackupDir: '',
	backupFiles: [],
	catalogSort: 'default',
	catalogOffline: false,
	catalogError: '',
	loadingInstalled: false,
	loadingCatalog: false,
	loadingRecords: false,
	listeners: new Set(),

	subscribe(fn) {
		this.listeners.add(fn);

		return () => this.listeners.delete(fn);
	},

	emit() {
		this.listeners.forEach((fn) => {
			try { fn(); } catch (e) {}
		});
	},

	async loadPrefs() {
		try {
			try { uci.unload('istore'); } catch (e) {}
			await uci.load('istore');

			const secs = uci.sections('istore');
			const s = secs.find((x) => x['.type'] == 'istore') || secs[0] || {};

			this.prefs.hideDocker = isTruthy(s.hide_docker ?? s.hide_docker_app ?? this.uidInfo.hide_docker);
			this.prefs.ignoreArch = isTruthy(s.ignore_arch ?? s.ignore_arch_check ?? this.uidInfo.ignore_arch);
			this.prefs.ipv4 = isTruthy(s.ipv4 ?? s.prefer_ipv4 ?? s.force_ipv4 ?? this.uidInfo.ipv4);
		}
		catch (e) {
			if (this.uidInfo.hide_docker != null) this.prefs.hideDocker = isTruthy(this.uidInfo.hide_docker);
			if (this.uidInfo.ignore_arch != null) this.prefs.ignoreArch = isTruthy(this.uidInfo.ignore_arch);
			if (this.uidInfo.ipv4 != null) this.prefs.ipv4 = isTruthy(this.uidInfo.ipv4);
		}
	},

	async loadUid() {
		try {
			const r = await storeGet('uid');

			if (r && typeof(r) == 'object')
				this.uidInfo = Object.assign({ arch: '', uid: '', version: '', channel: '' }, r);
		}
		catch (e) {}

		this.features = await detectFeatures(this.uidInfo);
		await this.loadPrefs();
	},

	async loadInstalled() {
		this.loadingInstalled = true;
		this.emit();

		try {
			const r = await storeGet('installed');
			/* Critical: Lua serializes an empty array as {} */
			const list = Array.isArray(r) ? r : (Array.isArray(r?.result) ? r.result : (Array.isArray(r?.apps) ? r.apps : []));

			this.installedRaw = list.map((x) => normalizeApp(x, true)).filter(Boolean);
		}
		catch (e) {
			this.installedRaw = [];
		}
		finally {
			this.loadingInstalled = false;
			this.emit();
		}
	},

	async loadRunRecords() {
		this.loadingRecords = true;
		this.emit();

		try {
			const r = await storeGet('run_records');
			const list = Array.isArray(r) ? r : extractList(r);

			this.runRecords = list.filter((x) => x && typeof(x) == 'object');
		}
		catch (e) {
			this.runRecords = [];
		}
		finally {
			this.loadingRecords = false;
			this.emit();
		}
	},

	async loadCatalog(opts) {
		this.loadingCatalog = true;
		this.emit();

		const sort = opts?.sort || this.catalogSort || 'default';

		try {
			const [ tagsRes, appsRes ] = await Promise.all([
				remoteGetTags(this.uidInfo).catch(() => []),
				remoteListApps(this.uidInfo, this.features.list, { sort })
			]);

			if (tagsRes.length)
				this.tags = tagsRes;

			this.catalogRaw = appsRes.map((x) => normalizeApp(x, false)).filter(Boolean);
			this.catalogOffline = false;
			this.catalogError = '';
		}
		catch (e) {
			this.catalogOffline = true;
			this.catalogError = nat.clean(e);
		}
		finally {
			this.loadingCatalog = false;
			this.emit();
		}
	},

	async loadBlockDevices() {
		try {
			const r = await storeGet('get_block_devices');
			let list = extractList(r);

			if (!list.length && r && typeof(r) == 'object' && !Array.isArray(r)) {
				const vals = Object.values(r).filter((v) => v && typeof(v) == 'object' && (v.mount || v.mountpoint || v.path || v.device));

				if (vals.length)
					list = vals;
			}

			this.blockDevices = list.map((d) => {
				const mount = String(d.mount || d.mountpoint || d.path || d.target || '').trim();
				const dev = String(d.device || d.dev || d.name || '').trim();
				const fsType = String(d.fstype || d.fs || d.type || '').trim();
				const avail = d.avail ?? d.free ?? d.available;
				const size = d.size ?? d.total;
				const availStr = typeof(avail) == 'number' ? fmt.bytes(avail) : String(avail || '');
				const sizeStr = typeof(size) == 'number' ? fmt.bytes(size) : String(size || '');

				return {
					mount,
					dev,
					fsType,
					label: String(d.label || '').trim(),
					desc: [ dev, fsType, availStr ? availStr + (sizeStr ? ' / ' + sizeStr : '') : sizeStr ].filter(Boolean).join(' · ')
				};
			}).filter((d) => d.mount);
		}
		catch (e) {
			this.blockDevices = [];
		}

		return this.blockDevices;
	},

	async ensureInit() {
		if (this.loaded)
			return;

		this.loaded = true;
		await this.loadUid();
		await Promise.all([
			this.loadInstalled(),
			this.loadCatalog()
		]);
	},

	async refreshLocal() {
		await Promise.all([
			this.loadInstalled(),
			this.loadRunRecords()
		]);
	},

	async refreshAll() {
		await this.loadUid();
		await Promise.all([
			this.loadInstalled(),
			this.loadCatalog(),
			this.loadRunRecords()
		]);
	},

	/* Merged catalog map + installed list with upgradable detection */
	merged() {
		const catByPkg = new Map();
		const catBySlug = new Map();

		for (const c of this.catalogRaw) {
			catByPkg.set(c.pkg, c);
			catBySlug.set(c.slug, c);
		}

		const instByPkg = new Map();
		const instBySlug = new Map();

		const installed = this.installedRaw.map((ins) => {
			const c = catByPkg.get(ins.pkg) || catBySlug.get(ins.slug);
			const availVersion = c?.version || '';
			const upgradable = !!(availVersion && ins.version && compareVersion(availVersion, ins.version) > 0);
			const merged = Object.assign({}, c || {}, ins, {
				pkg: ins.pkg,
				slug: ins.slug,
				title: ins.title && ins.title != ins.pkg ? ins.title : (c?.title || ins.title || ins.pkg),
				version: ins.version,
				installedVersion: ins.version,
				availVersion,
				upgradable,
				installed: true,
				author: ins.author || c?.author || '',
				tags: ins.tags.length ? ins.tags : (c?.tags || []),
				desc: ins.desc || c?.desc || '',
				icon: ins.icon || c?.icon || '',
				entry: ins.entry || c?.entry || '',
				tutorial: ins.tutorial || c?.tutorial || '',
				website: ins.website || c?.website || '',
				depends: ins.depends.length ? ins.depends : (c?.depends || []),
				autoconf: ins.autoconf ?? c?.autoconf ?? null,
				isDocker: ins.isDocker || !!c?.isDocker
			});

			instByPkg.set(merged.pkg, merged);
			instBySlug.set(merged.slug, merged);

			return merged;
		});

		let catalog = this.catalogRaw.map((c) => {
			const ins = instByPkg.get(c.pkg) || instBySlug.get(c.slug);
			const upgradable = !!(ins && c.version && ins.version && compareVersion(c.version, ins.version) > 0);

			return Object.assign({}, c, {
				installed: !!ins,
				installedVersion: ins?.version || '',
				availVersion: c.version,
				upgradable,
				entry: ins?.entry || c.entry || ''
			});
		});

		if (this.prefs.hideDocker)
			catalog = catalog.filter((a) => !a.isDocker);

		/* Client-side sort overlay for instant responsiveness */
		if (this.catalogSort == 'name')
			catalog = catalog.slice().sort((a, b) => a.title.localeCompare(b.title));
		else if (this.catalogSort == 'popular')
			catalog = catalog.slice().sort((a, b) => (b.downloads - a.downloads) || a.title.localeCompare(b.title));
		else if (this.catalogSort == 'updated')
			catalog = catalog.slice().sort((a, b) => (b.updated < a.updated ? -1 : b.updated > a.updated ? 1 : 0));

		return { installed, catalog };
	}
};

/* --------------------------------------------------- install / remove / info */

function parseAutoconfSpec(ac) {
	if (!ac)
		return null;

	if (ac === true || ac === 1 || ac === '1')
		return { hasPath: true, hasEnable: true, defaultPath: '', defaultEnable: true };

	if (typeof(ac) == 'string') {
		const s = ac.toLowerCase();

		return {
			hasPath: /path|dir|vol|data/.test(s),
			hasEnable: /enable|start|auto/.test(s),
			defaultPath: '',
			defaultEnable: true
		};
	}

	if (Array.isArray(ac)) {
		const joined = ac.map((x) => typeof(x) == 'string' ? x : (x?.name || x?.id || '')).join(',').toLowerCase();

		return {
			hasPath: /path|dir|vol|data/.test(joined) || ac.length > 0,
			hasEnable: /enable|start|auto/.test(joined),
			defaultPath: '',
			defaultEnable: true
		};
	}

	if (typeof(ac) == 'object') {
		const keys = Object.keys(ac).join(',').toLowerCase();

		return {
			hasPath: 'path' in ac || 'defaultPath' in ac || 'dir' in ac || /path|dir|data/.test(keys),
			hasEnable: 'enable' in ac || 'enabled' in ac || /enable|start/.test(keys),
			defaultPath: String(ac.defaultPath || (typeof(ac.path) == 'string' ? ac.path : '') || ''),
			defaultEnable: ac.enable !== false && ac.enable !== 0 && ac.enable !== '0'
		};
	}

	return null;
}

async function promptInstallApp(app, ctx, mode) {
	const action = mode == 'upgrade' ? 'upgrade' : mode == 'autoconf' ? 'autoconf' : 'install';
	const verb = mode == 'upgrade' ? t('Upgrade') : mode == 'reinstall' ? t('Reinstall') : mode == 'autoconf' ? t('Auto-Configure') : t('Install');
	const acSpec = (action == 'install' || action == 'autoconf') ? parseAutoconfSpec(app.autoconf) : null;

	let pathInput = null, enableToggle = null, acToggle = null;
	const parts = [
		E('div', { 'style': 'display:flex;align-items:center;gap:10px;margin-bottom:8px' }, [
			makeAppIcon(app.icon),
			E('div', { 'style': 'min-width:0' }, [
				E('div', { 'style': 'font-weight:var(--w7);color:var(--laccent)' }, [ app.title ]),
				E('div', { 'class': 'wb-is-mono wb-is-fade' }, [ app.pkg + (app.availVersion || app.version ? ' · ' + (app.availVersion || app.version) : '') ])
			])
		])
	];

	if (app.desc)
		parts.push(E('div', { 'class': 'wb-is-fade', 'style': 'margin-bottom:8px;max-width:calc(440 * var(--f))' }, [ app.desc ]));

	if (acSpec) {
		const grid = E('div', { 'class': 'wb-is-grid', 'style': 'margin-top:6px;padding-top:8px;border-top:1px solid var(--border)' });

		acToggle = wb.toggle(t('Run auto-configuration after install'), true, () => {});
		grid.append(E('label', {}, [ t('Auto-Configure') ]), acToggle);

		if (acSpec.hasPath) {
			pathInput = E('input', { 'type': 'text', 'class': 'wbf', 'placeholder': '/mnt/...' });
			pathInput.value = acSpec.defaultPath || '';

			const devs = await store.loadBlockDevices();
			const row = E('div', { 'class': 'wb-is-row' }, [ pathInput ]);

			if (devs.length) {
				const devCombo = wb.combo({
					width: 150,
					value: '',
					placeholder: t('Select mounted volume...'),
					items: devs.map((d) => ({ value: d.mount, text: d.mount, desc: d.desc })),
					onchange: (v) => { if (v) pathInput.value = v.replace(/\/+$/, '') + '/' + app.slug; }
				});

				row.appendChild(devCombo);
			}

			grid.append(E('label', {}, [ t('Data Path') ]), row);
		}

		if (acSpec.hasEnable) {
			enableToggle = wb.toggle(t('Start service automatically after install'), acSpec.defaultEnable, () => {});
			grid.append(E('label', {}, [ t('Enable / Auto-start') ]), enableToggle);
		}

		parts.push(grid);
	}

	const ok = await wb.dialog({
		title: verb + ' — ' + app.title,
		ok: verb,
		enter: !acSpec,
		body: E('div', { 'style': 'min-width:calc(320 * var(--f));max-width:calc(480 * var(--f))' }, parts)
	});

	if (!ok)
		return;

	const params = { package: app.pkg };

	if (acSpec && (action == 'autoconf' || acToggle?.on)) {
		if (action == 'install')
			params.autoconf = '1';

		if (pathInput && pathInput.value.trim())
			params.path = pathInput.value.trim();

		if (enableToggle)
			params.enable = enableToggle.on ? '1' : '0';
	}

	await runStoreTask(action, params, verb + ': ' + app.title, ctx, { mayChangeMenu: true });
}

async function removeAppsRaw(apps, ctx) {
	const list = apps.filter(Boolean);

	for (const app of list) {
		const res = await runStoreTask('remove', { package: app.pkg }, t('Remove') + ': ' + (app.title || app.pkg), ctx, { mayChangeMenu: true });

		if (!res || res.exitCode !== 0)
			break;
	}
}

async function confirmRemoveApps(apps, ctx) {
	const list = apps.filter(Boolean);

	if (!list.length)
		return;

	const msg = list.length == 1
		? t('Confirm remove app').replace('%s', list[0].title || list[0].pkg)
		: t('Confirm remove apps').replace('%d', list.length);

	const ok = await wb.dialog({
		title: t('Remove App'),
		buttons: [
			{ text: t('Cancel'), value: false },
			{ text: t('Remove'), cls: 'red', value: true, focus: true }
		],
		body: E('div', { 'style': 'max-width:calc(440 * var(--f))' }, [
			E('div', {}, [ msg ]),
			list.length > 1 ? E('div', { 'class': 'wb-is-mono wb-is-fade', 'style': 'margin-top:6px' }, [ list.map((a) => a.title || a.pkg).join(', ') ]) : ''
		])
	});

	if (!ok)
		return;

	await removeAppsRaw(list, ctx);
}

async function upgradeSelectedApps(apps, ctx) {
	const list = apps.filter(Boolean);

	for (const app of list) {
		const res = await runStoreTask('upgrade', { package: app.pkg }, t('Upgrade') + ': ' + (app.title || app.pkg), ctx, { mayChangeMenu: true });

		if (!res || res.exitCode !== 0)
			break;
	}
}

async function showAppDetails(app, ctx) {
	/* Fetch live package status from local router in background if possible */
	let live = null;

	try { live = await storeGet('status', { package: app.pkg }); }
	catch (e) {}

	const entry = live?.entry || app.entry || '';
	const installedVer = live?.version || app.installedVersion || (app.installed ? app.version : '');
	const latestVer = app.availVersion || app.version || '';
	const isInstalled = live?.installed != null ? !!live.installed : !!app.installed;
	const isUpgradable = !!(isInstalled && latestVer && installedVer && compareVersion(latestVer, installedVer) > 0);
	const merged = Object.assign({}, app, { entry, installed: isInstalled, installedVersion: installedVer, availVersion: latestVer, upgradable: isUpgradable });

	const statusBadge = isUpgradable
		? E('span', { 'class': 'wb-is-badge warn' }, [ t('Upgradable') ])
		: isInstalled
			? E('span', { 'class': 'wb-is-badge ok' }, [ t('Installed') ])
			: E('span', { 'class': 'wb-is-badge muted' }, [ t('Not Installed') ]);

	const tagsEl = merged.tags.length
		? E('div', { 'class': 'wb-is-tags' }, merged.tags.map((tg) => E('span', { 'class': 'wb-is-badge muted' }, [ tagLabel(tg) ])))
		: '';

	const metaGrid = E('div', { 'class': 'wb-is-grid' });
	const addMeta = (label, val, mono) => {
		if (!val)
			return;

		metaGrid.append(
			E('label', {}, [ t(label) ]),
			E('div', { 'class': mono ? 'wb-is-mono' : '' }, [ val ])
		);
	};

	addMeta('Package', merged.pkg, true);
	if (isInstalled) addMeta('Installed Version', installedVer || '-', true);
	if (latestVer) addMeta('Latest Version', latestVer, true);
	addMeta('Author', merged.author);
	if (merged.arch) addMeta('Architecture', merged.arch, true);
	if (merged.depends.length) addMeta('Dependencies', merged.depends.join(', '), true);
	if (entry) addMeta('LuCI Entry', entry, true);

	const links = [];

	if (merged.tutorial && /^https?:\/\//i.test(merged.tutorial))
		links.push(E('a', { 'href': merged.tutorial, 'target': '_blank', 'rel': 'noopener' }, [ wb.icon('ext', 's12'), t('Tutorial') ]));

	if (merged.website && /^https?:\/\//i.test(merged.website))
		links.push(E('a', { 'href': merged.website, 'target': '_blank', 'rel': 'noopener' }, [ wb.icon('ext', 's12'), t('Website') ]));

	if (links.length)
		metaGrid.append(E('label', {}, [ t('Links') ]), E('div', { 'class': 'wb-is-links' }, links));

	const body = E('div', { 'class': 'wb-is-det' }, [
		E('div', { 'class': 'wb-is-det-top' }, [
			makeAppIcon(merged.icon),
			E('div', { 'class': 'wb-is-det-meta' }, [
				E('div', { 'class': 'wb-is-det-title' }, [ E('span', {}, [ merged.title ]), statusBadge ]),
				E('div', { 'class': 'wb-is-mono wb-is-fade' }, [ merged.pkg ]),
				tagsEl
			])
		]),
		merged.desc ? E('div', { 'class': 'wb-is-desc' }, [ merged.desc ]) : '',
		metaGrid
	]);

	const buttons = [];

	if (isInstalled && entry) {
		buttons.push({
			text: t('Open'),
			cls: 'green',
			click: (done) => { done('open'); openAppEntry(merged, ctx); }
		});
	}

	if (isUpgradable) {
		buttons.push({
			text: t('Upgrade'),
			cls: 'accent',
			click: (done) => { done('upgrade'); promptInstallApp(merged, ctx, 'upgrade'); }
		});
	}

	if (isInstalled) {
		if (parseAutoconfSpec(merged.autoconf)) {
			buttons.push({
				text: t('Auto-Configure'),
				click: (done) => { done('autoconf'); promptInstallApp(merged, ctx, 'autoconf'); }
			});
		}

		buttons.push({
			text: t('Reinstall'),
			click: (done) => { done('reinstall'); promptInstallApp(merged, ctx, 'reinstall'); }
		});
		buttons.push({
			text: t('Remove'),
			cls: 'red',
			click: (done) => { done('remove'); confirmRemoveApps([ merged ], ctx); }
		});
	}
	else {
		buttons.push({
			text: t('Install'),
			cls: 'accent',
			focus: true,
			click: (done) => { done('install'); promptInstallApp(merged, ctx, 'install'); }
		});
	}

	buttons.push({ text: t('Close'), value: false, focus: isInstalled });

	await wb.dialog({
		title: t('App Details') + ' — ' + merged.title,
		body,
		buttons
	});
}

function makeCatalogCard(app, ctx) {
	const acts = [];

	if (app.installed && app.entry)
		acts.push(wb.btn({ text: t('Open'), cls: 'green', click: () => openAppEntry(app, ctx) }));

	if (app.upgradable)
		acts.push(wb.btn({ text: t('Upgrade'), cls: 'accent', click: () => promptInstallApp(app, ctx, 'upgrade') }));
	else if (!app.installed)
		acts.push(wb.btn({ text: t('Install'), cls: 'accent', click: () => promptInstallApp(app, ctx, 'install') }));

	if (app.installed)
		acts.push(wb.btn({ text: t('Remove'), cls: 'red', click: () => confirmRemoveApps([ app ], ctx) }));

	const verText = app.upgradable
		? (app.installedVersion + ' -> ' + app.availVersion)
		: (app.version || app.availVersion || '');

	return E('div', { 'class': 'wbi-card' }, [
		makeAppIcon(app.icon),
		E('div', { 'class': 'wbi-card-bd', 'click': () => showAppDetails(app, ctx) }, [
			E('div', { 'class': 'wbi-card-ti' }, [
				E('b', { 'title': app.pkg }, [ app.title ]),
				verText ? E('span', { 'class': 'wb-is-badge wbi-tag ' + (app.upgradable ? 'warn' : app.installed ? 'ok' : 'muted') }, [ verText ]) : ''
			]),
			E('div', { 'class': 'wbi-card-ds', 'title': app.desc || app.pkg }, [ app.desc || app.pkg ])
		]),
		E('div', { 'class': 'wbi-card-act' }, acts)
	]);
}

/* ----------------------------------------------------- Tab 1: Installed */

function renderInstalledTab(body, ctx) {
	ensureStyle();

	let disposed = false, cardMode = false;
	const root = E('div', { 'class': 'wb-is-pane' });
	const wrap = E('div', { 'class': 'wb-is-table-wrap' });
	const gridEl = E('div', { 'class': 'wbi-grid', 'hidden': true });

	root.appendChild(wrap);
	body.replaceChildren(root);

	const cols = [
		{ id: 'f', text: '' },
		{ id: 'n', text: t('Name') },
		{ id: 'v', text: t('Version') },
		{ id: 'a', text: t('Available') },
		{ id: 'au', text: t('Author') },
		{ id: 'tg', text: t('Tags') },
		{ id: 'd', text: t('Description'), max: 440 }
	];

	const table = new tbl.Table({
		key: 'n.istore.installed',
		alwaysConfirm: true,
		quickFilter: {
			id: 'up',
			width: 115,
			value: '',
			items: [
				{ value: '', text: t('All') },
				{ value: '1', text: t('Upgradable') }
			],
			match: (r) => !!r.app.upgradable
		},
		onOpen: (r) => showAppDetails(r.app, ctx),
		onRemove: (rows) => removeAppsRaw(rows.map((r) => r.app), ctx),
		actions: (rows) => [
			{
				text: t('Open'),
				enabled: rows.length == 1 && !!rows[0].app.entry,
				click: () => openAppEntry(rows[0].app, ctx)
			},
			{
				text: t('Upgrade'),
				enabled: rows.some((r) => r.app.upgradable),
				click: () => upgradeSelectedApps(rows.filter((r) => r.app.upgradable).map((r) => r.app), ctx)
			},
			{
				text: t('Details'),
				enabled: rows.length == 1,
				click: () => showAppDetails(rows[0].app, ctx)
			},
			{
				text: t('Update Index'),
				config: true,
				click: () => runStoreTask('update', { package: 'all' }, t('Update Index'), ctx)
			},
			{
				text: t('Refresh'),
				config: true,
				click: () => store.refreshAll()
			},
			{
				text: t('Task Log'),
				config: true,
				click: () => watchTask('istore', t('Task Log'), { ctx, attachOnly: true })
			}
		],
		oncopy: () => notify(ctx, t('Copied to clipboard'), 'ok', null, 1800),
		status: () => {
			if (store.loadingInstalled)
				return t('Loading...');

			const { installed } = store.merged();
			const upCnt = installed.filter((a) => a.upgradable).length;

			return t('Summary installed').replace('%d', installed.length).replace('%d', upCnt);
		}
	});

	const viewBtn = wb.btn({
		icon: 'store',
		cls: 'flat ico',
		title: t('Installed'),
		click: () => {
			cardMode = !cardMode;
			viewBtn.classList.toggle('chk', cardMode);
			table.bd.hidden = cardMode;
			table.th.hidden = cardMode || !!table.detailMode;
			gridEl.hidden = !cardMode;
			if (!cardMode)
				table.refresh();
		}
	});

	table.bar.appendChild(viewBtn);
	table.mn.insertBefore(gridEl, table.ft);
	wrap.appendChild(table.el);

	const draw = () => {
		if (disposed)
			return;

		const { installed } = store.merged();
		const rows = installed.map((app) => {
			const availCell = app.upgradable
				? {
					t: app.availVersion,
					n: [ E('span', { 'style': 'color:var(--orange);font-weight:var(--w6)' }, [ app.availVersion ]) ]
				}
				: (app.availVersion ? { t: app.availVersion } : '');

			return {
				id: app.pkg,
				name: app.title,
				app,
				cells: {
					f: makeFlag(app.upgradable ? 'U' : ''),
					n: { t: app.title, icon: 'store', icls: app.upgradable ? 'orange' : 'green', title: app.pkg },
					v: app.version ? { t: app.version } : '',
					a: availCell,
					au: app.author ? { t: app.author } : '',
					tg: app.tags.length ? { t: app.tags.map(tagLabel).join(', ') } : '',
					d: app.desc ? { t: app.desc, title: app.depends.length ? t('Dependencies') + ': ' + app.depends.join(', ') : null } : ''
				}
			};
		});

		table.setModel(cols, rows, store.loadingInstalled ? t('Loading...') : t('No installed apps'));
		const shownApps = (table.view || []).filter((v) => v && v.app).map((v) => v.app);

		gridEl.replaceChildren(...(shownApps.length ? shownApps.map((a) => makeCatalogCard(a, ctx)) : [
			E('div', { 'class': 'wb-is-fade', 'style': 'padding:12px' }, [ store.loadingInstalled ? t('Loading...') : t('No installed apps') ])
		]));
	};

	const unsub = store.subscribe(draw);

	draw();
	store.ensureInit();

	const refresh = () => store.refreshAll();
	const show = () => { draw(); table.refresh(); };
	const dispose = () => {
		if (disposed) return;
		disposed = true;
		unsub();
		table.destroy();
	};

	return { refresh, show, dispose };
}

/* ------------------------------------------------------ Tab 2: All Apps */

function renderAllAppsTab(body, ctx) {
	ensureStyle();

	let disposed = false, cardMode = false;
	const root = E('div', { 'class': 'wb-is-pane' });
	const bannerText = E('span', { 'class': 'tx' });
	const banner = E('div', { 'class': 'wb-is-banner warn', 'hidden': true }, [
		wb.icon('excl', 's12 orange'),
		bannerText,
		wb.btn({ icon: 'reload', text: t('Retry'), cls: 'flat edge', click: () => store.loadCatalog() })
	]);
	const catBar = E('div', { 'class': 'wbi-cats' });
	const wrap = E('div', { 'class': 'wb-is-table-wrap' });
	const gridEl = E('div', { 'class': 'wbi-grid', 'hidden': true });

	root.append(banner, catBar, wrap);
	body.replaceChildren(root);

	const cols = [
		{ id: 'f', text: t('Status') },
		{ id: 'n', text: t('Name') },
		{ id: 'v', text: t('Version') },
		{ id: 'tg', text: t('Tags') },
		{ id: 'au', text: t('Author') },
		{ id: 'd', text: t('Description'), max: 480 }
	];

	const table = new tbl.Table({
		key: 'n.istore.all',
		alwaysConfirm: true,
		quickFilter: [
			{
				id: 'tag',
				width: 120,
				value: '',
				items: () => [ { value: '', text: t('All Tags') } ].concat(
					store.tags.map((tg) => ({ value: tg.id, text: tg.label }))
				),
				match: (r, v) => r.app.tags.includes(v)
			},
			{
				id: 'status',
				width: 115,
				value: '',
				items: [
					{ value: '', text: t('All Status') },
					{ value: 'installed', text: t('Installed') },
					{ value: 'upgradable', text: t('Upgradable') },
					{ value: 'uninstalled', text: t('Not Installed') }
				],
				match: (r, v) => {
					if (v == 'installed') return !!r.app.installed;
					if (v == 'upgradable') return !!r.app.upgradable;
					if (v == 'uninstalled') return !r.app.installed;

					return true;
				}
			}
		],
		onOpen: (r) => showAppDetails(r.app, ctx),
		canRemove: (rows) => rows.length > 0 && rows.some((r) => r.app.installed),
		onRemove: (rows) => removeAppsRaw(rows.filter((r) => r.app.installed).map((r) => r.app), ctx),
		actions: (rows) => [
			{
				text: t('Install'),
				enabled: rows.length == 1 && !rows[0].app.installed,
				click: () => promptInstallApp(rows[0].app, ctx, 'install')
			},
			{
				text: t('Upgrade'),
				enabled: rows.some((r) => r.app.upgradable),
				click: () => upgradeSelectedApps(rows.filter((r) => r.app.upgradable).map((r) => r.app), ctx)
			},
			{
				text: t('Open'),
				enabled: rows.length == 1 && rows[0].app.installed && !!rows[0].app.entry,
				click: () => openAppEntry(rows[0].app, ctx)
			},
			{
				text: t('Details'),
				enabled: rows.length == 1,
				click: () => showAppDetails(rows[0].app, ctx)
			},
			{
				text: t('Update Index'),
				config: true,
				click: () => runStoreTask('update', { package: 'all' }, t('Update Index'), ctx)
			},
			{
				text: t('Refresh'),
				config: true,
				click: () => store.refreshAll()
			},
			{
				text: t('Task Log'),
				config: true,
				click: () => watchTask('istore', t('Task Log'), { ctx, attachOnly: true })
			}
		],
		oncopy: () => notify(ctx, t('Copied to clipboard'), 'ok', null, 1800),
		status: () => {
			if (store.loadingCatalog)
				return t('Loading...');

			if (store.catalogOffline)
				return t('Offline mode');

			const { catalog } = store.merged();
			const instCnt = catalog.filter((a) => a.installed).length;
			const upCnt = catalog.filter((a) => a.upgradable).length;

			return t('Summary catalog').replace('%d', catalog.length).replace('%d', instCnt).replace('%d', upCnt);
		}
	});

	/* Inline Sort selector in the native WTable toolbar (WinBox 4 & Legacy safe) */
	const sortCombo = wb.combo({
		cls: 'qf',
		width: 120,
		value: store.catalogSort,
		items: [
			{ value: 'default', text: t('Sort: Default') },
			{ value: 'name', text: t('Sort: Name') },
			{ value: 'popular', text: t('Sort: Popular') },
			{ value: 'updated', text: t('Sort: Updated') }
		],
		onchange: (v) => {
			store.catalogSort = v || 'default';
			draw();
		}
	});

	const lastQuick = table.qcombos?.[table.qcombos.length - 1]?.el;

	if (lastQuick && lastQuick.parentNode === table.bar)
		lastQuick.after(sortCombo);
	else
		table.bar.appendChild(sortCombo);

	const viewBtn = wb.btn({
		icon: 'store',
		cls: 'flat ico',
		title: t('All Apps'),
		click: () => {
			cardMode = !cardMode;
			viewBtn.classList.toggle('chk', cardMode);
			table.bd.hidden = cardMode;
			table.th.hidden = cardMode || !!table.detailMode;
			gridEl.hidden = !cardMode;
			if (!cardMode)
				table.refresh();
			else
				renderCards();
		}
	});

	table.bar.appendChild(viewBtn);
	table.mn.insertBefore(gridEl, table.ft);
	wrap.appendChild(table.el);

	const renderCards = () => {
		const shownApps = (table.view || []).filter((v) => v && v.app).map((v) => v.app);

		gridEl.replaceChildren(...(shownApps.length ? shownApps.map((a) => makeCatalogCard(a, ctx)) : [
			E('div', { 'class': 'wb-is-fade', 'style': 'padding:12px' }, [ store.loadingCatalog ? t('Loading...') : t('No apps available') ])
		]));
	};

	const renderCats = () => {
		const curTag = table.qvals?.tag || '';
		const items = [ { id: '', label: t('All') } ].concat(store.tags || []);

		catBar.replaceChildren(...items.map((tg) => E('button', {
			'type': 'button',
			'class': 'wbi-cat' + (curTag === tg.id ? ' on' : ''),
			'click': () => {
				table.setState({ qvals: Object.assign({}, table.qvals, { tag: tg.id }) });
				renderCats();
				if (cardMode)
					renderCards();
			}
		}, [ tg.label ])));
	};

	const origRefresh = table.refresh.bind(table);

	table.refresh = () => {
		origRefresh();
		renderCats();
		if (cardMode)
			renderCards();
	};

	const draw = () => {
		if (disposed)
			return;

		banner.hidden = !store.catalogOffline;
		if (store.catalogOffline)
			bannerText.textContent = t('Remote catalog unreachable') + (store.catalogError ? ' (' + store.catalogError + ')' : '');

		const { catalog } = store.merged();
		const rows = catalog.map((app) => {
			const flagStr = (app.installed ? 'I' : '') + (app.upgradable ? 'U' : '');
			const verCell = app.upgradable
				? {
					t: app.installedVersion + ' -> ' + app.availVersion,
					n: [
						E('span', { 'style': 'color:var(--fade)' }, [ app.installedVersion + ' → ' ]),
						E('span', { 'style': 'color:var(--orange);font-weight:var(--w6)' }, [ app.availVersion ])
					]
				}
				: (app.version ? { t: app.version } : '');

			return {
				id: app.pkg,
				name: app.title,
				app,
				cells: {
					f: makeFlag(flagStr),
					n: { t: app.title, icon: 'store', icls: app.upgradable ? 'orange' : app.installed ? 'green' : 'fade', title: app.pkg },
					v: verCell,
					tg: app.tags.length ? { t: app.tags.map(tagLabel).join(', ') } : '',
					au: app.author ? { t: app.author } : '',
					d: app.desc ? { t: app.desc, title: app.depends.length ? t('Dependencies') + ': ' + app.depends.join(', ') : null } : ''
				}
			};
		});

		table.setModel(cols, rows, store.loadingCatalog ? t('Loading...') : t('No apps available'));
		renderCats();
		renderCards();
	};

	const unsub = store.subscribe(draw);

	draw();
	store.ensureInit();

	const refresh = () => store.refreshAll();
	const show = () => { draw(); table.refresh(); };
	const dispose = () => {
		if (disposed) return;
		disposed = true;
		unsub();
		table.destroy();
	};

	return { refresh, show, dispose };
}

/* -------------------------------------------------- Tab 3: Manual Install */

function renderManualTab(body, ctx) {
	ensureStyle();

	let disposed = false;
	let selectedFile = null;
	let uploading = false;

	const root = E('div', { 'class': 'wb-is-pane' });
	const topBox = E('div', { 'style': 'flex:none;padding:calc(10 * var(--s)) calc(12 * var(--s))' });

	const fileChip = E('div', { 'class': 'wb-is-drop-file', 'hidden': true });
	const progBar = E('i');
	const progWrap = E('div', { 'class': 'wb-is-prog wbi-prog', 'hidden': true }, [ progBar ]);
	const statusMsg = E('div', { 'class': 'wb-is-fade', 'hidden': true });

	const selectBtn = wb.btn({
		icon: 'import',
		text: t('Select File'),
		click: async () => {
			if (uploading) return;
			const f = await wb.pickFile('.run,.ipk,.apk');

			if (f) setFile(f);
		}
	});

	const uploadBtn = wb.btn({
		icon: 'up',
		icls: 'white',
		text: t('Upload & Install'),
		cls: 'accent',
		click: () => doUpload()
	});

	const clearBtn = wb.btn({
		icon: 'close',
		text: t('Clear'),
		cls: 'flat',
		click: () => setFile(null)
	});

	const dropZone = E('div', { 'class': 'wb-is-drop' }, [
		wb.icon('archive', 's12'),
		E('div', { 'style': 'font-weight:var(--w6);color:var(--laccent)' }, [ t('Upload & Install Package') ]),
		E('div', { 'class': 'wb-is-fade' }, [ t('Drop package hint') ]),
		fileChip,
		progWrap,
		statusMsg,
		E('div', { 'style': 'display:flex;gap:6px;flex-wrap:wrap;justify-content:center' }, [ selectBtn, uploadBtn, clearBtn ])
	]);

	const syncFileUi = () => {
		fileChip.hidden = !selectedFile;
		if (selectedFile)
			fileChip.textContent = selectedFile.name + ' (' + fmt.bytes(selectedFile.size) + ')';

		uploadBtn.disabled = !selectedFile || uploading;
		clearBtn.disabled = !selectedFile || uploading;
		selectBtn.disabled = uploading;
	};

	const setFile = (f) => {
		if (f && !/\.(run|ipk|apk)$/i.test(f.name)) {
			notify(ctx, t('Unsupported file type'), 'bad');

			return;
		}

		selectedFile = f || null;
		statusMsg.hidden = true;
		progWrap.hidden = true;
		progBar.style.width = '0%';
		syncFileUi();
	};

	const doUpload = async () => {
		if (!selectedFile || uploading)
			return;

		const st = await getTaskStatus('istore').catch(() => null);

		if (st?.running) {
			notify(ctx, t('Task already running'), '', null, 3000);
			await watchTask('istore', t('Manual Install'), { ctx, attachOnly: true });

			return;
		}

		const file = selectedFile;

		uploading = true;
		progWrap.hidden = false;
		progBar.style.width = '0%';
		statusMsg.hidden = false;
		statusMsg.textContent = t('Uploading...') + ' 0%';
		syncFileUi();

		try {
			await storeUpload('upload', file, (pct) => {
				if (disposed) return;
				progBar.style.width = pct + '%';
				statusMsg.textContent = t('Uploading...') + ' ' + pct + '%';
			});

			if (disposed)
				return;

			uploading = false;
			setFile(null);
			await watchTask('istore', t('Manual Install') + ': ' + file.name, {
				ctx,
				mayChangeMenu: true,
				onFinish: () => store.loadRunRecords()
			});
		}
		catch (e) {
			uploading = false;
			statusMsg.hidden = false;
			statusMsg.textContent = t('Action failed') + ': ' + nat.clean(e);
			syncFileUi();
			notify(ctx, t('Action failed') + ': ' + nat.clean(e), 'bad');
		}
	};

	dropZone.addEventListener('dragover', (ev) => {
		if (ev.dataTransfer?.types.includes('Files')) {
			ev.preventDefault();
			dropZone.classList.add('over');
		}
	});
	dropZone.addEventListener('dragleave', (ev) => {
		if (!dropZone.contains(ev.relatedTarget))
			dropZone.classList.remove('over');
	});
	dropZone.addEventListener('drop', (ev) => {
		dropZone.classList.remove('over');
		if (ev.dataTransfer?.files?.length) {
			ev.preventDefault();
			setFile(ev.dataTransfer.files[0]);
		}
	});

	syncFileUi();
	topBox.appendChild(dropZone);

	/* Bottom section: Run Records WTable */
	const recBar = E('div', { 'class': 'wb-is-secbar' }, [
		E('span', { 'style': 'display:inline-flex;align-items:center;gap:6px' }, [ wb.icon('list', 's12'), t('Run Records') ])
	]);
	const recWrap = E('div', { 'class': 'wb-is-table-wrap', 'style': 'min-height:160px' });

	const cols = [
		{ id: 'id', text: t('ID') },
		{ id: 'n', text: t('Name') },
		{ id: 't', text: t('Time') },
		{ id: 's', text: t('Status') },
		{ id: 'c', text: t('Description'), max: 380 }
	];

	const undoRecord = async (rec) => {
		const label = rec.name || rec.file || rec.title || rec.id;

		if (!await wb.dialog({
			title: t('Undo / Uninstall'),
			ok: t('Undo / Uninstall'),
			body: E('span', {}, [ t('Confirm undo record').replace('%s', label) ])
		}))
			return;

		await runStoreTask('unrun', { id: rec.id }, t('Undo / Uninstall') + ': ' + label, ctx, {
			mayChangeMenu: true,
			onFinish: () => store.loadRunRecords()
		});
	};

	const deleteRecordsRaw = async (recs) => {
		if (!recs.length)
			return;

		try {
			for (const r of recs)
				await storePost('del_record', { id: r.id });

			await store.loadRunRecords();
		}
		catch (e) {
			notify(ctx, t('Action failed') + ': ' + nat.clean(e), 'bad');
		}
	};

	const deleteRecords = async (recs) => {
		if (!recs.length)
			return;

		const label = recs.length == 1 ? (recs[0].name || recs[0].file || recs[0].id) : (recs.length + ' items');

		if (!await wb.dialog({
			title: t('Delete Record'),
			buttons: [
				{ text: t('Cancel'), value: false },
				{ text: t('Delete Record'), cls: 'red', value: true, focus: true }
			],
			body: E('span', {}, [ t('Confirm delete record').replace('%s', label) ])
		}))
			return;

		await deleteRecordsRaw(recs);
	};

	const table = new tbl.Table({
		key: 'n.istore.records',
		alwaysConfirm: true,
		onRemove: (rows) => deleteRecordsRaw(rows.map((r) => r.rec)),
		actions: (rows) => [
			{
				text: t('Undo / Uninstall'),
				enabled: rows.length == 1,
				click: () => undoRecord(rows[0].rec)
			},
			{
				text: t('Delete Record'),
				enabled: rows.length > 0,
				click: () => deleteRecords(rows.map((r) => r.rec))
			},
			{
				text: t('Refresh'),
				config: true,
				click: () => store.loadRunRecords()
			},
			{
				text: t('Task Log'),
				config: true,
				click: () => watchTask('istore', t('Task Log'), { ctx, attachOnly: true })
			}
		],
		oncopy: () => notify(ctx, t('Copied to clipboard'), 'ok', null, 1800)
	});

	recWrap.appendChild(table.el);
	root.append(topBox, recBar, recWrap);
	body.replaceChildren(root);

	const draw = () => {
		if (disposed)
			return;

		const rows = store.runRecords.map((rec, idx) => {
			const rid = String(rec.id ?? rec.record_id ?? idx);
			const name = String(rec.title || rec.name || rec.file || rec.filename || rec.package || rid);
			const tm = formatRecordTime(rec.time ?? rec.date ?? rec.created_at ?? rec.mtime ?? '');
			const st = String(rec.status ?? rec.state ?? rec.result ?? '');
			const desc = String(rec.desc || rec.description || rec.cmd || rec.path || '');

			return {
				id: rid,
				name,
				rec: Object.assign({ id: rid, name }, rec),
				cells: {
					id: { t: rid },
					n: { t: name, icon: 'file' },
					t: tm ? { t: tm } : '',
					s: st ? { t: st } : '',
					c: desc ? { t: desc } : ''
				}
			};
		});

		table.setModel(cols, rows, store.loadingRecords ? t('Loading...') : t('No run records'));
	};

	const unsub = store.subscribe(draw);

	draw();
	store.loadRunRecords();

	const refresh = () => store.loadRunRecords();
	const show = () => { store.loadRunRecords(); table.refresh(); };
	const dispose = () => {
		if (disposed) return;
		disposed = true;
		unsub();
		table.destroy();
	};

	return { refresh, show, dispose };
}

/* ----------------------------------------------------- Tab 4: Maintenance */

function parseBackupFeatures(raw) {
	let obj = raw;

	if (raw && typeof(raw.msg) == 'string') {
		try { obj = JSON.parse(raw.msg); } catch (e) {}
	}
	else if (typeof(raw) == 'string') {
		try { obj = JSON.parse(raw); } catch (e) {}
	}

	if (Array.isArray(obj)) {
		const s = obj.map((x) => String(x || '').toLowerCase());

		return {
			known: true,
			light: s.some((x) => x.includes('light')),
			local: s.some((x) => x.includes('local'))
		};
	}

	if (obj && typeof(obj) == 'object') {
		const keys = Object.keys(obj);

		if (keys.length) {
			const hasLight = obj.light ?? obj.light_backup ?? obj.lightBackup;
			const hasLocal = obj.local ?? obj.local_backup ?? obj.localBackup;

			if (hasLight !== undefined || hasLocal !== undefined) {
				return {
					known: true,
					light: isTruthy(hasLight),
					local: isTruthy(hasLocal)
				};
			}
		}
	}

	return { known: false, light: true, local: true };
}

function renderMaintTab(body, ctx) {
	ensureStyle();

	let disposed = false;
	const root = E('div', { 'class': 'wb-is-pane' });
	const scroll = E('div', { 'class': 'wb-is-scroll' });

	root.appendChild(scroll);
	body.replaceChildren(root);

	/* ---- Card 1: iStore Status & Self-Upgrade ---- */
	const verOut = E('input', { 'type': 'text', 'class': 'wbf wb-is-mono', 'readonly': true });
	const archOut = E('input', { 'type': 'text', 'class': 'wbf wb-is-mono', 'readonly': true });
	const uidOut = E('input', { 'type': 'text', 'class': 'wbf wb-is-mono', 'readonly': true });
	const upgState = E('span', { 'class': 'wb-is-badge wbi-tag muted' }, [ t('Not checked') ]);
	const upgDetail = E('span', { 'class': 'wb-is-fade' });

	const checkSelfBtn = wb.btn({
		icon: 'reload',
		text: t('Check Update'),
		click: async () => {
			checkSelfBtn.disabled = true;
			upgState.className = 'wb-is-badge wbi-tag info';
			upgState.textContent = t('Loading...');
			upgDetail.textContent = '';

			try {
				const r = await storeGet('check_self_upgrade');
				const hasUp = !!(r?.has_update || r?.upgradable || r?.need_upgrade || r?.update ||
					(r?.latest && store.uidInfo.version && compareVersion(r.latest, store.uidInfo.version) > 0) ||
					(r?.version && store.uidInfo.version && compareVersion(r.version, store.uidInfo.version) > 0) ||
					(typeof(r?.msg) == 'string' && /upgrad|new|update|available/i.test(r.msg) && !/no update|latest|up to date/i.test(r.msg)));
				const infoText = String(r?.latest || r?.version || r?.msg || r?.result || '').trim();

				upgState.className = 'wb-is-badge wbi-tag ' + (hasUp ? 'warn' : 'ok');
				upgState.textContent = hasUp ? t('Update available') : t('Up to date');
				upgDetail.textContent = infoText;
			}
			catch (e) {
				upgState.className = 'wb-is-badge wbi-tag bad';
				upgState.textContent = t('Failed');
				upgDetail.textContent = nat.clean(e);
			}
			finally {
				checkSelfBtn.disabled = false;
			}
		}
	});

	const doSelfBtn = wb.btn({
		icon: 'up',
		icls: 'white',
		text: t('Upgrade iStore'),
		cls: 'accent',
		click: async () => {
			if (!await wb.dialog({ title: t('Upgrade iStore'), ok: t('Upgrade'), body: E('span', {}, [ t('Confirm self upgrade') ]) }))
				return;

			await runStoreTask('do_self_upgrade', {}, t('Upgrade iStore'), ctx, {
				mayChangeMenu: true,
				onFinish: () => store.loadUid().then(syncUid)
			});
		}
	});

	const idxBtn = wb.btn({
		icon: 'reload',
		text: t('Update Index'),
		click: () => runStoreTask('update', { package: 'all' }, t('Update Index'), ctx)
	});

	const statusCard = E('div', { 'class': 'wb-is-card wbi-mcard' }, [
		E('div', { 'class': 'wb-is-card-h wbi-mcard-h' }, [
			E('span', { 'class': 'hl' }, [ wb.icon('store', 's12'), t('iStore Status & Self-Upgrade') ])
		]),
		E('div', { 'class': 'wb-is-card-b' }, [
			E('div', { 'class': 'wb-is-grid wbi-kv' }, [
				E('label', {}, [ t('iStore Version') ]), verOut,
				E('label', {}, [ t('Architecture') ]), archOut,
				E('label', {}, [ t('Device ID') ]),
				E('div', { 'class': 'wb-is-row' }, [
					uidOut,
					wb.btn({
						icon: 'copy',
						cls: 'flat edge',
						title: t('Copy'),
						click: async () => {
							if (uidOut.value && await wb.copyText(uidOut.value))
								notify(ctx, t('Copied to clipboard'), 'ok', null, 1800);
						}
					})
				]),
				E('label', {}, [ t('Upgrade Status') ]),
				E('div', { 'class': 'wb-is-row' }, [ upgState, upgDetail ])
			]),
			E('div', { 'class': 'wb-is-row' }, [ checkSelfBtn, doSelfBtn, idxBtn ])
		])
	]);

	/* ---- Card 2: Preferences ---- */
	const makePrefToggle = (key, action, paramName, titleKey, descKey, onChanged) => {
		const sw = wb.toggle('', store.prefs[key], async (on) => {
			sw.disabled = true;
			try {
				await storePost(action, { [paramName]: on ? '1' : '0' });
				store.prefs[key] = on;
				notify(ctx, t('Preference updated'), 'ok', null, 1800);
				onChanged?.(on);
			}
			catch (e) {
				sw.set(!on);
				notify(ctx, t('Action failed') + ': ' + nat.clean(e), 'bad');
			}
			finally {
				sw.disabled = false;
			}
		});

		const row = E('div', { 'class': 'wb-is-pref wbi-pref' }, [
			E('div', { 'class': 'wb-is-pref-t' }, [
				E('b', {}, [ t(titleKey) ]),
				E('span', { 'class': 'wb-is-fade' }, [ t(descKey) ])
			]),
			sw
		]);

		return { row, sw };
	};

	const prefDocker = makePrefToggle('hideDocker', 'toggle_docker', 'hide', 'Hide Docker Apps', 'Hide Docker Apps desc', () => store.emit());
	const prefArch = makePrefToggle('ignoreArch', 'toggle_arch', 'ignore', 'Ignore Architecture Check', 'Ignore Architecture Check desc');
	const prefIpv4 = makePrefToggle('ipv4', 'toggle_ipv4', 'ipv4', 'Prefer IPv4', 'Prefer IPv4 desc');

	const prefsCard = E('div', { 'class': 'wb-is-card wbi-mcard' }, [
		E('div', { 'class': 'wb-is-card-h wbi-mcard-h' }, [
			E('span', { 'class': 'hl' }, [ wb.icon('wrench', 's12'), t('Preferences') ])
		]),
		E('div', { 'class': 'wb-is-card-b' }, [ prefDocker.row, prefArch.row, prefIpv4.row ])
	]);

	/* ---- Card 3: Backup & Restore ---- */
	const backupNote = E('div', { 'class': 'wb-is-fade', 'hidden': true });

	const downloadLightBackup = async () => {
		try {
			const r = await fetch(storeUrl('get_light_backup_file'), { credentials: 'same-origin' });

			if (!r.ok)
				throw new Error('HTTP ' + r.status);

			const ct = r.headers.get('content-type') || '';

			if (ct.includes('application/json')) {
				const j = await r.json().catch(() => ({}));

				throw new Error(j.msg || j.error || t('Action failed'));
			}

			const blob = await r.blob();
			const cd = r.headers.get('content-disposition') || '';
			const fnMatch = /filename\*?=(?:UTF-8''|")?([^";\r\n]+)/i.exec(cd);
			const fname = fnMatch ? decodeURIComponent(fnMatch[1].replace(/"/g, '')) : 'istore-light-backup.tar.gz';
			const u = URL.createObjectURL(blob);
			const a = E('a', { 'href': u, 'download': fname });

			document.body.appendChild(a);
			a.click();
			a.remove();
			setTimeout(() => URL.revokeObjectURL(u), 3000);
		}
		catch (e) {
			notify(ctx, t('Action failed') + ': ' + nat.clean(e), 'bad');
		}
	};

	const lightBackupBtn = wb.btn({
		icon: 'down',
		text: t('Light Backup & Download'),
		click: async () => {
			lightBackupBtn.disabled = true;
			try {
				const res = await storePost('light_backup', {});
				/* Some versions run light_backup via taskd, others synchronously */
				const st = await getTaskStatus('istore').catch(() => null);

				if (st?.running) {
					const done = await watchTask('istore', t('Light Backup & Download'), { ctx });

					if (done?.exitCode === 0)
						await downloadLightBackup();
				}
				else if (res) {
					await downloadLightBackup();
				}
			}
			catch (e) {
				notify(ctx, t('Action failed') + ': ' + nat.clean(e), 'bad');
			}
			finally {
				lightBackupBtn.disabled = false;
			}
		}
	});

	const lightDlBtn = wb.btn({
		icon: 'export',
		text: t('Download Last Backup'),
		click: downloadLightBackup
	});

	const lightRestoreBtn = wb.btn({
		icon: 'import',
		text: t('Light Restore (.tar.gz)'),
		click: async () => {
			const f = await wb.pickFile('.tar.gz,.tgz,.gz');

			if (!f)
				return;

			if (!await wb.dialog({
				title: t('Light Restore (.tar.gz)'),
				ok: t('OK'),
				body: E('span', {}, [ t('Confirm light restore').replace('%s', f.name) ])
			}))
				return;

			lightRestoreBtn.disabled = true;
			try {
				await storeUpload('light_restore', f);
				await watchTask('istore', t('Light Restore (.tar.gz)') + ': ' + f.name, { ctx, mayChangeMenu: true });
			}
			catch (e) {
				notify(ctx, t('Action failed') + ': ' + nat.clean(e), 'bad');
			}
			finally {
				lightRestoreBtn.disabled = false;
			}
		}
	});

	const localDirInput = E('input', { 'type': 'text', 'class': 'wbf wb-is-mono', 'placeholder': '/mnt/...' });
	const localDevCombo = wb.combo({
		width: 150,
		value: '',
		placeholder: t('Mounted Devices'),
		items: [],
		onchange: (v) => { if (v) localDirInput.value = v.replace(/\/+$/, '') + '/istore-backup'; }
	});
	const saveDirBtn = wb.btn({
		icon: 'check',
		text: t('Save Path'),
		click: async () => {
			const p = localDirInput.value.trim();

			if (!p)
				return notify(ctx, t('Enter target path'), 'bad');

			saveDirBtn.disabled = true;
			try {
				await storePost('set_local_backup_dir_path', { path: p });
				store.localBackupDir = p;
				notify(ctx, t('Path saved'), 'ok', null, 2000);
				await loadBackupFiles();
			}
			catch (e) {
				notify(ctx, t('Action failed') + ': ' + nat.clean(e), 'bad');
			}
			finally {
				saveDirBtn.disabled = false;
			}
		}
	});

	const backupFilesCombo = wb.combo({
		width: 240,
		value: '',
		placeholder: t('No backups found'),
		items: [],
		onchange: () => { restoreLocalBtn.disabled = !backupFilesCombo.value; }
	});

	const localBackupBtn = wb.btn({
		icon: 'backup',
		text: t('Backup iStore'),
		click: async () => {
			if (!await wb.dialog({ title: t('Backup iStore'), ok: t('Backup iStore'), body: E('span', {}, [ t('Confirm local backup') ]) }))
				return;

			const p = localDirInput.value.trim();

			await runStoreTask('local_backup', p ? { path: p } : {}, t('Backup iStore'), ctx, {
				onFinish: () => loadBackupFiles()
			});
		}
	});

	const restoreLocalBtn = wb.btn({
		icon: 'reset',
		text: t('Restore iStore'),
		click: async () => {
			const chosen = backupFilesCombo.value;

			if (!chosen)
				return;

			if (!await wb.dialog({
				title: t('Restore iStore'),
				ok: t('Restore iStore'),
				body: E('span', {}, [ t('Confirm local restore').replace('%s', chosen) ])
			}))
				return;

			await runStoreTask('local_restore', { path: chosen, file: chosen }, t('Restore iStore'), ctx, { mayChangeMenu: true });
		}
	});
	restoreLocalBtn.disabled = true;

	const refreshBackupsBtn = wb.btn({
		icon: 'reload',
		cls: 'flat edge',
		title: t('Refresh'),
		click: () => loadBackupFiles()
	});

	const loadBackupFiles = async () => {
		try {
			const r = await storeGet('get_available_backup_file_list');
			let items = extractList(r);

			if (!items.length && typeof(r?.msg) == 'string' && r.msg.trim()) {
				try {
					const parsed = JSON.parse(r.msg);

					items = Array.isArray(parsed) ? parsed : extractList(parsed);
				}
				catch (e) {
					items = r.msg.split('\n').map((l) => l.trim()).filter(Boolean);
				}
			}

			const mapped = items.map((x) => {
				if (typeof(x) == 'string')
					return { value: x, text: x };

				if (x && typeof(x) == 'object') {
					const val = String(x.path || x.file || x.name || x.id || '').trim();
					const lbl = String(x.name || x.file || x.path || val).trim();

					return val ? { value: val, text: lbl, desc: formatRecordTime(x.time || x.mtime || '') } : null;
				}

				return null;
			}).filter(Boolean);

			if (!disposed) {
				store.backupFiles = mapped;
				backupFilesCombo.setItems(mapped, mapped[0]?.value || '');
				restoreLocalBtn.disabled = !backupFilesCombo.value;
			}
		}
		catch (e) {}
	};

	const lightRow = E('div', { 'class': 'wb-is-row' }, [ lightBackupBtn, lightDlBtn, lightRestoreBtn ]);
	const localGrid = E('div', { 'class': 'wb-is-grid wbi-kv' }, [
		E('label', {}, [ t('Local Backup Directory') ]),
		E('div', { 'class': 'wb-is-row' }, [ localDirInput, localDevCombo, saveDirBtn ]),
		E('label', {}, [ t('Available Backups') ]),
		E('div', { 'class': 'wb-is-row' }, [ backupFilesCombo, refreshBackupsBtn, localBackupBtn, restoreLocalBtn ])
	]);

	const backupCard = E('div', { 'class': 'wb-is-card wbi-mcard' }, [
		E('div', { 'class': 'wb-is-card-h wbi-mcard-h' }, [
			E('span', { 'class': 'hl' }, [ wb.icon('backup', 's12'), t('Backup & Restore') ])
		]),
		E('div', { 'class': 'wb-is-card-b' }, [ backupNote, lightRow, E('hr', { 'style': 'margin:2px 0' }), localGrid ])
	]);

	/* ---- Card 4: Docker Data Directory Migration ---- */
	const dockerStatusBox = E('div', { 'class': 'wb-is-msgbox wbi-json', 'hidden': true });
	const dockerTargetInput = E('input', { 'type': 'text', 'class': 'wbf wb-is-mono', 'placeholder': '/mnt/.../docker' });
	const dockerDevCombo = wb.combo({
		width: 170,
		value: '',
		placeholder: t('Mounted Devices'),
		items: [],
		onchange: (v) => { if (v) dockerTargetInput.value = v.replace(/\/+$/, '') + '/docker'; }
	});
	const dockerCheckBox = E('div', { 'class': 'wb-is-msgbox wbi-json', 'hidden': true });

	const checkDockerDir = async (silent) => {
		try {
			const r = await storeGet('docker_check_dir');

			if (disposed) return false;

			const msg = typeof(r) == 'string'
				? r
				: String(r?.msg || r?.path || r?.dir || r?.result || JSON.stringify(r)).trim();

			if (msg) {
				dockerStatusBox.hidden = false;
				dockerStatusBox.className = 'wb-is-msgbox wbi-json' + (r?.success === 0 || r?.ok ? ' ok' : '');
				dockerStatusBox.textContent = msg;
			}

			return true;
		}
		catch (e) {
			if (!silent && !disposed) {
				dockerStatusBox.hidden = false;
				dockerStatusBox.className = 'wb-is-msgbox wbi-json bad';
				dockerStatusBox.textContent = nat.clean(e);
			}

			return false;
		}
	};

	const dockerCheckStatusBtn = wb.btn({
		icon: 'reload',
		text: t('Check Status'),
		click: async () => {
			dockerCheckStatusBtn.disabled = true;
			await checkDockerDir(false);
			dockerCheckStatusBtn.disabled = false;
		}
	});

	const dockerCheckPathBtn = wb.btn({
		icon: 'check',
		text: t('Check Path'),
		click: async () => {
			const p = dockerTargetInput.value.trim();

			if (!p)
				return notify(ctx, t('Enter target path'), 'bad');

			dockerCheckPathBtn.disabled = true;
			try {
				const r = await storeGet('docker_check_migrate', { path: p });
				const ok = (r?.success === 0) || (r?.success === true) || (r?.ok === true) || (r?.code === 200);
				const msg = String(r?.msg || r?.message || r?.result || (ok ? t('Path valid for migration') : JSON.stringify(r))).trim();

				dockerCheckBox.hidden = false;
				dockerCheckBox.className = 'wb-is-msgbox wbi-json ' + (ok ? 'ok' : 'bad');
				dockerCheckBox.textContent = msg;
			}
			catch (e) {
				dockerCheckBox.hidden = false;
				dockerCheckBox.className = 'wb-is-msgbox wbi-json bad';
				dockerCheckBox.textContent = nat.clean(e);
			}
			finally {
				dockerCheckPathBtn.disabled = false;
			}
		}
	});

	const dockerMigrateBtn = wb.btn({
		icon: 'up',
		icls: 'white',
		text: t('Migrate Docker'),
		cls: 'accent',
		click: async () => {
			const p = dockerTargetInput.value.trim();

			if (!p)
				return notify(ctx, t('Enter target path'), 'bad');

			if (!await wb.dialog({
				title: t('Migrate Docker'),
				ok: t('Migrate Docker'),
				body: E('div', { 'style': 'max-width:calc(440 * var(--f))' }, [ t('Confirm docker migrate').replace('%s', p) ])
			}))
				return;

			await runStoreTask('docker_migrate', { path: p }, t('Migrate Docker') + ': ' + p, ctx, {
				onFinish: () => checkDockerDir(true)
			});
		}
	});

	const dockerCard = E('div', { 'class': 'wb-is-card wbi-mcard', 'hidden': true }, [
		E('div', { 'class': 'wb-is-card-h wbi-mcard-h has-rt' }, [
			E('span', { 'class': 'hl' }, [ wb.icon('docker', 's12'), t('Docker Data Directory Migration') ]),
			dockerCheckStatusBtn
		]),
		E('div', { 'class': 'wb-is-card-b' }, [
			dockerStatusBox,
			E('div', { 'class': 'wb-is-grid wbi-kv' }, [
				E('label', {}, [ t('Target Directory') ]),
				E('div', { 'class': 'wb-is-row' }, [ dockerTargetInput, dockerDevCombo ])
			]),
			dockerCheckBox,
			E('div', { 'class': 'wb-is-row' }, [ dockerCheckPathBtn, dockerMigrateBtn ])
		])
	]);

	scroll.append(statusCard, prefsCard, backupCard, dockerCard);

	const syncUid = () => {
		if (disposed)
			return;

		verOut.value = store.uidInfo.version || '-';
		archOut.value = store.uidInfo.arch || '-';
		uidOut.value = store.uidInfo.uid || '-';
		prefDocker.sw.set(store.prefs.hideDocker);
		prefArch.sw.set(store.prefs.ignoreArch);
		prefIpv4.sw.set(store.prefs.ipv4);
	};

	const loadMaintData = async () => {
		await store.loadUid();
		if (disposed)
			return;

		syncUid();

		/* Run maintenance CGI calls sequentially to avoid exhausting uhttpd's Lua CGI concurrency limit */
		const devs = await store.loadBlockDevices().catch(() => []);
		if (disposed)
			return;

		const bFeat = await storeGet('get_support_backup_features').catch(() => null);
		if (disposed)
			return;

		const bDir = await storeGet('get_local_backup_dir_path').catch(() => null);

		if (disposed)
			return;

		const devItems = devs.map((d) => ({ value: d.mount, text: d.mount, desc: d.desc }));

		localDevCombo.setItems(devItems, '');
		dockerDevCombo.setItems(devItems, '');

		if (bFeat) {
			const bf = parseBackupFeatures(bFeat);

			store.backupFeatures = bf;
			if (bf.known && (!bf.light || !bf.local)) {
				backupNote.hidden = false;
				backupNote.textContent = t('Backup feature unsupported');
				lightRow.hidden = !bf.light;
				localGrid.hidden = !bf.local;
			}
		}

		const dirVal = String(bDir?.path || bDir?.dir || bDir?.msg || bDir?.result || '').trim();

		if (dirVal && !localDirInput.value)
			localDirInput.value = dirVal;

		await loadBackupFiles();

		/* Show Docker migration card if Docker binary, menu, or docker_check_dir reports present */
		const hasDockerMenu = nat.hasPage?.('admin/docker') || nat.hasPage?.('admin/services/docker');
		const hasDocker = store.features.hasDocker || hasDockerMenu;

		if (hasDocker) {
			dockerCard.hidden = false;
			checkDockerDir(true);
		}
		else {
			const ok = await checkDockerDir(true);

			if (!disposed && ok && !dockerStatusBox.hidden && !/not\s+(?:found|installed)|no\s+docker/i.test(dockerStatusBox.textContent))
				dockerCard.hidden = false;
		}
	};

	const unsub = store.subscribe(syncUid);

	syncUid();
	loadMaintData();

	const refresh = () => loadMaintData();
	const show = () => { syncUid(); };
	const dispose = () => {
		if (disposed) return;
		disposed = true;
		unsub();
	};

	return { refresh, show, dispose };
}

/* ----------------------------------------------------------- registration */

let registered = false;

return baseclass.extend({
	__init__() {
		if (registered)
			return;

		registered = true;
		registerI18n();

		pages.registerPlace?.({ 'admin/store': 140, 'admin/store/pages': 140 });
		pages.registerMenu?.([ [ 140, 'istore' ] ]);
		pages.registerIcons?.([ [ /^admin\/store/, 'store' ] ]);

		nat.define({
			id: 'istore',
			title: 'iStore',
			icon: 'store',
			custom: true,
			w: 960,
			h: 600,
			width: 960,
			height: 600,
			minW: 640,
			minH: 400,
			pages: {
				'admin/store': 'all',
				'admin/store/pages': 'all'
			},
			tabs: [
				{ id: 'installed', title: 'Installed', render: renderInstalledTab },
				{ id: 'all', title: 'All Apps', render: renderAllAppsTab },
				{ id: 'manual', title: 'Manual Install', render: renderManualTab },
				{ id: 'maint', title: 'Maintenance', render: renderMaintTab }
			]
		});
	}
});
