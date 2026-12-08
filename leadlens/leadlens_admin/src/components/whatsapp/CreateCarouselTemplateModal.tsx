'use client';

import React, { useState } from 'react';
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
  MessageSquare
} from 'lucide-react';
import { createCarouselTemplate, editTemplate, uploadHeaderImage, CreateCarouselPayload, CreateCarouselCard, CreateCarouselCardButton, Template, CreateGenericTemplatePayload } from '@/lib/whatsappApi';
import toast from 'react-hot-toast';

interface CreateCarouselTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  templates?: Template[];
  editTemplateData?: Template | null;
}

const SAMPLE_ERP_IMAGES = [
  { label: 'Mobile Auto Promotion', url: 'https://uaterp.gbru.in/files/mobile_auto_promotion.jpeg' },
  { label: 'Solar Camera Promotion', url: 'https://uaterp.gbru.in/files/solar_camera_promotion.jpeg' },
  { label: 'Seeder Promotion', url: 'https://uaterp.gbru.in/files/seeder_promotion.jpeg' },
  { label: 'Toofan Spray Pump Promotion', url: 'https://uaterp.gbru.in/files/toofan_spray_pump_promotion.jpeg' },
];

export const CreateCarouselTemplateModal: React.FC<CreateCarouselTemplateModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  templates = [],
  editTemplateData = null,
}) => {
  // Form State
  const [templateName, setTemplateName] = useState('welcome_framer_carousel_v3');
  const [language, setLanguage] = useState('mr');
  const [category, setCategory] = useState('MARKETING');
  const [bodyText, setBodyText] = useState(
    '🌾 *गब्रूचे प्रोडक्ट्स म्हणजे वर्षानुवर्षे टिकण्याची हमी!* 💚\nआणि तुमच्याच *गावात स्पेअर्स आणि सर्व्हिसची* संपूर्ण सुविधा! 🤝\n*🌱 शेतीसाठी लागणारे प्रत्येक गरजेचे प्रोडक्ट्स गब्रूकडे उपलब्ध...*\n🤝 *भारतभरात ५ कोटींपेक्षा जास्त प्रॉडक्ट्स शेतीमध्ये वापरात*\n📍 *२५ राज्यांमध्ये सर्विस नेटवर्क*\n*🔥 गब्रू - शेतकऱ्यांसाठी सर्वात जास्त प्रोडक्ट्स बनवणारी भारतातील नं. 1 कंपनी!*\n✨ *गब्रू हो साथ, तो टेन्शन की क्या बात!*'
  );

  const [cards, setCards] = useState<CreateCarouselCard[]>([
    {
      image_url: 'https://uaterp.gbru.in/files/mobile_auto_promotion.jpeg',
      description: '🤝 *भारतभरात ५ कोटींपेक्षा जास्त प्रॉडक्ट्स शेतीमध्ये वापरात.* 📍 *२५ राज्यांमध्ये सर्विस नेटवर्क.* ',
      buttons: [
        { type: 'URL', text: 'प्रोडक्ट पहा', url: 'https://gbru.shoption.in/products/view_product?item_code=32159' },
        { type: 'URL', text: 'व्हिडिओ पहा', url: 'https://www.youtube.com/@GBRUIndustries/playlists' }
      ]
    },
    {
      image_url: 'https://uaterp.gbru.in/files/solar_camera_promotion.jpeg',
      description: '🤝 *भारतभरात ५ कोटींपेक्षा जास्त प्रॉडक्ट्स शेतीमध्ये वापरात.* 📍 *२५ राज्यांमध्ये सर्विस नेटवर्क.* ',
      buttons: [
        { type: 'URL', text: 'प्रोडक्ट पहा', url: 'https://gbru.shoption.in/products/view_product?item_code=12983' },
        { type: 'URL', text: 'व्हिडिओ पहा', url: 'https://www.youtube.com/@GBRUIndustries/playlists' }
      ]
    }
  ]);

  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState<number | null>(null);
  const [submitStep, setSubmitStep] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Auto pre-fill with explicit editTemplateData or most recent Carousel template
  React.useEffect(() => {
    if (!isOpen) return;

    const targetTpl = editTemplateData || (templates && templates.find((t) => t.components.some((c) => c.type === 'CAROUSEL')));
    if (!targetTpl) return;

    if (targetTpl.name) {
      setTemplateName(targetTpl.name);
    }
    if (targetTpl.language) {
      setLanguage(targetTpl.language);
    }
    if (targetTpl.category) {
      setCategory(targetTpl.category);
    }

    // Extract body text
    const bodyComp = targetTpl.components.find((c) => c.type === 'BODY');
    if (bodyComp?.text) {
      setBodyText(bodyComp.text);
    }

    // Extract carousel cards
    const carouselComp = targetTpl.components.find((c) => c.type === 'CAROUSEL');
    if (carouselComp?.cards && carouselComp.cards.length >= 2) {
      const extractedCards: CreateCarouselCard[] = carouselComp.cards.map((c: any) => {
        const header = c.components?.find((comp: any) => comp.type === 'HEADER');
        const body = c.components?.find((comp: any) => comp.type === 'BODY');
        const buttonsComp = c.components?.find((comp: any) => comp.type === 'BUTTONS');

        const imageUrl = header?.example?.header_handle?.[0] || 'https://uaterp.gbru.in/files/mobile_auto_promotion.jpeg';
        const description = body?.text || '';

        const buttons = (buttonsComp?.buttons || []).map((btn: any) => ({
          type: btn.type || 'URL',
          text: btn.text || '',
          url: btn.url || '',
          phone_number: btn.phone_number || ''
        }));

        return {
          image_url: imageUrl,
          description: description,
          buttons: buttons.length > 0 ? buttons : [
            { type: 'URL', text: 'प्रोडक्ट पहा', url: 'https://gbru.shoption.in/products' }
          ]
        };
      });

      setCards(extractedCards);
    }
  }, [isOpen, editTemplateData?.id]);

  if (!isOpen) return null;

  // Add Card (Limit max 10)
  const handleAddCard = () => {
    if (cards.length >= 10) {
      toast.error('Meta Carousel templates allow a maximum of 10 cards.');
      return;
    }
    const newCard: CreateCarouselCard = {
      image_url: 'https://uaterp.gbru.in/files/seeder_promotion.jpeg',
      description: '🤝 *भारतभरात ५ कोटींपेक्षा जास्त प्रॉडक्ट्स शेतीमध्ये वापरात.* 📍 *२५ राज्यांमध्ये सर्विस नेटवर्क.* ',
      buttons: [
        { type: 'URL', text: 'प्रोडक्ट पहा', url: 'https://gbru.shoption.in/products/view_product?item_code=27515' },
        { type: 'URL', text: 'व्हिडिओ पहा', url: 'https://www.youtube.com/@GBRUIndustries/playlists' }
      ]
    };
    setCards([...cards, newCard]);
    setActiveCardIndex(cards.length);
  };

  // Remove Card (Limit min 2)
  const handleRemoveCard = (index: number) => {
    if (cards.length <= 2) {
      toast.error('Meta Carousel templates require at least 2 cards.');
      return;
    }
    const updated = cards.filter((_, i) => i !== index);
    setCards(updated);
    if (activeCardIndex >= updated.length) {
      setActiveCardIndex(updated.length - 1);
    }
  };

  // Update Card Field
  const updateCardField = (index: number, field: keyof CreateCarouselCard, value: any) => {
    const updated = [...cards];
    updated[index] = { ...updated[index], [field]: value };
    setCards(updated);
  };

  // Update Card Button
  const updateCardButton = (
    cardIdx: number,
    btnIdx: number,
    field: 'type' | 'text' | 'url' | 'phone_number',
    value: string
  ) => {
    const updated = cards.map((c, i) => {
      const cardBtns = [...(c.buttons || [])];
      if (!cardBtns[btnIdx]) return c;

      if (field === 'type') {
        // Meta requires all carousel cards to have identical button types in the same order
        cardBtns[btnIdx] = { ...cardBtns[btnIdx], type: value as any };
      } else if (i === cardIdx) {
        // Text/URL/Phone number edits apply to the target card
        cardBtns[btnIdx] = { ...cardBtns[btnIdx], [field]: value };
      }

      return { ...c, buttons: cardBtns };
    });

    setCards(updated);
  };

  // Add Action Button across ALL cards (Meta requires matching button count and types for all cards)
  const handleAddCardButton = () => {
    if (cards.length === 0) return;
    const firstCardBtns = cards[0].buttons || [];
    if (firstCardBtns.length >= 2) {
      toast.error('Meta Carousel cards support up to 2 action buttons per card.');
      return;
    }

    const newBtn: CreateCarouselCardButton = {
      type: 'URL',
      text: firstCardBtns.length === 0 ? 'प्रोडक्ट पहा' : 'व्हिडिओ पहा',
      url: 'https://gbru.shoption.in'
    };

    const updated = cards.map((c) => ({
      ...c,
      buttons: [...(c.buttons || []), { ...newBtn }]
    }));

    setCards(updated);
    toast.success('Added button across all carousel cards (Meta requirement)');
  };

  // Remove Action Button across ALL cards
  const handleRemoveCardButton = (btnIdx: number) => {
    const firstCardBtns = cards[0]?.buttons || [];
    if (firstCardBtns.length <= 1) {
      toast.error('Each card must have at least 1 action button.');
      return;
    }

    const updated = cards.map((c) => ({
      ...c,
      buttons: (c.buttons || []).filter((_, i) => i !== btnIdx)
    }));

    setCards(updated);
  };

  // Direct Image File Upload to ERP Endpoint
  const handleFileUpload = async (cardIdx: number, file: File) => {
    try {
      setUploadingImage(cardIdx);
      const resData = await uploadHeaderImage(file);
      let rawPath =
        resData?.message?.file_url ||
        resData?.message?.preview ||
        resData?.message?.data?.preview ||
        resData?.message?.data?.file_url ||
        (typeof resData?.message === 'string' ? resData.message : null) ||
        resData?.file_url ||
        resData?.preview ||
        resData?.url;

      if (!rawPath) {
        throw new Error('Server did not return a valid image preview URL.');
      }

      let imageUrl = rawPath;
      if (rawPath.startsWith('/')) {
        const erpBaseUrl = process.env.NEXT_PUBLIC_ERP_BASE_URL || '';
        imageUrl = `${erpBaseUrl}${rawPath}`;
      }
      imageUrl = encodeURI(imageUrl);

      updateCardField(cardIdx, 'image_url', imageUrl);
      toast.success(`Image uploaded for Card ${cardIdx + 1}`);
    } catch (err: any) {
      toast.error(err.message || 'Image upload failed');
    } finally {
      setUploadingImage(null);
    }
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Form Validations
    const cleanName = templateName.trim().toLowerCase().replace(/ /g, '_');
    if (!cleanName) {
      toast.error('Template Name is required.');
      return;
    }

    if (!bodyText.trim()) {
      toast.error('Main Message Body Text is required.');
      return;
    }

    if (cards.length < 2 || cards.length > 10) {
      toast.error('Meta requires between 2 and 10 cards.');
      return;
    }

    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      if (!c.image_url.trim()) {
        toast.error(`Card ${i + 1} is missing an image URL.`);
        return;
      }
      if (!c.description.trim()) {
        toast.error(`Card ${i + 1} is missing a description.`);
        return;
      }
      for (const btn of c.buttons) {
        if (!btn.text.trim()) {
          toast.error(`Button text on Card ${i + 1} is required.`);
          return;
        }
        if (btn.type === 'URL' && (!btn.url || !btn.url.trim())) {
          toast.error(`Button '${btn.text}' on Card ${i + 1} requires a URL.`);
          return;
        }
        if (btn.type === 'PHONE_NUMBER' && (!btn.phone_number || !btn.phone_number.trim())) {
          toast.error(`Button '${btn.text}' on Card ${i + 1} requires a valid phone number.`);
          return;
        }
      }
    }

    const payload: CreateCarouselPayload = {
      name: cleanName,
      language,
      category,
      body_text: bodyText,
      cards
    };

    try {
      setSubmitting(true);
      setSubmitStep(
        editTemplateData
          ? 'Submitting updated carousel template to Meta Graph API...'
          : 'Downloading images & creating Meta upload sessions...'
      );

      if (editTemplateData?.id) {
        const editPayload: CreateGenericTemplatePayload = {
          template_type: 'carousel',
          ...payload
        };
        const result = await editTemplate(editTemplateData.id, editPayload);
        setSubmitStep('Meta Carousel Template Updated Successfully!');
        toast.success(`Template '${cleanName}' updated successfully and submitted for Meta re-approval!`);
      } else {
        const result = await createCarouselTemplate(payload);
        setSubmitStep('Meta Carousel Template Created Successfully!');
        toast.success(`Template '${result.template_name}' submitted to Meta for approval!`);
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to submit template to Meta.');
      toast.error(editTemplateData ? 'Carousel Template Edit Failed.' : 'Carousel Template Creation Failed.');
    } finally {
      setSubmitting(false);
      setSubmitStep(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 animate-fade-in">
      <div className="relative bg-slate-900 rounded-2xl shadow-2xl border border-slate-800 w-full max-w-6xl overflow-hidden flex flex-col max-h-[92vh] text-slate-100">

        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-linear-to-r from-blue-900/60 via-slate-900 to-cyan-950/60 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-600/20 text-cyan-400 rounded-xl border border-blue-500/30">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white tracking-tight">
                {editTemplateData ? 'Edit WhatsApp Carousel Template' : 'Create WhatsApp Carousel Template'}
              </h3>
              <p className="text-xs text-slate-400">
                {editTemplateData
                  ? 'Update carousel cards & submit edits directly to Meta Graph API for WABA re-approval.'
                  : 'Configure carousel cards & submit directly to Meta Graph API for WABA approval.'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={submitting}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body - Two Column Layout */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-0 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">

          {/* Left Column: Form Configurator */}
          <div className="lg:col-span-7 p-6 space-y-6 overflow-y-auto">

            {/* Error Alert if any */}
            {errorMessage && (
              <div className="p-4 bg-rose-950/50 border border-rose-500/40 rounded-xl flex items-start gap-3 text-xs text-rose-200">
                <AlertCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block text-rose-300">Meta API Error</span>
                  {errorMessage}
                </div>
              </div>
            )}

            {/* Basic Info */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-emerald-400" /> 1. Template Metadata
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Template Name */}
                <div className="sm:col-span-1 space-y-1">
                  <label className="text-xs font-bold text-slate-300">Template Name</label>
                  <input
                    type="text"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value.toLowerCase().replace(/ /g, '_'))}
                    disabled={Boolean(editTemplateData)}
                    placeholder="e.g. welcome_carousel_v2"
                    className={`w-full px-3 py-2 border rounded-xl text-xs font-mono ${editTemplateData
                      ? 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed'
                      : 'bg-slate-900 border-slate-700 text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500'
                      }`}
                  />
                  <p className="text-[10px] text-slate-400">
                    {editTemplateData ? 'Name cannot be modified.' : 'Must be unique in Meta'}
                  </p>
                </div>

                {/* Language */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    disabled={Boolean(editTemplateData)}
                    className={`w-full px-3 py-2 border rounded-xl text-xs font-semibold ${editTemplateData
                      ? 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed'
                      : 'bg-slate-900 border-slate-700 text-white focus:outline-hidden focus:border-emerald-500'
                      }`}
                  >
                    <option value="mr" className="bg-slate-900 text-white">Marathi (mr)</option>
                    <option value="en" className="bg-slate-900 text-white">English (en)</option>
                    <option value="hi" className="bg-slate-900 text-white">Hindi (hi)</option>
                  </select>
                </div>

                {/* Category */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white font-semibold focus:outline-hidden focus:border-emerald-500"
                  >
                    <option value="MARKETING" className="bg-slate-900 text-white">MARKETING</option>
                    <option value="UTILITY" className="bg-slate-900 text-white">UTILITY</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Main Message Body */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-emerald-400" /> 2. Top-Level Message Body
              </h4>
              <textarea
                rows={4}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder="Enter overall message body text..."
                className="w-full p-3 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500 leading-relaxed font-sans"
              />
              <p className="text-[10px] text-slate-400">
                Supports WhatsApp formatting like <span className="font-mono text-cyan-400">*bold*</span>, <span className="font-mono text-cyan-400">_italic_</span>, and emojis.
              </p>
            </div>

            {/* Carousel Cards Configurator */}
            <div className="space-y-4 pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <Layers className="h-4 w-4 text-emerald-400" /> 3. Carousel Cards ({cards.length}/10)
                  </h4>
                  <p className="text-[11px] text-slate-400">Meta requires between 2 and 10 media cards.</p>
                </div>

                <button
                  type="button"
                  onClick={handleAddCard}
                  disabled={cards.length >= 10 || submitting}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-750 text-emerald-300 border border-emerald-500/30 rounded-lg text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Card
                </button>
              </div>

              {/* Card Tabs Bar */}
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
                {cards.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveCardIndex(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${activeCardIndex === idx
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40 border border-emerald-500/50'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-750 hover:text-white border border-slate-700/60'
                      }`}
                  >
                    Card {idx + 1}
                  </button>
                ))}
              </div>

              {/* Selected Card Form Details */}
              {cards[activeCardIndex] && (
                <div className="bg-slate-850/60 border border-slate-700/80 rounded-2xl p-4 space-y-4 backdrop-blur-md">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-white">
                      Configuring Card {activeCardIndex + 1}
                    </span>

                    {cards.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCard(activeCardIndex)}
                        disabled={submitting}
                        className="text-xs font-bold text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove Card
                      </button>
                    )}
                  </div>

                  {/* Card Image Header */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                      <span>Card Image URL</span>
                      {uploadingImage === activeCardIndex && (
                        <span className="text-[10px] text-emerald-400 flex items-center gap-1 font-normal">
                          <Loader2 className="h-3 w-3 animate-spin" /> Uploading to ERP...
                        </span>
                      )}
                    </label>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={cards[activeCardIndex].image_url}
                        onChange={(e) => updateCardField(activeCardIndex, 'image_url', e.target.value)}
                        placeholder="https://uaterp.gbru.in/files/your_image.jpeg"
                        className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-mono text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500"
                      />

                      {/* File Upload Button */}
                      <label className="px-3 py-2 bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-200 rounded-xl text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5 shrink-0">
                        <Upload className="h-3.5 w-3.5 text-slate-400" />
                        <span>Upload File</span>
                        <input
                          type="file"
                          accept="image/png, image/jpeg, image/jpg"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handleFileUpload(activeCardIndex, e.target.files[0]);
                            }
                          }}
                        />
                      </label>
                    </div>

                    {/* Quick Preset Images */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="text-[10px] text-slate-400 font-semibold self-center mr-1">Presets:</span>
                      {SAMPLE_ERP_IMAGES.map((preset, pIdx) => (
                        <button
                          key={pIdx}
                          type="button"
                          onClick={() => updateCardField(activeCardIndex, 'image_url', preset.url)}
                          className="px-2 py-0.5 bg-slate-800/90 border border-slate-700 hover:border-emerald-500/60 text-slate-300 hover:text-emerald-300 rounded-md text-[10px] font-semibold transition-colors cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Card Description */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-300">Card Body Description</label>
                    <textarea
                      rows={2}
                      value={cards[activeCardIndex].description}
                      onChange={(e) => updateCardField(activeCardIndex, 'description', e.target.value)}
                      placeholder="Short product feature or price detail..."
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500"
                    />
                  </div>

                  {/* Card Buttons */}
                  <div className="space-y-3 pt-2 border-t border-slate-800">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-slate-200 block">Card Action Buttons ({cards[activeCardIndex].buttons.length}/2)</span>
                        <p className="text-[10px] text-slate-400">Meta allows up to 2 action buttons per carousel card (URL, Phone Call, or Quick Reply).</p>
                      </div>
                      {cards[activeCardIndex].buttons.length < 2 && (
                        <button
                          type="button"
                          onClick={() => handleAddCardButton()}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-750 text-emerald-300 border border-emerald-500/30 font-bold rounded-lg text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Plus className="h-3 w-3" /> Add Button
                        </button>
                      )}
                    </div>

                    {cards[activeCardIndex].buttons.map((btn, bIdx) => (
                      <div key={bIdx} className="bg-slate-900/90 p-3.5 rounded-xl border border-slate-700/80 space-y-2.5 shadow-lg">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                          <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider">
                            Button {bIdx + 1}
                          </span>
                          {cards[activeCardIndex].buttons.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveCardButton(bIdx)}
                              className="text-[10px] font-bold text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Trash2 className="h-3 w-3" /> Remove
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {/* Button Type */}
                          <div>
                            <label className="text-[10px] font-bold text-slate-400 block mb-1">Type</label>
                            <select
                              value={btn.type || 'URL'}
                              onChange={(e) => updateCardButton(activeCardIndex, bIdx, 'type', e.target.value as any)}
                              className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs font-semibold text-white focus:outline-hidden focus:border-emerald-500"
                            >
                              <option value="URL" className="bg-slate-900 text-white">URL Link</option>
                              <option value="PHONE_NUMBER" className="bg-slate-900 text-white">Phone Call</option>
                              <option value="QUICK_REPLY" className="bg-slate-900 text-white">Quick Reply</option>
                            </select>
                          </div>

                          {/* Button Label Text */}
                          <div>
                            <label className="text-[10px] font-bold text-slate-400 block mb-1">Label Text</label>
                            <input
                              type="text"
                              value={btn.text}
                              onChange={(e) => updateCardButton(activeCardIndex, bIdx, 'text', e.target.value)}
                              placeholder="e.g. View Product"
                              className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs font-semibold text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500"
                            />
                          </div>

                          {/* Dynamic Action Field */}
                          {btn.type === 'PHONE_NUMBER' ? (
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 block mb-1">Phone Number</label>
                              <input
                                type="text"
                                value={btn.phone_number || ''}
                                onChange={(e) => updateCardButton(activeCardIndex, bIdx, 'phone_number', e.target.value)}
                                placeholder="+919876543210"
                                className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs font-mono text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500"
                              />
                            </div>
                          ) : btn.type === 'QUICK_REPLY' ? (
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 block mb-1 font-mono">Payload</label>
                              <input
                                type="text"
                                disabled
                                value="Quick Reply Text"
                                className="w-full px-2.5 py-1.5 bg-slate-850 border border-slate-800 rounded-lg text-xs text-slate-500 font-medium cursor-not-allowed"
                              />
                            </div>
                          ) : (
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 block mb-1">Target URL</label>
                              <input
                                type="text"
                                value={btn.url || ''}
                                onChange={(e) => updateCardButton(activeCardIndex, bIdx, 'url', e.target.value)}
                                placeholder="https://..."
                                className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs font-mono text-white placeholder-slate-500 focus:outline-hidden focus:border-emerald-500"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                </div>
              )}
            </div>

          </div>

          {/* Right Column: Live Phone Preview */}
          <div className="lg:col-span-5 p-6 bg-slate-950/60 flex flex-col items-center justify-start overflow-y-auto">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-1">
              <Globe className="h-3.5 w-3.5 text-emerald-400" /> Live Meta Approval Preview
            </span>

            {/* Smartphone Shell Frame */}
            <div className="w-[300px] bg-slate-900 rounded-[38px] p-3 shadow-2xl border-4 border-slate-800 relative">
              {/* Phone Camera Notch */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 h-4 w-28 bg-slate-900 rounded-b-xl z-20" />

              {/* Phone Display Screen */}
              <div className="bg-[#ece5dd] rounded-[28px] overflow-hidden flex flex-col h-[520px] text-gray-900 font-sans border border-slate-800/20 relative">

                {/* Header */}
                <div className="bg-[#075e54] text-white px-3 py-2.5 pt-4 flex items-center justify-between text-xs shadow-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-emerald-400/30 flex items-center justify-center font-bold text-[10px]">
                      G
                    </div>
                    <div>
                      <span className="font-bold block leading-tight text-[11px]">Gabru Official</span>
                      <span className="text-[8px] text-emerald-200">Business Account</span>
                    </div>
                  </div>
                </div>

                {/* Wallpaper Chat Body */}
                <div className="flex-1 p-2.5 overflow-y-auto space-y-2">
                  <div className="bg-white rounded-2xl shadow-xs p-2.5 text-[10px] text-gray-900 leading-normal break-words max-w-[95%] border border-white">

                    {/* Top Body Text */}
                    <div className="whitespace-pre-wrap leading-tight text-gray-800 font-normal">
                      {bodyText || 'Main message body text will appear here...'}
                    </div>

                    <div className="text-[8px] text-gray-400 text-right mt-1 font-mono">
                      12:00 PM
                    </div>
                  </div>

                  {/* Carousel Cards Scrollable Stream */}
                  <div className="flex gap-2 overflow-x-auto pb-2 pt-1 scrollbar-thin snap-x snap-mandatory">
                    {cards.map((card, idx) => (
                      <div
                        key={idx}
                        className={`bg-white rounded-xl shadow-xs border overflow-hidden w-[180px] shrink-0 snap-center flex flex-col transition-all ${activeCardIndex === idx ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-gray-200'
                          }`}
                      >
                        {/* Image Header */}
                        <div className="h-24 bg-gray-100 flex items-center justify-center overflow-hidden relative">
                          {card.image_url ? (
                            <img
                              src={card.image_url}
                              alt={`Card ${idx + 1}`}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <ImageIcon className="h-6 w-6 text-gray-300" />
                          )}
                        </div>

                        {/* Card Description */}
                        <div className="p-2 text-[9px] text-gray-800 leading-snug break-words flex-1 whitespace-pre-wrap">
                          {card.description || 'Card description text...'}
                        </div>

                        {/* Buttons */}
                        {card.buttons.length > 0 && (
                          <div className="border-t border-gray-100 divide-y divide-gray-100 bg-gray-50">
                            {card.buttons.map((btn, bIdx) => (
                              <div
                                key={bIdx}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (btn.type === 'URL' && btn.url && btn.url.trim()) {
                                    window.open(btn.url.trim(), '_blank');
                                  }
                                }}
                                className="py-1.5 px-2 text-[9px] font-bold text-sky-600 hover:text-sky-700 hover:bg-sky-50 transition-colors text-center flex items-center justify-center gap-1 select-none cursor-pointer"
                              >
                                {btn.type === 'PHONE_NUMBER' ? (
                                  <Phone className="h-2.5 w-2.5 shrink-0" />
                                ) : btn.type === 'QUICK_REPLY' ? (
                                  <MessageSquare className="h-2.5 w-2.5 shrink-0" />
                                ) : (
                                  <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                                )}
                                <span className="truncate">{btn.text || 'Action'}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                </div>

              </div>
            </div>

          </div>

        </div>

        {/* Modal Footer / Action Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-800 bg-slate-900/90 backdrop-blur-md">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            {submitStep ? (
              <span className="text-emerald-400 font-bold flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                {submitStep}
              </span>
            ) : (
              <span>Ready to submit payload to Meta Graph API</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-bold text-slate-300 bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-750 hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2 text-xs font-extrabold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 rounded-xl shadow-lg shadow-emerald-950/40 transition-all disabled:opacity-50 cursor-pointer active:scale-98"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting to Meta...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Submit Template for Meta Approval
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
