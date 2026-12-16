# luci-theme-winbox

[![Release](https://img.shields.io/github/v/release/LianZiZhou/luci-theme-winbox)](https://github.com/LianZiZhou/luci-theme-winbox/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/LianZiZhou/luci-theme-winbox/release.yml?branch=main)](https://github.com/LianZiZhou/luci-theme-winbox/actions/workflows/release.yml)
[![License](https://img.shields.io/github/license/LianZiZhou/luci-theme-winbox)](LICENSE)

**English** | **[简体中文](#简体中文)** | **[Screenshots & Preview / 完整截图预览](PREVIEW.md)**

---

<a id="english"></a>

## English

> Turn OpenWrt's LuCI web interface into a **WinBox 4** and **WinBox 3.43 Legacy** dual-edition multi-window desktop: live virtual-scroll tables, independent MDI object windows, instant apply with step-by-step Undo/Redo, Safe Mode auto-rollback, 6 built-in languages, and modular distribution addons.

### Preview

| WinBox 4 (Dark Mode) | WinBox 3.43 Legacy |
|---|---|
| ![WinBox 4 Dark Desktop](screenshots/wb4-desktop-dark.png) | ![WinBox 3.43 Legacy Desktop](screenshots/legacy-desktop.png) |

| Native Hardware Status | ZWRT PON Optical & DDM |
|---|---|
| ![Native Status Overview](screenshots/zwrt-status-overview.png) | ![PON Link & Optical](screenshots/zwrt-pon-optical.png) |

> See **[PREVIEW.md](PREVIEW.md)** for the complete **36-screenshot gallery** (1440×900) covering WinBox 4 Dark/Light themes, WinBox 3.43 Legacy, Login loaders, Native Status, PON Optical/Datapath/OMCI, Terminal, Files, Packages, Tools, and all custom addon pages.

### Key Features

- **Dual-Edition 1:1 Desktop Experience**:
  - **WinBox 4 (`luci-theme-winbox`)**: Dark & Light modes, dynamic `uiSize`/`spacingSize` scaling, MDI multi-window workspace, dual-tone icons, live inline charts, and `FolderBreadcrumbBar` file manager.
  - **WinBox 3.43 Legacy (`luci-theme-winbox-legacy`)**: Classic Win32 `miw` 3D bevels, `#4D4FCC` active titlebars, `Undo -> Redo | Safe Mode -> Session` topbar with segmented green CPU LED bar, classic `ConnectWindow` loader, and instant one-click theme switching.
- **Instant Apply, Undo/Redo & Safe Mode**:
  - Clicking **OK / Apply** applies changes immediately—no separate "Save & Apply" workflow.
  - Step-by-step **Undo / Redo** (`Ctrl+Z` / `Ctrl+Shift+Z`) backed by `System -> History`.
  - **Safe Mode** automatically rolls back configuration changes (~90s) if the router becomes unreachable.
- **30+ Native Windows + Seamless LuCI Embedding**:
  - Native ubus/UCI windows for **Quick Set, Status (Overview / Port Status / Online Hosts & DHCP / Wireless / DDNS & UPnP), WiFi, Interfaces, WireGuard, Bridge, IP (Addresses, ARP, DHCP, DNS, Firewall, Routes, Services), IPv6, System (Backup, Clock, Disks, Health, History, Identity, LEDs, Logging, Packages, Password, Processes, Resources, Scheduler, Startup, SSH Keys, Users), Files, Log, Tools (Ping, Traceroute, Lookup, Torch, Sniffer, IP Scan, WoL, Traffic), and New Terminal (WebSocket `ttyd`)**.
  - Any third-party LuCI app automatically renders inside MDI windows with matching styling—no adaptation required.
- **Cross-Distro & Cross-Version Compatibility**:
  - Supports **OpenWrt 18.06–25.12**, **ImmortalWrt**, **LEDE**, **iStoreOS**, **ZWRT**, and **PonWrt**.
  - Dual templates (`ucode .ut` + `Lua .htm`), dual firewall (`fw3/iptables` + `fw4/nftables`), and dual package managers (`opkg` + `apk`).
- **6 Built-in Languages + Runtime Language Pack API**:
  - Built-in `English`, `简体中文`, `繁體中文`, `Français`, `Español`, `Русский` with bidirectional LuCI language sync and JSON import/export. See [docs/i18n.md](docs/i18n.md).

### Modular Packages

All 7 packages are published as both `.apk` (OpenWrt 25.12+) and `.ipk` (OpenWrt 24.10 and earlier) on [GitHub Releases](https://github.com/LianZiZhou/luci-theme-winbox/releases/latest):

| Package | Description |
|---|---|
| `luci-theme-winbox` | Core WinBox 4 multi-window desktop theme (required) |
| `luci-theme-winbox-legacy` | Companion WinBox 3.43 Legacy visual edition |
| `luci-theme-winbox-addon-istore` | Native windows for iStore App Store, DiskMan & QuickStart |
| `luci-theme-winbox-addon-zwrt` | Native windows for ZWRT PON/Optical, FTTR, Mesh, IPTV, SQM, Prism, FlowProxy, Lumen & Firmware Update |
| `luci-theme-winbox-addon-ponwrt` | Native windows for PonWrt (Airoha AN7581/AN7583) `luci-app-pon` (5 tabs) & `luci-app-iptv` |
| `luci-theme-winbox-addon-lede` | Native windows for LEDE/ImmortalWrt plugins (Turbo ACC, Docker, OpenClash/PassWall/SSR+/HomeProxy, AdGuardHome, UPnP, DDNS, SQM, SMB/NAS, WoL, etc.) |
| `luci-theme-winbox-addons` | Meta-package installing all 4 distribution addons together |

### Installation

Download the `.apk` or `.ipk` packages from [Releases](https://github.com/LianZiZhou/luci-theme-winbox/releases/latest) and upload them to `/tmp` on your router.

**OpenWrt 25.12+ (`apk`):**

```sh
apk add --allow-untrusted /tmp/luci-theme-winbox-*.apk
```

**OpenWrt 24.10 and earlier (`opkg`):**

```sh
opkg install /tmp/luci-theme-winbox_*.ipk
```

The theme activates automatically after installation—just refresh or log in again. Uninstalling automatically falls back to Bootstrap (or another installed theme).

### Usage & Keyboard Shortcuts

- **Single-click** a sidebar item to open a window; **double-click** a table row to open its independent object window.
- Optional form fields appear collapsed as `+`; click to expand.
- Drag & drop files directly into the **Files** window to upload; double-click text files to edit inline.

| Shortcut | Action | Shortcut | Action |
|---|---|---|---|
| `Alt+F` | Search menu | `Ctrl+F` | Find in table |
| `Alt+S` / `Alt+A` | Switch windows | `Insert` / `Delete` | New / Remove item |
| `Alt+W`, `Esc` | Close window | `Ctrl+E` / `Ctrl+Shift+E` | Enable / Disable |
| `Alt+PgUp` / `Alt+PgDn` | Switch tabs | `Ctrl+M` | Edit comment |
| `Ctrl` + `+` / `-` / `0` / Wheel | Scale UI | `Enter` | Open row; OK in object window |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / Redo | `F5` | Refresh active window |

### Architecture & Building

```text
ucode/template/themes/winbox/            ucode templates & login view (OpenWrt 23.05+)
root/usr/lib/lua/luci/view/themes/       Lua templates (OpenWrt 18.06-22.03)
htdocs/luci-static/winbox/               WinBox 4 CSS, fonts, logo
htdocs/luci-static/resources/winbox/     Core JS modules (shell, data, native, form, table, mdi, wb, frame, pages, net, ip, sys, pkg, icons, i18n, lang_*)
legacy/                                  WinBox 3.43 Legacy skin, icons & templates
addons/{istore,zwrt,ponwrt,lede}/        Modular distribution addons + rpcd ACLs
docs/                                    UI specification & i18n guide
screenshots/                             Redacted 1440x900 screenshots
tools/                                   build.mjs, check.mjs, subset-font.mjs, test-install.sh
```

- **Package locally**: `node tools/build.mjs` (Node.js 20+, zero dependencies) — outputs all 7 `.apk` and `.ipk` packages to `dist/`.
- **Validate**: `node tools/check.mjs`.
- **OpenWrt Buildroot / SDK**: Copy this repository into `package/` (with the `luci` feed installed) and select `luci-theme-winbox` in `make menuconfig`.
- **Release**: Bump `PKG_VERSION` in `Makefile` and `ver` in `header.ut` / `header.htm`, add a matching section in `CHANGELOG.md`, and push to `main`. GitHub Actions builds, tests installation/login/removal in OpenWrt 24.10 & 25.12 containers, and publishes the Release automatically.

### Permissions & License

- **rpcd ACLs**: Includes `luci-theme-winbox` (ubus APIs for native windows) and `luci-theme-winbox-files` (full filesystem access for the Files window), plus per-addon ACLs. `root` has full access by default; restricted users require explicit grants in `/etc/config/rpcd`.
- **License**: Code and redrawn icons are licensed under **Apache-2.0**. Bundled Inter and JetBrains Mono fonts are licensed under **SIL OFL 1.1**.
- **Disclaimer**: *WinBox* and *MikroTik* are trademarks of SIA Mikrotīkls. This is an independent community project and is neither affiliated with nor endorsed by MikroTik.

---

<a id="简体中文"></a>

## 简体中文

> 将 OpenWrt 的 LuCI 网页管理界面打造为 **WinBox 4** 与 **WinBox 3.43 Legacy** 双版本多窗口桌面：虚拟滚动实时表格、独立 MDI 对象窗口、修改即时生效并支持逐步撤销/重做、安全模式断联自动回滚、内置 6 国语言，并提供全发行版模块化插件适配。

### 界面预览

> 完整 **36 张 1440×900 实机截图**（涵盖 WinBox 4 明暗主题、WinBox 3.43 Legacy、登录器、原生状态页、PON 光口/硬件桥接/OMCI 抓包、WebSocket 终端、文件管理、软件包、工具以及 ZWRT / iStore 全部自定义页面）请查看 **[PREVIEW.md](PREVIEW.md)**。

### 核心特性

- **WinBox 4 + WinBox 3.43 Legacy 双版本 1:1 复刻**：
  - **WinBox 4 (`luci-theme-winbox`)**：暗色/亮色双主题、`uiSize`/`spacingSize` 自由缩放、MDI 多窗口工作区、双色图标、内联实时折线图以及带面包屑路径栏的 `Files` 文件管理。
  - **WinBox 3.43 Legacy (`luci-theme-winbox-legacy`)**：经典 Win32 `miw` 3D 立体边框、`#4D4FCC` 激活标题栏、顶栏 `Undo -> Redo | Safe Mode -> Session` 与分段式绿色 CPU 负载 LED 条、经典 `ConnectWindow` 登录器，支持设置内一键切换双版本。
- **即时生效、逐步撤销与安全模式**：
  - 点击 **确定 / 应用** 即立即生效，无需额外的“保存并应用”。
  - 支持 `Ctrl+Z` / `Ctrl+Shift+Z` 逐步 **撤销 / 重做** 已生效的配置修改，并在「系统 → 历史记录」中查看每一步操作。
  - 开启 **安全模式（Safe Mode）** 后，若配置错误导致路由器失联，约 90 秒后自动恢复先前配置。
- **30+ 原生窗口 + 第三方 LuCI 插件无缝融入**：
  - 原生直连 ubus / UCI：**快速设置、状态（概览 / 端口状态 / 在线设备与 DHCP 租约 / 无线速率 / DDNS 与 UPnP）、无线、接口、WireGuard、网桥、IP（地址、ARP、DHCP、DNS、防火墙、路由、服务）、IPv6、系统（备份、时钟、磁盘、健康状态、历史记录、设备名称、LED、日志设置、软件包、密码、进程、系统资源、计划任务、启动项、SSH 密钥、用户）、文件、日志、工具（Ping、路由跟踪、DNS 查询、Torch、抓包、IP 扫描、网络唤醒、流量监测）与原生 WebSocket `ttyd` 终端**。
  - 其他未做专门适配的 LuCI 页面与第三方插件会自动以相同的 MDI 窗口与交互风格呈现。
- **全版本与全发行版兼容**：
  - 兼容 **OpenWrt 18.06–25.12**、**ImmortalWrt**、**LEDE**、**iStoreOS**、**ZWRT** 与 **PonWrt**。
  - 内置双模板（`ucode .ut` + `Lua .htm`）、双防火墙（`fw3/iptables` + `fw4/nftables`）与双包管理器（`opkg` + `apk`）。
- **6 国语言 i18n 与自定义语言包**：
  - 内置 `English`、`简体中文`、`繁體中文`、`Français`、`Español`、`Русский`，支持 WinBox ↔ LuCI 系统语言双向同步及 JSON 语言包导入导出，详见 [docs/i18n.md](docs/i18n.md)。
  - 界面尺寸、配色与交互规格说明见 [docs/winbox4-spec.md](docs/winbox4-spec.md)。

### 模块化分包

在 [GitHub Releases](https://github.com/LianZiZhou/luci-theme-winbox/releases/latest) 中同时提供 `.apk`（OpenWrt 25.12+）与 `.ipk`（OpenWrt 24.10 及以下）全部 7 个分包，按需安装：

| 软件包 | 说明 |
|---|---|
| `luci-theme-winbox` | 核心 WinBox 4 多窗口桌面主题（必装） |
| `luci-theme-winbox-legacy` | WinBox 3.43 Legacy 经典视觉伴侣包 |
| `luci-theme-winbox-addon-istore` | iStore 应用商店、DiskMan 磁盘管理与首页原生适配 |
| `luci-theme-winbox-addon-zwrt` | ZWRT PON 光口接入、FTTR 全光组网、Mesh 组网、IPTV、SQM、Prism、FlowProxy、Lumen 与固件更新原生适配 |
| `luci-theme-winbox-addon-ponwrt` | PonWrt（Airoha AN7581/AN7583）`luci-app-pon` 全 5 页签及 `luci-app-iptv` 原生适配 |
| `luci-theme-winbox-addon-lede` | LEDE/ImmortalWrt 常用插件（Turbo ACC、Docker、OpenClash/PassWall/SSR+/HomeProxy、AdGuardHome、UPnP、DDNS、SQM、SMB/NAS、WoL 等）原生适配 |
| `luci-theme-winbox-addons` | 元包，一键安装上述全部 4 个发行版适配插件 |

### 安装

从 [Releases](https://github.com/LianZiZhou/luci-theme-winbox/releases/latest) 下载对应安装包并上传至路由器 `/tmp` 目录。

**OpenWrt 25.12 及以上（`apk`）：**

```sh
apk add --allow-untrusted /tmp/luci-theme-winbox-*.apk
```

**OpenWrt 24.10 及以下（`opkg`）：**

```sh
opkg install /tmp/luci-theme-winbox_*.ipk
```

安装后自动启用，刷新页面或重新登录即可生效；卸载时自动回退到 Bootstrap（或其他已安装主题）。

### 使用技巧与快捷键

- **单击左侧菜单**打开窗口，**双击表格行**打开独立对象窗口，支持同时打开多个窗口并自由拖拽缩放。
- 选填字段默认折叠显示为 `+`，点击即可展开填写。
- 将本地文件直接拖拽进「文件」窗口即可上传，双击文本文件可直接在线编辑。

| 快捷键 | 作用 | 快捷键 | 作用 |
|---|---|---|---|
| `Alt+F` | 搜索菜单 | `Ctrl+F` | 表格内查找 |
| `Alt+S` / `Alt+A` | 切换窗口 | `Insert` / `Delete` | 新建 / 删除条目 |
| `Alt+W`、`Esc` | 关闭窗口 | `Ctrl+E` / `Ctrl+Shift+E` | 启用 / 禁用 |
| `Alt+PgUp` / `Alt+PgDn` | 切换标签页 | `Ctrl+M` | 修改备注 |
| `Ctrl` + `+` / `-` / `0` / 滚轮 | 缩放界面 | `Enter` | 打开当前行；对象窗口中为确定 |
| `Ctrl+Z` / `Ctrl+Shift+Z` | 撤销 / 重做 | `F5` | 刷新当前窗口 |

### 构建与发版

- **本地直接打包**：运行 `node tools/build.mjs`（需 Node.js 20+，无第三方依赖），在 `dist/` 生成全部 7 分包的 `.apk` 与 `.ipk`。
- **代码校验**：运行 `node tools/check.mjs`。
- **Buildroot / SDK 编译**：将本仓库放入 `package/`（需已安装 `luci` feed），在 `make menuconfig` 中选中 `luci-theme-winbox` 即可编译。
- **自动发版**：修改 `Makefile` 中的 `PKG_VERSION` 与 `header.ut` / `header.htm` 中的版本号，在 `CHANGELOG.md` 添加对应版本说明并推送至 `main`，GitHub Actions 将自动构建并在 OpenWrt 24.10 与 25.12 容器中完成安装、登录与卸载测试后发布 Release。

### 权限与许可

- **rpcd 权限**：自带 `luci-theme-winbox`（原生窗口所需接口）、`luci-theme-winbox-files`（文件窗口读写权限）及各发行版插件独立 ACL；`root` 默认拥有全部权限，受限用户需在 `/etc/config/rpcd` 中显式授权。
- **开源许可**：代码与重绘图标采用 **Apache-2.0** 协议；内置 Inter 与 JetBrains Mono 字体采用 **SIL OFL 1.1** 协议。
- **免责声明**：WinBox 与 MikroTik 是 SIA Mikrotīkls 的注册商标。本项目为独立开源作品，与 MikroTik 无任何关联，也未获其官方认可。
