"use client";

import React, { useState, useRef } from "react";
import {
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Loader2,
  X,
  Sparkles,
  RefreshCw,
  ArrowRight,
  ArrowLeft,
  Users,
  ShieldCheck,
  FileCheck,
  Layers,
  Database,
} from "lucide-react";
import {
  ExcelValidationResponse,
  ImportLeadsResponse,
  ExcelRowError,
} from "@/types/api";
import {
  downloadCampaignLeadsTemplate,
  validateCampaignLeadsExcel,
  importCampaignLeadsExcel,
} from "@/lib/api";

export interface FrappeLeadImportProps {
  campaignId: number;
  campaignName?: string;
  isOpen?: boolean;
  onClose?: () => void;
  onImportSuccess?: (res: ImportLeadsResponse) => void;
  inlineMode?: boolean; // If true, rendered as inline page tab instead of popup modal
}

export function FrappeLeadImportModal({
  campaignId,
  campaignName,
  isOpen = true,
  onClose,
  onImportSuccess,
  inlineMode = false,
}: FrappeLeadImportProps) {
  // Step: 1 (Upload/Download) | 2 (Validation Inspector) | 3 (Confirm & Result)
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // File states
  const [file, setFile] = useState<File | null>(null);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState<boolean>(false);
  const [isValidating, setIsValidating] = useState<boolean>(false);
  const [validationResult, setValidationResult] = useState<ExcelValidationResponse | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Step 3 states
  const [skipDuplicates, setSkipDuplicates] = useState<boolean>(true);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importResponse, setImportResponse] = useState<ImportLeadsResponse | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Collapsible sections in Step 2
  const [isErrorListExpanded, setIsErrorListExpanded] = useState<boolean>(true);
  const [isPreviewExpanded, setIsPreviewExpanded] = useState<boolean>(true);

  // Drag and drop states
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Template Download Handler
  const handleDownloadTemplate = async () => {
    setIsDownloadingTemplate(true);
    try {
      const blob = await downloadCampaignLeadsTemplate(campaignId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `campaign_${campaignId}_leads_template.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err?.message || "Failed to download dynamic Excel template");
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  // Run dry-run validation
  const runValidation = async (selectedFile: File) => {
    setFile(selectedFile);
    setIsValidating(true);
    setValidationError(null);
    setValidationResult(null);

    try {
      const result = await validateCampaignLeadsExcel(campaignId, selectedFile);
      setValidationResult(result);
      setStep(2);
    } catch (err: any) {
      setValidationError(err?.message || "Failed to validate spreadsheet structure.");
    } finally {
      setIsValidating(false);
    }
  };

  // File selection from input
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      runValidation(selected);
    }
  };

  // Drag-and-drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      runValidation(dropped);
    }
  };

  // Execute Import
  const handleConfirmImport = async () => {
    if (!file) return;

    setIsImporting(true);
    setImportError(null);

    try {
      const result = await importCampaignLeadsExcel(campaignId, file, skipDuplicates);
      setImportResponse(result);
      if (onImportSuccess) {
        onImportSuccess(result);
      }
    } catch (err: any) {
      setImportError(err?.message || "Import execution failed. Please check backend connection.");
    } finally {
      setIsImporting(false);
    }
  };

  // Reset entire flow
  const handleReset = () => {
    setStep(1);
    setFile(null);
    setValidationResult(null);
    setValidationError(null);
    setImportResponse(null);
    setImportError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  if (!inlineMode && !isOpen) return null;

  const content = (
    <div className="space-y-6 text-slate-200">
      {/* Wizard Step Indicator Bar */}
      <div className="flex items-center justify-center pt-1 pb-2">
        <div className="flex items-center space-x-3 text-xs sm:text-sm font-semibold">
          {/* Step 1 */}
          <button
            type="button"
            onClick={() => step > 1 && !isImporting && setStep(1)}
            disabled={isImporting}
            className={`flex items-center space-x-2 transition-all ${
              step >= 1 ? "text-cyan-400 font-bold" : "text-slate-400"
            }`}
          >
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all shadow-md ${
                step >= 1
                  ? "bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-blue-500/20"
                  : "bg-[#0E1626] border border-slate-700 text-slate-400"
              }`}
            >
              1
            </span>
            <span>Upload Template</span>
          </button>

          <div
            className={`w-12 sm:w-20 h-[2px] transition-colors rounded ${
              step >= 2 ? "bg-gradient-to-r from-cyan-500 to-blue-500" : "bg-slate-800"
            }`}
          />

          {/* Step 2 */}
          <button
            type="button"
            onClick={() => step === 3 && !isImporting && setStep(2)}
            disabled={step < 2 || isImporting}
            className={`flex items-center space-x-2 transition-all ${
              step >= 2 ? "text-cyan-400 font-bold" : "text-slate-400"
            }`}
          >
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all shadow-md ${
                step >= 2
                  ? "bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-blue-500/20"
                  : "bg-[#0E1626] border border-slate-700 text-slate-400"
              }`}
            >
              2
            </span>
            <span>Dry-Run Validation</span>
          </button>

          <div
            className={`w-12 sm:w-20 h-[2px] transition-colors rounded ${
              step >= 3 ? "bg-gradient-to-r from-cyan-500 to-blue-500" : "bg-slate-800"
            }`}
          />

          {/* Step 3 */}
          <div
            className={`flex items-center space-x-2 transition-all ${
              step === 3 ? "text-cyan-400 font-bold" : "text-slate-400"
            }`}
          >
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all shadow-md ${
                step === 3
                  ? "bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-blue-500/20"
                  : "bg-[#0E1626] border border-slate-700 text-slate-400"
              }`}
            >
              3
            </span>
            <span>Confirm & Import</span>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* STEP 1: Template Download & Drag-and-Drop Dropzone      */}
      {/* ======================================================== */}
      {step === 1 && (
        <div className="space-y-5 animate-in fade-in duration-150">
          {/* Campaign Target Info */}
          <div className="bg-[#081023] border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-cyan-400 shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Target Campaign Destination
                </span>
                <div className="flex items-center space-x-2">
                  <h3 className="text-sm font-bold text-white">
                    {campaignName || `Campaign #${campaignId}`}
                  </h3>
                  <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-cyan-400 font-mono text-[10px] font-semibold">
                    ID #{campaignId}
                  </span>
                </div>
              </div>
            </div>

            {/* Template Download Button */}
            <button
              type="button"
              onClick={handleDownloadTemplate}
              disabled={isDownloadingTemplate}
              className="px-4 py-2.5 rounded-xl bg-[#0B1324] hover:bg-slate-800 border border-emerald-500/30 hover:border-emerald-400 text-emerald-400 hover:text-emerald-300 text-xs font-semibold flex items-center space-x-2 transition-all shadow-sm cursor-pointer shrink-0 disabled:opacity-50"
            >
              {isDownloadingTemplate ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-4 h-4" />
              )}
              <span>Download Dynamic Excel Template (.xlsx)</span>
            </button>
          </div>

          {/* Validation Error Banner if any */}
          {validationError && (
            <div className="p-4 rounded-2xl bg-red-950/60 border border-red-500/50 text-red-300 text-xs flex items-start space-x-3 shadow-lg">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-red-200">Spreadsheet Validation Failed</p>
                <p className="text-[11px] leading-relaxed text-red-300/90">{validationError}</p>
              </div>
            </div>
          )}

          {/* Frappe Dropzone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-3xl p-10 text-center transition-all cursor-pointer flex flex-col items-center justify-center space-y-4 shadow-xl ${
              isDragging
                ? "border-cyan-400 bg-cyan-500/10 scale-[1.01]"
                : "border-slate-700/80 hover:border-cyan-500/50 bg-[#081023] hover:bg-[#0B1324]"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600/20 to-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-lg shadow-blue-500/10">
              {isValidating ? (
                <Loader2 className="w-8 h-8 animate-spin" />
              ) : (
                <Upload className="w-8 h-8" />
              )}
            </div>

            <div className="space-y-1.5 max-w-md">
              <p className="text-sm font-bold text-white">
                {isValidating
                  ? "Validating spreadsheet against campaign schema…"
                  : "Drop your leads spreadsheet here, or browse"}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Supports <span className="text-cyan-400 font-mono font-semibold">.xlsx</span>,{" "}
                <span className="text-cyan-400 font-mono font-semibold">.xls</span>, and{" "}
                <span className="text-cyan-400 font-mono font-semibold">.csv</span>. Frappe dry-run validation will inspect headers and data types automatically.
              </p>
            </div>

            {isValidating && (
              <div className="flex items-center space-x-2 text-xs text-cyan-400 font-semibold bg-cyan-500/10 px-3.5 py-1.5 rounded-full border border-cyan-500/30">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Dry-run checking rows, phone numbers & custom fields…</span>
              </div>
            )}
          </div>

          {/* Quick Guidance Box */}
          <div className="bg-[#050C1A] border border-slate-800 rounded-2xl p-4.5 space-y-2.5">
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-300">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <span>Frappe-Style Data Import Best Practices</span>
            </div>
            <ul className="text-xs text-slate-400 space-y-1.5 list-disc list-inside">
              <li>
                Always download the <strong>Dynamic Excel Template</strong> above — Row 1 contains headers, and Row 2 contains field hints and options.
              </li>
              <li>
                <strong>Phone</strong> and <strong>First Name</strong> are mandatory. Phone numbers must be valid 10-digit formats.
              </li>
              <li>
                Custom campaign columns (e.g. Ad Source, Budget) will be mapped directly into each lead's <code className="text-cyan-300 font-mono text-[11px]">custom_data</code>.
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* STEP 2: Frappe-Style Dry-Run Validation Screen           */}
      {/* ======================================================== */}
      {step === 2 && validationResult && (
        <div className="space-y-5 animate-in fade-in duration-150">
          {/* Header Status Card */}
          <div
            className={`rounded-2xl p-5 border shadow-xl transition-all ${
              validationResult.is_valid
                ? "bg-emerald-950/20 border-emerald-500/50 shadow-emerald-950/20"
                : "bg-rose-950/20 border-rose-500/50 shadow-rose-950/20"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start space-x-3.5">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border shadow-md ${
                    validationResult.is_valid
                      ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400"
                      : "bg-rose-500/20 border-rose-500/40 text-rose-400"
                  }`}
                >
                  {validationResult.is_valid ? (
                    <CheckCircle2 className="w-6 h-6" />
                  ) : (
                    <AlertTriangle className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <h3
                    className={`text-sm sm:text-base font-bold ${
                      validationResult.is_valid ? "text-emerald-300" : "text-rose-300"
                    }`}
                  >
                    {validationResult.is_valid
                      ? "Spreadsheet Structure is Valid!"
                      : `${validationResult.error_count} Issues Detected in File`}
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {validationResult.is_valid
                      ? `Ready to import ${validationResult.valid_rows_count} verified lead records into campaign.`
                      : "Please review column alignment and row errors below before proceeding."}
                  </p>
                </div>
              </div>

              {/* Stat Chips */}
              <div className="flex items-center gap-2 self-start sm:self-center">
                <div className="px-3 py-1.5 rounded-xl bg-[#081023] border border-slate-700/80 text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Rows</span>
                  <span className="text-xs font-mono font-bold text-white">
                    {validationResult.total_rows}
                  </span>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-[#081023] border border-emerald-500/30 text-center">
                  <span className="text-[10px] uppercase font-bold text-emerald-400 block">Valid Rows</span>
                  <span className="text-xs font-mono font-bold text-emerald-300">
                    {validationResult.valid_rows_count}
                  </span>
                </div>
                {validationResult.error_count > 0 && (
                  <div className="px-3 py-1.5 rounded-xl bg-[#081023] border border-rose-500/30 text-center">
                    <span className="text-[10px] uppercase font-bold text-rose-400 block">Errors</span>
                    <span className="text-xs font-mono font-bold text-rose-300">
                      {validationResult.error_count}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Column Matching Summary */}
          <div className="bg-[#081023] border border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-lg">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center space-x-2">
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                <span>Schema Column Alignment Summary</span>
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                {validationResult.expected_columns?.length || 0} Expected Fields
              </span>
            </div>

            {/* Expected Columns Chips */}
            <div className="flex flex-wrap gap-2">
              {validationResult.expected_columns?.map((col) => (
                <span
                  key={col.key}
                  className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-medium border ${
                    col.is_required
                      ? "bg-blue-600/10 border-blue-500/30 text-cyan-300"
                      : "bg-[#0B1324] border-slate-700/80 text-slate-300"
                  }`}
                >
                  <span>{col.label}</span>
                  {col.is_required && <span className="text-red-400 font-bold">*</span>}
                  {col.is_custom && (
                    <span className="text-[9px] bg-slate-900 text-cyan-400 font-mono px-1 py-0.5 rounded border border-slate-800">
                      custom
                    </span>
                  )}
                </span>
              ))}
            </div>

            {/* Missing Required Columns Banner */}
            {validationResult.missing_required_columns?.length > 0 && (
              <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/60 text-red-200 text-xs space-y-1.5 animate-in fade-in">
                <div className="flex items-center space-x-2 font-bold text-red-300">
                  <AlertCircle className="w-4 h-4 text-red-400" />
                  <span>Missing Required Columns in Spreadsheet:</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pl-6">
                  {validationResult.missing_required_columns.map((col) => (
                    <span
                      key={col}
                      className="px-2 py-0.5 rounded bg-red-900/60 text-red-200 border border-red-500/40 font-mono text-[11px]"
                    >
                      {col} *
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-red-300/80 pl-6 mt-1">
                  You cannot import leads until all mandatory columns are included in your spreadsheet.
                </p>
              </div>
            )}

            {/* Unrecognized Columns Note */}
            {validationResult.unrecognized_columns?.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs space-y-1.5 animate-in fade-in">
                <div className="flex items-center space-x-2 font-bold text-amber-300">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>Unrecognized Columns (Will be retained in Lead Custom Data):</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pl-6">
                  {validationResult.unrecognized_columns.map((col) => (
                    <span
                      key={col}
                      className="px-2 py-0.5 rounded bg-amber-900/40 text-amber-300 border border-amber-500/30 font-mono text-[11px]"
                    >
                      {col}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-amber-300/80 pl-6">
                  These columns are not in the predefined campaign schema, but their values will be safely saved in each lead's custom attributes.
                </p>
              </div>
            )}
          </div>

          {/* Row-Level Error Inspector (Collapsible) */}
          {validationResult.errors?.length > 0 && (
            <div className="bg-[#081023] border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
              <button
                type="button"
                onClick={() => setIsErrorListExpanded(!isErrorListExpanded)}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-800/40 transition cursor-pointer"
              >
                <div className="flex items-center space-x-2.5">
                  <div className="w-6 h-6 rounded-lg bg-red-500/10 text-red-400 flex items-center justify-center font-bold text-xs border border-red-500/20">
                    !
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white">
                      Row-Level Issues Inspector
                    </span>
                    <span className="ml-2 px-2 py-0.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 font-mono text-[10px]">
                      {validationResult.errors.length} rows flagged
                    </span>
                  </div>
                </div>
                {isErrorListExpanded ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {isErrorListExpanded && (
                <div className="border-t border-slate-800 overflow-x-auto max-h-60 overflow-y-auto">
                  <table className="w-full text-left text-xs font-['Plus_Jakarta_Sans']">
                    <thead className="bg-[#050C1A] text-slate-400 text-[10px] uppercase font-bold tracking-wider sticky top-0">
                      <tr>
                        <th className="px-4 py-2.5">Row #</th>
                        <th className="px-4 py-2.5">Column Name</th>
                        <th className="px-4 py-2.5">Value Given</th>
                        <th className="px-4 py-2.5">Validation Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 font-mono text-[11px]">
                      {validationResult.errors.map((err, i) => (
                        <tr key={`err-${i}`} className="hover:bg-slate-800/30 transition-colors">
                          <td className="px-4 py-2 text-red-400 font-bold">Row {err.row}</td>
                          <td className="px-4 py-2 text-slate-300 font-sans">{err.column || "-"}</td>
                          <td className="px-4 py-2 text-slate-400 truncate max-w-[140px]">
                            {err.value !== undefined ? String(err.value) : "-"}
                          </td>
                          <td className="px-4 py-2 text-red-300/90 font-sans">{err.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Data Preview Table (First 3-5 Rows) */}
          {validationResult.preview_rows?.length > 0 && (
            <div className="bg-[#081023] border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
              <button
                type="button"
                onClick={() => setIsPreviewExpanded(!isPreviewExpanded)}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-800/40 transition cursor-pointer"
              >
                <div className="flex items-center space-x-2.5">
                  <div className="w-6 h-6 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold text-xs border border-cyan-500/20">
                    <FileCheck className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-bold text-white">
                    Data Preview (First {validationResult.preview_rows.length} Rows)
                  </span>
                </div>
                {isPreviewExpanded ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {isPreviewExpanded && (
                <div className="border-t border-slate-800 overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#050C1A] text-slate-400 text-[10px] uppercase font-bold tracking-wider sticky top-0">
                      <tr>
                        {Object.keys(validationResult.preview_rows[0] || {}).map((k) => (
                          <th key={k} className="px-4 py-2.5 whitespace-nowrap">
                            {k}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 text-[11px] text-slate-300">
                      {validationResult.preview_rows.map((row, rIdx) => (
                        <tr key={`prev-${rIdx}`} className="hover:bg-slate-800/30 transition-colors">
                          {Object.keys(row).map((k) => (
                            <td key={k} className="px-4 py-2 whitespace-nowrap font-mono">
                              {row[k] !== undefined && row[k] !== null ? String(row[k]) : "-"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Step 2 Actions */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition cursor-pointer flex items-center space-x-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Upload Different File</span>
            </button>

            <button
              type="button"
              onClick={() => setStep(3)}
              disabled={
                validationResult.missing_required_columns?.length > 0 ||
                validationResult.valid_rows_count === 0
              }
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-semibold text-xs transition shadow-lg shadow-blue-500/20 flex items-center space-x-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span>Proceed to Import</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* STEP 3: Confirmation & Round-Robin Import                */}
      {/* ======================================================== */}
      {step === 3 && (
        <div className="space-y-5 animate-in fade-in duration-150">
          {!importResponse ? (
            /* Pre-import Confirmation Card */
            <div className="bg-[#081023] border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-xl space-y-6">
              <div className="flex items-start space-x-4 border-b border-slate-800 pb-5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600/20 to-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0 shadow-lg shadow-blue-500/10">
                  <Database className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white tracking-tight">
                    Confirm Lead Import & Auto-Distribution
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Leads will be assigned via automatic round-robin distribution to active campaign telecallers.
                  </p>
                </div>
              </div>

              {/* Import Specs Table */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-[#0B1324] border border-slate-800 rounded-xl p-3 text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Target Campaign</span>
                  <span className="text-xs font-bold text-white truncate block mt-0.5">
                    {campaignName || `Campaign #${campaignId}`}
                  </span>
                </div>
                <div className="bg-[#0B1324] border border-slate-800 rounded-xl p-3 text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Spreadsheet File</span>
                  <span className="text-xs font-mono font-bold text-cyan-400 truncate block mt-0.5">
                    {file?.name || "spreadsheet.xlsx"}
                  </span>
                </div>
                <div className="bg-[#0B1324] border border-emerald-500/30 rounded-xl p-3 text-center">
                  <span className="text-[10px] uppercase font-bold text-emerald-400 block">Leads to Import</span>
                  <span className="text-xs font-mono font-bold text-emerald-300 block mt-0.5">
                    {validationResult?.valid_rows_count || 0} valid leads
                  </span>
                </div>
              </div>

              {/* Options: Skip Duplicates */}
              <div className="bg-[#050C1A] border border-slate-800 rounded-2xl p-4 flex items-start space-x-3 cursor-pointer">
                <input
                  id="skip-dup-checkbox"
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="mt-0.5 rounded border-slate-700 text-cyan-500 focus:ring-0 cursor-pointer"
                />
                <label htmlFor="skip-dup-checkbox" className="text-xs space-y-0.5 cursor-pointer">
                  <span className="font-bold text-white block">
                    Skip duplicate phone numbers (Recommended)
                  </span>
                  <span className="text-[11px] text-slate-400 block leading-relaxed">
                    Prevents inserting leads that already exist in this campaign's database. Existing records will be preserved intact.
                  </span>
                </label>
              </div>

              {/* Error Message if Import Failed */}
              {importError && (
                <div className="p-4 rounded-2xl bg-red-950/60 border border-red-500/50 text-red-200 text-xs flex items-center space-x-3">
                  <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={isImporting}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition cursor-pointer flex items-center space-x-1.5 disabled:opacity-50"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Validation</span>
                </button>

                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={isImporting}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-bold text-xs transition shadow-lg shadow-blue-500/25 flex items-center space-x-2 cursor-pointer disabled:opacity-50"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Importing & Round-Robin Distributing…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Confirm & Import Leads</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            /* Success Celebration Card */
            <div className="bg-gradient-to-b from-[#081328] to-[#040813] border border-cyan-500/40 rounded-3xl p-8 sm:p-10 text-center shadow-2xl space-y-6 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mx-auto shadow-lg shadow-emerald-500/20">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-xl font-bold text-white tracking-tight">
                  Lead Import Complete!
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {importResponse.message || "Leads successfully imported and synced into active campaign pool."}
                </p>
              </div>

              {/* Results Breakdown Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg mx-auto">
                <div className="p-4 rounded-2xl bg-[#081023] border border-emerald-500/40 text-center">
                  <span className="text-[10px] uppercase font-bold text-emerald-400 block">Imported</span>
                  <span className="text-xl font-mono font-bold text-white mt-1 block">
                    {importResponse.imported_count}
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-[#081023] border border-amber-500/40 text-center">
                  <span className="text-[10px] uppercase font-bold text-amber-400 block">Duplicates Skipped</span>
                  <span className="text-xl font-mono font-bold text-white mt-1 block">
                    {importResponse.skipped_duplicates}
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-[#081023] border border-slate-700/80 text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Processed</span>
                  <span className="text-xl font-mono font-bold text-white mt-1 block">
                    {importResponse.total_rows}
                  </span>
                </div>
              </div>

              {/* Round-Robin Distribution Note */}
              <div className="max-w-md mx-auto p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-cyan-300 text-xs flex items-center justify-center space-x-2">
                <Users className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>Round-robin automated distribution among assigned telecallers is active.</span>
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer flex items-center justify-center space-x-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Import Another File</span>
                </button>

                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-bold text-xs transition shadow-lg shadow-blue-500/20 cursor-pointer"
                  >
                    Done / View Campaign Leads
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  // If inline mode (used in tab), render directly
  if (inlineMode) {
    return content;
  }

  // Else render as modal popup
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200 font-['Plus_Jakarta_Sans']">
      <div className="fixed inset-0" onClick={() => !isImporting && onClose && onClose()} />
      <div className="relative w-full max-w-4xl bg-[#081023] border border-slate-700/80 rounded-3xl p-6 sm:p-7 shadow-2xl z-10 flex flex-col max-h-[92vh] overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600/20 to-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-md">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">
                Frappe-Style Excel Data Import
              </h2>
              <p className="text-xs text-slate-400">
                Upload leads with automatic column alignment and schema dry-run validation.
              </p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              disabled={isImporting}
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition disabled:opacity-50 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Modal Body - Scrollable */}
        <div className="flex-1 overflow-y-auto py-5 pr-1 min-h-0">
          {content}
        </div>
      </div>
    </div>
  );
}
