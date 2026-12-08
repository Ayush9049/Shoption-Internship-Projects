'use client';

import React, { useState } from 'react';
import { CompanyRegistration, RegistrationStatus } from '@/types/registration';
import {
  Building2,
  Copy,
  Check,
  Eye,
  CheckCircle2,
  XCircle,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Check as CheckIcon,
  X as XIcon,
} from 'lucide-react';

interface CompanyTableProps {
  registrations: CompanyRegistration[];
  onSelectRegistration: (reg: CompanyRegistration) => void;
  onUpdateStatus: (id: string, status: RegistrationStatus) => void;
  copiedId: string | null;
  onCopyText: (text: string, id: string) => void;
}

export const CompanyTable: React.FC<CompanyTableProps> = ({
  registrations,
  onSelectRegistration,
  onUpdateStatus,
  copiedId,
  onCopyText,
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());

  if (registrations.length === 0) {
    return null;
  }

  const toggleSelectRow = (id: string) => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedRowIds.size === registrations.length) {
      setSelectedRowIds(new Set());
    } else {
      setSelectedRowIds(new Set(registrations.map((r) => r.id)));
    }
  };

  // Helper for industry pill badge styling matching reference screenshot
  const getIndustryBadgeStyle = (industry?: string) => {
    const ind = (industry || '').toLowerCase();
    if (ind.includes('agri')) {
      return 'bg-[#062D1B] text-[#10B981] border border-emerald-900/60';
    } else if (ind.includes('tech') || ind.includes('info')) {
      return 'bg-[#0E2442] text-[#38BDF8] border border-blue-900/60';
    } else if (ind.includes('logis') || ind.includes('trans')) {
      return 'bg-[#250E3A] text-[#C084FC] border border-purple-900/60';
    } else if (ind.includes('health') || ind.includes('medical')) {
      return 'bg-[#0A2E2B] text-[#2DD4BF] border border-teal-900/60';
    }
    return 'bg-[#152138] text-slate-300 border border-slate-700/60';
  };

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

  // Pagination bounds calculation
  const totalItems = registrations.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedItems = registrations.slice(startIndex, startIndex + pageSize);

  return (
    <div className="bg-[#0B1220] border border-slate-800/90 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-xl">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#080D18] border-b border-slate-800/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              <th className="py-3.5 px-4 w-10 text-center">
                <input
                  type="checkbox"
                  checked={selectedRowIds.size === registrations.length && registrations.length > 0}
                  onChange={toggleSelectAll}
                  className="rounded border-slate-700 bg-slate-900 text-blue-500 focus:ring-0 w-3.5 h-3.5 cursor-pointer"
                />
              </th>
              <th className="py-3.5 px-4">COMPANY & DETAILS</th>
              <th className="py-3.5 px-4">CONTACT PERSON</th>
              <th className="py-3.5 px-4">INDUSTRY</th>
              <th className="py-3.5 px-4">TAX / REG IDS</th>
              <th className="py-3.5 px-4">REGISTERED DATE</th>
              <th className="py-3.5 px-4 text-center">STATUS</th>
              <th className="py-3.5 px-4 text-right">ACTIONS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs text-slate-200">
            {paginatedItems.map((reg) => {
              const { formatted, time } = formatDate(reg.registeredAt);
              const isSelected = selectedRowIds.has(reg.id);
              const statusLower = (reg.status || '').toLowerCase();
              const isApproved = statusLower === 'approved';
              const isRejected = statusLower === 'rejected';
              const isPending = !isApproved && !isRejected;

              return (
                <tr
                  key={reg.id}
                  className={`hover:bg-slate-800/40 transition-colors duration-150 ${
                    isSelected ? 'bg-blue-950/20' : ''
                  }`}
                >
                  {/* Row Checkbox Column */}
                  <td className="py-4 px-4 text-center">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectRow(reg.id)}
                      className="rounded border-slate-700 bg-slate-900 text-blue-500 focus:ring-0 w-3.5 h-3.5 cursor-pointer"
                    />
                  </td>

                  {/* Company & Details Column */}
                  <td className="py-4 px-4">
                    <div className="flex items-start space-x-3">
                      <div className="p-2 rounded-xl bg-[#0E2442] border border-blue-900/50 text-[#38BDF8] shrink-0 mt-0.5">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-white text-xs">{reg.companyName}</span>
                          {reg.isNewNotification && (
                            <span className="px-1.5 py-0.2 rounded-md bg-[#382607] text-[#F59E0B] border border-amber-900/60 text-[9px] font-extrabold uppercase">
                              NEW
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 font-medium">
                          {reg.businessType || reg.companySize || 'Private Limited Company'}
                        </div>
                        {(reg as any).plans && (
                          <div className="text-[10px] text-emerald-400 font-semibold truncate max-w-[200px]">
                            {(reg as any).plans}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Contact Person Column */}
                  <td className="py-4 px-4">
                    <div className="font-bold text-white text-xs">{reg.contactPerson}</div>
                    <div className="text-[11px] text-slate-400 font-medium">{reg.jobTitle}</div>
                  </td>

                  {/* Industry Column */}
                  <td className="py-4 px-4">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-lg text-[11px] font-semibold ${getIndustryBadgeStyle(
                        reg.industry
                      )}`}
                    >
                      {reg.industry || 'General'}
                    </span>
                  </td>

                  {/* Tax / Reg IDs Column */}
                  <td className="py-4 px-4 font-mono text-[11px] space-y-1">
                    <div className="flex items-center space-x-1.5 text-slate-300">
                      <span className="text-slate-500 font-sans text-[10px]">GSTIN:</span>
                      <span className="text-slate-200">{reg.gstin || '27ABCDE1234F1Z5'}</span>
                      <button
                        onClick={() => onCopyText(reg.gstin || '27ABCDE1234F1Z5', `gstin_${reg.id}`)}
                        className="text-slate-500 hover:text-slate-300 p-0.5"
                        title="Copy GSTIN"
                      >
                        {copiedId === `gstin_${reg.id}` ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center space-x-1.5 text-slate-400">
                      <span className="text-slate-500 font-sans text-[10px]">CIN:</span>
                      <span className="text-slate-400 truncate max-w-[140px]">
                        {reg.companyRegNo || 'U12345MH2020PTC123456'}
                      </span>
                      <button
                        onClick={() => onCopyText(reg.companyRegNo || 'U12345MH2020PTC123456', `cin_${reg.id}`)}
                        className="text-slate-500 hover:text-slate-300 p-0.5"
                        title="Copy CIN"
                      >
                        {copiedId === `cin_${reg.id}` ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </td>

                  {/* Registered Date Column */}
                  <td className="py-4 px-4 text-[11px]">
                    <div className="font-bold text-slate-100">{formatted}</div>
                    <div className="text-[10px] text-slate-400">{time}</div>
                  </td>

                  {/* Status Column */}
                  <td className="py-4 px-4 text-center">
                    {isPending ? (
                      <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#281A08] text-[#F59E0B] border border-amber-900/60 whitespace-nowrap flex-nowrap shrink-0">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B] shrink-0" />
                        <span className="whitespace-nowrap">Pending Review</span>
                      </span>
                    ) : isApproved ? (
                      <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full text-[11px] font-bold bg-[#092B1B] text-[#10B981] border border-emerald-900/60 whitespace-nowrap flex-nowrap shrink-0">
                        <CheckIcon className="w-3 h-3 shrink-0" />
                        <span className="whitespace-nowrap">Approved</span>
                      </span>
                    ) : (
                      <div className="flex flex-col items-center">
                        <span
                          className="inline-flex items-center space-x-1 px-3 py-1 rounded-full text-[11px] font-bold bg-[#360E18] text-[#F43F5E] border border-rose-900/60 whitespace-nowrap flex-nowrap shrink-0"
                          title={reg.rejection_reason || reg.rejectionReason || 'Verification declined'}
                        >
                          <XIcon className="w-3 h-3 shrink-0" />
                          <span className="whitespace-nowrap">Rejected</span>
                        </span>
                        {(reg.rejection_reason || reg.rejectionReason) && (
                          <span
                            className="text-[9px] text-rose-400/80 truncate max-w-[130px] mt-0.5"
                            title={reg.rejection_reason || reg.rejectionReason || ''}
                          >
                            {reg.rejection_reason || reg.rejectionReason}
                          </span>
                        )}
                      </div>
                    )}
                  </td>

                  {/* Actions Column */}
                  <td className="py-4 px-4 text-right">
                    <div className="flex items-center justify-end space-x-1.5">
                      {isPending && (
                        <>
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(reg.id, 'Approved')}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center space-x-1 transition-all shadow-sm cursor-pointer shadow-emerald-900/30"
                            title="Allow user / Verify organization & unlock plan assignment"
                          >
                            <CheckIcon className="w-3 h-3 stroke-[2.5]" />
                            <span>Allow</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onUpdateStatus(reg.id, 'Rejected')}
                            className="bg-[#360E18] hover:bg-rose-950 text-[#F43F5E] border border-rose-900/60 text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center space-x-1 transition-all cursor-pointer"
                            title="Don't allow user / Reject registration"
                          >
                            <XIcon className="w-3 h-3 stroke-[2.5]" />
                            <span>Don&apos;t Allow</span>
                          </button>
                        </>
                      )}

                      {/* View Details Button */}
                      <button
                        type="button"
                        onClick={() => onSelectRegistration(reg)}
                        className="bg-[#0B1220] hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg flex items-center space-x-1 transition-all cursor-pointer"
                        title="View Registration Details"
                      >
                        <Eye className="w-3 h-3 text-slate-400" />
                        <span>View</span>
                      </button>

                      {/* Options Dropdown Vertical Dots */}
                      <button
                        type="button"
                        onClick={() => onSelectRegistration(reg)}
                        className="p-1 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors"
                        title="More Actions"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer Row matching reference screenshot */}
      <div className="px-5 py-3.5 border-t border-slate-800/80 bg-[#080D18] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
        {/* Left: Per page selector */}
        <div className="flex items-center space-x-2">
          <span>Show</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="bg-[#0B1220] border border-slate-800 text-slate-200 rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none focus:border-blue-500 cursor-pointer"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
          <span>per page</span>
        </div>

        {/* Right: Page navigation */}
        <div className="flex items-center space-x-3">
          <span>
            Showing <strong className="text-slate-200">{startIndex + 1}–{Math.min(startIndex + pageSize, totalItems)}</strong> of{' '}
            <strong className="text-slate-200">{totalItems}</strong> registrations
          </span>

          <div className="flex items-center space-x-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-800 transition-colors"
              title="Previous Page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                onClick={() => setCurrentPage(pageNum)}
                className={`w-7 h-7 rounded-lg text-xs font-bold transition-all ${
                  currentPage === pageNum
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'bg-[#0B1220] border border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {pageNum}
              </button>
            ))}

            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-800 transition-colors"
              title="Next Page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
