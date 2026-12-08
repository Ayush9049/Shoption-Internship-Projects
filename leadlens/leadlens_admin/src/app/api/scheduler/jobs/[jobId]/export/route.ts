import { NextRequest, NextResponse } from 'next/server';
import { getJobById } from '@/lib/schedulerStore';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
    const job = getJobById(jobId);

    if (!job) {
      return NextResponse.json(
        { detail: `Job with ID '${jobId}' not found` },
        { status: 404 }
      );
    }

    const rows: string[] = ['Phone Number,Name,Status,Error'];
    const results = job.results || [];

    for (const r of results) {
      const phone = `"${(r.phone || '').replace(/"/g, '""')}"`;
      const name = `"${(r.name || '').replace(/"/g, '""')}"`;
      const status = `"${(r.status || '').replace(/"/g, '""')}"`;
      const error = `"${(r.error || '').replace(/"/g, '""')}"`;
      rows.push(`${phone},${name},${status},${error}`);
    }

    const csvContent = rows.join('\n');

    return new Response(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="scheduled_job_${jobId}_results.csv"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || 'Failed to export job results' },
      { status: 500 }
    );
  }
}
