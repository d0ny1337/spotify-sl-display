export default async function handler(req, res) {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI;

  if (!clientId || !redirectUri) {
    return res.status(500).send("Missing SPOTIFY_CLIENT_ID or SPOTIFY_REDIRECT_URI");
  }

  const scope = "user-read-currently-playing";

  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    scope,
    redirect_uri: redirectUri
  });

  const url = `https://accounts.spotify.com/authorize?${params.toString()}`;

  res.writeHead(302, { Location: url });
  res.end();
}