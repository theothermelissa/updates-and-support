// Operator script: gives a family a domain of its own, or clears it. Asks before changing
// anything, then prints what to do in Vercel and DNS.
// Usage: npm run family:domain   (uses DATABASE_URL from the environment or .env)
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { getDb } from "../server/db.js";
import { setFamilyDomain } from "../server/familyDomain.js";
import { findFamilyBySlug } from "../server/families.js";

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
  const current = await ask("Family's address (the part after /f/): ");
  const family = await findFamilyBySlug(db, current);
  if (!family) throw new Error(`No family at /f/${current}.`);
  console.log(`Found ${family.displayName} at /f/${family.slug}. Its domain: ${family.domain ?? "none"}.`);

  const input = await ask("New domain (leave blank to clear it): ");
  const confirm = await ask(input ? `Set the domain to ${input}? (yes/no) ` : "Clear the domain? (yes/no) ");
  rl.close();
  if (confirm.toLowerCase() !== "yes") {
    console.log("Nothing changed.");
    return db.$disconnect();
  }

  const domain = await setFamilyDomain(db, family.slug, input || null);
  if (domain) {
    console.log(`\nThe family's domain is now ${domain}.`);
    console.log("Still to do by hand: add it in Vercel → Settings → Domains, and point its DNS there (DNS-only).");
    console.log("Everyone signs in again on the new domain. Emails to the family's people now link to it.");
  } else {
    console.log("\nThe family has no domain now. Remove the old one from Vercel too.");
  }
  await db.$disconnect();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
