# BOOKVERSE setup notes

1. Create a new Supabase project.
2. In SQL Editor, review and run `supabase/schema.sql`.
3. Configure authentication providers and email verification.
4. Create private Storage buckets for book PDFs and cover images.
5. Add and test Row Level Security policies before uploading real content.
6. Deploy the static front end to Netlify or another static host.
7. Add the Supabase project URL and anon key to `config.js` (anon key is public; restrict it with RLS).
8. Implement server-verified admin roles and moderation workflows before launch.

This starter intentionally does not include a hard-coded admin password or pretend that the full requested feature set is already implemented.
