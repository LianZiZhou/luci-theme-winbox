# Screenshots & Feature Preview / 界面截图与特性预览

**English** | **[简体中文](#winbox-4-core--features--winbox-4-核心界面与特性)** | **[Back to README / 返回 README](README.md)**

> All screenshots were captured at **1440×900** viewport on live OpenWrt / ImmortalWrt 25.12, OpenWrt 23.05, and ZWRT hardware routers.
> Hardware serial numbers, MAC addresses, and OLT/ONU identifiers have been blurred for privacy.
>
> 所有截图均在 OpenWrt / ImmortalWrt 25.12、OpenWrt 23.05 及 ZWRT 实机路由器上以 **1440×900** 分辨率采集。
> 硬件序列号、MAC 地址及 OLT/ONU 标识信息均已做打码脱敏处理。

---

## Table of Contents / 目录

1. [WinBox 4 Core & Features / WinBox 4 核心界面与特性](#winbox-4-core--features--winbox-4-核心界面与特性)
2. [WinBox 3.43 Legacy Edition / WinBox 3.43 经典版](#winbox-343-legacy-edition--winbox-343-经典版)
3. [Native Status & Hardware Monitoring / 原生状态与硬件监控](#native-status--hardware-monitoring--原生状态与硬件监控)
4. [ZWRT PON Optical & Hardware Bridge / ZWRT PON 光口与硬件桥接](#zwrt-pon-optical--hardware-bridge--zwrt-pon-光口与硬件桥接)
5. [ZWRT, iStore & System Custom Pages / ZWRT、iStore 与系统自定义页面](#zwrt-istore--system-custom-pages--zwrtistore-与系统自定义页面)

---

## WinBox 4 Core & Features / WinBox 4 核心界面与特性

### Login Screen (Dark Mode) / 登录界面（暗色模式）
`Saved` & `Neighbors` dual-tab list, workspace selector, group/comment fields, and dual-hexagon padlock artwork.
支持已保存列表与邻居发现双页签、工作区选择、分组与备注字段及原版风格双六边形挂锁插画。

![WinBox 4 Login Dark](screenshots/wb4-login-dark.png)

### Multi-Window MDI Desktop (Dark Mode) / 多窗口 MDI 桌面（暗色模式）
Simultaneous `Interfaces`, `IP -> Firewall`, and `System -> Resources` (live CPU chart) windows with Safe Mode and Undo/Redo in the top bar.
同时打开「接口」「防火墙」与「系统资源（实时 CPU 折线图）」多窗口，顶栏集成安全模式与撤销/重做。

![WinBox 4 Dark Desktop](screenshots/wb4-desktop-dark.png)

### Multi-Window MDI Desktop (Light Mode) / 多窗口 MDI 桌面（亮色模式）
Full Light Mode palette matching WinBox 4's `WStyle.qml` light tokens.
完整适配 WinBox 4 亮色主题配色体系。

![WinBox 4 Light Desktop](screenshots/wb4-desktop-light.png)

### Native Status Window (OpenWrt / ImmortalWrt 25.12) / 原生状态窗口
Responsive multi-tab `Status` window directly below `Quick Set`, displaying physical port cards, system telemetry, memory, and storage bars.
固定在「快速设置」正下方的自适应多标签状态窗口，展示物理端口卡片、系统信息、内存与存储占用进度条。

![WinBox 4 Status](screenshots/wb4-status.png)

### Quick Set / 快速设置
Dual-column router quick configuration for WAN, LAN, DHCP, NAT, and system identity.
双栏快速配置窗口，一站式管理 WAN、LAN、DHCP、NAT 与设备标识。

![WinBox 4 Quick Set](screenshots/wb4-quickset.png)

### Settings Drawer (Theme, Scale & i18n) / 设置抽屉（主题、缩放与多语言）
Live Dark/Light/Auto toggle, table & form behavior options, UI font/scaling, 6-language i18n selector, and WinBox 4 ↔ Legacy theme switch.
支持明暗/自动主题切换、表格与表单行为微调、界面字号缩放、6 国语言切换及 WinBox 4 / Legacy 一键切换。

![WinBox 4 Settings](screenshots/wb4-settings.png)

### Files Manager / 文件管理
`FolderBreadcrumbBar` navigation, orange folder icons, drag-and-drop upload, inline text editor, and backup/restore actions.
配备面包屑路径栏、橙色文件夹图标、拖拽上传、文本在线编辑及备份/恢复操作。

![WinBox 4 Files](screenshots/wb4-files.png)

### System Packages (`apk` & `opkg`) / 软件包管理
Virtual-scrolled package list with top-bar green `Updates` badge, installed/available tabs, and instant filtering.
虚拟滚动软件包列表，顶栏显示绿色可更新徽章，支持已安装/可用列表与实时筛选。

![WinBox 4 Packages](screenshots/wb4-packages.png)

### Diagnostic Tools (`Tools -> Ping`) / 网络诊断工具（Ping）
Real-time ping results table with optional fields (`+` / `-`) and summary statistics.
实时 Ping 结果表，支持选填参数折叠展开与丢包/延迟汇总统计。

![WinBox 4 Tools Ping](screenshots/wb4-tools-ping.png)

### Native WebSocket Terminal (`New Terminal`) / 原生 WebSocket 终端
Borderless embedded `ttyd` terminal window inside the MDI workspace.
无冗余顶栏的原生内嵌 `ttyd` 终端窗口，直接融入 MDI 工作区。

![WinBox 4 Live Terminal](screenshots/wb4-terminal.png)

---

## WinBox 3.43 Legacy Edition / WinBox 3.43 经典版

### WinBox v3.43 Loader (`ConnectWindow`) / 经典登录器
1:1 classic Win32 `File / Tools` menubar, `Managed / Neighbors` tabs, `Connect To:` history combo, and sunken status bar.
1:1 复刻经典 Win32 `File / Tools` 菜单栏、`Managed / Neighbors` 页签、连接历史下拉框与凹陷状态条。

![WinBox 3.43 Legacy Login](screenshots/legacy-login.png)

### Classic `miw` Multi-Window Desktop / 经典 `miw` 多窗口桌面
Pixel-faithful `#4D4FCC` active titlebars, 3D raised/sunken bevels, RouterOS 16×16 sidebar icons, and segmented green CPU LED indicator.
逐像素还原 `#4D4FCC` 激活标题栏、3D 凹凸立体边框、经典 16×16 侧边栏图标及右上角绿色分段式 CPU 负载 LED 条。

![WinBox 3.43 Legacy Desktop](screenshots/legacy-desktop.png)

### Classic Quick Set / 经典快速设置
Win32 `<fieldset>` etched groupboxes with right-aligned vertical action buttons (`OK`, `Cancel`, `Apply`, `Reset`).
采用经典 Win32 蚀刻分组框与右侧竖排动作按钮栏。

![WinBox 3.43 Legacy Quick Set](screenshots/legacy-quickset.png)

---

## Native Status & Hardware Monitoring / 原生状态与硬件监控

Captured on real ZWRT hardware (multi-port 2.5GbE + FTTR optical gateway):
在 ZWRT 实机多口 2.5GbE + FTTR 光网关上采集：

### Overview / 状态概览
Physical port cards (`fttr0`, `lan1`–`lan4`) with link speed, firewall zone/bridge mapping, real-time TX/RX, NPU/Flow counters, SoC temperature, memory, storage, and IPv4/IPv6 uplink cards.
物理端口图形卡片（速率、防火墙区域/桥接映射、实时收发速率）、NPU 卸载流数、SoC 温度、内存/存储进度条与 IPv4/IPv6 上联状态卡片。

![ZWRT Status Overview](screenshots/zwrt-status-overview.png)

### Port Status & Hardware Counters / 端口状态与硬件计数
Full-width responsive port cards paired with detailed hardware RX/TX byte, packet, multicast, error, and drop counters.
全幅自适应端口卡片搭配完整物理端口硬件收发字节、数据包、多播与错包/丢包明细表。

![ZWRT Status Ports](screenshots/zwrt-status-ports.png)

### Online Hosts & DHCP Leases / 在线设备与 DHCP 租约
Live online host tracking with per-client rate limiting and one-click static IP reservation (MAC redacted).
在线设备实时监控，支持单终端限速与一键设为静态租约（MAC 地址已打码）。

![ZWRT Status DHCP](screenshots/zwrt-status-dhcp.png)

### Wireless Status / 无线速率与终端
Radio cards (`radio0` / `radio1`) and associated wireless stations table.
无线射频状态卡片与已关联无线终端速率/信号表。

![ZWRT Status Wireless](screenshots/zwrt-status-wireless.png)

### DDNS & Active UPnP Redirects / 动态 DNS 与 UPnP
Unified view of DDNS updater status and active UPnP port mappings.
集中展示动态 DNS 更新状态与当前生效的 UPnP 端口重定向。

![ZWRT Status Services](screenshots/zwrt-status-services.png)

---

## ZWRT PON Optical & Hardware Bridge / ZWRT PON 光口与硬件桥接

### Link & Optical Telemetry (SFF-8472 DDM) / 链路与光功率遥测
ONU state badges, 5-channel SFF-8472 DDM optical meters (RX/TX power, bias current, temperature, voltage), BOSA calibration metadata, 8 PHY/Security flags (`LOS/OPSD/TX/PLL/CDR/SYNC/KEYS/MIC`), protocol counters, and live optical/traffic graphs (SN, OLT, ONU ID, EqD & PON tag redacted).
ONU 状态徽章、5 项 SFF-8472 DDM 光功率/偏置/温度/电压仪表、BOSA 校准信息、8 路物理层与安全信号灯、协议计数器及光功率/实时流量曲线（序列号、OLT、ONU ID、EqD 与 PON 标签已打码）。

![ZWRT PON Optical](screenshots/zwrt-pon-optical.png)

### Datapath & Bindings (D-13 Hardware Bridge) / 数据通道与绑定（D-13 硬件桥接）
OLT-provisioned XGEM/T-CONT/VLAN flow table, PPU D-13 Layer-2 optical hardware bridge acceleration table, and one-click WAN / IPTV / D-13 Trunk binding actions.
OLT 下发 XGEM/T-CONT/VLAN 流表、D-13 全光二层硬件桥接加速表，以及一键绑定 WAN / IPTV / D-13 VLAN Trunk 动作栏。

![ZWRT PON Datapath](screenshots/zwrt-pon-datapath.png)

### Custom Parameters & Factory Identity / 自定义参数与出厂身份
Factory hardware identity bar (SN & MAC redacted), PON mode selector, OLT authentication parameters, ONU ME257 identity, and enhanced security / OMCI channel settings.
出厂硬件标识条（SN 与 MAC 已打码）、PON 工作模式、OLT 认证参数、ONU 设备标识及安全握手/OMCI 通道配置。

![ZWRT PON Parameters](screenshots/zwrt-pon-params.png)

### Diagnostics & Live OMCI Frame Capture / 诊断与 OMCI 实时抓包
Live `/dev/zte-pon` OMCI frame capture ring with TX/RX direction indicators, MIC verification, managed entity decoding, and factory partition backup buttons.
实时 OMCI 抓包环，支持收发方向标识、MIC 校验、管理实体解码以及出厂参数/校准分区一键备份。

![ZWRT PON Diagnostics](screenshots/zwrt-pon-diag.png)

---

## ZWRT, iStore & System Custom Pages / ZWRT、iStore 与系统自定义页面

| WiFi / 无线 | FTTR Optical Networking / FTTR 全光组网 |
|---|---|
| ![ZWRT WiFi](screenshots/zwrt-wifi.png) | ![ZWRT FTTR](screenshots/zwrt-fttr.png) |

| Mesh Networking / Mesh 组网 | IPTV Dedicated Network / IPTV 专网 |
|---|---|
| ![ZWRT Mesh](screenshots/zwrt-mesh.png) | ![ZWRT IPTV](screenshots/zwrt-iptv.png) |

| Usteer Roaming / Usteer 漫游 | ZTE Smart SQM / ZTE 智能流控 |
|---|---|
| ![ZWRT Usteer](screenshots/zwrt-usteer.png) | ![ZWRT SQM](screenshots/zwrt-sqm.png) |

| Prism Proxy / Prism 代理 | FlowProxy Splitting / FlowProxy 分流 |
|---|---|
| ![ZWRT Prism](screenshots/zwrt-prism.png) | ![ZWRT FlowProxy](screenshots/zwrt-flowproxy.png) |

| Lumen Gateway / Lumen 网关 | Firmware Update / 固件更新 |
|---|---|
| ![ZWRT Lumen](screenshots/zwrt-lumen.png) | ![ZWRT Firmware Update](screenshots/zwrt-fwupdate.png) |

| System Health Sensors / 健康状态传感器 | CPU Frequency Scaling / CPU 频率调节 |
|---|---|
| ![ZWRT Health](screenshots/zwrt-health.png) | ![ZWRT CPU Freq](screenshots/zwrt-cpufreq.png) |

| LED Configuration / LED 指示灯 | iStore App Store / iStore 应用商店 |
|---|---|
| ![ZWRT LED](screenshots/zwrt-led.png) | ![iStore Apps](screenshots/istore-apps.png) |
