import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeToggle } from "./ThemeToggle";

export function Wordmark() {
  return <Link href="/" className="ui-wordmark" aria-label="ArthAI home"><i aria-hidden="true" />Arth<span>AI</span></Link>;
}

export function PublicHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="ui-public-header">
      <Wordmark />
      <div className="ui-header-actions">{children}<ThemeToggle /></div>
    </header>
  );
}

export function IntakeShell({ title, description, children, staff = false }: { title: string; description: string; children: ReactNode; staff?: boolean }) {
  return (
    <div className="ui-intake">
      <PublicHeader><Link className="ui-text-link" href={staff ? "/form" : "/login"}>{staff ? "Request a report" : "Staff login"}</Link></PublicHeader>
      <div className="ui-intake-content">
        <main className="ui-intake-main">
          <h1 className="ui-display">{title}</h1>
          <p className="ui-intro">{description}</p>
          {children}
        </main>
        <aside className="ui-intake-art">
          <div className="ui-intake-image"><Image src="/research-observatory.webp" alt="" fill sizes="(max-width: 760px) 1px, 34vw" /></div>
          <div className="ui-intake-note">
            <h2>{staff ? "Inside the workspace" : "Inside your brief"}</h2>
            <ul>{(staff ? ["Inbound requests and report status", "Source-backed qualification decisions", "Deal history and next actions"] :
              ["Findings linked to public sources", "Gaps in the available evidence", "Questions for your next conversation"]).map(item => <li key={item}>{item}</li>)}</ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
