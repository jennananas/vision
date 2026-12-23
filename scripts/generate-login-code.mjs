import { createHash, randomBytes } from "node:crypto";

const userId = process.argv[2];
if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId ?? "")) {
  console.error("Usage: node scripts/generate-login-code.mjs <user-id>");
  process.exitCode = 1;
} else {
  const code = randomBytes(32).toString("base64url");
  const codeHash = createHash("sha256").update(code, "utf8").digest("hex");

  console.log("Secret code — send it to the user through a secure channel:");
  console.log(code);
  console.log("\nRun this SQL in the Supabase SQL Editor to assign or rotate it:");
  console.log(
    `insert into public.login_codes (user_id, code_hash)\nvalues ('${userId}', '${codeHash}')\non conflict (user_id) do update\nset code_hash = excluded.code_hash, created_at = now();`,
  );
}
