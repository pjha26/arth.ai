"use client";

import { useState, useEffect } from "react";
import styles from "./discovery.module.css";
import Link from "next/link";
import type { DiscoveryRecord } from "@/lib/ui-types";
import { formatDistanceToNow } from "date-fns";

export default function DiscoverPage() {
  const [searches, setSearches] = useState<DiscoveryRecord[]>([]);
  const [activeSearchId, setActiveSearchId] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<DiscoveryRecord | null>(null);
  const activeSearchData = searchResult?.id === activeSearchId ? searchResult : null;
  const [loading, setLoading] = useState(false);
  const [sizeMin, setSizeMin] = useState("");
  const [sizeMax, setSizeMax] = useState("");
  const [shortlist, setShortlist] = useState<{ id: string; name: string; domain: string }[] | null>(null);
  const [shortlistSaving, setShortlistSaving] = useState(false);
  const [shortlistFeedback, setShortlistFeedback] = useState('');

  const [historyState, setHistoryState] = useState<"loading" | "ready" | "error">("loading");
  const [pollError, setPollError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState("");

  const [industry, setIndustry] = useState("");
  const [region, setRegion] = useState("");
  const [signal, setSignal] = useState("");

  const fetchSearches = async () => {
    try {
      const res = await fetch("/api/discovery");
      const data = await res.json();
      if (data.success) {
        setSearches(data.data);
      }
      setHistoryState(data.success ? "ready" : "error");
    } catch (error) {
      setHistoryState("error");
      console.error(error);
    }
  };

  async function fetchShortlist() {
    try {
      const response = await fetch('/api/discovery?shortlist=1');
      if (!response.ok) throw new Error('Unable to load shortlist');
      const result = await response.json();
      setShortlist(result.data);
    } catch {
      setShortlistFeedback('Unable to load the shortlist. Refresh to try again.');
    }
  }

  async function changeShortlist(companyId: string, candidateId?: string) {
    setShortlistSaving(true);
    setShortlistFeedback('');
    try {
      const response = await fetch('/api/discovery', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyId, candidateId, shortlisted: candidateId !== undefined }),
      });
      if (!response.ok) throw new Error('Unable to save shortlist');
      await fetchShortlist();
    } catch {
      setShortlistFeedback('Unable to update the shortlist. Try again.');
    } finally {
      setShortlistSaving(false);
    }
  }

  useEffect(() => {
    const initial = setTimeout(() => { void fetchSearches(); void fetchShortlist(); }, 0);
    return () => clearTimeout(initial);
  }, []);

  useEffect(() => {
    if (!activeSearchId) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function poll() {
      try {
        const response = await fetch(`/api/discovery?searchId=${activeSearchId}`, { signal: controller.signal });
        const result = await response.json();
        if (controller.signal.aborted) return;
        setPollError(result.success ? null : activeSearchId);
        if (result.success) {
          setSearchResult(result.data);
          if (result.data.status === 'completed' || result.data.status === 'failed') return;
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setPollError(activeSearchId);
          console.error(error);
        }
      }
      if (!controller.signal.aborted) timer = setTimeout(poll, 5000);
    }

    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [activeSearchId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSearchError("");
    try {
      const res = await fetch("/api/discovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ industry, region, signal: signal || undefined, sizeMin: sizeMin ? Number(sizeMin) : null, sizeMax: sizeMax ? Number(sizeMax) : null })
      });
      const data = await res.json();
      if (data.success) {
        setActiveSearchId(data.searchId);
        setIndustry("");
        setRegion("");
        setSignal("");
        fetchSearches();
      } else {
        setSearchError(data.message || "Could not start discovery. Check your filters and try again.");
      }
    } catch {
      setSearchError("Could not start discovery. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const shortlistedCompanyIds = new Set(shortlist?.map(company => company.id));

  const companies = activeSearchData?.companies ?? [];
  const refreshing = !!activeSearchId && activeSearchId === pollError;

  return (
    <main className={`arth-main ${styles.page}`}>
      <header className="ui-desk-heading ui-workspace-heading">
        <h1 className="arth-page-title">Lead discovery</h1>
        <Link href="/dashboard/discover/catalogue" className="ui-text-link">Open CSV catalogue</Link>
      </header>
      <p className="arth-page-sub">Find companies by industry and location. Eligible matches enter research automatically.</p>

      <form className={styles.search} onSubmit={handleSubmit} aria-label="Company discovery" aria-busy={loading}>
        <label htmlFor="discover-industry">Industry
          <input id="discover-industry" className="ui-input" required value={industry} onChange={e => setIndustry(e.target.value)} />
        </label>
        <label htmlFor="discover-region">Region or city
          <input id="discover-region" className="ui-input" required value={region} onChange={e => setRegion(e.target.value)} />
        </label>
        <label htmlFor="discover-signal">Website keyword <span>(optional)</span>
          <input id="discover-signal" className="ui-input" value={signal} onChange={e => setSignal(e.target.value)} />
        </label>
        <fieldset>
          <legend>Employees <span>(optional)</span></legend>
          <div className={styles.range}>
            <input aria-label="Minimum employees" placeholder="Min" type="number" min="0" value={sizeMin} onChange={e => setSizeMin(e.target.value)} className="ui-input" />
            <input aria-label="Maximum employees" placeholder="Max" type="number" min="0" value={sizeMax} onChange={e => setSizeMax(e.target.value)} className="ui-input" />
          </div>
        </fieldset>
        <button className="ui-button" disabled={loading} type="submit">{loading ? "Starting…" : "Run discovery"}</button>
      </form>
      {searchError && <p className="ui-error" role="alert">{searchError}</p>}

      <div className={styles.workspace}>
        <section className={styles.history} aria-labelledby="history-title">
          <h2 id="history-title">Recent searches</h2>
          {historyState === "loading" && <p role="status">Loading searches…</p>}
          {historyState === "error" && <p role="alert" className="ui-error">Could not refresh searches. Reload to try again.</p>}
          {historyState === "ready" && !searches.length && <p>No searches yet.</p>}
          <ul>
            {searches.map(search => (
              <li key={search.id}>
                <button type="button" data-search-id={search.id} aria-controls="discovery-results"
                  aria-pressed={activeSearchId === search.id} onClick={() => setActiveSearchId(search.id)}>
                  <strong>{search.industry} in {search.region}</strong>
                  <span>
                    <time dateTime={search.createdAt}>{formatDistanceToNow(new Date(search.createdAt), { addSuffix: true })}</time>
                    <span>{activeSearchData?.id === search.id ? activeSearchData.status : search.status}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section id="discovery-results" className={styles.results} aria-label="Discovery results">
          <div className={styles.resultHeading}>
            <h2>{activeSearchData ? `${activeSearchData.industry} in ${activeSearchData.region}` : "Search results"}</h2>
            {activeSearchData && <p role="status">
              <strong className={styles.status} data-state={activeSearchData.status}>{activeSearchData.status}</strong>
              {" · "}{companies.length} {companies.length === 1 ? "company" : "companies"}
            </p>}
          </div>
          {refreshing && <p role="alert" className="ui-error">Could not refresh these results. Retrying automatically.</p>}
          {!activeSearchId ? (
            <p className={styles.empty}>Run a search or choose a recent search to compare companies.</p>
          ) : !activeSearchData ? (
            !refreshing && <p className={styles.empty} role="status">Loading results…</p>
          ) : activeSearchData.status === "failed" ? (
            <p className="ui-error" role="alert">This search failed. Check the filters and run discovery again.</p>
          ) : !companies.length ? (
            <p className={styles.empty}>{activeSearchData.status === "completed"
              ? "No companies found. Try a broader location or remove an optional filter."
              : "Checking company listings and websites…"}</p>
          ) : (
            <>
              <p className={styles.note}>Fit checks the company’s identity and your search criteria. It does not predict a sale.</p>
              <table className={styles.table}>
                <caption className="sr-only">Companies found for {activeSearchData.industry} in {activeSearchData.region}</caption>
                <thead><tr>
                  <th scope="col">Company</th><th scope="col">Source</th><th scope="col">Fit</th>
                  <th scope="col">Research</th><th scope="col">Shortlist</th>
                </tr></thead>
                <tbody>
                  {companies.map(company => {
                    const eligible = company.status === "researched" || company.status === "queued";
                    const saved = !!company.companyId && shortlistedCompanyIds.has(company.companyId);
                    return (
                      <tr key={company.id}>
                        <th scope="row">
                          {company.domain ? (
                            <a href={`https://${company.domain}`} target="_blank" rel="noreferrer" className="ui-text-link">
                              {company.name}
                            </a>
                          ) : company.name}
                          {company.domain && <small>{company.domain}</small>}
                        </th>
                        <td data-label="Source">
                          <div>{company.source === "google_places" ? "Google Places" : company.source.replaceAll("_", " ")}
                            <small className={styles.status} data-state={company.confidenceTier}>{company.confidenceTier}</small>
                          </div>
                        </td>
                        <td data-label="Fit">
                          <div>
                            {company.fitScore == null ? "Not scored" : `${Math.round(company.fitScore * 100)} / 100`}
                            {!!company.fitReasons?.length && (
                              <details>
                                <summary>Why this score<span className="sr-only"> for {company.name}</span></summary>
                                <ul>{company.fitReasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
                              </details>
                            )}
                          </div>
                        </td>
                        <td data-label="Research">
                          <div>
                            <span className={styles.status} data-state={company.status}>{company.status.replaceAll("_", " ")}</span>
                            {eligible && <Link href="/dashboard" className="ui-text-link">View reports</Link>}
                          </div>
                        </td>
                        <td data-label="Shortlist">
                          {eligible && company.companyId && !saved && activeSearchData.status !== "completed" ? (
                            "Available when search finishes"
                          ) : eligible && company.companyId ? (
                            <button className="ui-button ui-button-secondary" type="button"
                              aria-label={`${saved ? "Shortlisted" : "Shortlist"} ${company.name}`}
                              disabled={!shortlist || shortlistSaving || saved}
                              onClick={() => { if (company.companyId) void changeShortlist(company.companyId, company.id); }}>
                              {saved ? "Shortlisted" : "Shortlist"}
                            </button>
                          ) : "Unavailable"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}
        </section>

        <section className={styles.shortlist} aria-labelledby="shortlist-title" aria-busy={shortlistSaving}>
          <h2 id="shortlist-title">Staff shortlist{shortlist && ` (${shortlist.length})`}</h2>
          <p role="status">{shortlistSaving ? "Saving shortlist…" : shortlistFeedback || (!shortlist ? "Loading shortlist…" : "")}</p>
          {shortlist?.length === 0 && <p>Shortlist a match to keep it here for review.</p>}
          {!!shortlist?.length && (
            <ul>{shortlist.map(company => (
              <li key={company.id}>
                <a className="ui-text-link" href={`https://${company.domain}`} target="_blank" rel="noreferrer">{company.name}</a>
                <button type="button" className="ui-text-link" aria-label={`Remove ${company.name} from shortlist`}
                  disabled={shortlistSaving} onClick={() => void changeShortlist(company.id)}>Remove</button>
              </li>
            ))}</ul>
          )}
        </section>
      </div>
    </main>
  );
}
