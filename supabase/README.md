# Supabase setup

1. Create a Supabase project.
2. Run `migrations/202612230001_initial_schema.sql` in the SQL Editor.
3. Add each permitted email to `public.authorized_users` from the SQL Editor:

   ```sql
   insert into public.authorized_users (email)
   values (lower(trim('person@example.com')))
   on conflict (email) do nothing;
   ```

   The allowlist is intentionally not readable or editable from the client.
4. In Authentication settings, set the Site URL to the app URL and allow that
   URL as a redirect URL for magic links.
5. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY` from the project API settings. Never put the
   service-role key in the browser app.

Each account gets its own profile and JSON documents, protected by row-level
security. Existing browser-local data is not imported or changed. A new
account starts with the app's sample goals, default pixel grids, and empty
victories. Archives and end-of-year statistics are computed live from that
account's saved goals and victories.
