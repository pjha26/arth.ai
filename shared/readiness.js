export function supabaseStorageConfigured(env) {
  try {
    const url = new URL(env.SUPABASE_URL);
    return url.protocol === 'https:' && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash
      && !!env.SUPABASE_SERVICE_ROLE_KEY && /^[a-z0-9][a-z0-9-]{0,62}$/.test(env.SUPABASE_REPORTS_BUCKET || '');
  } catch { return false; }
}

export const reportProvider = env => env.REPORT_PROVIDER === 'groq' ? 'groq' : 'google';
export const configuredReportModel = env => env.REPORT_MODEL || (reportProvider(env) === 'groq' ? 'openai/gpt-oss-20b' : 'gemini-2.5-flash');
const researchKeysConfigured = env => !!(env.GEMINI_API_KEY || env.GOOGLE_GENERATIVE_AI_API_KEY)
  && (reportProvider(env) !== 'groq' || !!env.GROQ_API_KEY);

export function configurationChecks(env) {
  const checks = [];
  const check = (name, valid) => checks.push({ name, status: valid ? 'pass' : 'fail' });
  check('signing-secret', typeof env.AUTH_SECRET === 'string' && env.AUTH_SECRET.length >= 32);
  check('staff-password', typeof env.STAFF_PASSWORD === 'string' && env.STAFF_PASSWORD.length >= 16);
  try { const url = new URL(env.NEXT_PUBLIC_APP_URL); check('canonical-https-origin', url.protocol === 'https:' && !url.username && !url.password); }
  catch { check('canonical-https-origin', false); }
  for (const name of ['DATABASE_URL', 'DIRECT_URL']) {
    try { check(name, ['postgres:', 'postgresql:'].includes(new URL(env[name]).protocol)); }
    catch { check(name, false); }
  }
  try { check('worker-redis-tls', new URL(env.UPSTASH_REDIS_URL).protocol === 'rediss:'); }
  catch { check('worker-redis-tls', false); }
  try { check('limiter-redis-https', new URL(env.UPSTASH_REDIS_REST_URL).protocol === 'https:' && !!env.UPSTASH_REDIS_REST_TOKEN); }
  catch { check('limiter-redis-https', false); }
  check('research-provider-key', researchKeysConfigured(env));
  check('private-storage-config', env.REPORT_STORAGE === 'supabase' ? supabaseStorageConfigured(env)
    : env.REPORT_STORAGE === 'drive' && !!env.GOOGLE_SERVICE_ACCOUNT_EMAIL && !!env.GOOGLE_PRIVATE_KEY && !!env.GOOGLE_DRIVE_FOLDER_ID);
  check('email-and-signed-webhook', env.EMAIL_DELIVERY === 'disabled' || !!env.RESEND_API_KEY && !!env.RESEND_WEBHOOK_SECRET && !!env.EMAIL_FROM);
  return checks;
}

export function migrationHistoryCheck(expected, rows) {
  const applied = new Set(rows.filter(row => row.finished_at && !row.rolled_back_at).map(row => row.migration_name));
  const pending = expected.filter(name => !applied.has(name));
  const unfinished = new Set(rows.filter(row => !row.finished_at && !row.rolled_back_at).map(row => row.migration_name));
  return {
    name: 'database-migrations', status: pending.length || unfinished.size ? 'fail' : 'pass',
    pendingMigrations: pending.filter(name => !unfinished.has(name)),
    unfinishedMigrations: expected.filter(name => unfinished.has(name)),
    note: unfinished.size ? 'An unfinished migration exists. Inspect its history before applying pending migrations.'
      : 'Read-only migration-history comparison. No schema changes applied.',
  };
}

export function redisProbeNote(error) {
  if (/^(NOAUTH|WRONGPASS|NOPERM)\b/.test(error?.message ?? '')) return 'Redis rejected authentication or permissions. Check the configured credentials.';
  const code = error?.code ?? error?.cause?.code;
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return 'Redis hostname could not be resolved. Check the configured endpoint.';
  if (['ETIMEDOUT', 'ECONNREFUSED', 'ECONNRESET', 'UND_ERR_CONNECT_TIMEOUT'].includes(code) || error?.name === 'TimeoutError' || error?.message === 'Command timed out') {
    return 'Redis did not accept a connection. Check service availability and network access.';
  }
  return 'Redis connectivity could not be verified. Check the endpoint and credentials.';
}

export function hotLeadConfigurationChecks(env) {
  const check = (name, valid) => ({ name, status: valid ? 'pass' : 'fail' });
  function serviceUrl(value, protocols) {
    try {
      const url = new URL(value);
      return protocols.includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash ? url : null;
    } catch { return null; }
  }
  const scorer = serviceUrl(env.ML_SERVICE_URL, ['http:', 'https:']);
  const webhook = serviceUrl(env.SLACK_WEBHOOK_URL, ['https:']);
  return [
    check('intent-scoring-enabled', env.ENABLE_INTENT_SCORING === 'true'),
    check('intent-scorer-url', !!scorer && !env.ML_SERVICE_URL.endsWith('/')),
    check('slack-webhook-config', !!webhook && webhook.pathname !== '/'),
  ];
}

export async function intentScorerHealthy(url) {
  try {
    const response = await fetch(`${url}/health`, { redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!response.ok) return false;
    const data = await response.json();
    return data.status === 'ok' && typeof data.model_version === 'string' && !!data.model_version.trim() && data.experimental === true;
  } catch { return false; }
}

export function assertWorkerConfiguration(env) {
  const required = ['DATABASE_URL', 'DIRECT_URL', 'UPSTASH_REDIS_URL'];
  const errors = required.filter(name => !env[name]);
  if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32) errors.push('AUTH_SECRET');
  if (!researchKeysConfigured(env)) errors.push('research-provider-key');
  if (env.NODE_ENV === 'production') {
    const names = ['canonical-https-origin', 'worker-redis-tls', 'private-storage-config'];
    errors.push(...configurationChecks(env).filter(check => names.includes(check.name) && check.status !== 'pass').map(check => check.name));
    if (env.EMAIL_DELIVERY !== 'disabled' && (!env.RESEND_API_KEY || !env.EMAIL_FROM)) errors.push('email-sender-config');
  }
  if (errors.length) throw new Error(`Worker configuration incomplete: ${errors.join(', ')}`);
}
