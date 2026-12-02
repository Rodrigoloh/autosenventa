import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const migrations = new URL("../supabase/migrations/", import.meta.url);
const signatures = ["efbbbf", "fffe", "feff", "0000feff"].map((hex) => Buffer.from(hex, "hex"));

for (const entry of readdirSync(migrations, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const file = join(entry.parentPath, entry.name);
  const bytes = readFileSync(file);
  if (signatures.some((signature) => bytes.subarray(0, signature.length).equals(signature))) {
    console.error(`Unexpected byte order mark in ${file}. Save the file as UTF-8 without BOM.`);
    process.exitCode = 1;
  }
}
