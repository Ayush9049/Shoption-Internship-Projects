import React, { useState } from 'react';
import { Template, deleteTemplate } from '@/lib/whatsappApi';
import { StatusBadge } from './StatusBadge';
import { FileText, Eye, Send, Globe, Trash2, Loader2, AlertTriangle, X, Edit3 } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';

interface TemplateCardProps {
  template: Template;
  onPreview: (template: Template) => void;
  onEdit?: (template: Template) => void;
  onDeleted?: () => void;
}

export function TemplateCard({ template, onPreview, onEdit, onDeleted }: TemplateCardProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Extract clean template name for display
  const displayName = template.name.replace(/_/g, ' ');

  // Look for text in body component to show a snippet
  const bodyComponent = template.components.find((c) => c.type === 'BODY');
  const bodyTextSnippet = bodyComponent?.text 
    ? (bodyComponent.text.length > 90 ? bodyComponent.text.substring(0, 90) + '...' : bodyComponent.text)
    : 'No text body defined for this template.';

  const handleDelete = async () => {
    try {
      setIsDeleting(true);
      await deleteTemplate(template.name);
      toast.success(`Template '${template.name}' deleted successfully from Meta!`);
      setShowDeleteModal(false);
      if (onDeleted) {
        onDeleted();
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete template from Meta.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div className="bg-slate-900/60 rounded-2xl border border-slate-800/80 shadow-xl flex flex-col justify-between overflow-hidden transition-all duration-300 hover:border-blue-500/40 hover:shadow-blue-500/5 hover:-translate-y-0.5 relative group backdrop-blur-md">
        <div className="p-5 flex-1">
          {/* Header section with categories, language, and delete button */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="px-2.5 py-1 bg-slate-800/90 border border-slate-700/60 rounded-lg text-[10px] font-bold text-slate-300 uppercase tracking-wider">
              {template.category.replace(/_/g, ' ')}
            </span>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 bg-slate-950/40 px-2 py-0.5 rounded-md border border-slate-800">
                <Globe className="h-3 w-3 text-cyan-400" />
                <span>{template.language}</span>
              </div>

              {/* Edit Action Button */}
              {onEdit && (
                <button
                  onClick={() => onEdit(template)}
                  title="Edit template on Meta"
                  className="p-1.5 text-slate-400 hover:text-emerald-400 hover:bg-emerald-950/40 rounded-lg transition-colors border border-transparent hover:border-emerald-500/30"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
              )}

              {/* Delete Template Trigger */}
              <button
                onClick={() => setShowDeleteModal(true)}
                disabled={isDeleting}
                title="Delete template from Meta"
                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition-colors disabled:opacity-50 border border-transparent hover:border-rose-500/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Template Name */}
          <h4 className="text-sm font-bold text-white line-clamp-1 mb-2 capitalize group-hover:text-cyan-400 transition-colors" title={template.name}>
            {displayName}
          </h4>

          {/* Template Text Snippet */}
          <p className="text-xs text-slate-400 line-clamp-3 mb-4 leading-relaxed italic bg-slate-950/60 p-3 rounded-xl border border-slate-800/60">
            "{bodyTextSnippet}"
          </p>

          {/* Status indicator */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-800/60">
            <span className="text-xs text-slate-400 font-medium">Status</span>
            <StatusBadge status={template.status} />
          </div>
        </div>

        {/* Action buttons footer */}
        <div className="px-4 py-3 bg-slate-950/50 border-t border-slate-800/80 flex items-center justify-between gap-2">
          <button
            onClick={() => onPreview(template)}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-900 border border-slate-700/80 rounded-xl hover:bg-slate-800 hover:text-white hover:border-slate-600 transition-all"
          >
            <Eye className="h-3.5 w-3.5 text-cyan-400" />
            Preview
          </button>

          {onEdit && (
            <button
              onClick={() => onEdit(template)}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 rounded-xl hover:bg-emerald-900/60 hover:text-emerald-200 transition-all"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </button>
          )}

          <Link
            href={`/whatsapp/send?template=${template.name}`}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 rounded-xl shadow-xs shadow-blue-500/20 transition-all"
          >
            <Send className="h-3.5 w-3.5" />
            Use
          </Link>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative text-slate-100">
            <button
              onClick={() => setShowDeleteModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-rose-950/60 border border-rose-500/30 rounded-xl text-rose-400 shrink-0">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Delete Template</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Are you sure you want to permanently delete template <span className="font-mono text-cyan-400 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800">"{template.name}"</span>?
                </p>
              </div>
            </div>

            <div className="bg-rose-950/20 border border-rose-900/40 rounded-xl p-3 mb-5 text-xs text-rose-300">
              This action permanently deletes this template from your verified Meta WhatsApp Business Account.
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl shadow-xs transition-colors disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
