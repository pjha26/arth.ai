"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import * as Tooltip from "@radix-ui/react-tooltip";
import { DeskIcon } from "@/components/DeskIcon";
import type { CRMReport } from "@/lib/ui-types";
import { isResearchActive, SOURCE_BRIEF_STATUS } from "@/shared/status.js";
import "./leads.css";

function TooltipWrapper({ content, children }: { content: React.ReactNode; children: React.ReactNode }) {
  return (
    <Tooltip.Provider delayDuration={200}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content className="arth-tooltip-content" sideOffset={5}>
            {content}
            <Tooltip.Arrow className="arth-tooltip-arrow" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}

function ReportStatus({ status }: { status: string }) {
  return <span className="ui-report-status" data-status={status}>
    {isResearchActive(status) ? "Processing" : status === "done" ? "Done" : status === "failed" ? "Failed" : status}
  </span>;
}

function showDetails(node: HTMLDialogElement | null) {
  if (node && !node.open) node.showModal();
}

type LeadProps = {
  leads: CRMReport[];
  setLeads: React.Dispatch<React.SetStateAction<CRMReport[]>>;
  loading: boolean;
  syncFailed: boolean;
  page: number;
  pages: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
};

export function LeadsView({ leads, setLeads, loading, syncFailed, page, pages, setPage }: LeadProps) {
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[]>([]);

  const [deleteError, setDeleteError] = useState("");
  const filtered = useMemo(() => {
    const result = leads.filter((l) => {
      const matchSearch = l.companyName.toLowerCase().includes(search.toLowerCase()) || l.email.toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === "All" || (statusFilter === 'pending' ? isResearchActive(l.status) : l.status === statusFilter);
      return !pendingDeleteIds.includes(l.id) && matchSearch && matchStatus;
    });

    result.sort((a, b) => {
      const scoreA = a.intentProbability || 0;
      const scoreB = b.intentProbability || 0;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return result;
  }, [leads, search, statusFilter, pendingDeleteIds]);

  const selectedLead = useMemo(() => leads.find((l) => l.id === selectedLeadId), [leads, selectedLeadId]);

  const handleDelete = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDeleteError("");
    setPendingDeleteIds(current => [...current, id]);
    if (selectedLeadId === id) setSelectedLeadId(null);

    const response = await fetch(`/api/leads/${id}`, { method: "DELETE" }).catch(() => null);
    if (response?.ok) setLeads(current => current.filter(lead => lead.id !== id));
    else setDeleteError("Could not delete the report. Try again.");
    setPendingDeleteIds(current => current.filter(pendingId => pendingId !== id));
  };

  const filtering = search !== "" || statusFilter !== "All";
  return (
    <section className="lead-workspace" aria-label="Leads and reports">
      <div className="lead-tools">
        <input type="search" className="ui-input" aria-label="Search this page by company or email"
          placeholder="Search company or email" value={search} onChange={e => setSearch(e.target.value)} />
        <select aria-label="Report status" className="ui-input arth-toolbar-select"
          value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="All">All report statuses</option>
          <option value="done">Done</option>
          <option value="pending">Processing</option>
          <option value="failed">Failed</option>
        </select>
        <div className="lead-view-switch" role="group" aria-label="Lead layout">
          <button type="button" aria-label="List view" title="List view" aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")}><DeskIcon name="view_list" /></button>
          <button type="button" aria-label="Grid view" title="Grid view" aria-pressed={viewMode === "grid"} onClick={() => setViewMode("grid")}><DeskIcon name="grid_view" /></button>
        </div>
      </div>
      <div className="lead-meta">
        <span role="status">{!loading && `${filtered.length} of ${leads.length} on this page`}</span>
        <span>Search and filters apply to this page</span>
      </div>
      {deleteError && <p role="alert" className="ui-error">{deleteError}</p>}
      {loading ? (
        !syncFailed && <p role="status" className="lead-notice">Loading leads…</p>
      ) : filtered.length === 0 ? (
        <div className="lead-notice">
          <h2>{filtering ? "No matches on this page" : page > 1 ? "No leads on this page" : "No leads yet"}</h2>
          {filtering ? (
            <button className="ui-text-link" onClick={() => { setSearch(""); setStatusFilter("All"); }}>Clear filters</button>
          ) : <p>{page > 1 ? "Return to the previous page." : "New report requests will appear here."}</p>}
        </div>
      ) : (
        <table className="lead-table" data-layout={viewMode}>
          <caption className="sr-only">Lead reports ordered by experimental intent, then most recent request</caption>
          <thead><tr>
            <th scope="col">Company</th>
            <th scope="col">Role</th>
            <th scope="col">Report</th>
            <th scope="col" className="lead-score">Readiness</th>
            <th scope="col">Sales outcome</th>
            <th scope="col">Requested</th>
            <th scope="col" className="lead-tools-col"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody>
            {filtered.map(lead => (
              <tr key={lead.id} data-report-id={lead.id} onClick={() => setSelectedLeadId(lead.id)}>
                <th scope="row">
                  <button type="button" className="lead-company" aria-haspopup="dialog"
                    onClick={event => { event.stopPropagation(); setSelectedLeadId(lead.id); }}>
                    {lead.companyName}
                  </button>
                  <span className="lead-industry">{lead.industry || "Industry unverified"}</span>
                  {lead.intentProbability != null && lead.intentProbability > 0.75 && <span className="lead-signal">High intent (experimental)</span>}
                  {lead.company?.signals?.[0]?.severity === "high" && <span className="lead-signal">New signal</span>}
                </th>
                <td data-label="Role">{lead.personaType || "—"}</td>
                <td data-label="Report"><ReportStatus status={lead.status} /></td>
                <td data-label="Readiness" className="lead-score">
                  <strong>{lead.score == null ? <span>Not scored</span> : <>{lead.score}<span> / 100</span></>}</strong>
                </td>
                <td data-label="Sales outcome" className="lead-outcome">{lead.salesStatus || "new"}</td>
                <td data-label="Requested">
                  <time dateTime={lead.createdAt} title={new Date(lead.createdAt).toLocaleString()}>
                    {formatDistanceToNow(new Date(lead.createdAt), { addSuffix: true })}
                  </time>
                </td>
                <td className="lead-tools-col">
                  <div className="lead-actions">
                    {lead.status === 'done' && (
                      <TooltipWrapper content="Download PDF">
                        <a href={`/api/leads/${lead.id}/download`} aria-label={`Download report for ${lead.companyName}`}
                          download onClick={e => e.stopPropagation()}><DeskIcon name="download" /></a>
                      </TooltipWrapper>
                    )}
                    <TooltipWrapper content="Delete report">
                      <button type="button" aria-label={`Delete report for ${lead.companyName}`}
                        onClick={e => handleDelete(lead.id, e)}><DeskIcon name="delete" /></button>
                    </TooltipWrapper>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <nav className="lead-pages" aria-label="Lead pages">
        <button className="ui-button ui-button-secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button>
        <span>Page {page} of {pages}</span>
        <button className="ui-button ui-button-secondary" disabled={page >= pages} onClick={() => setPage(p => p + 1)}>Next</button>
      </nav>
      {selectedLead && (
        <LeadDetails selectedLead={selectedLead} setLeads={setLeads} onClose={() => setSelectedLeadId(null)} />
      )}
    </section>
  );
}

function LeadDetails({ selectedLead, setLeads, onClose }: {
  selectedLead: CRMReport;
  setLeads: LeadProps["setLeads"];
  onClose: () => void;
}) {
  const router = useRouter();
  const signal = selectedLead.company?.signals?.[0];
  const { aiOpportunities, visualIntelligence, marketPosition, recommendedNextSteps } = selectedLead.insights ?? {};
  const reasons = recommendedNextSteps?.filter(step => step.reasoning);
  const [actionError, setActionError] = useState("");

  async function saveOutcome(e: React.ChangeEvent<HTMLSelectElement>) {
    const salesStatus = e.target.value;
    setActionError("");
    try {
      const response = await fetch(`/api/leads/${selectedLead.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ salesStatus })
      });
      if (!response.ok) throw new Error();
      setLeads(current => current.map(lead => lead.id === selectedLead.id ? { ...lead, salesStatus } : lead));
    } catch {
      setActionError("Unable to save sales outcome. Try again.");
    }
  }

  async function reaudit() {
    setActionError("");
    try {
      const response = await fetch(`/api/reports/${selectedLead.id}/reaudit`, { method: 'POST' });
      const result = await response.json();
      if (response.ok) router.push(`/dashboard/reports/${result.jobId}`);
      else setActionError(result.message || "Unable to start audit.");
    } catch {
      setActionError("Unable to start audit. Try again.");
    }
  }

  return (
    <dialog ref={showDetails} className="lead-detail" aria-labelledby="lead-title" onClose={onClose}>
      <header>
        <div>
          <h2 id="lead-title">{selectedLead.companyName}</h2>
          <p>{selectedLead.website}</p>
        </div>
        <form method="dialog">
          <button type="submit" aria-label="Close lead details"><DeskIcon name="close" /></button>
        </form>
      </header>
      <section>
        <h3>Submitted challenge</h3>
        <p>{selectedLead.painPoints || "No additional context submitted."}</p>
        <dl>
          <dt>Contact</dt><dd>{selectedLead.fullName || "—"}</dd>
          <dt>Email</dt><dd>{selectedLead.email || "—"}</dd>
          <dt>Role</dt><dd>{selectedLead.personaType || "—"}</dd>
        </dl>
        <label>Sales outcome
          <select className="ui-input" value={selectedLead.salesStatus || "new"} onChange={saveOutcome}>
            {["new", "contacted", "engaged", "converted", "rejected"].map(status =>
              <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
          </select>
        </label>
      </section>
      <section>
        <h3>Report <ReportStatus status={selectedLead.status} /></h3>
        <dl>
          <dt>Evidence</dt><dd>{selectedLead.verificationStatus === SOURCE_BRIEF_STATUS ? "Source brief only" : selectedLead.verificationStatus}</dd>
          <dt>PDF</dt><dd>{selectedLead.artifactStatus}</dd>
          <dt>Email delivery</dt><dd>{selectedLead.deliveryStatus}</dd>
        </dl>
        {selectedLead.leadSource === 'manual' && (selectedLead.status === 'failed' || selectedLead.status === 'done' && selectedLead.verificationStatus === 'reviewed') && (
          <Link href={`/dashboard/reports/${selectedLead.id}/quality`} prefetch={false} className="ui-text-link">Review research quality</Link>
        )}
      </section>
      {selectedLead.status === "done" && (
        <>
          {signal?.severity === "high" && (
            <section>
              <h3>Company signal · {signal.type}</h3>
              <p>{signal.data?.message}</p>
              <small>Detected {new Date(signal.detectedAt).toLocaleDateString()}</small>
            </section>
          )}
          <section>
            <h3>Experimental intent</h3>
            <p>
              {selectedLead.intentProbability != null && <strong>{Math.round(selectedLead.intentProbability * 100)}% · </strong>}
              {selectedLead.intentStatus === "disabled" ? "Scoring disabled"
                : selectedLead.intentStatus === "unavailable" ? "Scorer unavailable"
                : selectedLead.intentProbability == null ? "No estimate available"
                : selectedLead.intentProbability > 0.75 ? "High-intent signal" : "Intent estimate"}
            </p>
            <small>Readiness is scored separately. Intent does not predict the chance of closing a deal.</small>
          </section>
          <section>
            <h3>Opportunities</h3>
            {aiOpportunities?.length ? (
              <ul>
                {aiOpportunities.map((opp, index) => (
                  <li key={index}>
                    <strong>{opp.title}</strong>
                    {opp.confidence != null && opp.confidence < 0.5 && <small>Estimated</small>}
                    {opp.confidence != null && opp.confidence >= 0.5 && opp.confidence <= 0.8 && <small>Approximate</small>}
                    <p>{opp.description}</p>
                  </li>
                ))}
              </ul>
            ) : <p>No reviewed recommendations available.</p>}
          </section>
          {visualIntelligence && (
            <details>
              <summary>Website assessment</summary>
              <dl>
                <dt>Design maturity</dt><dd>{visualIntelligence.designMaturity}</dd>
                <dt>UX signals</dt><dd>{visualIntelligence.uxQualitySignals?.join(", ")}</dd>
                <dt>Conversion gaps</dt><dd>{visualIntelligence.conversionGaps?.join(", ")}</dd>
                <dt>Company stage</dt><dd>{visualIntelligence.companyStageSignal}</dd>
              </dl>
            </details>
          )}
          {(marketPosition?.reasoning || !!reasons?.length) && (
            <details>
              <summary>Recommendation rationale</summary>
              {marketPosition?.reasoning && <p><strong>Market position</strong> {marketPosition.reasoning}</p>}
              {!!reasons?.length && <ul>{reasons.map((step, index) => <li key={index}>{step.reasoning}</li>)}</ul>}
            </details>
          )}
        </>
      )}
      {(actionError || selectedLead.status === "done") && (
        <footer>
          {actionError && <p role="alert" className="ui-error">{actionError}</p>}
          {selectedLead.status === "done" && (
            <>
              <Link href={`/dashboard/reports/${selectedLead.id}`} className="ui-button">
                {selectedLead.verificationStatus === SOURCE_BRIEF_STATUS ? "Open source brief" : "Open report and chat"}
              </Link>
              <button type="button" className="ui-button ui-button-secondary" onClick={reaudit}>Re-audit company</button>
            </>
          )}
        </footer>
      )}
    </dialog>
  );
}
