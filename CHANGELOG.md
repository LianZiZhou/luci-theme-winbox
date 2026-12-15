# 更新日志

发版时，与 `Makefile` 中 `PKG_VERSION` 对应的一节会成为 Release 说明。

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
