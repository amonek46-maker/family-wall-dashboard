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

## Google Calendar token refresh

Google Calendar requests are handled by server routes. A Google refresh token is stored in a Supabase table that is inaccessible to browser users; the server exchanges it for short-lived access tokens as needed.

Before using calendar access:

1. Apply `supabase/migrations/20261223170000_google_calendar_tokens.sql` to your Supabase project.
2. Set these server environment variables in `.env.local` and in your deployment environment. Do not prefix them with `NEXT_PUBLIC_` or commit their values:

   ```text
   SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
   GOOGLE_OAUTH_CLIENT_ID=your-google-oauth-client-id
   GOOGLE_OAUTH_CLIENT_SECRET=your-google-oauth-client-secret
   GOOGLE_TOKEN_ENCRYPTION_KEY=base64-encoded-32-byte-key
   ```

   The Google OAuth client ID and secret must match the credentials configured for Google in Supabase Auth. Generate the encryption key with `openssl rand -base64 32`; keep it stable and backed up, since changing it makes stored refresh tokens unreadable.
3. Sign in with Google again from the dashboard and approve the Calendar permissions. This initial reconnection lets the callback save the long-lived refresh token.

If Google access is later revoked or the refresh token expires, reconnect Google from the calendar view. The service-role key and Google client secret must remain server-only.

## Screensaver image

Place your picture at `public/family-screensaver.jpg`. The screensaver displays it as a full-screen background; replace that file to use a different picture. Use a landscape image for best results.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
