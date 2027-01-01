'use client';

import { useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import Link from 'next/link';
import styles from '../discovery.module.css';

type Entry = {
  id: string; name: string; website: string; country: string; region: string; city: string; industry: string; source: string;
  shortlistedAt: string | null;
  researchReport: { id: string; status: string } | null;
};
type Results = { rows: Entry[]; page: number; hasMore: boolean };
const fields = ['country', 'region', 'city', 'industry'] as const;
const endpoint = '/api/discovery/catalogue';
const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function CataloguePanel() {
  const filters = useRef(new URLSearchParams());
  const [results, setResults] = useState<Results | null>(null);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const interactive = useSyncExternalStore(subscribe, clientReady, serverReady) && !busy;

  async function load(query: URLSearchParams, page = 1) {
    const params = new URLSearchParams(query);
    params.set('page', String(page));
    const response = await fetch(`${endpoint}?${params}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Catalogue search failed.');
    filters.current = query;
    setResults(data);
  }

  async function run(label: string, action: () => Promise<void>) {
    setBusy(label);
    setError('');
    try { await action(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Try again.'); }
    finally { setBusy(''); }
  }

  function importCsv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get('csv');
    setNotice('');
    if (!(file instanceof File) || !file.size) { setError('Choose a CSV file.'); return; }
    if (file.size > 256 * 1024) { setError('CSV must be 256 KiB or smaller.'); return; }
    void run('Importing CSV…', async () => {
      const bytes = await file.arrayBuffer();
      let csv: string;
      try { csv = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch { throw new Error('Save the CSV as UTF-8 and try again.'); }
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csv }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Catalogue import failed.');
      form.reset();
      setNotice(`${data.imported} imported, ${data.duplicates} duplicates skipped.`);
      await load(filters.current);
    });
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const query = new URLSearchParams();
    for (const field of fields) {
      const value = String(data.get(field) || '').trim();
      if (value) query.set(field, value);
    }
    if (data.has('shortlisted')) query.set('shortlisted', '1');
    void run('Searching catalogue…', () => load(query));
  }

  function updateEntry(row: Entry, method: 'PATCH' | 'POST') {
    setNotice('');
    void run(method === 'PATCH' ? 'Saving shortlist…' : 'Requesting research…', async () => {
      const response = await fetch(`${endpoint}/${encodeURIComponent(row.id)}`, {
        method,
        ...(method === 'PATCH' ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shortlisted: !row.shortlistedAt }) } : {}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'Catalogue action failed.');
      setNotice(method === 'PATCH'
        ? data.shortlisted ? 'Added to the shortlist.' : 'Removed from the shortlist.'
        : data.created ? 'Research request saved.' : 'A research report already exists for this entry.');
      await load(filters.current, results?.page ?? 1);
    });
  }

  return (
    <>
      <form className={styles.search} onSubmit={search} aria-label="Search catalogue" aria-busy={!!busy}>
        {fields.map(field => (
          <label key={field}>
            {field[0].toUpperCase() + field.slice(1)}
            <input className="ui-input" name={field} maxLength={100} disabled={!interactive} />
          </label>
        ))}
        <label className={styles.check}>
          <input name="shortlisted" type="checkbox" disabled={!interactive} /> Shortlisted only
        </label>
        <button className="ui-button" disabled={!interactive}>Search catalogue</button>
      </form>

      <details className={styles.importer}>
        <summary>Import a CSV file</summary>
        <form onSubmit={importCsv} aria-busy={!!busy}>
          <div>
            <label htmlFor="catalogue-csv">Business CSV</label>
            <input className="ui-input" id="catalogue-csv" name="csv" type="file" accept=".csv,text/csv"
              required aria-describedby="catalogue-csv-help" disabled={!interactive} />
          </div>
          <button className="ui-button ui-button-secondary" disabled={!interactive}>Import CSV</button>
        </form>
        <p id="catalogue-csv-help">
          UTF-8, up to 1,000 rows and 256 KiB. Include all seven headers. Region values can be blank.
          Only import records you have permission to retain.{' '}
          <a href="/business-catalogue.csv" className="ui-text-link" download>Download sample CSV</a>
        </p>
      </details>

      <p role="status">{busy || notice}</p>
      {error && <p role="alert" className="ui-error">{error}</p>}
      <section className={styles.results} aria-labelledby="catalogue-results" aria-busy={!!busy}>
        <h2 id="catalogue-results">Catalogue results</h2>
        {!results ? (
          !busy && <p className={styles.empty}>Search with all filters blank to see the full catalogue, or import a CSV file.</p>
        ) : !results.rows.length ? (
          <p className={styles.empty}>No companies found. Clear a filter or check that your records have been imported.</p>
        ) : (
          <table className={styles.table}>
            <caption className="sr-only">Imported companies, page {results.page}</caption>
            <thead><tr>
              <th scope="col">Company</th><th scope="col">Location</th><th scope="col">Source</th>
              <th scope="col">Shortlist</th><th scope="col">Research</th>
            </tr></thead>
            <tbody>
              {results.rows.map(row => (
                <tr key={row.id}>
                  <th scope="row">
                    <a href={row.website} target="_blank" rel="noreferrer" className="ui-text-link">{row.name}</a>
                    <small>{row.industry}</small>
                  </th>
                  <td data-label="Location">{[row.city, row.region, row.country].filter(Boolean).join(', ')}</td>
                  <td data-label="Source">{row.source}</td>
                  <td data-label="Shortlist">
                    <button type="button" className="ui-button ui-button-secondary"
                      aria-label={`${row.shortlistedAt ? 'Remove from shortlist:' : 'Shortlist'} ${row.name}`}
                      disabled={!interactive} onClick={() => updateEntry(row, 'PATCH')}>
                      {row.shortlistedAt ? 'Remove from shortlist' : 'Shortlist'}
                    </button>
                  </td>
                  <td data-label="Research">
                    {row.researchReport ? (
                      <div>
                        <Link className="ui-text-link" href={`/dashboard/reports/${row.researchReport.id}`} prefetch={false}>
                          Open report<span className="sr-only"> for {row.name}</span>
                        </Link>
                        <small className={styles.status} data-state={row.researchReport.status}>
                          {row.researchReport.status === 'done' ? 'Ready' : row.researchReport.status.replaceAll('_', ' ')}
                        </small>
                      </div>
                    ) : row.shortlistedAt ? (
                      <button type="button" className="ui-button ui-button-secondary"
                        aria-label={`Request research for ${row.name}`} disabled={!interactive} onClick={() => updateEntry(row, 'POST')}>
                        Request research
                      </button>
                    ) : 'Not requested'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {results && (results.page > 1 || results.hasMore) && (
          <nav className={styles.pages} aria-label="Catalogue result pages">
            <button className="ui-button ui-button-secondary" disabled={!!busy || results.page === 1}
              onClick={() => void run('Loading results…', () => load(filters.current, results.page - 1))}>Previous</button>
            <span>Page {results.page}</span>
            <button className="ui-button ui-button-secondary" disabled={!!busy || !results.hasMore}
              onClick={() => void run('Loading results…', () => load(filters.current, results.page + 1))}>Next</button>
          </nav>
        )}
      </section>
    </>
  );
}
