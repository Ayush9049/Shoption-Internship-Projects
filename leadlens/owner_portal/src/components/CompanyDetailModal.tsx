'use client';

import React, { useState } from 'react';
import { CompanyRegistration, RegistrationStatus } from '@/types/registration';
import {
  ArrowLeft,
  Building2,
  User,
  Mail,
  Phone,
  Globe,
  FileText,
  Calendar,
  Check,
  X,
  Copy,
  MapPin,
  CheckIcon,
  XIcon,
  XCircle,
  Sparkles,
} from 'lucide-react';

interface CompanyDetailModalProps {
  registration: CompanyRegistration | null;
  onClose: () => void;
  onUpdateStatus: (id: string, status: RegistrationStatus, notes?: string) => void;
  copiedId: string | null;
  onCopyText: (text: string, id: string) => void;
}

export const CompanyDetailModal: React.FC<CompanyDetailModalProps> = ({
  registration,
  onClose,
  onUpdateStatus,
  copiedId,
  onCopyText,
}) => {
  const [notes, setNotes] = useState(registration?.notes || '');
  const [status, setStatus] = useState<RegistrationStatus>(registration?.status || 'New');

  if (!registration) return null;

  const handleApprove = () => {
    setStatus('Approved');
    onUpdateStatus(registration.id, 'Approved', notes);
  };

  const handleReject = () => {
    setStatus('Rejected');
    onUpdateStatus(registration.id, 'Rejected', notes);
  };

  const statusLower = (status || '').toLowerCase();
  const isApproved = statusLower === 'approved';
  const isRejected = statusLower === 'rejected';
  const isPending = !isApproved && !isRejected;

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return {
        formatted: date.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        time: date.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        }),
      };
    } catch {
      return { formatted: isoString, time: '' };
    }
  };

  const { formatted: regDateFormatted, time: regTimeFormatted } = formatDate(registration.registeredAt);

  // Address assembly helper
  const addressLines = [
    registration.addressLine1 || '123 Business Park, 4th Floor',
    registration.addressLine2 || 'BKC, Bandra East',
    [registration.city || 'Mumbai', registration.state || 'Maharashtra', registration.pincode ? `- ${registration.pincode}` : '- 400051'].filter(Boolean).join(', '),
    registration.country || 'India',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/85 backdrop-blur-md animate-fadeIn overflow-y-auto">
      <div
        className="bg-[#070C18] border border-slate-800/90 rounded-3xl shadow-2xl max-w-5xl w-full max-h-[92vh] overflow-y-auto relative text-slate-100 flex flex-col p-6 sm:p-8 space-y-6 font-sans selection:bg-blue-600 selection:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Back Link & Header Row matching screenshot */}
        <div className="space-y-4">
          <button
            onClick={onClose}
            className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Registrations</span>
          </button>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight font-sans">
                Registration Details
              </h1>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                Review complete information before approving or rejecting.
              </p>
            </div>

            {/* Top Right Action Header Buttons & Status Pill */}
            <div className="flex items-center space-x-2.5">
              {isPending ? (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#281A08] text-[#F59E0B] border border-amber-900/60 whitespace-nowrap flex-nowrap shrink-0">
                  <span className="h-2 w-2 rounded-full bg-[#F59E0B] shrink-0" />
                  <span className="whitespace-nowrap">Pending Review</span>
                </span>
              ) : isApproved ? (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#092B1B] text-[#10B981] border border-emerald-900/60 whitespace-nowrap flex-nowrap shrink-0">
                  <CheckIcon className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                  <span className="whitespace-nowrap">Approved</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#360E18] text-[#F43F5E] border border-rose-900/60 whitespace-nowrap flex-nowrap shrink-0">
                  <XIcon className="w-3.5 h-3.5 text-[#F43F5E] shrink-0" />
                  <span className="whitespace-nowrap">Rejected</span>
                </span>
              )}

              {/* Don't Allow Button */}
              <button
                type="button"
                disabled={isApproved}
                onClick={handleReject}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all flex items-center space-x-1.5 cursor-pointer ${
                  isApproved
                    ? 'opacity-30 cursor-not-allowed bg-slate-950 text-slate-600 border-slate-900'
                    : isRejected
                    ? 'bg-[#360E18] text-[#F43F5E] border-rose-900/60 shadow-md shadow-rose-950/50'
                    : 'bg-[#360E18] hover:bg-rose-950 text-[#F43F5E] border-rose-900/60'
                }`}
                title="Don't allow user / Reject registration"
              >
                <XIcon className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Don&apos;t Allow</span>
              </button>

              {/* Allow User Button */}
              <button
                type="button"
                onClick={handleApprove}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer shadow-md ${
                  isApproved
                    ? 'bg-emerald-700 text-white shadow-emerald-900/40'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/30'
                }`}
                title="Allow user / Verify organization and unlock plan assignment"
              >
                <CheckIcon className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Allow User</span>
              </button>
            </div>
          </div>
        </div>

        {/* Hero Banner Card matching screenshot */}
        <div className="bg-[#0B1324] border border-slate-800/90 rounded-2xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="p-3 rounded-xl bg-[#0E2442] border border-blue-900/50 text-[#38BDF8] shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center space-x-2">
                <h2 className="text-xl font-bold text-white font-sans">{registration.companyName}</h2>
                {registration.isNewNotification && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#382607] text-[#F59E0B] border border-amber-900/60 text-[9px] font-extrabold uppercase">
                    NEW
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-medium">
                {registration.businessType || registration.companySize || 'Private Limited Company'} &nbsp;|&nbsp;{' '}
                <span className="text-slate-300">{registration.industry || 'Technology'}</span>
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-400 font-mono sm:text-right">
            <span>Registered on </span>
            <strong className="text-slate-200 font-semibold">
              {regDateFormatted} &bull; {regTimeFormatted}
            </strong>
          </div>
        </div>

        {/* Rejection Alert Banner */}
        {(isRejected || registration.rejection_reason || registration.rejectionReason) && (
          <div className="bg-rose-950/40 border border-rose-900/80 rounded-2xl p-4 shadow-xl flex items-start space-x-3.5">
            <div className="p-2.5 rounded-xl bg-rose-900/30 border border-rose-800/60 text-rose-400 shrink-0">
              <XCircle className="w-5 h-5 text-rose-400" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-rose-300">Organization Verification Declined</span>
                {registration.rejected_at && (
                  <span className="text-[10px] text-slate-400">
                    &bull; {new Date(registration.rejected_at).toLocaleString()}
                  </span>
                )}
              </div>
              <p className="text-xs text-rose-200 leading-relaxed">
                <strong>Reason:</strong>{' '}
                {registration.rejection_reason || registration.rejectionReason || registration.notes || 'Verification declined by platform owner.'}
              </p>
            </div>
          </div>
        )}

        {/* Main Content Grid (Left 3 Cards & Right 2 Cards matching screenshot) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* LEFT COLUMN */}
          <div className="space-y-5">
            {/* Card 1: Organization Information */}
            <div className="bg-[#0B1324] border border-slate-800/90 rounded-2xl p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
                <div className="flex items-center space-x-2 text-xs font-bold text-white">
                  <Building2 className="w-4 h-4 text-[#38BDF8]" />
                  <span>Organization Information</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onCopyText(
                      `Company: ${registration.companyName}\nType: ${registration.businessType || registration.companySize}\nIndustry: ${registration.industry}`,
                      'copy_org'
                    )
                  }
                  className="text-slate-500 hover:text-slate-300 p-1"
                  title="Copy Section"
                >
                  {copiedId === 'copy_org' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Company Name</span>
                  <span className="font-bold text-white">{registration.companyName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Business Type</span>
                  <span className="font-medium text-slate-200">{registration.businessType || registration.companySize || 'Private Limited Company'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Industry</span>
                  <span className="font-medium text-slate-200">{registration.industry || 'Technology'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Official Website</span>
                  {registration.companyWebsite ? (
                    <a
                      href={registration.companyWebsite.startsWith('http') ? registration.companyWebsite : `https://${registration.companyWebsite}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-400 hover:underline font-mono"
                    >
                      {registration.companyWebsite}
                    </a>
                  ) : (
                    <span className="text-slate-500 italic font-mono">Not provided</span>
                  )}
                </div>
              </div>
            </div>

            {/* Card 2: Tax & Registration Details */}
            <div className="bg-[#0B1324] border border-slate-800/90 rounded-2xl p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
                <div className="flex items-center space-x-2 text-xs font-bold text-white">
                  <FileText className="w-4 h-4 text-[#38BDF8]" />
                  <span>Tax & Registration Details</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onCopyText(
                      `GSTIN: ${registration.gstin}\nPAN: ${registration.pan}\nCIN: ${registration.companyRegNo}`,
                      'copy_tax'
                    )
                  }
                  className="text-slate-500 hover:text-slate-300 p-1"
                  title="Copy Section"
                >
                  {copiedId === 'copy_tax' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className="space-y-2.5 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-sans">GSTIN</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-slate-200 font-semibold">{registration.gstin || '24AAACC1206D1ZM'}</span>
                    <button
                      onClick={() => onCopyText(registration.gstin || '24AAACC1206D1ZM', 'gstin')}
                      className="text-slate-500 hover:text-slate-300 p-0.5"
                    >
                      {copiedId === 'gstin' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-sans">PAN</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-slate-200 font-semibold">{registration.pan || 'AAACC1206D'}</span>
                    <button
                      onClick={() => onCopyText(registration.pan || 'AAACC1206D', 'pan')}
                      className="text-slate-500 hover:text-slate-300 p-0.5"
                    >
                      {copiedId === 'pan' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-sans">CIN / LLPIN</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-slate-200 font-semibold">{registration.companyRegNo || 'U12345MH2020PTC123456'}</span>
                    <button
                      onClick={() => onCopyText(registration.companyRegNo || 'U12345MH2020PTC123456', 'cin')}
                      className="text-slate-500 hover:text-slate-300 p-0.5"
                    >
                      {copiedId === 'cin' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 3: Registration Information */}
            <div className="bg-[#0B1324] border border-slate-800/90 rounded-2xl p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
                <div className="flex items-center space-x-2 text-xs font-bold text-white">
                  <Calendar className="w-4 h-4 text-[#38BDF8]" />
                  <span>Registration Information</span>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Registration ID</span>
                  <div className="flex items-center space-x-1.5 font-mono">
                    <span className="text-slate-200 font-bold">{registration.id || 'REG-000142'}</span>
                    <button
                      onClick={() => onCopyText(String(registration.id || 'REG-000142'), 'reg_id')}
                      className="text-slate-500 hover:text-slate-300 p-0.5"
                    >
                      {copiedId === 'reg_id' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Registered On</span>
                  <span className="text-slate-200 font-mono font-semibold">
                    {regDateFormatted} &bull; {regTimeFormatted}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Current Status</span>
                  {isPending ? (
                    <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#281A08] text-[#F59E0B] border border-amber-900/60 whitespace-nowrap flex-nowrap shrink-0">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B] shrink-0" />
                      <span className="whitespace-nowrap">Pending Review</span>
                    </span>
                  ) : isApproved ? (
                    <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#092B1B] text-[#10B981] border border-emerald-900/60 whitespace-nowrap flex-nowrap shrink-0">
                      <CheckIcon className="w-3 h-3 text-[#10B981] shrink-0" />
                      <span className="whitespace-nowrap">Approved</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#360E18] text-[#F43F5E] border border-rose-900/60 whitespace-nowrap flex-nowrap shrink-0">
                      <XIcon className="w-3 h-3 text-[#F43F5E] shrink-0" />
                      <span className="whitespace-nowrap">Rejected</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          <div className="space-y-5">
            {/* Card 1: Primary Contact */}
            <div className="bg-[#0B1324] border border-slate-800/90 rounded-2xl p-5 space-y-4 shadow-xl flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center space-x-2 text-xs font-bold text-white border-b border-slate-800/70 pb-3">
                  <User className="w-4 h-4 text-[#38BDF8]" />
                  <span>Primary Contact</span>
                </div>

                <div className="flex items-center space-x-3 bg-[#070D1A] p-3 rounded-xl border border-slate-800/60">
                  <div className="p-2 rounded-full bg-[#0E2442] text-[#38BDF8]">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-white text-xs">{registration.contactPerson}</span>
                    <span className="text-[11px] text-slate-400 font-medium ml-1.5">({registration.jobTitle || 'Representative'})</span>
                  </div>
                </div>

                <div className="space-y-2 text-xs font-mono">
                  <div className="flex items-center justify-between bg-[#070D1A] p-2.5 rounded-xl border border-slate-800/60">
                    <div className="flex items-center space-x-2 text-slate-300 truncate">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{registration.businessEmail}</span>
                    </div>
                    <button
                      onClick={() => onCopyText(registration.businessEmail, 'email')}
                      className="text-slate-500 hover:text-slate-300 p-0.5 shrink-0"
                    >
                      {copiedId === 'email' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>

                  <div className="flex items-center justify-between bg-[#070D1A] p-2.5 rounded-xl border border-slate-800/60">
                    <div className="flex items-center space-x-2 text-slate-300">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{registration.phone}</span>
                    </div>
                    <button
                      onClick={() => onCopyText(registration.phone, 'phone')}
                      className="text-slate-500 hover:text-slate-300 p-0.5 shrink-0"
                    >
                      {copiedId === 'phone' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Buttons Row matching screenshot */}
              <div className="flex items-center space-x-3 pt-2">
                <a
                  href={`mailto:${registration.businessEmail}`}
                  className="bg-[#0E2442] hover:bg-[#14325C] border border-blue-900/50 text-[#38BDF8] text-xs font-semibold py-2 px-4 rounded-xl flex-1 flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </a>

                <a
                  href={`tel:${registration.phone}`}
                  className="bg-[#0E2442] hover:bg-[#14325C] border border-blue-900/50 text-[#38BDF8] text-xs font-semibold py-2 px-4 rounded-xl flex-1 flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call</span>
                </a>
              </div>
            </div>

            {/* Card 2: Registered Address */}
            <div className="bg-[#0B1324] border border-slate-800/90 rounded-2xl p-5 space-y-3 shadow-xl">
              <div className="flex items-center space-x-2 text-xs font-bold text-white border-b border-slate-800/70 pb-3">
                <MapPin className="w-4 h-4 text-[#38BDF8]" />
                <span>Registered Address</span>
              </div>

              <div className="text-xs text-slate-300 leading-relaxed font-sans space-y-0.5">
                {addressLines.map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Internal Notes Card matching screenshot */}
        <div className="bg-[#0B1324] border border-slate-800/90 rounded-2xl p-5 space-y-3 shadow-xl">
          <div className="flex items-center space-x-2 text-xs font-bold text-white border-b border-slate-800/70 pb-3">
            <FileText className="w-4 h-4 text-[#38BDF8]" />
            <span>Internal Notes</span>
          </div>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add verification notes, call outcome details, or follow-up tasks..."
            rows={3}
            className="w-full bg-[#070D1A] border border-slate-800/80 focus:border-blue-500 rounded-xl p-3 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500/50 transition-all font-sans"
          />

          {/* Bottom Notes Author Footer */}
          <div className="flex items-center space-x-2 text-[11px] text-slate-400 pt-1">
            <div className="h-5 w-5 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-[10px]">
              A
            </div>
            <span>
              Last updated by <strong className="text-slate-200 font-semibold">Ankita</strong> &bull; {regDateFormatted} &bull; {regTimeFormatted}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
