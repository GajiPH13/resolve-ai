import { z } from 'zod';

const nodeEnvironment = z.enum(['development', 'test', 'production']);
const url = z.url();
const optionalCredential = z.string().optional().default('');

const commonServerSchema = z.object({
  NODE_ENV: nodeEnvironment,
  MONGODB_URI: z.string().min(1),
  MONGODB_DB_NAME: z.string().min(1).default('resolveai'),
  REDIS_URL: z.string().min(1),
  OPENAI_API_KEY: optionalCredential,
  OPENAI_EMBEDDING_MODEL: z.string().min(1).default('text-embedding-3-small'),
  OPENAI_EMBEDDING_DIMENSIONS: z.coerce.number().int().min(1).max(4096).default(1536),
  KNOWLEDGE_QUEUE_NAME: z.string().min(1).default('knowledge-processing'),
});

export const apiEnvironmentSchema = commonServerSchema
  .extend({
    API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    WEB_URL: url,
    CORS_ORIGIN: url,
    BETTER_AUTH_URL: url,
    BETTER_AUTH_SECRET: z.string().min(32),
    GOOGLE_CLIENT_ID: optionalCredential,
    GOOGLE_CLIENT_SECRET: optionalCredential,
    EMAIL_PROVIDER: z.enum(['mailpit', 'resend']).default('mailpit'),
    SMTP_HOST: z.string().min(1).default('localhost'),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
    EMAIL_FROM: z.string().min(3),
    RESEND_API_KEY: optionalCredential,
  })
  .superRefine((value, context) => {
    if ((value.GOOGLE_CLIENT_ID === '') !== (value.GOOGLE_CLIENT_SECRET === '')) {
      context.addIssue({
        code: 'custom',
        path: ['GOOGLE_CLIENT_ID'],
        message: 'Google credentials must be configured together',
      });
    }
    if (value.EMAIL_PROVIDER === 'resend' && !value.RESEND_API_KEY) {
      context.addIssue({
        code: 'custom',
        path: ['RESEND_API_KEY'],
        message: 'Required when EMAIL_PROVIDER=resend',
      });
    }
    if (value.NODE_ENV === 'production' && !value.BETTER_AUTH_URL.startsWith('https://')) {
      context.addIssue({
        code: 'custom',
        path: ['BETTER_AUTH_URL'],
        message: 'HTTPS is required in production',
      });
    }
  });

export const workerEnvironmentSchema = commonServerSchema.extend({
  WORKER_PORT: z.coerce.number().int().min(1).max(65535).default(3002),
});

export const webEnvironmentSchema = z.object({
  NEXT_PUBLIC_API_URL: url,
  NEXT_PUBLIC_WEB_URL: url,
});

export type ApiEnvironment = z.infer<typeof apiEnvironmentSchema>;
export type WorkerEnvironment = z.infer<typeof workerEnvironmentSchema>;

export class EnvironmentValidationError extends Error {
  constructor(messages: string[]) {
    super(
      `Invalid environment configuration:\n${messages.map((message) => `- ${message}`).join('\n')}`,
    );
    this.name = 'EnvironmentValidationError';
  }
}

export function parseEnvironment<T>(
  schema: z.ZodType<T>,
  input: Record<string, string | undefined>,
): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw new EnvironmentValidationError(
    result.error.issues.map((issue) => {
      const message = issue.message.includes('received undefined') ? 'Required' : issue.message;
      return `${issue.path.join('.') || 'environment'}: ${message}`;
    }),
  );
}
