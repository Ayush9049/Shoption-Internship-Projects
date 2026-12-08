import { NextRequest, NextResponse } from 'next/server';
import { removeScheduledJob, getJobById } from '@/lib/schedulerStore';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
    const removed = removeScheduledJob(jobId);

    if (!removed) {
      return NextResponse.json(
        { detail: `Job with ID '${jobId}' not found` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: `Job ${jobId} successfully cancelled`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || 'Failed to cancel job' },
      { status: 500 }
    );
  }
}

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

    return NextResponse.json(job);
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || 'Failed to fetch job' },
      { status: 500 }
    );
  }
}
