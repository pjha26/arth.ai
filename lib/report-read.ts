import { setTimeout } from 'node:timers/promises';
import { after } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function readReportWithRetry<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (!isReportConnectionError(error)) throw error;
    await setTimeout(300);
    return read();
  }
}

export function isReportConnectionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { code, errorCode, message, meta } = error as {
    code?: string; errorCode?: string; message?: string; meta?: { code?: string };
  };
  return ['P1001', 'P1002', 'P1017', 'P2024', 'P2037'].includes(code ?? errorCode ?? '') ||
    ['26000', '42P05', '53300'].includes(meta?.code ?? '') ||
    (typeof message === 'string' && /can't reach database server|server has closed the connection|prepared statement .* (already exists|does not exist)/i.test(message));
}

export function recordReportAccess(reportId: string, actor: string, type: 'view' | 'download') {
  after(async () => {
    try { await prisma.reportEvent.create({ data: { reportId, actor, type } }); }
    catch { console.warn('Report access event could not be recorded', type); }
  });
}
