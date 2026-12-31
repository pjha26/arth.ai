import Link from "next/link";
import { useState } from "react";
import type { Analytics } from "@/lib/ui-types";
import styles from "./overview.module.css";

const seriesNames = {
  leads: "Inbound leads",
  generated: "Reports generated",
  failed: "Failed reports",
};

function DailyVolume({ series }: { series: Analytics["sparks"] }) {
  const [metric, setMetric] = useState<keyof typeof seriesNames>("leads");
  const counts = series[metric];
  const peak = Math.max(0, ...counts);

  return (
    <section>
      <div className={styles.heading}>
        <h2>Daily volume</h2>
        <select className="ui-input" aria-label="Daily volume metric" value={metric}
          onChange={event => setMetric(event.target.value as keyof typeof seriesNames)}>
          {Object.entries(seriesNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      {counts.length > 0 ? (
        <figure>
          <figcaption>Last {counts.length} days · UTC{metric !== "leads" && " · By request date"}</figcaption>
          <ol className={styles.plot} aria-label={seriesNames[metric]}>
            {counts.map((count, index) => {
              const ago = counts.length - 1 - index;
              const label = ago === 0 ? "Today" : ago === 1 ? "Yesterday" : `${ago} days ago`;
              return (
                <li key={ago} title={`${label} · ${count}`}>
                  <span className="sr-only">{label} </span>
                  <span>{count}</span>
                  <span aria-hidden="true" className={styles.bar} style={{ height: peak ? `${count / peak * 75}%` : 0 }} />
                </li>
              );
            })}
          </ol>
          <div className={styles.axis} aria-hidden="true">
            <span>{counts.length - 1} days ago</span><span>Today</span>
          </div>
        </figure>
      ) : <p>No daily activity available.</p>}
    </section>
  );
}

function StaffReviews({ data }: { data: Analytics }) {
  const { qualification: alerts, sampleQualification: samples, qualificationByModel } = data;
  const reviewed = alerts.qualified + alerts.rejected;
  return (
    <section>
      <div className={styles.heading}>
        <h2>Staff review</h2>
        <Link className="ui-text-link" href="/dashboard/needs-review" prefetch={false}>Open review queue</Link>
      </div>
      {alerts.alerts || samples.total ? (
        <>
          <table>
            <caption className="sr-only">Reviews of alerts and sampled chats in the last 30 days</caption>
            <thead>
              <tr><th scope="col">Group</th><th scope="col">Reviewed</th><th scope="col">Qualified</th><th scope="col">Rejected</th></tr>
            </thead>
            <tbody>
              <tr><th scope="row">Hot-lead alerts</th><td>{reviewed} of {alerts.alerts}</td><td>{alerts.qualified}</td><td>{alerts.rejected}</td></tr>
              <tr><th scope="row">Below-threshold samples</th><td>{samples.qualified + samples.rejected} of {samples.total}</td><td>{samples.qualified}</td><td>{samples.rejected}</td></tr>
            </tbody>
          </table>
          <p>{reviewed ? `${Math.round(100 * alerts.qualified / reviewed)}% of reviewed alerts qualified.` : "No alerts reviewed yet."}</p>
          {qualificationByModel.length > 0 && (
            <details>
              <summary>Reviews by model version</summary>
              <table>
                <caption className="sr-only">Review outcomes by model version</caption>
                <thead><tr><th scope="col">Model</th><th scope="col">Alerts</th><th scope="col">Samples</th></tr></thead>
                <tbody>{qualificationByModel.map(({ model, alerts, samples }) => (
                  <tr key={model == null ? "legacy" : `model:${model}`}>
                    <th scope="row">{model ?? "Unknown version"}</th>
                    {[alerts, samples].map((group, index) => (
                      <td key={index}>{group.qualified} qualified<br />{group.qualified + group.rejected} of {group.total} reviewed</td>
                    ))}
                  </tr>
                ))}</tbody>
              </table>
            </details>
          )}
        </>
      ) : <p>No alerts or chat samples in the last 30 days.</p>}
    </section>
  );
}

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function SubmissionTimes({ counts }: { counts: Analytics["signalHeatmap"] }) {
  const hours = Array.from({ length: 24 }, (_, hour) => hour)
    .filter(hour => weekdays.some(day => counts[`${day}-${hour}`]));
  if (!hours.length) return null;

  return (
    <details>
      <summary>Submissions by weekday and hour</summary>
      <table className={styles.hours}>
        <caption>Inbound leads in the last 30 days. Only hours with submissions are shown.</caption>
        <thead><tr><th scope="col">UTC</th>{weekdays.map(day => <th key={day} scope="col">{day}</th>)}</tr></thead>
        <tbody>
          {hours.map(hour => (
            <tr key={hour}>
              <th scope="row">{String(hour).padStart(2, "0")}:00</th>
              {weekdays.map(day => {
                const count = counts[`${day}-${hour}`] ?? 0;
                return <td key={day} className={count ? styles.populated : undefined}>{count}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export function AnalyticsOverview({ data }: { data: Analytics }) {
  const { overview, industryBreakdown, personaPerformance, trendIntelligence } = data;
  const maxIndustry = Math.max(1, ...industryBreakdown.map(group => group.count));
  return (
    <div className={styles.overview}>
      <section aria-label="Inbound research totals">
        <p>Last 30 days · UTC</p>
        <dl className={styles.totals}>
          <div><dt>Inbound leads</dt><dd>{overview.totalLeads}</dd></div>
          <div><dt>Reports generated</dt><dd>{overview.generated}</dd></div>
          <div><dt>Failed reports</dt><dd className={overview.failed ? styles.failure : undefined}>{overview.failed}</dd></div>
          <div><dt>Average report score</dt><dd>{overview.avgReportScore ?? "Not scored"}</dd></div>
        </dl>
      </section>

      <div className={styles.columns}>
        <DailyVolume series={data.sparks} />
        <StaffReviews data={data} />
        <section>
          <h2>Leads by role</h2>
          {personaPerformance.length ? (
            <>
              <table>
                <caption className="sr-only">Lead engagement and sales outcomes by submitted role</caption>
                <thead><tr>
                  <th scope="col">Role</th><th scope="col">Leads</th><th scope="col">Avg. score</th>
                  <th scope="col">PDF download</th><th scope="col">Sales conversion</th>
                </tr></thead>
                <tbody>
                  {personaPerformance.map(row => (
                    <tr key={row.persona}>
                      <th scope="row" className={styles.role}>{row.persona === "cto" ? "CTO" : row.persona}</th>
                      <td>{row.count}</td><td>{row.avgScore ?? "—"}</td><td>{row.conversionRate}</td><td>{row.salesConversionRate ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>Rates show the share of leads in each role who downloaded a PDF or were marked converted in the CRM.</p>
              {trendIntelligence && <p>{trendIntelligence}</p>}
            </>
          ) : <p>No lead roles recorded in the last 30 days.</p>}
        </section>

        <section>
          <h2>Leads by industry</h2>
          {industryBreakdown.length ? (
            <ol className={styles.industries}>
              {industryBreakdown.map(({ name, count }) => (
                <li key={name}>
                  <span>{name}</span>
                  <span aria-hidden="true" className={styles.track}><span style={{ width: `${100 * count / maxIndustry}%` }} /></span>
                  <strong>{count}</strong>
                </li>
              ))}
            </ol>
          ) : <p>No industry data recorded in the last 30 days.</p>}
          {overview.peakSubmissionDay !== "N/A" && <p>Busiest submission day · {overview.peakSubmissionDay} (UTC)</p>}
          <SubmissionTimes counts={data.signalHeatmap} />
        </section>
      </div>
    </div>
  );
}
