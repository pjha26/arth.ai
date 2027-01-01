"use client";

import Link from "next/link";
import type { ReportView } from "@/lib/ui-types";
import { useState, type FormEvent, type ReactNode } from "react";
import ReportChatUI from "./ReportChatUI";
import { SOURCE_BRIEF_STATUS } from "@/shared/status.js";
import styles from "@/components/report.module.css";
import "./report-chat.css";

type ReviewableAlert = {
  id: string; type: string; intentScore: number | null; intentModel: string | null; message: string | null;
  qualificationDecision: string | null; qualificationReason: string | null;
};

function QualificationReview({ reportId, alert }: { reportId: string; alert: ReviewableAlert }) {
  const [savedDecision, setSavedDecision] = useState(alert.qualificationDecision);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const decision = String(form.get('decision'));
    const reason = String(form.get('reason')).trim();
    if (!reason) { setFeedback('Enter a reason for your decision.'); return; }
    setSaving(true);
    setFeedback('');
    try {
      const response = await fetch(`/api/leads/${reportId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qualification: { alertId: alert.id, decision, reason } }),
      });
      if (!response.ok) throw new Error('Save failed');
      setSavedDecision(decision);
      setFeedback('Qualification saved.');
    } catch {
      setFeedback('Could not save qualification. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="cr-qualification" open={!alert.qualificationDecision}>
      <summary>{alert.type === 'intent-sample' ? 'Below-threshold sample' : 'Lead qualification'} · {savedDecision ?? 'Awaiting review'}{alert.intentScore == null ? '' : ` · ${Math.round(alert.intentScore * 100)}% experimental intent`}</summary>
      {alert.intentModel && <p>Model {alert.intentModel}</p>}
      {alert.message && <blockquote className="cr-qualification-message" aria-label="Scored prospect message">{alert.message}</blockquote>}
      <form onSubmit={save} aria-busy={saving}>
        <label>Decision <select name="decision" defaultValue={alert.qualificationDecision ?? ''} required disabled={saving}>
          <option value="" disabled>Select a decision</option>
          <option value="qualified">Qualified</option>
          <option value="rejected">Rejected</option>
        </select></label>
        <label>Reason <input name="reason" defaultValue={alert.qualificationReason ?? ''} maxLength={500} required disabled={saving} /></label>
        <button type="submit" className="cr-btn-outline" disabled={saving}>{saving ? 'Saving…' : 'Save qualification'}</button>
        <Link href="/dashboard/needs-review" prefetch={false} className="cr-btn-outline">Needs Review</Link>
      </form>
      <p role="status">{feedback}</p>
    </details>
  );
}

export default function ReportLayoutClient({ report, alert, qualification, content }: { content: ReactNode; report: ReportView; alert?: ReviewableAlert; qualification?: ReactNode }) {
  const [isChatOpen, setIsChatOpen] = useState(true);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfZoom, setPdfZoom] = useState(100);
  const [pdfError, setPdfError] = useState(false);

  const pdfUrl = report.artifactStatus === 'ready' && report.pdfUrl ? `/api/leads/${report.id}/download` : null;
  const pdfSrc = pdfUrl ? `${pdfUrl}#page=${pdfPage}&zoom=${pdfZoom}` : null;
  const sourceOnly = report.verificationStatus === SOURCE_BRIEF_STATUS;

  const showChat = !sourceOnly && isChatOpen;
  const title = sourceOnly ? "Source brief" : "Research report";
  return (
    <main className={`arth-main ${styles.page}`}>
      <header className={styles.heading}>
        <div>
          <p className={styles.focus}><Link href="/dashboard">Leads</Link> / {title}</p>
          <h1>{report.company.name}</h1>
        </div>
        <div className={styles.actions}>
          {sourceOnly ? (
            <Link className="ui-text-link" href={`/report/${report.id}`}>View sources</Link>
          ) : showChat ? (
            <a className="ui-text-link" href="#report-chat">Go to chat</a>
          ) : (
            <button className="ui-text-link" onClick={() => setIsChatOpen(true)}>Open chat</button>
          )}
          {pdfUrl && <a className="ui-button" href={pdfUrl} download>Download PDF</a>}
        </div>
      </header>

      {alert && <QualificationReview key={alert.id} reportId={report.id} alert={alert} />}
      {qualification}
      <div className={showChat ? styles.split : undefined}>
        <div className="cr-document">
          {content}
          {!content && (
            <p role="status" className={styles.note}>
              {report.status === "failed" ? "Research failed. Return to Leads to review this request."
                : report.status === "done" ? "The web summary is unavailable for this report."
                : "Research is in progress. Check the status in Leads."}
            </p>
          )}
          {pdfSrc && pdfUrl ? (
            <details className="cr-preview" open={!content}>
              <summary>PDF preview</summary>
              {pdfError ? (
                <p role="alert">Preview unavailable. <a className="ui-text-link" href={pdfUrl} download>Download the PDF</a></p>
              ) : (
                <>
                  <div className="cr-toolbar">
                    <button aria-label="Previous page" disabled={pdfPage <= 1}
                      onClick={() => setPdfPage(p => Math.max(1, p - 1))}>Previous</button>
                    <span>Page {pdfPage}</span>
                    <button aria-label="Next page" onClick={() => setPdfPage(p => p + 1)}>Next</button>
                    <button aria-label="Zoom out" disabled={pdfZoom <= 50}
                      onClick={() => setPdfZoom(z => Math.max(50, z - 10))}>−</button>
                    <span>{pdfZoom}%</span>
                    <button aria-label="Zoom in" disabled={pdfZoom >= 200}
                      onClick={() => setPdfZoom(z => Math.min(200, z + 10))}>+</button>
                  </div>
                  <iframe src={pdfSrc} title={`${report.company.name} ${title} PDF`} onError={() => setPdfError(true)} />
                </>
              )}
            </details>
          ) : <p className={styles.note}>No PDF is available for this report.</p>}
        </div>
        {showChat && <ReportChatUI key={report.id} report={report} onClose={() => setIsChatOpen(false)} />}
      </div>
    </main>
  );
}
