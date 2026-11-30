// Operator script: removes a group's domain, and the View name and color that went with it. The
// group stays. Asks before changing anything.
// Usage: npm run view:detach   (uses DATABASE_URL from the environment or .env)
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { getDb } from "../server/db.js";
import { findFamilyBySlug } from "../server/families.js";
import { detachDomain } from "../server/views.js";

const rl = createInterface({ input: process.stdin });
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
  const confirm = await ask(`Remove ${groupName}'s domain? Its name, color, and sign-in page stop working at once. (yes/no) `);
  rl.close();
  if (confirm.toLowerCase() !== "yes") {
    console.log("Nothing changed.");
    return db.$disconnect();
  }
  const { domain } = await detachDomain(db, { slug, groupName });
  console.log(`\nRemoved ${domain}.`);
  console.log(`Still to do by hand: remove ${domain} from the Vercel project's domains, so it stops serving the site's ordinary pages.`);
  await db.$disconnect();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
