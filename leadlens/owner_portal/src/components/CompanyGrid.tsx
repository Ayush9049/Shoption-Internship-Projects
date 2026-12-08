'use client';

import React from 'react';
import { CompanyRegistration, RegistrationStatus } from '@/types/registration';
import {
  Building2,
  Mail,
  Phone,
  ExternalLink,
  User,
  Calendar,
  Sparkles,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  Copy,
  Check,
} from 'lucide-react';

interface CompanyGridProps {
  registrations: CompanyRegistration[];
  onSelectRegistration: (reg: CompanyRegistration) => void;
  onUpdateStatus: (id: string, status: RegistrationStatus) => void;
  copiedId: string | null;
  onCopyText: (text: string, id: string) => void;
}

export const CompanyGrid: React.FC<CompanyGridProps> = ({
  registrations,
  onSelectRegistration,
  onUpdateStatus,
  copiedId,
  onCopyText,
}) => {
  if (registrations.length === 0) return null;

  const getStatusStyle = (status?: RegistrationStatus) => {
    switch (status) {
      case 'Approved':
        return 'bg-emerald-950/80 text-emerald-400 border-emerald-800/80';
      case 'Reviewed':
        return 'bg-indigo-950/80 text-indigo-400 border-indigo-800/80';
      case 'Rejected':
        return 'bg-rose-950/80 text-rose-400 border-rose-800/80';
      case 'New':
      default:
        return 'bg-amber-950/80 text-amber-400 border-amber-800/80';
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {registrations.map((reg) => {
        const isNew = reg.isNewNotification;
        const regDate = new Date(reg.registeredAt);
        const isPending =
          (reg.status || '').toLowerCase() === 'new' ||
          (reg.status || '').toLowerCase() === 'pending' ||
          (reg as any).verification_status === 'pending';

        return (
          <div
            key={reg.id}
            className={`bg-slate-900/90 border border-slate-800/90 hover:border-slate-700/90 rounded-2xl p-5 shadow-xl backdrop-blur-xl flex flex-col justify-between transition-all duration-300 group hover:-translate-y-1 relative overflow-hidden ${
              isNew ? 'ring-2 ring-emerald-500 shadow-emerald-900/40 animate-pulse' : ''
            }`}
          >
            {/* Background Gradient Blob */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-3xl group-hover:bg-emerald-500/10 transition-all"></div>

            <div>
              {/* Top Header Card Info */}
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center space-x-3">
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-emerald-400 shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-100 text-base group-hover:text-emerald-400 transition-colors break-words">
                      {reg.companyName}
                    </h3>
                    <p className="text-xs text-slate-400 font-medium">{reg.industry}</p>
                  </div>
                </div>

                {/* Status Badge & Approve / Reject Action Buttons */}
                <div className="flex items-center space-x-1.5 shrink-0">
                  <span
                    className={`text-[10px] font-bold tracking-wider rounded-md px-2 py-0.5 border whitespace-nowrap flex-nowrap shrink-0 ${getStatusStyle(
                      reg.status
                    )}`}
                  >
                    {reg.status === 'New' || reg.status === 'pending' || !reg.status ? 'Pending Review' : reg.status}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateStatus(reg.id, 'Approved');
                    }}
                    title="Approve Registration"
                    className={`p-1.5 rounded-lg border transition-all ${
                      (reg.status || '').toLowerCase() === 'approved'
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-900/40'
                        : 'bg-slate-900 hover:bg-emerald-950 text-slate-400 hover:text-emerald-400 border-slate-800 hover:border-emerald-800'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={(reg.status || '').toLowerCase() === 'approved'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateStatus(reg.id, 'Rejected');
                    }}
                    title={(reg.status || '').toLowerCase() === 'approved' ? 'Cannot reject an already approved registration' : 'Reject Registration'}
                    className={`p-1.5 rounded-lg border transition-all ${
                      (reg.status || '').toLowerCase() === 'approved'
                        ? 'opacity-40 cursor-not-allowed bg-slate-950 text-slate-600 border-slate-900'
                        : (reg.status || '').toLowerCase() === 'rejected'
                        ? 'bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-900/40'
                        : 'bg-slate-900 hover:bg-rose-950 text-slate-400 hover:text-rose-400 border-slate-800 hover:border-rose-800'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Contact Person */}
              <div className="bg-slate-950/80 rounded-xl p-3 border border-slate-800/80 space-y-1.5 mb-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    <span>{reg.contactPerson}</span>
                  </span>
                  <span className="text-slate-500 font-medium">{reg.jobTitle}</span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-900 font-mono">
                  <a
                    href={`mailto:${reg.businessEmail}`}
                    className="text-slate-300 hover:text-emerald-400 transition-colors flex items-center gap-1 truncate max-w-[180px]"
                  >
                    <Mail className="w-3 h-3 text-slate-500" />
                    <span className="truncate">{reg.businessEmail}</span>
                  </a>
                  <a
                    href={`tel:${reg.phone}`}
                    className="text-slate-400 hover:text-emerald-400 transition-colors flex items-center gap-1"
                  >
                    <Phone className="w-3 h-3 text-slate-500" />
                    <span>{reg.phone}</span>
                  </a>
                </div>
              </div>

              {/* Company Meta Info */}
              <div className="grid grid-cols-2 gap-2 text-[11px] mb-4">
                <div className="bg-slate-950/60 p-2 rounded-lg border border-slate-800/60">
                  <span className="text-slate-500 block text-[10px]">Company Size</span>
                  <span className="text-slate-300 font-medium">{reg.companySize}</span>
                </div>
                <div className="bg-slate-950/60 p-2 rounded-lg border border-slate-800/60">
                  <span className="text-slate-500 block text-[10px]">GSTIN / Tax ID</span>
                  <div className="flex items-center justify-between font-mono text-slate-300">
                    <span className="truncate">{reg.gstin || 'N/A'}</span>
                    {reg.gstin && (
                      <button
                        onClick={() => onCopyText(reg.gstin, `grid_gstin_${reg.id}`)}
                        className="text-slate-500 hover:text-slate-300 p-0.5"
                      >
                        {copiedId === `grid_gstin_${reg.id}` ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {(reg.rejection_reason || reg.rejectionReason) && (
                <div className="bg-rose-950/40 border border-rose-900/60 p-2 rounded-lg text-[10px] text-rose-300 mb-3 flex items-start space-x-1.5">
                  <span className="font-bold shrink-0">Decline Reason:</span>
                  <span className="truncate">{reg.rejection_reason || reg.rejectionReason}</span>
                </div>
              )}
            </div>

            {/* Bottom Actions Footer */}
            <div className="pt-3 border-t border-slate-800/80 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center text-[10px] text-slate-400 space-x-1 font-mono">
                  <Calendar className="w-3 h-3 text-slate-400" />
                  <span>{regDate.toLocaleDateString('en-IN')}</span>
                </div>

                <div className="flex items-center space-x-2">
                  <a
                    href={`mailto:${reg.businessEmail}`}
                    className="px-2 py-1 rounded-lg bg-slate-950 hover:bg-emerald-950 border border-slate-800 text-slate-300 hover:text-emerald-400 text-xs font-medium flex items-center space-x-1 transition-all"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email</span>
                  </a>
                  <button
                    onClick={() => onSelectRegistration(reg)}
                    className="px-2.5 py-1 rounded-lg bg-[#0B1220] hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold flex items-center space-x-1 transition-all cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Details</span>
                  </button>
                </div>
              </div>

              {/* Quick Decision: Allow / Don't Allow */}
              {isPending && (
                <div className="flex items-center space-x-2 pt-1 border-t border-slate-800/50">
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(reg.id, 'Approved')}
                    className="flex-1 py-1.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1 shadow-md shadow-emerald-900/30 cursor-pointer"
                    title="Allow User / Verify Organization"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Allow</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(reg.id, 'Rejected')}
                    className="flex-1 py-1.5 px-3 bg-[#360E18] hover:bg-rose-950 text-rose-400 border border-rose-900/60 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1 cursor-pointer"
                    title="Don't Allow User / Reject"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Don&apos;t Allow</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
