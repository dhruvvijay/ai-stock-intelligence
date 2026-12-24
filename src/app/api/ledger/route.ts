import { z } from "zod";
import { parse } from "csv-parse/sync";
import { prisma } from "@/lib/prisma";
import { book } from "@/lib/finance";
import { currentUser, denied } from "@/lib/session";
const columns = ["day", "instrument", "action", "units", "price", "fee"];
const trade = z
  .object({
    day: z.iso
      .date()
      .refine(
        (d) =>
          d <= new Date(Date.now() + 19800000).toISOString().slice(0, 10) &&
          d >= "1900-01-01",
      ),
    instrument: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^(?:(?:NSE|BSE):[A-Z0-9][A-Z0-9&.-]{0,38}|MF:\d{4,9})$/),
    action: z.enum(["buy", "sell", "dividend", "split"]),
    units: z.coerce.number().min(1e-8).max(1e9),
    price: z.coerce.number().nonnegative().max(1e9),
    fee: z.coerce.number().nonnegative().max(1e9),
  })
  .refine((r) =>
    r.action === "split"
      ? r.price === 0 && r.fee === 0 && r.units <= 10000
      : r.price > 0,
  );
const orderBy = [{ day: "asc" as const }, { id: "asc" as const }];
export async function GET() {
  const userId = (await currentUser())?.id;
  if (!userId) return denied();
  return Response.json(
    await prisma.ledgerEntry.findMany({ where: { userId }, orderBy }),
  );
}
const bad = (error: string) => Response.json({ error }, { status: 400 });
export async function POST(req: Request) {
  const userId = (await currentUser(true))?.id;
  if (!userId) return denied();
  const data = await req.json().catch(() => null);
  let input = [data];
  if (typeof data?.csv === "string") {
    if (data.csv.length > 100000) return bad("File too large");
    try {
      const [header, ...rows] = parse(data.csv, {
        bom: true,
        trim: true,
        skip_empty_lines: true,
      });
      if (JSON.stringify(header) !== JSON.stringify(columns))
        return bad("Use the template headers in order.");
      input = rows.map((row: string[]) =>
        Object.fromEntries(columns.map((key, i) => [key, row[i]])),
      );
    } catch {
      return bad("Invalid CSV");
    }
  }
  const parsed = z.array(trade).min(1).max(500).safeParse(input);
  if (!parsed.success)
    return bad(
      "Check dates, symbol format, units, price and fee. Import 1–500 rows at a time.",
    );
  const rows = parsed.data;
  return prisma.$transaction(async (tx) => {
    const old = await tx.ledgerEntry.findMany({ where: { userId }, orderBy });
    const all = [...old, ...rows].sort((a, b) => a.day.localeCompare(b.day));
    if (all.length > 10000 || new Set(all.map((x) => x.instrument)).size > 30)
      return bad("Limit of 30 instruments and 10,000 entries.");
    try {
      book(all);
    } catch (e) {
      return bad((e as Error).message);
    }
    await tx.ledgerEntry.createMany({
      data: rows.map((r) => ({ ...r, userId, label: r.instrument })),
    });
    return Response.json({ count: rows.length });
  });
}
export async function DELETE(req: Request) {
  const userId = (await currentUser(true))?.id;
  if (!userId) return denied();
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isSafeInteger(id)) return bad("Invalid entry");
  return prisma.$transaction(async (tx) => {
    const rows = await tx.ledgerEntry.findMany({ where: { userId }, orderBy });
    try {
      book(rows.filter((r) => r.id !== id));
    } catch {
      return bad("Remove dependent transactions first.");
    }
    await tx.ledgerEntry.deleteMany({ where: { userId, id } });
    return Response.json({ success: true });
  });
}
