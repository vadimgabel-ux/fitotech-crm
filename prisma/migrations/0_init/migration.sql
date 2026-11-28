-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'MANAGER');

-- CreateEnum
CREATE TYPE "PlantCategory" AS ENUM ('HERB', 'MICROGREEN', 'OTHER');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CartridgeStatus" AS ENUM ('STOCK', 'SOLD', 'IN_USE', 'COMPLETED', 'EXPIRED', 'RECALLED');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'DEMO', 'WON', 'LOST');

-- CreateEnum
CREATE TYPE "LeadSegment" AS ENUM ('HOTEL', 'FINE_DINING', 'WELLNESS', 'INSTITUTIONAL', 'RETAIL', 'OTHER');

-- CreateEnum
CREATE TYPE "TouchKind" AS ENUM ('COLD_1', 'FOLLOWUP_2', 'FOLLOWUP_3', 'LI_CONNECT', 'LI_DM_1', 'LI_DM_2', 'IG_DM_1', 'IG_DM_2', 'WA_MSG_1', 'WA_MSG_2', 'AMBASSADOR', 'OTHER');

-- CreateEnum
CREATE TYPE "TouchStatus" AS ENUM ('PLANNED', 'SENT', 'SKIPPED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'MANAGER',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GrowModule" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "experimental" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GrowModule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shelf" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Shelf_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlantType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "PlantCategory" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "codePrefix" VARCHAR(2),

    CONSTRAINT "PlantType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "plantTypeId" TEXT,
    "packageWeightGrams" INTEGER,
    "unit" TEXT NOT NULL DEFAULT 'pcs',
    "defaultPriceCents" INTEGER NOT NULL,
    "defaultVatRate" DECIMAL(4,2) NOT NULL DEFAULT 3.00,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HarvestRecord" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "shelfId" TEXT NOT NULL,
    "plantTypeId" TEXT NOT NULL,
    "weightGrams" INTEGER NOT NULL,
    "harvestedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "photoUrl" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HarvestRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "vatNumber" TEXT,
    "street" TEXT,
    "city" TEXT,
    "postalCode" TEXT,
    "country" TEXT NOT NULL DEFAULT 'Luxembourg',
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "clientId" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueAt" TIMESTAMP(3),
    "status" "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
    "subtotalCents" INTEGER NOT NULL DEFAULT 0,
    "vatCents" INTEGER NOT NULL DEFAULT 0,
    "totalCents" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "sentAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceItem" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "productId" TEXT,
    "description" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'pcs',
    "unitPriceCents" INTEGER NOT NULL,
    "vatRate" DECIMAL(4,2) NOT NULL,
    "subtotalCents" INTEGER NOT NULL,
    "vatCents" INTEGER NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "InvoiceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Measurement" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "ph" DECIMAL(4,2),
    "ppm" INTEGER,
    "measuredAt" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Measurement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CartridgeBatch" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "plantTypeId" TEXT NOT NULL,
    "totalCount" INTEGER NOT NULL,
    "producedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "printCount" INTEGER NOT NULL DEFAULT 0,
    "firstPrintedAt" TIMESTAMP(3),
    "lastPrintedAt" TIMESTAMP(3),
    "lastPrintedById" TEXT,

    CONSTRAINT "CartridgeBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cartridge" (
    "id" TEXT NOT NULL,
    "arucoIdL" INTEGER NOT NULL,
    "arucoIdR" INTEGER NOT NULL,
    "code" TEXT,
    "batchId" TEXT NOT NULL,
    "plantTypeId" TEXT NOT NULL,
    "status" "CartridgeStatus" NOT NULL DEFAULT 'STOCK',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "soldToClientId" TEXT,
    "soldAt" TIMESTAMP(3),
    "invoiceItemId" TEXT,
    "firstSeenAt" TIMESTAMP(3),
    "firstSeenDeviceId" INTEGER,
    "firstSeenDeviceName" TEXT,
    "firstSeenSlot" INTEGER,
    "completedAt" TIMESTAMP(3),
    "experimentNotes" TEXT,
    "closingComment" TEXT,
    "harvestGrams" DOUBLE PRECISION,
    "closingPhotoUrl" TEXT,
    "closingPhotoData" BYTEA,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cartridge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanySettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "name" TEXT NOT NULL,
    "addressLine1" TEXT NOT NULL,
    "addressLine2" TEXT,
    "city" TEXT,
    "postalCode" TEXT,
    "country" TEXT NOT NULL DEFAULT 'Luxembourg',
    "vatNumber" TEXT,
    "rcsNumber" TEXT,
    "iban" TEXT,
    "bic" TEXT,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "website" TEXT,
    "invoicePrefix" TEXT NOT NULL DEFAULT 'FT-',
    "invoiceNextSequence" INTEGER NOT NULL DEFAULT 1,
    "defaultVatRate" DECIMAL(4,2) NOT NULL DEFAULT 3.00,
    "defaultPaymentDays" INTEGER NOT NULL DEFAULT 30,
    "invoiceFooter" TEXT,
    "logoUrl" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanySettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "venue" TEXT,
    "segment" "LeadSegment" NOT NULL DEFAULT 'OTHER',
    "city" TEXT,
    "country" TEXT,
    "language" TEXT NOT NULL DEFAULT 'en',
    "source" TEXT,
    "product" TEXT,
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "autopilot" BOOLEAN NOT NULL DEFAULT false,
    "linkedinUrl" TEXT,
    "linkedinAccepted" BOOLEAN NOT NULL DEFAULT false,
    "linkedinAcceptedAt" TIMESTAMP(3),
    "instagramHandle" TEXT,
    "isAmbassador" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "convertedToClientId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadTouch" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "kind" "TouchKind" NOT NULL DEFAULT 'COLD_1',
    "channel" TEXT NOT NULL DEFAULT 'email',
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "scheduledFor" TIMESTAMP(3),
    "status" "TouchStatus" NOT NULL DEFAULT 'PLANNED',
    "sentAt" TIMESTAMP(3),
    "sentById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeadTouch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InboundMessage" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "fromAddr" TEXT,
    "subject" TEXT,
    "leadId" TEXT,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InboundMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "dueAt" TIMESTAMP(3),
    "done" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" TIMESTAMP(3),
    "channel" TEXT,
    "leadId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "GrowModule_code_key" ON "GrowModule"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Shelf_moduleId_number_key" ON "Shelf"("moduleId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "PlantType_name_key" ON "PlantType"("name");

-- CreateIndex
CREATE UNIQUE INDEX "PlantType_codePrefix_key" ON "PlantType"("codePrefix");

-- CreateIndex
CREATE UNIQUE INDEX "Product_name_key" ON "Product"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");

-- CreateIndex
CREATE INDEX "HarvestRecord_harvestedAt_idx" ON "HarvestRecord"("harvestedAt");

-- CreateIndex
CREATE INDEX "HarvestRecord_moduleId_shelfId_idx" ON "HarvestRecord"("moduleId", "shelfId");

-- CreateIndex
CREATE INDEX "HarvestRecord_plantTypeId_idx" ON "HarvestRecord"("plantTypeId");

-- CreateIndex
CREATE INDEX "Client_name_idx" ON "Client"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_number_key" ON "Invoice"("number");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_sequence_key" ON "Invoice"("sequence");

-- CreateIndex
CREATE INDEX "Invoice_status_idx" ON "Invoice"("status");

-- CreateIndex
CREATE INDEX "Invoice_clientId_idx" ON "Invoice"("clientId");

-- CreateIndex
CREATE INDEX "Invoice_issuedAt_idx" ON "Invoice"("issuedAt");

-- CreateIndex
CREATE INDEX "Measurement_measuredAt_idx" ON "Measurement"("measuredAt");

-- CreateIndex
CREATE INDEX "Measurement_moduleId_idx" ON "Measurement"("moduleId");

-- CreateIndex
CREATE UNIQUE INDEX "CartridgeBatch_code_key" ON "CartridgeBatch"("code");

-- CreateIndex
CREATE INDEX "CartridgeBatch_producedAt_idx" ON "CartridgeBatch"("producedAt");

-- CreateIndex
CREATE INDEX "CartridgeBatch_plantTypeId_idx" ON "CartridgeBatch"("plantTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "Cartridge_code_key" ON "Cartridge"("code");

-- CreateIndex
CREATE INDEX "Cartridge_status_idx" ON "Cartridge"("status");

-- CreateIndex
CREATE INDEX "Cartridge_soldToClientId_idx" ON "Cartridge"("soldToClientId");

-- CreateIndex
CREATE INDEX "Cartridge_batchId_idx" ON "Cartridge"("batchId");

-- CreateIndex
CREATE INDEX "Cartridge_expiresAt_idx" ON "Cartridge"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Cartridge_arucoIdL_arucoIdR_key" ON "Cartridge"("arucoIdL", "arucoIdR");

-- CreateIndex
CREATE INDEX "Lead_status_idx" ON "Lead"("status");

-- CreateIndex
CREATE INDEX "Lead_segment_idx" ON "Lead"("segment");

-- CreateIndex
CREATE INDEX "Lead_createdAt_idx" ON "Lead"("createdAt");

-- CreateIndex
CREATE INDEX "Lead_email_idx" ON "Lead"("email");

-- CreateIndex
CREATE INDEX "LeadTouch_leadId_idx" ON "LeadTouch"("leadId");

-- CreateIndex
CREATE INDEX "LeadTouch_status_idx" ON "LeadTouch"("status");

-- CreateIndex
CREATE INDEX "LeadTouch_scheduledFor_idx" ON "LeadTouch"("scheduledFor");

-- CreateIndex
CREATE UNIQUE INDEX "InboundMessage_messageId_key" ON "InboundMessage"("messageId");

-- CreateIndex
CREATE INDEX "InboundMessage_processedAt_idx" ON "InboundMessage"("processedAt");

-- CreateIndex
CREATE INDEX "InboundMessage_leadId_idx" ON "InboundMessage"("leadId");

-- CreateIndex
CREATE INDEX "Task_done_dueAt_idx" ON "Task"("done", "dueAt");

-- CreateIndex
CREATE INDEX "Task_leadId_idx" ON "Task"("leadId");

-- AddForeignKey
ALTER TABLE "Shelf" ADD CONSTRAINT "Shelf_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "GrowModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_plantTypeId_fkey" FOREIGN KEY ("plantTypeId") REFERENCES "PlantType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HarvestRecord" ADD CONSTRAINT "HarvestRecord_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "GrowModule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HarvestRecord" ADD CONSTRAINT "HarvestRecord_shelfId_fkey" FOREIGN KEY ("shelfId") REFERENCES "Shelf"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HarvestRecord" ADD CONSTRAINT "HarvestRecord_plantTypeId_fkey" FOREIGN KEY ("plantTypeId") REFERENCES "PlantType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HarvestRecord" ADD CONSTRAINT "HarvestRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Measurement" ADD CONSTRAINT "Measurement_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "GrowModule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Measurement" ADD CONSTRAINT "Measurement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartridgeBatch" ADD CONSTRAINT "CartridgeBatch_plantTypeId_fkey" FOREIGN KEY ("plantTypeId") REFERENCES "PlantType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartridgeBatch" ADD CONSTRAINT "CartridgeBatch_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartridgeBatch" ADD CONSTRAINT "CartridgeBatch_lastPrintedById_fkey" FOREIGN KEY ("lastPrintedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cartridge" ADD CONSTRAINT "Cartridge_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "CartridgeBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cartridge" ADD CONSTRAINT "Cartridge_plantTypeId_fkey" FOREIGN KEY ("plantTypeId") REFERENCES "PlantType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cartridge" ADD CONSTRAINT "Cartridge_soldToClientId_fkey" FOREIGN KEY ("soldToClientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cartridge" ADD CONSTRAINT "Cartridge_invoiceItemId_fkey" FOREIGN KEY ("invoiceItemId") REFERENCES "InvoiceItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_convertedToClientId_fkey" FOREIGN KEY ("convertedToClientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadTouch" ADD CONSTRAINT "LeadTouch_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadTouch" ADD CONSTRAINT "LeadTouch_sentById_fkey" FOREIGN KEY ("sentById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

