# National parks map

A site where anyone can make an account, list the people they travel with, and track the US national parks they've visited, with dates and photos. Each account has one private map and can create a view-only share link.

- `public/`: the site. Plain files, no build step, hosted on Vercel. Pushing to `main` deploys it.
- `supabase/schema.sql`: the database, its access rules and private photo storage. Already applied to the live project; run it only to set up a new one.
- `supabase/functions/`: two Edge Functions, `share` (view-only links) and `delete-account`. Both are deployed with JWT verification off because they do their own checks.
- `public/config.js`: the Supabase address and publishable key, which are meant to be public. No secret key belongs in this repo.

## Email

Supabase's built-in email reaches only members of the Supabase team, 2 messages an hour. Before anyone else signs up, connect an email service under Authentication, Emails, SMTP Settings. That needs a domain you own. After adding a domain, update the Site URL and redirect URLs under Authentication, URL Configuration.

## Good to know

- Limits per map: 8 people, 500 visits, 300 photos. They're set in `schema.sql`; the messages in `app.js` repeat them.
- Photos are shrunk to 2,000 pixels and lose their location data before upload.
- Turning a share link off stops it at once. A photo address someone already loaded can keep working for up to an hour.
- Supabase's free plan has 1 GB of file storage and pauses projects after a week without use.
- There is no CAPTCHA on sign-up. Supabase supports one, but the form would need a small change to use it.
