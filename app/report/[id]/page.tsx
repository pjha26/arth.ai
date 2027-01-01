import { accessFor } from "@/lib/auth";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PublicHeader } from "@/components/ResearchShell";
import { ReportBody } from "@/components/ReportBody";
import styles from "@/components/report.module.css";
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
      <main className={styles.page}>
        <header className={styles.heading}>
          <h1>Report temporarily unavailable</h1>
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

  const showChat = ready && !sourceOnly;
  return (
    <>
      <PublicHeader />
      <main className={styles.page}>
        <header className={styles.heading}>
          <div>
            <p className={styles.focus}>{sourceOnly ? "Private source brief" : "Private research report"}</p>
            <h1>{company}</h1>
          </div>
          <div className={styles.actions}>
            {showChat && <a className="ui-text-link" href="#report-chat">Ask about this report</a>}
            {pdf && <a className="ui-button" href={pdf} download>Download PDF</a>}
          </div>
        </header>
        {ready ? (
          <div className={showChat ? styles.split : undefined}>
            <ReportBody id={id} research={research} sources={sources} sourceOnly={sourceOnly}
              summary={sourceOnly ? SOURCE_BRIEF_NOTE : summary || "Your report is ready to review."} />
            {showChat && <LeadChatUI key={id} reportId={id} companyName={company} />}
          </div>
        ) : (
          <section className={styles.reader} role="status">
            <h2>{report.status === "failed" ? "Report could not be completed" : "Research in progress"}</h2>
            <p>{report.status === "failed" ? "Contact the team to review your request." : "Return to this page after generation completes."}</p>
          </section>
        )}
      </main>
    </>
  );
}
