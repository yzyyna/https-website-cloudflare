/**
 * 《404 之前：互联网考古馆》- 主应用入口
 */

import { museumStore } from './state.js';
import { audioManager } from './audio.js';
import { navigationManager } from './navigation.js';
import { eggsManager } from './eggs.js';

import { initEra1998 } from './eras/era-1998.js';
import { initEra2003 } from './eras/era-2003.js';
import { initEra2008 } from './eras/era-2008.js';
import { initEra2012 } from './eras/era-2012.js';
import { initEra2024 } from './eras/era-2024.js';
import { initEra2099 } from './eras/era-2099.js';

// 单个模块初始化失败只记录日志，不影响其余展厅与全局控件绑定
function safeInit(name, fn) {
  try {
    fn();
  } catch (e) {
    console.error(`[${name}] 初始化失败:`, e);
    // 只写控制台的话，用户面对的是一个没有任何解释的死展厅；补一条站内提示
    try {
      const what = name.startsWith('era-') ? `${name.slice(4)} 展厅` : '部分页面功能';
      eggsManager.showToast(`⚠️ ${what}加载失败，其余展厅不受影响`);
    } catch (toastErr) { /* 提示组件自身不可用时静默 */ }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // 1. 初始化各基础管理器
  safeInit('navigation', () => navigationManager.init());
  safeInit('eggs', () => eggsManager.init());

  // 2. 初始化各年代展厅
  safeInit('era-1998', initEra1998);
  safeInit('era-2003', initEra2003);
  safeInit('era-2008', initEra2008);
  safeInit('era-2012', initEra2012);
  safeInit('era-2024', initEra2024);
  safeInit('era-2099', initEra2099);

  // 3. 声音开关绑定
  const soundToggleBtn = document.getElementById('sound-toggle-btn');
  const soundIcon = document.getElementById('sound-status-icon');
  const soundLabel = document.getElementById('sound-status-label');

  function updateSoundUI(enabled) {
    if (soundToggleBtn) {
      if (enabled) {
        soundToggleBtn.classList.add('sound-on');
        soundToggleBtn.classList.remove('sound-off');
        if (soundIcon) soundIcon.textContent = '🔊';
        if (soundLabel) soundLabel.textContent = '音效开启';
      } else {
        soundToggleBtn.classList.add('sound-off');
        soundToggleBtn.classList.remove('sound-on');
        if (soundIcon) soundIcon.textContent = '🔇';
        if (soundLabel) soundLabel.textContent = '音效已静音';
      }
      // 窄屏只留图标时，读屏仍能读出当前状态与操作
      soundToggleBtn.setAttribute('aria-label', enabled ? '音效开启，点击切换' : '音效已静音，点击切换');
    }
  }

  updateSoundUI(museumStore.getState().soundEnabled);

  if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
      const current = museumStore.getState().soundEnabled;
      const next = !current;
      museumStore.update({ soundEnabled: next });
      updateSoundUI(next);
      if (next) {
        audioManager.ensureContext();
        audioManager.playClick();
        eggsManager.showToast('🔊 模拟音效已开启，已解锁 1998 拨号杂音与复古八音盒！');
      } else {
        eggsManager.showToast('🔇 音效已静音');
      }
    });
  }

  // 4. 展品导览说明弹窗
  const introBtn = document.getElementById('btn-museum-intro');
  const introModal = document.getElementById('museum-intro-modal');
  const closeIntroBtn = document.getElementById('btn-close-intro');
  const startExploreBtn = document.getElementById('btn-start-explore');

  const closeIntroModal = () => {
    audioManager.playClick();
    if (introModal) {
      introModal.classList.remove('visible');
      setTimeout(() => {
        /* 淡出期间弹窗被重新打开（visible 已回来）时不得补加 hidden，避免卡死 */
        if (!introModal.classList.contains('visible')) introModal.classList.add('hidden');
      }, 250);
    }
  };

  if (introBtn && introModal) {
    introBtn.addEventListener('click', () => {
      audioManager.playClick();
      introModal.classList.remove('hidden');
      requestAnimationFrame(() => {
        introModal.classList.add('visible');
      });
    });
  }

  if (closeIntroBtn) {
    closeIntroBtn.addEventListener('click', closeIntroModal);
  }
  if (startExploreBtn) {
    startExploreBtn.addEventListener('click', closeIntroModal);
  }
  // Esc 关闭导览弹窗，与彩蛋弹窗、发现册的键盘行为保持一致
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && introModal && introModal.classList.contains('visible')) {
      closeIntroModal();
    }
  });

  console.log('🏛️《404 之前：互联网考古馆》已成功启动！穿越 1998 ~ 2099 年代。');
});
