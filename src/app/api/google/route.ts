import { cookies } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
import { jwtVerify, createLocalJWKSet, type JSONWebKeySet } from "jose";
import { google } from "@/lib/google";
import { issueSession } from "@/lib/session";
import { remote } from "@/lib/remote";
import { prisma } from "@/lib/prisma";
const random = () => randomBytes(32).toString("base64url");
export async function GET(req: Request) {
  if (!google)
    return Response.json(
      { error: "Google sign-in unavailable" },
      { status: 503 },
    );
  const { client_id, client_secret, origin } = google;
  const redirect_uri = origin + "/api/google";
  const jar = await cookies();
  const key = "__Host-stockai-oauth";
  const q = new URL(req.url).searchParams;
  if (q.has("start")) {
    const state = random(),
      nonce = random(),
      verifier = random();
    jar.set(key, [state, nonce, verifier].join("."), {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 300,
    });
    const params = new URLSearchParams({
      client_id,
      redirect_uri,
      response_type: "code",
      scope: "openid email",
      state,
      nonce,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    });
    return Response.redirect(
      "https://accounts.google.com/o/oauth2/v2/auth?" + params,
    );
  }
  const fail = () => Response.redirect(origin + "/login?google=failed");
  const [state, nonce, verifier] = (jar.get(key)?.value || "").split(".");
  jar.set(key, "", { secure: true, path: "/", maxAge: 0 });
  const code = q.get("code");
  if (!code || !state || !nonce || !verifier || q.get("state") !== state)
    return fail();
  try {
    const token = await remote("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        code,
        client_id,
        client_secret,
        redirect_uri,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }).toString(),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    if (!token.ok) return fail();
    const { id_token } = (await token.json()) as { id_token: string };
    const keys = await remote("https://www.googleapis.com/oauth2/v3/certs");
    const { payload } = await jwtVerify(
      id_token,
      createLocalJWKSet((await keys.json()) as JSONWebKeySet),
      {
        issuer: ["https://accounts.google.com", "accounts.google.com"],
        audience: client_id,
        algorithms: ["RS256"],
        requiredClaims: ["exp", "sub", "iat"],
      },
    );
    if (
      payload.nonce !== nonce ||
      payload.email_verified !== true ||
      typeof payload.email !== "string" ||
      !payload.sub
    )
      return fail();
    const email = payload.email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (
      !user?.emailVerified ||
      (user.googleId && user.googleId !== payload.sub)
    )
      return fail();
    if (!user.googleId) {
      if (!email.endsWith("@gmail.com") && !payload.hd) return fail();
      await prisma.user.update({
        where: { id: user.id, AND: [{ googleId: null }] },
        data: { googleId: payload.sub },
      });
    }
    await issueSession(user.id);
    return Response.redirect(origin + "/");
  } catch {
    return fail();
  }
}
