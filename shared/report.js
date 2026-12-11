import { z } from 'zod';

export const INSUFFICIENT_RESEARCH_EVIDENCE = 'Insufficient public website evidence to produce a report';
export const EVIDENCE_EXTRACTION_VERSION = 3;

export class ReportReviewError extends Error {}

export const sourceSchema = z.object({ id: z.string(), url: z.string().url(), title: z.string(), excerpt: z.string().min(1), retrievedAt: z.string().datetime(), publishedAt: z.string().datetime().nullable() });
const insight = { confidence: z.number().min(0).max(1).nullable(), evidence: z.array(z.string()), category: z.enum(['verified', 'inferred', 'speculative']) };
export const reportSchema = z.object({
  executiveSummary: z.string(),
  marketPosition: z.object({ reasoning: z.string(), content: z.string() }),
  techStack: z.array(z.string()), fundingStage: z.string(), digitalPresence: z.string(),
  painPoints: z.array(z.object({ text: z.string(), ...insight })).max(5),
  aiOpportunities: z.array(z.object({ title: z.string(), description: z.string(), impact: z.enum(['High','Medium','Low']).nullable(), ...insight })).max(5),
  recommendedNextSteps: z.array(z.object({ reasoning: z.string(), content: z.string(), focus: z.string().optional(), sourceId: z.string().nullable().optional() })).min(1).max(5),
  evidenceGaps: z.array(z.object({ focus: z.string(), question: z.string() })).max(10).optional(),
  auditScores: z.object({
    digitalReadiness: z.number().int().min(1).max(10), digitalReadinessReason: z.string(),
    automationPotential: z.number().int().min(1).max(10), automationPotentialReason: z.string(),
    growthIndex: z.number().int().min(1).max(10), growthIndexReason: z.string(),
  }).nullable(),
  claims: z.array(z.object({ text: z.string(), sourceId: z.string(), quote: z.string().min(10), focus: z.string().optional() })).max(20),
  signals: z.array(z.object({ type: z.string(), data: z.string(), severity: z.enum(['high','medium','low']) })).max(10),
});

export function hasEvidenceQuote(sources, { sourceId, quote }) {
  const normalize = s => s.replace(/\s+/g, ' ').trim().toLowerCase();
  const source = sources.find(s => s.id === sourceId);
  const excerpt = normalize(quote);
  return Boolean(source && excerpt.length >= 10 && normalize(source.excerpt).includes(excerpt));
}

export function reportCitationOptions(sources, findings, topics = ['Business challenge']) {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' });
  const references = Object.fromEntries(sources.flatMap(source => {
    const quotes = findings.filter(fact => fact.sourceId === source.id && hasEvidenceQuote(sources, fact))
      .map(fact => fact.quote);
    const passages = [];
    for (const line of source.excerpt.split('\n')) {
      const paragraph = line.trim();
      const candidates = paragraph.length <= 400 ? [paragraph] : Array.from(segmenter.segment(paragraph), part => part.segment.trim());
      for (const quote of candidates) {
        if (quote.length >= 45 && quote.length <= 400 && quote.split(/\s+/).length >= 8) passages.push(quote);
      }
      if (passages.length >= 4) break;
    }
    return [...new Set([...quotes.slice(0, 4), ...passages.slice(0, 4)])].map(quote => ({ sourceId: source.id, quote }));
  }).map((reference, index) => [`E${index + 1}`, reference]));
  const ids = Object.keys(references);
  if (!ids.length) throw new Error(INSUFFICIENT_RESEARCH_EVIDENCE);
  const evidenceId = z.enum(ids);
  const focus = z.enum(topics);
  const schema = reportSchema.extend({
    recommendedNextSteps: z.array(z.object({ reasoning: z.string(), content: z.string(), focus, evidenceId: evidenceId.nullable() })).min(1).max(3),
    claims: z.array(z.object({ text: z.string(), focus, evidenceId })).max(5),
    evidenceGaps: z.array(z.object({ focus, question: z.string() })).max(topics.length),
    painPoints: reportSchema.shape.painPoints.element.extend({ evidence: z.array(evidenceId) }).array().min(1).max(5),
    aiOpportunities: reportSchema.shape.aiOpportunities.element.extend({ evidence: z.array(evidenceId) }).array().min(1).max(5),
  });
  return { schema, references };
}

const topicQuestions = {
  'Scaling my team': 'Which team roles or workloads can this offering support, and what staffing would still be needed?',
  'Lead generation': 'Which buyer segments and lead data sources does this offering cover?',
  'Automating workflows': 'Which workflow steps does this offering automate, and which systems can it connect to?',
};
// A broad product slogan cannot clear the evidence check for these common challenges.
const topicEvidence = {
  'Scaling my team': /\b(?:headcount|staffing|hiring|workloads?|teams?|capacity|seat licenses)\b/i,
  'Lead generation': /\b(?:leads?|prospect(?:s|ing)?|customer acquisition|buyer segments?|sales pipeline)\b/i,
  'Automating workflows': /\b(?:automat\w*|workflows?|integrat\w*|manual|APIs?|routing|sync\w*|scheduled tasks?)\b/i,
};

export function resolveFocusedReport(output, topics, references, sources = []) {
  const inTopicOrder = (a, b) => topics.indexOf(a.focus) - topics.indexOf(b.focus);
  const prose = text => text.replace(/\bE\d+\b/g, key => {
    const source = sources.find(item => item.id === references[key]?.sourceId);
    if (!source) throw new ReportReviewError('A mention in the report prose references an unknown citation.');
    return source.title || source.url;
  });
  const cited = new Set();
  const claims = [...output.claims].sort(inTopicOrder).flatMap(({ text, focus, evidenceId }) => {
    const evidence = references[evidenceId];
    if (cited.has(evidenceId) || Object.hasOwn(topicEvidence, focus) && !topicEvidence[focus].test(evidence.quote)) return [];
    cited.add(evidenceId);
    return [{ text, focus, ...evidence }];
  });
  const recommendedNextSteps = [...output.recommendedNextSteps].sort(inTopicOrder).map(({ evidenceId, ...step }) => ({
    ...step, content: prose(step.content), reasoning: prose(step.reasoning), sourceId: evidenceId === null ? null : references[evidenceId].sourceId,
  }));
  const evidenceGaps = topics.flatMap(focus => {
    const gap = output.evidenceGaps?.find(item => item.focus === focus);
    if (gap) return [{ ...gap, question: prose(gap.question) }];
    if (claims.some(item => item.focus === focus)) return [];
    return [{ focus, question: Object.hasOwn(topicQuestions, focus) ? topicQuestions[focus] : 'What evidence would establish whether this offering addresses this part of your challenge?' }];
  });
  const withEvidence = topics.filter(focus => claims.some(item => item.focus === focus));
  const executiveSummary = withEvidence.length
    ? `The public pages contain company-stated evidence related to ${new Intl.ListFormat('en').format(withEvidence)}. Use the cited findings and next steps to check fit for your use case.`
    : 'The public pages reviewed did not establish an answer to the submitted challenge. Use the questions below to check fit before deciding what to do next.';
  return { claims, recommendedNextSteps, evidenceGaps, executiveSummary };
}

export function validateFocusedDraft(draft) {
  if (!draft.claims.length && !draft.evidenceGaps?.length) throw new ReportReviewError('Provide a supported finding or a specific gap for the submitted challenge.');
  const narrative = [draft.executiveSummary, ...(draft.evidenceGaps ?? []).map(gap => gap.question), ...draft.recommendedNextSteps.flatMap(step => [step.content, step.reasoning])];
  if (narrative.some(text => /\bE\d+\b/.test(text))) throw new ReportReviewError('Remove internal citation IDs from the report prose; use the structured citation fields.');
  for (const { text, quote, sourceId } of draft.claims) {
    if (!hasEvidenceQuote([{ id: sourceId, excerpt: quote }], { sourceId, quote: text })) {
      throw new ReportReviewError('Each finding must be an exact excerpt within its selected citation.');
    }
  }
}

export function validateEvidence(report, sources) {
  const ids = new Set(sources.map(s => s.id));
  for (const claim of report.claims) {
    if (!hasEvidenceQuote(sources, claim)) throw new Error('A report claim has no matching source excerpt');
  }
  for (const step of report.recommendedNextSteps ?? []) {
    if (step.sourceId != null && !ids.has(step.sourceId)) throw new Error('A recommended step references an unknown source');
  }
  for (const item of [...report.painPoints, ...report.aiOpportunities]) {
    if (item.evidence.some(id => !ids.has(id))) throw new Error('Invalid evidence reference');
    if (item.category === 'verified' && !item.evidence.length) throw new Error('Verified findings require evidence');
  }
}

export function readinessScore(report) {
  const s = report.auditScores;
  if (!s) return null;
  return Math.round((s.digitalReadiness + s.automationPotential + s.growthIndex) / 3 * 10);
}
