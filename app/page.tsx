import type { Metadata } from "next";
import { RivermereIllustration } from "@/components/RivermereIllustration";
import Link from "next/link";
import { Wordmark } from "@/components/ResearchShell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { HeroDossier, ReportTraceRow } from "@/components/DossierReveal";
import { SignalPreview } from "@/components/SignalPreview";
import { researchFocuses } from "@/lib/research-focus";
import styles from "./landing.module.css";

export const metadata: Metadata = {
  title: "ArthAI | Inbound research desk",
  description: "Research the company behind an inbound lead. Trace each finding to a public source and carry it into your next sales conversation.",
};

export default function Home() {
  return (
    <div className={styles.landing}>
      <a href="#main" className={styles.skip}>Skip to content</a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Wordmark />
          <nav aria-label="Main navigation">
            <a href="#how-it-works">How it works</a><a href="#sample-report">Sample report</a>
            <a href="#workspace">For sales teams</a>
          </nav>
          <div className={styles.headerActions}><ThemeToggle /><Link href="/login">Staff login</Link></div>
        </div>
      </header>
      <main id="main">
        <div className={styles.shell}>
          <section className={styles.hero} aria-labelledby="hero-title">
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>Inbound lead research</p>
              <h1 id="hero-title">Know what to ask <span>on the first call.</span></h1>
              <p className={styles.intro}>Share a company website and a business challenge. Get a private brief with findings, source quotes and questions to take into the conversation.</p>
              <div className={styles.actions}>
                <Link className="ui-button" href="/form">Request a report</Link>
                <a className="ui-text-link" href="#sample-report">Read the sample</a>
              </div>
            </div>
            <figure className={styles.preview}>
              <figcaption><strong>Rivermere Tools</strong><span>Fictional example</span></figcaption>
              <HeroDossier className={styles.heroImage}>
                <RivermereIllustration />
              </HeroDossier>
              <SignalPreview />
            </figure>
          </section>

          <section id="how-it-works" aria-labelledby="method-title" className={styles.method}>
            <h2 id="method-title">How it works</h2>
            <ol>
              <li><strong>Set the focus</strong><p>Enter the website and the challenge you want to investigate.</p></li>
              <li><strong>Check the sources</strong><p>Read each finding alongside the company’s own words.</p></li>
              <li><strong>Plan your follow-up</strong><p>Ask the report a question or bring it to the next call.</p></li>
            </ol>
          </section>

          <section id="sample-report" className={styles.sample} aria-labelledby="sample-title">
            <header className={styles.reportHead}>
              <p className={styles.eyebrow}>Sample report</p>
              <h2 id="sample-title">Rivermere Tools</h2>
              <p>Fictional company · Onboarding</p>
              <nav className={styles.traceNav} aria-label="Inside the sample report">
                <a href="#sample-finding">Finding</a>
                <a href="#sample-source">Source quote</a>
                <a href="#sample-action">Next step</a>
              </nav>
            </header>
            <dl className={styles.reportSpread}>
              <ReportTraceRow id="sample-finding" label="Finding">
                <dd>New customers start with live training.</dd>
              </ReportTraceRow>
              <ReportTraceRow id="sample-source" label="Source quote">
                <dd><q>Every new account starts with a scheduled training call.</q>
                  <cite>Rivermere Tools · Sample onboarding guide</cite></dd>
              </ReportTraceRow>
              <ReportTraceRow id="sample-action" label="Recommended next step">
                <dd>Test a self-serve setup checklist with a small group of new customers.</dd>
              </ReportTraceRow>
            </dl>
          </section>

          <section className={styles.focus} aria-labelledby="focus-title">
            <h2 id="focus-title">Choose a research focus</h2>
            <div className={styles.focusList}>
              {researchFocuses.map(focus => <Link key={focus.challenge} href={`/form?focus=${encodeURIComponent(focus.challenge)}`}>
                <strong>{focus.challenge}</strong><span>{focus.description}</span>
              </Link>)}
            </div>
          </section>

          <section id="workspace" className={styles.workspace} aria-labelledby="workspace-title">
            <div>
              <p className={styles.eyebrow}>For sales teams</p>
              <h2 id="workspace-title">Review leads in the CRM</h2>
              <Link className="ui-text-link" href="/login">Open the workspace</Link>
            </div>
            <dl>
              <div><dt>Qualify a lead</dt><dd>Compare the request with the evidence and record your decision.</dd></div>
              <div><dt>Track a deal</dt><dd>Set the next action, then record a win or loss and the reason.</dd></div>
            </dl>
          </section>
          <section className={styles.faq} aria-labelledby="faq-title">
            <h2 id="faq-title">Before you submit</h2>
            <div>
              <details>
                <summary>Who can read my report?</summary>
                <p>The recipient can open their private link. Authorized staff can review the report in the CRM.</p>
              </details>
              <details>
                <summary>What if the website has too little information?</summary>
                <p>You may receive a source brief instead of recommendations. Research can also stop if there isn’t enough evidence.</p>
              </details>
            </div>
          </section>
        </div>
      </main>
      <footer className={styles.footer}><Wordmark /><Link href="/form">Request a report</Link></footer>
    </div>
  );
}
