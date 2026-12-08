"use client";

import { motion } from "framer-motion";

interface ConfirmSubmitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function ConfirmSubmitModal({ isOpen, onClose, onConfirm }: ConfirmSubmitModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#050816]/80 backdrop-blur-sm"
      />
      
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative z-10 w-full max-w-md bg-[#0E1528] border border-white/10 rounded-3xl p-6 shadow-2xl overflow-hidden"
      >
        <div className="absolute inset-0 pointer-events-none">
           <div
             className="absolute -top-24 -right-24 w-48 h-48 rounded-full opacity-20 blur-[50px]"
             style={{ background: "radial-gradient(circle, #0076FF 0%, transparent 70%)" }}
           />
        </div>

        <h3 className="text-xl font-bold text-white mb-2 relative z-10">Submit with current information?</h3>
        <p className="text-[#94A3B8] text-sm leading-relaxed mb-6 relative z-10">
          You can continue filling the remaining details, or submit now and our team will contact you.
        </p>

        <div className="flex gap-3 relative z-10">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-xs font-semibold uppercase tracking-wider text-white transition-all cursor-pointer"
          >
            Continue Form
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold uppercase tracking-[0.08em] text-white transition-all cursor-pointer hover:opacity-90"
            style={{
              background: "linear-gradient(90deg, #00A8F5 0%, #00C583 100%)",
            }}
          >
            Submit Request
          </button>
        </div>
      </motion.div>
    </div>
  );
}
