import { PrismaClient } from '@prisma/client';

export function databaseUrlForRuntime(env) {
  const configured = env.DATABASE_URL;
  if (env.VERCEL !== '1' || !configured) return configured;
  let url;
  try { url = new URL(configured); }
  catch { return configured; }
  if (url.port !== '6543' || !url.hostname.endsWith('.pooler.supabase.com')) return configured;

  if (!url.searchParams.has('pgbouncer')) url.searchParams.set('pgbouncer', 'true');
  if (!url.searchParams.has('connection_limit')) url.searchParams.set('connection_limit', '1');
  return url.href;
}

// One generated client and one connection pool per process, including development reloads.
const cache = /** @type {{ arthPrisma?: PrismaClient }} */ (globalThis);
const databaseUrl = databaseUrlForRuntime(process.env);
export const prisma = cache.arthPrisma || new PrismaClient({ log: ['error'],
  ...(databaseUrl !== process.env.DATABASE_URL ? { datasourceUrl: databaseUrl } : {}),
});
cache.arthPrisma = prisma;
