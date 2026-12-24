import { prisma } from "../src/lib/prisma";
import { evaluate } from "../src/lib/alerts";
import { headlines } from "../src/lib/feeds";
async function tick() {
  try {
    await headlines().catch(() => console.warn("RSS refresh unavailable"));
    const users = await prisma.priceAlert.findMany({
      where: { triggeredAt: null },
      select: { userId: true },
      distinct: ["userId"],
    });
    for (const { userId } of users) await evaluate(userId);
    await prisma.challenge.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    await prisma.session.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
  } catch {
    console.error("Scheduled check failed");
    process.exitCode = 1;
  }
  if (!process.argv.includes("--once")) setTimeout(tick, 900000);
  else await prisma.$disconnect();
}
tick();
