'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  Check,
  Building2,
  Calendar,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Mail,
  User,
  AtSign,
  Pencil,
  FileText,
  ChevronDown,
  IdCard,
  Lock,
  Sparkles,
  MapPin,
  Globe,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { CompanyRegistration } from '../types/registration';

interface ApproveConfirmationModalProps {
  isOpen: boolean;
  registration: CompanyRegistration | null;
  onClose: () => void;
  onConfirm: (targetEmail?: string) => Promise<boolean | void> | boolean | void;
  onNavigateToOrganizations?: () => void;
  isSubmitting?: boolean;
}

export const ApproveConfirmationModal: React.FC<ApproveConfirmationModalProps> = ({
  isOpen,
  registration,
  onClose,
  onConfirm,
  onNavigateToOrganizations,
  isSubmitting = false,
}) => {
  // Step 1: 'confirm' ("Approve Organization?")
  // Step 2: 'credentials' ("Send Login Credentials")
  // Step 3: 'success' ("Organization Approved!")
  const [step, setStep] = useState<'confirm' | 'credentials' | 'success'>('confirm');

  // Targeted email state for sending credentials in Step 2
  const [email, setEmail] = useState<string>('');

  // Static preview dropdown toggle (collapsed by default to prevent vertical viewport overflow)
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);

  // Sync state whenever modal opens or active registration changes
  useEffect(() => {
    if (registration) {
      setStep('confirm');
      const initialEmail =
        registration.businessEmail || (registration as any).email || 'priya.sharma@growmore.in';
      setEmail(initialEmail);
      setIsPreviewOpen(false);
    }
  }, [registration, isOpen]);

  if (!isOpen || !registration) return null;

  // Format registration date matching "08 Oct 2026 • 10:24 AM"
  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '08 Oct 2026 • 10:24 AM';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;

      const day = date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const time = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      return `${day} • ${time}`;
    } catch {
      return dateStr;
    }
  };

  const formattedDateStr = formatDate(registration.registeredAt);

  // Trigger Send Credentials API call and proceed to Step 3 ("Organization Approved!") on success
  const handleSendCredentials = async () => {
    try {
      const res = await onConfirm(email);
      if (res !== false) {
        setStep('success');
      }
    } catch (_err) {
      // stay on step 2 if error occurred
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
      {/* Click outside backdrop handler */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Modal Dialog Box with responsive max-height and scrollbar bounds */}
      <div className="bg-[#0D1527] border border-slate-800/90 rounded-2xl w-full max-w-2xl sm:max-w-3xl p-5 sm:p-6 shadow-2xl relative z-10 space-y-4 max-h-[92vh] overflow-y-auto custom-scrollbar">
        {step === 'confirm' ? (
          /* ==================== STEP 1: APPROVE ORGANIZATION ==================== */
          <>
            {/* Header Row: Icon, Title, and Close Button */}
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-3.5">
                <div className="w-11 h-11 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Approve Organization?</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Review complete registration details before approving and issuing credentials.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
                title="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Description Text */}
            <p className="text-slate-300 text-sm leading-relaxed">
              You&apos;re about to approve <span className="font-semibold text-white">{registration.companyName}</span>. This will activate their LeadLens organization account and send login credentials to the primary contact.
            </p>

            {/* Hero Company Banner */}
            <div className="bg-[#131D31] border border-slate-800/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center space-x-3.5 min-w-0 flex-1">
                <div className="w-12 h-12 rounded-xl bg-[#1E293B]/90 border border-slate-700/60 flex items-center justify-center text-blue-400 shrink-0">
                  <Building2 className="w-6 h-6 text-blue-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-bold text-white text-base sm:text-lg leading-snug break-words">
                      {registration.companyName}
                    </h4>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      Pending Approval
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-medium mt-0.5">
                    {registration.businessType || (registration as any).business_type || (registration as any).industry || 'Private Limited Company'} &bull;{' '}
                    <span className="text-slate-300">{registration.industry || 'Technology'}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2 bg-[#0B1220] border border-slate-800/90 px-3 py-2 rounded-xl shrink-0 self-start sm:self-center">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-xs text-slate-300 font-medium whitespace-nowrap">
                  Registered on {formattedDateStr}
                </span>
              </div>
            </div>

            {/* Comprehensive Registration Info Grid (4 sections) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              {/* Card 1: Organization & Business Profile */}
              <div className="bg-[#10192C] border border-slate-800/80 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center space-x-2 text-slate-200 font-semibold border-b border-slate-800/70 pb-2">
                  <Building2 className="w-4 h-4 text-blue-400" />
                  <span>Organization Profile</span>
                </div>
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Legal Name</span>
                    <span className="font-medium text-slate-200 text-right truncate max-w-[180px]">
                      {registration.legalName || (registration as any).legal_name || registration.companyName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Business Type</span>
                    <span className="font-medium text-slate-200 text-right">
                      {registration.businessType || (registration as any).business_type || 'Private Limited Company'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Industry</span>
                    <span className="font-medium text-slate-200 text-right">
                      {registration.industry || 'Technology'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Website</span>
                    {registration.companyWebsite || (registration as any).website ? (
                      <a
                        href={
                          (registration.companyWebsite || (registration as any).website).startsWith('http')
                            ? registration.companyWebsite || (registration as any).website
                            : `https://${registration.companyWebsite || (registration as any).website}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-400 hover:underline font-mono truncate max-w-[180px]"
                      >
                        {(registration.companyWebsite || (registration as any).website).replace(/^https?:\/\//, '')}
                      </a>
                    ) : (
                      <span className="text-slate-500 italic">Not provided</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 2: Primary Contact Person */}
              <div className="bg-[#10192C] border border-slate-800/80 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center space-x-2 text-slate-200 font-semibold border-b border-slate-800/70 pb-2">
                  <User className="w-4 h-4 text-emerald-400" />
                  <span>Primary Contact Person</span>
                </div>
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Full Name</span>
                    <span className="font-medium text-slate-200 text-right truncate max-w-[180px]">
                      {registration.contactPerson || (registration as any).contact_name || (registration as any).fullName || 'Authorized Admin'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Designation</span>
                    <span className="font-medium text-slate-200 text-right">
                      {registration.jobTitle || (registration as any).job_title || (registration as any).designation || 'Super Admin'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Email Address</span>
                    <span className="font-mono text-blue-300 text-right truncate max-w-[180px]">
                      {registration.businessEmail || (registration as any).email || (registration as any).contact_email || 'N/A'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Phone Number</span>
                    <span className="font-mono text-slate-200 text-right">
                      {registration.phone || (registration as any).contact_phone || 'Not provided'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 3: Tax & Identification */}
              <div className="bg-[#10192C] border border-slate-800/80 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center space-x-2 text-slate-200 font-semibold border-b border-slate-800/70 pb-2">
                  <FileText className="w-4 h-4 text-purple-400" />
                  <span>Tax &amp; Identification</span>
                </div>
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">GST Number</span>
                    <span className="font-mono text-slate-200">
                      {registration.gstin || (registration as any).gst_number || 'Not provided'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">PAN Number</span>
                    <span className="font-mono text-slate-200">
                      {registration.pan ||
                        (registration as any).pan ||
                        ((registration.gstin || (registration as any).gst_number)?.length >= 12
                          ? (registration.gstin || (registration as any).gst_number).slice(2, 12)
                          : 'Not provided')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">CIN / Reg No</span>
                    <span className="font-mono text-slate-200">
                      {registration.companyRegNo || (registration as any).cin || 'Not provided'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 4: Registered Office Address */}
              <div className="bg-[#10192C] border border-slate-800/80 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center space-x-2 text-slate-200 font-semibold border-b border-slate-800/70 pb-2">
                  <MapPin className="w-4 h-4 text-amber-400" />
                  <span>Registered Address</span>
                </div>
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-slate-400 shrink-0">Street</span>
                    <span className="font-medium text-slate-200 text-right truncate max-w-[200px]">
                      {[
                        registration.addressLine1 || (registration as any).address_line_1,
                        registration.addressLine2 || (registration as any).address_line_2,
                      ]
                        .filter(Boolean)
                        .join(', ') || 'Not provided'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">City &amp; State</span>
                    <span className="font-medium text-slate-200 text-right">
                      {[registration.city, registration.state].filter(Boolean).join(', ') || 'Not provided'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Postal Code / Country</span>
                    <span className="font-medium text-slate-200 text-right">
                      {[registration.pincode, registration.country || (registration as any).country || 'India']
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Optional Plan / Subscription Banner if present */}
            {((registration as any).plans || (registration as any).plan_name || registration.notes) && (
              <div className="bg-[#0B1527] border border-blue-900/40 rounded-xl p-3 sm:p-3.5 flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2.5">
                  <div className="w-7 h-7 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-slate-400">Plan Requested: </span>
                    <span className="text-white font-bold">
                      {(registration as any).plans || (registration as any).plan_name || registration.notes}
                    </span>
                  </div>
                </div>
                <span className="text-[11px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                  Ready for Activation
                </span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-[#1E293B] border border-slate-700/60 text-slate-300 hover:bg-slate-800 hover:text-white font-semibold text-sm transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => setStep('credentials')}
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white font-semibold text-sm flex items-center space-x-2 shadow-lg shadow-blue-600/30 hover:shadow-blue-600/50 transition-all cursor-pointer disabled:opacity-50"
              >
                <span>Continue &amp; Send Credentials</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </button>
            </div>
          </>
        ) : step === 'credentials' ? (
          /* ==================== STEP 2: SEND LOGIN CREDENTIALS ==================== */
          <>
            {/* Header Row: Mail Icon, Title, Subtitle, and Close Button */}
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-3.5">
                <div className="w-11 h-11 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
                  <Mail className="w-6 h-6 text-blue-400" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-white tracking-tight">Send Login Credentials</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Login credentials will be sent to the primary contact of{' '}
                    <strong className="text-white font-semibold">{registration.companyName}</strong>.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
                title="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Primary Contact Details & Email Input Box */}
            <div className="bg-[#131D31] border border-slate-800/80 rounded-xl p-4 sm:p-4.5 space-y-3">
              {/* Contact Person Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#1E293B] border border-slate-700/60 flex items-center justify-center text-slate-300 shrink-0">
                    <User className="w-5 h-5 text-slate-300" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-white text-base leading-snug truncate">
                      {registration.contactPerson || (registration as any).fullName || 'Priya Sharma'}
                    </h4>
                    <p className="text-xs text-slate-400 font-medium">
                      {(registration as any).designation || (registration as any).jobTitle || 'Founder & Managing Director'}
                    </p>
                  </div>
                </div>

                <span className="bg-[#1E293B]/80 border border-slate-700/60 text-slate-400 text-xs px-2.5 py-1 rounded-lg font-medium shrink-0">
                  Primary Contact
                </span>
              </div>

              {/* Email Address Input */}
              <div>
                <label className="block text-[11px] text-slate-400 font-medium mb-1">
                  Email Address for Credentials
                </label>
                <div className="relative bg-[#0B1220] border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center space-x-2.5 focus-within:border-blue-500/60 transition-colors">
                  <AtSign className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-transparent text-white text-xs sm:text-sm font-medium w-full focus:outline-none"
                    placeholder="priya.sharma@growmore.in"
                  />
                  <Pencil className="w-4 h-4 text-slate-400 shrink-0 hover:text-slate-200 cursor-pointer" />
                </div>
              </div>

              {/* Sub-info Row: Org ID & Role */}
              <div className="flex items-center justify-between pt-1 text-xs text-slate-400 font-medium">
                <div className="flex items-center space-x-2">
                  <IdCard className="w-4 h-4 text-slate-400" />
                  <span>Org ID: #ORG-{registration.id || '92841'}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Lock className="w-4 h-4 text-slate-400" />
                  <span>Role: Organization Admin</span>
                </div>
              </div>
            </div>

            {/* Static Preview Email Template Section */}
            <div className="bg-[#131D31] border border-slate-800/80 rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setIsPreviewOpen(!isPreviewOpen)}
                className="w-full p-3.5 px-4 flex items-center justify-between text-left hover:bg-slate-800/40 transition-colors cursor-pointer"
              >
                <div className="flex items-center space-x-3">
                  <FileText className="w-4 h-4 text-blue-400 shrink-0" />
                  <span className="text-xs sm:text-sm font-semibold text-slate-200">Preview Email Template</span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                    isPreviewOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isPreviewOpen && (
                <div className="p-4 border-t border-slate-800/80 bg-[#0B1220] text-xs space-y-3 font-sans">
                  <div className="flex items-center justify-between text-slate-400 border-b border-slate-800/80 pb-2">
                    <div>
                      <span className="font-semibold text-slate-300">Subject:</span> Welcome to LeadLens - Your Organization Login Credentials
                    </div>
                    <span className="text-[10px] bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded border border-blue-500/20 font-mono font-bold shrink-0">
                      STATIC PREVIEW
                    </span>
                  </div>
                  <div className="text-slate-300 leading-relaxed space-y-2">
                    <p>
                      Dear <strong className="text-white">{registration.contactPerson || (registration as any).fullName || 'Priya Sharma'}</strong>,
                    </p>
                    <p>
                      We are pleased to inform you that your organization account for{' '}
                      <strong className="text-white">{registration.companyName}</strong> has been provisioned and approved on the LeadLens Platform.
                    </p>
                    <div className="bg-[#131D31] border border-slate-800 rounded-xl p-3.5 space-y-1.5 font-mono text-[11px] text-slate-300">
                      <div>
                        <span className="text-slate-400">Portal Link:</span>{' '}
                        <span className="text-blue-400 underline">https://app.leadlens.in/login</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Target Email:</span>{' '}
                        <span className="text-slate-200 font-bold">{email || 'priya.sharma@growmore.in'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Org ID:</span>{' '}
                        <span className="text-slate-200">#ORG-{registration.id || '92841'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Assigned Role:</span>{' '}
                        <span className="text-slate-200">Organization Admin</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Temp Access Code:</span>{' '}
                        <span className="text-emerald-400 font-bold">•••••••••••• (Encrypted Invite Link)</span>
                      </div>
                    </div>
                    <p className="text-slate-400 text-[11px]">
                      * Note: Clicking "Send Credentials" below sends this official onboard invitation email to {email || 'the primary contact'}.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep('confirm')}
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-[#1E293B] border border-slate-700/60 text-slate-300 hover:bg-slate-800 hover:text-white font-semibold text-sm flex items-center space-x-2 transition-all cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft className="w-4 h-4 mr-1" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={handleSendCredentials}
                disabled={isSubmitting || !email.trim()}
                className="px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white font-semibold text-sm flex items-center space-x-2 shadow-lg shadow-blue-600/30 hover:shadow-blue-600/50 transition-all cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending Credentials...</span>
                  </>
                ) : (
                  <>
                    <span>Send Credentials</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          /* ==================== STEP 3: ORGANIZATION APPROVED SUCCESS ==================== */
          <div className="text-center space-y-5 py-2">
            {/* Top Close Button */}
            <div className="flex justify-end -mt-2 -mr-2">
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-white p-2 rounded-xl bg-[#182236]/80 border border-slate-700/50 transition-colors cursor-pointer"
                title="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Celebration Green Check Badge & Sparkles Graphic */}
            <div className="relative w-24 h-24 mx-auto flex items-center justify-center -mt-6">
              <div className="w-20 h-20 rounded-full bg-emerald-600/20 border-2 border-emerald-500/50 flex items-center justify-center text-emerald-400 shadow-xl shadow-emerald-500/20 animate-in zoom-in-50 duration-300">
                <Check className="w-10 h-10 text-emerald-400 stroke-[3]" />
              </div>

              {/* Decorative Sparkles */}
              <Sparkles className="w-5 h-5 text-emerald-400 absolute top-0 left-2 animate-pulse" />
              <Sparkles className="w-4 h-4 text-blue-400 absolute bottom-1 left-3" />
              <Sparkles className="w-4 h-4 text-indigo-300 absolute bottom-3 right-3" />
              <Sparkles className="w-3.5 h-3.5 text-emerald-300 absolute top-1 right-3" />
            </div>

            {/* Title & Message matching screenshot */}
            <div className="space-y-2">
              <h3 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Organization Approved!</h3>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-md mx-auto">
                <strong className="text-white font-semibold">{registration.companyName}</strong> has been approved successfully.
                <br />
                Login credentials have been sent to
                <br />
                <a
                  href={`mailto:${email || registration.businessEmail}`}
                  className="text-blue-400 underline font-medium hover:text-blue-300 cursor-pointer"
                >
                  {email || registration.businessEmail || 'priya.sharma@growmore.in'}
                </a>.
              </p>
            </div>

            {/* Organization Info Box with Green Approved Pill */}
            <div className="bg-[#131D31] border border-slate-800/80 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 text-left">
              <div className="flex items-center space-x-3.5 min-w-0 flex-1">
                <div className="w-12 h-12 rounded-xl bg-[#1E293B] border border-slate-700/60 flex items-center justify-center text-blue-400 shrink-0">
                  <Building2 className="w-6 h-6 text-blue-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-white text-base sm:text-lg leading-snug break-words">
                    {registration.companyName}
                  </h4>
                  <p className="text-xs text-slate-400 font-medium mt-0.5">
                    {registration.businessType || (registration as any).industry || 'Private Limited Company'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end shrink-0 space-y-1.5">
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#092B1B] text-[#10B981] border border-emerald-900/60">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                  <span>Approved</span>
                </span>
                <span className="text-[11px] text-slate-400 font-medium">
                  {formattedDateStr}
                </span>
              </div>
            </div>

            {/* Footer Action Buttons */}
            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 px-4 rounded-xl bg-[#1E293B] border border-slate-700/60 text-slate-200 hover:bg-slate-800 font-semibold text-sm transition-all cursor-pointer"
              >
                View in List
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onNavigateToOrganizations) onNavigateToOrganizations();
                  onClose();
                }}
                className="flex-1 py-3 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white font-semibold text-sm flex items-center justify-center space-x-2 shadow-lg shadow-blue-600/30 hover:shadow-blue-600/50 transition-all cursor-pointer"
              >
                <span>View Organization</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
