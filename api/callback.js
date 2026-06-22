function htmlEscape(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export default async function handler(req, res) {
  const code = req.query.code;

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI;

  if (!code) {
    return res.status(400).send("Missing authorization code");
  }

  if (!clientId || !clientSecret || !redirectUri) {
    return res.status(500).send("Missing Spotify environment variables");
  }

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const tokenResponse = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri
    })
  });

  const data = await tokenResponse.json();

  if (!tokenResponse.ok) {
    return res.status(tokenResponse.status).json(data);
  }

  const refreshToken = data.refresh_token;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(200).send(`
    <h1>Spotify connected</h1>
    <p>Copy this refresh token and save it in Vercel Environment Variables as:</p>
    <pre>SPOTIFY_REFRESH_TOKEN=${htmlEscape(refreshToken)}</pre>
    <p>After that, redeploy your Vercel project.</p>
  `);
}