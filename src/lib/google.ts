const { APP_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env;
export const google =
  APP_URL?.startsWith("https://") && GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
    ? {
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        origin: new URL(APP_URL).origin,
      }
    : null;
