# 游龙引 · Dragon's Wake

用龙身画出一个闭环，把魇灵围在里面。守住云海、枫渡与星渊的灯火，让白龙在破晓前归来。

> **收录说明**：本作由 GPT Astra 6.3（ChatGPT Atlas）生成，经其 18 项自动化测试验证后，按官方构建脚本产出独立单文件版原样收录（2026-12-29）。

## 运行方式

- 双击 `index.html` 即玩：单文件免构建，插画、音频、字体全部内联为 Data URI（约 12.8 MiB），零外链、可离线。
- 浏览器基线：支持 Canvas、Web Audio 与 WebP 的现代浏览器（Chrome/Edge/Safari/Firefox）。

## 操作

| 动作 | 方式 |
| --- | --- |
| 引龙 | 移动鼠标；触屏按住拖动；也可方向键 / WASD |
| 合围 | 绕魇灵画圈让龙首碰到刚经过的龙身，顺、逆时针均可 |
| 释放龙吟 | 能量蓄满后按空格，或点右下角「龙吟」 |
| 选择赐福 | 点击卡片，或按数字 1 / 2 / 3 |
| 暂停 / 静音 / 全屏 | Esc 或 P / M / F（全屏需浏览器支持） |

## 玩法要点

- 主线三境十五波：云海、枫渡、星渊；每境第三波后可选赐福，前两境击败首领后另有一次选择。
- 通关后主菜单进入「长夜试炼」（无尽模式），含隐藏首领。
- 只有龙首会受伤：注意红弹、焰痕和星陨预警；天灯可回血并加能量；龙吟清空弹幕、伤害全场并带来短暂无敌；每次主线旅途可原地复活一次。
- 「游戏设置」可开启舒缓模式（主线放慢、龙不受影响）、分别调音乐音效、减少动态效果、节能模式；达成八连击解锁绛紫龙鳞，通关主线解锁鎏金龙鳞。

## 技术要点

- 原始工程为 TypeScript（约 3.6k 行、14 模块）+ esbuild 打包为 IIFE 普通 `<script>`；本仓收录的 `index.html` 即 `build.mjs --standalone` 产物：JS 内联 + `window.__ASSETS__` 资产表，插画（WebP ×14）、三首原声与龙吟（MP3 ×4）、Noto Serif CJK SC 字体子集（WOFF，SIL OFL 1.1）全部 Data URI 内联，favicon 亦为内联 SVG。
- 轨迹采样与闭环判定在 `ribbon` 模块，战斗与成长系统在 `game`，场景音乐与合成音效在 `sound`；龙身、鳞片、粒子与结界由 Canvas 实时绘制。
- 存档键 `dragon-wake-v1`：读取时字段白名单 + 数值范围校验（防 NaN/篡改），写入 try/catch 兜底配额异常；不可用时降级为页面内存态。
- 输入卫生达标：`KeyboardEvent.repeat` 过滤、`blur`/`visibilitychange` 清空输入并自动暂停、触屏按 `pointerId` 隔离多点、`pointerType` 校验防触屏误触。
- AudioContext 手势解锁（首次点击/按键 wake，含 iOS `interrupted` 态 resume）；长音频经 `fetch(data:)` 加载解码。

## 已知限制

- TypeScript 源码与原始资产未随本仓分发（保持单文件收录形态）；如需修改，需取原始源码 zip 重跑 `node scripts/build.mjs --standalone`（依赖 esbuild）后重新收录。
- 单文件体积约 12.8 MiB，弱网首次加载略慢；首次进入后即可离线游玩。
- 存档保存在当前浏览器 localStorage，换设备、换网址或改用其他版本不会自动迁移；浏览器禁止存储时进度仅保留在当前页面。
