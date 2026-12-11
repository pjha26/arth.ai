import axios from 'axios';
import { Redis } from '@upstash/redis';
import { mkdir, appendFile, readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { assertStaging } from './staging-safety.mjs';

assertStaging();
const directory = path.resolve('.data/staging');
const fixtureText = 'Staging Research Company builds accounting software for small business teams. Its public product page describes invoice tracking, reconciliation, and reporting. The product has an API for importing transaction records. This is controlled integration-test evidence, not a real prospect or independent market research. No funding, staff size, revenue, conversion rate, or savings are stated.';
const source = 'https://www.iana.org';
const reportPilot = process.env.ARTHAI_REPORT_PILOT_FIXTURE === '1';
let rejectedDraft = false;
if (reportPilot && ['groq-budget', 'gemini-capacity', 'gemini-budget-unavailable'].includes(process.env.ARTHAI_SCENARIO)) {
  Redis.fromEnv = () => ({ eval: async (_script, [key]) => {
    const provider = key.split(':')[1];
    await log({ provider, action: 'budget' });
    if (provider === 'google' && process.env.ARTHAI_SCENARIO === 'gemini-budget-unavailable') throw new Error('Controlled budget outage');
    return provider === 'groq' ? -2 : 1;
  } });
}
const originalAdapter = axios.getAdapter(axios.defaults.adapter);
axios.defaults.adapter = async config => {
  const url = new URL(config.url);
  if (url.href === 'https://places.googleapis.com/v1/places:searchText' && config.headers.get('X-Goog-Api-Key') === 'staging-places-fixture-key') {
    if (JSON.parse(config.data).textQuery !== 'accounting software companies in Fixture City') throw new Error('Unexpected staging discovery query');
    return { status: 200, statusText: 'OK', headers: {}, config, data: { places: [
      { displayName: { text: 'Fixture Ledger' }, websiteUri: 'https://example.com', formattedAddress: 'Fixture City' },
      { displayName: { text: 'Fixture Books' }, websiteUri: 'https://example.org', formattedAddress: 'Other City' },
      { displayName: { text: 'No Website Fixture' }, formattedAddress: 'Fixture City' },
    ] } };
  }
  const discoveryName = { 'example.com': 'Fixture Ledger', 'example.org': 'Fixture Books' }[url.hostname];
  if (discoveryName) return { status: 200, statusText: 'OK', headers: { 'content-type': 'text/html' }, config,
    data: `<html><title>${discoveryName}</title><main><h1>${discoveryName}</h1><p>${fixtureText}</p></main></html>` };
  if (url.origin === source && process.env.ARTHAI_SCENARIO === 'private-redirect') return { status: 302, statusText: 'Found', headers: { location: 'http://127.0.0.1/private' }, config, data: '' };
  if (reportPilot && url.origin === 'https://9.9.9.9') throw new axios.AxiosError('maxContentLength size of 2097152 exceeded', 'ERR_BAD_RESPONSE', config);
  if ((url.origin === source && process.env.ARTHAI_SCENARIO === 'insufficient') || (reportPilot && url.origin === 'https://8.8.8.8')) return { status: 200, statusText: 'OK', headers: { 'content-type': 'text/html' }, config, data: '<main>Not enough evidence.</main>' };
  if (url.origin === source || reportPilot && url.origin === 'https://1.1.1.1') return { status: 200, statusText: 'OK', headers: { 'content-type': 'text/html' }, config,
    data: `<html><title>Staging Research Company</title><main><h1>Accounting tools</h1><p>${fixtureText}</p></main></html>` };
  if (url.hostname !== '127.0.0.1') throw new Error('External Axios request blocked by staging fixtures');
  return originalAdapter(config);
};
const json = (data, status = 200) => Response.json(data, { status });
function report(data) {
  const s = data.sources[0], quote = s.excerpt?.slice(0, 95) ?? Object.values(data.citationOptions)[0].quote;
  return {
    executiveSummary: `Controlled staging analysis for ${data.company}. The website self-reports accounting software [${s.id}]. Recommendations are hypotheses.`,
    marketPosition: { reasoning: 'Only the provided website statements were used.', content: `Accounting software is described by the source [${s.id}]. Competitive position is not established.` },
    techStack: [], fundingStage: 'Not established from available evidence', digitalPresence: `The source describes an API [${s.id}]. This is not a live performance measurement.`,
    painPoints: [{ text: `The prospect asks about ${data.challengeTags.join(', ') || 'manual work'}. This is prospect context, not an independently verified company fact.`, confidence: 0.5, evidence: [], category: 'inferred' }],
    aiOpportunities: [{ title: 'Pilot an invoice-review assistant', description: 'Hypothesis: test a small review workflow and measure errors before wider adoption.', impact: 'Medium', confidence: 0.5, evidence: [s.id], category: 'inferred' }],
    recommendedNextSteps: [{ reasoning: 'Validate feasibility before rollout.', content: 'Choose a small sample and record a baseline before a pilot.' }],
    auditScores: { digitalReadiness: 6, digitalReadinessReason: 'Subjective assessment of the available text; no performance measurement.', automationPotential: 7, automationPotentialReason: 'A proposed experiment, not measured savings.', growthIndex: 5, growthIndexReason: 'Insufficient independent growth evidence.' },
    claims: [{ text: 'The source describes accounting software.', sourceId: s.id, quote }], signals: [],
  };
}
function generation(object) {
  return { candidates: [{ content: { role: 'model', parts: [{ text: typeof object === 'string' ? object : JSON.stringify(object) }] }, finishReason: 'STOP' }],
    usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 30, totalTokenCount: 50 } };
}
async function log(data) { await mkdir(directory, { recursive: true }); await appendFile(path.join(directory, 'provider-events.jsonl'), JSON.stringify({ at: new Date().toISOString(), ...data }) + '\n'); }
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init), url = new URL(request.url);
  if (url.hostname === '127.0.0.1' && url.port === '58001' && url.pathname === '/score') {
    const body = await request.json();
    if (body.message.includes('scoring outage')) return json({ error: 'Controlled scorer outage' }, 503);
    return json({ intent_probability: body.message.includes('pricing') ? 0.9 : 0.2, model_version: 'fixture-model', experimental: true });
  }
  if (url.hostname === '127.0.0.1' && url.port === '58001' && url.pathname === '/slack') {
    const { text } = await request.json();
    await log({ provider: 'slack-fixture', text });
    return new Response('ok');
  }
  if (url.hostname === '127.0.0.1') return originalFetch(request);
  if (url.hostname === 'generativelanguage.googleapis.com') {
    if (reportPilot && process.env.ARTHAI_SCENARIO === 'gemini-capacity') {
      const model = url.pathname.split('/').at(-1).split(':')[0];
      await log({ provider: 'google-fixture', action: 'capacity-test', model });
      if (model !== 'gemini-3.8-flash') return json({ error: { code: 503, message: 'Controlled model capacity error', status: 'UNAVAILABLE' } }, 503);
    }
    if (process.env.ARTHAI_SCENARIO === 'quota') {
      if (reportPilot) await log({ provider: 'google-fixture', action: 'quota' });
      return json({ error: { code: 429, message: 'Controlled quota exhaustion', status: 'RESOURCE_EXHAUSTED' } }, 429);
    }
    const body = await request.json();
    if (url.pathname.endsWith(':embedContent')) {
      const dimension = body.content?.parts?.some(part => part.text === 'Check invoice-review retrieval fixture') ? 1 : 0;
      return json({ embedding: { values: Array.from({ length: 768 }, (_, i) => i === dimension ? 1 : 0) } });
    }
    if (url.pathname.endsWith(':batchEmbedContents')) {
      return json({ embeddings: body.requests.map(() => ({ values: Array.from({ length: 768 }, (_, i) => i === 0 ? 1 : 0) })) });
    }
    const system = body.systemInstruction?.parts?.map(p => p.text || '').join('') || '';
    const text = body.contents?.flatMap(c => c.parts).map(p => p.text || '').join('') || '';
    if (reportPilot && text.includes('Evaluator-only expectation')) throw new Error('Pilot expectations leaked into the model request');
    if (url.pathname.endsWith(':streamGenerateContent')) {
      if (body.contents?.at(-1)?.parts?.some(part => part.text === 'Check invoice-review retrieval fixture')) {
        const retrieved = system.split('RETRIEVED SECTIONS:\n')[1] || '';
        if (!retrieved.startsWith('[fixture-invoice]') || /\[fixture-(wrong-model|other-report)\]/.test(retrieved)) {
          throw new Error('Chat retrieval used the wrong evidence order or scope');
        }
      }
      await log({ provider: 'google-fixture', action: 'chat' });
      return new Response(`data: ${JSON.stringify(generation('The report recommends a small invoice-review pilot. This is a hypothesis; measure a baseline before implementation.'))}\n\n`, { headers: { 'Content-Type': 'text/event-stream' } });
    }
    const data = JSON.parse(text);
    if (reportPilot && url.pathname.includes('/gemini-2.5-flash:')) {
      const { maxOutputTokens, thinkingConfig } = body.generationConfig;
      if (thinkingConfig?.thinkingBudget !== 2048 || maxOutputTokens - thinkingConfig.thinkingBudget < 6000) {
        throw new Error('Gemini report request did not reserve space for structured output');
      }
    }
    if (system.startsWith('Extract only directly supported facts.')) {
      await log({ provider: 'google-fixture', action: 'research' });
      if (process.env.ARTHAI_SCENARIO === 'pilot-truncated') {
        const response = generation('{"findings":[');
        response.candidates[0].finishReason = 'MAX_TOKENS';
        return json(response);
      }
      const finding = { text: 'The source describes accounting software.', sourceId: data.sources[0].id, quote: data.sources[0].excerpt.slice(0, 95) };
      const findings = Array.from({ length: reportPilot ? 7 : 1 }, () => finding);
      if (reportPilot) findings.unshift({ ...finding, quote: 'Fabricated specialist quote' });
      return json(generation({ findings, missing: Array.from({ length: reportPilot ? 6 : 1 }, () => 'Independent funding and growth evidence') }));
    }
    if (system.startsWith('You write evidence-backed company research.')) {
      if (process.env.ARTHAI_SCENARIO === 'review-revision' && rejectedDraft && !data.reviewFeedback?.includes('unsupported market claim')) {
        throw new Error('Writer revision did not receive review feedback');
      }
      if (reportPilot && data.specialists.some(result => result.findings.length !== 6 || result.missing.length !== 5)) throw new Error('Pilot exceeded the specialist findings limit');
      if (reportPilot && data.specialists.some(result => result.findings.some(finding => finding.quote === 'Fabricated specialist quote'))) {
        throw new Error('Unsupported specialist findings reached the report writer');
      }
      await log({ provider: 'google-fixture', action: 'writer' });
      const draft = report(data);
      const focus = data.challengeTags[0];
      const evidenceId = (focus === 'Automating workflows' ? Object.keys(data.citationOptions).find(id => /has an API/.test(data.citationOptions[id].quote)) : null) ?? Object.keys(data.citationOptions)[0];
      const cite = item => ({ ...item, evidence: item.evidence.map(() => evidenceId) });
      const claims = [{ text: data.citationOptions[evidenceId].quote, focus, evidenceId }];
      const recommendedNextSteps = draft.recommendedNextSteps.map(step => ({ ...step, focus, evidenceId }));
      if (data.reviewFeedback) return json(generation({ executiveSummary: draft.executiveSummary, claims, recommendedNextSteps, evidenceGaps: [] }));
      return json(generation({ ...draft, claims, recommendedNextSteps, evidenceGaps: [], painPoints: draft.painPoints.map(cite), aiOpportunities: draft.aiOpportunities.map(cite) }));
    }
    if (system.startsWith('Audit the report content')) {
      if (process.env.ARTHAI_SCENARIO === 'review-outage') return json({ error: { code: 503, message: 'Controlled verifier outage', status: 'UNAVAILABLE' } }, 503);
      if (process.env.ARTHAI_SCENARIO === 'review-revision' && !rejectedDraft) {
        rejectedDraft = true;
        await log({ provider: 'google-fixture', action: 'review-rejected' });
        return json(generation({ directlyRelevant: data.report.claims.map(() => false), approved: true, reason: 'Remove the unsupported market claim.' }));
      }
      await log({ provider: 'google-fixture', action: 'review' }); return json(generation({ directlyRelevant: data.report.claims.map(() => true), approved: true, reason: 'Controlled integration fixture; semantic accuracy is not being evaluated.' }));
    }
    throw new Error('Unrecognized model operation in staging fixture');
  }
  if (url.hostname === 'api.resend.com' && url.pathname === '/emails') {
    const email = await request.json();
    const recipients = Array.isArray(email.to) ? email.to : [email.to];
    if (recipients.some(address => !String(address).endsWith('@example.invalid'))) throw new Error('Staging only accepts synthetic example.invalid recipients');
    const key = request.headers.get('idempotency-key');
    await log({ provider: 'resend-attempt', key });
    let events = []; try { events = (await readFile(path.join(directory, 'provider-events.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse); } catch { /* First fixture email. */ }
    const existing = events.find(e => e.provider === 'resend-fixture' && e.key === key);
    if (existing) return json({ id: existing.id });
    const id = randomUUID();
    await log({ provider: 'resend-fixture', action: 'accepted-locally', id, key, to: recipients, html: email.html, attachments: email.attachments?.length || 0 });
    if (process.env.ARTHAI_CRASH_BOUNDARY === 'provider' && key === `report-${process.env.ARTHAI_CRASH_REPORT_ID}`) {
      await writeFile(path.join(directory, `crash-${process.env.ARTHAI_CRASH_REPORT_ID}.json`), JSON.stringify({ boundary: 'provider' }));
      await new Promise(() => {});
    }
    return json({ id });
  }
  throw new Error(`External fetch blocked by staging fixtures: ${url.hostname}`);
};
