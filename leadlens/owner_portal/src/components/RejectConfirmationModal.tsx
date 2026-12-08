'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  XCircle,
  Building2,
  AlertTriangle,
  Loader2,
  FileWarning,
} from 'lucide-react';
import { CompanyRegistration } from '../types/registration';

interface RejectConfirmationModalProps {
  isOpen: boolean;
  registration: CompanyRegistration | null;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<boolean | void> | boolean | void;
  isSubmitting?: boolean;
}

const PRESET_REASONS = [
  'Invalid business registration documents and fake GST number',
  'GSTIN mismatch with corporate ministry database records',
  'Payment authorization dispute / billing verification failed',
  'Incomplete company credentials and unreachable contact person',
  'Compliance review failure / terms of service violation',
];

export const RejectConfirmationModal: React.FC<RejectConfirmationModalProps> = ({
  isOpen,
  registration,
  onClose,
  onConfirm,
  isSubmitting = false,
}) => {
  const [selectedReason, setSelectedReason] = useState<string>(PRESET_REASONS[0]);
  const [customReason, setCustomReason] = useState<string>('');

  useEffect(() => {
    if (registration) {
      setSelectedReason(PRESET_REASONS[0]);
      setCustomReason('');
    }
  }, [registration, isOpen]);

  if (!isOpen || !registration) return null;

  const activeReason = customReason.trim() ? customReason.trim() : selectedReason;

  const handleConfirm = async () => {
    await onConfirm(activeReason);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-[#0B1322] border border-rose-900/60 rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-800/80 bg-[#070D18] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <FileWarning className="w-5 h-5 text-rose-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Decline / Reject Organization</h3>
              <p className="text-xs text-slate-400">Specify rejection reason to send to client</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-300">
          {/* Target Organization Summary */}
          <div className="bg-[#070D18] p-3.5 rounded-2xl border border-slate-800/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Target Organization</span>
              <span className="text-[10px] font-bold text-rose-400 bg-rose-950/60 border border-rose-900/60 px-2 py-0.5 rounded-full">
                Verification Will Be Declined
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <Building2 className="w-4 h-4 text-blue-400 shrink-0" />
              <span className="text-sm font-bold text-white">{registration.companyName}</span>
            </div>
            <div className="text-[11px] text-slate-400 grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/60">
              <div>
                <span className="text-slate-400">Email: </span>
                <span className="text-slate-200">{registration.businessEmail || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-400">GSTIN: </span>
                <span className="text-slate-200">{registration.gstin || 'Unspecified'}</span>
              </div>
            </div>
          </div>

          {/* Quick Preset Rejection Reasons */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-white">
              Choose Pre-defined Reason
            </label>
            <div className="space-y-1.5">
              {PRESET_REASONS.map((preset) => {
                const isSelected = selectedReason === preset && !customReason.trim();
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setSelectedReason(preset);
                      setCustomReason('');
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-rose-950/50 border-rose-500/60 text-rose-200 shadow-sm'
                        : 'bg-[#070D18] border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <span>{preset}</span>
                    {isSelected && <XCircle className="w-4 h-4 text-rose-400 shrink-0 ml-2" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Reason Textarea */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-white">
              Or Enter Custom Reason
            </label>
            <textarea
              rows={3}
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="Provide a detailed explanation for declining this verification request..."
              className="w-full bg-[#070D18] border border-slate-800 focus:border-rose-500 rounded-xl p-3 text-xs text-white placeholder-slate-400 focus:outline-none transition-all resize-none"
            />
          </div>

          {/* Warning Banner */}
          <div className="bg-rose-950/30 border border-rose-900/50 rounded-2xl p-3 flex items-start space-x-2.5 text-[11px] text-rose-300">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong>System Impact:</strong> Sets <code>verification_status=&quot;rejected&quot;</code>, locks employee plan assignments, and dispatches an automated notification email to the client Super Admin with this reason.
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-800/80 bg-[#070D18] flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting || !activeReason}
            className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold shadow-lg shadow-rose-900/40 transition-all flex items-center space-x-2 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Declining...</span>
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4" />
                <span>Decline Organization</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
