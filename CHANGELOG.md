# 更新日志

发版时，与 `Makefile` 中 `PKG_VERSION` 对应的一节会成为 Release 说明。

## 2.0.2

WinBox 3.43 Legacy `miw` 引擎逐像素 1:1 复刻与 WinBox 4 QML 全细节深度补齐：

- **WinBox 3.43 Legacy (`luci-theme-winbox-legacy`) 逐像素 1:1 还原**：
  - **原版 `miw` GDI 窗口与控件度量**：逐像素对齐 5px 双黑边灰框 + 21px 非加粗 `#4D4FCC` 激活标题栏（失焦 `#C0C0C0`）、`miw` 特有的蚀刻凹槽凸起按钮边框、3D `TabbedPane` 包裹页签框、顶栏 `Undo -> Redo | Safe Mode -> Session` 顺序与右侧真实 CPU 负载 3px 分段绿色 LED 指示条（`#316D19` / `#42DF42` / `#315119`）。
  - **原版无损 RouterOS 16×16 侧边栏与文件图标**：逐像素无损提取全部 22 枚 RouterOS WinBox 3 16×16 像素图标与 `winbox64.exe` 全部 62 张 PE 位图；侧边栏悬停/按下纯 3D 凹凸框（不改底色），首项新增原生 **Quick Set** 双栏配置窗口，窗口高度不足时自动收纳底部溢出项至 `"More"` 级联子菜单。
  - **1:1 原版 `ConnectWindow` 登录器**：`File / Tools` 双菜单（含 `Advanced Mode`、`Show Credits` 许可证视图）、可编辑历史 `Connect To:` 下拉框、`[Add/Set] | ... [Connect To RoMON] | [Connect]` 底部动作栏、凹陷连接状态条及无复选框 `Managed / Neighbors` 页签。
  - **1:1 Win32 表格、表单、2D 网格图表与纯画布终端**：移除表格复选框列与杂乱小图标，还原 `N items out of M (K selected)` 凹陷状态栏、`Find` 子串高亮跳转（不隐藏行）、双级排序三角、表头右上角 `Show Columns` 菜单、一体式 `;;; ` 注释行、完整右键菜单（含 `Detail Mode`）；表单密码框移除眼睛按钮，还原 `BMP_0325/0326` 与 `BMP_0444..0449` 可选/多值折叠三角、`ToolWin` 与内嵌 LuCI 右侧竖排动作按钮栏、内嵌 iframe Legacy 图标加载、`#0000FF/#FF0000` 2D 方格竖条流量图，以及无顶栏白底黑字 + `#FF82C6` 粉色块光标 + 原版 16 色 ANSI 终端。
  - **四大发行版 Addons Win32 控件化**：将 `iStore`、`PonWrt`、`ZWRT`、`LEDE` 在 Legacy 模式下的扁平卡片、圆点胶囊徽章、SaaS 指标块与进度条全部重构为标准 Win32 `<fieldset>` 蚀刻分组框、18px 凹陷 `StaticBox` 状态框与分段式进度条。
- **WinBox 4 (`luci-theme-winbox`) QML & 矢量全细节对齐**：
  - **登录页 (`LoginView.qml`) 与重连页 (`ReconnectView.qml`)**：新增原版 `WinboxLogin_Dark.png` / `WinboxLogin_Light.png` 双六边形挂锁插画、右栏 `Saved / Neighbors` 双页签、左栏 `WLineHoriz` 分割线、`100%` 宽 `Workspace` / `Group` 下拉框、`Comment` 输入框与 `open in new` 复选框、顶栏扁平单色品牌标与 `New WinBox` 按钮；修复暗色重连卡片背景色（`#293139`）、保留顶栏并补齐蓝色 `Close` / `Cancel` 按钮。
  - **MDI 窄窗标签折叠 (`WTabBar.qml`)、内嵌 LuCI 与控件细节**：修复窄窗口下标题栏内联标签自动折叠与 `▾` 菜单 `"Show All"` 标签显隐复选框；彻底修复内嵌 LuCI 信道分析与实时流量 SVG 内联白底黑框及底栏 `Apply / OK` 脏状态蓝色高亮；补齐 `FilledCheck` / `NoTrack` / `Redirect` / `Neighbours` / `VirtualMachine` 等原版 SVG、`System_12x12` `0.94px` 细齿描边、表格标志列小旗表头、锚定式 `Comment` 气泡框、`Files` 顶部 `FolderBreadcrumbBar` 面包屑路径栏、橙色文件夹图标与 `WFileTransfer` 传输进度框、三页签 `AppAboutPopup`、`SettingsPopup` 完整项、双版本 `localStorage` 隔离、无顶栏 `TerminalView` 及 6 国语言 1,193 条完整词条。

## 2.0.1

全量 1:1 美术还原、双版本（WinBox 4 + WinBox 3.43 Legacy）、全发行版模块化分包与原生插件适配：

- **WinBox 4 1:1 原始矢量与 QML 细节还原**：全套从原版 WinBox 4 资源提取的 62 张 20×20 + 68 张 12×12 四通道 SVG 图标，精确对齐侧边栏、开关、筛选框、内联注释、弹出菜单与滚动条行为。
- **WinBox 3.43 Legacy 双版本 1:1 复刻（`luci-theme-winbox-legacy`）**：原版 `bmp_0404.png` 侧边横幅、`icon_0004.png` 32×32 蓝球图标、62 组原版 Win10 系统色重映射位图（含实心激活态与镂空浮雕禁用态）、全界面 `EDGE_ETCHED` 按钮、右上角 14×16 绿色分段 LED 流量表、纯文本二级子菜单、60/40 分栏登录器，支持一键在 WinBox 4 与 WinBox 3.43 Legacy 间无缝切换。
- **模块化 7 分包（`.ipk` + `.apk`）与全发行版兼容**：同时支持 OpenWrt 18.06–25.12 / LEDE / ImmortalWrt / ZWRT / iStoreOS / PonWrt，双模板（ucode `.ut` + Lua `.htm`）、双防火墙（`fw3/iptables` + `fw4/nftables`）、双包管理器（`opkg` + `apk`）与原生 WebSocket `ttyd` 终端。
  - `luci-theme-winbox-addon-istore`：原生适配 iStore 应用商店、DiskMan 磁盘管理与首页。
  - `luci-theme-winbox-addon-zwrt`：原生适配 ZWRT PON 光口接入、FTTR 全光组网、Mesh 组网、IPTV、Lumen/Prism/FlowProxy、SQM 与固件更新。
  - `luci-theme-winbox-addon-ponwrt`：原生适配 PonWrt（Airoha AN7581/AN7583）`luci-app-pon` 全部 5 个页签（含 5 项 SFF-8472 DDM 光遥测、OMCI/EPON OAM、Datapath/Events、板级数据与硬件身份顺序刷写、诊断抓包）及 `luci-app-iptv`。
  - `luci-theme-winbox-addon-lede`：原生适配 LEDE/ImmortalWrt 常用插件（Turbo ACC、Docker、OpenClash/PassWall/SSR+/HomeProxy、AdGuardHome、UPnP、DDNS、SQM、SMB/NAS、WoL、定时重启等）。
- **6 语言 i18n 与 WinBox ↔ LuCI 系统语言双向同步**：内置英文、简体中文、繁体中文、法语、西班牙语、俄语及自定义语言包导入导出接口；切换语言自动同步 `uci luci.main.lang`，缺失对应 LuCI 语言包时自动回落英文。
- **嵌页与图表全面修复**：修复 Usteer 多标签重叠与说明窄列、信道分析（Channel Analysis）与实时图表暗色画布/隐藏标签信道刻度错位/双表重叠、nftables 规则换行、接口矢量图标以及缓存版本刷新。

## 2.0.0

首个公开版本。

- 近 30 个原生窗口，直接读写 ubus / UCI：无线、接口、WireGuard、网桥、IP、防火墙、DHCP、DNS、路由、日志、文件、软件包、Ping 等。
- 「确定」立即生效，`Ctrl+Z` 可以逐步撤销已经生效的配置修改。
- 安全模式：修改导致路由器失联时自动恢复之前的配置。
- 多窗口桌面、工作区、菜单搜索、明暗主题、中文界面、手机布局。
- 没有原生窗口的 LuCI 页面和第三方插件自动以同样的窗口方式显示。

在 OpenWrt 25.12.6 虚拟机上完成了功能测试。24.10 只做过自动安装测试，尚未在真实路由器上测试。
