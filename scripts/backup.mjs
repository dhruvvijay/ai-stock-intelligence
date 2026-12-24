import Database from "better-sqlite3";
import { mkdir, readdir, rename, unlink } from "node:fs/promises";
import { join } from "node:path";
process.umask(0o077);
const dir = process.env.BACKUP_DIR;
if (!dir || !process.env.DATABASE_URL?.startsWith("file:"))
  throw Error("Set BACKUP_DIR and DATABASE_URL");
await mkdir(dir, { recursive: true });
const db = new Database(process.env.DATABASE_URL.slice(5), {
  readonly: true,
  fileMustExist: true,
});
const name = join(
  dir,
  "stockai-" + new Date().toISOString().replaceAll(":", "-") + ".sqlite",
);
await db.backup(name + ".partial");
db.close();
const check = new Database(name + ".partial", { readonly: true });
if (
  check.pragma("integrity_check", { simple: true }) !== "ok" ||
  check.pragma("foreign_key_check").length
)
  throw Error("Backup verification failed");
check.close();
await rename(name + ".partial", name);
for (const old of (await readdir(dir))
  .filter((x) =>
    /^stockai-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z\.sqlite$/.test(x),
  )
  .sort()
  .slice(0, -14))
  await unlink(join(dir, old));
console.log("Verified backup", name);
