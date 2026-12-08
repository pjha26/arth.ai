import { guard, accessFor } from "@/lib/auth";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isReportConnectionError, readReportWithRetry } from "@/lib/report-read";
import { z } from 'zod';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const denied = await guard(request, id); if (denied) return denied;
    const report = await readReportWithRetry(() => prisma.report.findUnique({
      where: { id },
      select: {
        id: true, leadId: true, status: true, errorMessage: true, verificationStatus: true, artifactStatus: true, deliveryStatus: true,
        logo: true, description: true, aiSummary: true, createdAt: true,
        company: { select: { name: true, industry: true, size: true } },
        stages: {
          orderBy: { createdAt: "desc" }, take: 100,
        },
      },
    }));

    const access = await accessFor(id);
    if (!report || !access?.staff && report.leadId !== access?.leadId) {
      return NextResponse.json(
        { success: false, message: "Report not found" },
        { status: 404 }
      );
    }

    // Map to old lead format for frontend compatibility
    const mappedLead = {
      ...report,
      errorMessage: access?.staff ? report.errorMessage : report.errorMessage ? "Report needs review or a retry by the team." : null,
      stages: report.stages.reverse().map(stage => ({ ...stage, message: access?.staff ? stage.message : null })),
      companyName: report.company.name,
      industry: report.company.industry,
      companySize: report.company.size,
    };

    return NextResponse.json({ success: true, lead: mappedLead }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (isReportConnectionError(error)) {
      return NextResponse.json({ success: false, message: "Report status is temporarily unavailable." }, {
        status: 503, headers: { "Retry-After": "3", "Cache-Control": "no-store" },
      });
    }
    console.error("[arth.ai] Error fetching report:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard(request); if (denied) return denied;
  const { id } = await params;
  const input = z.union([
    z.object({ qualification: z.object({
      alertId: z.string().uuid(), decision: z.enum(['qualified', 'rejected']), reason: z.string().trim().min(1).max(500),
    }) }).strict(),
    z.object({ salesStatus: z.enum(['new', 'contacted', 'engaged', 'converted', 'rejected']) }),
  ]).safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ message: 'Invalid sales or qualification update' }, { status: 400 });
  if ('qualification' in input.data) {
    const { alertId, decision, reason } = input.data.qualification;
    const updated = await prisma.reportEvent.updateMany({
      where: { id: alertId, reportId: id, type: { in: ['intent-alert', 'intent-sample'] }, report: { leadId: { not: null } } },
      data: { qualificationDecision: decision, qualificationReason: reason },
    });
    if (!updated.count) return Response.json({ message: 'Intent alert not found for this report' }, { status: 404 });
    return Response.json({ success: true });
  }
  const report = await prisma.report.findUnique({ where: { id }, select: { leadId: true } });
  if (!report?.leadId) return Response.json({ message: 'Original lead is not linked' }, { status: 409 });
  await prisma.$transaction([
    prisma.lead.update({ where: { id: report.leadId }, data: { salesStatus: input.data.salesStatus } }),
    prisma.reportEvent.create({ data: { reportId: id, actor: 'staff', type: `outcome:${input.data.salesStatus}` } }),
  ]);
  return Response.json({ success: true });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const denied = await guard(request); if (denied) return denied;
    // Check if exists
    const report = await prisma.report.findUnique({ where: { id } });
    if (!report) {
      return NextResponse.json({ success: false, message: "Report not found" }, { status: 404 });
    }

    if (["pending", "processing"].includes(report.status)) return NextResponse.json({ message: "Wait for active work to finish" }, { status: 409 });
    // Lock the report before touching vectors, matching the index writer's lock order.
    await prisma.$transaction([prisma.report.delete({ where: { id } }), prisma.embedding.deleteMany({ where: { reportId: id } })]);

    return NextResponse.json({ success: true, message: "Report deleted successfully" });
  } catch (error) {
    console.error("[arth.ai] Error deleting report:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}
