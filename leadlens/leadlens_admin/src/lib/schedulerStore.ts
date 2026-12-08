import fs from 'fs';
import path from 'path';

export interface ScheduledJobSummary {
  total: number;
  success: number;
  failed: number;
}

export interface ScheduledJob {
  job_id: string;
  template_name: string;
  language_code: string;
  scheduled_at: string;
  contacts_count: number;
  sender_name: string;
  status: 'scheduled' | 'sending' | 'completed' | 'failed';
  summary: ScheduledJobSummary | null;
  results: any[] | null;
  error?: string;
  payload?: any;
}

const JOBS_FILE_PATH = path.join(process.cwd(), 'data', 'scheduled_jobs.json');

export function getStoredJobs(): ScheduledJob[] {
  try {
    if (!fs.existsSync(JOBS_FILE_PATH)) {
      return [];
    }
    const raw = fs.readFileSync(JOBS_FILE_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.warn('Failed to read scheduled jobs:', err);
    return [];
  }
}

export function saveStoredJobs(jobs: ScheduledJob[]): void {
  try {
    const dir = path.dirname(JOBS_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(JOBS_FILE_PATH, JSON.stringify(jobs, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save scheduled jobs:', err);
  }
}

export function addScheduledJob(job: ScheduledJob): void {
  const jobs = getStoredJobs();
  jobs.unshift(job);
  saveStoredJobs(jobs);
}

export function removeScheduledJob(jobId: string): boolean {
  const jobs = getStoredJobs();
  const filtered = jobs.filter((j) => j.job_id !== jobId);
  if (filtered.length !== jobs.length) {
    saveStoredJobs(filtered);
    return true;
  }
  return false;
}

export function getJobById(jobId: string): ScheduledJob | undefined {
  const jobs = getStoredJobs();
  return jobs.find((j) => j.job_id === jobId);
}
