# Supabase setup

## Database and users

1. Create a Supabase project.
2. Apply the migrations in order. Existing projects that already applied the
   initial schema need `migrations/202612230002_login_codes.sql` and
   `migrations/202612230003_code_login_rate_limits.sql` and
   `migrations/202612230004_allow_username_updates.sql` and
   `migrations/202612230005_arc_documents.sql` (required to save arcs) and
   `migrations/202612240001_hidden_pages.sql` (required to save hidden modules)
   and `migrations/202612240002_profile_palette.sql` (required for profile palettes).
   Apply `migrations/202612240003_wishlist_documents.sql`,
   `migrations/202612240004_blue_dreamland_palettes.sql`, and
   `migrations/202612240005_dashboard_documents.sql` for the latest features.
3. Keep each account in `public.authorized_users`. For an existing account,
   add its exact Auth email if it is not already present:

   ```sql
   insert into public.authorized_users (email)
   values (lower(trim('person@example.com')))
   on conflict (email) do nothing;
   ```

   Replace the example with the account's real email. This address is used
   internally to preserve its existing Supabase user ID and data; users do not
   enter it to sign in. The allowlist is not readable from the client.
4. List the existing account IDs and usernames:

   ```sql
   select user_id, username from public.profiles order by username;
   ```

5. Generate a unique login code for each account from the repository root:

   ```sh
   node scripts/generate-login-code.mjs 00000000-0000-0000-0000-000000000000
   ```

   Replace the example UUID with the account's `user_id`. The command prints a
   random 43-character code and SQL to store only its hash. Custom phrases are
   also accepted if they contain 20–128 letters, digits, underscores, or
   hyphens, with no spaces. Run SQL to store only the SHA-256 hash in the
   Supabase SQL Editor and send the phrase to its user through a secure
   channel. Keep the phrase itself out of source control and logs.
   On Windows, run `scripts/generate-custom-login-code.ps1` to enter a custom
   phrase without displaying it; the script outputs the SQL containing only
   the hash.
6. Login attempts are limited to 10 per client IP per 15 minutes. Successful
   logins clear that IP's failed-attempt counter. The database stores only an
   HMAC of the client IP and removes old rate-limit records after 24 hours.

## Edge Function and environment

7. Deploy the login function (the function must accept unauthenticated
   requests so it can establish the user's session from the code):

   ```sh
   supabase functions deploy login-with-code --no-verify-jwt
   ```

   The function uses Supabase's server-side service-role environment variable;
   never copy that key into the browser or a Vite `.env` file. It generates an
   internal Auth token and does not send an email. Keep the Email provider
   enabled in Supabase Auth. Only sessions issued by this function are
   authorized to access app data; direct email-link sessions are denied by
   row-level security. Existing magic-link sessions need to sign out once
   before signing in with a code.
8. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.dev` for local
   development and `.env.prod` for production builds. `npm run dev` loads
   `.env.dev`; `npm run build` loads `.env.prod`.
9. The app signs out after 30 days. The database also stops authorizing that
   login session after 30 days, even if its Supabase token is still present.

Each account retains its own profile and JSON documents under the same
Supabase Auth user ID, so existing saved data remains associated with that
account. Users can update their own username in profile settings. New accounts
still need to be created in Supabase Auth and given a login code by an
administrator. Archives and end-of-year statistics are computed live from
saved goals and victories.
