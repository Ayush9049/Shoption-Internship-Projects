"use client";

import { Building2, Users, Clock, FileText, Calendar } from "lucide-react";

interface BookingStepTwoProps {
  formData: {
    orgName: string;
    employees: string;
    demoDate: string;
    demoTime: string;
    painPoints: string;
  };
  errors: { [key: string]: string };
  handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  onBack: () => void;
  onContinue: () => void;
  onSubmitRequest: () => void;
}

export default function BookingStepTwo({
  formData,
  errors,
  handleChange,
  onBack,
  onContinue,
  onSubmitRequest,
}: BookingStepTwoProps) {
  // Get today's date in YYYY-MM-DD format for the min attribute of the date picker
  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="space-y-5">
      <div className="mb-6">
        <h3 className="text-xl md:text-2xl font-bold text-white mb-1">Help us prepare your demo</h3>
      </div>

      <div className="space-y-4">
        {/* Organization Name */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Organization Name <span className="text-rose-400">*</span>
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#94A3B8]/60">
              <Building2 size={15} />
            </span>
            <input
              type="text"
              name="orgName"
              value={formData.orgName}
              onChange={handleChange}
              placeholder="Acme Corp"
              className={`w-full pl-10 pr-3 py-2.5 border rounded-xl bg-[#111827] text-[#F8FAFC] placeholder-[#94A3B8]/40 focus:outline-none transition-colors duration-200 text-sm ${
                errors.orgName ? "border-rose-500/60 focus:border-rose-500" : "border-white/5 focus:border-[#1F8FFF]"
              }`}
            />
          </div>
          {errors.orgName && <p className="text-rose-400 text-xs mt-1">{errors.orgName}</p>}
        </div>

        {/* Number of Employees */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
            How many people are in your organization?
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#94A3B8]/60 pointer-events-none">
              <Users size={15} />
            </span>
            <select
              name="employees"
              value={formData.employees}
              onChange={handleChange}
              className="w-full pl-10 pr-8 py-2.5 border border-white/5 rounded-xl bg-[#111827] focus:outline-none focus:border-[#1F8FFF] transition-colors duration-200 cursor-pointer appearance-none text-sm text-[#F8FAFC]"
            >
              <option value="" disabled className="text-[#94A3B8]/40">Select team size</option>
              <option value="1-10">1–10</option>
              <option value="11-25">11–25</option>
              <option value="26-50">26–50</option>
              <option value="51-100">51–100</option>
              <option value="101-250">101–250</option>
              <option value="251-500">251–500</option>
              <option value="500+">500+</option>
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center pr-3.5 pointer-events-none text-[#94A3B8]/80">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Preferred Demo Date */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Preferred Demo Date
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#94A3B8]/60 pointer-events-none z-10">
                <Calendar size={15} />
              </span>
              <input
                type="date"
                name="demoDate"
                value={formData.demoDate}
                min={today}
                onChange={handleChange}
                className="w-full pl-10 pr-3 py-2.5 border border-white/5 rounded-xl bg-[#111827] focus:outline-none focus:border-[#1F8FFF] transition-colors duration-200 text-sm text-[#F8FAFC] color-scheme-dark"
                style={{ colorScheme: 'dark' }}
              />
            </div>
          </div>

          {/* Preferred Demo Time */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Preferred Demo Time
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#94A3B8]/60 pointer-events-none">
                <Clock size={15} />
              </span>
              <select
                name="demoTime"
                value={formData.demoTime}
                onChange={handleChange}
                className="w-full pl-10 pr-8 py-2.5 border border-white/5 rounded-xl bg-[#111827] focus:outline-none focus:border-[#1F8FFF] transition-colors duration-200 cursor-pointer appearance-none text-sm text-[#F8FAFC]"
              >
                <option value="" disabled className="text-[#94A3B8]/40">Select preferred time</option>
                <option value="Morning">Morning (9:00 AM – 12:00 PM)</option>
                <option value="Afternoon">Afternoon (12:00 PM – 3:00 PM)</option>
                <option value="Evening">Evening (3:00 PM – 6:00 PM)</option>
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center pr-3.5 pointer-events-none text-[#94A3B8]/80">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Pain Points */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Pain Points
          </label>
          <div className="relative">
            <span className="absolute top-3 left-3.5 text-[#94A3B8]/60">
              <FileText size={15} />
            </span>
            <textarea
              name="painPoints"
              rows={3}
              value={formData.painPoints}
              onChange={handleChange}
              placeholder="Tell us what challenges you're facing.&#10;e.g., No visibility over SIM calls"
              className="w-full pl-10 pr-3 py-2.5 border border-white/5 rounded-xl bg-[#111827] text-[#F8FAFC] placeholder-[#94A3B8]/40 focus:outline-none focus:border-[#1F8FFF] transition-colors duration-200 resize-none text-sm leading-relaxed"
            />
          </div>
        </div>
      </div>

      {/* Buttons */}
      <div className="pt-4 flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-full py-3 rounded-xl text-sm font-semibold text-white border border-white/10 hover:bg-white/5 transition-all cursor-pointer"
          >
            &larr; Back
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all duration-300 border border-white/10 bg-white/5 hover:bg-white/10 active:scale-95 cursor-pointer"
          >
            Continue &rarr;
          </button>
        </div>
        
        <button
          type="button"
          onClick={onSubmitRequest}
          className="w-full py-3 rounded-xl uppercase tracking-[0.08em] text-sm font-bold text-white transition-all duration-300 hover:opacity-90 hover:scale-[1.01] active:scale-95 cursor-pointer shadow-lg mt-2"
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
