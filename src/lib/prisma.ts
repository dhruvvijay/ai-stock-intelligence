import { PrismaClient } from '@/generated/prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
function createPrismaClient(){
  const url=process.env.DATABASE_URL;
  if(!url?.startsWith('file:'))throw new Error('Configure DATABASE_URL with a persistent SQLite file.');
  return new PrismaClient({adapter:new PrismaBetterSqlite3({url})});
}
export const prisma=globalForPrisma.prisma??createPrismaClient();
if(process.env.NODE_ENV!=='production')globalForPrisma.prisma=prisma;
