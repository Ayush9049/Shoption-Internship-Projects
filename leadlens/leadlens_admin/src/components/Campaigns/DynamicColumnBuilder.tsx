"use client";

import React, { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Sparkles,
  BookmarkPlus,
  Check,
  ChevronDown,
  Info,
  AlertCircle,
  Tag,
  Loader2,
  X,
  FileSpreadsheet,
  CheckCircle2,
  Database,
} from "lucide-react";
import {
  CampaignFieldCreate,
  CampaignFieldRecommendationItem,
  CampaignFieldTemplateResponse,
} from "@/types/api";
import {
  getCampaignFieldRecommendations,
  getCampaignFieldTemplates,
  createCampaignFieldTemplate,
} from "@/lib/api";

export interface DynamicColumnBuilderProps {
  campaignId?: number;
  fields: CampaignFieldCreate[];
  onChange: (fields: CampaignFieldCreate[]) => void;
  titlePrefix?: string;
}

const CORE_COLUMNS = [
  { label: "First Name", required: true, key: "first_name" },
  { label: "Last Name", required: false, key: "last_name" },
  { label: "Phone", required: true, key: "phone" },
  { label: "Email", required: false, key: "email" },
  { label: "City", required: false, key: "city" },
  { label: "Notes", required: false, key: "notes" },
];

export function slugifyFieldKey(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);
}

export function DynamicColumnBuilder({
  campaignId,
  fields,
  onChange,
  titlePrefix = "6",
}: DynamicColumnBuilderProps) {
  // Track manually unlocked keys so slugification doesn't override manual edits
  const [unlockedKeys, setUnlockedKeys] = useState<Record<number, boolean>>({});

  // Preset / Template states
  const [recommendations, setRecommendations] = useState<CampaignFieldRecommendationItem[]>([]);
  const [templates, setTemplates] = useState<CampaignFieldTemplateResponse[]>([]);
  const [isLoadingPresets, setIsLoadingPresets] = useState<boolean>(false);
  const [isPresetDropdownOpen, setIsPresetDropdownOpen] = useState<boolean>(false);

  // Save template modal state
  const [isSaveTemplateModalOpen, setIsSaveTemplateModalOpen] = useState<boolean>(false);
  const [newTemplateName, setNewTemplateName] = useState<string>("");
  const [newTemplateCategory, setNewTemplateCategory] = useState<string>("Meta & Social Ads");
  const [isSavingTemplate, setIsSavingTemplate] = useState<boolean>(false);
  const [saveTemplateSuccess, setSaveTemplateSuccess] = useState<string | null>(null);
  const [saveTemplateError, setSaveTemplateError] = useState<string | null>(null);

  // New option tag buffer per row index
  const [tagInputs, setTagInputs] = useState<Record<number, string>>({});

  // Load presets & recommendations
  useEffect(() => {
    let isMounted = true;
    async function loadPresets() {
      setIsLoadingPresets(true);
      try {
        const [recsRes, tmplRes] = await Promise.allSettled([
          campaignId ? getCampaignFieldRecommendations(campaignId) : Promise.resolve({ recommendations: [] }),
          getCampaignFieldTemplates(),
        ]);

        if (isMounted) {
          if (recsRes.status === "fulfilled" && recsRes.value?.recommendations) {
            setRecommendations(recsRes.value.recommendations);
          }
          if (tmplRes.status === "fulfilled" && Array.isArray(tmplRes.value)) {
            setTemplates(tmplRes.value);
          }
        }
      } catch (err) {
        console.warn("Could not load recommendations or templates:", err);
      } finally {
        if (isMounted) setIsLoadingPresets(false);
      }
    }

    loadPresets();
    return () => {
      isMounted = false;
    };
  }, [campaignId]);

  // Handler: Add a new column
  const handleAddColumn = () => {
    const newField: CampaignFieldCreate = {
      field_key: "",
      label: "",
      field_type: "text",
      is_required: false,
      is_visible_to_agent: true,
      display_order: fields.length + 1,
      options: [],
    };
    onChange([...fields, newField]);
  };

  // Handler: Delete column
  const handleDeleteColumn = (index: number) => {
    const updated = fields.filter((_, i) => i !== index).map((f, i) => ({ ...f, display_order: i + 1 }));
    onChange(updated);
  };

  // Handler: Update field property
  const handleFieldChange = (index: number, key: keyof CampaignFieldCreate, value: any) => {
    const updated = [...fields];
    const current = { ...updated[index], [key]: value };

    // If changing label and key is locked, auto-slugify key
    if (key === "label" && !unlockedKeys[index]) {
      current.field_key = slugifyFieldKey(value);
    }

    updated[index] = current;
    onChange(updated);
  };

  // Toggle lock for key input
  const toggleKeyLock = (index: number) => {
    setUnlockedKeys((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  // Add option to select field
  const handleAddOption = (index: number) => {
    const tag = (tagInputs[index] || "").trim();
    if (!tag) return;

    const currentOptions = fields[index].options || [];
    if (!currentOptions.includes(tag)) {
      handleFieldChange(index, "options", [...currentOptions, tag]);
    }
    setTagInputs((prev) => ({ ...prev, [index]: "" }));
  };

  // Remove option from select field
  const handleRemoveOption = (fieldIndex: number, optionToRemove: string) => {
    const currentOptions = fields[fieldIndex].options || [];
    handleFieldChange(
      fieldIndex,
      "options",
      currentOptions.filter((opt) => opt !== optionToRemove)
    );
  };

  // Apply a preset or recommendation
  const handleApplyPreset = (presetFields: CampaignFieldCreate[], name: string) => {
    const mapped = presetFields.map((f, i) => ({
      ...f,
      display_order: i + 1,
      options: f.options ? [...f.options] : [],
    }));
    onChange(mapped);
    setIsPresetDropdownOpen(false);
  };

  // Save current schema as template
  const handleSaveTemplate = async () => {
    if (!newTemplateName.trim()) {
      setSaveTemplateError("Template name is required.");
      return;
    }
    if (fields.length === 0) {
      setSaveTemplateError("Add at least one dynamic column before saving as a template.");
      return;
    }

    setIsSavingTemplate(true);
    setSaveTemplateError(null);
    try {
      const res = await createCampaignFieldTemplate({
        name: newTemplateName.trim(),
        category: newTemplateCategory.trim() || undefined,
        fields_schema: fields,
      });
      setTemplates((prev) => [res, ...prev]);
      setSaveTemplateSuccess(`Template "${newTemplateName}" saved successfully!`);
      setTimeout(() => {
        setIsSaveTemplateModalOpen(false);
        setSaveTemplateSuccess(null);
        setNewTemplateName("");
      }, 1400);
    } catch (err: any) {
      setSaveTemplateError(err?.message || "Failed to save template.");
    } finally {
      setIsSavingTemplate(false);
    }
  };

  return (
    <div className="bg-[#081023] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
      {/* Header section with Number and Subtitle */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="flex items-start space-x-3.5">
          <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-lg shadow-blue-500/20">
            {titlePrefix}
          </div>
          <div>
            <div className="flex items-center space-x-2.5">
              <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                Lead Schema & Dynamic Custom Columns
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-cyan-400 font-mono text-[11px] font-semibold">
                {fields.length} {fields.length === 1 ? "column" : "columns"}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Define custom data fields for marketing sources like Instagram, Facebook, Google Ads, or custom web forms.
              These columns will automatically reflect in dynamic Excel templates, lead previews, and telecaller views.
            </p>
          </div>
        </div>

        {/* Action Toolbar: Presets & Save Template */}
        <div className="flex items-center gap-2.5 shrink-0 self-start">
          {/* Preset / Template Selector Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsPresetDropdownOpen(!isPresetDropdownOpen)}
              className="flex items-center space-x-2 px-3 py-2 rounded-xl bg-[#0B1324] border border-slate-700/80 hover:border-cyan-500/50 text-xs font-semibold text-slate-200 hover:text-white transition-all shadow-inner cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>Use Presets</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {isPresetDropdownOpen && (
              <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto bg-[#081023] border border-slate-700/90 rounded-2xl p-3 shadow-2xl z-40 animate-in fade-in zoom-in-95 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <span className="text-xs font-bold text-white flex items-center space-x-1.5">
                    <Database className="w-3.5 h-3.5 text-blue-400" />
                    <span>Schema Presets & Templates</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsPresetDropdownOpen(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {isLoadingPresets ? (
                  <div className="py-6 flex flex-col items-center justify-center text-slate-400 text-xs">
                    <Loader2 className="w-5 h-5 animate-spin text-cyan-400 mb-2" />
                    <span>Loading available schemas…</span>
                  </div>
                ) : (
                  <>
                    {/* Saved Templates */}
                    <div>
                      <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1.5 px-1">
                        Saved Templates ({templates.length})
                      </div>
                      {templates.length === 0 ? (
                        <p className="text-[11px] text-slate-500 italic px-1 py-1">
                          No saved templates yet. Create one below!
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {templates.map((tmpl) => (
                            <button
                              key={`tmpl-${tmpl.id}`}
                              type="button"
                              onClick={() => handleApplyPreset(tmpl.fields_schema, tmpl.name)}
                              className="w-full text-left p-2 rounded-xl bg-[#0B1324] hover:bg-slate-800/80 border border-slate-800 transition flex items-center justify-between group cursor-pointer"
                            >
                              <div>
                                <p className="text-xs font-semibold text-slate-200 group-hover:text-cyan-400 transition-colors">
                                  {tmpl.name}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {tmpl.category || "General"} • {tmpl.fields_schema?.length || 0} fields
                                </p>
                              </div>
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-400 border border-blue-500/20 font-medium">
                                Apply
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Recommendations from Past Campaigns */}
                    {recommendations.length > 0 && (
                      <div className="pt-2 border-t border-slate-800">
                        <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1.5 px-1">
                          Recommended from Campaigns ({recommendations.length})
                        </div>
                        <div className="space-y-1">
                          {recommendations.map((rec) => (
                            <button
                              key={`rec-${rec.id}`}
                              type="button"
                              onClick={() => handleApplyPreset(rec.fields, rec.name)}
                              className="w-full text-left p-2 rounded-xl bg-[#0B1324] hover:bg-slate-800/80 border border-slate-800 transition flex items-center justify-between group cursor-pointer"
                            >
                              <div>
                                <p className="text-xs font-semibold text-slate-200 group-hover:text-cyan-400 transition-colors">
                                  {rec.name}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {rec.source_type} • {rec.fields_count} fields
                                </p>
                              </div>
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-medium">
                                Copy
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Save Schema as Template button */}
          <button
            type="button"
            onClick={() => {
              setSaveTemplateError(null);
              setIsSaveTemplateModalOpen(true);
            }}
            disabled={fields.length === 0}
            className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-blue-600/20 to-cyan-500/20 border border-blue-500/30 hover:border-cyan-400/60 text-xs font-semibold text-cyan-300 hover:text-white transition-all shadow-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Save as Template</span>
          </button>
        </div>
      </div>

      {/* 1. Core Fixed Columns Badge Container */}
      <div className="bg-[#050C1A] border border-slate-800/90 rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
            <Lock className="w-3 h-3 text-slate-500" />
            <span>Core Standard Columns (Permanently Mapped)</span>
          </span>
          <span className="text-[10px] text-slate-500 font-mono">6 Default Fields</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {CORE_COLUMNS.map((col) => (
            <div
              key={col.key}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#0B1324] border border-slate-700/60 text-xs text-slate-200 shadow-sm"
            >
              <span className="font-semibold text-white">{col.label}</span>
              {col.required && <span className="text-red-400 font-bold">*</span>}
              <span className="text-[10px] font-mono text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
                {col.key}
              </span>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-slate-400 leading-relaxed italic">
          These standard columns are permanently mapped. You can add unlimited dynamic columns below for Instagram,
          Facebook, Google, or custom form leads.
        </p>
      </div>

      {/* 2. Dynamic Column Rows Editor */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Custom Campaign Columns ({fields.length})
          </label>
          <span className="text-[11px] text-slate-500">Supports up to 100 columns</span>
        </div>

        {fields.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#050C1A] border border-dashed border-slate-800 text-center space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-500/10 text-cyan-400 flex items-center justify-center mx-auto border border-blue-500/20">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-200">No dynamic columns configured yet</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Click "+ Add Custom Column" below or load a preset schema to tailor the campaign fields.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {fields.map((field, index) => {
              const isLocked = !unlockedKeys[index];
              return (
                <div
                  key={`field-${index}`}
                  className="bg-[#0B1324] border border-slate-700/80 hover:border-slate-600/90 rounded-2xl p-4.5 transition-all shadow-lg space-y-3.5 group"
                >
                  {/* Row Top Bar: Index & Actions */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-lg bg-slate-800 text-cyan-400 font-mono text-xs font-bold flex items-center justify-center border border-slate-700">
                        #{index + 1}
                      </span>
                      <span className="text-xs font-semibold text-slate-300">
                        {field.label.trim() ? field.label : `Column #${index + 1}`}
                      </span>
                    </div>

                    <div className="flex items-center space-x-2">
                      {/* Telecaller Visibility Switch & Badge */}
                      <button
                        type="button"
                        onClick={() => handleFieldChange(index, "is_visible_to_agent", !field.is_visible_to_agent)}
                        title={
                          field.is_visible_to_agent
                            ? "Visible to Telecaller (Click to hide)"
                            : "Confidential to Portal Admins (Telecallers will NEVER see this)"
                        }
                        className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                          field.is_visible_to_agent
                            ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/20"
                            : "bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20"
                        }`}
                      >
                        {field.is_visible_to_agent ? (
                          <>
                            <Eye className="w-3 h-3" />
                            <span>Telecaller Visible</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" />
                            <span>Admin Only</span>
                          </>
                        )}
                      </button>

                      {/* Required Checkbox */}
                      <label className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-semibold text-slate-300 cursor-pointer hover:border-slate-700">
                        <input
                          type="checkbox"
                          checked={field.is_required}
                          onChange={(e) => handleFieldChange(index, "is_required", e.target.checked)}
                          className="rounded border-slate-700 text-cyan-500 focus:ring-0 cursor-pointer"
                        />
                        <span>Required</span>
                      </label>

                      {/* Delete Button */}
                      <button
                        type="button"
                        onClick={() => handleDeleteColumn(index)}
                        title="Remove column"
                        className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-slate-800 hover:border-red-500/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Inputs Grid: Label, Field Key, Field Type */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                    {/* Label Input */}
                    <div className="sm:col-span-5 space-y-1">
                      <label className="text-[11px] font-medium text-slate-400 block">
                        Column Label <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) => handleFieldChange(index, "label", e.target.value)}
                        placeholder="e.g. Monthly Budget or Ad Source"
                        className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/60 transition shadow-inner"
                      />
                    </div>

                    {/* Field Key (Slugified) with Lock Toggle */}
                    <div className="sm:col-span-4 space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-medium text-slate-400 block">
                          Field Key (API / DB)
                        </label>
                        <button
                          type="button"
                          onClick={() => toggleKeyLock(index)}
                          title={isLocked ? "Unlock to manually edit key" : "Lock to auto-slugify from label"}
                          className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center space-x-1 cursor-pointer"
                        >
                          {isLocked ? (
                            <>
                              <Lock className="w-2.5 h-2.5" />
                              <span>Locked</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-2.5 h-2.5 text-amber-400" />
                              <span className="text-amber-400">Unlocked</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="relative flex items-center">
                        <input
                          type="text"
                          value={field.field_key}
                          disabled={isLocked}
                          onChange={(e) =>
                            handleFieldChange(index, "field_key", slugifyFieldKey(e.target.value))
                          }
                          placeholder="e.g. monthly_budget"
                          className={`w-full bg-[#050C1A] border rounded-xl px-3 py-2 font-mono text-xs transition ${
                            isLocked
                              ? "border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/40"
                              : "border-cyan-500/50 text-cyan-300 focus:outline-none"
                          }`}
                        />
                      </div>
                    </div>

                    {/* Field Type Dropdown */}
                    <div className="sm:col-span-3 space-y-1">
                      <label className="text-[11px] font-medium text-slate-400 block">
                        Data Type
                      </label>
                      <select
                        value={field.field_type}
                        onChange={(e) =>
                          handleFieldChange(
                            index,
                            "field_type",
                            e.target.value as CampaignFieldCreate["field_type"]
                          )
                        }
                        className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500/60 transition cursor-pointer [color-scheme:dark]"
                      >
                        <option value="text">Text (String)</option>
                        <option value="number">Number (Integer / Decimal)</option>
                        <option value="select">Dropdown / Select</option>
                        <option value="date">Date (YYYY-MM-DD)</option>
                        <option value="boolean">Boolean (Yes / No)</option>
                      </select>
                    </div>
                  </div>

                  {/* If Field Type is Select: Tag / Options Manager */}
                  {field.field_type === "select" && (
                    <div className="pt-2 border-t border-slate-800/80 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-300 flex items-center space-x-1.5">
                          <Tag className="w-3 h-3 text-cyan-400" />
                          <span>Dropdown Options List</span>
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {field.options?.length || 0} options configured
                        </span>
                      </div>

                      {/* Tag list */}
                      <div className="flex flex-wrap gap-1.5 min-h-[30px] p-2 bg-[#050C1A] border border-slate-800 rounded-xl">
                        {(!field.options || field.options.length === 0) && (
                          <span className="text-[11px] text-slate-500 italic">
                            No options defined yet. Add options like "Instagram Story", "Facebook Feed".
                          </span>
                        )}
                        {field.options?.map((opt) => (
                          <span
                            key={opt}
                            className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/30 text-cyan-300 text-xs font-medium"
                          >
                            <span>{opt}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveOption(index, opt)}
                              className="text-slate-400 hover:text-red-400 transition cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>

                      {/* Add option input */}
                      <div className="flex items-center space-x-2">
                        <input
                          type="text"
                          value={tagInputs[index] || ""}
                          onChange={(e) =>
                            setTagInputs((prev) => ({ ...prev, [index]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddOption(index);
                            }
                          }}
                          placeholder="Type option name and hit Enter or click Add"
                          className="flex-1 bg-[#050C1A] border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/60"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddOption(index)}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 hover:text-white border border-slate-700 transition cursor-pointer"
                        >
                          Add Option
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Add Column Button */}
        <button
          type="button"
          onClick={handleAddColumn}
          className="w-full py-3 rounded-xl border border-dashed border-cyan-500/40 hover:border-cyan-400 bg-cyan-500/5 hover:bg-cyan-500/10 text-cyan-400 font-semibold text-xs transition flex items-center justify-center space-x-2 cursor-pointer shadow-sm group"
        >
          <Plus className="w-4 h-4 group-hover:scale-110 transition-transform" />
          <span>+ Add Custom Column</span>
        </button>
      </div>

      {/* Save Template Modal */}
      {isSaveTemplateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div
            className="fixed inset-0"
            onClick={() => !isSavingTemplate && setIsSaveTemplateModalOpen(false)}
          />
          <div className="relative w-full max-w-md bg-[#081023] border border-slate-700/90 rounded-3xl p-6 shadow-2xl z-10 space-y-4 font-['Plus_Jakarta_Sans']">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center border border-cyan-500/20">
                  <BookmarkPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Save Schema Template</h3>
                  <p className="text-[11px] text-slate-400">Reuse this {fields.length}-column schema later</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSaveTemplateModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {saveTemplateError && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/50 text-red-300 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{saveTemplateError}</span>
              </div>
            )}

            {saveTemplateSuccess && (
              <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{saveTemplateSuccess}</span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-300 block mb-1">
                  Template Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  placeholder="e.g. Real Estate Lead Form Schema"
                  className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">
                  Category (Optional)
                </label>
                <input
                  type="text"
                  value={newTemplateCategory}
                  onChange={(e) => setNewTemplateCategory(e.target.value)}
                  placeholder="e.g. Meta Ads, Google Ads, Real Estate"
                  className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsSaveTemplateModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveTemplate}
                disabled={isSavingTemplate}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-xs font-semibold text-white transition shadow-lg shadow-blue-500/20 flex items-center space-x-1.5"
              >
                {isSavingTemplate ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <span>Save Template</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
