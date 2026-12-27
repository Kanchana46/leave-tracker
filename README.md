This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Supabase keepalive

The Vercel Cron Job at `/api/cron/db-keepalive` performs a one-row read from `leaves` on every third day of the month during the 04:00 UTC hour (roughly every three days, with a longer gap at some month boundaries). Set a strong `CRON_SECRET` environment variable in the Vercel project settings for the production environment; Vercel sends it as a bearer token when invoking the job.

This is a best-effort activity ping and does not guarantee that Supabase Free will avoid pausing the project. Use a paid Supabase plan if uninterrupted availability is required.

## Leave request names

Set `NEXT_PUBLIC_LEAVE_MEMBERS` to a JSON array of names in `.env` for local development and in the deployment environment settings for production:

```env
NEXT_PUBLIC_LEAVE_MEMBERS=["Dr. Mangala","Dr. Ashoka","Dr. Shyama","Dr. Lakshila","Dr. Rukshan","Dr. Diluksha"]
```

The request form displays these names in ascending alphabetical order.
Daily leave capacity is based on this list: three fewer than the configured names on Mondays and Wednesdays, and two fewer on other days. With six names, that allows three leaves on Mondays and Wednesdays and four on other days.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
