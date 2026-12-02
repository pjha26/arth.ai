import type { Metadata } from "next";
import Image from "next/image";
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
            <a href="#workspace">The CRM</a>
          </nav>
          <div className={styles.headerActions}><ThemeToggle /><Link href="/login">Staff login ↗</Link></div>
        </div>
      </header>
      <main id="main">
        <section className={styles.hero} aria-labelledby="hero-title">
          <HeroDossier className={styles.heroImage}>
            <Image src="/research-observatory.webp" alt="" fill sizes="(max-width: 800px) 100vw, (max-width: 1100px) and (orientation: portrait) 100vw, 68vw" fetchPriority="high" loading="eager" />
          </HeroDossier>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Inbound research desk</p>
            <h1 id="hero-title">Research the company <em>behind the lead.</em></h1>
            <p className={styles.intro}>Turn a company website and a business question into a private brief. Inspect the sources before you decide what to ask next.</p>
            <div className={styles.actions}>
              <Link className="ui-button" href="/form">Request a report <span aria-hidden="true">→</span></Link>
              <a className={styles.textLink} href="#sample-report">Read the sample ↘</a>
            </div>
          </div>
        </section>
        <div className={styles.shell}>
          <div className={styles.plate}>
            <div className={styles.plateHead}><span>Research brief</span><span>Fictional example</span></div>
            <SignalPreview />
          </div>

        <section id="how-it-works" aria-labelledby="method-title" className={styles.method}>
          <h2 id="method-title">How it works</h2>
          <ol>
            <li><strong>Submit a question</strong><p>Choose a company and a research focus.</p></li>
            <li><strong>Inspect the evidence</strong><p>Open the cited excerpts and see which questions remain unanswered.</p></li>
            <li><strong>Decide the follow-up</strong><p>Ask the report a question or review the lead with your team.</p></li>
          </ol>
        </section>

        <section id="sample-report" className={styles.sample} aria-labelledby="sample-title">
          <header className={styles.reportHead}>
            <div>
              <p className={styles.reportMeta}>Sample report <span>/</span> Customer onboarding</p>
              <h2 id="sample-title">Rivermere Tools</h2>
              <p className={styles.companyNote}>Fictional company</p>
            </div>
            <nav className={styles.traceNav} aria-label="Inside the sample report">
              <a href="#sample-finding">Finding</a><a href="#sample-source">Source quote</a><a href="#sample-action">Next step</a>
            </nav>
          </header>
          <dl className={styles.reportSpread}>
            <ReportTraceRow id="sample-finding" label="Finding" className={styles.finding}>
              <dd>New customers start with live training.</dd>
            </ReportTraceRow>
            <ReportTraceRow id="sample-source" label="Source excerpt" className={styles.source}>
              <dd><q>Every new account starts with a <mark>scheduled training call.</mark></q><cite>Rivermere Tools · Sample onboarding guide</cite></dd>
            </ReportTraceRow>
            <ReportTraceRow id="sample-action" label="Recommended next step" className={styles.nextStep}>
              <dd>Test a self-serve setup checklist with a small group of new customers.</dd>
            </ReportTraceRow>
          </dl>
        </section>

        <section className={styles.focus} aria-labelledby="focus-title">
          <p className={styles.eyebrow}>Request a brief</p>
          <h2 id="focus-title">What are you researching?</h2>
          <div className={styles.focusList}>
            {researchFocuses.map(focus => <Link key={focus.challenge} href={`/form?focus=${encodeURIComponent(focus.challenge)}`}>
              <strong>{focus.challenge}</strong><span>{focus.description}</span><b aria-hidden="true">↗</b>
            </Link>)}
          </div>
        </section>

        <section id="workspace" className={styles.workspace} aria-labelledby="workspace-title">
          <div><p className={styles.eyebrow}>Staff workspace</p><h2 id="workspace-title">From a report <em>to a decision.</em></h2>
            <Link className="ui-button" href="/login">Open the workspace ↗</Link></div>
          <dl><div><dt>Review the lead</dt><dd>Open the report and inspect the evidence behind a qualification decision.</dd></div>
            <div><dt>Track the deal</dt><dd>Set the next action, then record a win or loss and the reason.</dd></div></dl>
        </section>
        <section className={styles.faq} aria-labelledby="faq-title">
          <h2 id="faq-title">Before you submit</h2>
          <div><details><summary>Who can read the report?</summary><p>The recipient can open their private report link. Authorized staff can review it in the CRM.</p></details>
            <details><summary>What if the evidence is too thin?</summary><p>The research can stop with an insufficient-evidence outcome. Staff can inspect the sources before deciding how to proceed.</p></details></div>
        </section>
        </div>
      </main>
      <footer className={styles.footer}><Wordmark /><Link href="/form">Request a report →</Link></footer>
    </div>
  );
}
