import { NextResponse } from 'next/server';
import { getStoredJobs } from '@/lib/schedulerStore';

export async function GET() {
  try {
    const jobs = getStoredJobs();
    return NextResponse.json(jobs);
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || 'Failed to fetch scheduled jobs' },
      { status: 500 }
    );
  }
}
