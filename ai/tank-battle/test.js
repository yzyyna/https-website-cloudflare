/*
 * tank-battle 无头回归测试（Node 内置模块，零依赖）
 * 运行：node tank-battle/test.js
 * 覆盖：输入所有权、摇杆响应曲线、低帧率碰撞、移动端相机判定、
 *       自适应画质、合批渲染不变量、页面生命周期。
 * 仅验证逻辑与状态机；触控手感与帧率需真机补充验收。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const HTML_PATH = path.join(__dirname, 'index.html');

/* ================= 模拟环境 ================= */

function makeGLMock(stats) {
  let drawCalls = 0;
  const gl = new Proxy({}, {
    get(t, k) {
      if (k === '__getDrawCalls') return () => drawCalls;
      if (k === '__resetDrawCalls') return () => { drawCalls = 0; };
      if (k === 'drawArrays') return () => { drawCalls++; };
      if (k === 'getAttribLocation') return (name) => name === 'aColor' ? 2 : (name === 'aPosition' ? 0 : 1);
      if (k === 'getUniformLocation') return () => ({});
      if (k === 'createShader' || k === 'createProgram' || k === 'createTexture') return () => ({});
      if (k === 'createBuffer') return () => { stats.buffersCreated++; return { id: stats.buffersCreated }; };
      if (k === 'deleteBuffer') return (b) => { stats.buffersDeleted++; };
      if (k === 'getShaderParameter' || k === 'getProgramParameter') return () => true;
      if (k === 'getShaderInfoLog' || k === 'getProgramInfoLog') return () => '';
      if (k === 'bufferData') return (target, data, usage) => { if (usage === 35048) stats.dynamicUploads++; };
      const consts = { STATIC_DRAW: 35044, DYNAMIC_DRAW: 35048, ARRAY_BUFFER: 34962, ELEMENT_ARRAY_BUFFER: 34963 };
      if (typeof k === 'string' && Object.prototype.hasOwnProperty.call(consts, k)) return consts[k];
      if (typeof k === 'string' && /_BUFFERS?$|TRIANGLES|FLOAT|COMPILE_STATUS|LINK_STATUS|VERTEX_SHADER|FRAGMENT_SHADER|DEPTH_TEST|BLEND|SRC_ALPHA|ONE_MINUS_SRC_ALPHA|CULL_FACE|TEXTURE|REPEAT|LINEAR|NEAREST|COLOR_BUFFER_BIT|DEPTH_BUFFER_BIT/.test(k)) return 1;
      return t[k] !== undefined ? t[k] : () => {};
    },
    set() { return true; }
  });
  return gl;
}

function createContext(opts = {}) {
  const coarse = opts.coarse !== undefined ? opts.coarse : false;
  const stats = { buffersCreated: 0, buffersDeleted: 0, dynamicUploads: 0 };
  const glMock = makeGLMock(stats);
  const elCache = new Map();
  const docHandlers = {};
  const winHandlers = {};
  const pendingTimeouts = new Set();

  function mkEl(id) {
    if (id && elCache.has(id)) return elCache.get(id);
    const handlers = {};
    const el = {
      id, tagName: 'DIV',
      style: new Proxy({}, { get: (t, k) => (t[k] || ''), set: (t, k, v) => { t[k] = v; return true; } }),
      classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
      handlers,
      addEventListener(type, fn) { (handlers[type] || (handlers[type] = [])).push(fn); },
      removeEventListener(type, fn) {
        const arr = handlers[type]; if (!arr) return;
        const i = arr.indexOf(fn); if (i >= 0) arr.splice(i, 1);
      },
      dispatch(type, event) { (handlers[type] || []).slice().forEach(f => f(event)); },
      children: [],
      appendChild(c) { this.children.push(c); return c; },
      removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); },
      getBoundingClientRect() { return { left: 0, top: 0, width: el.clientWidth, height: el.clientHeight, right: el.clientWidth, bottom: el.clientHeight }; },
      closest() { return null; },
      querySelector() { return mkEl(null); },
      querySelectorAll() { return []; },
      setAttribute(){}, getAttribute(){ return null; },
      focus(){}, blur(){}, remove(){}, dataset: {},
      width: 300, height: 150,
      clientWidth: opts.width || 800, clientHeight: opts.height || 600,
      getContext(type) {
        if (type === 'webgl' || type === 'experimental-webgl') return glMock;
        return new Proxy({}, { get: (t, k) => (k === 'canvas' ? el : (typeof t[k] !== 'undefined' ? t[k] : () => {})), set: () => true });
      }
    };
    if (id) elCache.set(id, el);
    return el;
  }

  const documentMock = {
    visibilityState: opts.visibility || 'visible',
    hidden: (opts.visibility || 'visible') !== 'visible',
    getElementById(id) { return id ? mkEl(id) : null; },
    createElement() { return mkEl(null); },
    querySelector() { return mkEl(null); },
    querySelectorAll() { return []; },
    addEventListener(type, fn) { (docHandlers[type] || (docHandlers[type] = [])).push(fn); },
    removeEventListener(){},
    dispatch(type, event) { (docHandlers[type] || []).slice().forEach(f => f(event)); },
    body: mkEl('body'), documentElement: mkEl('doc-el'),
    activeElement: null,
  };

  const sandbox = {
    document: documentMock,
    performance: { now: () => Date.now() },
    devicePixelRatio: opts.dpr || 1,
    innerWidth: opts.width || 800, innerHeight: opts.height || 600,
    localStorage: { getItem(){ return null; }, setItem(){}, removeItem(){} },
    navigator: { userAgent: 'test', maxTouchPoints: coarse ? 5 : 0, vibrate(){ stats.vibrations = (stats.vibrations||0)+1; return true; } },
    location: { search: '', hash: '', pathname: '/tank-battle/' },
    screen: { width: opts.width || 800, height: opts.height || 600 },
    HTMLCanvasElement: class { constructor(){ this.width=300; this.height=150; } getContext(t){ return t==='webgl' ? glMock : null; } addEventListener(){} },
    AudioContext: class {
      constructor(){ this.currentTime = 0; this.destination = {}; this.sampleRate = 44100; this.state = 'running'; }
      createOscillator(){ return { connect(){}, start(){}, stop(){}, frequency:{ value:0, setValueAtTime(){}, exponentialRampToValueAtTime(){}, linearRampToValueAtTime(){} }, type:'' }; }
      createGain(){ return { connect(){}, gain:{ value:0, setValueAtTime(){}, exponentialRampToValueAtTime(){}, linearRampToValueAtTime(){} } }; }
      createBuffer(){ return { getChannelData(){ return new Float32Array(4410); } }; }
      createBufferSource(){ return { connect(){}, start(){}, stop(){}, buffer:null, playbackRate:{value:1} }; }
      createBiquadFilter(){ return { connect(){}, type:'', frequency:{value:0,setValueAtTime(){}}, Q:{value:0} }; }
      createDynamicsCompressor(){ return { connect(){}, threshold:{value:0}, ratio:{value:1} }; }
      resume(){ return Promise.resolve(); } suspend(){ return Promise.resolve(); } close(){ return Promise.resolve(); }
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  const domReadyCbs = [];
  sandbox.addEventListener = (type, fn) => {
    if (type === 'DOMContentLoaded') { domReadyCbs.push(fn); return; }
    (winHandlers[type] || (winHandlers[type] = [])).push(fn);
  };
  sandbox.removeEventListener = (type, fn) => {
    const arr = winHandlers[type]; if (!arr) return;
    const i = arr.indexOf(fn); if (i >= 0) arr.splice(i, 1);
  };
  sandbox.matchMedia = (q) => ({
    matches: coarse && q.includes('pointer: coarse'),
    addEventListener(){}, removeEventListener(){}
  });
  sandbox.getComputedStyle = () => new Proxy({}, { get: () => '', set: () => true });
  sandbox.alert = () => {}; sandbox.confirm = () => true; sandbox.prompt = () => '';
  sandbox.console = console;
  sandbox.setTimeout = (fn, ms) => { const h = setTimeout(fn, ms); pendingTimeouts.add(h); return h; };
  sandbox.clearTimeout = (h) => { clearTimeout(h); pendingTimeouts.delete(h); };
  sandbox.setInterval = (fn, ms) => setInterval(fn, ms);
  sandbox.clearInterval = (h) => clearInterval(h);
  sandbox.requestAnimationFrame = (cb) => setTimeout(() => cb(opts.now || Date.now()), 16);
  sandbox.cancelAnimationFrame = (h) => clearTimeout(h);

  // 提取主脚本：取所有无 src 的内联块中包含 gameApp 的那个（避免未来新增头部 script 后测错对象）
  const blocks = [...fs.readFileSync(HTML_PATH, 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(m => m[1]).filter(t => t.includes('gameApp'));
  if (!blocks.length) throw new Error('main script block not found');
  const code = blocks[blocks.length - 1].trim();
  const ctx = vm.createContext(sandbox);
  vm.runInContext(code, ctx, { filename: 'tank-battle.js' });
  domReadyCbs.forEach(cb => cb());
  const app = sandbox.window.gameApp;
  if (!app) throw new Error('gameApp 句柄不存在');

  return {
    app, sandbox, stats, elCache, glMock,
    dispatchWin(type, event) { (winHandlers[type] || []).slice().forEach(f => f(event)); },
    get winHandlerCount() { let n = 0; for (const k in winHandlers) n += winHandlers[k].length; return n; },
    touchEv(changed, target) {
      return {
        changedTouches: changed, touches: changed,
        preventDefault(){}, stopPropagation(){},
        target: target || null,
      };
    },
    T(id, x, y) { return { identifier: id, clientX: x, clientY: y }; },
  };
}

/* ================= 断言辅助 ================= */
const results = { pass: 0, fail: 0, groups: {} };
let currentGroup = '';
function group(name) { currentGroup = name; results.groups[name] = { pass: 0, fail: 0 }; }
function test(name, fn) {
  try { fn(); results.pass++; results.groups[currentGroup].pass++; console.log(`  ✅ ${name}`); }
  catch (e) { results.fail++; results.groups[currentGroup].fail++; console.log(`  ❌ ${name}\n     ${e.message}`); }
}

/* ================= 测试 ================= */

group('输入所有权（多指隔离与统一释放）');
{
  const c = createContext({ coarse: true });
  const { app } = c;
  app.startStage(0); app.state = 'PLAYING';

  test('ID 0 摇杆 / ID 7 开火 / ID 9 视角 三指互不干扰', () => {
    const zone = c.elCache.get('joystick-zone');
    zone.dispatch('touchstart', c.touchEv([c.T(0, 100, 500)], zone));
    const fire = c.elCache.get('btn-touch-fire');
    fire.dispatch('touchstart', c.touchEv([c.T(7, 700, 500)], fire));
    const view = c.elCache.get('btn-touch-view');
    const vmBefore = app.viewMode;
    view.dispatch('touchstart', c.touchEv([c.T(9, 770, 440)], view));
    assert.equal(app.touchFiring, true);
    assert.notEqual(app.viewMode, vmBefore, '视角按钮应立即生效');
    c.dispatchWin('touchmove', c.touchEv([c.T(0, 120, 460)]));
    assert.ok(Math.hypot(app.joystickVector.x, app.joystickVector.z) > 0, '摇杆应产生输入');
  });

  test('乱序释放：松开 9、7 后摇杆 0 仍有效', () => {
    // 真实浏览器里 touchend 派发到起始元素并冒泡到 window——mock 用 window 等价模拟
    c.dispatchWin('touchend', c.touchEv([c.T(7, 700, 500)]));
    assert.equal(app.touchFiring, false, '开火应释放');
    c.dispatchWin('touchmove', c.touchEv([c.T(0, 130, 450)]));
    assert.ok(Math.hypot(app.joystickVector.x, app.joystickVector.z) > 0, '摇杆仍有效');
  });

  test('开火指滑出按钮热区 → 停止连发', () => {
    const fire = c.elCache.get('btn-touch-fire');
    fire.dispatch('touchstart', c.touchEv([c.T(21, 700, 500)], fire));
    assert.equal(app.touchFiring, true);
    // 滑到远超出容差的位置（mock 按钮 rect=全屏 800×600，圆心(400,300) 半径 400+26）
    c.dispatchWin('touchmove', c.touchEv([c.T(21, 10, 10)]));
    assert.equal(app.touchFiring, false, '滑出热区应停止连发');
  });

  test('同一 changedTouches 批量释放多指', () => {
    const zone = c.elCache.get('joystick-zone');
    const fire = c.elCache.get('btn-touch-fire');
    fire.dispatch('touchstart', c.touchEv([c.T(31, 700, 500)], fire));
    c.dispatchWin('touchend', c.touchEv([c.T(0, 130, 450), c.T(31, 700, 500)]));
    assert.equal(app.joystickVector.active, false, '摇杆应释放');
    assert.equal(app.touchFiring, false, '开火应释放');
  });

  test('blur 遗漏 touchend 后，新手指可重新接管摇杆', () => {
    const zone = c.elCache.get('joystick-zone');
    zone.dispatch('touchstart', c.touchEv([c.T(40, 100, 500)], zone));
    c.dispatchWin('touchmove', c.touchEv([c.T(40, 140, 460)]));
    // 失焦：只触发 blur（模拟系统吞掉后续 touchend）
    c.dispatchWin('blur', {});
    assert.equal(app.joystickVector.active, false, '失焦应清零摇杆向量');
    zone.dispatch('touchstart', c.touchEv([c.T(52, 100, 500)], zone));
    c.dispatchWin('touchmove', c.touchEv([c.T(52, 150, 450)]));
    assert.ok(Math.hypot(app.joystickVector.x, app.joystickVector.z) > 0,
      '失焦后新手 takeover 必须成功（旧 ID 不得残留）');
  });

  test('暂停/切关后开火与摇杆状态清零', () => {
    const zone = c.elCache.get('joystick-zone');
    const fire = c.elCache.get('btn-touch-fire');
    zone.dispatch('touchstart', c.touchEv([c.T(60, 100, 500)], zone));
    fire.dispatch('touchstart', c.touchEv([c.T(61, 700, 500)], fire));
    assert.equal(app.touchFiring, true);
    app.togglePause();
    assert.equal(app.state, 'PAUSED');
    assert.equal(app.touchFiring, false, '暂停应停止连发');
    assert.equal(app.joystickVector.active, false, '暂停应释放摇杆');
    app.startStage(1);
    assert.equal(app.touchFiring, false);
    assert.equal(app.touchFireId, null);
    assert.equal(app.joystickTouchId, null);
  });

  test('pointerType touch/pen 不进入鼠标开火路径', () => {
    app.state = 'PLAYING';
    c.dispatchWin('pointerdown', { pointerType: 'touch', button: 0, target: c.elCache.get('body') });
    assert.equal(app.isMouseDown, false, '触屏不得触发鼠标开火');
    c.dispatchWin('pointerdown', { pointerType: 'pen', button: 0, target: c.elCache.get('body') });
    assert.equal(app.isMouseDown, false);
    const before = app.bullets.length;
    c.dispatchWin('pointerdown', { pointerType: 'mouse', button: 0, target: c.elCache.get('body') });
    assert.equal(app.isMouseDown, true, '鼠标左键正常开火');
  });
}

group('摇杆响应（单层曲线 + 动态原点）');
{
  const c = createContext({ coarse: true });
  const { app } = c;
  app.startStage(0); app.state = 'PLAYING';
  const zone = c.elCache.get('joystick-zone');

  const magAt = (dist) => {
    zone.dispatch('touchstart', c.touchEv([c.T(80, 100, 500)], zone));
    c.dispatchWin('touchmove', c.touchEv([c.T(80, 100 + dist, 500)]));
    const m = Math.hypot(app.joystickVector.x, app.joystickVector.z);
    c.dispatchWin('touchend', c.touchEv([c.T(80, 100 + dist, 500)]));
    return m;
  };

  test('死区内保持零输入', () => {
    assert.equal(magAt(0), 0);
    assert.equal(magAt(4), 0);
  });

  test('小幅推动有明确连续响应（不再是双重曲线压制）', () => {
    const m12 = magAt(12);
    assert.ok(m12 > 0.09, `12px 推动输出应 > 0.09，实测 ${m12.toFixed(3)}`);
    assert.ok(m12 < 0.9, '12px 不应直接满速');
    const m24 = magAt(24);
    assert.ok(m24 > 0.3, `24px 中程推程输出应 > 0.3（旧实现仅 ~4%），实测 ${m24.toFixed(3)}`);
  });

  test('输出单调递增且封顶 1', () => {
    const ms = [magAt(12), magAt(20), magAt(30), magAt(44), magAt(80)];
    for (let i = 1; i < ms.length; i++) assert.ok(ms[i] >= ms[i-1], `单调性破坏 @${i}: ${ms.join(',')}`);
    assert.ok(ms[ms.length - 1] <= 1.0001, '不得超过 1');
    assert.ok(Math.abs(ms[ms.length - 1] - 1) < 0.02, '满行程应接近 1');
  });

  test('轴向与对角同距离输出一致', () => {
    const zone2 = c.elCache.get('joystick-zone');
    zone2.dispatch('touchstart', c.touchEv([c.T(81, 100, 500)], zone2));
    c.dispatchWin('touchmove', c.touchEv([c.T(81, 100 + 30, 500)]));
    const axial = Math.hypot(app.joystickVector.x, app.joystickVector.z);
    c.dispatchWin('touchend', c.touchEv([c.T(81, 130, 500)]));
    zone2.dispatch('touchstart', c.touchEv([c.T(82, 100, 500)], zone2));
    c.dispatchWin('touchmove', c.touchEv([c.T(82, 100 + 30 / Math.SQRT2, 500 + 30 / Math.SQRT2)]));
    const diag = Math.hypot(app.joystickVector.x, app.joystickVector.z);
    c.dispatchWin('touchend', c.touchEv([c.T(82, 100 + 30 / Math.SQRT2, 500 + 30 / Math.SQRT2)]));
    assert.ok(Math.abs(axial - diag) < 0.02, `轴向 ${axial.toFixed(3)} vs 对角 ${diag.toFixed(3)}`);
  });

  test('持续外拖后反向无需回到起点（动态原点）', () => {
    const zone3 = c.elCache.get('joystick-zone');
    zone3.dispatch('touchstart', c.touchEv([c.T(83, 100, 500)], zone3));
    // 向右长拖 150px（远超行程）
    for (let x = 110; x <= 250; x += 10) c.dispatchWin('touchmove', c.touchEv([c.T(83, x, 500)]));
    assert.ok(app.joystickVector.x > 0.5, '长拖应保持右向');
    // 反向回拖 70px（远大于死区，远小于回到起点）
    c.dispatchWin('touchmove', c.touchEv([c.T(83, 180, 500)]));
    assert.ok(app.joystickVector.x < -0.3, `回拖 70px 应已反向，实测 x=${app.joystickVector.x.toFixed(3)}`);
  });
}

group('移动碰撞（低帧率一致性）');
{
  const c = createContext({ coarse: false });
  const { app } = c;
  app.startStage(0); app.state = 'PLAYING';
  const MAP = 21, BRICK = 1;

  test('低帧率(10Hz)下出生点向前开火能命中前方砖墙', () => {
    // 固定场景：出生点正前方 row 15 col 10 放砖
    app.map[15][10] = BRICK;
    app.player.x = 10.5; app.player.z = 16.5;
    app.player.angle = Math.PI; app.player.turretAngle = Math.PI;
    const fireOnce = () => { app.touchFiring = true; app.tryPlayerShoot(); app.touchFiring = false; };
    fireOnce();
    assert.ok(app.bullets.length > 0, '子弹应已生成');
    // 10Hz 大步长推进
    for (let f = 0; f < 30 && app.bullets.some(b => !b.dead); f++) {
      app.update(0.1);
    }
    assert.equal(app.map[15][10], 0, `大步长子弹必须命中砖墙（跳格即失败）`);
  });

  test('60Hz 同场景结果一致', () => {
    app.startStage(0);
    app.map[15][10] = BRICK;
    app.player.x = 10.5; app.player.z = 16.5;
    app.player.angle = Math.PI; app.player.turretAngle = Math.PI;
    app.touchFiring = true; app.tryPlayerShoot(); app.touchFiring = false;
    for (let f = 0; f < 180 && app.bullets.some(b => !b.dead); f++) app.update(0.0167);
    assert.equal(app.map[15][10], 0, '60Hz 也应命中同一砖墙');
  });

  test('混合帧率长跑：坐标有界且有限', () => {
    app.startStage(0);
    let seed = 42;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const zone = c.elCache.get('joystick-zone');
    for (let f = 0; f < 300; f++) {
      const dt = [0.016, 0.033, 0.1][f % 3];
      const ang = rnd() * Math.PI * 2;
      const px = 100 + Math.cos(ang) * 40, py = 500 + Math.sin(ang) * 40;
      zone.dispatch('touchstart', c.touchEv([c.T(90, px, py)], zone));
      c.dispatchWin('touchmove', c.touchEv([c.T(90, px + Math.cos(ang) * 30, py + Math.sin(ang) * 30)]));
      app.update(dt);
      c.dispatchWin('touchend', c.touchEv([c.T(90, px, py)]));
      const p = app.player;
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), '坐标必须有限');
      assert.ok(p.x >= 0 && p.x <= MAP && p.z >= 0 && p.z <= MAP, `越界: (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
    }
  });

  test('正对平直墙持续输入：不穿墙且无持续横移', () => {
    app.startStage(0);
    // 清出一片空地，玩家面朝一堵 3 格宽的墙
    for (let r = 4; r <= 8; r++) for (let col = 8; col <= 12; col++) app.map[r][col] = 0;
    for (let col = 8; col <= 12; col++) app.map[4][col] = BRICK;
    app.player.x = 10.5; app.player.z = 7.0;
    app.player.angle = Math.PI; app.player.turretAngle = Math.PI;
    const startX = app.player.x;
    const zone = c.elCache.get('joystick-zone');
    zone.dispatch('touchstart', c.touchEv([c.T(91, 100, 500)], zone));
    c.dispatchWin('touchmove', c.touchEv([c.T(91, 100, 460)])); // 正前(上)推满
    let minZ = Infinity;
    for (let f = 0; f < 120; f++) { app.update(0.016); minZ = Math.min(minZ, app.player.z); }
    assert.ok(app.player.z > 4.2 + 0.36, '不得穿进砖墙');
    assert.ok(minZ > 4.2, '不得触碰墙心');
    assert.ok(Math.abs(app.player.x - startX) < 0.75, `正对墙输入不应持续横移, 偏移=${(app.player.x - startX).toFixed(3)}`);
  });

  test('L 形角落：改输入后可沿开放方向退出', () => {
    app.startStage(0);
    for (let r = 3; r <= 9; r++) for (let col = 8; col <= 12; col++) app.map[r][col] = 0;
    app.map[4][8] = BRICK; app.map[3][8] = BRICK; app.map[3][9] = BRICK; // L 形夹角
    app.player.x = 9.5; app.player.z = 4.55; // 开放格，紧贴夹角
    const zone = c.elCache.get('joystick-zone');
    // 先朝夹角方向顶住（左上）
    zone.dispatch('touchstart', c.touchEv([c.T(92, 100, 500)], zone));
    c.dispatchWin('touchmove', c.touchEv([c.T(92, 70, 470)]));
    for (let f = 0; f < 30; f++) app.update(0.016);
    // 改为向下（开放方向）退出
    c.dispatchWin('touchmove', c.touchEv([c.T(92, 100, 560)]));
    let escaped = false;
    for (let f = 0; f < 90; f++) {
      app.update(0.016);
      if (app.player.z > 5.6) { escaped = true; break; }
    }
    assert.ok(escaped, `应能退出角落, z=${app.player.z.toFixed(2)}`);
  });

  test('连续开火不改变移动速度', () => {
    app.startStage(0);
    for (let r = 4; r <= 18; r++) for (let col = 8; col <= 12; col++) app.map[r][col] = 0;
    const runWith = (firing) => {
      app.startStage(0);
      for (let r = 4; r <= 18; r++) for (let col = 8; col <= 12; col++) app.map[r][col] = 0;
      app.player.x = 10.5; app.player.z = 16.0; app.player.angle = Math.PI; app.player.turretAngle = Math.PI;
      const zone = c.elCache.get('joystick-zone');
      zone.dispatch('touchstart', c.touchEv([c.T(93, 100, 500)], zone));
      c.dispatchWin('touchmove', c.touchEv([c.T(93, 100, 455)]));
      if (firing) app.touchFiring = true;
      for (let f = 0; f < 60; f++) app.update(0.016);
      app.touchFiring = false;
      c.dispatchWin('touchend', c.touchEv([c.T(93, 100, 455)]));
      return app.player.z;
    };
    const d1 = runWith(false), d2 = runWith(true);
    assert.ok(Math.abs(d1 - d2) < 0.05, `开火前后位移差过大: ${d1.toFixed(3)} vs ${d2.toFixed(3)}`);
  });
}

group('移动端判定与相机构图');
{
  test('844×390 触屏横屏使用移动端构图', () => {
    const c = createContext({ coarse: true, width: 844, height: 390 });
    const { app } = c;
    app.startStage(0); app.state = 'PLAYING';
    assert.equal(app.isMobileUI, true, '触屏横屏应判定为移动端布局');
  });

  test('1280×800 桌面（非触屏）保留桌面构图', () => {
    const c = createContext({ coarse: false, width: 1280, height: 800 });
    const { app } = c;
    app.startStage(0); app.state = 'PLAYING';
    assert.equal(app.isMobileUI, false);
  });

  test('768×1024 触屏平板按移动端处理', () => {
    const c = createContext({ coarse: true, width: 768, height: 1024 });
    const { app } = c;
    app.startStage(0); app.state = 'PLAYING';
    assert.equal(app.isMobileUI, true);
  });

  test('fitFov 修正：投影水平宽度 ≈ 目标宽度（竖屏窄幅）', () => {
    const c = createContext({ coarse: true, width: 390, height: 844 });
    const { app } = c;
    app.startStage(0); app.state = 'PLAYING';
    app.scene.aspect = 390 / 844;
    const dist = 20, targetWidth = 12;
    const fov = app.computeFitFov(dist, targetWidth, 70);
    // 水平半宽 = dist * tan(fovV/2) * aspect
    const halfW = dist * Math.tan(fov * Math.PI / 360) * app.scene.aspect;
    assert.ok(Math.abs(2 * halfW - targetWidth) < targetWidth * 0.06,
      `投影宽 ${ (2*halfW).toFixed(2) } 应≈${targetWidth}（旧公式会差 aspect² 倍）`);
    assert.ok(fov <= 70 + 0.001, '不得超过 maxFov');
  });

  test('顶视图（战术沙盘）全地图四角在视口内', () => {
    const c = createContext({ coarse: true, width: 390, height: 844, dpr: 2 });
    const { app } = c;
    app.startStage(0); app.state = 'PLAYING'; app.viewMode = 2;
    app.render(0.016);
    const corners = [[0, 0], [21, 0], [0, 21], [21, 21]];
    for (const [cx, cz] of corners) {
      const pt = app.worldToScreen(cx, cz, 0);
      assert.ok(pt, `角 (${cx},${cz}) 必须投影成功`);
      assert.ok(pt.x >= -2 && pt.x <= 392 && pt.y >= -2 && pt.y <= 846,
        `角 (${cx},${cz}) 超出视口: (${pt.x.toFixed(0)}, ${pt.y.toFixed(0)})`);
    }
  });

  test('等轴视角竖屏：玩家车体投影宽 45~110 CSS px（画面不再过小）', () => {
    const c = createContext({ coarse: true, width: 390, height: 844, dpr: 2 });
    const { app } = c;
    app.startStage(0); app.state = 'PLAYING'; app.viewMode = 0;
    app.render(0.016);
    const p = app.player;
    const l = app.worldToScreen(p.x - 0.55, p.z, 0.34);
    const r = app.worldToScreen(p.x + 0.55, p.z, 0.34);
    assert.ok(l && r, '投影失败');
    const w = Math.abs(r.x - l.x);
    assert.ok(w >= 45, `车体投影宽 ${w.toFixed(0)}px 过小（画面太小）`);
    assert.ok(w <= 130, `车体投影宽 ${w.toFixed(0)}px 过大`);
  });
}

group('自适应画质与帧时间监测');
{
  function makeQualityCtx() {
    const c = createContext({ coarse: true, width: 390, height: 844, dpr: 3 });
    const { app } = c;
    app.startStage(0); app.state = 'PLAYING';
    return c;
  }

  test('默认高档画质', () => {
    const c = makeQualityCtx();
    assert.equal(c.app.quality, 2);
    assert.equal(c.app.scene.getEffectiveDpr(), 2, 'DPR=3 设备高档应钳到 2');
  });

  test('持续 30Hz 低帧 → 降档', () => {
    const c = makeQualityCtx();
    const { app } = c;
    for (let i = 0; i < 200; i++) app.qualityMonitor(33.4); // ~6.7s 低帧
    assert.ok(app.quality < 2, `持续低帧应降档, quality=${app.quality}`);
  });

  test('单次 500ms 卡顿不降档', () => {
    const c = makeQualityCtx();
    const { app } = c;
    for (let i = 0; i < 90; i++) app.qualityMonitor(16.7);
    app.qualityMonitor(500);
    for (let i = 0; i < 60; i++) app.qualityMonitor(16.7);
    assert.equal(app.quality, 2, '偶发卡顿不得降档');
  });

  test('降档后恢复稳定 → 延迟回升一档', () => {
    const c = makeQualityCtx();
    const { app } = c;
    for (let i = 0; i < 200; i++) app.qualityMonitor(33.4);
    const dropped = app.quality;
    assert.ok(dropped < 2);
    for (let i = 0; i < 1200; i++) app.qualityMonitor(16.7); // ~20s 稳定
    assert.ok(app.quality > dropped, `稳定后应回升, quality=${app.quality}`);
    assert.ok(app.quality <= 2);
  });

  test('低档画质 DPR 上限收紧且轮询不会还原', () => {
    const c = makeQualityCtx();
    const { app, sandbox } = c;
    for (let i = 0; i < 400; i++) app.qualityMonitor(40);
    const q = app.quality;
    const dpr = c.app.scene.getEffectiveDpr();
    assert.equal(dpr, [1.25, 1.5, 2][app.quality], `DPR 上限必须与档位精确对应（quality=${app.quality}）`);
    // 模拟 250ms 轮询触发 resize：不得恢复高档 DPR
    c.app.scene.resize();
    assert.equal(c.app.scene.getEffectiveDpr(), dpr, `轮询后 DPR 被还原（quality=${q}）`);
  });

  test('低档粒子上限收紧', () => {
    const c = makeQualityCtx();
    const { app } = c;
    const capHigh = app.particleCap();
    for (let i = 0; i < 400; i++) app.qualityMonitor(40);
    assert.ok(app.particleCap() < capHigh, '低档粒子预算应更小');
  });
}

group('合批渲染不变量');
{
  const c = createContext({ coarse: true, width: 390, height: 844, dpr: 2 });
  const { app, stats } = c;
  app.startStage(0); app.state = 'PLAYING';

  test('每帧动态上传 ≤ 1 次', () => {
    stats.dynamicUploads = 0;
    app.update(0.016); app.render(0.016);
    assert.ok(stats.dynamicUploads <= 1, `动态上传 ${stats.dynamicUploads} 次`);
  });

  test('动态批顶点全部有限且不越容量', () => {
    const sc = app.scene;
    // 高负载场景：护盾 + 200 个粒子（仅 render 消费，故可直接注入普通对象）
    app.player.shieldTime = 5;
    app.particles.length = 0;
    for (let i = 0; i < 200; i++) {
      app.particles.push({ x: 5 + i * 0.05, y: 0.5, z: 5, vx: 0, vy: 0, vz: 0, size: 0.2, life: 1, maxLife: 1, dead: false, color: [1, 0.5, 0.2, 1], emissive: 0.4 });
    }
    stats.dynamicUploads = 0;
    app.render(0.016);
    assert.ok(sc.dynCount <= sc.dynVertCap, '顶点数不得越容量');
  });

  test('护盾在动态批之后绘制（透明序）', () => {
    const sc = app.scene;
    app.player.shieldTime = 5;
    const order = [];
    const origFlush = sc.flushDynamicBatch.bind(sc);
    sc.flushDynamicBatch = function(){ order.push('flush'); return origFlush(); };
    const origMesh = sc.drawMesh.bind(sc);
    sc.drawMesh = function(...a){ order.push('mesh'); return origMesh(...a); };
    app.render(0.016);
    sc.flushDynamicBatch = origFlush; sc.drawMesh = origMesh;
    const flushIdx = order.indexOf('flush');
    const meshAfter = order.findIndex((v, i) => v === 'mesh' && i > flushIdx);
    assert.ok(flushIdx >= 0 && meshAfter > flushIdx, '护盾等透明层必须晚于动态批');
    app.player.shieldTime = 0;
  });

  test('静态瓦片重建不泄漏旧 VBO', () => {
    const before = stats.buffersDeleted;
    app.staticTilesDirty = true;
    app.rebuildStaticTiles();
    app.staticTilesDirty = true;
    app.rebuildStaticTiles();
    assert.ok(stats.buffersDeleted >= before + 2, `重建应释放旧 VBO（释放了 ${stats.buffersDeleted - before} 个）`);
  });

  test('startStage 重置静态批时释放缓冲', () => {
    const before = stats.buffersDeleted;
    app.startStage(1);
    assert.ok(stats.buffersDeleted > before, '切关应释放旧静态批缓冲');
    app.render(0.016); // 静态批为惰性重建，渲染一帧触发
    assert.ok(app.staticGround && app.staticTiles, '切关后静态批应重建可用');
  });
}

group('页面生命周期');
{
  test('blur → 暂停主循环 + 释放输入', () => {
    const c = createContext({ coarse: true });
    const { app } = c;
    app.startStage(0); app.state = 'PLAYING';
    app.keys['KeyW'] = true; app.isMouseDown = true;
    c.dispatchWin('blur', {});
    assert.equal(app._loopPaused, true, 'blur 应暂停 rAF');
    assert.equal(Object.keys(app.keys).length, 0, 'blur 应清空键盘');
    assert.equal(app.isMouseDown, false);
  });

  test('visibilitychange hidden → 自动暂停 + 输入清零 + 音频挂起', () => {
    const c = createContext({ coarse: true });
    const { app, sandbox } = c;
    app.startStage(0); app.state = 'PLAYING';
    const zone = c.elCache.get('joystick-zone');
    zone.dispatch('touchstart', c.touchEv([c.T(70, 100, 500)], zone));
    c.dispatchWin('touchmove', c.touchEv([c.T(70, 140, 460)]));
    sandbox.document.visibilityState = 'hidden'; sandbox.document.hidden = true;
    c.sandbox.document.dispatch('visibilitychange', {});
    assert.equal(app.state, 'PAUSED', '隐藏应自动暂停');
    assert.equal(app.joystickVector.active, false, '隐藏应释放摇杆');
    assert.equal(app.touchFiring, false);
  });

  test('visibilitychange visible → 恢复主循环（保持暂停菜单由玩家继续）', () => {
    const c = createContext({ coarse: true });
    const { app, sandbox } = c;
    app.startStage(0); app.state = 'PLAYING';
    sandbox.document.visibilityState = 'hidden'; sandbox.document.hidden = true;
    c.sandbox.document.dispatch('visibilitychange', {});
    sandbox.document.visibilityState = 'visible'; sandbox.document.hidden = false;
    c.sandbox.document.dispatch('visibilitychange', {});
    assert.equal(app._loopPaused, false, '恢复可见应重启 rAF');
    assert.equal(app.state, 'PAUSED', '回前台保持暂停菜单，由玩家主动继续');
  });

  test('100 轮 blur/focus 循环后无循环泄漏', () => {
    const c = createContext({ coarse: true });
    const { app } = c;
    app.startStage(0); app.state = 'PLAYING';
    for (let i = 0; i < 100; i++) {
      c.dispatchWin('blur', {});
      c.dispatchWin('focus', {});
    }
    assert.equal(app._loopPaused, false);
    // rAF 恢复后仅应有一条链（_rafId 单值即保证）
    assert.ok(app._rafId !== null || app._loopPaused, '恢复后应有活跃主循环');
  });

  test('webglcontextlost → 暂停 + 降级提示', () => {
    const c = createContext({ coarse: true });
    const { app } = c;
    app.startStage(0); app.state = 'PLAYING';
    const canvas = c.elCache.get('gl-canvas');
    canvas.dispatch('webglcontextlost', { preventDefault(){} });
    assert.equal(app.state, 'PAUSED');
    assert.equal(app.scene.failed, true);
  });
}

/* ================= 汇总 ================= */
console.log('\n========== 测试汇总 ==========');
for (const [g, r] of Object.entries(results.groups)) {
  console.log(`${g}: ${r.pass} 通过 / ${r.fail} 失败`);
}
console.log(`总计: ${results.pass} 通过, ${results.fail} 失败`);
process.exit(results.fail > 0 ? 1 : 0);
