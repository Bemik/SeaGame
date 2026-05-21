// ---------------------------------------------------------------------------
// Seafight 2D — game engine
// ---------------------------------------------------------------------------

const canvas = document.getElementById('c');
const ctx    = canvas.getContext('2d');

const healthFill = document.getElementById('health-fill');
const scoreVal   = document.getElementById('score-val');
const waveNumEl  = document.getElementById('wave-num');

let W, H;
function resize() {
  W = canvas.width  = window.innerWidth;
  H = canvas.height = window.innerHeight;
}
resize();
window.addEventListener('resize', resize);

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------
const keys = {};
window.addEventListener('keydown', e => { keys[e.code] = true;  if (e.code === 'Space') e.preventDefault(); });
window.addEventListener('keyup',   e => { keys[e.code] = false; });

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let player, enemies, bullets, particles, waveRings;
let score, health, waveCount, spawnTimer, spawnCooldown;
let gameActive = false;
let frameId;
let onGameOverCb;
let bannerTimer = 0, bannerLabel = '';

// ---------------------------------------------------------------------------
// Init / reset
// ---------------------------------------------------------------------------
function init() {
  player = {
    x: W / 2, y: H * 0.65,
    angle: 0, speed: 0, maxSpeed: 3.2,
    fireAngle: -Math.PI / 2,
    fireCooldown: 0,
    trail: [],
    invincible: 0,
  };
  enemies    = [];
  bullets    = [];
  particles  = [];
  waveRings  = [];
  score      = 0;
  health     = 100;
  waveCount  = 1;
  spawnTimer = 0;
  spawnCooldown = 220;

  scoreVal.textContent   = '0';
  waveNumEl.textContent  = '1';
  updateHealth();
  spawnWave();
}

// ---------------------------------------------------------------------------
// Health bar
// ---------------------------------------------------------------------------
function updateHealth() {
  const pct = Math.max(0, health) / 100;
  healthFill.style.width      = Math.round(140 * pct) + 'px';
  healthFill.style.background = pct > 0.5 ? '#2ecc71' : pct > 0.25 ? '#f39c12' : '#e74c3c';
}

// ---------------------------------------------------------------------------
// Spawning
// ---------------------------------------------------------------------------
function edgeSpawn() {
  const side = Math.floor(Math.random() * 4);
  if (side === 0) return { x: Math.random() * W, y: -70 };
  if (side === 1) return { x: Math.random() * W, y: H + 70 };
  if (side === 2) return { x: -70, y: Math.random() * H };
  return { x: W + 70, y: Math.random() * H };
}

function makeEnemy(overrides = {}) {
  const pos   = edgeSpawn();
  const big   = Math.random() < 0.28;
  const hp    = big ? 3 + Math.floor(waveCount / 2) : 2 + Math.floor(waveCount / 3);
  return {
    x: pos.x, y: pos.y,
    angle: Math.random() * Math.PI * 2,
    speed: (big ? 0.55 : 0.75) + Math.random() * 0.4 + waveCount * 0.08,
    hp, maxHp: hp,
    fireCooldown: 60 + Math.floor(Math.random() * 100),
    type: big ? 'big' : 'small',
    wobble: Math.random() * Math.PI * 2,
    ...overrides,
  };
}

function spawnWave() {
  const count = 2 + Math.floor(waveCount * 1.4);
  for (let i = 0; i < count; i++) enemies.push(makeEnemy());
  bannerLabel = 'Wave ' + waveCount + '!';
  bannerTimer = 130;
}

// ---------------------------------------------------------------------------
// Particles
// ---------------------------------------------------------------------------
function burst(x, y, color, count = 9, speed = 3) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.5 + Math.random()) * speed;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, color, r: 2 + Math.random() * 3.5 });
  }
}

function ring(x, y, color) {
  waveRings.push({ x, y, r: 4, maxR: 55, color, life: 1 });
}

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------
function drawShip(x, y, angle, scale, hull, deck, glow) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 14; }

  // Hull
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(0, -20 * scale);
  ctx.lineTo(8 * scale,  12 * scale);
  ctx.lineTo(5 * scale,  17 * scale);
  ctx.lineTo(-5 * scale, 17 * scale);
  ctx.lineTo(-8 * scale, 12 * scale);
  ctx.closePath();
  ctx.fill();

  // Deck stripe
  ctx.fillStyle = deck;
  ctx.fillRect(-6 * scale, -2 * scale, 12 * scale, 7 * scale);

  // Sail
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.moveTo(0,  -20 * scale);
  ctx.lineTo(4 * scale, -5 * scale);
  ctx.lineTo(0,  -9 * scale);
  ctx.lineTo(-4 * scale, -5 * scale);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawCannonAim(x, y, angle) {
  ctx.save();
  ctx.strokeStyle = 'rgba(245,200,66,0.38)';
  ctx.lineWidth   = 1.2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(angle) * 60, y + Math.sin(angle) * 60);
  ctx.stroke();
  ctx.setLineDash([]);

  // Cannon barrel
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.fillStyle = '#888';
  ctx.fillRect(-3, -22, 6, 17);
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Firing
// ---------------------------------------------------------------------------
function firePlayer() {
  if (player.fireCooldown > 0) return;
  bullets.push({
    x: player.x, y: player.y,
    vx: Math.cos(player.fireAngle) * 9.5,
    vy: Math.sin(player.fireAngle) * 9.5,
    owner: 'player', life: 1.3,
  });
  player.fireCooldown = 18;
  burst(
    player.x + Math.cos(player.fireAngle) * 22,
    player.y + Math.sin(player.fireAngle) * 22,
    '#f5c842', 5, 2.5
  );
}

// ---------------------------------------------------------------------------
// Distance
// ---------------------------------------------------------------------------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ---------------------------------------------------------------------------
// Game over
// ---------------------------------------------------------------------------
function triggerGameOver() {
  gameActive = false;
  cancelAnimationFrame(frameId);
  if (onGameOverCb) onGameOverCb(score, waveCount);
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
function loop() {
  frameId = requestAnimationFrame(loop);
  if (!gameActive) return;

  // --- Background ocean ---
  ctx.fillStyle = '#0a1628';
  ctx.fillRect(0, 0, W, H);

  // Subtle grid shimmer
  ctx.strokeStyle = 'rgba(30,80,160,0.09)';
  ctx.lineWidth   = 0.5;
  const gs = 64;
  for (let x = 0; x < W; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // Wave rings (explosion ripples)
  for (let i = waveRings.length - 1; i >= 0; i--) {
    const wr = waveRings[i];
    wr.r    += 2.2;
    wr.life -= 0.035;
    if (wr.life <= 0) { waveRings.splice(i, 1); continue; }
    ctx.save();
    ctx.globalAlpha  = wr.life * 0.5;
    ctx.strokeStyle  = wr.color;
    ctx.lineWidth    = 1.5;
    ctx.beginPath();
    ctx.arc(wr.x, wr.y, wr.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // --- Input ---
  if (keys['ArrowLeft'])  player.angle -= 0.038;
  if (keys['ArrowRight']) player.angle += 0.038;
  if (keys['ArrowUp'])    player.speed  = Math.min(player.maxSpeed,  player.speed + 0.1);
  if (keys['ArrowDown'])  player.speed  = Math.max(-1.2,             player.speed - 0.12);
  if (keys['KeyA'])       player.fireAngle -= 0.055;
  if (keys['KeyD'])       player.fireAngle += 0.055;
  if (keys['Space'])      firePlayer();

  player.speed *= 0.965;
  player.x += Math.cos(player.angle) * player.speed;
  player.y += Math.sin(player.angle) * player.speed;
  player.x  = ((player.x % W) + W) % W;
  player.y  = ((player.y % H) + H) % H;
  if (player.fireCooldown > 0) player.fireCooldown--;
  if (player.invincible  > 0) player.invincible--;

  // Wake trail
  player.trail.push({ x: player.x, y: player.y, a: 0.38 });
  if (player.trail.length > 14) player.trail.shift();
  player.trail.forEach((t, i) => {
    t.a *= 0.87;
    ctx.globalAlpha = t.a * 0.28;
    ctx.fillStyle   = '#5bc8ff';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 3 * (i / player.trail.length), 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // Draw player (flash when invincible)
  const showPlayer = player.invincible === 0 || Math.floor(player.invincible / 4) % 2 === 0;
  if (showPlayer) {
    drawShip(player.x, player.y, player.angle, 1, '#c0a060', '#8b6914', '#f5c842');
    drawCannonAim(player.x, player.y, player.fireAngle);
  }

  // --- Enemies ---
  enemies.forEach((e, ei) => {
    e.wobble += 0.045;
    // Steer toward player
    const tx = player.x - e.x, ty = player.y - e.y;
    let da = Math.atan2(ty, tx) - e.angle;
    while (da >  Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    e.angle += da * 0.022;
    e.x += Math.cos(e.angle) * e.speed + Math.sin(e.wobble)      * 0.35;
    e.y += Math.sin(e.angle) * e.speed + Math.cos(e.wobble * 0.8) * 0.2;
    e.x = ((e.x % W) + W) % W;
    e.y = ((e.y % H) + H) % H;

    const sc = e.type === 'big' ? 1.45 : 0.88;
    drawShip(e.x, e.y, e.angle, sc, e.type === 'big' ? '#8b2020' : '#6b2020', '#4a0e0e', '#ff4444');

    // HP bar
    const hp = e.hp / e.maxHp;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(e.x - 22, e.y - 32, 44, 5);
    ctx.fillStyle = hp > 0.5 ? '#2ecc71' : '#e74c3c';
    ctx.fillRect(e.x - 22, e.y - 32, Math.round(44 * hp), 5);

    // Enemy fires
    e.fireCooldown--;
    if (e.fireCooldown <= 0 && dist(e, player) < 320) {
      const ba = Math.atan2(player.y - e.y, player.x - e.x);
      bullets.push({ x: e.x, y: e.y, vx: Math.cos(ba) * 5.2, vy: Math.sin(ba) * 5.2, owner: 'enemy', life: 1.6 });
      e.fireCooldown = 85 + Math.floor(Math.random() * 55);
    }

    // Ram collision
    if (player.invincible === 0 && dist(e, player) < (e.type === 'big' ? 30 : 20)) {
      health -= 12;
      player.invincible = 60;
      burst(player.x, player.y, '#e74c3c', 6);
      ring(player.x, player.y, '#e74c3c');
      updateHealth();
      if (health <= 0) triggerGameOver();
    }
  });

  // --- Bullets ---
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx; b.y += b.vy; b.life -= 0.012;
    if (b.life < 0 || b.x < -60 || b.x > W + 60 || b.y < -60 || b.y > H + 60) {
      bullets.splice(i, 1); continue;
    }
    ctx.shadowColor = b.owner === 'player' ? '#f5c842' : '#ff4444';
    ctx.shadowBlur  = 9;
    ctx.fillStyle   = b.owner === 'player' ? '#f5e16a' : '#ff6b6b';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.owner === 'player' ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (b.owner === 'player') {
      for (let j = enemies.length - 1; j >= 0; j--) {
        if (dist(b, enemies[j]) < (enemies[j].type === 'big' ? 27 : 18)) {
          enemies[j].hp--;
          burst(b.x, b.y, '#ff9944', 6);
          ring(b.x, b.y, '#ff9944');
          bullets.splice(i, 1);
          if (enemies[j].hp <= 0) {
            const pts = (enemies[j].type === 'big' ? 200 : 100) * waveCount;
            score += pts;
            scoreVal.textContent = score.toLocaleString();
            burst(enemies[j].x, enemies[j].y, '#ff4444', 14);
            burst(enemies[j].x, enemies[j].y, '#f5c842', 8, 4);
            ring(enemies[j].x, enemies[j].y, '#ff4444');
            enemies.splice(j, 1);
          }
          break;
        }
      }
    } else if (b.owner === 'enemy') {
      if (player.invincible === 0 && dist(b, player) < 17) {
        health -= 9;
        player.invincible = 40;
        burst(player.x, player.y, '#e74c3c', 5);
        ring(player.x, player.y, '#e74c3c');
        bullets.splice(i, 1);
        updateHealth();
        if (health <= 0) triggerGameOver();
      }
    }
  }

  // --- Particles ---
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx; p.y += p.vy;
    p.vx *= 0.91; p.vy *= 0.91;
    p.life -= 0.032;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    ctx.globalAlpha = p.life;
    ctx.fillStyle   = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // --- Wave progression ---
  spawnTimer++;
  if (enemies.length === 0 && spawnTimer > 80) {
    waveCount++;
    waveNumEl.textContent = waveCount;
    health = Math.min(100, health + 18);
    updateHealth();
    spawnTimer = 0;
    spawnWave();
  } else if (spawnTimer >= spawnCooldown && enemies.length < 6 + waveCount) {
    enemies.push(makeEnemy());
    spawnTimer = 0;
  }

  // --- Wave banner ---
  if (bannerTimer > 0) {
    bannerTimer--;
    const a = bannerTimer > 100 ? 1 : bannerTimer / 100;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle   = 'rgba(0,0,0,0.5)';
    const bw = 200, bh = 52;
    ctx.fillRect(W / 2 - bw / 2, H / 2 - bh / 2, bw, bh);
    ctx.fillStyle    = '#f5c842';
    ctx.font         = '500 22px system-ui, sans-serif';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bannerLabel, W / 2, H / 2);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export function startGame({ onGameOver } = {}) {
  onGameOverCb = onGameOver;
  init();
  cancelAnimationFrame(frameId);
  gameActive = true;
  loop();
}
