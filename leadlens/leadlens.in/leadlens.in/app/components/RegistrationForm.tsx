"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Stepper, { Step } from "@/components/Stepper";
import { 
  Building2, 
  User, 
  Mail, 
  Phone, 
  FileText, 
  Globe, 
  MapPin, 
  Home,
  Map,
  Hash,
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  Sparkles,
  ArrowRight,
  ArrowLeft
} from "lucide-react";

interface RegistrationFormProps {
  onSuccess?: (data: any) => void;
}

export default function RegistrationForm({ onSuccess }: RegistrationFormProps) {
  // Required fields
  const [orgName, setOrgName] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  // Optional fields
  const [orgId, setOrgId] = useState("");
  const [legalName, setLegalName] = useState("");
  const [businessType, setBusinessType] = useState("Private Limited Company");
  const [industry, setIndustry] = useState("Technology");
  const [cin, setCin] = useState("");
  const [pan, setPan] = useState("");
  const [website, setWebsite] = useState("");

  // Registered Address fields
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [country, setCountry] = useState("India");

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successData, setSuccessData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"org" | "contact" | "address">("org");
  const [gstTouched, setGstTouched] = useState(false);
  const [panTouched, setPanTouched] = useState(false);

  // Regex patterns matching backend schemas
  const REGEX_PATTERNS = {
    GSTIN: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
    PAN: /^[A-Z]{5}[0-9]{4}[A-Z]$/,
    CIN: /^[UL][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/,
    EMAIL: /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/,
    PHONE: /^(?:(?:\+|0{0,2})91[\s-]?)?[6-9]\d{9}$|^\+?[1-9]\d{6,14}$/,
    WEBSITE: /^(https?:\/\/)?([a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}(:\d{1,5})?(\/.*)?$/i,
    PINCODE: /^[1-9][0-9]{5}$/,
    ORG_NAME: /^[a-zA-Z0-9\s&.,'()\-]{2,255}$/,
    CONTACT_NAME: /^[a-zA-Z\s.'\-]{2,100}$/,
  };

  const GST_REGEX = REGEX_PATTERNS.GSTIN;
  const PAN_REGEX = REGEX_PATTERNS.PAN;

  // Validation state calculation
  const isGstValid = gstNumber.length === 15 && GST_REGEX.test(gstNumber);
  const isGstInvalid = gstNumber.length > 0 && !isGstValid && (gstTouched || gstNumber.length >= 15);
  
  const isPanValid = pan.length === 10 && PAN_REGEX.test(pan) && pan.charAt(3) === 'C';
  const isPanInvalid = pan.length > 0 && !isPanValid && (panTouched || pan.length >= 10);

  // Handle GST input change and auto-extract PAN
  const handleGstChange = (val: string) => {
    const uppercaseVal = val.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 15);
    setGstNumber(uppercaseVal);
    if (!gstTouched && uppercaseVal.length > 0) {
      setGstTouched(true);
    }

    // Auto-extract PAN from GST if 15 chars (chars 3 to 12)
    if (uppercaseVal.length === 15 && GST_REGEX.test(uppercaseVal)) {
      const extractedPan = uppercaseVal.substring(2, 12);
      if (!pan || pan.length !== 10) {
        setPan(extractedPan);
      }
    }
  };

  const handlePanChange = (val: string) => {
    const uppercaseVal = val.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 10);
    setPan(uppercaseVal);
    if (!panTouched && uppercaseVal.length > 0) {
      setPanTouched(true);
    }
  };

  const getApiBaseUrl = () => {
    if (process.env.NEXT_PUBLIC_API_BASE_URL) {
      return process.env.NEXT_PUBLIC_API_BASE_URL;
    }
    return "http://localhost:8000";
  };

  const validateOrgStep = () => {
    const cleanOrg = orgName.trim();
    if (!cleanOrg) {
      return "Organization name is required.";
    }
    if (cleanOrg.length < 2) {
      return "Organization name must be at least 2 characters.";
    }
    if (cleanOrg.length > 255) {
      return "Organization name cannot exceed 255 characters.";
    }
    if (!REGEX_PATTERNS.ORG_NAME.test(cleanOrg)) {
      return "Organization name contains invalid characters.";
    }

    const cleanGst = gstNumber.trim().toUpperCase();
    if (!cleanGst) {
      return "GST Number is required.";
    }
    if (!REGEX_PATTERNS.GSTIN.test(cleanGst)) {
      return "Invalid GSTIN format. Example: 27ABCDE1234F1Z5 (15 characters).";
    }

    const cleanPan = pan.trim().toUpperCase();
    if (cleanPan) {
      if (!REGEX_PATTERNS.PAN.test(cleanPan)) {
        return "Invalid PAN format. Example: ABCDE1234F (10 characters).";
      }
      if (cleanPan.charAt(3) !== 'C') {
        return "4th character of Company PAN must be 'C' (e.g. ABCDE1234F).";
      }
      if (cleanGst.length === 15 && cleanGst.substring(2, 12) !== cleanPan) {
        return `PAN (${cleanPan}) does not match embedded PAN in GSTIN (${cleanGst.substring(2, 12)}).`;
      }
    }

    const cleanCin = cin.trim().toUpperCase();
    if (cleanCin && !REGEX_PATTERNS.CIN.test(cleanCin)) {
      return "Invalid CIN format. Example: U12345MH2020PTC123456 (21 characters).";
    }

    const cleanWeb = website.trim();
    if (cleanWeb && !REGEX_PATTERNS.WEBSITE.test(cleanWeb)) {
      return "Please enter a valid website URL (e.g. https://company.com or company.com).";
    }

    return null;
  };

  const validateContactStep = () => {
    const cleanContact = contactName.trim();
    if (!cleanContact) {
      return "Contact name is required.";
    }
    if (cleanContact.length < 2) {
      return "Contact name must be at least 2 characters.";
    }
    if (cleanContact.length > 100) {
      return "Contact name cannot exceed 100 characters.";
    }
    if (!REGEX_PATTERNS.CONTACT_NAME.test(cleanContact)) {
      return "Contact name should contain only letters, spaces, dots or hyphens.";
    }

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      return "Official email address is required.";
    }
    if (!REGEX_PATTERNS.EMAIL.test(cleanEmail)) {
      return "Please enter a valid corporate email address (e.g. name@company.com).";
    }

    const rawPhone = phone.trim();
    const cleanPhoneDigits = rawPhone.replace(/[\s\-()]/g, "");
    if (!rawPhone) {
      return "Phone number is required.";
    }
    if (!REGEX_PATTERNS.PHONE.test(cleanPhoneDigits)) {
      return "Please enter a valid 10-digit mobile or international phone number (e.g. +919876543210).";
    }

    return null;
  };

  const validateAddressStep = () => {
    const cleanPin = pincode.trim();
    if (cleanPin && !REGEX_PATTERNS.PINCODE.test(cleanPin)) {
      return "Pincode must be a 6-digit postal code (e.g. 400051).";
    }
    if (addressLine1.trim().length > 255) {
      return "Address Line 1 cannot exceed 255 characters.";
    }
    if (city.trim().length > 100) {
      return "City cannot exceed 100 characters.";
    }
    if (state.trim().length > 100) {
      return "State cannot exceed 100 characters.";
    }
    return null;
  };

  const validateForm = () => {
    const orgErr = validateOrgStep();
    if (orgErr) return orgErr;
    const contactErr = validateContactStep();
    if (contactErr) return contactErr;
    const addrErr = validateAddressStep();
    if (addrErr) return addrErr;
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    const valError = validateForm();
    if (valError) {
      setErrorMessage(valError);
      return;
    }

    setIsLoading(true);
    const baseUrl = getApiBaseUrl();

    // Auto-extract PAN from GST if PAN field was left blank
    let finalPan = pan.trim().toUpperCase();
    if (!finalPan && gstNumber.length === 15 && GST_REGEX.test(gstNumber)) {
      finalPan = gstNumber.substring(2, 12);
    }

    // Format website URL if provided
    let formattedWebsite = website.trim();
    if (formattedWebsite && !formattedWebsite.startsWith("http://") && !formattedWebsite.startsWith("https://")) {
      formattedWebsite = `https://${formattedWebsite}`;
    }

    // Prepare address payload matching Pydantic Address schema
    const hasAddress = Boolean(addressLine1.trim() || city.trim() || state.trim() || pincode.trim());
    const registered_address = hasAddress ? {
      address_line_1: addressLine1.trim() || "N/A",
      address_line_2: addressLine2.trim() || "",
      city: city.trim() || "N/A",
      state: state.trim() || "N/A",
      pincode: pincode.trim() || "000000",
      country: country.trim() || "India"
    } : null;

    const payload: Record<string, any> = {
      org_name: orgName.trim(),
      gst_number: gstNumber.trim(),
      contact_name: contactName.trim(),
      email: email.trim(),
      phone: phone.trim(),
    };

    if (finalPan) payload.pan = finalPan;
    if (orgId.trim()) payload.org_id = orgId.trim();
    if (legalName.trim()) payload.legal_name = legalName.trim();
    if (businessType.trim()) payload.business_type = businessType.trim();
    if (industry.trim()) payload.industry = industry.trim();
    if (cin.trim()) payload.cin = cin.trim().toUpperCase();
    if (formattedWebsite) payload.website = formattedWebsite;
    if (registered_address) payload.registered_address = registered_address;

    try {
      let res: Response;
      try {
        res = await fetch(`${baseUrl}/register`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
          },
          body: JSON.stringify(payload),
        });
      } catch (directErr) {
        console.warn("Direct connection to backend /register failed, trying proxy fallback:", directErr);
        res = await fetch("/api/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
          },
          body: JSON.stringify(payload),
        });
      }

      let data: any = null;
      const resText = await res.text();
      try {
        data = resText ? JSON.parse(resText) : {};
      } catch {
        data = {};
      }

      if (!res.ok) {
        let backendDetail = "";
        if (data.detail) {
          if (typeof data.detail === "string") {
            backendDetail = data.detail;
          } else if (Array.isArray(data.detail)) {
            backendDetail = data.detail
              .map((err: any) => `${Array.isArray(err.loc) ? err.loc.filter((l: any) => l !== "body").join(".") : "field"}: ${err.msg}`)
              .join(" | ");
          }
        }

        const lowerDetail = backendDetail.toLowerCase();
        let msg = "An organization with this Email or GST number is already registered.";

        if (lowerDetail.includes("email")) {
          msg = "An organization with this Email address is already registered.";
        } else if (lowerDetail.includes("gst")) {
          msg = "An organization with this GST number is already registered.";
        } else if (
          backendDetail &&
          !lowerDetail.includes("server") &&
          !lowerDetail.includes("internal") &&
          !lowerDetail.includes("500") &&
          !lowerDetail.includes("duplicate") &&
          !lowerDetail.includes("unique") &&
          !lowerDetail.includes("constraint") &&
          !lowerDetail.includes("error")
        ) {
          msg = backendDetail;
        }

        throw new Error(msg);
      }

      setSuccessData(data);
      if (onSuccess) onSuccess(data);
    } catch (err: any) {
      let friendlyError = err.message || "An organization with this Email or GST number is already registered.";
      if (friendlyError.toLowerCase().includes("failed to fetch") || friendlyError.toLowerCase().includes("networkerror")) {
        friendlyError = "Unable to connect to the registration server. Please check your internet connection.";
      }
      setErrorMessage(friendlyError);
    } finally {
      setIsLoading(false);
    }
  };

  // Real-time status polling when registration is submitted and pending
  useEffect(() => {
    if (!successData || !successData.id) return;
    
    // Stop polling if already approved or declined
    const currentStatus = (successData.status || "pending").toLowerCase();
    if (currentStatus === "approved" || currentStatus === "declined" || currentStatus === "rejected") {
      return;
    }

    const pollStatus = async () => {
      try {
        const baseUrl = getApiBaseUrl();
        const res = await fetch(`${baseUrl}/register/status/${successData.id}`);
        if (res.ok) {
          const latestData = await res.json();
          if (latestData && latestData.status && latestData.status !== successData.status) {
            setSuccessData((prev: any) => ({
              ...prev,
              ...latestData,
            }));
          }
        }
      } catch (e) {
        // Silent catch for background polling
      }
    };

    const interval = setInterval(pollStatus, 4000);
    return () => clearInterval(interval);
  }, [successData]);

  if (successData) {
    const statusLower = (successData.status || "pending").toLowerCase();
    const isApproved = statusLower === "approved";
    const isDeclined = statusLower === "declined" || statusLower === "rejected";
    const isPending = !isApproved && !isDeclined;

    return (
      <div className="w-full max-w-2xl mx-auto flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full text-center py-8 px-6 space-y-6 rounded-[28px]"
          style={{
            background: "rgba(8, 14, 28, 0.75)",
            backdropFilter: "blur(32px)",
            WebkitBackdropFilter: "blur(32px)",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            boxShadow: "0 30px 80px -15px rgba(0, 0, 0, 0.8), inset 0 1px 1px 0 rgba(255, 255, 255, 0.15)"
          }}
        >
          {/* Status Icon */}
          <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
            isApproved 
              ? "bg-emerald-500/20 border border-emerald-500/40 text-emerald-400" 
              : isDeclined
              ? "bg-rose-500/20 border border-rose-500/40 text-rose-400"
              : "bg-amber-500/20 border border-amber-500/40 text-amber-400"
          }`}>
            {isApproved ? (
              <CheckCircle2 className="w-10 h-10 text-emerald-400" />
            ) : isDeclined ? (
              <AlertCircle className="w-10 h-10 text-rose-400" />
            ) : (
              <Loader2 className="w-9 h-9 text-amber-400 animate-spin" />
            )}
          </div>

          <div>
            <h3 className="text-2xl font-bold text-white mb-2">
              {isApproved 
                ? "Organization Approved! 🎉" 
                : isDeclined 
                ? "Registration Declined" 
                : "Registration Completed"}
            </h3>
            <p className="text-sm sm:text-base text-[#E2E8F0] font-medium max-w-md mx-auto">
              {isApproved
                ? `Great news! Your organization ${successData.org_name} has been approved.`
                : isDeclined
                ? `Your registration request for ${successData.org_name} was declined.`
                : "Our team is reviewing your data and will contact you shortly."}
            </p>
          </div>

          {/* Status Card Box */}
          <div className="bg-[#050816]/70 border border-white/10 rounded-2xl p-4 text-left text-xs space-y-3 text-[#94A3B8]">
            <div className="flex justify-between items-center pb-2 border-b border-white/10">
              <span>Status:</span>
              <span className={`px-3 py-1 rounded-full font-bold uppercase text-[10px] flex items-center gap-1.5 ${
                isApproved
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : isDeclined
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                  : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
              }`}>
                <span className={`w-2 h-2 rounded-full ${
                  isApproved ? "bg-emerald-400" : isDeclined ? "bg-rose-400" : "bg-amber-400 animate-ping"
                }`} />
                <span>{successData.status ? successData.status.toUpperCase() : "PENDING REVIEW"}</span>
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span>Organization:</span>
              <span className="font-semibold text-white">{successData.org_name}</span>
            </div>
            <div className="flex justify-between items-center">
              <span>GSTIN:</span>
              <span className="font-mono text-white">{successData.gst_number}</span>
            </div>
            <div className="flex justify-between items-center">
              <span>Contact Email:</span>
              <span className="text-white">{successData.email}</span>
            </div>
            {successData.id && (
              <div className="flex justify-between items-center">
                <span>Ref ID:</span>
                <span className="font-mono text-emerald-400 font-bold">#{successData.id}</span>
              </div>
            )}

            {isDeclined && successData.rejection_reason && (
              <div className="mt-2 p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs">
                <strong className="block text-rose-200 mb-0.5">Rejection Reason:</strong>
                <span>{successData.rejection_reason}</span>
              </div>
            )}
          </div>

          <p className="text-xs text-[#64748B]">
            {isApproved
              ? "Your organization registration is approved! Our team will reach out to you shortly."
              : isDeclined
              ? "Please verify your organization details or contact support."
              : "Checking for live status updates automatically every 4 seconds..."}
          </p>

          <div className="space-y-2">
            {isApproved && (
              <a
                href="/"
                className="w-full py-3.5 bg-gradient-to-r from-[#0088FE] via-[#00A896] to-[#00BC59] text-white font-bold rounded-2xl text-sm transition-all hover:opacity-95 shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Return to Home</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            )}

            {isDeclined && (
              <button
                onClick={() => setSuccessData(null)}
                className="w-full py-3 bg-white/10 border border-white/20 hover:bg-white/20 text-white font-semibold rounded-2xl text-sm transition-all cursor-pointer"
              >
                Re-submit Registration Form
              </button>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto p-2 sm:p-4 flex items-center justify-center">
      {/* GIANT OUTER MIRROR GLASS CARD */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full rounded-[32px] p-6 sm:p-8 md:p-10 lg:p-12 relative overflow-hidden"
        style={{
          background: "rgba(8, 14, 28, 0.65)",
          backdropFilter: "blur(32px)",
          WebkitBackdropFilter: "blur(32px)",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          boxShadow: "0 30px 80px -15px rgba(0, 0, 0, 0.8), inset 0 1px 1px 0 rgba(255, 255, 255, 0.15), 0 0 60px rgba(56, 189, 248, 0.08)"
        }}
      >
        <div className="flex flex-col lg:flex-row items-center lg:items-start justify-between gap-8 lg:gap-12">
          {/* LEFT SECTION: Heading & Vertical Steps */}
          <div className="w-full lg:w-5/12 space-y-8 pt-2">
            <div>
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1]">
                Set up your{" "}
                <span
                  className="block text-transparent bg-clip-text mt-1 pb-1.5 -mb-1.5"
                  style={{
                    background: "linear-gradient(90deg, #60A5FA 0%, #38BDF8 50%, #67E8F9 100%)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  organization
                </span>
                <span
                  className="block text-transparent bg-clip-text pb-1 -mb-1"
                  style={{
                    background: "linear-gradient(90deg, #60A5FA 0%, #38BDF8 50%, #67E8F9 100%)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  workspace
                </span>
              </h1>
              <p className="text-[#94A3B8] text-sm sm:text-base mt-4">
                Submit your business details .
              </p>
            </div>

            {/* Vertical Step Indicator */}
            <div className="space-y-6 pt-2">
              {/* Step 1 */}
              <div className="flex items-start gap-4">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 transition-all ${
                  activeTab === "org" 
                    ? "bg-[#3B82F6] text-white shadow-[0_0_20px_rgba(59,130,246,0.6)]" 
                    : "bg-[#064E3B]/40 border border-emerald-500/60 text-emerald-400"
                }`}>
                  {activeTab === "org" ? "1" : <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                </div>
                <div>
                  <h4 className={`font-bold text-sm ${activeTab === "org" ? "text-white" : "text-white"}`}>
                    Organization
                  </h4>
                  <p className="text-xs text-[#64748B]">Business details</p>
                </div>
              </div>

              {/* Step 2 */}
              <div className="flex items-start gap-4">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 transition-all ${
                  activeTab === "contact" 
                    ? "bg-[#3B82F6] text-white shadow-[0_0_20px_rgba(59,130,246,0.6)]" 
                    : activeTab === "address"
                    ? "bg-[#064E3B]/40 border border-emerald-500/60 text-emerald-400"
                    : "border border-[#334155] text-[#64748B] bg-[#070E1E]/60"
                }`}>
                  {activeTab === "address" ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : "2"}
                </div>
                <div>
                  <h4 className={`font-bold text-sm ${activeTab === "contact" ? "text-white" : activeTab === "address" ? "text-white" : "text-[#94A3B8]"}`}>
                    Contact
                  </h4>
                  <p className="text-xs text-[#64748B]">Primary contact information</p>
                </div>
              </div>

              {/* Step 3 */}
              <div className="flex items-start gap-4">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 transition-all ${
                  activeTab === "address" 
                    ? "bg-[#3B82F6] text-white shadow-[0_0_20px_rgba(59,130,246,0.6)]" 
                    : "border border-[#334155] text-[#64748B] bg-[#070E1E]/60"
                }`}>
                  3
                </div>
                <div>
                  <h4 className={`font-bold text-sm ${activeTab === "address" ? "text-white" : "text-[#94A3B8]"}`}>
                    Address
                  </h4>
                  <p className="text-xs text-[#64748B]">Business address</p>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT SECTION: Inner Nested Glass Form Card */}
          <div 
            className="w-full lg:w-7/12 rounded-[20px] p-6 sm:p-8 min-h-[520px] flex flex-col justify-between relative overflow-hidden"
            style={{
              background: "rgba(6, 11, 24, 0.75)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              boxShadow: "inset 0 1px 1px 0 rgba(255, 255, 255, 0.08)"
            }}
          >
            <div>
              {/* Header inside Inner Card */}
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-white tracking-tight mb-1">
                  {activeTab === "org" && "Organization Details"}
                  {activeTab === "contact" && "Contact Details"}
                  {activeTab === "address" && "Address Details"}
                </h2>
                <p className="text-xs sm:text-sm text-[#94A3B8]">
                  {activeTab === "org" && "Enter your organization's legal and business information."}
                  {activeTab === "contact" && "Enter the primary contact information for your organization."}
                  {activeTab === "address" && "Enter your registered business address details."}
                </p>
              </div>

              {errorMessage && (
                <div className="p-3.5 bg-[#1A0910]/90 text-rose-400 border border-rose-900/60 rounded-xl text-xs font-semibold flex items-center gap-2.5 mb-5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <Stepper
                  step={activeTab === "org" ? 1 : activeTab === "contact" ? 2 : 3}
                  onStepChange={(newStep) => {
                    if (newStep === 1) {
                      setErrorMessage("");
                      setActiveTab("org");
                    } else if (newStep === 2) {
                      setGstTouched(true);
                      const orgErr = validateOrgStep();
                      if (orgErr) {
                        setErrorMessage(orgErr);
                        return;
                      }
                      setErrorMessage("");
                      setActiveTab("contact");
                    } else if (newStep === 3) {
                      const orgErr = validateOrgStep();
                      if (orgErr) {
                        setErrorMessage(orgErr);
                        setActiveTab("org");
                        return;
                      }
                      const contactErr = validateContactStep();
                      if (contactErr) {
                        setErrorMessage(contactErr);
                        return;
                      }
                      setErrorMessage("");
                      setActiveTab("address");
                    }
                  }}
                  orientation="horizontal"
                  indicator="numbers"
                  transition="slide"
                  linear={true}
                  theme="dark"
                  accentColor="#0066FF"
                  frame={false}
                  showFooter={false}
                  width="100%"
                  className="w-full"
                  stepContainerClassName="w-full pb-5 mb-5 border-b border-white/10"
                >
                  {/* Step 1: Organization */}
                  <Step title="Organization" description="Business details">
                    <div className="space-y-4 pt-1">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                        ORGANIZATION NAME <span className="text-rose-400">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <Building2 className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                        <input
                          type="text"
                          required
                          value={orgName}
                          onChange={(e) => setOrgName(e.target.value)}
                          placeholder="Acme Technologies"
                          className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-2.5 sm:py-3 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                        GSTIN / GST NUMBER <span className="text-rose-400">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <FileText className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                        <input
                          type="text"
                          required
                          maxLength={15}
                          value={gstNumber}
                          onBlur={() => setGstTouched(true)}
                          onChange={(e) => handleGstChange(e.target.value)}
                          placeholder="27ABCDE1234F1Z5"
                          className={`w-full bg-[#070D1B]/90 border rounded-xl py-2.5 sm:py-3 pl-10 pr-10 text-white font-mono text-sm uppercase focus:outline-none placeholder-[#475569] transition-all ${
                            isGstInvalid
                              ? "border-rose-500/80 bg-rose-500/5 text-rose-200 focus:border-rose-500"
                              : isGstValid
                              ? "border-emerald-500/80 bg-emerald-500/5 text-emerald-200 focus:border-emerald-500"
                              : "border-white/10 focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8]"
                          }`}
                        />
                        {gstNumber.length > 0 && (
                          <span className="absolute right-3.5">
                            {isGstValid ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            ) : isGstInvalid ? (
                              <AlertCircle className="w-4 h-4 text-rose-400" />
                            ) : null}
                          </span>
                        )}
                      </div>

                      {isGstInvalid && (
                        <p className="text-[11px] text-rose-400 mt-1">
                          Invalid GST Number. Format must be 15 characters (e.g. 27ABCDE1234F1Z5).
                        </p>
                      )}
                      {!isGstInvalid && (
                        <p className="text-[11px] text-[#64748B] mt-1">
                          15-digit Tax Identification Number (e.g. 27ABCDE1234F1Z5)
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                          PAN NUMBER
                        </label>
                        <div className="relative flex items-center">
                          <FileText className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                          <input
                            type="text"
                            maxLength={10}
                            value={pan}
                            onBlur={() => setPanTouched(true)}
                            onChange={(e) => handlePanChange(e.target.value)}
                            placeholder="ABCDE1234F"
                            className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-2.5 pl-10 pr-3 text-white font-mono text-sm uppercase focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                          CIN (CORPORATE ID)
                        </label>
                        <div className="relative flex items-center">
                          <CheckCircle2 className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                          <input
                            type="text"
                            maxLength={21}
                            value={cin}
                            onChange={(e) => setCin(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 21))}
                            placeholder="U12345MH2020PTC123456"
                            className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-2.5 pl-10 pr-3 text-white font-mono text-sm uppercase focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                          BUSINESS TYPE
                        </label>
                        <div className="relative flex items-center">
                          <Globe className="absolute left-3.5 w-4 h-4 text-[#64748B] pointer-events-none" />
                          <select
                            value={businessType}
                            onChange={(e) => setBusinessType(e.target.value)}
                            className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-2.5 pl-10 pr-3 text-white text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] transition-all cursor-pointer"
                          >
                            <option value="Private Limited Company" className="bg-[#070D1B] text-white">Private Limited Company</option>
                            <option value="Public Limited Company" className="bg-[#070D1B] text-white">Public Limited Company</option>
                            <option value="Partnership" className="bg-[#070D1B] text-white">Partnership</option>
                            <option value="Sole Proprietorship" className="bg-[#070D1B] text-white">Sole Proprietorship</option>
                            <option value="LLP" className="bg-[#070D1B] text-white">LLP</option>
                            <option value="Other" className="bg-[#070D1B] text-white">Other</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                          INDUSTRY
                        </label>
                        <div className="relative flex items-center">
                          <Building2 className="absolute left-3.5 w-4 h-4 text-[#64748B] pointer-events-none" />
                          <select
                            value={industry}
                            onChange={(e) => setIndustry(e.target.value)}
                            className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-2.5 pl-10 pr-3 text-white text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] transition-all cursor-pointer"
                          >
                            <option value="Technology" className="bg-[#070D1B] text-white">Technology</option>
                            <option value="E-commerce" className="bg-[#070D1B] text-white">E-commerce</option>
                            <option value="Healthcare" className="bg-[#070D1B] text-white">Healthcare</option>
                            <option value="Financial Services" className="bg-[#070D1B] text-white">Financial Services</option>
                            <option value="Real Estate" className="bg-[#070D1B] text-white">Real Estate</option>
                            <option value="Retail" className="bg-[#070D1B] text-white">Retail</option>
                            <option value="Other" className="bg-[#070D1B] text-white">Other</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                        OFFICIAL WEBSITE
                      </label>
                      <div className="relative flex items-center">
                        <Globe className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                        <input
                          type="text"
                          value={website}
                          onChange={(e) => setWebsite(e.target.value)}
                          placeholder="https://acme.example.com"
                          className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setGstTouched(true);
                        const orgErr = validateOrgStep();
                        if (orgErr) {
                          setErrorMessage(orgErr);
                          return;
                        }
                        setErrorMessage("");
                        setActiveTab("contact");
                      }}
                      className="w-full py-3.5 bg-[#3B82F6] hover:bg-[#2563EB] text-white font-semibold rounded-xl text-sm transition-all shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer mt-6"
                    >
                      <span>Next: Contact Details</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </Step>

                {/* Step 2: Contact Details */}
                <Step title="Contact" description="Primary contact">
                  <div className="space-y-4 pt-1">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                        PRIMARY CONTACT NAME <span className="text-rose-400">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <User className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                        <input
                          type="text"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="John Doe"
                          className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                        OFFICIAL EMAIL ADDRESS <span className="text-rose-400">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <Mail className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="johndoe@acme.example.com"
                          className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                        PHONE NUMBER <span className="text-rose-400">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <Phone className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                        <input
                          type="tel"
                          required
                          maxLength={20}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/[^0-9+\s\-()]/g, "").slice(0, 20))}
                          placeholder="+919876543210"
                          className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-4 pt-6">
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMessage("");
                          setActiveTab("org");
                        }}
                        className="w-[44%] py-3.5 bg-[#070E1E]/90 border border-white/15 hover:bg-white/10 text-white font-semibold rounded-xl text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4 text-white" />
                        <span>Back to Org</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const contactErr = validateContactStep();
                          if (contactErr) {
                            setErrorMessage(contactErr);
                            return;
                          }
                          setErrorMessage("");
                          setActiveTab("address");
                        }}
                        className="w-[54%] py-3.5 bg-[#3B82F6] hover:bg-[#2563EB] text-white font-semibold rounded-xl text-sm transition-all shadow-[0_4px_25px_rgba(59,130,246,0.6)] flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>Next: Address Details</span>
                        <ArrowRight className="w-4 h-4 text-white" />
                      </button>
                    </div>
                  </div>
                </Step>

                {/* Step 3: Address Details */}
                <Step title="Address" description="Business address">
                  <div className="space-y-4 pt-1">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                        ADDRESS LINE 1
                      </label>
                      <div className="relative flex items-center">
                        <Building2 className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                        <input
                          type="text"
                          value={addressLine1}
                          onChange={(e) => setAddressLine1(e.target.value)}
                          placeholder="123 Business Park"
                          className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                        ADDRESS LINE 2
                      </label>
                      <div className="relative flex items-center">
                        <MapPin className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                        <input
                          type="text"
                          value={addressLine2}
                          onChange={(e) => setAddressLine2(e.target.value)}
                          placeholder="BKC, Bandra East"
                          className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                          CITY
                        </label>
                        <div className="relative flex items-center">
                          <Home className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                          <input
                            type="text"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder="Mumbai"
                            className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-3 pl-10 pr-3 text-white text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                          STATE
                        </label>
                        <div className="relative flex items-center">
                          <Map className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                          <input
                            type="text"
                            value={state}
                            onChange={(e) => setState(e.target.value)}
                            placeholder="Maharashtra"
                            className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-3 pl-10 pr-3 text-white text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                          PINCODE
                        </label>
                        <div className="relative flex items-center">
                          <Hash className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                          <input
                            type="text"
                            maxLength={6}
                            value={pincode}
                            onChange={(e) => setPincode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                            placeholder="400051"
                            className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-3 pl-10 pr-3 text-white font-mono text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest mb-1.5 text-[#64748B]">
                          COUNTRY
                        </label>
                        <div className="relative flex items-center">
                          <Globe className="absolute left-3.5 w-4 h-4 text-[#64748B]" />
                          <input
                            type="text"
                            value={country}
                            onChange={(e) => setCountry(e.target.value)}
                            placeholder="India"
                            className="w-full bg-[#070D1B]/90 border border-white/10 rounded-xl py-3 pl-10 pr-3 text-white text-sm focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] placeholder-[#475569] transition-all"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3.5 pt-4">
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMessage("");
                          setActiveTab("contact");
                        }}
                        className="w-[28%] sm:w-[24%] py-3.5 bg-[#070E1E]/90 border border-white/15 hover:bg-white/10 text-white font-semibold rounded-xl text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <ArrowLeft className="w-4 h-4 text-white" />
                        <span>Back</span>
                      </button>

                      <button
                        type="submit"
                        disabled={isLoading}
                        className="flex-1 py-3.5 bg-[#10B981] hover:bg-[#059669] text-white font-bold rounded-xl text-sm transition-all disabled:opacity-50 shadow-[0_4px_25px_rgba(16,185,129,0.55)] flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Submitting Registration...</span>
                          </>
                        ) : (
                          <span>Complete Organization Registration</span>
                        )}
                      </button>
                    </div>
                  </div>
                </Step>
              </Stepper>
            </form>
          </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
