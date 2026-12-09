# My Poultry Farm (Next.js + Supabase)

Broiler batch records: one-tap deaths and feed, brooder to shed move, expenses, sale, FCR, profit,
price forecast. English and Malayalam. Needs internet.

## 1. Set up Supabase (once)
1. Create a project at supabase.com. A region in India (Mumbai) will be quickest.
2. SQL Editor > New query > paste all of `supabase/schema.sql` > Run.
3. Project Settings > API (or API Keys): copy the Project URL and the **anon / publishable** key.
   Never put the `service_role` or secret key in this app.
4. Authentication > Sign In / Providers: Email is on by default. "Confirm email" is also on:
   new users must open a link in their inbox. The built-in email sender is heavily rate limited.

## 2. Run on your computer (Node 20.9 or newer)
    cp .env.local.example .env.local     # paste your URL and key
    npm install
    npm run dev                          # http://localhost:3000

## 3. Put it online (Vercel)
1. Push this folder to a GitHub repository.
2. vercel.com > Add New > Project > import it.
3. Add the two variables from `.env.local` under Environment Variables, then Deploy.
4. In Supabase: Authentication > URL Configuration > set Site URL to your Vercel address
   (and add it to Redirect URLs). Without this the confirmation link goes to localhost.
5. On the phone, open the address and choose "Add to Home screen".

## First use
1. Create an account, then create your farm.
2. Settings: enter feed prices and bag weight BEFORE adding feed.
3. Family members: they create their own account, choose "Join a family farm" and enter your farm code.
4. Moving from the old app: download its backup, then Settings > Bring records from the old app.
   Do this in one farm only, once the file is final.

## Things to know
- Everyone with the farm code can see, change and delete all records. There are no roles yet.
- Removing a member, or changing the code, is done in the Supabase dashboard (farm_members, farms tables).
- No password reset screen yet. No offline use.
- Two phones adding deaths at the same moment could together exceed the birds alive; the count shows red.
- Take your own backups (Table Editor > Export to CSV). Check what your Supabase plan includes,
  and whether it pauses unused projects.

## Where things are
    supabase/schema.sql     tables and access rules
    lib/calc.ts             FCR, cost, profit, price forecast
    lib/i18n.ts             English and Malayalam text
    lib/prices.json         price history up to 3 Dec 2026
    components/             sign-in, quick entry, data loading
    app/                    pages: home, batch/[id], prices, settings
