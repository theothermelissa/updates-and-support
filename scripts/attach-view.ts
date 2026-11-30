// Operator script: gives one of an invite-only family's groups a domain of its own, making it a
// View. Asks before changing anything.
// Usage: npm run view:attach   (uses DATABASE_URL from the environment or .env)
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { getDb } from "../server/db.js";
import { findFamilyBySlug } from "../server/families.js";
import { attachDomain, normalizeDomain } from "../server/views.js";

const rl = createInterface({ input: process.stdin });
// An iterator rather than rl.question, so piped input works as well as typing.
const lines = rl[Symbol.asyncIterator]();

async function ask(prompt: string): Promise<string> {
  process.stdout.write(prompt);
  const line = await lines.next();
  if (line.done) throw new Error("Input ended early");
  return line.value.trim();
}

async function main() {
  const db = getDb();
  const slug = await ask("Family address (the part after /f/): ");
  const family = await findFamilyBySlug(db, slug);
  if (!family) throw new Error(`No family at /f/${slug}.`);
  console.log(`Found ${family.displayName}.`);
  const groupName = await ask("Group's name: ");
  const domain = normalizeDomain(await ask("Domain (such as updates.example.org): "));
  const confirm = await ask(`Give ${groupName} the domain ${domain}? (yes/no) `);
  rl.close();
  if (confirm.toLowerCase() !== "yes") {
    console.log("Nothing changed.");
    return db.$disconnect();
  }
  const { group } = await attachDomain(db, { slug, groupName, domain });
  console.log(`\n${group.name} now has the domain ${domain}.`);
  console.log("Still to do by hand:");
  console.log(`  1. Add ${domain} to the Vercel project's domains.`);
  console.log("  2. Point its DNS at Vercel. If the DNS is on Cloudflare, keep the record DNS-only (grey cloud),");
  console.log("     so no proxy can read what readers send.");
  console.log("  3. An admin can then set its name and color on the People page.");
  await db.$disconnect();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
