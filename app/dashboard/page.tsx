"use client";

import { useState, useEffect } from "react";
import { AnalyticsOverview } from "./AnalyticsOverview";
import { LeadsView } from "./LeadsView";
import { useRouter } from 'next/navigation';
import { isResearchActive } from '@/shared/status.js';
import Link from "next/link";
import type { CRMReport, Analytics } from "@/lib/ui-types";
import { formatDistanceToNow } from "date-fns";

export default function Dashboard() {
  const router = useRouter();
  const [active, setActive] = useState("analytics");

  const [leads, setLeads] = useState<CRMReport[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [failedView, setFailedView] = useState<number | null>();
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [leadSync, setLeadSync] = useState<{ page: number; at: Date } | null>(null);
  const [analyticsSyncedAt, setAnalyticsSyncedAt] = useState<Date | null>(null);
  const leadPage = active === "leads" ? page : null;
  const syncFailed = failedView === leadPage;
  const lastSynced = leadPage === null ? analyticsSyncedAt : leadSync?.page === leadPage ? leadSync.at : null;

  useEffect(() => {
    const controller = new AbortController();
    const endpoint = leadPage === null ? "/api/analytics" : `/api/leads?page=${leadPage}`;
    let delay = leadPage === null ? 60_000 : 15_000;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function poll() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 401) { router.replace('/login'); return; }
        if (!response.ok) throw new Error(`Dashboard request failed (${response.status})`);

        const result = await response.json();
        if (controller.signal.aborted) return;
        if (!result.success) throw new Error("Dashboard response incomplete");

        setFailedView(undefined);
        const syncedAt = new Date();
        if (leadPage === null) {
          setAnalytics(result.data);
          setAnalyticsSyncedAt(syncedAt);
        } else {
          const rows: CRMReport[] = result.leads;
          delay = rows.some(lead => isResearchActive(lead.status)) ? 5_000 : 15_000;
          setLeads(rows);
          setPages(Math.max(1, result.pages));
          setLeadSync({ page: leadPage, at: syncedAt });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setFailedView(leadPage);
          console.error("Error fetching dashboard data", error);
        }
      }
      if (!controller.signal.aborted) timer = setTimeout(poll, delay);
    }

    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [leadPage, router]);

  return (
    <main className="arth-main">
      <header className="ui-desk-heading ui-workspace-heading">
        <h1 className="arth-page-title">Inbound research</h1>
        <Link href="/form" className="ui-button">Request a report</Link>
      </header>

      <div className="ui-workspace-controls">
        <div className="ui-workspace-tabs" role="group" aria-label="Workspace views">
          <button type="button" aria-pressed={active === "analytics"} onClick={() => setActive("analytics")}>Overview</button>
          <button type="button" aria-pressed={active === "leads"} onClick={() => setActive("leads")}>Leads &amp; Reports</button>
        </div>
        {lastSynced && <p className="ui-sync">Synced {formatDistanceToNow(lastSynced, { addSuffix: true })}</p>}
      </div>
      {syncFailed && (
        <p className="ui-error" role="alert">
          Could not refresh {active === "analytics" ? "the overview" : "leads"}. {lastSynced && "Showing the last saved results. "}Retrying automatically.
        </p>
      )}

      {active === "analytics" ? (
        analytics ? <AnalyticsOverview data={analytics} /> : !syncFailed && <p role="status">Loading overview…</p>
      ) : (
        <LeadsView leads={leads} setLeads={setLeads} loading={leadSync?.page !== page} syncFailed={syncFailed}
          page={page} pages={pages} setPage={setPage} />
      )}
    </main>
  );
}
