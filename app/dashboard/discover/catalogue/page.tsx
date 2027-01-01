import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
import styles from '../discovery.module.css';
import { CataloguePanel } from './CataloguePanel';

export default async function CataloguePage() {
  await requireStaff();
  return (
    <main className={`arth-main ${styles.page}`}>
      <header className="ui-desk-heading ui-workspace-heading">
        <h1 className="arth-page-title">Company catalogue</h1>
        <Link href="/dashboard/discover" className="ui-text-link">Back to lead discovery</Link>
      </header>
      {process.env.ENABLE_CSV_CATALOGUE === 'true' ? (
        <>
          <p className="arth-page-sub">Search imported records by exact match. Shortlist a company to request research.</p>
          <CataloguePanel />
        </>
      ) : <p className={styles.empty}>The company catalogue is currently disabled.</p>}
    </main>
  );
}
