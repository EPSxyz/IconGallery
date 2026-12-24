# Fan Funds

The website at [fanfunds.org](https://www.fanfunds.org): a directory of athletes, coaches and sports broadcasters and the charities they support. `pipeline/PROJECT.md` explains what it is for and who belongs on it.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint
npm run build
```

Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` to use the live data. Without them the directory shows the bundled snapshot, and the forms and `/review` are unavailable. `main` deploys to the live site.

## Where things are

| Path | What |
|---|---|
| `src/app/(site)/` | public pages, sharing one header and footer |
| `src/components/FanFunds.tsx` | the home page directory: search, filters and cards |
| `src/app/(site)/profiles/`, `charities/` | a page for each person and each charity; `src/lib/icons.ts` works out their addresses from their names |
| `src/lib/shareImage.tsx` | the preview picture for shared links |
| `src/lib/directory.ts` | reads the directory from Supabase, at most every five minutes |
| `src/data/icons-snapshot.json` | copy used when the database can't be reached during a build |
| `src/app/api/messages/` | receives the contact and claim forms |
| `src/app/review/` | private page for reviewing entries and reading messages |
| `db/` | database migrations and access rules |
| `pipeline/` | instructions for the research and audit models |
