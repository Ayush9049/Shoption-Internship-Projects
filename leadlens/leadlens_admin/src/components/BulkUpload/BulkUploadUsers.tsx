"use client";

import React, { useState, useRef } from "react";
import {
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Users,
  AlertTriangle,
  RotateCcw,
  Check,
  UserCheck,
  KeyRound,
  Clock,
} from "lucide-react";
import { getStoredToken } from "@/lib/api";

interface UserBulkUploadItem {
  id: number;
  full_name: string;
  email: string;
  send_email_to?: string | null;
  phone?: string | null;
  designation_id?: number | null;
  designation_title?: string | null;
  reports_to_user_id?: number | null;
  master_duration_hours: number;
  temporary_password?: string | null;
  status: string;
}

interface UserBulkUploadErrorItem {
  row: number;
  email?: string | null;
  full_name?: string | null;
  reason: string;
}

interface BulkUploadUserResult {
  total_rows: number;
  created_count: number;
  skipped_count: number;
  error_count: number;
  errors: UserBulkUploadErrorItem[];
  created_users: UserBulkUploadItem[];
  emails_queued?: number;
  message?: string;
}

interface BulkUploadUsersProps {
  onSuccess?: () => void;
  onViewList?: () => void;
}

export function BulkUploadUsers({
  onSuccess,
  onViewList,
}: BulkUploadUsersProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<BulkUploadUserResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const rawUrl =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "https://uatapi.leadlens.in";
  const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

  const handleDownloadTemplate = async () => {
    try {
      setIsDownloadingTemplate(true);
      setErrorMessage(null);
      const token = getStoredToken() || "";

      const response = await fetch(`${cleanBaseUrl}/admin/users/bulk-template`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to download template (HTTP ${response.status})`);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "employees_template.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to download template.");
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (file: File) => {
    const validExts = [".xlsx", ".xls", ".csv"];
    const fileExt = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    if (!validExts.includes(fileExt)) {
      setErrorMessage("Please select a valid Excel (.xlsx, .xls) or CSV (.csv) file.");
      return;
    }
    setSelectedFile(file);
    setErrorMessage(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setErrorMessage("Please select a file to upload.");
      return;
    }

    try {
      setIsUploading(true);
      setErrorMessage(null);
      const token = getStoredToken() || "";

      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch(`${cleanBaseUrl}/admin/users/bulk-upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.detail || `Upload failed with status ${response.status}`);
      }

      setResult(data);
      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Bulk upload failed.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setResult(null);
    setErrorMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Template Action Bar & Column Guide */}
      <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center space-x-2">
            <FileSpreadsheet className="w-4 h-4 text-blue-400" />
            <span>Download Official Employee Onboarding Template</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Standard columns: <code className="text-blue-300">full_name</code>, <code className="text-blue-300">email</code>, <code className="text-blue-300">send_email_to</code>, <code className="text-blue-300">phone</code>, <code className="text-blue-300">designation</code>, <code className="text-blue-300">reports_to_email</code>, <code className="text-blue-300">master_duration_hours</code>.
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            💡 New designations are auto-created automatically! If <code className="text-blue-300">send_email_to</code> is provided, onboarding credentials are sent there (otherwise defaults to login email).
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadTemplate}
          disabled={isDownloadingTemplate}
          className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-[#0E1B38] hover:bg-[#152750] border border-blue-500/30 text-blue-300 hover:text-white text-xs font-semibold transition-all cursor-pointer shrink-0 disabled:opacity-50"
        >
          {isDownloadingTemplate ? (
            <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
          ) : (
            <Download className="w-4 h-4 text-blue-400" />
          )}
          <span>Download Template (.xlsx)</span>
        </button>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center space-x-3 animate-in fade-in duration-200">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Upload Box or Results */}
      {!result ? (
        <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Drag & Drop Area */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
              isDragging
                ? "border-blue-500 bg-blue-500/10"
                : selectedFile
                ? "border-emerald-500/50 bg-emerald-500/5"
                : "border-slate-700/80 hover:border-slate-600 bg-[#070D1E]/60 hover:bg-[#070D1E]"
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".xlsx,.xls,.csv"
              className="hidden"
            />
            <div className="flex flex-col items-center justify-center space-y-3">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                  selectedFile
                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                    : "bg-[#0E1B38] text-blue-400 border border-blue-500/30"
                }`}
              >
                {selectedFile ? (
                  <Check className="w-7 h-7" />
                ) : (
                  <Upload className="w-7 h-7" />
                )}
              </div>
              {selectedFile ? (
                <div>
                  <p className="text-sm font-bold text-white tracking-tight">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {(selectedFile.size / 1024).toFixed(1)} KB • Ready to upload
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-bold text-white tracking-tight">
                    Click to browse or drag and drop your spreadsheet here
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Supports Microsoft Excel (<span className="text-slate-300">.xlsx, .xls</span>) and Comma-Separated Values (<span className="text-slate-300">.csv</span>)
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end space-x-3 pt-2">
            {selectedFile && (
              <button
                type="button"
                onClick={handleReset}
                disabled={isUploading}
                className="px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={handleUpload}
              disabled={!selectedFile || isUploading}
              className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Onboarding Employees…</span>
                </>
              ) : (
                <>
                  <Users className="w-4 h-4 text-white" />
                  <span>Upload & Onboard Employees</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        /* SUCCESS RESULTS VIEW */
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Dispatch / Notification Banner */}
          {result.message && (
            <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs flex items-center space-x-3 animate-in fade-in duration-200">
              <CheckCircle2 className="w-5 h-5 text-blue-400 shrink-0" />
              <span className="leading-relaxed">{result.message}</span>
            </div>
          )}

          {/* Summary Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-4.5">
              <span className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider block">
                TOTAL ROWS
              </span>
              <p className="text-2xl font-extrabold text-white mt-1">
                {result.total_rows}
              </p>
            </div>
            <div className="bg-[#0B1222] border border-emerald-500/30 rounded-2xl p-4.5">
              <span className="text-[11px] font-mono font-bold text-emerald-400 uppercase tracking-wider block">
                ONBOARDED
              </span>
              <p className="text-2xl font-extrabold text-emerald-300 mt-1">
                {result.created_count}
              </p>
            </div>
            <div className="bg-[#0B1222] border border-amber-500/30 rounded-2xl p-4.5">
              <span className="text-[11px] font-mono font-bold text-amber-400 uppercase tracking-wider block">
                SKIPPED (EXISTING)
              </span>
              <p className="text-2xl font-extrabold text-amber-300 mt-1">
                {result.skipped_count}
              </p>
            </div>
            <div className="bg-[#0B1222] border border-red-500/30 rounded-2xl p-4.5">
              <span className="text-[11px] font-mono font-bold text-red-400 uppercase tracking-wider block">
                ERRORS
              </span>
              <p className="text-2xl font-extrabold text-red-300 mt-1">
                {result.error_count}
              </p>
            </div>
          </div>

          {/* Newly Onboarded Employees Table */}
          {result.created_users.length > 0 && (
            <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-5 space-y-4">
              <h4 className="text-sm font-bold text-white flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Successfully Onboarded ({result.created_users.length})</span>
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-[#070D1E] text-slate-400 uppercase font-mono text-[10px] tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3">Employee</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3">Designation</th>
                      <th className="py-2.5 px-3">Target Hours</th>
                      <th className="py-2.5 px-3">Temp Password</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-medium">
                    {result.created_users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-800/30">
                        <td className="py-2.5 px-3">
                          <div className="flex items-center space-x-2.5">
                            <div className="w-7 h-7 rounded-full bg-blue-600/30 text-blue-400 font-bold flex items-center justify-center shrink-0 text-xs">
                              {u.full_name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-white">{u.full_name}</p>
                              <p className="text-[11px] text-slate-400 font-mono">{u.email}</p>
                              {u.send_email_to && u.send_email_to !== u.email && (
                                <p className="text-[10px] text-blue-400 font-mono mt-0.5">
                                  Sent to: {u.send_email_to}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-400">
                          {u.phone || "—"}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/30 text-blue-300 text-[11px] font-bold">
                            {u.designation_title || "Employee"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center space-x-1 font-mono text-slate-300">
                            <Clock className="w-3 h-3 text-slate-500" />
                            <span>{u.master_duration_hours}h</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          {u.temporary_password ? (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-300 font-mono text-[11px]">
                              {u.temporary_password}
                            </span>
                          ) : (
                            <span className="text-slate-500 text-[11px] font-mono">Custom</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Skipped / Error Rows Breakdown */}
          {result.errors.length > 0 && (
            <div className="bg-[#0B1222] border border-amber-500/30 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-bold text-amber-300 flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Skipped & Error Rows ({result.errors.length})</span>
              </h4>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {result.errors.map((err, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-[#070D1E] border border-slate-800/80 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center space-x-3">
                      <span className="px-2 py-0.5 rounded-md bg-slate-800 font-mono text-[11px] text-slate-300">
                        Row {err.row}
                      </span>
                      {err.full_name && (
                        <span className="font-semibold text-white">{err.full_name}</span>
                      )}
                      {err.email && (
                        <span className="text-slate-400 font-mono text-[11px]">({err.email})</span>
                      )}
                    </div>
                    <span className="text-amber-400/90 text-xs">{err.reason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Bar */}
          <div className="flex items-center justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Upload Another File</span>
            </button>
            {onViewList && (
              <button
                type="button"
                onClick={onViewList}
                className="flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all cursor-pointer shadow-lg shadow-blue-600/30"
              >
                <span>View All Users</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
