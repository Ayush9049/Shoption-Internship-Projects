"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import LeadLensLogo from "../components/shared/LeadLensLogo";
import { saveStoredUser, formatFullAddress } from "../lib/user";
import { setAuthToken } from "../lib/auth";
import {
  Building,
  Building2,
  FileText,
  Globe,
  User,
  Mail,
  Phone,
  MapPin,
  Home,
  Hash,
  ArrowRight,
  ArrowLeft,
  Check,
  Loader2,
  AlertCircle,
  Send,
  ShieldCheck,
  X,
  RotateCcw,
  Link2,
} from "lucide-react";

// Standard Regex Patterns for Corporate Registration Validation
const REGEX_PATTERNS = {
  // 15-character Indian Goods & Services Tax Identification Number (e.g. 27AAACR1234F1Z5)
  GSTIN: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,

  // 10-character Company Permanent Account Number (e.g. AAACR1234F)
  PAN: /^[A-Z]{5}[0-9]{4}[A-Z]$/,

  // RFC 5322 compliant Corporate / Official Email
  EMAIL: /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/,

  // Indian (+91 / 0 followed by 10 digits starting with 6-9) or E.164 International Phone (7-15 digits)
  PHONE: /^(?:(?:\+|0{0,2})91[\s-]?)?[6-9]\d{9}$|^\+?[1-9]\d{6,14}$/,

  // Website URL (e.g. https://company.com or company.com)
  WEBSITE: /^(https?:\/\/)?([a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}(:\d{1,5})?(\/.*)?$/i,

  // 6-digit Indian Postal Pincode (starts with 1-9)
  PINCODE: /^[1-9][0-9]{5}$/,

  // Organization legal / trade name
  ORG_NAME: /^[a-zA-Z0-9\s&.,'()\-]{2,255}$/,

  // Primary Contact Full Name
  CONTACT_NAME: /^[a-zA-Z\s.'\-]{2,100}$/,
};

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    title: string;
    description: string;
    field?: string;
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successData, setSuccessData] = useState<{
    id?: number | string;
    message?: string;
    status?: string;
    org_name?: string;
    email?: string;
  } | null>(null);

  // Allow direct preview of the account ready confirmation screen via ?success=true or ?ready=true
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("success") === "true" || params.get("ready") === "true") {
        setSuccessData({
          id: 1001,
          status: "pending",
          message: "Your organization registration request has been submitted successfully for review.",
        });
      }
    }
  }, []);

  // Form State
  const [formData, setFormData] = useState({
    // Step 1: Organization & Address Details
    org_name: "",
    gst_number: "",
    website: "",
    address_line_1: "",
    city: "",
    state: "",
    pincode: "",
    country: "India",

    // Step 2: Contact Details
    contact_name: "",
    email: "",
    phone: "",

    // Internal defaults for backend compatibility
    pan: "",
    cin: "",
    business_type: "Private Limited Company",
    industry: "Technology",
  });

  // GST Availability & Validity State
  const [gstStatus, setGstStatus] = useState<"idle" | "checking" | "valid" | "invalid">("idle");
  const [gstMessage, setGstMessage] = useState("");
  const [isCheckingGst, setIsCheckingGst] = useState(false);

  // OTP Verification States (Backend implements Email OTP)
  const [emailStatus, setEmailStatus] = useState<"idle" | "verified" | "failed">("idle");
  const emailVerified = emailStatus === "verified";
  const [showEmailOtp, setShowEmailOtp] = useState(false);
  const [emailOtpDigits, setEmailOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [emailTimer, setEmailTimer] = useState(60);
  const [activeEmailBox, setActiveEmailBox] = useState<number | null>(null);
  const emailRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Loading states
  const [isSendingEmailOtp, setIsSendingEmailOtp] = useState(false);
  const [isVerifyingEmailOtp, setIsVerifyingEmailOtp] = useState(false);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);

  // Countdown timer for Email OTP Resend
  useEffect(() => {
    if (!showEmailOtp || emailTimer <= 0) return;
    const interval = setInterval(() => {
      setEmailTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [showEmailOtp, emailTimer]);

  const checkGstAvailability = async (gstToTest: string): Promise<boolean> => {
    const cleanGst = gstToTest.trim().toUpperCase();
    if (!cleanGst || !REGEX_PATTERNS.GSTIN.test(cleanGst)) {
      return false;
    }
    setIsCheckingGst(true);
    setGstStatus("checking");
    try {
      const res = await fetch(`/api/register/check-gst?gst_number=${encodeURIComponent(cleanGst)}`);
      const data = await res.json();
      if (res.ok && data.available) {
        setGstStatus("valid");
        setGstMessage(data.message || "GST number is valid and available.");
        clearFieldError("gst_number");
        return true;
      } else {
        setGstStatus("invalid");
        const msg = data.message || "A registration with this GST number already exists.";
        setGstMessage(msg);
        setFieldErrors((prev) => ({ ...prev, gst_number: msg }));
        return false;
      }
    } catch (err: any) {
      console.warn("GST check service connection notice:", err);
      // Soft fallback if backend check route is temporarily unavailable
      setGstStatus("valid");
      return true;
    } finally {
      setIsCheckingGst(false);
    }
  };

  const handleTriggerEmailOtp = async () => {
    const cleanEmail = formData.email.trim();
    if (!cleanEmail) {
      setFieldErrors((prev) => ({
        ...prev,
        email: "Please enter your official email address first.",
      }));
      return;
    }
    if (!REGEX_PATTERNS.EMAIL.test(cleanEmail)) {
      setFieldErrors((prev) => ({
        ...prev,
        email: "Please enter a valid corporate email format (e.g. name@company.com).",
      }));
      return;
    }
    clearFieldError("email");
    setIsSendingEmailOtp(true);
    try {
      const res = await fetch("/api/register/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });
      let data: any = {};
      try {
        data = await res.json();
      } catch {
        data = { message: "Unexpected server response. Please try again." };
      }
      if (!res.ok) {
        setFieldErrors((prev) => ({
          ...prev,
          email: data.detail || data.message || "Could not send OTP. Please try again.",
        }));
        return;
      }
      setShowEmailOtp(true);
      setEmailTimer(data.expires_in_seconds ? Math.min(data.expires_in_seconds, 60) : 60);
      setEmailOtpDigits(["", "", "", "", "", ""]);
      setEmailStatus("idle");
      setActiveEmailBox(0);
      setTimeout(() => {
        emailRefs.current[0]?.focus();
      }, 80);
    } catch (err: any) {
      console.warn("Failed to dispatch OTP:", err);
      setFieldErrors((prev) => ({
        ...prev,
        email: "Failed to connect to OTP service. Please ensure backend is running.",
      }));
    } finally {
      setIsSendingEmailOtp(false);
    }
  };

  const handleEmailOtpChange = async (index: number, val: string) => {
    clearFieldError("email");
    const char = val.replace(/[^0-9]/g, "").slice(-1);
    const next = [...emailOtpDigits];
    next[index] = char;
    setEmailOtpDigits(next);

    if (emailStatus === "failed") {
      setEmailStatus("idle");
    }

    if (char && index < 5) {
      emailRefs.current[index + 1]?.focus();
      setActiveEmailBox(index + 1);
    }

    if (next.every((d) => d !== "")) {
      const code = next.join("");
      setIsVerifyingEmailOtp(true);
      try {
        const res = await fetch("/api/register/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: formData.email.trim(), code }),
        });
        let data: any = {};
        try {
          data = await res.json();
        } catch {
          data = { message: "Invalid response from verification server." };
        }
        if (res.ok && data.verified !== false) {
          setEmailStatus("verified");
          if (data.verification_token) {
            setVerificationToken(data.verification_token);
          }
          setShowEmailOtp(false);
          clearFieldError("email");
        } else {
          setEmailStatus("failed");
          setFieldErrors((prev) => ({
            ...prev,
            email: data.detail || data.message || "Invalid or expired OTP code.",
          }));
        }
      } catch (err: any) {
        console.warn("OTP verification error:", err);
        setEmailStatus("failed");
        setFieldErrors((prev) => ({
          ...prev,
          email: "Failed to verify OTP code. Please check connection.",
        }));
      } finally {
        setIsVerifyingEmailOtp(false);
      }
    } else {
      if (emailStatus === "verified") {
        setEmailStatus("idle");
      }
    }
  };

  const handleEmailKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (!emailOtpDigits[index] && index > 0) {
        emailRefs.current[index - 1]?.focus();
        setActiveEmailBox(index - 1);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      emailRefs.current[index - 1]?.focus();
      setActiveEmailBox(index - 1);
    } else if (e.key === "ArrowRight" && index < 5) {
      emailRefs.current[index + 1]?.focus();
      setActiveEmailBox(index + 1);
    }
  };

  const handleEmailPaste = async (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/[^0-9]/g, "").slice(0, 6);
    if (!pasted) return;
    const next = [...emailOtpDigits];
    for (let i = 0; i < 6; i++) {
      next[i] = pasted[i] || "";
    }
    setEmailOtpDigits(next);
    const lastIdx = Math.min(pasted.length - 1, 5);
    emailRefs.current[lastIdx]?.focus();
    setActiveEmailBox(lastIdx);
    if (pasted.length === 6) {
      setIsVerifyingEmailOtp(true);
      try {
        const res = await fetch("/api/register/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: formData.email.trim(), code: pasted }),
        });
        let data: any = {};
        try {
          data = await res.json();
        } catch {
          data = { message: "Invalid response from verification server." };
        }
        if (res.ok && data.verified !== false) {
          setEmailStatus("verified");
          if (data.verification_token) {
            setVerificationToken(data.verification_token);
          }
          setShowEmailOtp(false);
          clearFieldError("email");
        } else {
          setEmailStatus("failed");
          setFieldErrors((prev) => ({
            ...prev,
            email: data.detail || data.message || "Invalid or expired OTP code.",
          }));
        }
      } catch (err: any) {
        setEmailStatus("failed");
      } finally {
        setIsVerifyingEmailOtp(false);
      }
    }
  };

  const handleResendEmailOtp = () => {
    handleTriggerEmailOtp();
  };

  const clearFieldError = (name: string) => {
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (errorBanner?.field === name) {
      setErrorBanner(null);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    clearFieldError(name);

    if (name === "gst_number") {
      const cleaned = value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 15);
      setGstStatus("idle");
      setGstMessage("");
      setFormData((prev) => {
        let updatedPan = prev.pan;
        if (cleaned.length === 15 && REGEX_PATTERNS.GSTIN.test(cleaned)) {
          updatedPan = cleaned.substring(2, 12);
        }
        return { ...prev, gst_number: cleaned, pan: updatedPan };
      });
      return;
    }

    if (name === "pincode") {
      const cleaned = value.replace(/[^0-9]/g, "").slice(0, 6);
      setFormData((prev) => ({ ...prev, pincode: cleaned }));
      return;
    }

    if (name === "email") {
      if (emailStatus !== "idle") setEmailStatus("idle");
      if (showEmailOtp) {
        setShowEmailOtp(false);
        setEmailOtpDigits(["", "", "", "", "", ""]);
      }
      setVerificationToken(null);
      setFormData((prev) => ({ ...prev, email: value }));
      return;
    }

    if (name === "phone") {
      const cleaned = value.replace(/[^0-9+\s\-()]/g, "").slice(0, 20);
      setFormData((prev) => ({ ...prev, phone: cleaned }));
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Validation Step 1: Organization & Address Details
  const validateStep1 = () => {
    const errors: Record<string, string> = {};

    const cleanOrg = formData.org_name.trim();
    if (!cleanOrg) {
      errors.org_name = "Organization name is required.";
    } else if (cleanOrg.length < 2) {
      errors.org_name = "Organization name must be at least 2 characters.";
    } else if (cleanOrg.length > 255) {
      errors.org_name = "Organization name cannot exceed 255 characters.";
    }

    const cleanGst = formData.gst_number.trim().toUpperCase();
    if (!cleanGst) {
      errors.gst_number = "GSTIN is required to register an organization workspace.";
    } else if (!REGEX_PATTERNS.GSTIN.test(cleanGst)) {
      errors.gst_number =
        "Invalid GSTIN format. Must be 15 characters matching state + PAN + entity code (e.g. 27ABCDE1234F1Z5).";
    }

    const cleanWebsite = formData.website.trim();
    if (cleanWebsite && !REGEX_PATTERNS.WEBSITE.test(cleanWebsite)) {
      errors.website = "Please enter a valid website URL (e.g. https://company.com).";
    }

    const cleanPincode = formData.pincode.trim();
    if (cleanPincode && !REGEX_PATTERNS.PINCODE.test(cleanPincode)) {
      errors.pincode = "Pincode must be a 6-digit postal code (e.g. 400051).";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstField = Object.keys(errors)[0];
      setErrorBanner({
        title: "Please review required details",
        description: errors[firstField],
        field: firstField,
      });
      return false;
    }

    setFieldErrors({});
    setErrorBanner(null);
    return true;
  };

  // Validation Step 2: Contact Details
  const validateStep2 = () => {
    const errors: Record<string, string> = {};

    const cleanContact = formData.contact_name.trim();
    if (!cleanContact) {
      errors.contact_name = "Primary contact name is required.";
    } else if (cleanContact.length < 2) {
      errors.contact_name = "Contact name must be at least 2 characters.";
    }

    const cleanEmail = formData.email.trim();
    if (!cleanEmail) {
      errors.email = "Official corporate email address is required.";
    } else if (!REGEX_PATTERNS.EMAIL.test(cleanEmail)) {
      errors.email = "Please enter a valid corporate email address (e.g. name@company.com).";
    } else if (!emailVerified) {
      errors.email = "Please verify your official email address via OTP to proceed.";
    }

    const rawPhone = formData.phone.trim();
    const cleanPhoneDigits = rawPhone.replace(/[\s\-()]/g, "");
    if (!rawPhone) {
      errors.phone = "Contact phone number is required.";
    } else if (!REGEX_PATTERNS.PHONE.test(cleanPhoneDigits)) {
      errors.phone = "Please enter a valid 10-digit mobile number with country code (e.g. +919876543210).";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstField = Object.keys(errors)[0];
      setErrorBanner({
        title: "Please complete verification",
        description: errors[firstField],
        field: firstField,
      });
      return false;
    }

    setFieldErrors({});
    setErrorBanner(null);
    return true;
  };

  const handleNextFromStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1()) {
      return;
    }

    // Check GST availability with backend if not already verified
    if (gstStatus !== "valid") {
      const isAvailable = await checkGstAvailability(formData.gst_number);
      if (!isAvailable) {
        return;
      }
    }

    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (!validateStep2()) {
      return;
    }

    setErrorBanner(null);
    setFieldErrors({});
    setIsSubmitting(true);

    const cleanGst = formData.gst_number.trim().toUpperCase();
    const cleanPan = cleanGst.length === 15 ? cleanGst.substring(2, 12) : formData.pan;

    let formattedWebsite = formData.website.trim();
    if (
      formattedWebsite &&
      !formattedWebsite.startsWith("http://") &&
      !formattedWebsite.startsWith("https://")
    ) {
      formattedWebsite = `https://${formattedWebsite}`;
    }

    const hasAddress = Boolean(
      formData.address_line_1.trim() ||
      formData.city.trim() ||
      formData.state.trim() ||
      formData.pincode.trim()
    );

    const payload = {
      org_name: formData.org_name.trim(),
      gst_number: cleanGst,
      pan: cleanPan || undefined,
      cin: formData.cin?.trim() || undefined,
      business_type: formData.business_type || undefined,
      industry: formData.industry || undefined,
      website: formattedWebsite || undefined,
      contact_name: formData.contact_name.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      verification_token: verificationToken || undefined,
      address_line_1: formData.address_line_1.trim() || undefined,
      city: formData.city.trim() || undefined,
      state: formData.state.trim() || undefined,
      pincode: formData.pincode.trim() || undefined,
      country: formData.country.trim() || "India",
      registered_address: hasAddress
        ? {
            address_line_1: formData.address_line_1.trim() || undefined,
            city: formData.city.trim() || undefined,
            state: formData.state.trim() || undefined,
            pincode: formData.pincode.trim() || undefined,
            country: formData.country.trim() || "India",
          }
        : undefined,
    };

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      let data: any = null;
      const resText = await res.text();
      try {
        data = resText ? JSON.parse(resText) : {};
      } catch {
        data = {};
      }

      if (!res.ok) {
        const errorsFound: Record<string, string> = {};
        let jumpToStep: 1 | 2 | null = null;
        let bannerMsg = "Please review the highlighted details to continue.";
        let bannerField: string | undefined = undefined;

        if (data.message || data.detail) {
          const rawText = String(data.message || data.detail);
          if (rawText.toLowerCase().includes("email")) {
            errorsFound.email = "This email address is already registered or pending review.";
            jumpToStep = 2;
            bannerField = "email";
            bannerMsg = "Official Email: This email is already registered.";
          } else if (rawText.toLowerCase().includes("gst")) {
            errorsFound.gst_number = "A registration request for this GST number already exists.";
            jumpToStep = 1;
            bannerField = "gst_number";
            bannerMsg = "GSTIN: An application for this GST number already exists.";
          } else if (rawText.toLowerCase().includes("verification")) {
            errorsFound.email = rawText;
            jumpToStep = 2;
            bannerField = "email";
            bannerMsg = rawText;
          } else {
            bannerMsg = rawText;
          }
        }

        setFieldErrors(errorsFound);
        setErrorBanner({
          title: "Submission could not be completed",
          description: bannerMsg,
          field: bannerField,
        });

        if (jumpToStep) {
          setStep(jumpToStep);
          return;
        }

        // Fallback for development demo when backend is offline
        if (res.status >= 500) {
          saveStoredUser({
            id: "usr_1001",
            fullName: formData.contact_name || formData.org_name || "Workspace Admin",
            email: formData.email,
            phone: formData.phone,
            role: "Workspace Owner",
            organization: {
              id: "org_1001",
              name: formData.org_name,
              gstin: cleanGst || undefined,
              pan: cleanPan || undefined,
              address: formData.address_line_1,
              city: formData.city,
              state: formData.state,
              pincode: formData.pincode,
            },
            billingProfile: {
              billingName: formData.org_name,
              gstin: cleanGst || "",
              billingEmail: formData.email,
              billingPhone: formData.phone,
              billingAddress: formatFullAddress({
                addressLine1: formData.address_line_1,
                city: formData.city,
                state: formData.state,
                pincode: formData.pincode,
              }),
            },
          });

          if (data?.token) {
            setAuthToken(data.token);
          }

          setSuccessData({
            id: 1001,
            status: "pending",
            message: "Your organization registration request has been submitted successfully for review.",
            org_name: formData.org_name,
            email: formData.email,
          });
          return;
        }

        return;
      }

      if (data?.token) {
        setAuthToken(data.token);
      }

      const assignedId = data.request_id || data.id || 1001;

      saveStoredUser({
        id: `usr_${assignedId}`,
        fullName: formData.contact_name || formData.org_name || "Workspace Admin",
        email: formData.email,
        phone: formData.phone,
        role: "Workspace Owner",
        organization: {
          id: `org_${assignedId}`,
          name: formData.org_name,
          gstin: cleanGst || undefined,
          pan: cleanPan || undefined,
          address: formData.address_line_1,
          city: formData.city,
          state: formData.state,
          pincode: formData.pincode,
        },
        billingProfile: {
          billingName: formData.org_name,
          gstin: cleanGst || "",
          billingEmail: formData.email,
          billingPhone: formData.phone,
          billingAddress: formatFullAddress({
            addressLine1: formData.address_line_1,
            city: formData.city,
            state: formData.state,
            pincode: formData.pincode,
          }),
        },
      });

      setSuccessData({
        id: assignedId,
        status: data.status || "pending",
        message: data.message || "Your organization registration request has been submitted successfully for review.",
        org_name: formData.org_name,
        email: formData.email,
      });
    } catch (err: any) {
      console.warn("Network error during registration, falling back to local demo success:", err);
      saveStoredUser({
        id: "usr_1001",
        fullName: formData.contact_name || formData.org_name || "Workspace Admin",
        email: formData.email,
        phone: formData.phone,
        role: "Workspace Owner",
        organization: {
          id: "org_1001",
          name: formData.org_name,
          gstin: cleanGst || undefined,
          pan: cleanPan || undefined,
          address: formData.address_line_1,
          city: formData.city,
          state: formData.state,
          pincode: formData.pincode,
        },
        billingProfile: {
          billingName: formData.org_name,
          gstin: cleanGst || "",
          billingEmail: formData.email,
          billingPhone: formData.phone,
          billingAddress: formatFullAddress({
            addressLine1: formData.address_line_1,
            city: formData.city,
            state: formData.state,
            pincode: formData.pincode,
          }),
        },
      });
      setSuccessData({
        id: 1001,
        status: "pending",
        message: "Your organization registration request has been submitted successfully for review.",
        org_name: formData.org_name,
        email: formData.email,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full relative flex flex-col text-[#F8FAFC] overflow-x-hidden bg-[#050813]">
      {/* Background Atmosphere Image */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none">
        <Image
          src="/New_changes/Registration_page_background.png"
          alt="Registration Background"
          fill
          priority
          quality={100}
          className="object-cover object-center"
          sizes="100vw"
        />
        {/* Subtle stage lighting gradients */}
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#050813]/80 via-[#050813]/30 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#050813]/80 via-[#050813]/30 to-transparent pointer-events-none" />
      </div>

      {/* Top Header Bar */}
      <header className="relative w-full h-16 sm:h-[72px] z-20 flex items-center border-b border-[#414753]/30 bg-[#0d1c2d]/80 backdrop-blur-[9.5px]">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <LeadLensLogo imageClassName="h-7 sm:h-8 w-auto object-contain transition-transform duration-200 group-hover:scale-105" />
          <div className="flex items-center gap-3">
            <div className="bg-[rgba(28,43,60,0.8)] border border-[rgba(65,71,83,0.3)] flex gap-2 items-center px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full select-none shadow-sm">
              <div className="bg-[#4edea3] rounded-full shadow-[0px_0px_8px_0px_#4edea3] size-2 shrink-0 animate-pulse" />
              <span className="font-semibold text-[#c1c6d5] text-[10px] sm:text-[11px] tracking-[0.55px] uppercase whitespace-nowrap">
                SUPER ADMIN VIEW
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Form Centerpiece */}
      <main className="flex-1 w-full max-w-[1247px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex items-center justify-center z-10">
        <div className="w-full">
          {successData ? (
            /* Success Confirmation Screen */
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="py-8 sm:py-12 px-4 max-w-lg mx-auto text-center flex flex-col items-center rounded-2xl bg-[rgba(13,21,34,0.92)] border border-[#1f2e45] backdrop-blur-xl shadow-2xl"
            >
              <div className="relative w-44 sm:w-52 h-32 sm:h-36 mb-3 sm:mb-4 flex items-center justify-center">
                <Image
                  src="/New_changes/TickMark.png"
                  alt="Account Ready"
                  width={220}
                  height={152}
                  priority
                  className="w-full h-full object-contain drop-shadow-[0_12px_28px_rgba(0,194,120,0.35)]"
                />
              </div>

              <h2 className="text-xl sm:text-[26px] font-extrabold text-white tracking-tight leading-snug mb-2">
                Your <span className="text-[#38bdf8]">LeadLens</span> account is ready!
              </h2>

              <p className="text-xs sm:text-[13.5px] text-slate-300 leading-relaxed mb-6 max-w-sm mx-auto">
                Your organization registration request has been submitted successfully for verification.
              </p>

              <div className="w-full rounded-xl bg-[#091322]/90 border border-[#182C4E] p-3.5 flex flex-col gap-3 mb-6 text-left">
                <div className="flex items-center justify-between border-b border-[#182C4E]/60 pb-2.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    APPLICATION REFERENCE
                  </span>
                  <span className="font-mono text-xs font-bold text-[#38bdf8] bg-[#0E1F3B] px-2 py-0.5 rounded border border-[#1C3A6A]">
                    REQ-{successData.id || "1001"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#0E1F3B] border border-[#1C3A6A] flex items-center justify-center text-[#38BDF8] shrink-0">
                      <Building size={16} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9.5px] font-bold text-slate-400 uppercase tracking-wider block">
                        ORGANIZATION
                      </span>
                      <span className="text-xs sm:text-[13px] font-semibold text-white truncate block">
                        {successData.org_name || formData?.org_name || "Acme Technologies"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#0E1F3B] border border-[#1C3A6A] flex items-center justify-center text-[#38BDF8] shrink-0">
                      <Mail size={16} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9.5px] font-bold text-slate-400 uppercase tracking-wider block">
                        PRIMARY EMAIL
                      </span>
                      <span className="text-xs sm:text-[13px] font-semibold text-white truncate block">
                        {successData.email || formData?.email || "admin@example.com"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#182C4E]/60 flex items-center justify-between text-xs">
                  <span className="text-slate-400 text-[11px]">Current Status:</span>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    Pending Review
                  </span>
                </div>
              </div>

              <div className="w-full flex flex-col gap-3">
                <Link
                  href="/choose-plan"
                  className="w-full py-3 rounded-lg text-xs sm:text-sm font-semibold text-white bg-[#2f80ed] hover:bg-[#2563eb] shadow-[0_0_15px_rgba(47,128,237,0.35)] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>View Plans</span>
                  <ArrowRight size={16} />
                </Link>

                <Link
                  href="/"
                  className="w-full py-3 rounded-lg text-xs sm:text-[13px] font-semibold text-slate-300 hover:text-white bg-[#081324] hover:bg-[#0D1D36] border border-[#182F52] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Home size={15} />
                  <span>Go to Home Page</span>
                </Link>

                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 px-1">
                  <Link
                    href={`/register/status?id=${successData.id || "1001"}`}
                    className="hover:text-[#38bdf8] transition-colors flex items-center gap-1"
                  >
                    <ShieldCheck size={12} />
                    <span>Track Status</span>
                  </Link>
                  <Link
                    href="/login"
                    className="hover:text-[#38bdf8] transition-colors"
                  >
                    Go to Sign In →
                  </Link>
                </div>
              </div>
            </motion.div>
          ) : (
            /* 2-Step Registration Layout (1:1 with Figma 533-84 & 197-2) */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              {/* LEFT COLUMN: Hero & Vertical Stepper */}
              <div className="lg:col-span-5 flex flex-col pt-2 lg:pt-4">
                <div className="flex flex-col gap-2.5 sm:gap-3">
                  <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-[-1.05px] text-white leading-[1.1]">
                    Set up your{" "}
                    <span className="bg-clip-text bg-gradient-to-r from-[#60a5fa] via-[#38bdf8] to-[#67e8f9] text-transparent block">
                      organization
                    </span>
                    <span className="bg-clip-text bg-gradient-to-r from-[#60a5fa] via-[#38bdf8] to-[#67e8f9] text-transparent block">
                      workspace
                    </span>
                  </h1>
                  <p className="text-[#94a3b8] text-sm sm:text-base font-normal">
                    Submit your business details .
                  </p>
                </div>

                {/* Vertical Stepper: Exactly matching Figma */}
                <div className="mt-8 sm:mt-10 flex flex-col gap-4 sm:gap-5">
                  {/* Step 1 Progress Item */}
                  <div
                    onClick={() => setStep(1)}
                    className="flex items-start gap-3.5 cursor-pointer group select-none"
                  >
                    <div
                      className={`size-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 transition-all duration-300 ${
                        step > 1
                          ? "bg-[#00c853]/15 border border-[#00c853] text-[#00c853] shadow-[0_0_10px_rgba(0,200,83,0.2)]"
                          : "bg-[#2f80ed] text-white shadow-[0_0_0_4px_rgba(47,128,237,0.2)]"
                      }`}
                    >
                      {step > 1 ? (
                        <Check size={14} className="stroke-[2.5]" />
                      ) : (
                        "1"
                      )}
                    </div>
                    <div>
                      <div
                        className={`text-sm font-bold transition-colors ${
                          step >= 1 ? "text-white" : "text-[#94a3b8]"
                        }`}
                      >
                        Organization
                      </div>
                      <div className="text-xs text-[#94a3b8] mt-0.5">
                        Business details
                      </div>
                    </div>
                  </div>

                  {/* Step 2 Progress Item */}
                  <div
                    onClick={() => {
                      if (validateStep1()) setStep(2);
                    }}
                    className="flex items-start gap-3.5 cursor-pointer group select-none"
                  >
                    <div
                      className={`size-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 transition-all duration-300 ${
                        step === 2
                          ? "bg-[#2f80ed] text-white shadow-[0_0_0_4px_rgba(47,128,237,0.2)]"
                          : "bg-[#0d1522] border border-[#334155] text-[#94a3b8]"
                      }`}
                    >
                      2
                    </div>
                    <div>
                      <div
                        className={`text-sm font-semibold transition-colors ${
                          step === 2 ? "text-white font-bold" : "text-[#94a3b8]"
                        }`}
                      >
                        Contact
                      </div>
                      <div className="text-xs text-[#64748b] mt-0.5">
                        Primary contact information
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Form Card */}
              <div className="lg:col-span-7">
                <div className="backdrop-blur-[11px] bg-[rgba(13,21,34,0.92)] border border-[#1f2e45] rounded-[16px] sm:rounded-[20px] p-5 sm:p-7 md:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
                  {/* Top Horizontal Stepper inside Card */}
                  <div className="border-b border-[#162338] pb-5 mb-5 flex items-center justify-center select-none">
                    <div className="flex items-center gap-3">
                      {/* Step 1 Indicator */}
                      <div
                        onClick={() => setStep(1)}
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <div
                          className={`size-[22px] rounded-full flex items-center justify-center text-[11px] font-bold transition-all ${
                            step > 1
                              ? "bg-[#00c853]/15 border border-[#00c853] text-[#00c853]"
                              : "bg-[#2f80ed] text-white shadow-[0_0_0_2px_rgba(47,128,237,0.3)]"
                          }`}
                        >
                          {step > 1 ? (
                            <Check size={12} className="stroke-[2.5]" />
                          ) : (
                            "1"
                          )}
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            step >= 1 ? "text-white" : "text-[#94a3b8]"
                          }`}
                        >
                          Organization
                        </span>
                      </div>

                      {/* Divider */}
                      <div className="w-12 sm:w-16 h-[2px] bg-[#1f2e45]" />

                      {/* Step 2 Indicator */}
                      <div
                        onClick={() => {
                          if (validateStep1()) setStep(2);
                        }}
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <div
                          className={`size-[22px] rounded-full flex items-center justify-center text-[11px] font-bold transition-all ${
                            step === 2
                              ? "bg-[#2f80ed] text-white shadow-[0_0_0_2px_rgba(47,128,237,0.3)]"
                              : "bg-[#050b14] border border-[#334155] text-[#94a3b8]"
                          }`}
                        >
                          2
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            step === 2 ? "text-white" : "text-[#94a3b8]"
                          }`}
                        >
                          Contact
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Error Banner */}
                  {errorBanner && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mb-5 p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg flex items-start gap-2.5 text-xs text-rose-300"
                    >
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-rose-200 block">{errorBanner.title}</span>
                        <span className="text-rose-300/90">{errorBanner.description}</span>
                      </div>
                    </motion.div>
                  )}

                  {/* FORM STEP 1: Organization & Address Details */}
                  {step === 1 && (
                    <motion.form
                      key="step1"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      transition={{ duration: 0.2 }}
                      onSubmit={handleNextFromStep1}
                      className="space-y-4"
                    >
                      {/* Section: Organization Details */}
                      <div>
                        <h2 className="text-xl sm:text-[22px] font-bold text-white tracking-[-0.5px]">
                          Organization Details
                        </h2>
                        <p className="text-xs sm:text-[13px] text-[#94a3b8] mt-1">
                          Enter your organization&apos;s legal and business information.
                        </p>
                      </div>

                      {/* Row 1: Org Name & GSTIN */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {/* Organization Name */}
                        <div>
                          <label className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#94a3b8] block mb-1.5">
                            ORGANIZATION NAME <span className="text-[#ef4444]">*</span>
                          </label>
                          <div
                            className={`relative flex items-center rounded-lg bg-[#0a101b] border transition-colors shadow-sm ${
                              fieldErrors.org_name
                                ? "border-rose-500/80 bg-rose-500/5 ring-1 ring-rose-500/40"
                                : "border-[#1f2e45] focus-within:border-[#2f80ed]"
                            }`}
                          >
                            <Building className="absolute left-3 w-4 h-4 text-[#64748b] pointer-events-none" />
                            <input
                              type="text"
                              name="org_name"
                              required
                              value={formData.org_name}
                              onChange={handleChange}
                              placeholder="Acme Technologies"
                              className="w-full bg-transparent py-2.5 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-[#f1f5f9] text-xs sm:text-sm placeholder-[#64748b] focus:outline-none"
                            />
                          </div>
                          {fieldErrors.org_name && (
                            <p className="text-[10px] text-rose-400 mt-1 font-medium">{fieldErrors.org_name}</p>
                          )}
                        </div>

                        {/* GSTIN */}
                        <div>
                          <label className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#94a3b8] block mb-1.5">
                            GSTIN / GST NUMBER <span className="text-[#ef4444]">*</span>
                          </label>
                          <div
                            className={`relative flex items-center rounded-lg bg-[#0a101b] border transition-colors shadow-sm ${
                              fieldErrors.gst_number || gstStatus === "invalid"
                                ? "border-rose-500/80 bg-rose-500/5 ring-1 ring-rose-500/40"
                                : gstStatus === "valid"
                                ? "border-emerald-500/80 bg-emerald-500/5 ring-1 ring-emerald-500/30"
                                : "border-[#1f2e45] focus-within:border-[#2f80ed]"
                            }`}
                          >
                            <FileText className="absolute left-3 w-4 h-4 text-[#64748b] pointer-events-none" />
                            <input
                              type="text"
                              name="gst_number"
                              required
                              maxLength={15}
                              value={formData.gst_number}
                              onChange={handleChange}
                              onBlur={() => {
                                if (
                                  formData.gst_number.length === 15 &&
                                  REGEX_PATTERNS.GSTIN.test(formData.gst_number)
                                ) {
                                  checkGstAvailability(formData.gst_number);
                                }
                              }}
                              placeholder="27ABCDE1234F1Z5"
                              className="w-full bg-transparent py-2.5 sm:py-3 pl-9 sm:pl-10 pr-9 sm:pr-10 text-[#f1f5f9] text-xs sm:text-sm uppercase tracking-wide placeholder-[#64748b] focus:outline-none"
                            />
                            {isCheckingGst ? (
                              <Loader2 className="absolute right-3 w-4 h-4 text-[#38bdf8] animate-spin pointer-events-none" />
                            ) : gstStatus === "valid" ? (
                              <Check className="absolute right-3 w-4 h-4 text-emerald-400 stroke-[3] pointer-events-none" />
                            ) : null}
                          </div>
                          {fieldErrors.gst_number ? (
                            <p className="text-[10px] text-rose-400 mt-1 font-medium">{fieldErrors.gst_number}</p>
                          ) : gstStatus === "checking" ? (
                            <p className="text-[10px] text-[#38bdf8] mt-1 flex items-center gap-1 font-medium">
                              <Loader2 size={10} className="animate-spin" /> Verifying GST availability with backend...
                            </p>
                          ) : gstStatus === "valid" ? (
                            <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1 font-medium">
                              <Check size={11} className="stroke-[2.5]" /> {gstMessage || "GST number is valid and available"}
                            </p>
                          ) : (
                            <p className="text-[10px] text-[#64748b] mt-1">
                              15-digit Tax Identification Number (e.g. 27ABCDE1234F1Z5)
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Row 2: Official Website */}
                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#94a3b8] block mb-1.5">
                          OFFICIAL WEBSITE
                        </label>
                        <div
                          className={`relative flex items-center rounded-lg bg-[#0a101b] border transition-colors shadow-sm ${
                            fieldErrors.website
                              ? "border-rose-500/80 bg-rose-500/5 ring-1 ring-rose-500/40"
                              : "border-[#1f2e45] focus-within:border-[#2f80ed]"
                          }`}
                        >
                          <Link2 className="absolute left-3 w-4 h-4 text-[#64748b] pointer-events-none" />
                          <input
                            type="text"
                            name="website"
                            value={formData.website}
                            onChange={handleChange}
                            placeholder="https://acme.example.com"
                            className="w-full bg-transparent py-2.5 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-[#f1f5f9] text-xs sm:text-sm placeholder-[#64748b] focus:outline-none"
                          />
                        </div>
                        {fieldErrors.website && (
                          <p className="text-[10px] text-rose-400 mt-1 font-medium">{fieldErrors.website}</p>
                        )}
                      </div>

                      {/* Section: Address Details */}
                      <div className="pt-2">
                        <h3 className="text-lg sm:text-[19px] font-bold text-white tracking-[-0.5px]">
                          Address Details
                        </h3>
                        <p className="text-xs sm:text-[13px] text-[#94a3b8] mt-0.5">
                          Enter your organization&apos;s registered address.
                        </p>
                      </div>

                      {/* Address Line 1 */}
                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#94a3b8] block mb-1.5">
                          ADDRESS LINE 1
                        </label>
                        <div className="relative flex items-center rounded-lg bg-[#0a101b] border border-[#1f2e45] focus-within:border-[#2f80ed] transition-colors shadow-sm">
                          <Building className="absolute left-3 w-4 h-4 text-[#64748b] pointer-events-none" />
                          <input
                            type="text"
                            name="address_line_1"
                            value={formData.address_line_1}
                            onChange={handleChange}
                            placeholder="123 Business Park"
                            className="w-full bg-transparent py-2.5 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-[#f1f5f9] text-xs sm:text-sm placeholder-[#64748b] focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Row: City & State */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#94a3b8] block mb-1.5">
                            CITY
                          </label>
                          <div className="relative flex items-center rounded-lg bg-[#0a101b] border border-[#1f2e45] focus-within:border-[#2f80ed] transition-colors shadow-sm">
                            <Home className="absolute left-3 w-4 h-4 text-[#64748b] pointer-events-none" />
                            <input
                              type="text"
                              name="city"
                              value={formData.city}
                              onChange={handleChange}
                              placeholder="Mumbai"
                              className="w-full bg-transparent py-2.5 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-[#f1f5f9] text-xs sm:text-sm placeholder-[#64748b] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#94a3b8] block mb-1.5">
                            STATE
                          </label>
                          <div className="relative flex items-center rounded-lg bg-[#0a101b] border border-[#1f2e45] focus-within:border-[#2f80ed] transition-colors shadow-sm">
                            <Building2 className="absolute left-3 w-4 h-4 text-[#64748b] pointer-events-none" />
                            <input
                              type="text"
                              name="state"
                              value={formData.state}
                              onChange={handleChange}
                              placeholder="Maharashtra"
                              className="w-full bg-transparent py-2.5 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-[#f1f5f9] text-xs sm:text-sm placeholder-[#64748b] focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Row: Pincode & Country */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#94a3b8] block mb-1.5">
                            PINCODE
                          </label>
                          <div
                            className={`relative flex items-center rounded-lg bg-[#0a101b] border transition-colors shadow-sm ${
                              fieldErrors.pincode
                                ? "border-rose-500/80 bg-rose-500/5 ring-1 ring-rose-500/40"
                                : "border-[#1f2e45] focus-within:border-[#2f80ed]"
                            }`}
                          >
                            <Hash className="absolute left-3 w-4 h-4 text-[#64748b] pointer-events-none" />
                            <input
                              type="text"
                              name="pincode"
                              maxLength={6}
                              value={formData.pincode}
                              onChange={handleChange}
                              placeholder="400051"
                              className="w-full bg-transparent py-2.5 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-[#f1f5f9] text-xs sm:text-sm placeholder-[#64748b] focus:outline-none"
                            />
                          </div>
                          {fieldErrors.pincode && (
                            <p className="text-[10px] text-rose-400 mt-1 font-medium">{fieldErrors.pincode}</p>
                          )}
                        </div>

                        <div>
                          <label className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#94a3b8] block mb-1.5">
                            COUNTRY
                          </label>
                          <div className="relative flex items-center rounded-lg bg-[#0a101b] border border-[#1f2e45] focus-within:border-[#2f80ed] transition-colors shadow-sm">
                            <Globe className="absolute left-3 w-4 h-4 text-[#64748b] pointer-events-none" />
                            <input
                              type="text"
                              name="country"
                              value={formData.country}
                              onChange={handleChange}
                              placeholder="India"
                              className="w-full bg-transparent py-2.5 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-[#f1f5f9] text-xs sm:text-sm placeholder-[#64748b] focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      {/* CTA Button: Next to Contact Details */}
                      <div className="pt-3">
                        <button
                          type="submit"
                          className="w-full py-3 sm:py-3.5 rounded-lg bg-[#2f80ed] hover:bg-[#2563eb] text-white font-semibold text-xs sm:text-sm shadow-[0_0_12px_rgba(47,128,237,0.35)] transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                        >
                          <span>Next: Contact Details</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>

                      {/* Footer: Sign in link */}
                      <div className="text-center pt-2 select-none">
                        <span className="text-xs text-[#94a3b8]">Already registered? </span>
                        <Link
                          href="/login"
                          className="text-xs text-[#38bdf8] hover:underline font-semibold transition-colors"
                        >
                          Sign In
                        </Link>
                      </div>
                    </motion.form>
                  )}

                  {/* FORM STEP 2: Contact Details */}
                  {step === 2 && (
                    <motion.form
                      key="step2"
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.2 }}
                      onSubmit={handleSubmit}
                      className="space-y-4"
                    >
                      {/* Step Header */}
                      <div>
                        <h2 className="text-xl sm:text-[22px] font-bold text-white tracking-[-0.5px]">
                          Contact Details
                        </h2>
                        <p className="text-xs sm:text-[13px] text-[#94a3b8] mt-1">
                          Enter the primary contact information for your organization.
                        </p>
                      </div>

                      {/* Primary Contact Name */}
                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#94a3b8] block mb-1.5">
                          PRIMARY CONTACT NAME <span className="text-[#ef4444]">*</span>
                        </label>
                        <div
                          className={`relative flex items-center rounded-lg bg-[#0a101b] border transition-colors shadow-sm ${
                            fieldErrors.contact_name
                              ? "border-rose-500/80 bg-rose-500/5 ring-1 ring-rose-500/40"
                              : "border-[#1f2e45] focus-within:border-[#2f80ed]"
                          }`}
                        >
                          <User className="absolute left-3 w-4 h-4 text-[#64748b] pointer-events-none" />
                          <input
                            type="text"
                            name="contact_name"
                            required
                            value={formData.contact_name}
                            onChange={handleChange}
                            placeholder="John Doe"
                            className="w-full bg-transparent py-2.5 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-[#f1f5f9] text-xs sm:text-sm placeholder-[#64748b] focus:outline-none"
                          />
                        </div>
                        {fieldErrors.contact_name && (
                          <p className="text-[10px] text-rose-400 mt-1 font-medium">{fieldErrors.contact_name}</p>
                        )}
                      </div>

                      {/* Official Email Address */}
                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#94a3b8] block mb-1.5">
                          OFFICIAL EMAIL ADDRESS <span className="text-[#ef4444]">*</span>
                        </label>
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`relative flex-1 flex items-center rounded-lg bg-[#0a101b] border transition-colors shadow-sm ${
                              emailStatus === "failed"
                                ? "border-[#FF2A5F] ring-1 ring-[#FF2A5F]/40"
                                : fieldErrors.email
                                ? "border-rose-500/80 bg-rose-500/5 ring-1 ring-rose-500/40"
                                : "border-[#1f2e45] focus-within:border-[#2f80ed]"
                            }`}
                          >
                            <Mail
                              className={`absolute left-3 w-4 h-4 pointer-events-none transition-colors ${
                                emailStatus === "failed" ? "text-[#FF4D79]" : "text-[#64748b]"
                              }`}
                            />
                            <input
                              type="email"
                              name="email"
                              required
                              value={formData.email}
                              onChange={handleChange}
                              placeholder="johndoe@acme.example.com"
                              className="w-full bg-transparent py-2.5 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-[#f1f5f9] text-xs sm:text-sm placeholder-[#64748b] focus:outline-none"
                            />
                          </div>

                          {emailStatus === "verified" ? (
                            <div className="h-[40px] sm:h-[44px] px-3.5 rounded-lg border border-[#00c853]/60 bg-[#00c853]/10 text-[#00c853] font-medium text-xs sm:text-sm flex items-center justify-center gap-1.5 shrink-0 select-none shadow-[0_0_10px_rgba(0,200,83,0.15)]">
                              <div className="w-4 h-4 rounded-full bg-[#00c853] flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 text-[#070b16] stroke-[3]" />
                              </div>
                              <span>Verified</span>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={handleTriggerEmailOtp}
                              disabled={isSendingEmailOtp}
                              className="h-[40px] sm:h-[44px] px-3.5 sm:px-4 rounded-lg border border-[#00C2FF]/70 hover:border-[#00C2FF] bg-[#031326]/60 hover:bg-[#00C2FF]/15 text-[#00C2FF] hover:text-white font-medium text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-[0_0_12px_rgba(0,194,255,0.15)] hover:shadow-[0_0_18px_rgba(0,194,255,0.3)] shrink-0 active:scale-[0.98] disabled:opacity-50"
                            >
                              {isSendingEmailOtp ? (
                                <>
                                  <Loader2 size={14} className="animate-spin" />
                                  <span>Sending...</span>
                                </>
                              ) : (
                                <>
                                  <Send size={14} className="rotate-[-20deg]" />
                                  <span>Verify Email</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                        {fieldErrors.email && (
                          <p className="text-[10px] text-rose-400 mt-1 font-medium">{fieldErrors.email}</p>
                        )}

                        {/* Inline OTP Section */}
                        {showEmailOtp && emailStatus !== "verified" && (
                          <div className="mt-3 p-3 rounded-lg bg-[#090e1a] border border-[#1e2a42] space-y-2">
                            <div className="flex items-center justify-between">
                              <p className="text-xs text-[#94a3b8]">
                                Enter the 6-digit OTP sent to{" "}
                                <span className="text-white font-medium">
                                  {formData.email || "your email"}
                                </span>
                              </p>
                              {isVerifyingEmailOtp && (
                                <span className="text-[11px] text-[#38bdf8] flex items-center gap-1 font-medium">
                                  <Loader2 size={12} className="animate-spin" /> Verifying...
                                </span>
                              )}
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="flex items-center gap-1.5 sm:gap-2">
                                {emailOtpDigits.map((digit, idx) => (
                                  <input
                                    key={idx}
                                    ref={(el) => {
                                      emailRefs.current[idx] = el;
                                    }}
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    maxLength={1}
                                    value={digit}
                                    onChange={(e) => handleEmailOtpChange(idx, e.target.value)}
                                    onKeyDown={(e) => handleEmailKeyDown(idx, e)}
                                    onPaste={handleEmailPaste}
                                    onFocus={() => setActiveEmailBox(idx)}
                                    onBlur={() => setActiveEmailBox(null)}
                                    className={`w-8 h-9 sm:w-9 sm:h-10 text-center text-xs sm:text-sm font-semibold rounded-md border bg-[#050b14] text-white transition-all outline-none caret-[#00C2FF] ${
                                      emailStatus === "failed"
                                        ? "border-[#FF2A5F]"
                                        : activeEmailBox === idx
                                        ? "border-[#00C2FF] shadow-[0_0_8px_rgba(0,194,255,0.7)]"
                                        : "border-[#1e2a42] hover:border-[#00C2FF]/60"
                                    }`}
                                  />
                                ))}
                              </div>

                              <div>
                                {emailStatus === "failed" || emailTimer <= 0 ? (
                                  <button
                                    type="button"
                                    onClick={handleResendEmailOtp}
                                    disabled={isSendingEmailOtp}
                                    className="flex items-center gap-1 text-[#00C2FF] hover:text-[#38bdf8] text-xs font-medium cursor-pointer transition-colors disabled:opacity-50"
                                  >
                                    <RotateCcw size={12} className="shrink-0" />
                                    <span>Resend Code</span>
                                  </button>
                                ) : (
                                  <span className="text-[#38bdf8] text-xs font-medium">
                                    Resend in 00:{String(emailTimer).padStart(2, "0")}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Phone Number */}
                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#94a3b8] block mb-1.5">
                          PHONE NUMBER <span className="text-[#ef4444]">*</span>
                        </label>
                        <div
                          className={`relative flex items-center rounded-lg bg-[#0a101b] border transition-colors shadow-sm ${
                            fieldErrors.phone
                              ? "border-rose-500/80 bg-rose-500/5 ring-1 ring-rose-500/40"
                              : "border-[#1f2e45] focus-within:border-[#2f80ed]"
                          }`}
                        >
                          <Phone className="absolute left-3 w-4 h-4 text-[#64748b] pointer-events-none" />
                          <input
                            type="tel"
                            name="phone"
                            required
                            value={formData.phone}
                            onChange={handleChange}
                            placeholder="+91 98765 43210"
                            className="w-full bg-transparent py-2.5 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-[#f1f5f9] text-xs sm:text-sm placeholder-[#64748b] focus:outline-none"
                          />
                        </div>
                        {fieldErrors.phone ? (
                          <p className="text-[10px] text-rose-400 mt-1 font-medium">{fieldErrors.phone}</p>
                        ) : (
                          <p className="text-[10px] text-[#64748b] mt-1">
                            Official contact number with country code (e.g. +91 98765 43210)
                          </p>
                        )}
                      </div>

                      {/* Actions: Back to Org & Submit */}
                      <div className="pt-3 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setErrorBanner(null);
                            setStep(1);
                          }}
                          className="py-2.5 sm:py-3 px-4 sm:px-5 rounded-lg border border-[#1e2a42] bg-[#090e1a] hover:bg-[#0f172a] text-[#94a3b8] hover:text-white font-medium text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ArrowLeft size={14} />
                          <span>Back to Org</span>
                        </button>
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="flex-1 py-2.5 sm:py-3 px-5 rounded-lg bg-[#2f80ed] hover:bg-[#2563eb] text-white font-semibold text-xs sm:text-sm shadow-[0_0_12px_rgba(47,128,237,0.35)] transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] disabled:opacity-50"
                        >
                          {isSubmitting ? (
                            <>
                              <Loader2 size={14} className="animate-spin" />
                              <span>Submitting...</span>
                            </>
                          ) : (
                            <>
                              <span>Submit</span>
                              <ArrowRight size={14} />
                            </>
                          )}
                        </button>
                      </div>

                      {/* Footer: Sign in link */}
                      <div className="text-center pt-2 select-none">
                        <span className="text-xs text-[#94a3b8]">Already registered? </span>
                        <Link
                          href="/login"
                          className="text-xs text-[#38bdf8] hover:underline font-semibold transition-colors"
                        >
                          Sign In
                        </Link>
                      </div>
                    </motion.form>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
