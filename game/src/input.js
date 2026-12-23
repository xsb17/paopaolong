// Unified mouse, touch, and keyboard input controller for HELIOS 9000.

import { toggleMute, unlockAudio } from './audio.js';
import { VIEW_H, VIEW_W } from './config.js';
import {
  advanceStage,
  fireShot,
  SCREEN_OVER,
  SCREEN_PAUSE,
  SCREEN_PLAY,
  SCREEN_STAGE_CLEAR,
  SCREEN_TITLE,
  SCREEN_VICTORY,
  selectSpecial,
  setAimPoint,
  startNewGame,
  steerAim,
  swapOrb,
} from './world.js';

export function attachInput(canvas, world, getHitboxes, onStateChange = () => {}) {
  const keys = new Set();

  const toLogical = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
    const offsetX = (rect.width - VIEW_W * scale) * 0.5;
    const offsetY = (rect.height - VIEW_H * scale) * 0.5;
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  };

  const findHit = (pt) => {
    const boxes = getHitboxes();
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
        return b.id;
      }
    }
    return null;
  };

  const handleAction = (id) => {
    unlockAudio();
    if (id === 'play') {
      startNewGame(world, world.mode);
    } else if (id === 'mode:campaign') {
      world.mode = 'campaign';
      world.audio.uiClick?.();
    } else if (id === 'mode:endless') {
      world.mode = 'endless';
      world.audio.uiClick?.();
    } else if (id === 'resume') {
      if (world.screen === SCREEN_PAUSE) world.screen = SCREEN_PLAY;
      world.audio.uiClick?.();
    } else if (id === 'pause') {
      if (world.screen === SCREEN_PLAY) world.screen = SCREEN_PAUSE;
      else if (world.screen === SCREEN_PAUSE) world.screen = SCREEN_PLAY;
      world.audio.uiClick?.();
    } else if (id === 'restart') {
      startNewGame(world, world.mode);
    } else if (id === 'menu') {
      world.screen = SCREEN_TITLE;
      world.audio.uiClick?.();
    } else if (id === 'next') {
      advanceStage(world);
    } else if (id === 'swap') {
      swapOrb(world);
    } else if (id === 'mute') {
      toggleMute();
      world.audio.uiClick?.();
    } else if (id.startsWith('special:')) {
      selectSpecial(world, id.slice(8));
    }
    onStateChange();
  };

  const onPointerMove = (e) => {
    if (world.screen !== SCREEN_PLAY) return;
    const pt = toLogical(e.clientX, e.clientY);
    setAimPoint(world, pt.x, pt.y);
  };

  const onPointerDown = (e) => {
    unlockAudio();
    const pt = toLogical(e.clientX, e.clientY);
    if (e.button === 2) {
      swapOrb(world);
      onStateChange();
      return;
    }
    const hit = findHit(pt);
    if (hit) {
      handleAction(hit);
      return;
    }
    if (world.screen === SCREEN_PLAY) {
      setAimPoint(world, pt.x, pt.y);
      fireShot(world);
      onStateChange();
    }
  };

  const onContextMenu = (e) => e.preventDefault();

  const onKeyDown = (e) => {
    const code = e.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
      e.preventDefault();
    }
    unlockAudio();
    keys.add(code);

    if (e.repeat) return;

    if (code === 'KeyM') {
      toggleMute();
      onStateChange();
      return;
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (world.screen === SCREEN_PLAY) world.screen = SCREEN_PAUSE;
      else if (world.screen === SCREEN_PAUSE) world.screen = SCREEN_PLAY;
      else if (world.screen === SCREEN_OVER || world.screen === SCREEN_VICTORY) world.screen = SCREEN_TITLE;
      world.audio.uiClick?.();
      onStateChange();
      return;
    }
    if (code === 'KeyR' && world.screen !== SCREEN_TITLE) {
      startNewGame(world, world.mode);
      onStateChange();
      return;
    }
    if (world.screen === SCREEN_TITLE && (code === 'Enter' || code === 'Space')) {
      startNewGame(world, world.mode);
      onStateChange();
      return;
    }
    if (world.screen === SCREEN_STAGE_CLEAR && (code === 'Enter' || code === 'Space')) {
      advanceStage(world);
      onStateChange();
      return;
    }
    if ((world.screen === SCREEN_OVER || world.screen === SCREEN_VICTORY) && code === 'Enter') {
      startNewGame(world, world.mode);
      onStateChange();
      return;
    }

    if (world.screen !== SCREEN_PLAY) return;

    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      fireShot(world);
      onStateChange();
    } else if (code === 'KeyQ' || code === 'KeyE' || code === 'KeyC') {
      swapOrb(world);
      onStateChange();
    } else if (code === 'Digit1') {
      selectSpecial(world, 'bomb');
      onStateChange();
    } else if (code === 'Digit2') {
      selectSpecial(world, 'laser');
      onStateChange();
    } else if (code === 'Digit3') {
      selectSpecial(world, 'prism');
      onStateChange();
    } else if (code === 'Digit4') {
      selectSpecial(world, 'cryo');
      onStateChange();
    }
  };

  const onKeyUp = (e) => {
    keys.delete(e.code);
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    stepKeys(dt) {
      if (world.screen !== SCREEN_PLAY) return;
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      const micro = keys.has('ShiftLeft') || keys.has('ShiftRight');
      steerAim(world, dir, dt, micro);
    },
    destroy() {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
