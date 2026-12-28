# National parks map

A site where anyone can make an account, list the people they travel with, and track the US national parks they've visited, with dates and photos. Each account has one private map and can create a view-only share link.

- `public/`: the site. Plain files, no build step, hosted on Vercel. Pushing to `main` deploys it.
- `supabase/schema.sql`: the database, its access rules and private photo storage. Already applied to the live project; run it only to set up a new one.
- `supabase/functions/`: three Edge Functions: `account` (sign-up and recovery codes), `share` (view-only links) and `delete-account`. All are deployed with JWT verification off because they do their own checks.
- `public/config.js`: the Supabase address and publishable key, which are meant to be public. No secret key belongs in this repo.

## Accounts

People sign up with a username and password, no email. The `account` function creates the login with a placeholder address (`name@users.parks.invalid`) and returns a recovery code, which is the only way to reset a forgotten password. Only a hash of the code is stored. Someone who loses both can't get back in. Sign-ups are limited to 10 an hour per address and 200 an hour in all.

## Good to know

- Limits per map: 8 people, 500 visits, 300 photos. They're set in `schema.sql`; the messages in `app.js` repeat them.
- Photos are shrunk to 2,000 pixels and lose their location data before upload.
- Turning a share link off stops it at once. A photo address someone already loaded can keep working for up to an hour.
- Supabase's free plan has 1 GB of file storage and pauses projects after a week without use.
- There is no CAPTCHA on sign-up. Supabase supports one, but the form would need a small change to use it.
