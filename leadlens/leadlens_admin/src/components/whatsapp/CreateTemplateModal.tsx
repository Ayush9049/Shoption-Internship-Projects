'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  Image as ImageIcon,
  ExternalLink,
  Loader2,
  Sparkles,
  Layers,
  FileText,
  AlertCircle,
  CheckCircle2,
  Upload,
  Globe,
  Tag,
  Phone,
  ShoppingBag,
  ArrowRight,
  ArrowLeft,
  Copy,
  Info
} from 'lucide-react';
import {
  createTemplate,
  editTemplate,
  uploadHeaderImage,
  Template,
  TemplateComponent,
  CreateStandardTemplatePayload,
  CreateCatalogueTemplatePayload,
  CreateCallPermissionTemplatePayload,
  TemplateButtonInput
} from '@/lib/whatsappApi';
import { WhatsAppPhoneMockup } from './WhatsAppPhoneMockup';
import toast from 'react-hot-toast';

interface CreateTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onOpenCarousel: () => void;
  templates?: Template[];
  editTemplateData?: Template | null;
}

const META_LANGUAGES = [
  { code: 'en_US', label: 'English (US)' },
  { code: 'hi', label: 'Hindi (हिंदी)' },
  { code: 'mr', label: 'Marathi (मराठी)' },
  { code: 'gu', label: 'Gujarati (ગુજરાતી)' },
  { code: 'ta', label: 'Tamil (தமிழ்)' },
  { code: 'te', label: 'Telugu (తెలుగు)' },
  { code: 'kn', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'bn', label: 'Bengali (বাংলা)' },
];

const SAMPLE_MEDIA_HEADERS = [
  { label: 'Auto Promotion Image', url: 'https://uaterp.gbru.in/files/mobile_auto_promotion.jpeg' },
  { label: 'Solar Camera Image', url: 'https://uaterp.gbru.in/files/solar_camera_promotion.jpeg' },
  { label: 'Seeder Machine Image', url: 'https://uaterp.gbru.in/files/seeder_promotion.jpeg' },
];

export const CreateTemplateModal: React.FC<CreateTemplateModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onOpenCarousel,
  templates = [],
  editTemplateData = null,
}) => {
  // Step state: 1 = Picker (Category + Structure), 2 = Builder Form
  const [step, setStep] = useState<1 | 2>(1);

  const mostRecentTemplate = templates && templates.length > 0 ? templates[0] : null;

  // Step 1: Category & Structure Selection
  const [category, setCategory] = useState<'MARKETING' | 'UTILITY' | 'AUTHENTICATION'>('MARKETING');
  const [structureType, setStructureType] = useState<'standard' | 'carousel' | 'catalogue' | 'call_permission'>('standard');

  // Step 2: Form State
  const [templateName, setTemplateName] = useState('new_promo_template');
  const [language, setLanguage] = useState('en_US');

  // Header State
  const [headerType, setHeaderType] = useState<'NONE' | 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT'>('NONE');
  const [headerText, setHeaderText] = useState('');
  const [headerMediaUrl, setHeaderMediaUrl] = useState('');

  // Body & Variables State
  const [bodyText, setBodyText] = useState(
    'Hello {{1}}!\nThank you for choosing GBRU Products. Your order {{2}} is confirmed.\n\nVisit our store for special offers!'
  );
  const [detectedVars, setDetectedVars] = useState<string[]>([]);
  const [variableExamples, setVariableExamples] = useState<{ [key: string]: string }>({});

  // Footer & Buttons State
  const [footerText, setFooterText] = useState('GBRU Industries • Quality Guaranteed');
  const [buttons, setButtons] = useState<TemplateButtonInput[]>([
    { type: 'QUICK_REPLY', text: 'Interested' },
    { type: 'URL', text: 'Visit Website', url: 'https://gbru.shoption.in' }
  ]);

  // Catalogue specific state
  const [catalogId, setCatalogId] = useState('CATALOG_DEFAULT_01');

  // UI status states
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Pre-fill form when editTemplateData is passed
  useEffect(() => {
    if (!isOpen) return;

    if (editTemplateData) {
      setStep(2);
      setTemplateName(editTemplateData.name);
      setCategory((editTemplateData.category as any) || 'MARKETING');
      setLanguage(editTemplateData.language || 'en_US');

      const headerComp = editTemplateData.components.find((c) => c.type === 'HEADER');
      if (headerComp) {
        setHeaderType((headerComp.format as any) || 'TEXT');
        if (headerComp.format === 'TEXT') {
          setHeaderText(headerComp.text || '');
        } else if (headerComp.example?.header_handle?.[0]) {
          setHeaderMediaUrl(headerComp.example.header_handle[0]);
        }
      } else {
        setHeaderType('NONE');
      }

      const bodyComp = editTemplateData.components.find((c) => c.type === 'BODY');
      if (bodyComp?.text) {
        setBodyText(bodyComp.text);
      }

      const footerComp = editTemplateData.components.find((c) => c.type === 'FOOTER');
      if (footerComp?.text) {
        setFooterText(footerComp.text);
      }

      const buttonsComp = editTemplateData.components.find((c) => c.type === 'BUTTONS');
      if (buttonsComp?.buttons) {
        setButtons(buttonsComp.buttons as any);
      }
    } else {
      setStep(1);
      setCategory('MARKETING');
      setStructureType('standard');
      setErrorMessage(null);
    }
  }, [isOpen, editTemplateData]);

  if (!isOpen) return null;

  // Format template name input (lowercase, underscores only)
  const handleNameChange = (val: string) => {
    const formatted = val.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
    setTemplateName(formatted);
  };

  // Button management
  const handleAddButton = (type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER' | 'COPY_CODE') => {
    if (buttons.length >= 3 && type === 'QUICK_REPLY') {
      toast.error('WhatsApp templates support a maximum of 3 quick reply buttons.');
      return;
    }
    if (buttons.length >= 10) {
      toast.error('Maximum of 10 total buttons allowed per Meta policy.');
      return;
    }

    if (type === 'QUICK_REPLY') {
      setButtons([...buttons, { type: 'QUICK_REPLY', text: 'Contact Us' }]);
    } else if (type === 'URL') {
      setButtons([...buttons, { type: 'URL', text: 'Visit Website', url: 'https://gbru.shoption.in' }]);
    } else if (type === 'PHONE_NUMBER') {
      setButtons([...buttons, { type: 'PHONE_NUMBER', text: 'Call Us', phone_number: '+919876543210' }]);
    } else if (type === 'COPY_CODE') {
      setButtons([...buttons, { type: 'COPY_CODE', text: 'Copy Offer Code', example_code: 'DISCOUNT20' }]);
    }
  };

  const handleRemoveButton = (idx: number) => {
    setButtons(buttons.filter((_, i) => i !== idx));
  };

  const handleButtonChange = (idx: number, field: keyof TemplateButtonInput, val: string) => {
    const updated = [...buttons];
    updated[idx] = { ...updated[idx], [field]: val };
    setButtons(updated);
  };

  // Custom Image Upload handler
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingImage(true);
      const res = await uploadHeaderImage(file);
      let rawPath =
        res?.message?.file_url ||
        res?.message?.preview ||
        res?.message?.data?.preview ||
        res?.message?.data?.file_url ||
        (typeof res?.message === 'string' ? res.message : null) ||
        res?.file_url ||
        res?.preview ||
        res?.url;

      if (!rawPath) {
        throw new Error('Server did not return a valid file preview URL.');
      }

      let imageUrl = rawPath;
      if (rawPath.startsWith('/')) {
        const erpBaseUrl = process.env.NEXT_PUBLIC_ERP_BASE_URL || '';
        imageUrl = `${erpBaseUrl}${rawPath}`;
      }
      setHeaderMediaUrl(imageUrl);
      toast.success('Header file uploaded successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  // Pre-fill form from a given template skeleton
  const loadSkeletonFromTemplate = (tpl: Template) => {
    setCategory((tpl.category as any) || 'MARKETING');
    setLanguage(tpl.language || 'en_US');

    // Generate a fresh template name variant based on recent template name
    const baseName = tpl.name.toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const cleanBaseName = baseName.replace(/_v\d+$/, '').replace(/_copy\d*$/, '');
    setTemplateName(`${cleanBaseName}_v${Math.floor(Math.random() * 90) + 10}`);

    const headerComp = tpl.components.find((c) => c.type === 'HEADER');
    if (headerComp) {
      setHeaderType((headerComp.format as any) || 'NONE');
      if (headerComp.format === 'TEXT') {
        setHeaderText(headerComp.text || '');
      } else if (headerComp.example?.header_handle?.[0]) {
        setHeaderMediaUrl(headerComp.example.header_handle[0]);
      }
    } else {
      setHeaderType('NONE');
    }

    const bodyComp = tpl.components.find((c) => c.type === 'BODY');
    if (bodyComp?.text) {
      setBodyText(bodyComp.text);
    }

    const footerComp = tpl.components.find((c) => c.type === 'FOOTER');
    if (footerComp?.text) {
      setFooterText(footerComp.text);
    }

    const buttonsComp = tpl.components.find((c) => c.type === 'BUTTONS');
    if (buttonsComp?.buttons) {
      setButtons(buttonsComp.buttons as any);
    }

    // Detect structure type
    if (tpl.components.some((c) => c.type === 'CAROUSEL')) {
      onClose();
      onOpenCarousel();
      return;
    } else if (buttonsComp?.buttons?.some((b: any) => b.type === 'CATALOG')) {
      setStructureType('catalogue');
    } else if (buttonsComp?.buttons?.some((b: any) => b.type === 'VOICE_CALL')) {
      setStructureType('call_permission');
    } else {
      setStructureType('standard');
    }

    setStep(2);
    toast.success(`Loaded skeleton from recent template "${tpl.name}"!`);
  };

  // Step 1 -> Step 2 transition
  const handleProceedToForm = () => {
    if (structureType === 'carousel') {
      onClose();
      onOpenCarousel();
      return;
    }

    // Default defaults per structure
    if (structureType === 'catalogue') {
      setCategory('MARKETING');
      setBodyText('Explore our latest product catalogue below! Tap "View catalog" to browse and order.');
    } else if (structureType === 'call_permission') {
      setCategory('UTILITY');
      setBodyText('Would you like to speak directly with a customer representative on WhatsApp regarding your inquiry?');
    }

    setStep(2);
  };

  // Form submission
  const handleSubmit = async () => {
    if (!templateName.trim()) {
      toast.error('Please enter a valid template name.');
      return;
    }
    if (!bodyText.trim()) {
      toast.error('Please enter template body text.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage(null);

      const varArray = detectedVars.map((v) => variableExamples[v] || `Sample_${v}`);

      let payload: any;

      if (structureType === 'catalogue') {
        payload = {
          template_type: 'catalogue',
          name: templateName,
          category: 'MARKETING',
          language: language,
          body_text: bodyText,
          variable_examples: varArray,
          footer_text: footerText,
          catalog_id: catalogId
        } as CreateCatalogueTemplatePayload;
      } else if (structureType === 'call_permission') {
        payload = {
          template_type: 'call_permission',
          name: templateName,
          category: 'UTILITY',
          language: language,
          body_text: bodyText,
          variable_examples: varArray,
          footer_text: footerText
        } as CreateCallPermissionTemplatePayload;
      } else {
        payload = {
          template_type: 'standard',
          name: templateName,
          category: category,
          language: language,
          header_type: headerType,
          header_text: headerText,
          header_media_url: headerMediaUrl,
          body_text: bodyText,
          variable_examples: varArray,
          footer_text: footerText,
          buttons: buttons
        } as CreateStandardTemplatePayload;
      }

      if (editTemplateData?.id) {
        const res = await editTemplate(editTemplateData.id, payload);
        toast.success(res.message || 'Template updated on Meta successfully!');
      } else {
        const res = await createTemplate(payload);
        toast.success(res.message || 'Template submitted to Meta successfully!');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred during template processing.');
      toast.error(err.message || 'Template processing failed.');
    } finally {
      setSubmitting(false);
    }
  };

  // Build temporary Template object for live WhatsApp phone mockup preview
  const previewComponents: TemplateComponent[] = [];

  if (structureType === 'standard') {
    if (headerType === 'TEXT' && headerText) {
      previewComponents.push({ type: 'HEADER', format: 'TEXT', text: headerText });
    } else if (headerType !== 'NONE') {
      previewComponents.push({ type: 'HEADER', format: headerType });
    }
  }

  previewComponents.push({ type: 'BODY', text: bodyText });

  if (footerText) {
    previewComponents.push({ type: 'FOOTER', text: footerText });
  }

  if (structureType === 'catalogue') {
    previewComponents.push({
      type: 'BUTTONS',
      buttons: [{ type: 'CATALOG', text: 'View catalog' }]
    });
  } else if (structureType === 'call_permission') {
    previewComponents.push({
      type: 'BUTTONS',
      buttons: [{ type: 'VOICE_CALL', text: 'Allow call' }]
    });
  } else if (buttons.length > 0) {
    previewComponents.push({
      type: 'BUTTONS',
      buttons: buttons.map((b) => ({
        type: b.type,
        text: b.text,
        url: b.url,
        phone_number: b.phone_number
      }))
    });
  }

  const liveMockTemplate: Template = {
    id: 'preview_id',
    name: templateName || 'template_preview',
    status: 'APPROVED',
    category: category,
    language: language,
    components: previewComponents
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto animate-fade-in">
      <div className="bg-slate-900 rounded-2xl shadow-2xl border border-slate-800 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden text-slate-100">
        {/* Modal Top Bar */}
        <div className="px-6 py-4 bg-linear-to-r from-blue-900/60 via-slate-900 to-cyan-950/60 border-b border-slate-800 text-white flex items-center justify-between shrink-0 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-blue-600/20 flex items-center justify-center border border-blue-500/30">
              <Sparkles className="h-5 w-5 text-cyan-400" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight text-white">Create WhatsApp Template</h3>
              <p className="text-xs text-slate-400 font-medium">
                {step === 1 ? 'Step 1 of 2: Select Category & Structure' : `Step 2 of 2: Edit Template (${structureType.toUpperCase()})`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Main Body */}
        <div className="flex-1 overflow-y-auto">
          {step === 1 ? (
            /* STEP 1: CATEGORY & STRUCTURE TYPE PICKER */
            <div className="p-6 md:p-8 space-y-8 max-w-4xl mx-auto">
              {/* Creation Starting Point Banner */}
              <div className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-5 text-white shadow-xl space-y-4 relative overflow-hidden backdrop-blur-md">
                <div className="absolute -top-12 -right-12 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h4 className="text-xs font-extrabold flex items-center gap-2 text-emerald-400 uppercase tracking-wider">
                      <Sparkles className="h-4 w-4 text-amber-400" />
                      Template Creation Option
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5 font-medium">
                      Start building from scratch or retrieve the skeleton of your most recently submitted template.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Option A: Start from Scratch */}
                  <div className="bg-slate-800/60 backdrop-blur-md rounded-xl p-4 border border-slate-700/80 flex flex-col justify-between space-y-3 hover:border-slate-600 transition-all">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-black uppercase text-emerald-400 tracking-wider flex items-center gap-1.5">
                          <FileText className="h-3.5 w-3.5" /> Start from Scratch
                        </span>
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full font-extrabold uppercase">
                          Blank Slate
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed font-medium">
                        Configure category and structure below to build a brand-new custom template from scratch.
                      </p>
                    </div>
                  </div>

                  {/* Option B: Retrieve Last Submitted Template */}
                  {mostRecentTemplate ? (
                    <div className="bg-slate-800/80 backdrop-blur-md rounded-xl p-4 border border-amber-500/30 flex flex-col justify-between space-y-3 shadow-lg shadow-amber-950/20">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-black uppercase text-amber-300 tracking-wider flex items-center gap-1.5">
                            <Copy className="h-3.5 w-3.5 text-amber-300" /> Retrieve Last Submitted
                          </span>
                          <span className="text-[10px] bg-amber-400/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full font-extrabold uppercase">
                            {mostRecentTemplate.status}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-white truncate">{mostRecentTemplate.name}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Category: <span className="font-semibold text-slate-200">{mostRecentTemplate.category}</span> | Lang: <span className="font-semibold text-slate-200">{mostRecentTemplate.language}</span>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => loadSkeletonFromTemplate(mostRecentTemplate)}
                        className="w-full py-2 px-3 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-extrabold rounded-lg text-xs transition-all flex items-center justify-center gap-2 shadow-md active:scale-98 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-slate-950" />
                        Retrieve Recent Template Skeleton
                      </button>
                    </div>
                  ) : (
                    <div className="bg-slate-800/40 rounded-xl p-4 border border-slate-800 flex flex-col justify-center text-center">
                      <p className="text-xs text-slate-500 font-medium">No previous template found to retrieve skeleton from.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Category Picker Tabs (Step A) */}
              <div>
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Tag className="h-4 w-4 text-emerald-400" />
                  Step A — Choose Template Category
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('MARKETING');
                      if (structureType === 'call_permission') setStructureType('standard');
                    }}
                    className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer ${category === 'MARKETING'
                      ? 'border-emerald-500/90 bg-emerald-950/40 ring-1 ring-emerald-500/30 shadow-lg shadow-emerald-950/30'
                      : 'border-slate-800 bg-slate-800/40 hover:bg-slate-800/70 hover:border-slate-700'
                      }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-xs font-extrabold uppercase tracking-wide ${category === 'MARKETING' ? 'text-emerald-400' : 'text-slate-200'}`}>
                          Marketing
                        </span>
                        {category === 'MARKETING' && (
                          <span className="h-2 w-2 rounded-full bg-emerald-400 ring-4 ring-emerald-500/20" />
                        )}
                      </div>
                      <p className={`text-xs font-medium leading-relaxed ${category === 'MARKETING' ? 'text-slate-300' : 'text-slate-400'}`}>
                        Promote offers, products, announcements, and re-engage customers.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCategory('UTILITY');
                      if (structureType === 'catalogue') setStructureType('standard');
                    }}
                    className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer ${category === 'UTILITY'
                      ? 'border-emerald-500/90 bg-emerald-950/40 ring-1 ring-emerald-500/30 shadow-lg shadow-emerald-950/30'
                      : 'border-slate-800 bg-slate-800/40 hover:bg-slate-800/70 hover:border-slate-700'
                      }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-xs font-extrabold uppercase tracking-wide ${category === 'UTILITY' ? 'text-emerald-400' : 'text-slate-200'}`}>
                          Utility
                        </span>
                        {category === 'UTILITY' && (
                          <span className="h-2 w-2 rounded-full bg-emerald-400 ring-4 ring-emerald-500/20" />
                        )}
                      </div>
                      <p className={`text-xs font-medium leading-relaxed ${category === 'UTILITY' ? 'text-slate-300' : 'text-slate-400'}`}>
                        Send transactional updates, order status, account alerts, and call requests.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCategory('AUTHENTICATION');
                      setStructureType('standard');
                    }}
                    className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer ${category === 'AUTHENTICATION'
                      ? 'border-emerald-500/90 bg-emerald-950/40 ring-1 ring-emerald-500/30 shadow-lg shadow-emerald-950/30'
                      : 'border-slate-800 bg-slate-800/40 hover:bg-slate-800/70 hover:border-slate-700'
                      }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-xs font-extrabold uppercase tracking-wide ${category === 'AUTHENTICATION' ? 'text-emerald-400' : 'text-slate-200'}`}>
                          Authentication
                        </span>
                        {category === 'AUTHENTICATION' && (
                          <span className="h-2 w-2 rounded-full bg-emerald-400 ring-4 ring-emerald-500/20" />
                        )}
                      </div>
                      <p className={`text-xs font-medium leading-relaxed ${category === 'AUTHENTICATION' ? 'text-slate-300' : 'text-slate-400'}`}>
                        Send one-time passcodes (OTP) and verification security codes.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Structure Radio Cards (Step B) */}
              <div>
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Layers className="h-4 w-4 text-emerald-400" />
                  Step B — Choose Template Structure
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Standard / Default */}
                  <label
                    onClick={() => setStructureType('standard')}
                    className={`p-5 rounded-2xl border cursor-pointer transition-all flex items-start gap-4 ${structureType === 'standard'
                      ? 'border-emerald-500/90 bg-emerald-950/40 ring-1 ring-emerald-500/30 shadow-lg shadow-emerald-950/30'
                      : 'border-slate-800 bg-slate-800/40 hover:bg-slate-800/70 hover:border-slate-700'
                      }`}
                  >
                    <input
                      type="radio"
                      name="structure"
                      checked={structureType === 'standard'}
                      onChange={() => setStructureType('standard')}
                      className="mt-1 accent-emerald-500 cursor-pointer"
                    />
                    <div>
                      <h5 className={`text-sm font-bold flex items-center gap-2 ${structureType === 'standard' ? 'text-white' : 'text-slate-200'}`}>
                        <FileText className={`h-4 w-4 ${structureType === 'standard' ? 'text-emerald-400' : 'text-slate-400'}`} />
                        Standard / Default
                      </h5>
                      <p className={`text-xs mt-1 leading-relaxed ${structureType === 'standard' ? 'text-slate-300' : 'text-slate-400'}`}>
                        Send messages with customizable media headers (image, video, document), body text with variables, and action buttons.
                      </p>
                    </div>
                  </label>

                  {/* Carousel */}
                  <label
                    onClick={() => setStructureType('carousel')}
                    className={`p-5 rounded-2xl border cursor-pointer transition-all flex items-start gap-4 ${structureType === 'carousel'
                      ? 'border-emerald-500/90 bg-emerald-950/40 ring-1 ring-emerald-500/30 shadow-lg shadow-emerald-950/30'
                      : 'border-slate-800 bg-slate-800/40 hover:bg-slate-800/70 hover:border-slate-700'
                      }`}
                  >
                    <input
                      type="radio"
                      name="structure"
                      checked={structureType === 'carousel'}
                      onChange={() => setStructureType('carousel')}
                      className="mt-1 accent-emerald-500 cursor-pointer"
                    />
                    <div>
                      <h5 className={`text-sm font-bold flex items-center gap-2 ${structureType === 'carousel' ? 'text-white' : 'text-slate-200'}`}>
                        <Sparkles className={`h-4 w-4 ${structureType === 'carousel' ? 'text-emerald-400' : 'text-slate-400'}`} />
                        Carousel
                      </h5>
                      <p className={`text-xs mt-1 leading-relaxed ${structureType === 'carousel' ? 'text-slate-300' : 'text-slate-400'}`}>
                        Send horizontal swipeable cards with individual media headers, card descriptions, and call-to-action buttons.
                      </p>
                    </div>
                  </label>

                  {/* Catalogue (Marketing only) */}
                  {category === 'MARKETING' && (
                    <label
                      onClick={() => setStructureType('catalogue')}
                      className={`p-5 rounded-2xl border cursor-pointer transition-all flex items-start gap-4 ${structureType === 'catalogue'
                        ? 'border-emerald-500/90 bg-emerald-950/40 ring-1 ring-emerald-500/30 shadow-lg shadow-emerald-950/30'
                        : 'border-slate-800 bg-slate-800/40 hover:bg-slate-800/70 hover:border-slate-700'
                        }`}
                    >
                      <input
                        type="radio"
                        name="structure"
                        checked={structureType === 'catalogue'}
                        onChange={() => setStructureType('catalogue')}
                        className="mt-1 accent-emerald-500 cursor-pointer"
                      />
                      <div>
                        <h5 className={`text-sm font-bold flex items-center gap-2 ${structureType === 'catalogue' ? 'text-white' : 'text-slate-200'}`}>
                          <ShoppingBag className={`h-4 w-4 ${structureType === 'catalogue' ? 'text-emerald-400' : 'text-slate-400'}`} />
                          Catalogue
                        </h5>
                        <p className={`text-xs mt-1 leading-relaxed ${structureType === 'catalogue' ? 'text-slate-300' : 'text-slate-400'}`}>
                          Send messages that drive sales by connecting your Meta product catalogue directly with an auto-injected "View catalog" button.
                        </p>
                      </div>
                    </label>
                  )}

                  {/* Call Permission Request (Utility only) */}
                  {category === 'UTILITY' && (
                    <label
                      onClick={() => setStructureType('call_permission')}
                      className={`p-5 rounded-2xl border cursor-pointer transition-all flex items-start gap-4 ${structureType === 'call_permission'
                        ? 'border-emerald-500/90 bg-emerald-950/40 ring-1 ring-emerald-500/30 shadow-lg shadow-emerald-950/30'
                        : 'border-slate-800 bg-slate-800/40 hover:bg-slate-800/70 hover:border-slate-700'
                        }`}
                    >
                      <input
                        type="radio"
                        name="structure"
                        checked={structureType === 'call_permission'}
                        onChange={() => setStructureType('call_permission')}
                        className="mt-1 accent-emerald-500 cursor-pointer"
                      />
                      <div>
                        <h5 className={`text-sm font-bold flex items-center gap-2 ${structureType === 'call_permission' ? 'text-white' : 'text-slate-200'}`}>
                          <Phone className={`h-4 w-4 ${structureType === 'call_permission' ? 'text-emerald-400' : 'text-slate-400'}`} />
                          Call Permission Request
                        </h5>
                        <p className={`text-xs mt-1 leading-relaxed ${structureType === 'call_permission' ? 'text-slate-300' : 'text-slate-400'}`}>
                          Ask customers for explicit permission to call them on WhatsApp with a native call permission request button.
                        </p>
                      </div>
                    </label>
                  )}
                </div>
              </div>

              {/* Step 1 Footer Action */}
              <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                <div className="text-xs text-slate-400">
                  Selected: <span className="text-emerald-400 font-bold uppercase">{category}</span> • <span className="text-cyan-400 font-bold uppercase">{structureType.replace('_', ' ')}</span>
                </div>
                <button
                  type="button"
                  onClick={handleProceedToForm}
                  className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-emerald-950/40 transition-all cursor-pointer active:scale-98"
                >
                  <span>Continue to Template Builder</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            /* STEP 2: DYNAMIC TEMPLATE FORM + LIVE MOCKUP PREVIEW */
            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[550px]">
              {/* Left Column: Form Controls (7 cols) */}
              <div className="lg:col-span-7 p-6 space-y-6 border-r border-slate-800 overflow-y-auto">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Structure Selection
                  </button>
                  <span className="px-2.5 py-1 bg-slate-800/90 text-emerald-300 text-[10px] font-extrabold uppercase rounded-md border border-emerald-500/30">
                    Type: {structureType} • {category}
                  </span>
                </div>

                {errorMessage && (
                  <div className="p-4 bg-rose-950/50 border border-rose-500/40 rounded-xl text-xs text-rose-200 flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-rose-300">Submission Error</span>
                      <p className="mt-0.5 text-rose-200/90">{errorMessage}</p>
                    </div>
                  </div>
                )}

                {/* Basic Details: Name & Language */}
                <div className="bg-slate-800/40 p-4 rounded-xl border border-slate-700/60 space-y-4">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Template Basics</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Template Name <span className="text-rose-400">*</span>
                      </label>
                      <input
                        type="text"
                        value={templateName}
                        onChange={(e) => handleNameChange(e.target.value)}
                        disabled={Boolean(editTemplateData)}
                        placeholder="e.g. festive_offer_2026"
                        className={`w-full px-3 py-2 border rounded-xl text-xs font-mono ${editTemplateData
                          ? 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed'
                          : 'bg-slate-900 border-slate-700 text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500'
                          }`}
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                        {editTemplateData ? 'Template name cannot be modified.' : 'Lowercase & underscores only.'}
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Language <span className="text-rose-400">*</span>
                      </label>
                      <select
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        disabled={Boolean(editTemplateData)}
                        className={`w-full px-3 py-2 border rounded-xl text-xs font-semibold ${editTemplateData
                          ? 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed'
                          : 'bg-slate-900 border-slate-700 text-white focus:outline-hidden focus:border-emerald-500'
                          }`}
                      >
                        {META_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code} className="bg-slate-900 text-white">
                            {lang.label} ({lang.code})
                          </option>
                        ))}
                      </select>
                      {editTemplateData && (
                        <p className="text-[10px] text-slate-400 mt-1">Language cannot be modified.</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Structure Specific Notices */}
                {structureType === 'catalogue' && (
                  <div className="p-4 bg-amber-950/40 border border-amber-500/30 rounded-xl text-xs text-amber-200 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-amber-300">
                      <ShoppingBag className="h-4 w-4 text-amber-400" />
                      Product Catalogue Integration
                    </div>
                    <p className="text-amber-200/80 text-[11px] leading-relaxed">
                      This template requires an active, Meta-connected product catalog. Meta auto-injects product thumbnails and a "View catalog" CTA button.
                    </p>
                  </div>
                )}

                {structureType === 'call_permission' && (
                  <div className="p-4 bg-cyan-950/40 border border-cyan-500/30 rounded-xl text-xs text-cyan-200 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-cyan-300">
                      <Phone className="h-4 w-4 text-cyan-400" />
                      Voice Call Request Notice
                    </div>
                    <p className="text-cyan-200/80 text-[11px] leading-relaxed">
                      Meta automatically renders native "Allow call" / "Don't allow" buttons for this utility type.
                    </p>
                  </div>
                )}

                {/* Header Config (Standard Type Only) */}
                {structureType === 'standard' && (
                  <div className="bg-slate-800/40 p-4 rounded-xl border border-slate-700/60 space-y-3">
                    <label className="block text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Header (Optional)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      {(['NONE', 'TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setHeaderType(t)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${headerType === t
                            ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                            : 'bg-slate-900 border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
                            }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>

                    {headerType === 'TEXT' && (
                      <div className="mt-2">
                        <input
                          type="text"
                          value={headerText}
                          onChange={(e) => setHeaderText(e.target.value)}
                          placeholder="Header text (max 60 chars)"
                          maxLength={60}
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 text-white placeholder-slate-500"
                        />
                      </div>
                    )}

                    {(headerType === 'IMAGE' || headerType === 'VIDEO' || headerType === 'DOCUMENT') && (
                      <div className="mt-2 space-y-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={headerMediaUrl}
                            onChange={(e) => setHeaderMediaUrl(e.target.value)}
                            placeholder={`Enter public ${headerType.toLowerCase()} URL`}
                            className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 text-white placeholder-slate-500"
                          />
                          <label className="px-3 py-2 bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-bold hover:bg-emerald-900/60 cursor-pointer transition-colors shrink-0 flex items-center gap-1.5">
                            {uploadingImage ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                            Upload File
                            <input type="file" onChange={handleFileUpload} className="hidden" accept="image/*,video/*,.pdf" />
                          </label>
                        </div>

                        {headerType === 'IMAGE' && (
                          <div>
                            <span className="text-[10px] font-bold text-slate-400 block mb-1 uppercase">Sample ERP Images:</span>
                            <div className="flex flex-wrap gap-1.5">
                              {SAMPLE_MEDIA_HEADERS.map((sample) => (
                                <button
                                  key={sample.url}
                                  type="button"
                                  onClick={() => setHeaderMediaUrl(sample.url)}
                                  className="text-[10px] px-2 py-1 bg-slate-900 border border-slate-700 rounded-md font-medium text-slate-300 hover:border-emerald-500 hover:text-emerald-300 transition-colors cursor-pointer"
                                >
                                  {sample.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Body Text Editor */}
                <div className="bg-slate-800/40 p-4 rounded-xl border border-slate-700/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Body Text <span className="text-rose-400">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400">Supports variables like {'{{1}}'}, {'{{name}}'}</span>
                  </div>
                  <textarea
                    rows={4}
                    value={bodyText}
                    onChange={(e) => setBodyText(e.target.value)}
                    placeholder="Enter template message text..."
                    className="w-full p-3 bg-slate-900 border border-slate-700 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 text-white placeholder-slate-500 leading-relaxed font-sans"
                  />

                  {/* Variable Examples Section */}
                  {detectedVars.length > 0 && (
                    <div className="mt-3 p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                        <Info className="h-3.5 w-3.5 text-emerald-400" />
                        Variable Sample Examples (Required by Meta)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {detectedVars.map((v) => (
                          <div key={v} className="flex items-center gap-2">
                            <span className="px-2 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded font-mono text-[10px] font-bold">
                              {`{{${v}}}`}
                            </span>
                            <input
                              type="text"
                              value={variableExamples[v] || ''}
                              onChange={(e) => setVariableExamples({ ...variableExamples, [v]: e.target.value })}
                              placeholder={`Sample value for ${v}`}
                              className="flex-1 px-2.5 py-1 bg-slate-900 border border-slate-700 rounded-lg text-xs font-medium text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Text */}
                <div className="bg-slate-800/40 p-4 rounded-xl border border-slate-700/60 space-y-2">
                  <label className="block text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Footer Text (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={footerText}
                    onChange={(e) => setFooterText(e.target.value)}
                    placeholder="e.g. Reply STOP to unsubscribe (Max 60 chars)"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 text-white placeholder-slate-500"
                  />
                </div>

                {/* Action Buttons Config (Standard Type Only) */}
                {structureType === 'standard' && (
                  <div className="bg-slate-800/40 p-4 rounded-xl border border-slate-700/60 space-y-4">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-200 uppercase tracking-wider">
                        Action Buttons (Optional)
                      </label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleAddButton('QUICK_REPLY')}
                          className="px-2.5 py-1 bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded-lg text-[10px] font-bold text-slate-300 hover:text-white transition-colors cursor-pointer"
                        >
                          + Quick Reply
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddButton('URL')}
                          className="px-2.5 py-1 bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded-lg text-[10px] font-bold text-slate-300 hover:text-white transition-colors cursor-pointer"
                        >
                          + Visit Website
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddButton('PHONE_NUMBER')}
                          className="px-2.5 py-1 bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded-lg text-[10px] font-bold text-slate-300 hover:text-white transition-colors cursor-pointer"
                        >
                          + Call Phone
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddButton('COPY_CODE')}
                          className="px-2.5 py-1 bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded-lg text-[10px] font-bold text-slate-300 hover:text-white transition-colors cursor-pointer"
                        >
                          + Copy Offer Code
                        </button>
                      </div>
                    </div>

                    {buttons.length > 0 ? (
                      <div className="space-y-2">
                        {buttons.map((btn, idx) => (
                          <div key={idx} className="p-3 bg-slate-900/80 border border-slate-700/80 rounded-xl space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="px-2 py-0.5 bg-slate-800 text-slate-300 border border-slate-700 rounded text-[9px] font-extrabold uppercase">
                                {btn.type.replace('_', ' ')}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveButton(idx)}
                                className="text-slate-400 hover:text-rose-400 p-1 cursor-pointer transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10px] font-bold text-slate-400">Button Label</label>
                                <input
                                  type="text"
                                  value={btn.text}
                                  onChange={(e) => handleButtonChange(idx, 'text', e.target.value)}
                                  className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs font-semibold text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500"
                                />
                              </div>

                              {btn.type === 'URL' && (
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-400">URL</label>
                                  <input
                                    type="text"
                                    value={btn.url || ''}
                                    onChange={(e) => handleButtonChange(idx, 'url', e.target.value)}
                                    placeholder="https://example.com"
                                    className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs font-mono text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500"
                                  />
                                </div>
                              )}

                              {btn.type === 'PHONE_NUMBER' && (
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-400">Phone Number</label>
                                  <input
                                    type="text"
                                    value={btn.phone_number || ''}
                                    onChange={(e) => handleButtonChange(idx, 'phone_number', e.target.value)}
                                    placeholder="+919876543210"
                                    className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs font-mono text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500"
                                  />
                                </div>
                              )}

                              {btn.type === 'COPY_CODE' && (
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-400">Sample Offer Code</label>
                                  <input
                                    type="text"
                                    value={btn.example_code || ''}
                                    onChange={(e) => handleButtonChange(idx, 'example_code', e.target.value)}
                                    placeholder="OFFER20"
                                    className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs font-mono text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500"
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">No buttons added yet.</p>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Live WhatsApp Mockup Preview (5 cols) */}
              <div className="lg:col-span-5 p-6 bg-slate-950/60 flex flex-col items-center justify-between border-t lg:border-t-0 border-slate-800">
                <div className="w-full max-w-sm">
                  <div className="mb-3 text-center">
                    <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                      Live WhatsApp Preview
                    </span>
                  </div>
                  <WhatsAppPhoneMockup
                    template={liveMockTemplate}
                    headerMediaUrl={headerMediaUrl}
                  />
                </div>

                {/* Submit Bar */}
                <div className="w-full max-w-sm mt-6 pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 bg-slate-800 border border-slate-700 text-slate-300 font-bold rounded-xl text-xs hover:bg-slate-750 hover:text-white transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="flex-1 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 transition-all disabled:opacity-50 cursor-pointer active:scale-98"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Submitting to Meta...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <span>Submit for Review</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
