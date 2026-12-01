-- AlterTable
ALTER TABLE "Family" ADD COLUMN     "domain" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Family_domain_key" ON "Family"("domain");
