// Bootstrap module for HELIOS 9000 v2.
// Connects modular core/, audio/, render/, and ui/ subsystems into an offline 60fps canvas game.

import { FIXED_DT, GAME_TITLE, VIEW_H, VIEW_W } from './core/config.js';
import { createRng } from './core/random.js';
import './core/grid.js';
import './core/physics.js';
import './core/powerups.js';
import './core/relics.js';
import './core/levels.js';
import { createWorld, stepWorld } from './core/world.js';
import { stageShot } from './core/shots.js';
import {
  playAvalancheDropSound,
  playBombExplosionSound,
  playBubbleStickSound,
  playBucketCatchSound,
  playClusterPopSound,
  playCryoFreezeSound,
  playDangerPulseSound,
  playFrostCrackSound,
  playGameOverSting,
  playLaserPierceSound,
  playLaunchSound,
  playOverdriveStartSound,
  playPressureAdvanceSound,
  playPrismMatchSound,
  playStageClearFanfare,
  playSwapChime,
  playUiClick,
  playVolatileIgniteSound,
  playWallBounceSound,
} from './audio/audio.js';
import './audio/music.js';
import './render/feel.js';
import './render/particles.js';
import { createSpriteCache } from './render/sprites.js';
import { renderFrame } from './render/renderer.js';
import './ui/hud.js';
import './ui/screens.js';
import { attachInput } from './ui/input.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const audioHooks = {
  launch: playLaunchSound,
  bounce: playWallBounceSound,
  stick: playBubbleStickSound,
  pop: playClusterPopSound,
  avalanche: playAvalancheDropSound,
  bucket: playBucketCatchSound,
  bomb: playBombExplosionSound,
  laser: playLaserPierceSound,
  prism: playPrismMatchSound,
  frost: playFrostCrackSound,
  volatile: playVolatileIgniteSound,
  cryo: playCryoFreezeSound,
  swap: playSwapChime,
  press: playPressureAdvanceSound,
  danger: playDangerPulseSound,
  overdrive: playOverdriveStartSound,
  stageClear: playStageClearFanfare,
  gameOver: playGameOverSting,
  uiClick: playUiClick,
};

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number(params.get('seed')) || 42;
const initialSeed = shotParam ? seedParam : ((Date.now() & 0xffffff) || createRng(42).int(1, 99999));

const sprites = createSpriteCache();
const world = createWorld(initialSeed, audioHooks);
let hitboxes = [];
let dpr = 1, scale = 1, offsetX = 0, offsetY = 0;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth, h = window.innerHeight;
  canvas.width = Math.max(1, Math.floor(w * dpr));
  canvas.height = Math.max(1, Math.floor(h * dpr));
  scale = Math.min(w / VIEW_W, h / VIEW_H);
  offsetX = (w - VIEW_W * scale) * 0.5;
  offsetY = (h - VIEW_H * scale) * 0.5;
}

function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#cfba90';
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  hitboxes = renderFrame(ctx, world, sprites);
  ctx.restore();
}

function announce() {
  if (!statusEl) return;
  statusEl.textContent = `${GAME_TITLE} — ${world.screen} — Chamber ${world.stageIndex}, Score ${world.score}`;
}

window.addEventListener('resize', () => { resize(); draw(); });
resize();
const input = attachInput(canvas, world, () => hitboxes, announce);

if (shotParam) {
  stageShot(shotParam, world, seedParam);
  draw();
  announce();
} else {
  let last = performance.now(), acc = 0, lastScreen = world.screen;
  const frame = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now; acc += dt;
    while (acc >= FIXED_DT) {
      input.stepKeys(FIXED_DT);
      stepWorld(world, FIXED_DT);
      acc -= FIXED_DT;
    }
    draw();
    if (world.screen !== lastScreen) { lastScreen = world.screen; announce(); }
    requestAnimationFrame(frame);
  };
  announce();
  requestAnimationFrame(frame);
}
