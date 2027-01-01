import type { z } from "zod";
import type { reportSchema, sourceSchema } from "@/shared/report.js";
import styles from "./report.module.css";

type Source = Pick<z.infer<typeof sourceSchema>, "id" | "title" | "url" | "excerpt" | "retrievedAt">;
type Research = z.infer<typeof reportSchema>;

function Citation({ source }: { source: Source }) {
  return (
    <div className={styles.citation}>
      <a className="ui-text-link" href={source.url} target="_blank" rel="noreferrer">{source.title || source.url}</a>
      <span>Retrieved <time dateTime={source.retrievedAt}>{source.retrievedAt.slice(0, 10)}</time></span>
    </div>
  );
}

export function ReportBody({ id, research, sources, sourceOnly, summary }: {
  id: string;
  research: Research | null;
  sources: Source[];
  sourceOnly: boolean;
  summary?: string | null;
}) {
  const findSource = (key: string) => sources.find(source => source.id === key || source.id === `${id}-${key}`);
  const gaps = research?.evidenceGaps ?? [];

  return (
    <article className={styles.reader} aria-label="Report content">
      {summary && <section><h2>Overview</h2><p>{summary}</p></section>}
      {research && (
        <>
          <nav aria-label="Report sections">
            {research.claims.length > 0 && <a href="#findings">Findings</a>}
            {gaps.length > 0 && <a href="#evidence-gaps">What to verify</a>}
            <a href="#next-steps">Next steps</a>
            {sources.length > 0 && <a href="#sources">Sources ({sources.length})</a>}
          </nav>

          {research.claims.length > 0 && (
            <section id="findings">
              <h2>Findings and evidence</h2>
              <ol>
                {research.claims.map(({ text, sourceId, quote, focus }, index) => {
                  const source = findSource(sourceId);
                  return (
                    <li key={index}>
                      {focus && <p className={styles.focus}>{focus}</p>}
                      {text !== quote && <h3>{text}</h3>}
                      <blockquote><q>{quote}</q></blockquote>
                      {source ? <Citation source={source} /> : <p className={styles.note}>Source {sourceId} · Link unavailable</p>}
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {gaps.length > 0 && (
            <section id="evidence-gaps">
              <h2>What to verify</h2>
              <p className={styles.note}>The available sources leave these questions open.</p>
              <ol>{gaps.map((gap, index) => (
                <li key={index}><p className={styles.focus}>{gap.focus}</p><h3>{gap.question}</h3></li>
              ))}</ol>
            </section>
          )}

          <section id="next-steps">
            <h2>Recommended next steps</h2>
            <ol>{research.recommendedNextSteps.map((step, index) => {
              const source = step.sourceId && findSource(step.sourceId);
              return (
                <li key={index}>
                  {step.focus && <p className={styles.focus}>{step.focus}</p>}
                  <h3>{step.content}</h3>
                  <p>{step.reasoning}</p>
                  {source && <Citation source={source} />}
                </li>
              );
            })}</ol>
          </section>
        </>
      )}

      {(sourceOnly || sources.length > 0) && (
        <section id="sources">
          <h2>{sourceOnly ? "Company website excerpts" : "Sources reviewed"}</h2>
          {!sources.length && <p>No excerpts are available in this view.</p>}
          <ol>{sources.map(source => (
            <li key={source.id}>
              <Citation source={source} />
              {sourceOnly && <blockquote>{source.excerpt.slice(0, 1600)}</blockquote>}
            </li>
          ))}</ol>
        </section>
      )}
    </article>
  );
}
