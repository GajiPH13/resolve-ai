import { createAuthClient } from 'better-auth/react';
import { twoFactorClient } from 'better-auth/client/plugins';
const webUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';
export const authClient = createAuthClient({
  baseURL: `${webUrl}/api/auth`,
  plugins: [
    twoFactorClient({
      onTwoFactorRedirect: () => {
        window.location.assign('/two-factor');
      },
    }),
  ],
});
