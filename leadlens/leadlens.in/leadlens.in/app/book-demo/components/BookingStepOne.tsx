"use client";

import { User, Mail, Phone } from "lucide-react";

interface BookingStepOneProps {
  formData: {
    fullName: string;
    email: string;
    phone: string;
  };
  errors: { [key: string]: string };
  handleChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onContinue: () => void;
  onSubmitRequest: () => void;
}

export default function BookingStepOne({
  formData,
  errors,
  handleChange,
  onContinue,
  onSubmitRequest,
}: BookingStepOneProps) {
  return (
    <div className="space-y-5">
      <div className="mb-6">
        <h3 className="text-xl md:text-2xl font-bold text-white mb-1">Let&apos;s get to know you</h3>
        <p className="text-sm text-[#94A3B8]">
          We&apos;ll use these details to contact you regarding your personalized demo.
        </p>
      </div>

      <div className="space-y-5">
        {/* Full Name */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Full Name <span className="text-rose-400">*</span>
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#94A3B8]/60">
              <User size={15} />
            </span>
            <input
              type="text"
              name="fullName"
              value={formData.fullName}
              onChange={handleChange}
              placeholder="John Doe"
              className={`w-full pl-10 pr-3 py-2.5 border rounded-xl bg-[#111827] text-[#F8FAFC] placeholder-[#94A3B8]/40 focus:outline-none transition-colors duration-200 text-sm ${
                errors.fullName ? "border-rose-500/60 focus:border-rose-500" : "border-white/5 focus:border-[#1F8FFF]"
              }`}
            />
          </div>
          {errors.fullName && <p className="text-rose-400 text-xs mt-1">{errors.fullName}</p>}
        </div>

        {/* Email */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Work Email <span className="text-rose-400">*</span>
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#94A3B8]/60">
              <Mail size={15} />
            </span>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="john@company.com"
              className={`w-full pl-10 pr-3 py-2.5 border rounded-xl bg-[#111827] text-[#F8FAFC] placeholder-[#94A3B8]/40 focus:outline-none transition-colors duration-200 text-sm ${
                errors.email ? "border-rose-500/60 focus:border-rose-500" : "border-white/5 focus:border-[#1F8FFF]"
              }`}
            />
          </div>
          {errors.email && <p className="text-rose-400 text-xs mt-1">{errors.email}</p>}
        </div>

        {/* Phone Number */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Contact Number <span className="text-rose-400">*</span>
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#94A3B8]/60">
              <Phone size={15} />
            </span>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="+1 234 567 8900"
              className={`w-full pl-10 pr-3 py-2.5 border rounded-xl bg-[#111827] text-[#F8FAFC] placeholder-[#94A3B8]/40 focus:outline-none transition-colors duration-200 text-sm ${
                errors.phone ? "border-rose-500/60 focus:border-rose-500" : "border-white/5 focus:border-[#1F8FFF]"
              }`}
            />
          </div>
          {errors.phone && <p className="text-rose-400 text-xs mt-1">{errors.phone}</p>}
        </div>
      </div>

      <div className="pt-8 flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={onContinue}
          className="w-full sm:w-1/2 py-3 rounded-xl text-sm font-bold text-white transition-all duration-300 border border-white/10 bg-white/5 hover:bg-white/10 active:scale-95 cursor-pointer"
        >
          Continue &rarr;
        </button>
        <button
          type="button"
          onClick={onSubmitRequest}
          className="w-full sm:w-1/2 py-3 rounded-xl uppercase tracking-[0.08em] text-sm font-bold text-white transition-all duration-300 hover:opacity-90 hover:scale-[1.01] active:scale-95 cursor-pointer shadow-lg"
          style={{
            background: "linear-gradient(90deg, #00A8F5 0%, #00C583 100%)",
          }}
        >
          Submit Request
        </button>
      </div>
    </div>
  );
}
