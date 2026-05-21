import { DiscordSDK } from '@discord/embedded-app-sdk';
import { startGame } from './game.js';

// ---------------------------------------------------------------------------
// Discord Activity bootstrap
// ---------------------------------------------------------------------------

const DISCORD_CLIENT_ID = import.meta.env.VITE_DISCORD_CLIENT_ID || '';

const overlay  = document.getElementById('overlay');
const actionBtn = document.getElementById('action-btn');
const userTag  = document.getElementById('user-tag');

let discordReady = false;
let currentUser  = null;

async function initDiscord() {
  if (!DISCORD_CLIENT_ID) {
    // Running outside Discord (plain browser / dev mode without env var)
    console.warn('[Seafight] No VITE_DISCORD_CLIENT_ID — running in standalone mode.');
    return;
  }

  try {
    const sdk = new DiscordSDK(DISCORD_CLIENT_ID);
    await sdk.ready();

    // Authorize and get a short-lived code
    const { code } = await sdk.commands.authorize({
      client_id: DISCORD_CLIENT_ID,
      response_type: 'code',
      state: '',
      prompt: 'none',
      scope: ['identify'],
    });

    // Exchange the code for an access token via our Express server
    const res = await fetch('/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    const { access_token } = await res.json();

    // Authenticate the SDK with the token
    await sdk.commands.authenticate({ access_token });

    // Fetch the current Discord user
    const me = await fetch('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${access_token}` },
    }).then(r => r.json());

    currentUser = me;
    userTag.textContent = `Playing as ${me.username}`;
    discordReady = true;

    console.log('[Seafight] Discord Activity ready ✓', me.username);
  } catch (err) {
    console.error('[Seafight] Discord init failed, falling back to standalone:', err);
  }
}

// ---------------------------------------------------------------------------
// Wire up the start button
// ---------------------------------------------------------------------------

actionBtn.addEventListener('click', () => {
  overlay.classList.add('hidden');
  startGame({
    onGameOver: (score, wave) => {
      const h = overlay.querySelector('h1');
      const p = overlay.querySelector('p');
      h.textContent = '💀 Ship Sunk!';
      p.innerHTML = `Score: <strong style="color:#f5c842">${score.toLocaleString()}</strong><br>Reached wave ${wave}`;
      actionBtn.textContent = 'Play Again';
      overlay.classList.remove('hidden');
    },
  });
});

// Boot Discord SDK in parallel (non-blocking)
initDiscord();
