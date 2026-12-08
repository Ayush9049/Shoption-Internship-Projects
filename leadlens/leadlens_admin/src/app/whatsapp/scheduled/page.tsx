'use client';

import React, { useEffect, useState } from 'react';
import { getScheduledJobs, cancelJob, executeScheduledJob, ScheduledJob, formatIndianDateTime } from '@/lib/whatsappApi';
import { StatusBadge } from '@/components/whatsapp/StatusBadge';
import { AppShell } from '@/components/AppShell/AppShell';
import {
  CalendarClock,
  Trash2,
  RefreshCcw,
  Loader2,
  AlertCircle,
  X,
  Users,
  Clock,
  FileText,
  Info,
  Download,
  Play,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function ScheduledJobsPage() {
  const [jobs, setJobs] = useState<ScheduledJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cancellation dialog control states
  const [cancellingJobId, setCancellingJobId] = useState<string | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [executingJobId, setExecutingJobId] = useState<string | null>(null);

  // Detail inspection drawer state
  const [inspectedJob, setInspectedJob] = useState<ScheduledJob | null>(null);

  // Core API loader
  const loadJobs = async (showSpinner = false) => {
    try {
      if (showSpinner) setRefreshing(true);
      setError(null);
      const data = await getScheduledJobs();
      setJobs(data);
    } catch (err: any) {
      setError(err.message || 'Failed to sync with schedule database.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // On mount: load, and trigger 30s auto-refresh
  useEffect(() => {
    loadJobs(false);

    const interval = setInterval(() => {
      loadJobs(true);
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, []);

  // Trigger campaign deletion request
  const handleCancelClick = (jobId: string) => {
    setCancellingJobId(jobId);
  };

  const handleConfirmCancel = async () => {
    if (!cancellingJobId) return;

    setCancelLoading(true);
    try {
      await cancelJob(cancellingJobId);
      toast.success('Campaign broadcast successfully cancelled.');
      setCancellingJobId(null);
      loadJobs(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to cancel scheduled campaign.');
    } finally {
      setCancelLoading(false);
    }
  };

  const handleExecuteClick = async (jobId: string) => {
    if (!confirm('Are you sure you want to execute and broadcast this scheduled campaign immediately?')) {
      return;
    }
    setExecutingJobId(jobId);
    try {
      const res = await executeScheduledJob(jobId);
      toast.success(`Campaign broadcast completed! Sent: ${res.success}, Failed: ${res.failed}`);
      loadJobs(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to execute campaign broadcast.');
    } finally {
      setExecutingJobId(null);
    }
  };

  return (
    <AppShell
      title="Scheduled Campaigns"
      subtitle="Monitor, inspect, and cancel automated WhatsApp message broadcasts."
    >
      <div className="space-y-6">
        {/* Page Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-cyan-400" />
              Campaign Broadcast Queue
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Active and completed automated WhatsApp campaigns. Auto-refreshes every 30 seconds.
            </p>
          </div>

          <button
            onClick={() => loadJobs(true)}
            disabled={refreshing}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-slate-300 font-semibold border border-slate-800 rounded-xl hover:bg-slate-800 hover:text-white text-xs transition-all shrink-0 disabled:opacity-50"
          >
            <RefreshCcw className={`h-3.5 w-3.5 text-cyan-400 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Syncing...' : 'Sync Queue'}
          </button>
        </div>

        {error && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl flex items-start gap-3 backdrop-blur-md">
            <AlertCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-semibold block mb-0.5">Scheduler connection interrupted</span>
              {error}{' '}
              <button
                onClick={() => loadJobs(true)}
                className="underline font-bold text-rose-200 hover:text-white ml-1"
              >
                Re-sync
              </button>
            </div>
          </div>
        )}

        {/* Main Table Content */}
        {loading ? (
          <div className="flex flex-col items-center justify-center min-h-[300px] gap-3">
            <Loader2 className="h-8 w-8 text-cyan-400 animate-spin" />
            <p className="text-sm font-semibold text-slate-400">Syncing active queues...</p>
          </div>
        ) : jobs.length > 0 ? (
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl shadow-xl overflow-hidden backdrop-blur-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 bg-slate-900/50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="px-6 py-4">Job ID</th>
                    <th className="px-6 py-4">Template Layout</th>
                    <th className="px-6 py-4">Recipients</th>
                    <th className="px-6 py-4">Sender</th>
                    <th className="px-6 py-4">Launch Date</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {jobs.map((job) => (
                    <tr key={job.job_id} className="hover:bg-slate-800/30 transition-colors">
                      {/* Job ID truncated */}
                      <td className="px-6 py-4 font-mono text-[10px] text-slate-500">
                        {job.job_id.substring(0, 8)}...
                      </td>

                      {/* Template layout name */}
                      <td className="px-6 py-4 font-semibold text-slate-200 capitalize">
                        {job.template_name.replace(/_/g, ' ')}
                      </td>

                      {/* Audience count */}
                      <td className="px-6 py-4 text-slate-300">
                        <span className="font-bold text-cyan-400">{job.contacts_count}</span> recipients
                      </td>

                      {/* Sender Identity */}
                      <td className="px-6 py-4 text-slate-300 font-medium capitalize">
                        {job.sender_name || 'System'}
                      </td>

                      {/* Scheduled run time */}
                      <td className="px-6 py-4 text-slate-300 font-mono text-[11px]">
                        {formatIndianDateTime(job.scheduled_at)}
                      </td>

                      {/* Status Badge */}
                      <td className="px-6 py-4">
                        <StatusBadge status={job.status} />
                      </td>

                      {/* Actions button list */}
                      <td className="px-6 py-4 text-right space-x-2">
                        {/* Info inspection details button */}
                        {(job.status === 'completed' || job.status === 'failed') && (
                          <button
                            onClick={() => setInspectedJob(job)}
                            className="px-2.5 py-1.5 text-xs font-semibold text-cyan-300 bg-cyan-950/40 rounded-lg border border-cyan-800/50 hover:bg-cyan-900/40 transition-colors cursor-pointer inline-flex items-center gap-1"
                          >
                            <Info className="h-3 w-3 text-cyan-400" />
                            Details
                          </button>
                        )}

                        {/* Launch active scheduled job immediately */}
                        {job.status === 'scheduled' && (
                          <>
                            <button
                              onClick={() => handleExecuteClick(job.job_id)}
                              disabled={executingJobId === job.job_id}
                              className="px-2.5 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/40 rounded-lg border border-emerald-800/50 hover:bg-emerald-900/40 transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                              title="Launch broadcast now"
                            >
                              {executingJobId === job.job_id ? (
                                <Loader2 className="h-3 w-3 animate-spin text-emerald-400" />
                              ) : (
                                <Play className="h-3 w-3 text-emerald-400 fill-emerald-400" />
                              )}
                              <span>Launch Now</span>
                            </button>

                            <button
                              onClick={() => handleCancelClick(job.job_id)}
                              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 border border-transparent hover:border-rose-900/40 rounded-lg transition-colors cursor-pointer inline-flex"
                              title="Cancel Scheduled campaign"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* Empty queue state */
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-12 text-center max-w-sm mx-auto space-y-4 shadow-xl backdrop-blur-md">
            <CalendarClock className="h-12 w-12 text-slate-700 mx-auto" />
            <div>
              <h3 className="font-bold text-slate-200 text-sm">No scheduled campaigns</h3>
              <p className="text-xs text-slate-400 leading-relaxed mt-1">
                There are currently no active or queued scheduled campaigns inside the system.
              </p>
            </div>
          </div>
        )}

        {/* Cancellation Confirmation Dialog */}
        {cancellingJobId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="relative w-full max-w-sm bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-800 space-y-4">
              <div className="flex items-center gap-2.5 text-rose-400">
                <AlertCircle className="h-5 w-5" />
                <h3 className="font-extrabold text-white text-sm">Cancel Scheduled Broadcast</h3>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Are you sure you want to cancel this scheduled campaign? This will remove the trigger from APScheduler and mark the campaign status as cancelled.
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={cancelLoading}
                  onClick={() => setCancellingJobId(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-300 bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-700 hover:text-white transition-colors"
                >
                  Go Back
                </button>
                <button
                  type="button"
                  disabled={cancelLoading}
                  onClick={handleConfirmCancel}
                  className="px-4 py-2 text-xs font-bold text-white bg-linear-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 rounded-xl shadow-lg shadow-rose-900/30 transition-all"
                >
                  {cancelLoading ? 'Cancelling...' : 'Cancel Campaign'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Campaign Details Inspection Modal */}
        {inspectedJob && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="relative w-full max-w-lg bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-800 flex flex-col max-h-[85vh]">
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-cyan-400" />
                  <h3 className="font-extrabold text-white text-base">Campaign Details Report</h3>
                </div>
                <button
                  onClick={() => setInspectedJob(null)}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Modal Content Scroll Area */}
              <div className="flex-1 overflow-y-auto py-4 space-y-4 text-xs text-slate-300 leading-relaxed pr-1 custom-scrollbar">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/60">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block mb-0.5">Campaign Name</span>
                    <span className="font-semibold text-slate-100 capitalize">{inspectedJob.template_name.replace(/_/g, ' ')}</span>
                  </div>
                  <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/60">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block mb-0.5">Sender Identity</span>
                    <span className="font-semibold text-slate-100 capitalize">{inspectedJob.sender_name || 'System'}</span>
                  </div>
                  <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/60">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block mb-0.5">Campaign Status</span>
                    <div className="mt-1"><StatusBadge status={inspectedJob.status} /></div>
                  </div>
                  <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/60">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block mb-0.5">Target Size</span>
                    <span className="font-semibold text-cyan-400">{inspectedJob.contacts_count} recipients</span>
                  </div>
                  <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/60 col-span-2">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block mb-0.5">Scheduled Launch</span>
                    <span className="font-mono text-cyan-300 font-semibold">
                      {formatIndianDateTime(inspectedJob.scheduled_at)}
                    </span>
                  </div>
                </div>

                {/* Show error logs if failed */}
                {inspectedJob.status === 'failed' && inspectedJob.error && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl">
                    <span className="font-bold text-[10px] block mb-1 uppercase tracking-wider text-rose-400">Execution Error details:</span>
                    <p className="font-mono text-[10px] whitespace-pre-wrap">{inspectedJob.error}</p>
                  </div>
                )}

                {/* Show send result list if completed */}
                {inspectedJob.status === 'completed' && inspectedJob.summary && (
                  <div className="space-y-3">
                    <div className="p-3 bg-cyan-950/30 border border-cyan-800/40 text-cyan-300 rounded-xl flex justify-around text-center">
                      <div>
                        <span className="text-[10px] font-bold block uppercase text-emerald-400">Delivered</span>
                        <span className="text-xl font-extrabold text-emerald-300">{inspectedJob.summary.success}</span>
                      </div>
                      <div className="border-l border-cyan-900/60 w-px" />
                      <div>
                        <span className="text-[10px] font-bold block uppercase text-rose-400">Failed</span>
                        <span className="text-xl font-extrabold text-rose-300">{inspectedJob.summary.failed}</span>
                      </div>
                    </div>

                    {inspectedJob.results && inspectedJob.results.length > 0 && (
                      <div className="border border-slate-800 rounded-xl overflow-hidden">
                        <div className="bg-slate-950/80 px-4 py-2 border-b border-slate-800 font-bold text-slate-400 text-[10px] uppercase tracking-wider">
                          Per-Contact Delivery Audit Log
                        </div>
                        <div className="max-h-[180px] overflow-y-auto divide-y divide-slate-800/60">
                          {inspectedJob.results.map((r: any, idx: number) => (
                            <div key={idx} className="px-4 py-2.5 flex items-center justify-between text-xs hover:bg-slate-800/30">
                              <div>
                                <span className="font-bold text-slate-200 capitalize">{r.name}</span>
                                <span className="font-mono text-slate-500 text-[10px] block mt-0.5">{r.phone}</span>
                              </div>
                              <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${
                                r.status === 'read' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' :
                                r.status === 'delivered' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' :
                                r.status === 'sent' || r.status === 'success' || r.status === 'pending' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' :
                                'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                              }`}>
                                {r.status === 'read' ? 'Read' :
                                 r.status === 'delivered' ? 'Delivered' :
                                 r.status === 'sent' || r.status === 'success' ? 'Sent' :
                                 r.status === 'pending' ? 'Pending' :
                                 'Failed'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    window.open(`/api/scheduler/jobs/${inspectedJob.job_id}/export`, '_blank');
                  }}
                  className="px-4 py-2 text-xs font-bold text-white bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-lg shadow-blue-900/30"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Excel Report
                </button>
                
                <button
                  type="button"
                  onClick={() => setInspectedJob(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-300 bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-700 hover:text-white transition-colors cursor-pointer"
                >
                  Close Report
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
