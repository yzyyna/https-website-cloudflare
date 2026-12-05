/* 时光回放小偷 · Web Audio 程序化音效（无外部音频文件，不可用时静默降级） */
(function () {
  'use strict';

  var ctx = null;
  var muted = false;

  function getCtx() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  /* resume() 在部分实现里返回 Promise，未在用户手势内解锁时会 reject：静默吞掉，不打断游戏 */
  function safeResume(c) {
    try {
      if (!c || c.state !== 'suspended') return;
      var p = c.resume();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) {
      /* 音频不可用时静默降级 */
    }
  }

  function tone(freq, endFreq, duration, type, volume, delay) {
    var c = getCtx();
    if (!c || muted) return;
    safeResume(c);
    var t0 = c.currentTime + (delay || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
    gain.gain.setValueAtTime(volume || 0.08, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  window.LH_AUDIO = {
    /* 必须在用户手势内调用：创建 AudioContext 并立即恢复，规避 iOS 自动播放限制 */
    unlock: function () {
      safeResume(getCtx());
    },
    /* 页面隐藏时挂起音频，恢复时尝试续上（无手势时失败也不影响 gameplay） */
    suspend: function () {
      try {
        if (ctx && ctx.state === 'running') {
          var p = ctx.suspend();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        }
      } catch (e) {
        /* 静默降级 */
      }
    },
    resume: function () {
      safeResume(ctx);
    },
    setMuted: function (v) { muted = !!v; },
    isMuted: function () { return muted; },
    step: function () { tone(520, 480, 0.05, 'triangle', 0.05); },
    loot: function () {
      tone(880, 1320, 0.12, 'square', 0.06);
      tone(1320, 1760, 0.12, 'square', 0.05, 0.08);
    },
    loop: function () { tone(220, 880, 0.35, 'sawtooth', 0.05); },
    alarm: function () {
      tone(420, 180, 0.4, 'square', 0.07);
      tone(420, 180, 0.4, 'square', 0.07, 0.45);
    },
    win: function () {
      [523, 659, 784, 1047].forEach(function (f, i) {
        tone(f, 0, 0.18, 'triangle', 0.08, i * 0.1);
      });
    }
  };
})();
