import { prisma } from "./prisma";
import { history } from "./feeds";
import { mailReady, send } from "./mail";
export async function evaluate(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      priceAlerts: true,
      email: true,
      emailVerified: true,
      emailAlerts: true,
    },
  });
  if (!user?.priceAlerts) return;
  const pending = await prisma.priceAlert.findMany({
    where: { userId, triggeredAt: null },
    include: { stock: true },
  });
  for (const { id, stock, target, direction, provider } of pending) {
    let price = stock.currentPrice,
      source = "Sample price";
    if (provider) {
      const series = await history("NSE:" + stock.symbol).catch(() => null);
      const bar = series?.bars.at(-1);
      if (
        !bar ||
        series?.stale ||
        Date.now() - Date.parse(bar.time) > 5 * 86400000
      )
        continue;
      price = bar.close;
      source = "Upstox NSE close (" + bar.time + ")";
    }
    if (direction === "above" ? price < target : price > target) continue;
    const title = stock.symbol + " price alert",
      message =
        source +
        " ₹" +
        price +
        " reached your " +
        direction +
        " target of ₹" +
        target +
        ".";
    const delivered = await prisma.$transaction(async (tx) => {
      const claimed = await tx.priceAlert.updateMany({
        where: { id, userId, triggeredAt: null },
        data: { triggeredAt: new Date() },
      });
      if (claimed.count)
        await tx.notification.create({
          data: { userId, type: "price", title, message },
        });
      return claimed.count;
    });
    if (
      delivered &&
      user.emailVerified &&
      user.emailAlerts &&
      user.email &&
      mailReady
    )
      await send(user.email, title, message).catch(() =>
        console.warn("Alert email delivery failed"),
      );
  }
}
