# WinBox 4 UI Specification / WinBox 4 界面规格

> **English Summary**: UI metrics, color palette tokens, and interaction rules derived from static analysis of WinBox 4 (Windows) used to verify visual parity. Contains measurements, colors, and behavioral specifications only—no MikroTik code or proprietary assets. Core defaults: `uiSize` / `spacingSize` = `12 / 12` (range `8–30`), Inter variable font + JetBrains Mono, accent `#1192F0`, success `#0A8754`, error `#CB010D` (light) / `#E3434D` (dark), full CSS tokens in `htdocs/luci-static/winbox/cascade.css`.

对 WinBox 4（Windows 版）做静态分析后整理的界面度量和交互规则，实现时以此核对。
这里只记录尺寸、颜色和行为，不包含 MikroTik 的代码或素材；表中的大写名称是分析中看到的组件名。

## 1. 度量

| 项 | 值 | 依据 |
|---|---|---|
| `uiSize` / `spacingSize` | 12 / 12（8–30） | 程序默认值 |
| `fontScale(n)` | `round(n * uiSize / 12)` | WStyle |
| `scale(n)` | `round(n * spacingSize / 12)` | WStyle |
| `iconScale(n)` | `fontScale(n)` 向上取偶 | WStyle |
| 字体 | Inter（可变，opsz+wght），等宽 JetBrains Mono | 程序默认值 |
| 常规字重 | 380 | 程序默认值 |
| 强调字重差 | +50；`weight(n) = min(n + 50, 800)` | 程序默认值 |
| OpenType | `liga 0, calt 0, tnum 1` | MainWindow.font |
| 圆角 / 控件间距 / 竖直间距 | 5 / 3 / 4 | WStyle |
| 表格行内边距 | 3（0–20） | 程序默认值 |
| 最小窗口 / 默认窗口 | 400×400 / 1200×700 | MainWindow、启动代码 |

行高 = `round(asc) + round(desc)`，Inter 12px 时为 15px。由此：按钮 22（4+15+3）、输入框 22、表格行 21、表头 24、
工具栏 26、窗口标签 25、表单标签 27、菜单项 24。

## 2. 配色

完整调色板与语义色见 `htdocs/luci-static/winbox/cascade.css` 顶部，逐项取自 `WStyle.qml`。要点：
强调色 `#1192F0`；成功 `#0A8754`；错误 亮 `#CB010D` / 暗 `#E3434D`；弹层阴影 亮 0.6 / 暗 1。
`Qt.darker/lighter` 在 HSV 的 V 上缩放，已预先算成常量。

## 3. 主框架（ConnectedView）

- 左栏：logo（高 `fontScale(20)`，边距 12）+ `WLeftMenu`，右侧 1px `workspaceBackground` 竖线。
- 顶栏高 = 设置按钮高 + 8，底部 1px `frameBorder`。左：`Workspace:` 标签(6) → 组合框(130) → 已开窗口数 → 菜单搜索。
  右：更新按钮(绿) ｜ 撤销 重做 Safe Mode 断开 ｜ 新 WinBox 窗口 设置。图标 20px，内边距 3。
- 工作区 `MdiPanel`：`workspaceBackground`，左/上各 -1 与边框重叠；右键菜单 `Close All Windows`。
- 底栏资源面板：身份、内存 空闲/已用/总计、CPU、运行时间、日期；悬停显示“名称 + 值”，点击打开对应窗口。

### 左侧菜单（WLeftMenu + MainMenuModel）

- 条目按优先级排序；有 `group` 的进子菜单，有 `section` 的先插入分区标题（可折叠）。
- 条目：图标 20（双色），内边距 5，右内边距 有子菜单 8 / 无 20，直角；分区标题：大写、字号 -3、字重 750、`labelFade`、内边距 7，
  箭头展开 180° / 收起 0°；子菜单箭头 -90°。
- 子菜单弹层：`x = 宽 - 4`，圆角 6，1px `popBorder`，内边距 4，纵向流式排列（放不下换列），列宽 ≥ `fontScale(120)`，距窗口边 12。
- 交互：首次点击进入“点击态”，之后悬停其他条目即切换；移开 130ms 后关闭旧子菜单；活动条目底色 alpha .05。
- 列表上/下溢出时出现 20px 渐隐遮罩。

## 4. MDI 窗口（MdiWindow / MdiFactory / MdiPanel）

- 结构：1px 外框；标题区（聚焦 `titlebarBackgroundActive2` / 失焦 `titlebarBackgroundActive`）；内容 `formBackground`。
  标题边框 亮色 `darker(标题色, 1.15/1.1)`、暗色 `lighter(标题色, 1.25/1.2)`；外框 亮 `gray04` / 暗 `gray13`。
- 阴影：下移 8，透明度 = `shadowOpacity ×`（聚焦 .8 / 失焦 .5）；最大化时无阴影。
- 标题栏：左右内边距 4，行距 4，上下 4；图标 20（TwoColor2）+ 标题(650) + `>` + 对象名胶囊(550，圆角 5，内边距 8) +
  [新建内部窗口] [展开/还原] [关闭]，按钮图标 12。多个视图时标题后为 `WTabBar`，贴标题栏底部。
- 初始位置：居中；若与已有窗口左上角重合则依次 +20,+20。拖动不得越过左/上边界，右/下至少留 30。
- 缩放热区 10px、向外 8px，四边四角；最小宽 300/高 200，表格窗口 400×150，对象窗口为内容最小宽×150。
- 双击标题栏展开/还原；`Esc`、`Ctrl+F4`、`Alt+W` 关闭；`Ctrl+Tab` / `Ctrl+Shift+Tab` 切标签；`F5` 刷新。
- 窗口切换器：`Alt+S` / `Alt+A` 前后切换，松开 Alt 激活，70ms 后才显示；背景遮罩 `alpha(workspace, .6)`；
  悬停时临时置顶该窗口；底部 `Close All`。

## 5. 表格（WTable）

- 工具栏：`New` ｜ Enable(绿底) Disable(灰底) Remove(红底) Comment，空间不足时收成仅图标；Find(`Ctrl+F` 变输入框)、Filter、
  静态过滤组合框、右侧面板开关。
- 表头 24 高，列宽拖动（热区 12）、双击按内容自适应、拖动换列、点击排序、`Shift+点击` 多列排序（次要排序箭头透明度 .65）。
- 行：选中 `tableSelectedRowColor`，当前行 1px `inputFocus` 框，行底线 1px；可选列分隔线。单元格左右边距 6。
- 选择：单击单选、`Ctrl` 切换、`Shift` 连选；已选行在释放时才生效（便于拖动）；右键先选中再弹菜单。
- 键盘：↑↓（Ctrl 只移焦点、Shift 连选）、PageUp/Down、Home/End、Space、Delete、Insert/`Ctrl+N`、Enter、`Ctrl+A`、`Ctrl+E`(+Shift 禁用)、`Ctrl+M`。
- 筛选行：列 / 运算符 / 值 + 加减号，按钮在 Apply → Update → Disable 间切换。
- 状态栏：总数胶囊、过滤后行数、选中数、Live/Paused、状态文字。
- 右侧面板：Actions / Configuration 分组，扁平左对齐按钮。默认开启（`tableToolsInToolbar = false`）。
- 表格设置（表头右端菜单）：Columns / Settings 两个标签，列显隐、工具位置。

## 6. 表单（WWidgetPanel / ObjectViewPanel）

- 两列网格：标签右对齐（列间距 8），控件撑满；行间距 3；面板边距 左右 24、上下 8；多面板列距 24、最多 4 列。
- 标签颜色：错误 `error`、已修改 `primary`、其余 `labelAccent`；禁用透明度 .5；有说明时点状下划线并悬停提示。
- 控件：输入框只读时透明底；组合框箭头右侧 4；复选框圆角 4、选中底色 `formCheckBackground`；开关；`+`/`-` 可选项；多值行尾 `-` `+` 按钮相连。
- 表单标签栏在 `titlebarBackgroundActive` 上，活动标签顶部 2px `primary`；`Shift+点击` 同时展开多个标签。
- 底栏：状态标志（绿底大写）+ `Cancel` `Apply` `OK`，最小宽 64；有未保存修改时 Apply/OK 变强调色；错误信息在底栏上方红字显示。
- 右侧栏：启用开关、Copy / Remove / Reset、Actions、Configuration。

## 7. 弹层

- 对话框：标题栏 + `GnomeLayout` 右对齐按钮，遮罩 `alpha(#1D252D, .75)`，默认标题 `Confirmation needed`。
- 提示：延时 500ms，鼠标下方 20px，底色 `formCheckBackground`，圆角 2，内边距 4/6，字号 -1。
- 滚动条：轨道 16，滑块圆角 2，悬停时变宽（边距 4 → 2，100ms），最短 20%。
- 事件条（右下）：圆角 6，完成绿/失败红/进行中灰，字重 750，可关闭。

## 8. 登录与重连

- 登录：左侧 400 宽面板（logo、Connect to / Login / Password、Connect），右侧 Saved 等标签 + 表格。`Enter` 连接。
- 重连：居中面板（圆角 6，边距 32/64）`Connection lost!`、倒计时、`Try Now` / `Close`。

## 9. OpenWrt 映射

核心功能是原生窗口，直接读写 ubus / UCI，不经过 LuCI 页面；没有原生窗口的页面（多为插件）放进 iframe 图层。

| WinBox | OpenWrt |
|---|---|
| 主菜单 | 按 WinBox 的结构排列原生窗口，其余 LuCI 页面按分类归入对应子菜单 |
| WTable | 原生窗口的数据源（ubus、`ip -j`、`nft --json`、sysfs），每 1–5 秒刷新 |
| 对象窗口 | 一个 UCI section；选填项收成 `+`，只写被修改的选项 |
| OK / Apply | `uci set` → `uci apply`，立即生效，没有“保存并应用”这一步 |
| Safe Mode | 修改 network / wireless / firewall / uhttpd 时带回滚，等修改生效后再确认 |
| Undo / Redo、History | 每次提交前后对比配置，可逐步撤销和重做 |
| 标志列 | X 禁用、R 运行、D 动态、S 静态/从属、A 活动、C 直连、I 无效、U 可升级 |
| Comment | 防火墙规则的 `name` |
| 规则计数 | `nft` 中 `!fw4: <name>` 规则的 counter |
| Bridge > Hosts | `/sys/class/net/<br>/brforward` |
| LuCI 页面 | 说明文字收进标签提示和标题栏帮助按钮；底部为 Cancel / Apply / OK；表格转成 WTable，`cbi-modal` 转成对象窗口 |
| Workspace | 浏览器本地保存的窗口布局 |

## 10. 图标

全部重画，没有使用 MikroTik 素材。规则与原版一致：20px 图标画在 2–18、12px 图标画在 1–11 的网格内，
统一 1.5 线宽、圆头圆角；20px 图标两种颜色，主色画轮廓，强调色画含义。新图标加在 `resources/winbox/icons.js`。
