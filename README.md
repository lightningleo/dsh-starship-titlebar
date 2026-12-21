# dsh-starship-titlebar

**FIT 星舰｜标题栏舰队星图** — a five-agent fleet constellation for DeepSeek Harness, with stateful star orbits, warp comets for delegation / return events, and an expandable holographic fleet map.

![dsh-starship-titlebar — fleet constellation cover](assets/hero.png)

<sub>Concept cover (original illustration for this project, not a live screenshot). Actual colours and motion follow the DSH theme and `prefers-reduced-motion`.</sub>

> English summary: this is a FIT-specific roster preset (`lead`, `calc-draw`, `review`, `translator`, `ppt`). Other teams can install it, but only a matching agent roster lights up all five stars.

把 FIT 团队的五位核心成员做进 **当前会话上方的标题栏**：每个人不再是普通圆点，而是一颗会随协作状态变换轨道的星体；成员之间用星尘虚线连接，委派与回传会触发沿航线飞行的曲速彗星。悬停或键盘聚焦时，标题栏下方展开一张只读的全息舰桥星图。

> 独立 HTML 指挥舱已删除；不新开浏览器窗口，不提供单独页面。星舰只存在于当前会话标题栏与它自己的浮层里。

## 视觉与交互

### 1. 标题栏常驻舰队

打开任意 FIT 会话，标题栏右侧显示：`✦ 天枢 ┄ 玄工 ┄ 明鉴 ┄ 通译 ┄ 星幕`。

- **天枢**是主舰：星核略大，带一圈细轨道。
- 每位成员的星核有呼吸光晕，外层轨道按状态变化：

  | 状态 | 轨道与光效 |
  |---|---|
  | 在线 | 绿色星核慢呼吸，淡光环常驻 |
  | 思考中 | 青绿色弧形轨道快速旋转，带两颗小卫星 |
  | 调用工具 | 蓝色能量环像雷达一样扫描 |
  | 等待 | 琥珀色信号环一圈圈向外扩散 |
  | 待命 | 淡绿色虚线轨道，慢呼吸 |
  | 已完成 | 淡绿色实线环与较慢的呼吸 |
  | 阻塞 | 红色断口轨道旋转，星核快速报警 |
  | 离线 | 灰色暗星，不呼吸，只保留轮廓 |

### 2. 曲速彗星

- 插件每隔 1.5 秒读取一次快照；只有出现**新的非用户交互 `id`** 时才触发动画，不会每次轮询重复播放。
- **委派**（天枢 → 成员）：一颗青色彗星沿虚线逐段飞向目标，尾迹点亮整条航线；到达时目标星体扩散一圈冲击波。
- **回传 / 完成**（成员 → 天枢）：暖金色彗星沿原路返回，终点天枢闪亮。全息星图中的实际回传航线也会变成金色。
- 最新一次委派或回传涉及的成员保持高亮；全息星图中只有实际发生交互的那条直连航线保持高亮。标题栏的线性虚线是编队走廊示意，只在彗星经过时短暂点亮，不表示中间成员参与中转。
- 连接重连或断开时，星体与航线停止动画并降低饱和度，文字保持原本的对比度与可读性；状态徽标变为重连/未连接，保留最后的可读状态。

### 3. 全息舰桥星图

点击标题栏左侧新增的 **✦▾ 启动按钮**（提示「打开舰桥星图」），或将鼠标移入标题栏星舰，或用 Tab 聚焦任意成员，标题栏下方会展开一张玻璃质感的星图：

- **天枢**居中作为主舰，其余四位沿上方弧线排布；星体之间是直连天枢的能量航线。
- 当前/最近交互的星体与航线以对应的青色或金色流光突出。
- 悬停或聚焦星图中的成员，下方详情会切换为它的称呼、职责、状态、当前任务或「暂无进行中的任务」。
- 底部实时显示最近一次委派/回传：类型徽标、成员航线、摘要与相对时间（刚刚 / N 秒前 / N 分钟前）。
- 顶部显示实时连接状态、活跃成员数与已连接数。
- 全息面板跟随 DSH 的当前主题：深色主题是深靛蓝玻璃与青紫极光，浅色主题自动切换为珠光白玻璃和深色文字，并监听 `theme/change` 实时更新。浅色宿主上的星体、轨道与文字也会换成对比度更高的深色状态色。
- **点击标题栏成员**会选中该成员并固定面板，再点同一成员关闭；点击星图中的成员会把固定选择切换到该成员。固定后，临时悬停其他星体只改变预览，鼠标真正移开后详情回到已选成员。未固定时鼠标移开自动收起。
- 面板右上角的 **× 关闭按钮**、键盘 `Esc`（即使焦点已经移到编辑器也有效）或点击面板外部都会关闭。由面板内部关闭时，焦点会回到打开它的标题栏控件。
- 所有标题栏成员都是真正的按钮；`Tab` 可聚焦它们与星图节点，`Enter` / `Space` 固定或选中，`aria-pressed` 标出当前固定选择。启动按钮、星图节点、关闭按钮和最新交互的屏幕阅读器播报都随中英文界面本地化。
- `prefers-reduced-motion: reduce` 下关闭所有旋转、呼吸、彗星和冲击波动效，保留静态轨道、配色、文字与整条可访问名称。

### 4. 本地化

- 界面固定文案通过 DSH Client locale 服务提供中文与英文两套字典；切换 DSH 界面语言时跟随变化。
- 任务标题、状态详情和交互摘要来自当前会话本身的遥测文本，不强行翻译。

## 五位成员

| 键 | 称呼 | 职责 |
|---|---|---|
| `lead` | 天枢 | 总控与用户唯一接口 |
| `calc-draw` | 玄工 | 计算、系统图与设计接力 |
| `review` | 明鉴 | 独立审核与复算 |
| `translator` | 通译 | 翻译 |
| `ppt` | 星幕 | 汇报／PPT |

> 当前版本是 **FIT 专用编队**：五位成员与匹配规则固定在 `snapshot.js` 的 `ROSTER` 中。其他团队如果 Agent 名称不同，只有根 Agent（天枢）会在线，其余显示离线；公开分享前建议说明这一点或改为可配置名单。

## 数据来源与隐私

- 标题栏客户端通过已认证的 DSH Connection RPC 读取本机遥测，不直接访问 HTTP 回环端口：
  - channel：`/fit-starship`
  - endpoint：`snapshot`，payload：`{ sessionId }`
- Host 优先读实时 DSH `sessions` / `agents`；闲置成员只读回退到本机会话日志，显示为「待命」。
- 返回给标题栏的只有所需字段：成员状态、当前任务标题、最近交互摘要、活跃/已连接计数。不下发完整任务板或工具明细。
- 最新交互取根会话与五位成员会话里的 `agent-message`、`subagent-settled`；Host 在快照源头先过滤用户消息，再向标题栏保留最近最多 4 条真实委派/回传/完成事件，避免连续用户消息把遥测挤出有限窗口。
- 客户端不访问外部网络、不写项目文件、不写会话日志、不使用浏览器存储；卸载/禁用插件即消失。

## 开发与验证

- 插件是纯 ESM Host + 浏览器工厂，无第三方依赖、无构建步骤。`client.js` 直接由 DSH 的 `window.__ModuleLoader__` 加载，React 由宿主提供。
- 可运行 `node --check client.js` 校验客户端语法。
- 兼容范围：`engines.dsh: ^0.3.0-rc.2`（在 DSH 0.3.0 预发布版本上验证；需要宿主提供 `conversation.session.header.utilities` 插槽、Client theme/locale 服务与 `connection.rpc`）。
- 修改 `client.js` 后如果宿主没有自动刷新客户端，可在「插件」页暂时停用再启用本插件，或重新载入 DSH 页面；Host 端 `index.js` 有改动时需重载插件。

## 安装

当前通过公开 GitHub 仓库分发，安装时会从仓库源码读取已提交的文件，不需要构建，也不需要 `npm install`。

在 DSH 的 **插件 → 添加插件** 中填入：

```text
github:lightningleo/dsh-starship-titlebar
```

或在已配置好 Git 的终端中执行：

```sh
dsh plugin --profile desktop add github:lightningleo/dsh-starship-titlebar
```

将 `desktop` 换成你实际使用的 profile 名称（例如 `web`）。安装后重载 DSH 页面；如果暂时没出现星舰，可在「插件」页停用再启用本插件。

## 与旧版的关系

- 旧版只有静态呼吸点与虚线，本版保留原插槽、RPC 与数据来源，新增轨道状态、曲速彗星、全息星图和相对时间。
- `bridge.html`、独立窗口、星图大屏、任务板、阶段门禁、SSOT 面板和「指令舱」发送界面均不再提供；原有只读监控仍然保留。
