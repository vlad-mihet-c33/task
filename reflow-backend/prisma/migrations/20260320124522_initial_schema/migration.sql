-- CreateTable
CREATE TABLE "TradeOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tradeOrderNumber" TEXT NOT NULL,
    "instrumentId" TEXT NOT NULL,
    "quantity" REAL NOT NULL,
    "settlementDate" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SettlementChannel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "OperatingHours" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dayOfWeek" INTEGER NOT NULL,
    "startHour" INTEGER NOT NULL,
    "endHour" INTEGER NOT NULL,
    "settlementChannelId" TEXT NOT NULL,
    CONSTRAINT "OperatingHours_settlementChannelId_fkey" FOREIGN KEY ("settlementChannelId") REFERENCES "SettlementChannel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BlackoutWindow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "reason" TEXT,
    "settlementChannelId" TEXT NOT NULL,
    CONSTRAINT "BlackoutWindow_settlementChannelId_fkey" FOREIGN KEY ("settlementChannelId") REFERENCES "SettlementChannel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SettlementTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskReference" TEXT NOT NULL,
    "taskType" TEXT NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "prepTimeMinutes" INTEGER NOT NULL DEFAULT 0,
    "isRegulatoryHold" BOOLEAN NOT NULL DEFAULT false,
    "dependsOnTaskIds" TEXT NOT NULL DEFAULT '[]',
    "tradeOrderId" TEXT NOT NULL,
    "settlementChannelId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SettlementTask_tradeOrderId_fkey" FOREIGN KEY ("tradeOrderId") REFERENCES "TradeOrder" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SettlementTask_settlementChannelId_fkey" FOREIGN KEY ("settlementChannelId") REFERENCES "SettlementChannel" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Scenario" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ScenarioOrder" (
    "scenarioId" TEXT NOT NULL,
    "tradeOrderId" TEXT NOT NULL,

    PRIMARY KEY ("scenarioId", "tradeOrderId"),
    CONSTRAINT "ScenarioOrder_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "Scenario" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScenarioOrder_tradeOrderId_fkey" FOREIGN KEY ("tradeOrderId") REFERENCES "TradeOrder" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "TradeOrder_tradeOrderNumber_key" ON "TradeOrder"("tradeOrderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "SettlementTask_taskReference_key" ON "SettlementTask"("taskReference");
