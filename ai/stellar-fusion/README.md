# HELIOS & STELLAR · 3D 星际能源控制台 (三版本横向对标项目)

> 纯 **HTML5 + CSS3 + 原生 WebGL 2.0 (GLSL ES 3.00)** 实现的 3D 星际能源与聚变监控指挥系统。
> 本项目由**完全相同的提示词**分别输入 **Google Gemini**、**MuseSpark** 与 **GLM** 生成并重构对标，整合在同一项目目录下用于横向技术架构与渲染表现对比。零外部 3D 引擎依赖（无 Three.js），双击任意 `index.html` 即可直接离线体验。

---

## 📁 目录与版本结构

```
stellar-fusion/
├── index.html            # 聚合门户主页（三版本直观对比与内嵌切换预览）
├── README.md             # 本说明文档
├── build.js              # 生成脚本：把共享脚本注入各版本外壳，输出自包含 HTML
├── src/
│   ├── core.js           # 三个版本共用的渲染与交互脚本（唯一脚本源）
│   └── shells/           # 各版本外壳：样式与页面结构，脚本位置为 <!--STELLAR_SCRIPT--> 标记
├── gemini/               # Google Gemini 生成版本（HELIOS-X Command）
│   ├── index.html        # 生成物，单文件自包含（勿手改）
│   └── README.md         # Gemini 版技术细节说明
└── musespark/            # MuseSpark 生成版本（STELLAR CORE Fusion）与 GLM 对照版
    ├── index.html        # 生成物，单文件自包含（深度优化版）
    ├── IndexGLM.html     # HELIOS-7 基准对照版本（生成物）
    └── README.md         # MuseSpark 版技术细节说明
```

**维护方式**：渲染与交互逻辑只改 `src/core.js`；版面、样式、品牌标题只改 `src/shells/` 下对应外壳；版本专属的品牌文案（提示框名称、GPU 回退名）在 `build.js` 的 `TARGETS` 中配置。修改后运行：

```bash
node stellar-fusion/build.js          # 生成三个版本
node stellar-fusion/build.js --check  # 仅校验生成物是否与源码一致
```

`scripts/check.sh` 已包含 `--check` 校验，提交前会自动执行。

---

## 🌟 三版本横向对标亮点

| 维度 | Google Gemini 版 (`./gemini/`) | MuseSpark 优化版 (`./musespark/`) | HELIOS-7 基准版 (`./musespark/IndexGLM.html`) |
| :--- | :--- | :--- | :--- |
| **项目代号** | **HELIOS-X Command** | **STELLAR CORE Fusion** | **HELIOS-7 Control** |
| **视觉基调** | 青蓝电磁流 + 极简暗黑星空 | 青蓝与紫曜双色调高对比能量场 | 暖金与青蓝工控仪表风格 |
| **核心天体** | 12 股螺旋等离子体流 + 旋转约束环 | 三轴差速磁约束光环 + 能量光晕 | 经典磁约束线圈 + 能量球核心 |
| **后处理管线** | 提取高亮 → 双重高斯模糊 → Glow/色差/扫描线 | 多级 FBO 降采样泛光合成 + 径向暗角 | 轻量级泛光 Bloom + 色差边缘 |
| **容灾与性能** | 矩阵与着色器级手工极致轻量化 | **自适应看门狗**（监测丢帧自动降采样降级） | WebGL2 硬件加速与标准着色管线 |
| **交互与拾取** | 精准像素级屏幕反投影射线拾取 (Raycaster) | 空间节点拾取 + 响应式抽屉与十字准星 | 节点悬停交互与参数联动指示 |
| **图表系统** | 5 款纯原生 Canvas 高帧率图表 | 5 款毛玻璃 Cyber 风格实时遥测图表 | 纯原生实时波形与状态指示条 |
| **音效系统** | 纯 Web Audio 算法程序化合成电磁环境音 | 视听多维动态呈现与电磁共振音 | 纯 Web Audio 脉冲警报与共鸣音 |

---

## 📱 移动端适配与容灾（2026-12 统一基线）

三个版本共用同一套移动端基线：样式改动只需落在 `src/shells/*.html`，逻辑改动只需落在 `src/core.js`，随后重跑 `build.js`。

| 维度 | 实现要点 |
|---|---|
| 安全区 | `:root` 定义 `--sat/--sar/--sab/--sal`（`env(safe-area-inset-*)`），四角 HUD、浮动按钮、右侧抽屉、底部时间轴、启动页与降级面板统一用 `max()` 让位，刘海/灵动岛与底部 Home 指示条不再压住内容 |
| 触控目标 | 浮动按钮、`RETURN LIVE`、抽屉页签、面板按钮与滑杆命中区统一 ≥ 44×44 CSS px，相邻控件留 ≥ 8px 间距；滑杆轨道视觉仍为 3px，命中区扩到 26px |
| 字号 | HUD 标签、指标卡、图表标题、时间轴、浮动按钮、提示浮层与启动页全部 ≥ 12px；中等宽度下收起次要副标题，避免压住右侧抽屉 |
| 视口高度 | 画布与 HUD 层用 `100dvh`（保留 `100vh` 回退），iOS 地址栏收起/展开不再错位 |
| 触控交互 | 画布 `touch-action:none`，多点触控按 `pointerId` 隔离（单指旋转 / 双指缩放），长按呼出菜单与双击缩放已抑制，失焦自动清空指针状态 |
| 断点一致 | 三壳统一为 1250 / 1150 / 900 / 520px 与 `max-height:460px` 横屏分支（MuseSpark 壳原先把抽屉置灰规则错放在 520px 断点，已归位） |
| 容灾恢复 | `webglcontextlost` 仅显示非阻塞提示条，不白屏；`webglcontextrestored` 自动重建着色器程序、几何体与 FBO 后继续渲染，无需手动刷新 |
| 离线图标 | 三壳均内联 SVG Data URI favicon，离线不再触发 `/favicon.ico` 404 |

> 浏览器基线：需支持 WebGL 2.0 与 CSS `max()/`min()`（Chrome 79+ / Safari 15+ / Firefox 79+），安全区变量依赖 `env()`（Chrome 69+ / Safari 11.2+）。

---

## 🚀 启动与体验方式

1. **直接双击运行（免服务）**：
   - 双击 `stellar-fusion/index.html` 打开聚合门户，支持一键在页面内切换预览或新窗口打开各版本。
   - 亦可直接双击 `gemini/index.html`、`musespark/index.html` 或 `musespark/IndexGLM.html` 进行独立体验。
2. **通过本地静态服务**：
   ```bash
   cd <仓库根目录>
   python3 -m http.server 8080
   ```
   - 访问门户：[http://localhost:8080/stellar-fusion/](http://localhost:8080/stellar-fusion/)
   - 直达 Gemini 版：[http://localhost:8080/stellar-fusion/gemini/](http://localhost:8080/stellar-fusion/gemini/)
   - 直达 MuseSpark 版：[http://localhost:8080/stellar-fusion/musespark/](http://localhost:8080/stellar-fusion/musespark/)
   - 直达 HELIOS-7 基准版：[http://localhost:8080/stellar-fusion/musespark/IndexGLM.html](http://localhost:8080/stellar-fusion/musespark/IndexGLM.html)
