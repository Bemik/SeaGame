require('dotenv').config({ path: '../.env' });
const express = require('express');
const fetch = require('node-fetch');

const app = express();
app.use(express.json());

// Allow requests from Vite dev server and Discord iframe
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// Discord OAuth2 token exchange endpoint
// Discord Activity SDK calls this to swap a short-lived code for an access token
app.post('/api/token', async (req, res) => {
  const { code } = req.body;

  if (!code) {
    return res.status(400).json({ error: 'Missing code' });
  }

  try {
    const response = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id:     process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type:    'authorization_code',
        code,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Discord token error:', data);
      return res.status(response.status).json({ error: data.error_description || 'Token exchange failed' });
    }

    // Only forward the access_token — never expose client_secret to the client
    return res.json({ access_token: data.access_token });
  } catch (err) {
    console.error('Server error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Health check
app.get('/api/ping', (_req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
