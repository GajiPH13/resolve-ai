import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { twoFactor } from 'better-auth/plugins';
import { database, environment } from './runtime.js';
import { sendMailInBackground } from './mailer.js';

const google =
  environment.GOOGLE_CLIENT_ID && environment.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: environment.GOOGLE_CLIENT_ID,
          clientSecret: environment.GOOGLE_CLIENT_SECRET,
        },
      }
    : undefined;

export const auth = betterAuth({
  appName: 'ResolveAI',
  baseURL: environment.WEB_URL,
  basePath: '/api/auth',
  secret: environment.BETTER_AUTH_SECRET,
  trustedOrigins: [environment.WEB_URL],
  database: mongodbAdapter(database.db),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    sendResetPassword: ({ user, url }) => {
      sendMailInBackground({
        to: user.email,
        subject: 'Reset your ResolveAI password',
        text: `Reset your password: ${url}`,
      });
      return Promise.resolve();
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: false,
    sendVerificationEmail: ({ user, url }) => {
      sendMailInBackground({
        to: user.email,
        subject: 'Verify your ResolveAI email',
        text: `Verify your email: ${url}`,
      });
      return Promise.resolve();
    },
  },
  socialProviders: google,
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24, freshAge: 60 * 5 },
  advanced: {
    useSecureCookies: environment.NODE_ENV === 'production',
    crossSubDomainCookies: { enabled: false },
    cookiePrefix: 'resolveai',
  },
  rateLimit: { enabled: true, window: 60, max: 100, storage: 'database' },
  plugins: [twoFactor({ issuer: 'ResolveAI' })],
});
