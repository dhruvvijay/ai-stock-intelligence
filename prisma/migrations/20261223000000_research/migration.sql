-- CreateTable
CREATE TABLE "Challenge" (
    "digest" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    CONSTRAINT "Challenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "keys" TEXT NOT NULL,
    CONSTRAINT "Subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LedgerEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" TEXT NOT NULL,
    "instrument" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "units" REAL NOT NULL,
    "price" REAL NOT NULL,
    "fee" REAL NOT NULL,
    "day" TEXT NOT NULL,
    CONSTRAINT "LedgerEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Snapshot" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

ALTER TABLE User ADD COLUMN experience TEXT NOT NULL DEFAULT 'beginner';
ALTER TABLE User ADD COLUMN emailVerified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE User ADD COLUMN googleId TEXT;
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
ALTER TABLE User ADD COLUMN phoneVerified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE User ADD COLUMN emailAlerts BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE PriceAlert ADD COLUMN provider BOOLEAN NOT NULL DEFAULT false;
-- CreateIndex
CREATE UNIQUE INDEX "Challenge_userId_purpose_key" ON "Challenge"("userId", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_endpoint_key" ON "Subscription"("endpoint");

-- CreateIndex
CREATE INDEX "LedgerEntry_userId_day_idx" ON "LedgerEntry"("userId", "day");
