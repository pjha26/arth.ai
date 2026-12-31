"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "./ResearchShell";
import { ThemeToggle } from "./ThemeToggle";
import { SessionForm } from "./SessionForm";

const links = [
  { href: "/dashboard", label: "Workspace" },
  { href: "/dashboard/needs-review", label: "Needs review" },
  { href: "/dashboard/discover", label: "Discovery" },
];

export function WorkspaceNav({ showDeals }: { showDeals: boolean }) {
  const pathname = usePathname();
  const active = pathname.startsWith("/dashboard/reports/") ? "/dashboard"
    : pathname.startsWith("/dashboard/discover/") ? "/dashboard/discover" : pathname;
  const navigation = showDeals ? [...links, { href: '/dashboard/deals', label: 'Deals' }] : links;
  return (
    <header className="ui-workspace-nav">
      <a className="ui-skip" href="#workspace-content">Skip to content</a>
      <Wordmark />
      <nav aria-label="Workspace">
        {navigation.map(({ href, label }) => (
          <Link key={href} href={href} aria-current={href === active ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
      <div className="ui-workspace-footer">
        <ThemeToggle />
        <SessionForm mode="logout" />
      </div>
    </header>
  );
}
