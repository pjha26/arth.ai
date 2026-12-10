import { accessFor } from "@/lib/auth";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PublicHeader } from "@/components/ResearchShell";
import { EvidenceRule, ReadingTrace } from "@/components/EvidenceRule";
import { reportSchema, sourceSchema } from "@/shared/report.js";
import { SOURCE_BRIEF_STATUS, SOURCE_BRIEF_NOTE } from "@/shared/status.js";
import { isReportConnectionError, readReportWithRetry, recordReportAccess } from "@/lib/report-read";
import LeadChatUI from "./LeadChatUI";

export default async function PublicReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await accessFor(id);
  if (!access) return notFound();

  let report;
  let sources: { id: string; title: string; url: string; excerpt: string; retrievedAt: string }[] = [];
  try {
    report = await readReportWithRetry(() => prisma.report.findUnique({
      where: { id },
      select: {
        leadId: true, status: true, artifactStatus: true, verificationStatus: true, pdfUrl: true,
        insights: true, aiSummary: true, company: { select: { name: true } },
      },
    }));
    if (report && (access.staff || access.leadId === report.leadId) && report.status === "done") {
      const insights = report.insights as { sources?: unknown } | null;
      const saved = sourceSchema.array().safeParse(insights?.sources);
      if (saved.success && saved.data.length) {
        sources = saved.data;
      } else {
        const stored = await readReportWithRetry(() => prisma.reportSource.findMany({
          where: { reportId: id }, orderBy: { id: "asc" },
          select: { id: true, title: true, url: true, excerpt: true, retrievedAt: true },
        }));
        sources = stored.map(source => ({ ...source, retrievedAt: source.retrievedAt.toISOString() }));
      }
    }
  } catch (error) {
    if (!isReportConnectionError(error)) throw error;
    return <>
      <PublicHeader />
      <main className="ui-document">
        <header className="ui-document-cover">
          <h1 className="ui-display">Report temporarily unavailable</h1>
          <p>The report service is taking longer than expected. Try opening your report again.</p>
          <a className="ui-button" href={`/report/${id}`}>Try again</a>
        </header>
      </main>
    </>;
  }
  if (!report || (!access.staff && access.leadId !== report.leadId)) notFound();

  recordReportAccess(id, access.staff ? "staff" : access.leadId, "view");
  const company = report.company?.name || "Your company";
  const ready = report.status === "done";
  const sourceOnly = ready && report.verificationStatus === SOURCE_BRIEF_STATUS;
  const pdf = report.artifactStatus === "ready" && report.pdfUrl ? `/api/leads/${id}/download` : null;
  const parsed = ready && report.verificationStatus === "reviewed" ? reportSchema.safeParse(report.insights) : null;
  const research = parsed?.success ? parsed.data : null;
  const summary = research?.executiveSummary || report.aiSummary;

  return (
    <>
      <PublicHeader>{pdf && <a className="ui-button ui-button-secondary" href={pdf} download>Download PDF</a>}</PublicHeader>
      {research && <ReadingTrace />}
      <main className="ui-document">
        <header className="ui-document-cover">
          <p className="ui-label">{sourceOnly ? "Private source brief" : "Private research report"}</p>
          <h1 className="ui-display">{company}</h1>
          <p>{sourceOnly ? SOURCE_BRIEF_NOTE : summary || (ready ? "Your research report is ready to review." : "Check the status of your research below.")}</p>
        </header>
        {sourceOnly ? (
          <section className="ui-document-section" aria-labelledby="sources-title">
            <h2 id="sources-title" className="ui-step-title">Company website excerpts</h2>
            <EvidenceRule />
            <ol className="ui-ruled-list">
              {sources.map(source => <li key={source.id}>
                <a className="ui-text-link" href={source.url} target="_blank" rel="noreferrer">{source.title || source.url} ↗</a>
                <p className="ui-help">Retrieved <time dateTime={source.retrievedAt}>{source.retrievedAt.slice(0, 10)}</time></p>
                <blockquote className="ui-evidence-quote"><q>{source.excerpt.slice(0, 1600)}</q></blockquote>
              </li>)}
            </ol>
          </section>
        ) : ready ? (
          <>
            <nav className="ui-document-links" aria-label="Report sections">
              {research && research.claims.length > 0 && <a href="#findings">Evidence</a>}
              {!!research?.evidenceGaps?.length && <a href="#evidence-gaps">What to verify</a>}
              {research && <a href="#next-steps">Next steps</a>}
              <a href="#report-chat">Report chat</a>
            </nav>
            {research && research.claims.length > 0 && (
              <section className="ui-document-section" id="findings" aria-labelledby="findings-title">
                <h2 id="findings-title" className="ui-step-title">Findings and evidence</h2>
                <EvidenceRule />
                <ol className="ui-ruled-list">
                  {research.claims.map(({ text, sourceId, quote, focus }, index) => {
                    const source = sources.find(item => item.id === sourceId || item.id === `${id}-${sourceId}`);
                    return <li key={index}>
                      {focus && <p className="ui-label">{focus}</p>}
                      {text !== quote && <strong>{text}</strong>}
                      <blockquote className="ui-evidence-quote"><q>{quote}</q></blockquote>
                      {source && <a className="ui-text-link" href={source.url} target="_blank" rel="noreferrer">{source.title || source.url} ↗</a>}
                    </li>;
                  })}
                </ol>
              </section>
            )}
            {!!research?.evidenceGaps?.length && <section className="ui-document-section" id="evidence-gaps" aria-labelledby="evidence-gaps-title">
              <h2 className="ui-step-title" id="evidence-gaps-title">What the evidence doesn’t answer</h2>
              <ol className="ui-ruled-list">
                {research.evidenceGaps.map((gap, index) => <li key={index}><p className="ui-label">{gap.focus}</p><strong>{gap.question}</strong></li>)}
              </ol>
              {!research.claims.length && sources.length > 0 && <details className="ui-updates">
                <summary>Sources reviewed</summary>
                <ul>{sources.map(source => <li key={source.id}><a className="ui-text-link" href={source.url} target="_blank" rel="noreferrer">{source.title || source.url} ↗</a></li>)}</ul>
              </details>}
            </section>}
            {research && <section className="ui-document-section" id="next-steps" aria-labelledby="next-steps-title">
              <h2 className="ui-step-title" id="next-steps-title">Recommended next steps</h2>
              <ol className="ui-ruled-list">
                {research.recommendedNextSteps.map((step, index) => {
                  const source = step.sourceId && sources.find(item => item.id === step.sourceId || item.id === `${id}-${step.sourceId}`);
                  return <li key={index}>
                    {step.focus && <p className="ui-label">{step.focus}</p>}
                    <strong>{step.content}</strong><p className="ui-help">{step.reasoning}</p>
                    {source && <a className="ui-text-link" href={source.url} target="_blank" rel="noreferrer">{source.title || source.url} ↗</a>}
                  </li>;
                })}
              </ol>
            </section>}
            <section className="ui-document-section" id="report-chat" aria-labelledby="report-chat-title">
              <h2 className="ui-step-title" id="report-chat-title">Discuss this report</h2>
              <LeadChatUI key={id} reportId={id} companyName={company} />
            </section>
          </>
        ) : (
          <section className="ui-document-section">
            <h2 className="ui-step-title">{report.status === "failed" ? "Report could not be completed" : "Research in progress"}</h2>
            <p>{report.status === "failed" ? "Contact the team to review your request." : "Return to this page after generation completes."}</p>
          </section>
        )}
      </main>
    </>
  );
}
