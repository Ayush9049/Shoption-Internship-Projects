import React, { useState, useRef } from 'react';
import { Upload, FileSpreadsheet, AlertCircle, RefreshCw } from 'lucide-react';
import { uploadContacts, Contact } from '@/lib/whatsappApi';

interface FileUploadZoneProps {
  onUploadSuccess: (contacts: Contact[], fileName?: string) => void;
  onUploadStart: () => void;
  onUploadEnd: () => void;
  templateName?: string;
  bodyVariables?: string[];
  activeFileName?: string;
  onResetFile?: () => void;
}

export function FileUploadZone({ 
  onUploadSuccess, 
  onUploadStart, 
  onUploadEnd,
  templateName,
  bodyVariables = [],
  activeFileName,
  onResetFile
}: FileUploadZoneProps) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync external activeFileName (e.g., from saved sheet dropdown selection)
  React.useEffect(() => {
    if (activeFileName && status !== 'loading') {
      setStatus('success');
    } else if (!activeFileName && status === 'success') {
      setStatus('idle');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [activeFileName, status]);

  const processFile = async (selectedFile: File) => {
    const isExcel = selectedFile.name.endsWith('.xlsx') || selectedFile.name.endsWith('.xls');
    const isCsv = selectedFile.name.endsWith('.csv');

    if (!isExcel && !isCsv) {
      setStatus('error');
      setErrorMsg('Invalid file type. Please upload a Microsoft Excel (.xlsx) or CSV (.csv) file.');
      return;
    }

    setFile(selectedFile);
    setStatus('loading');
    setErrorMsg('');
    onUploadStart();

    try {
      const parsedContacts = await uploadContacts(selectedFile);
      setStatus('success');
      onUploadSuccess(parsedContacts, selectedFile.name);
    } catch (err: any) {
      setStatus('error');
      setErrorMsg(err.message || 'Failed to process file. Please ensure formatting matches column requirements.');
    } finally {
      onUploadEnd();
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  const resetUploader = () => {
    setFile(null);
    setStatus('idle');
    setErrorMsg('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (onResetFile) {
      onResetFile();
    }
  };

  return (
    <div className="w-full">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
        onChange={handleChange}
      />

      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={status === 'idle' || status === 'error' ? onButtonClick : undefined}
        className={`w-full p-8 border-2 border-dashed rounded-xl flex flex-col items-center justify-center text-center transition-all duration-200 ${
          isDragActive 
            ? 'border-cyan-400 bg-cyan-950/30' 
            : status === 'loading'
            ? 'border-slate-800 bg-slate-950/40 cursor-not-allowed'
            : status === 'success'
            ? 'border-cyan-500/40 bg-cyan-950/20'
            : status === 'error'
            ? 'border-rose-500/40 bg-rose-950/20 cursor-pointer hover:bg-rose-950/30'
            : 'border-slate-800 bg-slate-950/40 hover:border-cyan-500/50 hover:bg-cyan-950/10 cursor-pointer'
        }`}
      >
        {status === 'idle' && (
          <>
            <div className="p-3 bg-blue-600/20 text-cyan-400 border border-blue-500/30 rounded-xl mb-3.5">
              <Upload className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-200">
              Drag and drop your spreadsheet file here
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Supports .xlsx, .xls or .csv up to 10MB
            </p>
            <button
              type="button"
              className="mt-4 px-3.5 py-1.5 text-xs font-semibold text-cyan-300 bg-cyan-950/40 hover:bg-cyan-900/40 rounded-lg border border-cyan-800/50 transition-colors"
            >
              Choose File
            </button>
            <div className="mt-4 pt-4 border-t border-slate-800/80 w-full flex flex-col items-center justify-center gap-1.5">
              <div className="flex items-center justify-center gap-1.5">
                <span className="text-[11px] text-slate-500">Need the template?</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const columns = ['name', 'phone'];
                    bodyVariables.forEach((_, idx) => {
                      columns.push(`variable_${idx + 1}`);
                    });
                    
                    const csvContent = "data:text/csv;charset=utf-8," 
                      + columns.join(",") + "\n"
                      + `John Doe,919876543210,${bodyVariables.map((_, idx) => `value_${idx + 1}`).join(",")}\n`
                      + `Jane Smith,919876543211,${bodyVariables.map((_, idx) => `value_${idx + 1}`).join(",")}`;
                    
                    const encodedUri = encodeURI(csvContent);
                    const link = document.createElement("a");
                    link.setAttribute("href", encodedUri);
                    const cleanTemplateName = templateName ? templateName.toLowerCase().replace(/[^a-z0-9]/g, "_") : "custom";
                    link.setAttribute("download", `sample_sheet_${cleanTemplateName}.csv`);
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                  }}
                  className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <FileSpreadsheet className="h-3 w-3" />
                  Download Sample CSV {bodyVariables.length > 0 ? `with ${bodyVariables.length} variables` : ''}
                </button>
              </div>
              {bodyVariables.length > 0 && (
                <div className="text-[10px] text-slate-500 text-center font-medium max-w-xs mt-1">
                  Includes headers: <span className="font-mono text-cyan-400 font-bold bg-slate-900 border border-slate-800 px-1 py-0.5 rounded">{['name', 'phone', ...bodyVariables.map((_, i) => `variable_${i+1}`)].join(', ')}</span>
                </div>
              )}
            </div>
          </>
        )}

        {status === 'loading' && (
          <div className="flex flex-col items-center py-4">
            <RefreshCw className="h-8 w-8 text-cyan-400 animate-spin mb-3" />
            <p className="text-sm font-semibold text-slate-200">Processing sheet upload...</p>
            <p className="text-xs text-slate-500 mt-1">Reading headers and normalizing row data</p>
          </div>
        )}

        {status === 'success' && (file || activeFileName) && (
          <div className="flex flex-col items-center py-2">
            <div className="p-3 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-xl mb-3">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-emerald-300">File loaded successfully!</p>
            <p className="text-xs text-slate-300 mt-1 font-mono font-medium">{file?.name || activeFileName}</p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                resetUploader();
              }}
              className="mt-4 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 hover:text-white transition-colors cursor-pointer"
            >
              Upload Different File
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center py-2">
            <div className="p-3 bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-xl mb-3">
              <AlertCircle className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-rose-300">Failed to load spreadsheet</p>
            <p className="text-xs text-rose-400 mt-1.5 max-w-xs">{errorMsg}</p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                resetUploader();
              }}
              className="mt-4 px-3.5 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 hover:text-white transition-colors"
            >
              Try Again
            </button>
          </div>
        )}
      </div>

      {/* Spreadsheet specification tips */}
      {status === 'idle' && (
        <div className="mt-3.5 bg-slate-950/80 rounded-xl p-3 border border-slate-800 flex items-start gap-2.5">
          <AlertCircle className="h-4.5 w-4.5 text-slate-500 shrink-0 mt-0.5" />
          <div className="text-[11px] text-slate-400 leading-normal">
            <span className="font-semibold text-slate-200 block mb-0.5">Required Sheet Format:</span>
            Must contain a <span className="font-mono bg-slate-900 border border-slate-800 text-cyan-300 px-1 py-0.2 rounded font-bold">name</span> and <span className="font-mono bg-slate-900 border border-slate-800 text-cyan-300 px-1 py-0.2 rounded font-bold">phone</span> (or <span className="font-mono bg-slate-900 border border-slate-800 text-cyan-300 px-1 py-0.2 rounded font-bold">phone_number</span>) header column.
            {bodyVariables.length > 0 && (
              <>
                {" "}To map template parameters, append column headers named <span className="font-mono bg-slate-900 border border-slate-800 text-cyan-300 px-1 py-0.2 rounded font-bold">variable_1</span> up to <span className="font-mono bg-slate-900 border border-slate-800 text-cyan-300 px-1 py-0.2 rounded font-bold">variable_{bodyVariables.length}</span> matching the parameters in order.
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
