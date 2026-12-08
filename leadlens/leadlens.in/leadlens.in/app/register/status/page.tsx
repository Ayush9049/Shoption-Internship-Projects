"use client";

import React, { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import LeadLensLogo from "../../components/shared/LeadLensLogo";
import {
  Building2,
  Search,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  ShieldCheck,
  Calendar,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

interface RegistrationStatusData {
  request_id: number | string;
  org_name: string;
  status: "pending" | "approved" | "rejected" | string;
  created_at?: string;
  rejection_reason?: string | null;
}

function StatusLookupContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id") || "";

  const [inputRequestId, setInputRequestId] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusData, setStatusData] = useState<RegistrationStatusData | null>(null);

  const fetchStatus = async (idToFetch: string) => {
    const cleanId = idToFetch.replace(/^REQ-?/i, "").trim();
    if (!cleanId) {
      setError("Please enter a valid Application / Request ID.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/register/status/${encodeURIComponent(cleanId)}`);
      const data = await res.json();

      if (!res.ok) {
        setStatusData(null);
        setError(data.detail || data.message || "No registration request found with this ID.");
        return;
      }

      setStatusData(data);
    } catch (err: any) {
      console.error("Status lookup error:", err);
      setError("Unable to connect to registration status service. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId) {
      fetchStatus(initialId);
    }
  }, [initialId]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchStatus(inputRequestId);
  };

  const formatDate = (isoString?: string) => {
    if (!isoString) return "Recently submitted";
    try {
      return new Date(isoString).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto">
      {/* Search Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1c2b3c]/80 border border-[#414753]/30 text-[#38bdf8] text-xs font-semibold mb-3">
          <ShieldCheck size={14} />
          <span>ONBOARDING STATUS TRACKER</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Track Organization Application
        </h1>
        <p className="text-slate-400 text-xs sm:text-sm mt-1.5 max-w-md mx-auto">
          Enter your Application ID received during registration to view the real-time status of your workspace review.
        </p>
      </div>

      {/* Input Card */}
      <div className="backdrop-blur-xl bg-[rgba(13,21,34,0.92)] border border-[#1f2e45] rounded-2xl p-5 sm:p-6 shadow-2xl mb-6">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={inputRequestId}
              onChange={(e) => {
                setInputRequestId(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. 1001 or REQ-1001"
              className="w-full bg-[#0a101b] border border-[#1f2e45] focus:border-[#2f80ed] rounded-lg py-2.5 sm:py-3 pl-10 pr-4 text-white text-sm placeholder-slate-500 focus:outline-none transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="py-2.5 sm:py-3 px-5 rounded-lg bg-[#2f80ed] hover:bg-[#2563eb] text-white font-semibold text-xs sm:text-sm shadow-[0_0_12px_rgba(47,128,237,0.35)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Checking...</span>
              </>
            ) : (
              <>
                <span>Check Status</span>
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </form>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg flex items-center gap-2.5 text-xs text-rose-300"
          >
            <AlertCircle size={15} className="text-rose-400 shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}
      </div>

      {/* Result Card */}
      <AnimatePresence mode="wait">
        {statusData && (
          <motion.div
            key={statusData.request_id}
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -8 }}
            transition={{ duration: 0.25 }}
            className="backdrop-blur-xl bg-[rgba(13,21,34,0.92)] border border-[#1f2e45] rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5"
          >
            {/* Top row: Org Name & Status Badge */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#182C4E] pb-4">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  ORGANIZATION
                </span>
                <h3 className="text-lg font-bold text-white flex items-center gap-2 mt-0.5">
                  <Building2 size={18} className="text-[#38bdf8]" />
                  <span>{statusData.org_name || "Client Organization"}</span>
                </h3>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block sm:text-right">
                  STATUS
                </span>
                <div className="mt-1">
                  {statusData.status === "approved" ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.2)]">
                      <CheckCircle2 size={13} className="stroke-[2.5]" />
                      Approved
                    </span>
                  ) : statusData.status === "rejected" ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-rose-500/15 text-rose-400 border border-rose-500/30">
                      <XCircle size={13} className="stroke-[2.5]" />
                      Rejected
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30 shadow-[0_0_10px_rgba(245,158,11,0.2)]">
                      <Clock size={13} className="animate-pulse" />
                      Pending Review
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-[#091322] border border-[#182C4E] p-4 rounded-xl text-xs">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  APPLICATION ID
                </span>
                <span className="font-mono text-sm font-semibold text-[#38bdf8] mt-0.5 block">
                  REQ-{statusData.request_id}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  SUBMITTED ON
                </span>
                <span className="text-slate-300 font-medium mt-0.5 flex items-center gap-1.5">
                  <Calendar size={13} className="text-slate-400" />
                  {formatDate(statusData.created_at)}
                </span>
              </div>
            </div>

            {/* Status Explanatory Box */}
            {statusData.status === "pending" && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200/90 leading-relaxed">
                <span className="font-semibold text-amber-300 block mb-1">Under Compliance Verification</span>
                Your organization details have been received and are currently undergoing verification by the LeadLens compliance team. Once verified, your tenant workspace database will be provisioned automatically.
              </div>
            )}

            {statusData.status === "approved" && (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200/90 leading-relaxed">
                <span className="font-semibold text-emerald-300 block mb-1">Application Approved!</span>
                Your organization registration has been approved and your dedicated workspace has been provisioned. You can proceed to sign in to access your portal.
              </div>
            )}

            {statusData.status === "rejected" && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200/90 leading-relaxed">
                <span className="font-semibold text-rose-300 block mb-1">Application Not Approved</span>
                Reason: {statusData.rejection_reason || "Corporate documentation criteria could not be verified."}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => fetchStatus(String(statusData.request_id))}
                className="py-2.5 px-4 rounded-lg border border-[#1f2e45] bg-[#0a101b] hover:bg-[#121c2e] text-slate-300 hover:text-white font-medium text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw size={13} />
                <span>Refresh Status</span>
              </button>

              {statusData.status === "approved" ? (
                <Link
                  href="/login"
                  className="flex-1 py-2.5 px-4 rounded-lg bg-[#2f80ed] hover:bg-[#2563eb] text-white font-semibold text-xs shadow-[0_0_12px_rgba(47,128,237,0.35)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Proceed to Sign In</span>
                  <ArrowRight size={14} />
                </Link>
              ) : (
                <Link
                  href="/register"
                  className="flex-1 py-2.5 px-4 rounded-lg border border-[#1f2e45] hover:border-slate-500 text-slate-300 hover:text-white font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Submit Another Application</span>
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Back to Home / Register */}
      <div className="text-center mt-6">
        <Link
          href="/register"
          className="inline-flex items-center gap-1.5 text-xs text-[#38bdf8] hover:underline font-medium"
        >
          <ArrowLeft size={13} />
          <span>Back to Registration</span>
        </Link>
      </div>
    </div>
  );
}

export default function RegisterStatusPage() {
  return (
    <div className="min-h-screen w-full relative flex flex-col text-[#F8FAFC] overflow-x-hidden bg-[#050813]">
      {/* Background Atmosphere Image */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none">
        <Image
          src="/New_changes/Registration_page_background.png"
          alt="Registration Background"
          fill
          priority
          quality={100}
          className="object-cover object-center"
          sizes="100vw"
        />
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#050813]/80 via-[#050813]/30 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#050813]/80 via-[#050813]/30 to-transparent pointer-events-none" />
      </div>

      {/* Header */}
      <header className="relative w-full h-16 sm:h-[72px] z-20 flex items-center border-b border-[#414753]/30 bg-[#0d1c2d]/80 backdrop-blur-[9.5px]">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <LeadLensLogo imageClassName="h-7 sm:h-8 w-auto object-contain transition-transform duration-200 group-hover:scale-105" />
          <Link
            href="/register"
            className="text-xs text-slate-300 hover:text-white font-medium flex items-center gap-1 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Registration</span>
          </Link>
        </div>
      </header>

      {/* Content with Suspense for useSearchParams */}
      <main className="flex-1 w-full max-w-[1247px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex items-center justify-center z-10">
        <Suspense
          fallback={
            <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
              <Loader2 size={18} className="animate-spin text-[#38bdf8]" />
              <span className="text-sm">Loading application status tracker...</span>
            </div>
          }
        >
          <StatusLookupContent />
        </Suspense>
      </main>
    </div>
  );
}
