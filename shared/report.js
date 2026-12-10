import { z } from 'zod';

export const INSUFFICIENT_RESEARCH_EVIDENCE = 'Insufficient public website evidence to produce a report';
export const EVIDENCE_EXTRACTION_VERSION = 2;

export class ReportReviewError extends Error {}

export const sourceSchema = z.object({ id: z.string(), url: z.string().url(), title: z.string(), excerpt: z.string().min(1), retrievedAt: z.string().datetime(), publishedAt: z.string().datetime().nullable() });
const insight = { confidence: z.number().min(0).max(1).nullable(), evidence: z.array(z.string()), category: z.enum(['verified', 'inferred', 'speculative']) };
export const reportSchema = z.object({
  executiveSummary: z.string(),
  marketPosition: z.object({ reasoning: z.string(), content: z.string() }),
  techStack: z.array(z.string()), fundingStage: z.string(), digitalPresence: z.string(),
  painPoints: z.array(z.object({ text: z.string(), ...insight })).min(1).max(5),
  aiOpportunities: z.array(z.object({ title: z.string(), description: z.string(), impact: z.enum(['High','Medium','Low']).nullable(), ...insight })).min(1).max(5),
  recommendedNextSteps: z.array(z.object({ reasoning: z.string(), content: z.string() })).min(1).max(5),
  auditScores: z.object({
    digitalReadiness: z.number().int().min(1).max(10), digitalReadinessReason: z.string(),
    automationPotential: z.number().int().min(1).max(10), automationPotentialReason: z.string(),
    growthIndex: z.number().int().min(1).max(10), growthIndexReason: z.string(),
  }).nullable(),
  claims: z.array(z.object({ text: z.string(), sourceId: z.string(), quote: z.string().min(10) })).min(1).max(20),
  signals: z.array(z.object({ type: z.string(), data: z.string(), severity: z.enum(['high','medium','low']) })).max(10),
});

export function hasEvidenceQuote(sources, { sourceId, quote }) {
  const normalize = s => s.replace(/\s+/g, ' ').trim().toLowerCase();
  const source = sources.find(s => s.id === sourceId);
  const excerpt = normalize(quote);
  return Boolean(source && excerpt.length >= 10 && normalize(source.excerpt).includes(excerpt));
}

export function reportCitationOptions(sources, findings) {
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
  const schema = reportSchema.extend({
    recommendedNextSteps: reportSchema.shape.recommendedNextSteps.max(3),
    claims: z.array(z.object({ text: z.string(), evidenceId })).min(1).max(20),
    painPoints: reportSchema.shape.painPoints.element.extend({ evidence: z.array(evidenceId) }).array().min(1).max(5),
    aiOpportunities: reportSchema.shape.aiOpportunities.element.extend({ evidence: z.array(evidenceId) }).array().min(1).max(5),
  });
  return { schema, references };
}

export function validateEvidence(report, sources) {
  const ids = new Set(sources.map(s => s.id));
  for (const claim of report.claims) {
    if (!hasEvidenceQuote(sources, claim)) throw new Error('A report claim has no matching source excerpt');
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
