import { clearTimeout, setTimeout } from 'node:timers';
import { guard } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { describeReportQueue, REPORT_WORKER_HEARTBEAT, summarizeOperations } from '@/shared/operations.js';
import { getLeadsQueue } from '@/lib/queue';
import { readReportWithRetry } from '@/lib/report-read';

export async function GET(request: Request) {
  const denied = await guard(request); if (denied) return denied;
  const since = new Date(Date.now() - 30 * 86400000);
  const readHeartbeat = async () => {
    if (!process.env.UPSTASH_REDIS_URL) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        getLeadsQueue().client.then(client => client.get(REPORT_WORKER_HEARTBEAT)),
        new Promise<undefined>(resolve => { timer = setTimeout(() => resolve(undefined), 3000); }),
      ]);
    } catch { return undefined; }
    finally { clearTimeout(timer); }
  };
  const heartbeatCheck = readHeartbeat();
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const [reports, calls, backlog, heartbeat] = await Promise.all([
      readReportWithRetry(() => prisma.report.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: 'desc' }, take: 1001, select: { status: true, createdAt: true, generatedAt: true } })),
      readReportWithRetry(() => prisma.modelCall.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: 'desc' }, take: 5001 })),
      readReportWithRetry(() => prisma.report.groupBy({
        by: ['status'], where: { status: { in: ['pending', 'processing'] }, leadId: { not: null } },
        _min: { createdAt: true, updatedAt: true },
      })),
      heartbeatCheck,
    ]);
    const reportQueue = describeReportQueue({
      heartbeat,
      oldestPendingAt: backlog.find(row => row.status === 'pending')?._min?.createdAt,
      oldestProcessingAt: backlog.find(row => row.status === 'processing')?._min?.updatedAt,
    });
    return Response.json({ since: since.toISOString(), truncated: reports.length > 1000 || calls.length > 5000,
      ...summarizeOperations(reports.slice(0, 1000), calls.slice(0, 5000)), database: 'available', reportQueue }, { headers });
  } catch {
    const reportQueue = describeReportQueue({ heartbeat: await heartbeatCheck, oldestPendingAt: null, oldestProcessingAt: null });
    return Response.json({ database: 'unavailable', reportQueue }, { status: 503, headers });
  }
}
