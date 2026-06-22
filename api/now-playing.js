function msToTime(ms) {
  if (!ms || ms < 0) return "00:00";

  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function safeText(value, maxLength = 80) {
  if (!value) return "";
  return String(value)
    .replaceAll("\n", " ")
    .replaceAll("\r", " ")
    .slice(0, maxLength);
}

async function getAccessToken() {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const refreshToken = process.env.SPOTIFY_REFRESH_TOKEN;

  if (!clientId) {
    throw new Error("Missing SPOTIFY_CLIENT_ID");
  }

  if (!clientSecret) {
    throw new Error("Missing SPOTIFY_CLIENT_SECRET");
  }

  if (!refreshToken) {
    throw new Error("Missing SPOTIFY_REFRESH_TOKEN");
  }

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Spotify token error: ${JSON.stringify(data)}`);
  }

  if (!data.access_token) {
    throw new Error("Spotify did not return access_token");
  }

  return data.access_token;
}

export default async function handler(req, res) {
  const providedKey = req.query.key;
  const expectedKey = process.env.SL_SHARED_SECRET;

  if (expectedKey && providedKey !== expectedKey) {
    return res.status(403).send("Forbidden");
  }

  try {
    const accessToken = await getAccessToken();

    const response = await fetch("https://api.spotify.com/v1/me/player/currently-playing", {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    if (response.status === 204) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      return res.status(200).send("🎵 Spotify\nNothing playing");
    }

    const rawText = await response.text();

    if (!response.ok) {
      return res.status(200).send(
        "🎵 Spotify\nSpotify API error:\n" +
        response.status +
        "\n" +
        rawText
      );
    }

    let data;

    try {
      data = JSON.parse(rawText);
    } catch (error) {
      throw new Error("Could not parse Spotify response: " + rawText);
    }

    if (!data || !data.item) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      return res.status(200).send("🎵 Spotify\nNothing playing");
    }

    const track = safeText(data.item.name, 60);

    const artists = data.item.artists
      ? data.item.artists.map((a) => safeText(a.name, 40)).join(", ")
      : "Unknown artist";

    const progress = msToTime(data.progress_ms || 0);
    const duration = msToTime(data.item.duration_ms || 0);

    const playState = data.is_playing ? "▶" : "⏸";

    const text = `🎵 Spotify ${playState}\n${artists} — ${track}\n${progress} / ${duration}`;

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");

    return res.status(200).send(text);
  } catch (error) {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");

    return res.status(200).send(
      "🎵 Spotify\nServer error:\n" + error.message
    );
  }
}
