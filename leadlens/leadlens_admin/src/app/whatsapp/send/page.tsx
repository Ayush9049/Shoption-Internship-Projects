'use client';

import React, { useState, useEffect, Suspense, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  fetchTemplates,
  sendCampaign,
  scheduleCampaign,
  recordCampaignLog,
  uploadHeaderImage,
  getHeaderImages,
  getSavedAudiences,
  saveAudienceToDb,
  deleteAudienceFromDb,
  SavedAudienceSheet,
  Template,
  Contact,
  CampaignPayload,
  SchedulePayload
} from '@/lib/whatsappApi';
import { useSession } from '@/lib/session';

import { FileUploadZone } from '@/components/whatsapp/FileUploadZone';
import { ContactsTable } from '@/components/whatsapp/ContactsTable';
import { SchedulerForm } from '@/components/whatsapp/SchedulerForm';
import { WhatsAppPhoneMockup } from '@/components/whatsapp/WhatsAppPhoneMockup';
import { AppShell } from '@/components/AppShell/AppShell';

import {
  Send,
  FileText,
  CalendarClock,
  Users,
  Loader2,
  AlertCircle,
  X,
  Smartphone,
  Link as LinkIcon,
  Upload,
  FileSpreadsheet,
  Trash2,
  CheckCircle2,
  ChevronDown,
  Check,
} from 'lucide-react';
import toast from 'react-hot-toast';

export type { SavedAudienceSheet };

// ----------------------------------------------------------------------
// Sub-component that does the actual work, wrapped in Suspense boundary
// ----------------------------------------------------------------------
function CampaignComposerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const templateQueryParam = searchParams.get('template');

  // App API data
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);

  // Custom media link & template variables
  const [headerMediaUrl, setHeaderMediaUrl] = useState('');
  const [bodyParameters, setBodyParameters] = useState<string[]>([]);

  // Carousel specific configurations
  const [carouselImages, setCarouselImages] = useState<string[]>([]);
  const [activeCardIndex, setActiveCardIndex] = useState(0);

  // Campaign options
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [uploading, setUploading] = useState(false);
  const [isScheduled, setIsScheduled] = useState(false);

  // Saved Audience Sheets (Excel / CSV sheets persisted in local memory for instant re-selection)
  const [savedSheets, setSavedSheets] = useState<SavedAudienceSheet[]>([]);
  const [selectedSavedSheetId, setSelectedSavedSheetId] = useState<string>('');
  const [activeFileName, setActiveFileName] = useState<string>('');

  // Dropdown open states
  const [templateDropOpen, setTemplateDropOpen] = useState(false);
  const [sheetDropOpen, setSheetDropOpen] = useState(false);
  const templateDropRef = useRef<HTMLDivElement>(null);
  const sheetDropRef = useRef<HTMLDivElement>(null);

  // Auth profile context - automatically binds campaign dispatcher to the signed-in LeadLens account
  const { session } = useSession();
  const leadLensUser = session?.user;
  const dispatcherEmail = leadLensUser?.email || '';
  const dispatcherName = leadLensUser?.full_name || 'LeadLens Admin';
  const effectiveSender = dispatcherEmail || dispatcherName || 'LeadLens Admin';

  // Schedule timing
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');

  // Page level statuses
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);

  const [recentImages, setRecentImages] = useState<any[]>([]);
  const [fetchingImages, setFetchingImages] = useState(false);

  const loadRecentImages = async () => {
    try {
      setFetchingImages(true);
      const res = await getHeaderImages();
      if (res?.message?.status) {
        setRecentImages(res.message.data || []);
      }
    } catch (err) {
      console.warn("Failed to load recent images list:", err);
    } finally {
      setFetchingImages(false);
    }
  };

  const updateHeaderOrCarouselUrl = (url: string) => {
    const carouselComp = selectedTemplate?.components.find(c => c.type === 'CAROUSEL');
    if (carouselComp) {
      const updated = [...carouselImages];
      updated[activeCardIndex] = url;
      setCarouselImages(updated);
      setHeaderMediaUrl(updated.map(u => u.trim()).join(','));
    } else {
      setHeaderMediaUrl(url);
    }
  };

  const handleHeaderImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Selected file is not an image. Please choose an image file.');
      return;
    }

    try {
      setImageUploading(true);
      const res = await uploadHeaderImage(file);

      if (res?.message?.status && (res?.message?.data || res?.file_url)) {
        const previewUrl = res?.message?.data?.preview || res?.message?.data?.file_url || res?.preview || res?.file_url || '';
        updateHeaderOrCarouselUrl(previewUrl);
        toast.success('Image uploaded to Azure successfully!');
        loadRecentImages();
      } else {
        toast.error(res?.message?.message || 'Failed to upload image.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error occurred while uploading image.');
    } finally {
      setImageUploading(false);
    }
  };

  // Load templates on startup
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const data = await fetchTemplates();
        setTemplates(data);

        // Pre-select template from query parameters if present
        if (templateQueryParam) {
          const preSelected = data.find((t) => t.name === templateQueryParam);
          if (preSelected) {
            handleSelectTemplate(preSelected);
          }
        }

        // Load recent images gallery
        loadRecentImages();
      } catch (err: any) {
        toast.error('Failed to load templates. Please verify your Meta WABA configuration.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [templateQueryParam]);

  // Load saved audience sheets from backend database, with localStorage fallback & sync
  useEffect(() => {
    let isMounted = true;

    async function loadAudiences() {
      try {
        const dbSheets = await getSavedAudiences();
        if (isMounted && Array.isArray(dbSheets)) {
          setSavedSheets(dbSheets);
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('leadlens_whatsapp_saved_audiences', JSON.stringify(dbSheets));
            } catch {}
          }
          return;
        }
      } catch (err) {
        console.warn('Could not fetch saved audiences from DB, attempting localStorage fallback:', err);
      }

      // Fallback to localStorage if offline or network error
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem('leadlens_whatsapp_saved_audiences');
          if (stored) {
            const parsed = JSON.parse(stored);
            if (isMounted && Array.isArray(parsed) && parsed.length > 0) {
              setSavedSheets(parsed);
            }
          }
        } catch (e) {
          console.warn('Failed to parse saved audience sheets from localStorage', e);
        }
      }
    }

    loadAudiences();
    return () => {
      isMounted = false;
    };
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (templateDropRef.current && !templateDropRef.current.contains(t)) setTemplateDropOpen(false);
      if (sheetDropRef.current && !sheetDropRef.current.contains(t)) setSheetDropOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Helper to initialize header image URL and body variable defaults on template change
  const handleSelectTemplate = (tpl: Template | null) => {
    setSelectedTemplate(tpl);
    if (!tpl) {
      setHeaderMediaUrl('');
      setCarouselImages([]);
      setActiveCardIndex(0);
      setBodyParameters([]);
      return;
    }

    // Initialize header media URL and carousel list
    const carouselComp = tpl.components.find(c => c.type === 'CAROUSEL');
    if (carouselComp) {
      const cardsLength = carouselComp.cards?.length || 0;
      setCarouselImages(new Array(cardsLength).fill(''));
      setActiveCardIndex(0);
      setHeaderMediaUrl('');
    } else {
      setCarouselImages([]);
      setActiveCardIndex(0);
      setHeaderMediaUrl('');
    }

    // Parse body parameters {{1}}, {{2}}...
    const bodyComp = tpl.components.find((c) => c.type === 'BODY');
    if (bodyComp?.text) {
      const matches = bodyComp.text.match(/\{\{\d+\}\}/g) || [];
      const exampleVals = bodyComp.example?.body_text?.[0] || [];
      const initParams: string[] = matches.map((_, idx) => {
        return exampleVals[idx] ? String(exampleVals[idx]) : '';
      });
      setBodyParameters(initParams);
    } else {
      setBodyParameters([]);
    }
  };

  // Handle template selection dropdown change
  const handleTemplateChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    const found = templates.find((t) => t.name === val) || null;
    handleSelectTemplate(found);
  };

  // Contacts upload callbacks
  const handleUploadStart = () => setUploading(true);
  const handleUploadEnd = () => setUploading(false);

  const handleUploadSuccess = async (newContacts: Contact[], fileName?: string) => {
    setContacts(newContacts);
    const resolvedName = fileName || `Audience_Sheet_${new Date().toISOString().slice(0, 10)}.csv`;
    setActiveFileName(resolvedName);

    // Initial fallback record
    let sheetRecord: SavedAudienceSheet = {
      id: `sheet_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      fileName: resolvedName,
      uploadedAt: new Date().toISOString(),
      contactsCount: newContacts.length,
      contacts: newContacts,
    };

    // Persist into Organization Database on Backend
    try {
      const dbSaved = await saveAudienceToDb(resolvedName, newContacts);
      if (dbSaved && dbSaved.id) {
        sheetRecord = dbSaved;
      }
    } catch (saveErr) {
      console.warn('Failed to save audience to backend database, falling back to local memory:', saveErr);
    }

    setSavedSheets((prev) => {
      const filtered = prev.filter(
        (s) => s.fileName.toLowerCase() !== resolvedName.toLowerCase() && s.id !== sheetRecord.id
      );
      const updated = [sheetRecord, ...filtered].slice(0, 50);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('leadlens_whatsapp_saved_audiences', JSON.stringify(updated));
        } catch (err) {
          console.warn('Failed to save audience sheets to localStorage', err);
        }
      }
      return updated;
    });

    setSelectedSavedSheetId(sheetRecord.id);
    toast.success(`${newContacts.length} contacts loaded and saved as "${resolvedName}"!`);
  };

  // Re-select saved sheet from dropdown
  const handleSelectSavedSheet = (sheetId: string) => {
    setSelectedSavedSheetId(sheetId);
    if (!sheetId) {
      setContacts([]);
      setActiveFileName('');
      return;
    }

    const found = savedSheets.find((s) => s.id === sheetId);
    if (found) {
      setContacts(found.contacts);
      setActiveFileName(found.fileName);
      toast.success(`Loaded ${found.contacts.length} contacts from "${found.fileName}"!`);
    }
  };

  // Clear current active sheet selection
  const handleClearSelectedSheet = () => {
    setSelectedSavedSheetId('');
    setActiveFileName('');
    setContacts([]);
  };

  // Delete saved sheet from database and storage
  const handleDeleteSavedSheet = async (sheetId: string) => {
    const sheetToDelete = savedSheets.find((s) => s.id === sheetId);

    // Call backend API to remove from database
    try {
      await deleteAudienceFromDb(sheetId);
    } catch (delErr) {
      console.warn('Failed to delete audience from backend database:', delErr);
    }

    setSavedSheets((prev) => {
      const updated = prev.filter((s) => s.id !== sheetId);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('leadlens_whatsapp_saved_audiences', JSON.stringify(updated));
        } catch {
          // ignore
        }
      }
      return updated;
    });

    if (selectedSavedSheetId === sheetId) {
      setSelectedSavedSheetId('');
      setActiveFileName('');
      setContacts([]);
    }

    toast.success(`Removed "${sheetToDelete?.fileName || 'sheet'}" from saved sheets.`);
  };

  // Remove single row from audience list
  const handleRemoveContact = (index: number) => {
    const updated = [...contacts];
    updated.splice(index, 1);
    setContacts(updated);
    toast.success('Recipient removed from broadcast.');
  };

  // Build scheduled date in ISO format with explicit IST (+05:30) offset
  const getScheduledISOString = (): string => {
    if (!scheduledDate || !scheduledTime) return '';
    return `${scheduledDate}T${scheduledTime}:00+05:30`;
  };

  // Run validation checks before confirming
  const handleTriggerSubmission = (e?: React.FormEvent) => {
    if (e && e.preventDefault) e.preventDefault();

    if (!selectedTemplate) {
      toast.error('Please choose a WhatsApp template to send.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (contacts.length === 0) {
      toast.error('Recipient list is empty. Please upload an Excel (.xlsx) or CSV audience sheet.');
      return;
    }

    // Validate media header / carousel card requirements
    const carouselComp = selectedTemplate.components.find(c => c.type === 'CAROUSEL');
    if (carouselComp) {
      const unfilledIdx = carouselImages.findIndex(img => !img || !img.trim());
      if (unfilledIdx !== -1) {
        toast.error(`Please select or upload a header image for Card ${unfilledIdx + 1} of the carousel.`);
        return;
      }
    } else {
      const headerComp = selectedTemplate.components.find((c) => c.type === 'HEADER');
      if (headerComp && ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(headerComp.format || '')) {
        if (!headerMediaUrl.trim()) {
          toast.error(`The selected template requires a header ${headerComp.format}. Please provide an image or media link.`);
          return;
        }
      }
    }

    if (isScheduled) {
      if (!scheduledDate || !scheduledTime) {
        toast.error('Please pick a date and time in IST to schedule the broadcast.');
        return;
      }

      const [year, month, day] = scheduledDate.split('-').map(Number);
      const [hours, minutes] = scheduledTime.split(':').map(Number);
      const targetDate = new Date(year, month - 1, day, hours, minutes);
      const nowIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));

      if (targetDate.getTime() <= nowIST.getTime()) {
        toast.error('Schedule date and time must be in the future (IST).');
        return;
      }
    }

    // Open confirmation dialogue
    setShowConfirmDialog(true);
  };

  // Fire campaign action (Send Now or Schedule)
  const handleConfirmSend = async () => {
    setShowConfirmDialog(false);
    setSubmitting(true);

    const activeSender = effectiveSender;
    const carouselComp = selectedTemplate?.components.find(c => c.type === 'CAROUSEL');
    const finalMediaUrl = carouselComp
      ? carouselImages.filter(Boolean).join(',')
      : headerMediaUrl.trim();

    try {
      if (isScheduled) {
        const payload: SchedulePayload = {
          contacts,
          template_name: selectedTemplate!.name,
          language_code: selectedTemplate!.language || 'en_US',
          scheduled_at: getScheduledISOString(),
          sender_name: activeSender,
          header_media_url: finalMediaUrl || undefined,
          body_parameters: bodyParameters.length > 0 ? bodyParameters : undefined,
          skip_warrior_assignment: true,
        };

        const res = await scheduleCampaign(payload);
        const formattedDate = new Date(res.scheduled_at).toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        });
        toast.success(`Broadcast scheduled for ${formattedDate} IST`);
        router.push('/whatsapp/scheduled');
      } else {
        const payload: CampaignPayload = {
          contacts,
          template_name: selectedTemplate!.name,
          language_code: selectedTemplate!.language || 'en_US',
          sender_name: activeSender,
          header_media_url: finalMediaUrl || undefined,
          body_parameters: bodyParameters.length > 0 ? bodyParameters : undefined,
          skip_warrior_assignment: true,
        };

        const res = await sendCampaign(payload);
        const { total, success, failed } = res.summary;

        if (failed === 0) {
          toast.success(`Success! Broadcasted message to all ${success} contacts!`, { duration: 5000 });
        } else {
          toast.success(`Sent to ${success} contacts (${failed} failed).`, { duration: 6000 });
        }

        // Record campaign to tenant database
        try {
          await recordCampaignLog({
            campaign_id: (res as any)?.campaign_id || `cmp_${Date.now()}`,
            template_name: selectedTemplate!.name,
            language_code: selectedTemplate!.language || 'en_US',
            sender_name: activeSender,
            header_media_url: headerMediaUrl.trim() || undefined,
            body_parameters: bodyParameters.length > 0 ? bodyParameters : undefined,
            total_count: total,
            success_count: success,
            failed_count: failed,
            status: failed === 0 ? 'completed' : (success > 0 ? 'partially_failed' : 'failed'),
            recipients: (res.results || []).map((r: any) => ({
              recipient_name: r.name,
              phone_number: r.phone,
              status: r.status === 'success' ? 'Sent' : 'Failed',
              message_id: r.message_id,
              error_log: r.error,
            })),
          });
        } catch (logErr) {
          console.warn('Failed to record broadcast to tenant DB:', logErr);
        }

        // Reset recipients list
        setContacts([]);
        setActiveFileName('');
        setSelectedSavedSheetId('');
      }
    } catch (err: any) {
      toast.error(err.message || 'Broadcast failed. Please check your Meta API connection.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] gap-3">
        <Loader2 className="h-8 w-8 text-cyan-400 animate-spin" />
        <p className="text-sm font-semibold text-slate-400 font-sans">Loading broadcast composer...</p>
      </div>
    );
  }

  // Check how many variables exist in template body
  const bodyComp = selectedTemplate?.components.find((c) => c.type === 'BODY');
  const bodyVarMatches = bodyComp?.text ? (bodyComp.text.match(/\{\{\d+\}\}/g) || []) : [];

  // Check if template requires media header or carousel images
  const carouselComp = selectedTemplate?.components.find(c => c.type === 'CAROUSEL');
  const headerComp = selectedTemplate?.components.find(c => c.type === 'HEADER');
  const hasMediaHeader = !!carouselComp || (!!headerComp && ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(headerComp.format || ''));

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Send className="h-5 w-5 text-cyan-400" />
            Send WhatsApp Broadcast
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Choose a verified template, drop your Excel or CSV sheet of contacts, and broadcast directly.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-900/80 border border-slate-800 px-3 py-1.5 rounded-xl self-start sm:self-auto">
          <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
          <span>Broadcasting as: <strong className="text-white">{effectiveSender}</strong></span>
        </div>
      </div>

      {/* Main Grid View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Side: Simple 3-step setup form */}
        <form noValidate onSubmit={handleTriggerSubmission} className="lg:col-span-7 space-y-6">

          {/* Step 1: Template selection */}
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4.5 w-4.5 text-cyan-400" />
              <h4 className="font-bold text-white text-sm">Step 1: Select Message Template</h4>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                Template Layout
              </label>
              <div className="relative" ref={templateDropRef}>
                <button
                  type="button"
                  onClick={() => setTemplateDropOpen(!templateDropOpen)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                    selectedTemplate
                      ? 'bg-[#11203B] text-blue-300 border-blue-500/40'
                      : 'bg-[#090F1E] text-slate-400 border-slate-700/60 hover:bg-[#0E172C]'
                  }`}
                >
                  <span className="truncate">
                    {selectedTemplate ? `${selectedTemplate.name.replace(/_/g, ' ')} (${selectedTemplate.language})` : '-- Choose template --'}
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 ml-2 transition-transform ${templateDropOpen ? 'rotate-180' : ''}`} />
                </button>
                {templateDropOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-full bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                    <div className="max-h-60 overflow-y-auto space-y-0.5">
                      <button
                        type="button"
                        onClick={() => { handleSelectTemplate(null); setTemplateDropOpen(false); }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                          !selectedTemplate ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-[#121E36]'
                        }`}
                      >
                        <span>-- Choose template --</span>
                        {!selectedTemplate && <Check className="w-3.5 h-3.5" />}
                      </button>
                      {templates.map((tpl) => {
                        const isSelected = selectedTemplate?.name === tpl.name;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => { handleSelectTemplate(tpl); setTemplateDropOpen(false); }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors capitalize ${
                              isSelected ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-[#121E36]'
                            }`}
                          >
                            <span className="truncate">{tpl.name.replace(/_/g, ' ')}</span>
                            <span className={`text-[10px] ml-2 shrink-0 ${isSelected ? 'text-blue-200' : 'text-slate-500'}`}>
                              {tpl.language}
                            </span>
                            {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Step 1b: Header Media / Carousel Images (only shown when template requires media) */}
          {hasMediaHeader && (
            <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <LinkIcon className="h-4.5 w-4.5 text-cyan-400" />
                  <h4 className="font-bold text-white text-sm">
                    {carouselComp ? 'Carousel Card Images' : 'Header Image'}
                  </h4>
                </div>
                {selectedTemplate && (
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${carouselComp
                    ? (carouselImages.every(img => img && img.trim()) ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30' : 'bg-amber-500/10 text-amber-400 border border-amber-500/30')
                    : (headerMediaUrl.trim() ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30' : 'bg-amber-500/10 text-amber-400 border border-amber-500/30')
                    }`}>
                    {carouselComp
                      ? (carouselImages.every(img => img && img.trim()) ? '✓ All cards configured' : '⚠ Card image needed')
                      : (headerMediaUrl.trim() ? '✓ Image URL set' : '⚠ Image required')
                    }
                  </span>
                )}
              </div>

              {/* Carousel card tabs selector */}
              {carouselComp && (
                <div className="flex flex-wrap gap-2 border-b border-slate-800/80 pb-3">
                  {carouselImages.map((imgUrl, idx) => {
                    const isActive = activeCardIndex === idx;
                    const isConfigured = !!imgUrl;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveCardIndex(idx)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${isActive
                          ? 'bg-linear-to-r from-blue-600 to-cyan-600 text-white shadow-md'
                          : isConfigured
                            ? 'bg-cyan-950/40 text-cyan-300 border border-cyan-800/50'
                            : 'bg-slate-900 text-slate-400 border border-slate-800 hover:bg-slate-800'
                          }`}
                      >
                        Card {idx + 1} {isConfigured ? '✓' : ''}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-3">
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {carouselComp
                    ? `Upload Image for Card ${activeCardIndex + 1}`
                    : 'Upload Header Image'
                  }
                </label>

                {/* If image set, show preview */}
                {(carouselComp ? carouselImages[activeCardIndex] : headerMediaUrl) ? (
                  <div className="space-y-2">
                    <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950 h-44 w-full flex items-center justify-center">
                      <img
                        src={carouselComp ? carouselImages[activeCardIndex] : headerMediaUrl}
                        alt="Header preview"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 font-mono truncate max-w-xs">
                        {carouselComp ? carouselImages[activeCardIndex] : headerMediaUrl}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateHeaderOrCarouselUrl('')}
                        className="text-rose-400 hover:text-rose-300 text-xs font-bold transition-colors cursor-pointer"
                      >
                        Remove & Replace
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-all hover:border-cyan-500/50 hover:bg-cyan-950/10 border-slate-800 bg-slate-950/40">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleHeaderImageUpload}
                      disabled={imageUploading}
                      className="hidden"
                    />
                    {imageUploading ? (
                      <div className="flex flex-col items-center space-y-2">
                        <Loader2 className="h-6 w-6 text-cyan-400 animate-spin" />
                        <p className="text-xs text-slate-400 font-medium">Uploading image...</p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center space-y-2">
                        <div className="h-10 w-10 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-cyan-400">
                          <Upload className="h-5 w-5" />
                        </div>
                        <p className="text-xs text-slate-200 font-semibold">Click to upload header image</p>
                        <p className="text-[10px] text-slate-500">Supports PNG, JPG, JPEG</p>
                      </div>
                    )}
                  </label>
                )}

                {/* Gallery of recently uploaded images */}
                {recentImages.length > 0 && (
                  <div className="pt-3 border-t border-slate-800/80">
                    <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Or select from recently uploaded:
                    </span>
                    <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
                      {recentImages.slice(0, 15).map((img, idx) => {
                        const full_preview_url = img.preview || img.file_url || '';
                        const isSelected = carouselComp
                          ? carouselImages[activeCardIndex] === full_preview_url
                          : headerMediaUrl === full_preview_url;

                        return (
                          <button
                            key={img.name || idx}
                            type="button"
                            onClick={() => updateHeaderOrCarouselUrl(full_preview_url)}
                            className={`h-16 w-20 rounded-lg border-2 overflow-hidden flex-shrink-0 relative transition-all ${isSelected
                              ? 'border-cyan-400 shadow-md ring-1 ring-cyan-400/50 scale-95'
                              : 'border-slate-800 hover:border-slate-700'
                              }`}
                            title={img.file_name}
                          >
                            <img
                              src={full_preview_url}
                              alt={img.file_name || 'Header preview'}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 2: Contact List sheet parsing */}
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/60 pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-4.5 w-4.5 text-cyan-400" />
                <h4 className="font-bold text-white text-sm">Step 2: Drop Audience Excel or CSV</h4>
              </div>

              {/* Saved Audience Sheets Dropdown */}
              <div className="flex items-center gap-2">
                <div className="relative" ref={sheetDropRef}>
                  <button
                    type="button"
                    onClick={() => { if (savedSheets.length > 0) setSheetDropOpen(!sheetDropOpen); }}
                    disabled={savedSheets.length === 0}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all ${
                      savedSheets.length === 0
                        ? 'bg-slate-950/80 border-slate-800 opacity-60 cursor-not-allowed'
                        : selectedSavedSheetId
                        ? 'bg-[#11203B] border-blue-500/40 cursor-pointer hover:bg-[#162840]'
                        : 'bg-slate-950/80 border-slate-800 cursor-pointer hover:bg-slate-900'
                    }`}
                    title={savedSheets.length === 0 ? 'No saved sheets available yet.' : 'Select a previously uploaded contact sheet'}
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">Saved Sheets:</span>
                    <span className={`text-xs font-mono font-medium truncate max-w-[150px] sm:max-w-[200px] ${selectedSavedSheetId ? 'text-blue-300' : 'text-slate-400'}`}>
                      {savedSheets.length === 0
                        ? '-- No saved sheets --'
                        : selectedSavedSheetId
                        ? (savedSheets.find((s) => s.id === selectedSavedSheetId)?.fileName || 'Selected')
                        : `-- Choose (${savedSheets.length}) --`}
                    </span>
                    {savedSheets.length > 0 && (
                      <ChevronDown className={`h-3.5 w-3.5 text-slate-400 shrink-0 transition-transform ${sheetDropOpen ? 'rotate-180' : ''}`} />
                    )}
                  </button>
                  {sheetDropOpen && (
                    <div className="absolute right-0 top-full mt-1.5 w-72 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                      <div className="max-h-56 overflow-y-auto space-y-0.5">
                        <button
                          type="button"
                          onClick={() => { handleSelectSavedSheet(''); setSheetDropOpen(false); }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                            !selectedSavedSheetId ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-[#121E36]'
                          }`}
                        >
                          <span>-- Choose saved sheet --</span>
                          {!selectedSavedSheetId && <Check className="w-3.5 h-3.5" />}
                        </button>
                        {savedSheets.map((sheet) => {
                          const isSelected = selectedSavedSheetId === sheet.id;
                          return (
                            <button
                              key={sheet.id}
                              type="button"
                              onClick={() => { handleSelectSavedSheet(sheet.id); setSheetDropOpen(false); }}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                                isSelected ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-[#121E36]'
                              }`}
                            >
                              <span className="truncate font-mono">{sheet.fileName}</span>
                              <span className={`text-[10px] ml-2 shrink-0 ${isSelected ? 'text-blue-200' : 'text-slate-500'}`}>
                                {sheet.contactsCount} leads
                              </span>
                              {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {selectedSavedSheetId && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleClearSelectedSheet}
                      className="text-slate-400 hover:text-white p-1 rounded-md transition-colors hover:bg-slate-800 cursor-pointer"
                      title="Clear active sheet"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSavedSheet(selectedSavedSheetId)}
                      className="text-rose-400/80 hover:text-rose-300 p-1 rounded-md transition-colors hover:bg-rose-950/40 cursor-pointer"
                      title="Delete from saved list"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <FileUploadZone
              onUploadSuccess={handleUploadSuccess}
              onUploadStart={handleUploadStart}
              onUploadEnd={handleUploadEnd}
              templateName={selectedTemplate?.name}
              bodyVariables={bodyVarMatches}
              activeFileName={activeFileName}
              onResetFile={handleClearSelectedSheet}
            />

            {/* Recipients Table list */}
            {contacts.length > 0 && (
              <div className="pt-2">
                <ContactsTable
                  contacts={contacts}
                  onRemoveContact={handleRemoveContact}
                />
              </div>
            )}
          </div>

          {/* Step 3: Scheduling */}
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4.5 w-4.5 text-cyan-400" />
                <h4 className="font-bold text-white text-sm">Step 3: Delivery Options</h4>
              </div>

              {/* Toggle Switch */}
              <label className="relative inline-flex items-center cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isScheduled}
                  onChange={(e) => setIsScheduled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-800 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                <span className="ml-2.5 text-xs font-bold text-slate-300">
                  {isScheduled ? 'Schedule for Later' : 'Send Immediately'}
                </span>
              </label>
            </div>

            <SchedulerForm
              scheduledDate={scheduledDate}
              scheduledTime={scheduledTime}
              onDateChange={setScheduledDate}
              onTimeChange={setScheduledTime}
              isActive={isScheduled}
            />
          </div>

          {/* Action trigger button */}
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => handleTriggerSubmission()}
              disabled={submitting || uploading}
              className={`w-full sm:w-auto px-7 py-3.5 font-extrabold text-sm text-white rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${uploading || submitting
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                : 'bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 shadow-blue-900/30'
                }`}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  {isScheduled ? 'Scheduling Broadcast...' : 'Broadcasting Messages...'}
                </>
              ) : isScheduled ? (
                <>
                  <CalendarClock className="h-4.5 w-4.5" />
                  Schedule Broadcast ({contacts.length} recipients)
                </>
              ) : (
                <>
                  <Send className="h-4.5 w-4.5" />
                  Send Broadcast ({contacts.length} recipients)
                </>
              )}
            </button>
          </div>
        </form>

        {/* Right Side: Live phone preview mockup */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-8">
          <div className="flex items-center gap-2 px-1">
            <Smartphone className="h-4.5 w-4.5 text-cyan-400" />
            <span className="font-extrabold text-sm text-white">Live Phone Preview</span>
          </div>

          <WhatsAppPhoneMockup
            template={selectedTemplate}
            headerMediaUrl={headerMediaUrl}
            bodyParameters={bodyParameters}
          />
        </div>
      </div>

      {/* Campaign Confirmation Modal */}
      {showConfirmDialog && selectedTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-400">
                <AlertCircle className="h-5 w-5" />
                <h3 className="font-extrabold text-white text-base">Confirm Broadcast</h3>
              </div>
              <button
                onClick={() => setShowConfirmDialog(false)}
                className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="text-xs text-slate-300 space-y-3 leading-relaxed">
              <p>You are about to broadcast this WhatsApp message to the uploaded contacts:</p>

              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2.5 font-sans">
                <div className="flex justify-between">
                  <span className="font-medium text-slate-400">Template:</span>
                  <span className="font-bold text-white capitalize">{selectedTemplate.name.replace(/_/g, ' ')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium text-slate-400">Audience:</span>
                  <span className="font-bold text-cyan-400">{contacts.length} recipients</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium text-slate-400">Delivery:</span>
                  <span className={`font-bold ${isScheduled ? 'text-cyan-400' : 'text-blue-400'}`}>
                    {isScheduled ? 'Scheduled Broadcast' : 'Instant Broadcast'}
                  </span>
                </div>
                {isScheduled && (
                  <div className="flex justify-between">
                    <span className="font-medium text-slate-400">Date & Time (IST):</span>
                    <span className="font-bold text-cyan-300">{scheduledDate} at {scheduledTime} IST</span>
                  </div>
                )}
              </div>

              <p className="text-[10px] text-slate-500 italic">
                Messages will be sent directly via WhatsApp Cloud API to the recipients listed in your uploaded sheet.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmDialog(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-300 bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-700 hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSend}
                className="px-5 py-2 text-xs font-extrabold text-white rounded-xl shadow-lg bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 shadow-blue-900/30 transition-all cursor-pointer"
              >
                Confirm & Send
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SendCampaignPage() {
  return (
    <AppShell
      title="WhatsApp Broadcast"
      subtitle="Select a template, drop your Excel sheet of contacts, and broadcast directly."
    >
      <Suspense fallback={
        <div className="flex flex-col items-center justify-center min-h-[450px] gap-3">
          <Loader2 className="h-8 w-8 text-cyan-400 animate-spin" />
          <p className="text-sm font-semibold text-slate-400 font-sans">Loading broadcast composer...</p>
        </div>
      }>
        <CampaignComposerContent />
      </Suspense>
    </AppShell>
  );
}