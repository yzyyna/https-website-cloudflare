# 已知遗留问题与排坑清单

> 以下为代码现状核查结论，修改相关模块前先阅读；文档描述若与代码冲突，以代码为准。规范与守则见 `AGENTS.md`。

## 1. stellar-fusion：三版本由生成流程统一

`gemini/index.html`、`musespark/index.html`、`musespark/IndexGLM.html` 已不再手工维护。共享渲染与交互逻辑位于 `src/core.js`，三个页面壳位于 `src/shells/`，由 `node stellar-fusion/build.js` 注入品牌配置（`BRAND`）后生成。

- 修改共享逻辑：只改 `src/core.js`，然后重新运行 `build.js`。
- 修改页面结构或样式：改对应的 `src/shells/*.html`。
- 修改品牌文案或 GPU 回退名：改 `build.js` 中的 `TARGETS`。
- 校验生成物是否过期：`node stellar-fusion/build.js --check`。

旧文档中"三版本差异仅约 90 行、需人工三版同步"的描述已过时。

## 2. internet-museum：打包清单已登记并受守卫保护

`js/app.bundle.js` 由 `build.js` 按 `SECTIONS` 登记表拼接生成，`index.html` 只加载 bundle。

- 新增、删除或重命名 `js/` 下的模块后，必须同步修改 `SECTIONS`。未登记的模块会导致构建报错退出。
- 每次修改源码后运行 `node internet-museum/build.js`，提交前可用 `--check` 确认 bundle 未过期。

`alert` / `confirm` 已全部消除（2026-10-11）：空说说与空回帖改用 `eggsManager.showToast` 非阻塞提示（回帖同时补上 15 字长度校验，与文案一致）；重置进度改用两步确认按钮（5 秒内再次点击确认），无阻塞弹窗。

## 3. block-game：飞行触控按钮已补绑定（2026-10-11）

`#btn-touch-fly`（开关飞行）、`#btn-touch-down`（按住下降，Shift 语义）、`#fly-badge`（飞行徽标）之前是死元素，现已在 `js/input.js`（`touchDescend` 状态＋触控/`click` 双绑定）与 `js/main.js`（`onToggleFly` 同步徽标/按钮显隐）中补齐绑定。`#joystick-hint` 为纯静态提示文字（`pointer-events: none`），无需绑定。

## 4. 全局原生阻塞式弹窗彻底清零与交互优化（2026-10-25）

- `iot-hub`：原遗留的 1 处导入数据 `confirm()` 及 4 处标签/分组 `prompt()` 全部消除，升级为基于 `.modal` 的统一非阻塞 `appPrompt` 与内嵌式多级状态确认；
- `tank-battle`：新增本地历史最高纪录（High Score）持久化存储与 HUD 实时高亮显示；
- `block-game` 与 `cell-defense`：所有 Web Audio 程序化音效调用均已接入 `safe(...)` 防抛防护层，系统休眠唤醒或策略拦截静默降级，主游戏循环与交互零阻断；
- `stellar-fusion`：三版本横向对标文档（Gemini / MuseSpark / HELIOS-7）与直达导航已全面统一润色闭环。

## 5. 待用户确认与验证的事项

- tank-battle：仅通过自动化 mock 验证，关卡数值与手感未经实际游玩调优。
- learn-lang：视口相关改动尚未经用户确认。
- cyber-potato：重置存档已由阻塞式 `confirm` 改为两步确认按钮（5 秒内再次点击），提示文案与新交互尚未经用户确认。
- stellar-fusion：三个版本的 DOM 与控制台已验证，但重构后的视觉效果未做截图对比；HUD 左下 `NETWORK/NODES` 由静态占位改为实时遥测（告警时显示 DEGRADED，NODES 显示城市+空间站+卫星总数），视觉效果待确认。
- cyber-potato / internet-museum / iot-hub / block-game：2026-12-04 的移动端适配（安全区留白、44px 触控目标、快捷栏避让摇杆、≤600px 顶栏收起等）仅通过静态校验与无头测试，未在真机与多视口浏览器实测。
- 2026-12-05 移动端深度优化轮：已在真实 Chromium（Playwright 真触控模拟：`isMobile + hasTouch`、iOS UA、DPR 2）按 390×844 / 360×640 / 844×390 / 768×1024 / 1280×800 五档视口复测，自动化指标（<44px 触控目标、<12px 文本、<16px 输入框、横向溢出与右缘裁切）由 764 项降为 0；但这仍是**桌面浏览器模拟触屏**，刘海安全区、震动反馈与真实手势手感未在真机（iOS Safari / Android Chrome）验证。
- tank-battle：BOSS 血条叠压问题已于 2026-12-13 修复——移动端血条改为 HUD 文档流布局（`position: static` + `justify-content: flex-start`），不再依赖硬编码偏移；桌面端仍为绝对定位不受影响。
- 门户深色模式：`--accent-blue` 未随深色主题重定义，`.btn-launch` 两种模式同为品牌蓝，且深色 hover 反而比常态更暗——是否有意保留待确认。

## 6. 回归测试已接入提交门禁（2026-11-23）

`scripts/check.sh` 在对应目录有改动时自动运行该目录的 `test.js`：`cyber-potato`、`loop-heist`、`cell-defense`、`learn-lang`、`internet-museum`。

- `learn-lang/test.js`：课程解锁链、闪卡会话归属、奖励与「已发奖」标记的落库顺序、首次加载不压历史记录、点赞就地更新。
- `internet-museum/test.js`：导航滚动状态机（程序滚动态的解除与超时兜底、同厅回弹、键盘守卫、宽度变化重对齐）、论坛楼层顺序与楼号、BBCode 解析。只读源码，不校验 bundle（新鲜度由 `build.js --check` 负责）。
- `cell-defense/test.js`：除核心机制外，2026-12-05 新增多点触控按 `pointerId` 隔离主指针、主循环挂起/恢复、主指针死锁自愈（up/cancel 双丢失后 4s 无活动即放新指针接管并复位残留）的断言（直接加载真实 `js/game.js`，已做变异测试确认断言会失败）。覆盖范围是 `claimPointer` 等原型方法的决策逻辑；`onPointerDown` 到 `claimPointer` 的事件接线本身无用例。

这两个是无头验证：用最小 DOM 桩 + 假时钟把源码当普通脚本执行。给它们加用例时，先把对应逻辑改坏、确认新用例会失败，再提交——此前出现过「断言恒真、规则被删掉测试照样全过」的情况。

## 7. 改动前必读的行为约定

- **learn-lang 闪卡会话归属**：只有从课程页的模块卡片进入，会话才归属该模块并记为完成；首页、学习中心的闪卡入口是通用会话，不记模块进度。完成记录每次会话都落库，50 EXP 奖励只发一次。结算区提示由 `completionHint()` 生成，只陈述本次确实改变了什么。
- **internet-museum 导航**：程序滚动态（`isProgrammaticScroll`）期间 scroll 监听器不工作，所以它必须能在被手势打断时解除。新增任何会改变 `.gallery` 滚动位置的手势处理，都要调用 `releaseProgrammaticScroll()`；超时仍未抵达时以实际位置重新检测。`.gallery` 的 CSS 设了 `scroll-behavior: smooth`，`behavior: 'auto'` 实际仍是动画。
- **internet-museum 论坛楼层**：存档回帖的展示楼号按存档顺序派生（6 楼起），不采信存档里的 `floor`，也不回写；「查看更多」展开的历史楼层插在 3 楼之后、回帖之前。
- **loop-heist 视线**：关闭的门/闸门本身可见，但遮挡其后。幽灵若在门关上的那一回合走向门格会被挡住，之后与原录像错位（见 `js/sim.js` 头注）。`test.js` 里 BFS 求解器的去重键必须是完整世界状态，否则「某关无解」的断言不可信。
- **本地资源缓存版本号**：每个页面的本地 `<script>` / `<link rel="stylesheet">` 统一带 `?v=N`（一页一号）。线上部署在 Cloudflare，JS/CSS 会被缓存而 HTML 不会，改动该页任一资源就要把整页版本号 +1，否则新旧资源混用。当前：block-game `?v=11`（15 脚本 + 样式表）、cyber-potato `?v=2`（5 脚本 + 3 样式表）、internet-museum `?v=3`（bundle + 4 样式表）、learn-lang `?v=2`、loop-heist `?v=2`、cell-defense `?v=3`（6 脚本 + 样式表）；tank-battle / iot-hub / 门户页 / stellar-fusion 为单文件或内联资源，无外链引用，不适用。
- **cyber-potato 断点顺序**：`@media (max-width:768px)` 必须排在 `@media (max-width:480px)` **之前**——同特异度下后者胜出，顺序颠倒会让手机端最紧的留白整条失效（2026-12-05 审查发现并修正）。
- **cyber-potato 音频解锁**：pointerdown/touchend/click/keydown 四类手势监听必须一次性全部摘除（`once` 只摘触发的那一条），否则残留 3 条常驻监听，每次交互都多跑一次 `resume()`。
- **iot-hub 移动端顶栏与侧栏**：≤640px 顶栏**不吸顶**（否则会遮住列表视口近 1/4），因此「分组」按钮改为固定悬浮（z-index 低于侧栏 35，侧栏展开时被覆盖）。
- **iot-hub 卸载与 bfcache**：`pagehide` 在 `e.persisted === true`（进入 bfcache）时**不得**销毁推流与虚拟列表，否则从后退返回后列表停止更新、滚动不再重绘；`beforeunload` 只 flush 存储。
- **iot-hub 设备表横向滚动**：列表是 `overflow:auto` 的横向滚动容器，`.viewport` 不得设 `touch-action:pan-y`——固定列合计 856px，禁掉横向平移会让右侧「状态/区域」列在 901~1226px 宽度下永远滑不到。
- **internet-museum 减少动态效果**：`scrollTo()` 的显式 `behavior` 会覆盖 CSS `scroll-behavior`，所以必须在 `js/navigation.js` 里用 `matchMedia('(prefers-reduced-motion: reduce)')` 决定行为；CSS 里的 `scroll-behavior:auto` 只是兜底。
- **loop-heist 警报计时**：1 秒警报由时间戳驱动（`alarmUntil`），不用 `setTimeout`——后台标签页会被节流，回前台时 `setTimeout` 回调立刻触发会造成连锁轮回；页面隐藏时冻结并顺延。
- **loop-heist 横屏布局**：`orientation:landscape and max-height:560px` 下 `.controls` 用 `display:contents` 打散为 `#game` 的 grid item，画布才能拿到整行高度（原先被方向键压到 19px/格，几乎不可玩）。
- **tank-battle 主循环**：`startLoop()` 必须幂等（重复调用先 `cancelAnimationFrame`），否则会并存两个 rAF，`pauseLoop()` 只能取消其中一个；`visibilitychange`/`blur` 挂起，恢复时重置 `_lastFrameTime` 避免 dt 突变。
- **tank-battle 窄屏 HUD**：≤480px 顶栏拆两行（左卡一行、按钮组一行）；BOSS 血条移动端走文档流、Toast 定位由 `--control-bottom`/`--stick-size` CSS 变量推导，改触控区尺寸时同步改变量即可。
- **tank-battle 自适应画质**：`qualityMonitor` 只认真实 rAF 帧间隔（>250ms 视为后台恢复丢弃）；降档会切换圆柱模板与 DPR 上限，新增动态批形状时顶点数必须从模板 `verts` 读取，禁止写死（旧代码写死 120 在 6 段模板下会读出 NaN 糊掉整个动态批）。
- **tank-battle 触控所有权**：摇杆/开火触摸 ID 在实例字段上，任何状态切换（暂停/切关/结算/失焦/隐藏）都必须走 `resetInputs()`；新增触控入口时沿用 `releaseMatched` 的 window 级收尾，勿在按钮上单独 stopPropagation 掉 touchend。
- **cell-defense 顶栏与触控**：≤680px 控制按钮组独占第二行（`flex:1 1 100%`）——此前 `nowrap` 导致 `#btn-pause` 右缘超出视口被裁切；触屏用 `pointerId` 隔离主指针（`Game.isActivePointer()`），第二根手指不再打断拖拽或重复落子。主指针锁由 `Game.claimPointer()` 管理：个别 WebView 被系统手势接管时不派发 up/cancel，锁会粘死——原指针 4s 无任何事件即视为死锁，`releaseStalePointer()` 静默复位残留（归位不触发融合/移除）后放新指针接管。
- **stellar-fusion WebGL 上下文恢复**：`webglcontextlost` 必须 `preventDefault()` 并显示非阻塞提示条（禁 `alert`），`webglcontextrestored` 里按「重查 `EXT_color_buffer_float`（扩展状态随上下文重置，不重查会静默降画质）→ 重编译 program → 重建 VBO/VAO 几何体 → 重建 FBO」顺序恢复（`Renderer.compilePrograms()` / `ParticleSystem.rebuildGeo(gl)` / `Scene.rebuildGeo(gl)` 构造期与恢复期共用），失败才降级到提示页。三壳样式必须保持一致（用规范化 CSS 比对验证），规则与断点不得各壳分叉——2026-12-05 已修此前 `musespark` 壳 520px 断点错位导致抽屉打开后浮动按钮仍可点的问题。
- **门户页深色模式**：`index.html` 的 `@media (prefers-color-scheme: dark)` 与 `<meta theme-color>` 的深色值配套（此前只声明了 theme-color 却无深色实现）。
- **internet-museum 层叠遮罩**：Esc 只关 DOM 顺序最上层的可见遮罩（`isTopmostOverlay`，`eggs.js`）。新增遮罩须用 `.museum-modal-backdrop` 或 `.archaeology-drawer` 类名，否则不参与分层判定。
- **internet-museum 1998 拨号**：拨号进行中按钮是「取消拨号 ✕」入口；拨号音节点与进度定时器登记在 `audioManager.dialupNodes / dialupTimers`，取消走 `stopDialup()`，调用方负责界面复位。
- **internet-museum 2024 信息流**：偏好变动先比对「顺序 + 阶梯」签名，未变只原地刷新权重读数，不重建 DOM（重建会打断其它卡片的悬停计分）。
- **cyber-potato 音频生命周期**：页面隐藏时挂起音频、暂停时钟与 CSS 动画（`is-page-hidden`），恢复时重启；数值心跳保持墙钟推进，不受挂起影响。
- **internet-museum 年代胶囊省略号**：`.era-year-pill` 小屏 `text-overflow: ellipsis` 经用户豁免保留（2026-12-04），窄屏顶栏不折行优先于完整显示，勿顺手「修复」。

## 8. 已知遗留（未修复）

需要产品决策：

- learn-lang：「近 7 天学习活跃度」图表是写死的演示数据，未接真实统计。接入需在存档里新增按日统计字段，属契约变更，须先确认。未登录也能产生进度与社区动态。
- cyber-potato：在线与离线的衰减速率不一致——饱食度 0.15/秒 对 0.02/秒，精力 0.1/秒 对 0.015/秒，开着页面挂机饿得更快。是否有意为之待定。

需要较大改动，或需在真实浏览器中验证：

- internet-museum：
  - `museumStore.getState()` 返回活引用，调用方可绕过白名单直接改状态。已知的旁路（era-2012 点赞）已改走 `update()`，其余未逐一收敛。
  - `.gallery` 同时有 `scroll-snap` 与 `scroll-behavior: smooth`，鼠标拖拽时 `scrollLeft` 赋值是否滞后未在真实浏览器确认。
- stellar-fusion：中等宽度（901~1250px）下标题条副标题被隐藏（12px 副标题会压住右侧抽屉），属小屏精简次要标签的取舍，待用户确认是否保留原文案。
- block-game：世界编辑记录（`edits`）只增不减，长期大量使用 TNT 后存档可能超出 localStorage 配额，自动保存会静默失败；氧气耗尽没有任何后果；没有自动化测试。
- 缓存：已统一为「每页一个 `?v=N`」约定，2026-12-05 给 cell-defense / loop-heist / learn-lang / cyber-potato / internet-museum 全部补齐，无遗留。

旧数据：

- 2026-11-23 之前保存的论坛回帖，其正文里机器人写的「回复 N 楼」仍是当年的楼号（展示楼号已按顺序派生，正文不改写）。
