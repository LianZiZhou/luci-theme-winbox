# luci-theme-winbox

[![Release](https://img.shields.io/github/v/release/LianZiZhou/luci-theme-winbox)](https://github.com/LianZiZhou/luci-theme-winbox/releases/latest)
[![Build](https://github.com/LianZiZhou/luci-theme-winbox/actions/workflows/release.yml/badge.svg)](https://github.com/LianZiZhou/luci-theme-winbox/actions/workflows/release.yml)

> A LuCI theme that turns OpenWrt's web interface into a WinBox 4 style multi-window desktop: live tables, independent
> object windows, changes that apply immediately, undo, and Safe Mode. English and Simplified Chinese.

把 OpenWrt 的 LuCI 变成 WinBox 4：左侧主菜单、可拖动缩放的多窗口、实时刷新的表格、各自独立的对象窗口。
尺寸、配色和交互规则来自对 WinBox 4 的静态分析，见 [docs/winbox4-spec.md](docs/winbox4-spec.md)。

![截图](docs/screenshot.png)

## 安装

先从 [Releases](https://github.com/LianZiZhou/luci-theme-winbox/releases/latest) 下载安装包，传到路由器的 `/tmp`。

OpenWrt 25.12 及以上（apk）：

```sh
apk add --allow-untrusted /tmp/luci-theme-winbox-*.apk
```

OpenWrt 24.10 及以下（opkg）：

```sh
opkg install /tmp/luci-theme-winbox_*.ipk
```

安装后自动启用，重新登录一次即可。卸载时自动切回 Bootstrap。

## 用法

- **单击菜单**打开窗口，**双击行**打开对象。对象窗口互相独立，可以同时开很多个。
- **确定 / 应用**立即生效，没有“保存并应用”。选填项显示为 `+`，点一下才展开。
- **撤销 / 重做**（`Ctrl+Z` / `Ctrl+Shift+Z`）可以逐步撤回已经生效的修改，「系统 → 历史记录」里能看到每一步。
- **安全模式**打开时，如果修改导致路由器失联，约 90 秒后自动恢复之前的配置。
- 把文件拖进「文件」窗口即可上传，双击文本文件可以直接编辑。

| 快捷键 | 作用 | 快捷键 | 作用 |
|---|---|---|---|
| `Alt+F` | 搜索菜单 | `Ctrl+F` | 表格内查找 |
| `Alt+S` / `Alt+A` | 切换窗口 | `Insert` / `Delete` | 新建 / 删除 |
| `Alt+W`、`Esc` | 关闭窗口 | `Ctrl+E` / `Ctrl+Shift+E` | 启用 / 禁用 |
| `Alt+PgUp` / `Alt+PgDn` | 切换标签 | `Ctrl+M` | 修改备注 |
| `Ctrl` + `+` `-` `0`、滚轮 | 缩放界面 | `Enter` | 打开当前行；对象窗口中为确定 |

## 原生窗口

无线、接口、WireGuard、网桥、地址、ARP、DHCP 服务器、DNS、防火墙、路由、IP 服务、时钟、磁盘、历史记录、设备名称、LED、
日志设置、软件包、密码、进程、系统资源、计划任务、服务、SSH 密钥、文件、日志、Ping、路由跟踪、DNS 查询。

其他 LuCI 页面和第三方插件不需要适配，会自动以同样的窗口和操作方式显示。

## 代码结构

```
ucode/template/themes/winbox/            页面模板、登录页
htdocs/luci-static/winbox/               样式、字体、logo
htdocs/luci-static/resources/winbox/
  shell.js   桌面外壳          data.js    数据源、提交、撤销
  native.js  表格/对象/工具窗口  form.js    表单控件、流量图
  net.js  ip.js  sys.js  pkg.js          各原生窗口的内容
  table.js   表格              mdi.js     窗口        wb.js  弹层与控件
  frame.js   LuCI 页面的转换    pages.js   主菜单      icons.js  图标   i18n.js  翻译
```

新增一个原生窗口只需在 `net.js` / `ip.js` / `sys.js` 里描述数据源、列和字段，再加进 `pages.js` 的菜单。

## 构建

- 直接打包：`node tools/build.mjs`（Node.js 20 以上，没有其他依赖），产物在 `dist/`。
- 检查：`node tools/check.mjs`。
- 用 buildroot / SDK：把本目录放进 `package/`（需要已安装 luci feed），选中 `luci-theme-winbox` 后编译。

## 发版

改 `Makefile` 里的 `PKG_VERSION` 和 `header.ut` 里的 `ver`，在 `CHANGELOG.md` 写好对应的一节，推送到 `main`。
GitHub Actions 会打包，在 OpenWrt 24.10 和 25.12 容器里测试安装、登录和卸载，通过后自动创建标签和 Release。
版本号没变时只测试，不发版。

## 权限

主题自带两个 rpcd 权限组：`luci-theme-winbox`（原生窗口用到的接口）和 `luci-theme-winbox-files`（文件窗口读写全部文件）。
root 默认拥有全部权限；受限用户只有在 `/etc/config/rpcd` 里显式授予后才能使用。

## 许可

代码与图标：Apache-2.0，图标为重新绘制，不含 MikroTik 的素材。字体 Inter、JetBrains Mono：SIL OFL 1.1。
WinBox 与 MikroTik 是 SIA Mikrotīkls 的商标，本项目是独立作品，与其没有关联，也未获其认可。
