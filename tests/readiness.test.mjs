import test from 'node:test';
import assert from 'node:assert/strict';
import { configurationChecks, configuredReportModel, assertWorkerConfiguration, hotLeadConfigurationChecks, intentScorerHealthy, migrationHistoryCheck, redisProbeNote } from '../shared/readiness.js';
import { databaseUrlForRuntime } from '../shared/db.js';

test('serverless Supabase pool defaults preserve an explicit limit and the worker connection', () => {
  const pool = 'postgresql://test:placeholder@aws-0-example.pooler.supabase.com:6543/postgres?sslmode=require';
  const url = new URL(databaseUrlForRuntime({ VERCEL: '1', DATABASE_URL: pool }));
  assert.equal(url.searchParams.get('connection_limit'), '1');
  assert.equal(url.searchParams.get('pgbouncer'), 'true');
  assert.equal(url.searchParams.get('sslmode'), 'require');
  assert.equal(new URL(databaseUrlForRuntime({ VERCEL: '1', DATABASE_URL: pool + '&connection_limit=2' })).searchParams.get('connection_limit'), '2');
  assert.equal(databaseUrlForRuntime({ DATABASE_URL: pool }), pool);
  const direct = pool.replace(':6543', ':5432');
  assert.equal(databaseUrlForRuntime({ VERCEL: '1', DATABASE_URL: direct }), direct);
});

const configured = { AUTH_SECRET: 'a'.repeat(32), STAFF_PASSWORD: 'p'.repeat(16), NEXT_PUBLIC_APP_URL: 'https://example.com', DATABASE_URL: 'postgresql://user:pass@db.example.com/app', DIRECT_URL: 'postgresql://user:pass@db.example.com/app', UPSTASH_REDIS_URL: 'rediss://redis.example.com', UPSTASH_REDIS_REST_URL: 'https://redis.example.com', UPSTASH_REDIS_REST_TOKEN: 'test', GEMINI_API_KEY: 'test', REPORT_STORAGE: 'drive', GOOGLE_SERVICE_ACCOUNT_EMAIL: 'test@example.invalid', GOOGLE_PRIVATE_KEY: 'test', GOOGLE_DRIVE_FOLDER_ID: 'test', RESEND_API_KEY: 'test', RESEND_WEBHOOK_SECRET: 'test', EMAIL_FROM: 'test@example.invalid' };
test('release config checks distinguish missing configuration without exposing values', () => {
  assert.ok(configurationChecks(configured).every(check => check.status === 'pass'));
  assert.ok(configurationChecks({}).every(check => check.status === 'fail'));
  const weak = configurationChecks({ ...configured, AUTH_SECRET: 'short', NEXT_PUBLIC_APP_URL: 'http://example.com', UPSTASH_REDIS_URL: 'redis://redis.example.com' });
  for (const name of ['signing-secret', 'canonical-https-origin', 'worker-redis-tls']) assert.equal(weak.find(check => check.name === name).status, 'fail');
  assert.ok(!JSON.stringify(configurationChecks(configured)).includes(configured.AUTH_SECRET));
});

test('workers reject missing services before paid processing and enforce production transport/storage', () => {
  assert.doesNotThrow(() => assertWorkerConfiguration({ ...configured, NODE_ENV: 'production' }));
  assert.throws(() => assertWorkerConfiguration({}), /Worker configuration incomplete/);
  assert.throws(() => assertWorkerConfiguration({ ...configured, NODE_ENV: 'production', REPORT_STORAGE: 'local' }), /private-storage-config/);
  assert.doesNotThrow(() => assertWorkerConfiguration({ ...configured, NODE_ENV: 'development', REPORT_STORAGE: 'local', UPSTASH_REDIS_URL: 'redis://127.0.0.1:56379' }));
});

test('Groq report generation requires both its key and the Gemini embeddings key', () => {
  const groq = { ...configured, REPORT_PROVIDER: 'groq' };
  assert.equal(configuredReportModel(groq), 'openai/gpt-oss-20b');
  assert.equal(configuredReportModel({ ...groq, REPORT_MODEL: 'openai/gpt-oss-120b' }), 'openai/gpt-oss-120b');
  assert.equal(configuredReportModel(configured), 'gemini-2.5-flash');
  assert.throws(() => assertWorkerConfiguration(groq), /research-provider-key/);
  const complete = { ...groq, GROQ_API_KEY: 'test' };
  assert.ok(configurationChecks(complete).every(check => check.status === 'pass'));
  assert.throws(() => assertWorkerConfiguration({ ...complete, GEMINI_API_KEY: '' }), /research-provider-key/);
});

test('release checks identify pending and unfinished migrations using only repository names', () => {
  const row = (migration_name, finished_at = null, rolled_back_at = null) => ({ migration_name, finished_at, rolled_back_at });
  const result = migrationHistoryCheck(['applied', 'never-run', 'incomplete', 'rolled-back'], [
    row('applied', new Date()), row('incomplete'), row('rolled-back', null, new Date()), row('private-db-value'),
  ]);
  assert.equal(result.status, 'fail');
  assert.deepEqual(result.pendingMigrations, ['never-run', 'rolled-back']);
  assert.deepEqual(result.unfinishedMigrations, ['incomplete']);
  assert.ok(!JSON.stringify(result).includes('private-db-value'));
  assert.equal(migrationHistoryCheck(['applied'], [row('applied', new Date())]).status, 'pass');
});

test('Redis diagnosis never prints the error message or endpoint', () => {
  assert.match(redisProbeNote({ message: 'WRONGPASS sensitive-value' }), /authentication or permissions/);
  const note = redisProbeNote({ cause: { code: 'ENOTFOUND', hostname: 'private.example' } });
  assert.match(note, /hostname could not be resolved/);
  assert.ok(!note.includes('private.example'));
  assert.ok(!redisProbeNote({ message: 'sensitive-value' }).includes('sensitive-value'));
});

test('free storage and dashboard delivery work without Drive or sender credentials', () => {
  const free = { ...configured, NODE_ENV: 'production', REPORT_STORAGE: 'supabase', SUPABASE_URL: 'https://project.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'test-server-key', SUPABASE_REPORTS_BUCKET: 'arthai-reports', EMAIL_DELIVERY: 'disabled',
    GOOGLE_PRIVATE_KEY: '', GOOGLE_DRIVE_FOLDER_ID: '', RESEND_API_KEY: '', EMAIL_FROM: '', RESEND_WEBHOOK_SECRET: '' };
  assert.ok(configurationChecks(free).every(check => check.status === 'pass'));
  assert.doesNotThrow(() => assertWorkerConfiguration(free));
  for (const SUPABASE_URL of ['http://project.supabase.co', 'https://user:pass@project.supabase.co', 'https://project.supabase.co/rest/v1']) {
    assert.throws(() => assertWorkerConfiguration({ ...free, SUPABASE_URL }), /private-storage-config/);
  }
  assert.throws(() => assertWorkerConfiguration({ ...free, EMAIL_DELIVERY: 'enabled' }), /email-sender-config/);
});

test('hot-lead readiness requires explicit scoring and service configuration without reporting secrets', () => {
  const env = { ENABLE_INTENT_SCORING: 'true', ML_SERVICE_URL: 'http://scorer.internal:8001', SLACK_WEBHOOK_URL: 'https://example.invalid/services/webhook-secret' };
  const checks = hotLeadConfigurationChecks(env);
  assert.ok(checks.every(check => check.status === 'pass'));
  assert.ok(!JSON.stringify(checks).includes('webhook-secret'));
  assert.ok(hotLeadConfigurationChecks({ ...env, ENABLE_INTENT_SCORING: 'false', ML_SERVICE_URL: 'http://scorer.internal/', SLACK_WEBHOOK_URL: 'http://example.invalid/hook' }).every(check => check.status === 'fail'));
});

test('scorer health probes the read-only endpoint and verifies a loaded experimental model', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ status: 'ok', model_version: 'fixture', experimental: true }));
  assert.equal(await intentScorerHealthy('http://scorer.internal'), true);
  assert.equal(fetch.mock.calls[0].arguments[0], 'http://scorer.internal/health');
  assert.equal(fetch.mock.calls[0].arguments[1].redirect, 'error');
  fetch.mock.mockImplementation(async () => Response.json({ detail: 'Model not loaded' }, { status: 503 }));
  assert.equal(await intentScorerHealthy('http://scorer.internal'), false);
});
