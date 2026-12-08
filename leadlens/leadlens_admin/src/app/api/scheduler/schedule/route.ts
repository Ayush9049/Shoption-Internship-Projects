import { NextRequest, NextResponse } from 'next/server';
import { addScheduledJob, ScheduledJob } from '@/lib/schedulerStore';

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();

    if (!payload.contacts || !Array.isArray(payload.contacts) || payload.contacts.length === 0) {
      return NextResponse.json(
        { detail: 'No contacts provided in schedule payload' },
        { status: 400 }
      );
    }

    if (!payload.template_name) {
      return NextResponse.json(
        { detail: 'Template name is required' },
        { status: 400 }
      );
    }

    const jobId = `job_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newJob: ScheduledJob = {
      job_id: jobId,
      template_name: payload.template_name,
      language_code: payload.language_code || 'en_US',
      scheduled_at: payload.scheduled_at || new Date().toISOString(),
      contacts_count: payload.contacts.length,
      sender_name: payload.sender_name || 'Admin',
      status: 'scheduled',
      summary: null,
      results: null,
      payload,
    };

    addScheduledJob(newJob);

    return NextResponse.json({
      message: 'Campaign scheduled successfully',
      job_id: jobId,
      scheduled_at: newJob.scheduled_at,
    });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || 'Failed to schedule campaign' },
      { status: 500 }
    );
  }
}
