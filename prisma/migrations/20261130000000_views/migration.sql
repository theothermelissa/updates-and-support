-- AlterTable
ALTER TABLE "Group" ADD COLUMN     "accentColor" TEXT,
ADD COLUMN     "domain" TEXT,
ADD COLUMN     "domainAttachedAt" TIMESTAMP(3),
ADD COLUMN     "viewName" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Group_domain_key" ON "Group"("domain");
