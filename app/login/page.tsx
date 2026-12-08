import Link from "next/link";
import { IntakeShell } from "@/components/ResearchShell";
import { SessionForm } from "@/components/SessionForm";

export const metadata = { title: "Team sign in | ArthAI" };

export default function LoginPage() {
  return (
    <IntakeShell staff title="Team sign in" description="Open the research workspace to review reports and manage inbound leads.">
      <SessionForm mode="login" />
      <p className="ui-footnote">Looking for your report? Return to the status page in the browser you used to submit, or open your private link if you received one. You can also <Link href="/form">start a new request</Link>.</p>
    </IntakeShell>
  );
}
