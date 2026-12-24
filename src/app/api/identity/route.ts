import { google } from "@/lib/google";
import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import {
  currentUser,
  denied,
  endSession,
  verify,
  hashPassword,
  safeMutation,
} from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { mailReady, send } from "@/lib/mail";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const invalid = (error = "Invalid or expired code.", status = 400) =>
  Response.json({ error }, { status });
const ok = () => Response.json({ success: true });
const attempts = new Map<string, number[]>();
function limited(key: string, n: number) {
  const times = (attempts.get(key) || []).filter(
    (x) => x > Date.now() - 600000,
  );
  if (times.length >= n) return true;
  if (attempts.size > 5000) attempts.clear();
  attempts.set(key, [...times, Date.now()]);
  return false;
}
export function GET() {
  return Response.json({ mail: mailReady, google: !!google });
}
async function issue(userId: string, purpose: string) {
  const token = randomBytes(24).toString("hex");
  const data = {
    digest: digest(token),
    expiresAt: new Date(
      Date.now() + (purpose === "backup" ? 365 * 86400000 : 900000),
    ),
  };
  await prisma.challenge.upsert({
    where: { userId_purpose: { userId, purpose } },
    create: { userId, purpose, ...data },
    update: data,
  });
  return token;
}
export async function POST(req: Request) {
  if (!safeMutation(req.headers)) return denied();
  const parsed = z
    .object({
      action: z.string(),
      email: z.string().trim().toLowerCase().email().max(254).optional(),
      code: z.string().trim().max(100).optional(),
      password: z.string().min(10).max(128).optional(),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid("Check email, code and password length.");
  const { action, email, code, password } = parsed.data;
  if (limited("global", 200)) return invalid("Try again later", 429);
  if (action === "reset" || action === "request") {
    if (!email) return invalid("Email required");
    if (limited(action + email, action === "request" ? 3 : 10))
      return invalid("Try again in 10 minutes.", 429);
    const row = await prisma.user.findUnique({ where: { email } });
    if (action === "request") {
      if (!mailReady) return invalid("Email delivery unavailable.");
      if (row?.emailVerified)
        try {
          await send(
            email,
            "StockAI password recovery",
            "Your single-use code expires in 15 minutes. Ignore this if you did not request it. Code: " +
              (await issue(row.id, "reset")),
          );
        } catch {
          console.warn("Recovery delivery unavailable");
        }
      return ok();
    }
    if (!row || !password || !code) return invalid();
    const where = {
      userId: row.id,
      digest: digest(code),
      purpose: { in: ["backup", "reset"] },
      expiresAt: { gt: new Date() },
    };
    if (!(await prisma.challenge.findFirst({ where }))) return invalid();
    const hash = await hashPassword(password);
    return prisma.$transaction(async (tx) => {
      if (!(await tx.challenge.deleteMany({ where })).count) return invalid();
      await tx.challenge.deleteMany({ where: { userId: row.id } });
      await tx.session.deleteMany({ where: { userId: row.id } });
      await tx.user.update({ where: { id: row.id }, data: { password: hash } });
      return ok();
    });
  }
  const user = await currentUser(true);
  if (!user) return denied();
  const userId = user.id;
  if (limited(userId, 12)) return invalid("Try again in 10 minutes.", 429);
  if (action === "export") {
    const data = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        entries: true,
        portfolioHoldings: true,
        watchlists: { include: { items: true } },
        bookmarks: true,
        chatMessages: true,
        riskProfiles: true,
        learningProgress: true,
        notifications: true,
        trades: true,
        alerts: true,
        savedItems: true,
      },
    });
    return Response.json({ profile: user, ...data });
  }
  if (action === "verify" && user.email && mailReady) {
    if (!code) {
      if (limited("verify" + userId, 3)) return invalid("Try again later.");
      try {
        await send(
          user.email,
          "Verify your StockAI email",
          "Enter this code in Settings within 15 minutes: " +
            (await issue(userId, "verify")),
        );
        return ok();
      } catch {
        return invalid("Delivery unavailable.");
      }
    }
    return prisma.$transaction(async (tx) => {
      if (
        !(
          await tx.challenge.deleteMany({
            where: {
              userId,
              purpose: "verify",
              digest: digest(code),
              expiresAt: { gt: new Date() },
            },
          })
        ).count
      )
        return invalid();
      await tx.user.update({
        where: { id: userId },
        data: { emailVerified: true },
      });
      return ok();
    });
  }
  const row = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!password || !(await verify(password, row.password)))
    return invalid("Check your current password.");
  if (action === "backup")
    return Response.json({ code: await issue(userId, "backup") });
  if (action === "delete" && code === "DELETE") {
    const where = { userId };
    await prisma.$transaction([
      prisma.watchlist.deleteMany({ where }),
      prisma.portfolioHolding.deleteMany({ where }),
      prisma.learningProgress.deleteMany({ where }),
      prisma.notification.deleteMany({ where }),
      prisma.riskProfile.deleteMany({ where }),
      prisma.chatMessage.deleteMany({ where }),
      prisma.bookmark.deleteMany({ where }),
      prisma.user.delete({ where: { id: userId, password: row.password } }),
    ]);
    await endSession();
    return ok();
  }
  return invalid();
}
