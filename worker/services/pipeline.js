import { UnrecoverableError } from 'bullmq';
import { APICallError, NoObjectGeneratedError, RetryError } from 'ai';
import { reportJobSchema } from '../../shared/jobs.js';
import { INSUFFICIENT_RESEARCH_EVIDENCE, ReportReviewError, readinessScore } from '../../shared/report.js';
import { SOURCE_BRIEF_NOTE, SOURCE_BRIEF_STATUS } from '../../shared/status.js';

function analysisUnavailable(error) {
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  return cause instanceof ReportReviewError || APICallError.isInstance(cause) ||
    NoObjectGeneratedError.isInstance(cause) || ['AbortError', 'TimeoutError'].includes(cause?.name);
}

const failureMessage = error => (error.message?.trim() || error.name || 'Report step failed').slice(0, 500);

export async function processReport(job, services) {
  const { prisma, enrich, generateAiReport, generatePDF, saveReportPdf, storeReportIntelligence } = services;
  const data = reportJobSchema.parse(job.data);
  const { reportId, leadInput: lead } = data;
  if (data.leadId !== lead.id) throw new Error("Job lead identity mismatch");
  let row = await prisma.report.findUnique({ where: { id: reportId } });
  if (!row || row.status === 'done' || job.id !== `${reportId}-${row.generationAttempt}`) return;
  if (row.leadId !== data.leadId || row.companyId !== data.companyId) throw new Error('Queued job does not match the stored report owner');
  if (row.status === 'processing') await prisma.pipelineStage.updateMany({ where: { reportId, status: 'running' }, data: { status: 'failed', message: 'Worker interrupted; resuming from saved checkpoints.' } });
  await prisma.report.update({ where: { id: reportId }, data: { status: 'processing', errorMessage: null } });
  async function stage(name, task) {
    const entry = await prisma.pipelineStage.create({ data: { reportId, stage: name, status: 'running' } });
    try {
      const result = await task();
      await prisma.pipelineStage.update({ where: { id: entry.id }, data: { status: 'done' } });
      return result;
    } catch (error) {
      await prisma.pipelineStage.update({ where: { id: entry.id }, data: { status: 'failed', message: failureMessage(error) } });
      throw error;
    }
  }
  try {
    let insights = row.insights;
    let sourceOnly = row.verificationStatus === SOURCE_BRIEF_STATUS;
    let enriched;
    if (!insights || (!sourceOnly && row.verificationStatus !== 'reviewed')) {
      enriched = await stage('enrich', () => enrich(lead, data.companyId, row.freshResearch));
      try {
        insights = await stage('ai_report', () => generateAiReport(lead, enriched, reportId, data.companyId));
        sourceOnly = false;
      } catch (error) {
        if (!enriched.sources?.length || !analysisUnavailable(error)) throw error;
        sourceOnly = true;
        insights = { verificationStatus: SOURCE_BRIEF_STATUS, executiveSummary: SOURCE_BRIEF_NOTE, sources: enriched.sources };
      }
      // Resume artifact creation from the saved analysis or source brief.
      await prisma.$transaction(async tx => {
        await tx.reportSource.deleteMany({ where: { reportId } });
        await tx.reportSource.createMany({ data: enriched.sources.map(s => ({ ...s, id: `${reportId}-${s.id}`, reportId, retrievedAt: new Date(s.retrievedAt), publishedAt: s.publishedAt ? new Date(s.publishedAt) : null })) });
        await tx.report.update({ where: { id: reportId }, data: {
          insights, aiSummary: insights.executiveSummary, verificationStatus: sourceOnly ? SOURCE_BRIEF_STATUS : 'reviewed',
          score: sourceOnly ? null : readinessScore(insights),
        } });
      }, { timeout: 20000 });
    }
    if (row.artifactStatus !== 'ready' || !row.pdfUrl) {
      const reference = await stage('pdf', async () => {
        const pdf = await generatePDF(lead, enriched || { logo: null }, insights);
        return saveReportPdf(reportId, pdf);
      });
      row = await prisma.report.update({ where: { id: reportId }, data: { pdfUrl: reference, artifactStatus: 'ready' } });
    }
    if (!sourceOnly) await stage('embedding', () => storeReportIntelligence(lead, insights, data.companyId, reportId))
      .catch(() => console.warn('Embedding unavailable; full report context retained:', reportId));
    await prisma.report.update({ where: { id: reportId }, data: {
      status: 'done', generatedAt: row.generatedAt || new Date(), chatEnabled: !sourceOnly,
      ...(sourceOnly ? { deliveryStatus: 'skipped' } : {}),
    } });
  } catch (error) {
    const noEvidence = error.message === INSUFFICIENT_RESEARCH_EVIDENCE;
    const finalAttempt = noEvidence || job.attemptsMade + 1 >= (job.opts.attempts || 1);
    await prisma.report.update({ where: { id: reportId }, data: { status: finalAttempt ? 'failed' : 'pending', dispatchedAt: finalAttempt ? row.dispatchedAt : new Date(), errorMessage: failureMessage(error) } });
    if (noEvidence) throw new UnrecoverableError(error.message);
    throw error;
  }
}
