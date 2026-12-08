"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone,
  BarChart3,
  Calendar,
  Clock,
  Download,
  ChevronDown,
  ChevronUp,
  Check,
  Sliders,
  ArrowUpRight,
  X,
  Building2,
  Layers,
  Users,
  UserCheck,
  Info,
  Sparkles,
  Lightbulb,
  ShoppingCart,
  ShoppingBag,
  FileText,
  CreditCard,
  Plus,
  LayoutGrid,
  ShieldCheck,
  RefreshCw,
  Lock,
  MoreHorizontal,
  ExternalLink,
  Table as TableIcon,
  ArrowRight,
  Mail,
  Settings,
} from "lucide-react";
import Navbar from "../components/shared/Navbar";
import Footer from "../components/Footer";
import { getStoredUser, isUserRegistered, UserAccount } from "../lib/user";
import { useCart } from "../lib/cart";
import {
  useSubscribedProducts,
  getSubscribedProducts,
  SubscribedProduct,
  PLAN_META,
  setProductVerificationStatus,
  saveSubscribedProducts,
} from "../lib/subscriptions";

// WhatsApp Custom Icon
function WhatsAppIcon({
  className = "w-4 h-4 text-white",
  size = 18,
}: {
  className?: string;
  size?: number | string;
  strokeWidth?: number;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.007c.106.005.249-.04.39.299.144.347.491 1.2.534 1.287.043.087.072.188.014.303-.058.116-.087.188-.173.289l-.26.303c-.087.087-.177.182-.076.355.101.173.45 1.056 1.405 1.638.455.277.82.378 1.02.433.159.043.289.029.39-.087.13-.145.549-.636.694-.853.145-.217.29-.174.492-.101.202.072 1.286.607 1.503.715.217.108.361.166.414.255.053.089.053.52-.091.925z" />
    </svg>
  );
}

// Sample mock transactions matching Figma node 389:1541 & 393:1611
interface TransactionRecord {
  id: string;
  date: string;
  txnId: string;
  productPlan: string;
  amount: string;
  status: "Payment Successful" | "Pending Review" | "Failed";
  invoiceUrl: string;
}

const DEFAULT_TRANSACTIONS: TransactionRecord[] = [];

function checkIsOrganizationVerified(storedUser?: any): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (localStorage.getItem("leadlens_organization_verified") === "true") {
      return true;
    }
    const eventRaw = localStorage.getItem("leadlens_verification_status_updated");
    if (eventRaw) {
      const parsed = JSON.parse(eventRaw);
      if (
        parsed.status === "verified" ||
        parsed.is_verified === true ||
        parsed.type === "ORGANIZATION_VERIFIED"
      ) {
        return true;
      }
    }
    if (storedUser?.organization) {
      const org = storedUser.organization;
      if (
        org.is_verified === true ||
        org.verification_status === "verified" ||
        org.status === "approved" ||
        org.status === "active"
      ) {
        return true;
      }
    }
    const prods = getSubscribedProducts();
    if (prods.length > 0 && prods.every((p: SubscribedProduct) => p.status === "Active")) {
      return true;
    }
  } catch (_e) {}
  return false;
}

export default function MyProductsClient() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "subscribed_plans" | "overview" | "details" | "subscription" | "add_products"
  >("subscribed_plans");
  const [viewMode, setViewMode] = useState<"table" | "cards">("cards");
  const [activeActionRow, setActiveActionRow] = useState<string | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [filterPlan, setFilterPlan] = useState<string>("All Plans");
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [renewModalPlan, setRenewModalPlan] = useState<string | null>(null);
  const [renewDuration, setRenewDuration] = useState<"annual" | "monthly">("annual");
  const [renewUsers, setRenewUsers] = useState<number>(10);
  const [usageModalOpen, setUsageModalOpen] = useState(false);
  const [invoiceToast, setInvoiceToast] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);

  // Success Renewal Modal states (Post-renewal user management - Reference 1:1)
  const [renewSuccessData, setRenewSuccessData] = useState<{
    planName: string;
    duration: "annual" | "monthly";
    users: number;
  } | null>(null);
  const [assignmentMode, setAssignmentMode] = useState<"keep" | "new">("keep");
  const [advancedOpen, setAdvancedOpen] = useState(true);
  const [autoRenewalEnabled, setAutoRenewalEnabled] = useState(true);
  const [sendConfirmationEnabled, setSendConfirmationEnabled] = useState(true);

  // =========================================================================
  // BACKEND ROUTE NEEDED: POST /api/cart/items
  // Description: Appends additional plan seats or products onto user's existing cart session.
  // Request payload: { planId: string, quantityToAdd: number, billingCycle: "monthly" | "yearly" }
  // Response schema: { success: boolean, updatedQuantity: number, subtotal: number }
  // =========================================================================
  // Cart actions & state synced for Add Products tab
  const {
    selectedPlans,
    setQuantity,
    changeQuantity,
    isYearly,
    setIsYearly,
    planSubtotal,
    gstTax,
    grandTotal,
    isWhatsAppSelected,
    toggleWhatsApp,
  } = useCart();

  // Local steppers for Add Products tab - starting from 0 matching pricing tab
  const [connectAddSeats, setConnectAddSeats] = useState(0);
  const [insightAddSeats, setInsightAddSeats] = useState(0);
  const [intelligenceAddSeats, setIntelligenceAddSeats] = useState(0);

  // Appends chosen seats onto pre-existing plans in cart and resets counter to 0
  const handleAddPlanSeats = (
    planId: "connect" | "insight" | "intelligence",
    seats: number
  ) => {
    if (seats <= 0) return;
    const seatsToAdd = seats;
    const activeCycle = isYearly ? "yearly" : "monthly";

    // Adds onto pre-existing cart quantity
    changeQuantity(planId, seatsToAdd, activeCycle);

    // Reset the card counter back to 0 as requested
    if (planId === "connect") setConnectAddSeats(0);
    if (planId === "insight") setInsightAddSeats(0);
    if (planId === "intelligence") setIntelligenceAddSeats(0);

    const planName =
      planId === "connect"
        ? "Connect"
        : planId === "insight"
        ? "Insight"
        : "Intelligence";

    setInvoiceToast(`Added ${seatsToAdd} ${planName} seats to your cart!`);
    setTimeout(() => setInvoiceToast(null), 3000);
  };

  // State to toggle/display Activation Pending (Figma 393:1611) vs Active Plans (Figma 380:641)
  const [isActivationPending, setIsActivationPending] = useState<boolean>(true);
  const [rejectionData, setRejectionData] = useState<{
    isRejected: boolean;
    reason?: string;
    title?: string;
    message?: string;
  } | null>(null);

  // Live dynamic subscriptions synced with cart and purchases across windows
  const { products, totalUsers, activePlansCount, billingCycle } =
    useSubscribedProducts();

  useEffect(() => {
    if (renewModalPlan) {
      const matched = products.find(
        (p) =>
          p.name.toLowerCase() === renewModalPlan.toLowerCase() ||
          p.id.toLowerCase() === renewModalPlan.toLowerCase()
      );
      setRenewUsers(matched?.users || 10);
      setRenewDuration("annual");
    }
  }, [renewModalPlan, products]);

  const handleProceedRenewal = () => {
    if (!renewModalPlan) return;
    const planKey = renewModalPlan.toLowerCase();
    const isYearly = renewDuration === "annual";
    setIsYearly(isYearly);
    setQuantity(planKey, renewUsers, isYearly ? "yearly" : "monthly");
    setRenewSuccessData({
      planName: renewModalPlan,
      duration: renewDuration,
      users: renewUsers,
    });
    setRenewModalPlan(null);
  };

  const handleConfirmRenewalSuccess = () => {
    const planName = renewSuccessData?.planName || "Plan";
    setRenewSuccessData(null);
    setInvoiceToast(
      `${planName} renewed successfully with ${
        assignmentMode === "keep" ? "same users preserved" : "new assignment"
      }!`
    );
    setTimeout(() => setInvoiceToast(null), 4000);
  };

  const handleDownloadRenewalInvoice = () => {
    setInvoiceToast("Renewal Invoice #LL-INV-2026-089 downloaded.");
    setTimeout(() => setInvoiceToast(null), 3500);
  };

  // Lock body scroll when any modal is open so the background page and footer cannot scroll
  useEffect(() => {
    const isAnyModalOpen = Boolean(
      renewModalPlan || renewSuccessData || adminModalOpen || usageModalOpen
    );
    if (isAnyModalOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [renewModalPlan, renewSuccessData, adminModalOpen, usageModalOpen]);

  useEffect(() => {
    setMounted(true);
    if (!isUserRegistered()) {
      router.replace("/login?redirect=/my-products");
      return;
    }
    const initialUser = getStoredUser();
    setUserAccount(initialUser);
    const initiallyVerified = checkIsOrganizationVerified(initialUser);
    if (initiallyVerified) {
      setIsActivationPending(false);
      setProductVerificationStatus(true);
    }

    const handleUpdate = () => {
      if (!isUserRegistered()) {
        router.replace("/login?redirect=/my-products");
        return;
      }
      const updatedUser = getStoredUser();
      setUserAccount(updatedUser);
      if (checkIsOrganizationVerified(updatedUser)) {
        setIsActivationPending(false);
        setProductVerificationStatus(true);
      }
    };
    window.addEventListener("leadlens_user_updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);

    // Fetch live account status & review verification from backend
    const fetchOnboardingStatus = async () => {
      try {
        const { getAuthToken } = await import("../lib/auth");
        const token = getAuthToken();
        const stored = getStoredUser();
        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;
        if (stored?.organization?.id) {
          headers["x-org-id"] = String(stored.organization.id);
        }
        if (stored?.email) {
          headers["x-user-email"] = stored.email;
        }

        const res = await fetch("/api/public/account/onboarding-status", { headers });
        if (res.ok) {
          const data = await res.json();
          if (data) {
            const isRej =
              data.stage === "REJECTED" ||
              data.organization?.verification_status === "rejected" ||
              Boolean(data.rejection_reason) ||
              Boolean(data.organization?.rejection_reason);

            if (isRej) {
              const rReason =
                data.rejection_reason ||
                data.organization?.rejection_reason ||
                "Invalid business registration documents and fake GST number";
              if (typeof window !== "undefined") {
                localStorage.removeItem("leadlens_organization_verified");
              }
              setRejectionData({
                isRejected: true,
                reason: rReason,
                title: data.review_status?.title || "Organization Verification Declined",
                message:
                  data.review_status?.message ||
                  `Your organization verification was declined: ${rReason}`,
              });
              setIsActivationPending(true);
              setProductVerificationStatus(false);
            } else if (data.stage && data.stage !== "NONE") {
              setRejectionData(null);
              const isVerified =
                Boolean(data.organization?.is_verified) ||
                data.organization?.verification_status === "verified" ||
                data.organization?.status === "approved" ||
                data.organization?.status === "active" ||
                data.stage === "COMPLETED" ||
                data.stage === "ACTIVE";
              setIsActivationPending(!isVerified);
              if (isVerified) {
                setProductVerificationStatus(true);
                if (typeof window !== "undefined") {
                  localStorage.setItem("leadlens_organization_verified", "true");
                }
              }
            } else {
              // Preserve local verification if previously approved
              if (checkIsOrganizationVerified(stored)) {
                setIsActivationPending(false);
                setProductVerificationStatus(true);
              }
            }

            if (Array.isArray(data.subscribed_products)) {
              if (data.subscribed_products.length > 0) {
                const isVerified =
                  Boolean(data.organization?.is_verified) ||
                  data.organization?.verification_status === "verified" ||
                  data.organization?.status === "approved" ||
                  data.organization?.status === "active" ||
                  data.stage === "COMPLETED" ||
                  data.stage === "ACTIVE" ||
                  checkIsOrganizationVerified(stored);

                const backendProducts: SubscribedProduct[] = data.subscribed_products.map((sp: any) => {
                  const spName = sp.name || "Connect";
                  const baseId = spName.toLowerCase().includes("connect")
                    ? "connect"
                    : spName.toLowerCase().includes("insight")
                    ? "insight"
                    : spName.toLowerCase().includes("intelligence")
                    ? "intelligence"
                    : spName.toLowerCase().includes("whatsapp")
                    ? "whatsapp"
                    : spName.toLowerCase().includes("gold")
                    ? "gold"
                    : spName.toLowerCase().includes("silver")
                    ? "silver"
                    : spName.toLowerCase().includes("bronze")
                    ? "bronze"
                    : String(sp.plan_id || "connect");
                  const meta = PLAN_META[baseId] || {
                    name: spName,
                    description: "Enterprise voice and conversation solution.",
                    iconBg: "bg-[#0E4FD1]",
                    features: ["Active License", "Team Access"],
                  };
                  return {
                    id: baseId,
                    name: spName,
                    description: sp.description || meta.description,
                    users: sp.seats || 10,
                    billingCycle: sp.billing_cycle === "Yearly" ? ("Annual" as const) : ("Monthly" as const),
                    status: (isVerified || sp.status === "active") ? ("Active" as const) : ("Under Review" as const),
                    purchasedAt: sp.purchased_at || new Date().toISOString(),
                  };
                });
                saveSubscribedProducts(backendProducts);
              } else {
                saveSubscribedProducts([]);
              }
            } else {
              saveSubscribedProducts([]);
            }

            if (Array.isArray(data.recent_transactions) && data.recent_transactions.length > 0) {
              const mappedTxns: TransactionRecord[] = data.recent_transactions.map((t: any, idx: number) => ({
                id: t.transaction_id || `txn_${idx}`,
                date: t.date
                  ? new Date(t.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
                  : "Recent",
                txnId: t.transaction_id || `LL-TXN-${idx}`,
                productPlan: t.products || "Subscription Plan",
                amount: typeof t.amount === "number" ? `₹${t.amount.toLocaleString("en-IN")}` : (t.amount || "₹0"),
                status: "Payment Successful",
                invoiceUrl: t.invoice_download_url || "#",
              }));
              setTransactions(mappedTxns);
            } else {
              setTransactions([]);
            }
          }
        }
      } catch (_err) {
        // Fallback gracefully
      }
    };
    fetchOnboardingStatus();

    // Poll onboarding status every 5 seconds while awaiting activation
    const pollInterval = setInterval(() => {
      fetchOnboardingStatus();
    }, 5000);

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener("leadlens_user_updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [router]);

  // Listen for live verification / rejection updates across tabs and windows
  useEffect(() => {
    const handleStatusEvent = (eventData: any) => {
      if (!eventData) return;
      if (eventData.type === "ORGANIZATION_VERIFIED" || eventData.status === "verified") {
        setIsActivationPending(false);
        setRejectionData(null);
        setProductVerificationStatus(true);
        if (typeof window !== "undefined") {
          localStorage.setItem("leadlens_organization_verified", "true");
        }
        setInvoiceToast("⚡ Organization verified by Owner! Your subscribed plans are now active.");
        setTimeout(() => setInvoiceToast(null), 5000);
      } else if (eventData.type === "ORGANIZATION_REJECTED" || eventData.status === "rejected") {
        const reason = eventData.reason || "Invalid business registration documents and fake GST number";
        if (typeof window !== "undefined") {
          localStorage.removeItem("leadlens_organization_verified");
        }
        setRejectionData({
          isRejected: true,
          reason,
          title: "Organization Verification Declined",
          message: `Your organization verification was declined: ${reason}`,
        });
        setIsActivationPending(true);
        setProductVerificationStatus(false);
        setInvoiceToast(`🚫 Organization verification was declined: ${reason}`);
        setTimeout(() => setInvoiceToast(null), 5000);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === "leadlens_verification_status_updated" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          handleStatusEvent(parsed);
        } catch (_err) {}
      }
    };
    window.addEventListener("storage", handleStorage);

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        bc = new BroadcastChannel("leadlens_purchases");
        bc.onmessage = (event) => {
          if (event.data) {
            handleStatusEvent(event.data);
          }
        };
      }
    } catch (_err) {}

    return () => {
      window.removeEventListener("storage", handleStorage);
      if (bc) {
        try {
          bc.close();
        } catch (_e) {}
      }
    };
  }, []);

  const organizationName =
    userAccount?.organization?.name?.trim() || "Your Organization";

  // Filter products by selected dropdown filter
  const filteredProducts = products.filter((p) => {
    if (filterPlan === "All Plans") return true;
    if (filterPlan === "Active") return !isActivationPending;
    if (filterPlan === "Pending Activation") return isActivationPending;
    if (filterPlan === "Expiring Soon") return !isActivationPending && p.id === "insight";
    if (filterPlan === "Connect") return p.id === "connect";
    if (filterPlan === "Insight") return p.id === "insight";
    if (filterPlan === "WhatsApp") return p.id === "whatsapp";
    return true;
  });

  const handleDownloadInvoice = (txnId: string) => {
    setInvoiceToast(`Invoice for ${txnId} generated and downloaded.`);
    setTimeout(() => setInvoiceToast(null), 3500);
  };

  if (mounted && !isUserRegistered()) {
    return (
      <div className="flex flex-col min-h-screen bg-[#030714] text-white">
        <Navbar />
        <main className="flex-1 flex items-center justify-center p-6 pt-32 pb-20">
          <div className="text-center space-y-4 max-w-md">
            <h1 className="text-2xl font-bold">Please sign in</h1>
            <p className="text-sm text-slate-400">
              You need to be signed in to view your subscribed products and organization licenses.
            </p>
            <Link
              href="/login?redirect=/my-products"
              className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-[#0066FF] hover:bg-[#0055EE] text-white text-sm font-semibold transition-all"
            >
              Sign In
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#030714] text-white selection:bg-[#0066FF] selection:text-white relative overflow-x-hidden">
      {/* ── Ambient Radial Glows (Figma Node 380:840 1:1) ── */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
        <div className="absolute left-1/2 top-10 -translate-x-1/2 w-[1200px] h-[650px] bg-gradient-to-b from-[#0066FF]/18 via-[#00C2FF]/8 to-transparent rounded-full blur-[140px]" />
        <div className="absolute right-0 bottom-1/4 w-[600px] h-[500px] bg-[#00C2FF]/5 rounded-full blur-[150px]" />
      </div>

      {/* ── Global Header Bar ── */}
      <Navbar />

      {/* ── Toast Notification for Invoices ── */}
      {invoiceToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#09172B] border border-[#00C2FF]/40 text-white px-4 py-3 rounded-xl shadow-[0_10px_30px_rgba(0,194,255,0.25)] flex items-center gap-3 animate-in slide-in-from-bottom-3 duration-200">
          <Download size={16} className="text-[#00C2FF]" />
          <span className="text-xs sm:text-sm font-medium">{invoiceToast}</span>
        </div>
      )}

      {/* ── Main Content Area ── */}
      <main className="relative z-10 flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-28 sm:pt-32 pb-20">
        {/* ── Top Hero Section (Figma node 380:1014 & 393:1611) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-2 pb-8">
          {/* Left Hero Column: Title & Subtitle */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <h1 className="text-3xl sm:text-4xl lg:text-[48px] font-extrabold text-white tracking-[-1.2px] leading-tight sm:leading-[52px]">
              My Products
            </h1>
            <p className="text-[#94A3B8] text-sm sm:text-base leading-relaxed mt-3.5 max-w-sm">
              Manage your subscribed products, plan details and account status.
            </p>
          </div>

          {/* Center Hero Column: 3D Isometric Blue Tiered Layers Graphic */}
          <div className="lg:col-span-3 flex items-center justify-center py-2">
            <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center">
              <Image
                src="/isometric_layers.png"
                alt="LeadLens Tiered Stack Graphic"
                width={144}
                height={144}
                priority
                className="object-contain drop-shadow-[0px_18px_25px_rgba(20,95,200,0.35)] select-none hover:scale-105 transition-transform duration-300"
              />
            </div>
          </div>

          {/* Right Hero Column: Under Review Callout Card (Figma node 380:1040 & 393:1611) */}
          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#182438]/80 pt-5 lg:pt-0 pl-0 lg:pl-6 flex flex-col gap-2.5">
            {rejectionData?.isRejected ? (
              <>
                {/* Status Pill: Verification Declined */}
                <div className="self-start bg-rose-500/15 border border-rose-500/40 px-3.5 py-1.5 rounded-full shadow-sm flex items-center gap-1.5">
                  <X size={13} className="text-rose-400" />
                  <span className="text-rose-400 text-xs font-semibold tracking-wide">
                    Verification Declined
                  </span>
                </div>

                {/* Heading */}
                <h2 className="text-lg sm:text-[20px] font-bold text-white tracking-[-0.5px] leading-snug">
                  {rejectionData.title || "Organization Verification Declined"}
                </h2>

                {/* Description */}
                <p className="text-rose-200/90 text-xs sm:text-[14px] leading-relaxed">
                  {rejectionData.message || `Reason: ${rejectionData.reason}`}
                </p>
                <div className="mt-1 text-[11px] text-slate-400">
                  Plan assignments are disabled. Please contact support to submit updated credentials.
                </div>
              </>
            ) : isActivationPending ? (
              <>
                {/* Status Pill: Under Scrutiny (Figma 393:1611) */}
                <div className="self-start bg-[#F59E0B]/12 border border-[#F59E0B]/40 px-3.5 py-1.5 rounded-full shadow-sm flex items-center gap-1.5">
                  <Clock size={13} className="text-[#F59E0B]" />
                  <span className="text-[#F59E0B] text-xs font-semibold tracking-wide">
                    Under Scrutiny
                  </span>
                </div>

                {/* Heading */}
                <h2 className="text-lg sm:text-[20px] font-bold text-white tracking-[-0.5px] leading-snug">
                  Your account is under review
                </h2>

                {/* Description */}
                <p className="text-[#94A3B8] text-xs sm:text-[14px] leading-relaxed">
                  We&apos;re verifying your organization details. You&apos;ll get an update on your
                  registered email and mobile number soon.
                </p>
              </>
            ) : (
              <>
                {/* Status Pill: Active Workspace (Figma 380:641) */}
                <div className="self-start bg-[#10B981]/15 border border-[#10B981]/40 px-3.5 py-1.5 rounded-full shadow-sm flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-[#10B981]" />
                  <span className="text-[#10B981] text-xs font-semibold tracking-wide">
                    Active Workspace
                  </span>
                </div>

                {/* Heading */}
                <h2 className="text-lg sm:text-[20px] font-bold text-white tracking-[-0.5px] leading-snug">
                  All Systems Operational
                </h2>

                {/* Description */}
                <p className="text-[#94A3B8] text-xs sm:text-[14px] leading-relaxed">
                  Your organization details have been approved. All communication channels, dialers, and AI intelligence tools are live.
                </p>
              </>
            )}
          </div>
        </div>

        {/* ── Section: QuickStatsStrip (4 Metric Cards, Figma node 389:1290 & 393:1611) ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8 mt-2">
          {/* Card 1: ORGANIZATION */}
          <div className="bg-[#0D1726]/70 border border-[#182438] p-[17px] rounded-[12px] flex items-center gap-4 backdrop-blur-md hover:border-[#1E324D] transition-colors">
            <div className="w-12 h-12 rounded-[12px] bg-[#142033] border border-[#1E324D] flex items-center justify-center shrink-0">
              <Building2 size={22} className="text-[#38BDF8]" />
            </div>
            <div className="min-w-0">
              <span className="text-[12px] font-semibold text-[#94A3B8] tracking-[0.6px] uppercase block">
                ORGANIZATION
              </span>
              <span className="text-[14px] font-bold text-white truncate block">
                {organizationName}
              </span>
            </div>
          </div>

          {/* Card 2: ACTIVE PLANS */}
          <div className="bg-[#0D1726]/70 border border-[#182438] p-[17px] rounded-[12px] flex items-center gap-4 backdrop-blur-md hover:border-[#1E324D] transition-colors">
            <div className="w-12 h-12 rounded-[12px] bg-[#142033] border border-[#1E324D] flex items-center justify-center shrink-0">
              <Layers size={22} className="text-[#38BDF8]" />
            </div>
            <div className="min-w-0">
              <span className="text-[12px] font-semibold text-[#94A3B8] tracking-[0.6px] uppercase block">
                ACTIVE PLANS
              </span>
              <span className="text-[14px] font-bold text-white truncate block">
                {activePlansCount} Plans
              </span>
            </div>
          </div>

          {/* Card 3: TOTAL USERS */}
          <div className="bg-[#0D1726]/70 border border-[#182438] p-[17px] rounded-[12px] flex items-center gap-4 backdrop-blur-md hover:border-[#1E324D] transition-colors">
            <div className="w-12 h-12 rounded-[12px] bg-[#142033] border border-[#1E324D] flex items-center justify-center shrink-0">
              <Users size={22} className="text-[#38BDF8]" />
            </div>
            <div className="min-w-0">
              <span className="text-[12px] font-semibold text-[#94A3B8] tracking-[0.6px] uppercase block">
                TOTAL USERS
              </span>
              <span className="text-[14px] font-bold text-white truncate block">
                {totalUsers}
              </span>
            </div>
          </div>

          {/* Card 4: NEXT RENEWAL */}
          <div className="bg-[#0D1726]/70 border border-[#182438] p-[17px] rounded-[12px] flex items-center gap-4 backdrop-blur-md hover:border-[#1E324D] transition-colors">
            <div className="w-12 h-12 rounded-[12px] bg-[#142033] border border-[#1E324D] flex items-center justify-center shrink-0">
              <Calendar size={22} className="text-[#38BDF8]" />
            </div>
            <div className="min-w-0">
              <span className="text-[12px] font-semibold text-[#94A3B8] tracking-[0.6px] uppercase block">
                NEXT RENEWAL
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[14px] font-bold text-white truncate block">
                  16 Dec 2026
                </span>
                <Info size={13} className="text-slate-400 shrink-0" />
              </div>
            </div>
          </div>
        </div>

        {/* ── Tabs & Action Bar (1:1 with Figma node 389:1339 & Subscribed Plans design) ── */}
        <div className="border-b border-[#182438]/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-4 mb-8">
          {/* Navigation Tabs */}
          <div className="flex items-center gap-8 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
            {/* Tab 1: Subscribed Plans */}
            <button
              type="button"
              onClick={() => setActiveTab("subscribed_plans")}
              className={`relative flex items-center gap-2 py-3.5 text-[15px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === "subscribed_plans" || activeTab === "overview"
                  ? "text-white"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              <span>Subscribed Plans</span>
              {(activeTab === "subscribed_plans" || activeTab === "overview") && (
                <motion.div
                  layoutId="myProductsActiveTabIndicator"
                  transition={{ type: "spring", stiffness: 450, damping: 35 }}
                  className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#0084FF] shadow-[0_0_12px_rgba(0,132,255,0.7)]"
                />
              )}
            </button>

            {/* Tab 2: Plan Details */}
            <button
              type="button"
              onClick={() => setActiveTab("details")}
              className={`relative flex items-center gap-2 py-3.5 text-[15px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === "details"
                  ? "text-white"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              <span>Plan Details</span>
              {activeTab === "details" && (
                <motion.div
                  layoutId="myProductsActiveTabIndicator"
                  transition={{ type: "spring", stiffness: 450, damping: 35 }}
                  className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#0084FF] shadow-[0_0_12px_rgba(0,132,255,0.7)]"
                />
              )}
            </button>

            {/* Tab 3: Subscription & Renewal */}
            <button
              type="button"
              onClick={() => setActiveTab("subscription")}
              className={`relative flex items-center gap-2 py-3.5 text-[15px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === "subscription"
                  ? "text-white"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              <span>Subscription & Renewal</span>
              {activeTab === "subscription" && (
                <motion.div
                  layoutId="myProductsActiveTabIndicator"
                  transition={{ type: "spring", stiffness: 450, damping: 35 }}
                  className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#0084FF] shadow-[0_0_12px_rgba(0,132,255,0.7)]"
                />
              )}
            </button>

            {/* Tab 4: Add Products */}
            <button
              type="button"
              onClick={() => setActiveTab("add_products")}
              className={`relative flex items-center gap-2 py-3.5 text-[15px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === "add_products"
                  ? "text-white"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              <span>Add Products</span>
              {activeTab === "add_products" && (
                <motion.div
                  layoutId="myProductsActiveTabIndicator"
                  transition={{ type: "spring", stiffness: 450, damping: 35 }}
                  className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#0084FF] shadow-[0_0_12px_rgba(0,132,255,0.7)]"
                />
              )}
            </button>
          </div>
        </div>

        {/* ── TAB CONTENT 1: SUBSCRIBED PLANS (Table View / Cards View + Recent Transactions) ── */}
        {(activeTab === "subscribed_plans" || activeTab === "overview") && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-10"
          >
            {/* ── Section: Your Subscribed Products ── */}
            <section>
              {/* Header: Title + Controls + Go to Admin Button (1:1 with user design screenshot) */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-5">
                <div className="flex items-center gap-3.5 flex-wrap">
                  <h3 className="text-xl sm:text-2xl font-bold text-white tracking-[-0.5px]">
                    Your Subscribed Products
                  </h3>

                  {isActivationPending ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F59E0B]/12 border border-[#F59E0B]/30 text-[#F59E0B] text-xs font-semibold">
                      <Clock size={12} />
                      <span>Pending Activation</span>
                    </span>
                  ) : products.length > 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
                      <ShieldCheck size={12} />
                      <span>Active</span>
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
                  {/* View Mode Switcher: Cards View (Default) vs Table View */}
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0A1424] border border-[#182C4E] text-xs">
                    <button
                      type="button"
                      onClick={() => setViewMode("table")}
                      title="Table View (Design Screenshot)"
                      className={`px-2.5 py-1.5 rounded-md font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                        viewMode === "table"
                          ? "bg-[#0084FF] text-white shadow-sm"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <TableIcon size={13} />
                      <span>Table</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("cards")}
                      title="Cards View"
                      className={`px-2.5 py-1.5 rounded-md font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                        viewMode === "cards"
                          ? "bg-[#0084FF] text-white shadow-sm"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <LayoutGrid size={13} />
                      <span>Cards</span>
                    </button>
                  </div>

                  {/* All Plans Filter Dropdown */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setFilterDropdownOpen(!filterDropdownOpen)}
                      className="bg-[#0D1726]/80 hover:bg-[#13233A] border border-[#182438] text-[#CBD5E1] px-3.5 py-2 rounded-[8px] text-[12px] font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>{filterPlan}</span>
                      <ChevronDown size={14} className="text-slate-400" />
                    </button>

                    {filterDropdownOpen && (
                      <div className="absolute right-0 top-full mt-1.5 w-44 rounded-xl bg-[#091528] border border-[#1A3156] shadow-[0_12px_30px_rgba(0,0,0,0.85)] backdrop-blur-xl p-1.5 z-30 text-left text-xs font-medium animate-in fade-in zoom-in-95 duration-150">
                        {[
                          "All Plans",
                          isActivationPending ? "Pending Activation" : "Active",
                          "Connect",
                          "Insight",
                          "WhatsApp",
                        ].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setFilterPlan(opt);
                              setFilterDropdownOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 rounded-lg transition-colors cursor-pointer flex items-center justify-between ${
                              filterPlan === opt
                                ? "bg-[#0084FF]/20 text-[#00C2FF] font-semibold"
                                : "text-slate-300 hover:text-white hover:bg-white/10"
                            }`}
                          >
                            <span>{opt}</span>
                            {filterPlan === opt && <Check size={13} className="text-[#00C2FF]" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Go to Admin Button (1:1 with user design screenshot) */}
                  <a
                    href="https://client.leadlens.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-4 py-2 rounded-[8px] text-[13px] sm:text-[14px] font-semibold flex items-center gap-2 shadow-[0px_4px_10px_rgba(37,99,235,0.35)] hover:shadow-[0px_6px_16px_rgba(37,99,235,0.55)] transition-all cursor-pointer select-none active:scale-[0.98] shrink-0"
                  >
                    <ExternalLink size={15} />
                    <span>Go to Admin</span>
                  </a>
                </div>
              </div>

              {/* ── ACTIVATION PENDING ALERT BANNER (1:1 with Figma node 393:2064) ── */}
              {isActivationPending && (
                <div className="bg-[#26200D] border border-[#7D5A12] drop-shadow-[0px_1px_1px_rgba(0,0,0,0.05)] flex items-center p-[17px] rounded-[12px] mb-5 w-full animate-in fade-in duration-200">
                  {/* Amber Badge Icon with 'i' */}
                  <div className="bg-[#EAB308] rounded-full shrink-0 w-6 h-6 flex items-center justify-center">
                    <span className="font-bold text-[14px] text-black">i</span>
                  </div>
                  {/* Text Container */}
                  <div className="pl-[14px]">
                    <div className="text-[#FDE047] text-[12px] font-bold tracking-[0.3px] uppercase leading-[16px]">
                      ACTIVATION PENDING
                    </div>
                    <div className="text-[rgba(254,249,195,0.8)] text-[12px] font-normal leading-[18px]">
                      Your payment is successful and subscription is created. We&apos;re currently verifying your organization. Your plans will be activated after approval.
                    </div>
                  </div>
                </div>
              )}

              {/* ── Table View (Default: 1:1 with Design Screenshot) vs Cards View (Figma 380/393) ── */}
              {viewMode === "table" ? (
                <div className="bg-[#050D1A]/95 border border-[#142338] rounded-[16px] overflow-hidden shadow-[0_15px_35px_rgba(0,0,0,0.5)]">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#142338] text-[#94A3B8] text-[13px] font-semibold tracking-wide">
                          <th scope="col" className="py-4.5 px-6 font-semibold">
                            Product / Plan
                          </th>
                          <th scope="col" className="py-4.5 px-6 font-semibold">
                            Description
                          </th>
                          <th scope="col" className="py-4.5 px-6 font-semibold">
                            Users / License
                          </th>
                          <th scope="col" className="py-4.5 px-6 font-semibold">
                            Billing Cycle
                          </th>
                          <th scope="col" className="py-4.5 px-6 font-semibold">
                            Status
                          </th>
                          <th scope="col" className="py-4.5 px-6 text-right w-14"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#142338]/80 text-[13px]">
                        {filteredProducts.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-10 text-center text-[#94A3B8]">
                              No subscribed products found matching the filter &ldquo;{filterPlan}&rdquo;.
                            </td>
                          </tr>
                        ) : (
                          filteredProducts.map((product) => {
                            let iconBox = (
                              <div className="w-11 h-11 rounded-[10px] bg-[#0066FF] flex items-center justify-center text-white shrink-0 shadow-sm">
                                <Phone size={20} />
                              </div>
                            );
                            const nameLow = (product.name || "").toLowerCase();
                            const idLow = (product.id || "").toLowerCase();
                            if (idLow.includes("insight") || nameLow.includes("insight")) {
                              iconBox = (
                                <div className="w-11 h-11 rounded-[10px] bg-[#059669] flex items-center justify-center text-white shrink-0 shadow-sm">
                                  <BarChart3 size={20} />
                                </div>
                              );
                            } else if (idLow.includes("whatsapp") || nameLow.includes("whatsapp")) {
                              iconBox = (
                                <div className="w-11 h-11 rounded-[10px] bg-[#10B981] flex items-center justify-center text-white shrink-0 shadow-sm">
                                  <WhatsAppIcon className="w-5 h-5 text-white" />
                                </div>
                              );
                            } else if (idLow.includes("gold") || nameLow.includes("gold") || idLow.includes("intelligence") || nameLow.includes("intelligence")) {
                              iconBox = (
                                <div className="w-11 h-11 rounded-[10px] bg-[#D97706] flex items-center justify-center text-white shrink-0 shadow-sm">
                                  <Sparkles size={20} />
                                </div>
                              );
                            } else if (idLow.includes("silver") || nameLow.includes("silver")) {
                              iconBox = (
                                <div className="w-11 h-11 rounded-[10px] bg-[#475569] flex items-center justify-center text-white shrink-0 shadow-sm">
                                  <Layers size={20} />
                                </div>
                              );
                            }

                            const userCount = product.users || 10;

                            return (
                              <tr
                                key={product.id}
                                className="hover:bg-[#0B1728]/50 transition-colors group"
                              >
                                {/* 1: Product / Plan */}
                                <td className="py-5 px-6">
                                  <div className="flex items-center gap-3.5">
                                    {iconBox}
                                    <span className="font-bold text-[15px] text-white tracking-tight">
                                      {product.name}
                                    </span>
                                  </div>
                                </td>

                                {/* 2: Description */}
                                <td className="py-5 px-6 text-[#94A3B8] text-[13px] max-w-sm leading-relaxed">
                                  {product.description}
                                </td>

                                {/* 3: Users / License */}
                                <td className="py-5 px-6 font-bold text-white text-[14px] whitespace-nowrap">
                                  {userCount} Users
                                </td>

                                {/* 4: Billing Cycle */}
                                <td className="py-5 px-6 text-[#94A3B8] text-[13px] whitespace-nowrap">
                                  {product.billingCycle || billingCycle || "Monthly"}
                                </td>

                                {/* 5: Status */}
                                <td className="py-5 px-6 whitespace-nowrap">
                                  {isActivationPending ? (
                                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#241A08] border border-[#8C5D0E] text-[#F59E0B] text-[12px] font-semibold">
                                      <Clock size={12} className="text-[#F59E0B]" />
                                      <span>Under Review</span>
                                    </div>
                                  ) : (
                                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0B2C24] border border-[#10B981]/30 text-[#10B981] text-[12px] font-semibold">
                                      <Check size={12} strokeWidth={3} className="text-[#10B981]" />
                                      <span>Active</span>
                                    </div>
                                  )}
                                </td>

                                {/* 6: Actions */}
                                <td className="py-5 px-6 text-right whitespace-nowrap relative">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveActionRow(
                                        activeActionRow === product.id ? null : product.id
                                      )
                                    }
                                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                                    aria-label="Actions"
                                  >
                                    <MoreHorizontal size={18} />
                                  </button>

                                  {activeActionRow === product.id && (
                                    <>
                                      <div
                                        className="fixed inset-0 z-20"
                                        onClick={() => setActiveActionRow(null)}
                                      />
                                      <div className="absolute right-6 top-14 w-44 rounded-xl bg-[#091528] border border-[#1A3156] shadow-[0_12px_30px_rgba(0,0,0,0.85)] backdrop-blur-xl p-1.5 z-30 text-left text-xs font-medium animate-in fade-in zoom-in-95 duration-150">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setAdminModalOpen(true);
                                            setActiveActionRow(null);
                                          }}
                                          className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer transition-colors"
                                        >
                                          <span>Manage Plan</span>
                                        </button>
                                        <Link
                                          href="/choose-plan"
                                          onClick={() => setActiveActionRow(null)}
                                          className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 flex items-center gap-2 transition-colors"
                                        >
                                          <span>Adjust Seats</span>
                                        </Link>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setUsageModalOpen(true);
                                            setActiveActionRow(null);
                                          }}
                                          className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer transition-colors"
                                        >
                                          <span>View Usage</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setRenewModalPlan(product.name);
                                            setActiveActionRow(null);
                                          }}
                                          className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer transition-colors"
                                        >
                                          <span>Renew Plan</span>
                                        </button>
                                      </div>
                                    </>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                /* Dynamic Subscribed Products Grid (Cards View) */
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredProducts.length === 0 ? (
                    <div className="col-span-full bg-[#0B1320]/60 border border-[#182438] rounded-[16px] p-10 text-center flex flex-col items-center justify-center">
                      <div className="w-14 h-14 rounded-2xl bg-[#0066FF]/10 border border-[#0066FF]/20 flex items-center justify-center text-[#38BDF8] mb-4">
                        <ShoppingBag size={26} />
                      </div>
                      <h4 className="text-lg font-bold text-white mb-2">No Subscribed Products Yet</h4>
                      <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto mb-6">
                        You have not purchased any products under this account yet. Choose a plan to activate your communication workspace.
                      </p>
                      <Link
                        href="/pricing"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs sm:text-sm font-semibold transition-all shadow-lg shadow-[#0066FF]/25 cursor-pointer"
                      >
                        <Plus size={16} />
                        <span>Explore & Buy Plans</span>
                      </Link>
                    </div>
                  ) : (
                    filteredProducts.map((product) => {
                      const idLower = (product.id || "").toLowerCase();
                      const nameLower = (product.name || "").toLowerCase();
                      const isConnect = idLower.includes("connect") || nameLower.includes("connect");
                      const isInsight = idLower.includes("insight") || nameLower.includes("insight");
                      const isWhatsApp = idLower.includes("whatsapp") || nameLower.includes("whatsapp");
                      const isIntelligence = idLower.includes("intelligence") || nameLower.includes("intelligence");
                      const isGold = idLower.includes("gold") || nameLower.includes("gold");
                      const isSilver = idLower.includes("silver") || nameLower.includes("silver");
                      const isBronze = idLower.includes("bronze") || nameLower.includes("bronze");

                      const iconBg = isConnect
                        ? "bg-[#0066FF]"
                        : isInsight
                        ? "bg-[#059669]"
                        : isWhatsApp
                        ? "bg-[#10B981]"
                        : isIntelligence
                        ? "bg-[#1E4D99]"
                        : isGold
                        ? "bg-[#D97706]"
                        : isSilver
                        ? "bg-[#475569]"
                        : isBronze
                        ? "bg-[#B45309]"
                        : "bg-[#0066FF]";

                      const isItemActive = !isActivationPending && product.status === "Active";

                      return (
                        <div
                          key={product.id}
                          className="bg-[#0B1320]/90 border border-[#182438] rounded-[16px] p-[25px] flex flex-col justify-between hover:border-[#1E3557] transition-all shadow-[0_15px_35px_rgba(0,0,0,0.4)]"
                        >
                          <div>
                            {/* Header: Icon, Title & Dynamic Status Badge */}
                            <div className="flex items-start justify-between mb-4">
                              <div className="flex items-center gap-3.5">
                                <div
                                  className={`w-12 h-12 rounded-[12px] ${iconBg} flex items-center justify-center text-white shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.1)] shrink-0`}
                                >
                                  {isWhatsApp ? (
                                    <WhatsAppIcon className="w-6 h-6 text-white" />
                                  ) : isInsight ? (
                                    <BarChart3 size={22} />
                                  ) : isIntelligence || isGold ? (
                                    <Sparkles size={22} />
                                  ) : isSilver ? (
                                    <Layers size={22} />
                                  ) : (
                                    <Phone size={22} />
                                  )}
                                </div>
                                <h4 className="text-[16px] font-bold text-white">{product.name}</h4>
                              </div>

                              {/* Dynamic Status Badge */}
                              {rejectionData?.isRejected ? (
                                <div className="bg-[#2B0F0F] border border-[#DC2626]/40 text-[#EF4444] text-[10px] font-semibold px-[11px] py-[3px] rounded-full flex items-center gap-1 shrink-0">
                                  <Lock size={10} />
                                  <span>Verification Declined</span>
                                </div>
                              ) : isActivationPending || !isItemActive ? (
                                <div className="bg-[#2B200F] border border-[#8C5D0E] text-[#F59E0B] text-[10px] font-semibold px-[11px] py-[3px] rounded-full flex items-center gap-1 shrink-0">
                                  <Clock size={10} />
                                  <span>Pending Activation</span>
                                </div>
                              ) : (
                                <span className="bg-[#0B2C24] border border-[#10B981]/30 text-[#10B981] text-[12px] font-semibold px-3 py-1 rounded-full whitespace-nowrap">
                                  Active
                                </span>
                              )}
                            </div>

                            {/* Description */}
                            <p className="text-[12px] text-[#94A3B8] leading-[19.5px] mb-4">
                              {product.description || "Manage outbound & inbound communication with ease."}
                            </p>

                            {/* Metadata Rows */}
                            <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
                              <div className="flex items-center justify-between text-[12px] font-semibold text-[#CBD5E1]">
                                <div className="flex items-center gap-2">
                                  <Users size={15} className="text-slate-400" />
                                  <span>{product.users} Users</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  {isWhatsApp ? (
                                    <>
                                      <Layers size={14} className="text-slate-400" />
                                      <span>Usage Based</span>
                                    </>
                                  ) : (
                                    <>
                                      <RefreshCw size={14} className="text-slate-400" />
                                      <span>{product.billingCycle || "Monthly"}</span>
                                    </>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 text-[12px] font-medium text-[#94A3B8]">
                                <Calendar size={15} className="text-slate-400" />
                                <span>
                                  {isActivationPending || !isItemActive
                                    ? "Awaiting activation"
                                    : "Renews on 16 Dec 2026"}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center gap-3 pt-6 mt-4 border-t border-white/[0.06]">
                            {isActivationPending || !isItemActive ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setAdminModalOpen(true)}
                                  className="flex-1 bg-[#141C2B] border border-[#182233] text-[#94A3B8] hover:text-white py-2.5 rounded-[8px] text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                >
                                  <Clock size={14} />
                                  <span>Activate Soon</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab("details")}
                                  className="flex-1 bg-[#0E1522] border border-[#243247] hover:border-[#334664] text-white py-2.5 rounded-[8px] text-[12px] font-semibold text-center transition-colors cursor-pointer"
                                >
                                  Manage
                                </button>
                              </>
                            ) : (
                              <>
                                {isWhatsApp ? (
                                  <button
                                    type="button"
                                    onClick={() => setUsageModalOpen(true)}
                                    className="flex-1 bg-[#141C2A] hover:bg-[#1C283B] border border-[#334155]/80 text-[#E2E8F0] py-2.5 rounded-[8px] text-[12px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                  >
                                    <Sliders size={14} />
                                    <span>Manage Usage</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setRenewModalPlan(product.name)}
                                    className="flex-1 bg-[#0084FF] hover:bg-[#0074E0] text-white py-2.5 rounded-[8px] text-[12px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                  >
                                    <Calendar size={14} />
                                    <span>Renew Plan</span>
                                  </button>
                                )}
                                <Link
                                  href="/choose-plan"
                                  className="flex-1 bg-[#141C2A] hover:bg-[#1C283B] border border-[#334155]/80 text-[#E2E8F0] py-2.5 rounded-[8px] text-[12px] font-bold text-center transition-colors cursor-pointer"
                                >
                                  Manage
                                </Link>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
          </section>

            {/* ── Section: Recent Transactions (Figma node 389:1541 & 393:1611) ── */}
            <section className="bg-[#0B1320]/90 border border-[#182438] rounded-[16px] p-[25px] shadow-[0_15px_35px_rgba(0,0,0,0.4)]">
              {/* Header Bar */}
              <div className="flex items-center justify-between pb-5 border-b border-white/[0.06]">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-[4px] bg-[#1E293B] flex items-center justify-center text-slate-300">
                    <FileText size={14} />
                  </div>
                  <h4 className="text-[16px] font-bold text-white tracking-[0.4px]">
                    Recent Transactions
                  </h4>
                </div>

                <Link
                  href="/checkout"
                  className="text-[#00A3FF] hover:text-[#38BDF8] text-[12px] font-semibold flex items-center gap-1 transition-colors"
                >
                  <span>View All Invoices</span>
                  <ArrowUpRight size={14} />
                </Link>
              </div>

              {/* Transactions Table Wrapper */}
              <div className="overflow-x-auto mt-4">
                <table className="w-full min-w-[760px] text-left border-collapse">
                  <thead>
                    <tr className="bg-[#121B2A]/90 text-[#94A3B8] text-[12px] font-bold rounded-[8px]">
                      <th scope="col" className="px-4 py-3 rounded-l-[8px]">
                        Date
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Transaction ID
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Product / Plan
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Amount
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3 text-right rounded-r-[8px]">
                        Invoice
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#182438]/50">
                    {transactions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">
                          No billing transactions recorded yet.
                        </td>
                      </tr>
                    ) : (
                      transactions.map((txn) => (
                        <tr
                          key={txn.id}
                          className="hover:bg-white/[0.02] transition-colors group"
                        >
                          <td className="px-4 py-4 text-[12px] font-medium text-[#E2E8F0]">
                            {txn.date}
                          </td>
                          <td className="px-4 py-4 text-[12px] font-medium text-[#94A3B8]">
                            {txn.txnId}
                          </td>
                          <td className="px-4 py-4 text-[12px] font-medium text-[#E2E8F0]">
                            {txn.productPlan}
                          </td>
                          <td className="px-4 py-4 text-[12px] font-bold text-white">
                            {txn.amount}
                          </td>
                          <td className="px-4 py-4">
                            <span className="bg-[#0B2C24] border border-[#10B981]/20 text-[#10B981] text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-block">
                              {txn.status}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleDownloadInvoice(txn.txnId)}
                              className="text-[#00A3FF] hover:text-[#38BDF8] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Download size={14} />
                              <span>Download</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </motion.div>
        )}

        {/* ── TAB CONTENT 2: PLAN DETAILS ── */}
        {activeTab === "details" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            <div className="bg-[#0B1320]/90 border border-[#182438] rounded-[16px] p-6 shadow-xl">
              <h3 className="text-xl font-bold text-white mb-2">
                Included Features & Capabilities
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 mb-6">
                Full breakdown of allocated user seats and capabilities across active subscriptions.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {products.map((item) => {
                  const baseId = item.id.includes("_") ? item.id.split("_")[0] : item.id;
                  const meta = PLAN_META[baseId] || PLAN_META[item.id] || {
                    features: ["Active License", "Team Access"],
                  };
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#070D18] border border-[#162744] p-5 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-base font-bold text-white">{item.name}</h4>
                          <span className="text-xs font-semibold text-[#00C2FF]">
                            {item.users} {item.users === 1 ? "User" : "Users"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed mb-4">
                          {item.description}
                        </p>
                        <div className="border-t border-white/[0.08] my-3" />
                        <ul className="space-y-2 mb-4">
                          {meta.features.map((feat) => (
                            <li
                              key={feat}
                              className="flex items-center gap-2 text-xs text-slate-200"
                            >
                              <Check
                                size={13}
                                strokeWidth={3}
                                className="text-[#10B981] shrink-0"
                              />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <Link
                        href="/choose-plan"
                        className="w-full py-2 rounded-lg bg-[#0084FF] hover:bg-[#0074E0] text-white text-xs font-semibold text-center transition-colors"
                      >
                        Adjust Seats
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* ── TAB CONTENT 3: SUBSCRIPTION & RENEWAL ── */}
        {activeTab === "subscription" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            <div className="bg-[#0B1320]/90 border border-[#182438] rounded-[16px] p-6 shadow-xl">
              <h3 className="text-xl font-bold text-white mb-2">
                Billing Profile & Scheduled Renewals
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 mb-6">
                Manage your payment method, tax invoices, and automated renewal preferences.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Billing Summary */}
                <div className="rounded-xl bg-[#070D18] border border-[#162744] p-5">
                  <h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider mb-4">
                    Registered Entity Details
                  </h4>
                  <div className="space-y-3 text-xs">
                    <div className="flex justify-between py-1.5 border-b border-white/[0.06]">
                      <span className="text-slate-400">Legal Name:</span>
                      <span className="font-semibold text-white">{organizationName}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-white/[0.06]">
                      <span className="text-slate-400">GSTIN:</span>
                      <span className="font-mono text-slate-200">
                        {userAccount?.organization?.gstin || "—"}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-white/[0.06]">
                      <span className="text-slate-400">Billing Cycle:</span>
                      <span className="font-semibold text-[#00C2FF]">{billingCycle}</span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-400">Auto-Renewal:</span>
                      <span className="text-[#10B981] font-semibold">Enabled</span>
                    </div>
                  </div>
                </div>

                {/* Upcoming Schedule */}
                <div className="rounded-xl bg-[#070D18] border border-[#162744] p-5">
                  <h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider mb-4">
                    Upcoming Renewals
                  </h4>
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-[#0F1C30]">
                      <div>
                        <p className="font-bold text-white">Connect & Insight</p>
                        <p className="text-[11px] text-slate-400">
                          {isActivationPending ? "Awaiting activation" : "Renews on 16 Dec 2026"}
                        </p>
                      </div>
                      <span className="font-bold text-white">₹10,495 / mo</span>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg bg-[#0F1C30]">
                      <div>
                        <p className="font-bold text-white">WhatsApp Usage Credits</p>
                        <p className="text-[11px] text-slate-400">Auto-refill when below ₹500</p>
                      </div>
                      <span className="font-bold text-white">₹5,000</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── TAB CONTENT 4: ADD PRODUCTS (Matches Reference Image 1:1) ── */}
        {activeTab === "add_products" && (() => {
          // Dynamic prices based on active duration toggle
          const connectPrice = isYearly ? 399 : 499;
          const insightPrice = isYearly ? 1599 : 1999;
          const intelligencePrice = isYearly ? 2399 : 2999;

          // Reactive cart calculations with reference screenshot fallbacks if empty
          const cartSeatsCount = selectedPlans.reduce(
            (sum, item) => (item.isUsageBased ? sum : sum + item.quantity),
            0
          );
          const hasCartItems = selectedPlans.length > 0;
          const displaySeats = hasCartItems ? cartSeatsCount : 0;
          const displaySubtotal = hasCartItems ? planSubtotal : 0;
          const displayTax = hasCartItems ? gstTax : 0;
          const displayTotal = hasCartItems ? grandTotal : 0;
          const displayCartCount = hasCartItems ? selectedPlans.length : 0;

          return (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6"
            >
              {/* Top Section Header & Billing Cycle Toggle */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
                <div>
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#0084FF]/20 border border-[#0084FF]/40 flex items-center justify-center text-[#38BDF8] shrink-0">
                      <Plus size={18} strokeWidth={2.5} />
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                      Add Products
                    </h2>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1.5 max-w-2xl leading-relaxed">
                    Choose from our plans, add seats (users) and expand your LeadLens setup. All plans are per user (per seat) and billed monthly or annually.
                  </p>
                </div>

                {/* Duration Toggle: Monthly vs Annual (Save 20%) */}
                <div className="flex items-center self-start md:self-auto bg-[#071326] border border-[#162947] p-1 rounded-full shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsYearly(false)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      !isYearly
                        ? "bg-[#0066FF] text-white shadow-[0_2px_10px_rgba(0,102,255,0.4)]"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsYearly(true)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                      isYearly
                        ? "bg-[#0066FF] text-white shadow-[0_2px_10px_rgba(0,102,255,0.4)]"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <span>Annual</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-[#052E22] border border-[#10B981]/40 text-[#22C55E] text-[10px] font-bold">
                      Save 20%
                    </span>
                  </button>
                </div>
              </div>

              {/* Main Responsive Layout: 4 Plan Cards on Left + 2 Cards on Right Sidebar */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* ── 4 Plans Grid: 4 columns on desktop, 2x2 on iPad, 1 col on mobile ── */}
                <div className="xl:col-span-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
                  {/* ════ CARD 1: Connect (BASIC) ════ */}
                  <div className="rounded-2xl bg-[#06101F]/95 border border-[#12223B] hover:border-[#1C365C] p-4 sm:p-5 flex flex-col justify-between transition-all shadow-lg">
                    <div>
                      {/* Top Row: Icon + Badge */}
                      <div className="flex items-start justify-between">
                        <div className="w-10 h-10 rounded-xl bg-[#0B1E38] border border-[#16335C] flex items-center justify-center text-[#38BDF8] shrink-0 shadow-inner">
                          <Phone size={20} />
                        </div>
                        <span className="px-2.5 py-0.5 rounded-md bg-[#0D1D33] border border-[#1B355E] text-[#60A5FA] text-[10px] font-extrabold tracking-wider uppercase">
                          BASIC
                        </span>
                      </div>

                      {/* Plan Name & Description */}
                      <h3 className="text-lg font-bold text-white tracking-tight mt-3.5">
                        Connect
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed min-h-[34px]">
                        Manage calls and customer leads in one place.
                      </p>

                      {/* Price */}
                      <div className="mt-3.5 flex items-baseline">
                        <span className="text-2xl sm:text-[26px] font-extrabold text-white tracking-tight">
                          ₹{connectPrice.toLocaleString("en-IN")}
                        </span>
                        <span className="text-xs text-slate-400 ml-1.5">
                          / seat / month
                        </span>
                      </div>

                      {/* Checklist */}
                      <div className="space-y-2.5 mt-5 text-xs text-slate-300">
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>Call Records & Recordings</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>Lead Management (CRM)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>User & Team Management</span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom: Stepper + Add to Cart Button */}
                    <div className="pt-6 mt-6 border-t border-white/[0.06]">
                      <span className="text-[11px] text-slate-400 block mb-1.5">
                        Seats to add
                      </span>
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-28 sm:w-32 h-9 rounded-lg bg-[#040C1A] border border-[#142646] flex items-center justify-between px-2 shadow-inner shrink-0">
                          <button
                            type="button"
                            onClick={() => setConnectAddSeats((prev) => Math.max(0, prev - 1))}
                            disabled={connectAddSeats <= 0}
                            className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent text-sm font-bold transition-all cursor-pointer select-none"
                          >
                            –
                          </button>
                          <span className="text-xs font-bold text-white tabular-nums select-none">
                            {connectAddSeats}
                          </span>
                          <button
                            type="button"
                            onClick={() => setConnectAddSeats((prev) => prev + 1)}
                            className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 text-sm font-bold transition-all cursor-pointer select-none"
                          >
                            +
                          </button>
                        </div>
                        <span className="text-[11px] text-slate-400 truncate">
                          Users (Seats)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddPlanSeats("connect", connectAddSeats)}
                        disabled={connectAddSeats <= 0}
                        className="w-full py-2.5 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-[0_4px_16px_rgba(0,102,255,0.35)] hover:shadow-[0_6px_22px_rgba(0,102,255,0.5)] transition-all flex items-center justify-center gap-2 cursor-pointer mt-3"
                      >
                        <ShoppingCart size={14} strokeWidth={2.2} />
                        <span>Add to Cart</span>
                      </button>
                    </div>
                  </div>

                  {/* ════ CARD 2: Insight (GROWTH) ════ */}
                  <div className="rounded-2xl bg-[#06101F]/95 border border-[#12223B] hover:border-[#1C365C] p-4 sm:p-5 flex flex-col justify-between transition-all shadow-lg">
                    <div>
                      {/* Top Row: Icon + Badge */}
                      <div className="flex items-start justify-between">
                        <div className="w-10 h-10 rounded-xl bg-[#082820] border border-[#0A3D2E] flex items-center justify-center text-[#10B981] shrink-0 shadow-inner">
                          <BarChart3 size={20} />
                        </div>
                        <span className="px-2.5 py-0.5 rounded-md bg-[#082B20] border border-[#10B981]/30 text-[#10B981] text-[10px] font-extrabold tracking-wider uppercase">
                          GROWTH
                        </span>
                      </div>

                      {/* Plan Name & Description */}
                      <h3 className="text-lg font-bold text-white tracking-tight mt-3.5">
                        Insight
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed min-h-[34px]">
                        Everything in Connect, plus advanced reporting.
                      </p>

                      {/* Price */}
                      <div className="mt-3.5 flex items-baseline">
                        <span className="text-2xl sm:text-[26px] font-extrabold text-white tracking-tight">
                          ₹{insightPrice.toLocaleString("en-IN")}
                        </span>
                        <span className="text-xs text-slate-400 ml-1.5">
                          / seat / month
                        </span>
                      </div>

                      {/* Checklist */}
                      <div className="space-y-2.5 mt-5 text-xs text-slate-300">
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>All Connect features</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>Call & Team Analytics</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>Performance Reports</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>Custom Dashboards</span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom: Stepper + Add to Cart Button */}
                    <div className="pt-6 mt-6 border-t border-white/[0.06]">
                      <span className="text-[11px] text-slate-400 block mb-1.5">
                        Seats to add
                      </span>
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-28 sm:w-32 h-9 rounded-lg bg-[#040C1A] border border-[#142646] flex items-center justify-between px-2 shadow-inner shrink-0">
                          <button
                            type="button"
                            onClick={() => setInsightAddSeats((prev) => Math.max(0, prev - 1))}
                            disabled={insightAddSeats <= 0}
                            className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent text-sm font-bold transition-all cursor-pointer select-none"
                          >
                            –
                          </button>
                          <span className="text-xs font-bold text-white tabular-nums select-none">
                            {insightAddSeats}
                          </span>
                          <button
                            type="button"
                            onClick={() => setInsightAddSeats((prev) => prev + 1)}
                            className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 text-sm font-bold transition-all cursor-pointer select-none"
                          >
                            +
                          </button>
                        </div>
                        <span className="text-[11px] text-slate-400 truncate">
                          Users (Seats)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddPlanSeats("insight", insightAddSeats)}
                        disabled={insightAddSeats <= 0}
                        className="w-full py-2.5 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-[0_4px_16px_rgba(0,102,255,0.35)] hover:shadow-[0_6px_22px_rgba(0,102,255,0.5)] transition-all flex items-center justify-center gap-2 cursor-pointer mt-3"
                      >
                        <ShoppingCart size={14} strokeWidth={2.2} />
                        <span>Add to Cart</span>
                      </button>
                    </div>
                  </div>

                  {/* ════ CARD 3: Intelligence (MOST POPULAR - HIGHLIGHTED) ════ */}
                  <div className="rounded-2xl bg-[#071328] border-2 border-[#0066FF] shadow-[0_0_30px_rgba(0,102,255,0.35)] p-4 sm:p-5 flex flex-col justify-between transition-all relative">
                    <div>
                      {/* Top Row: Icon + Badge */}
                      <div className="flex items-start justify-between">
                        <div className="w-10 h-10 rounded-xl bg-[#1E1940] border border-[#35256E] flex items-center justify-center text-[#A855F7] shrink-0 shadow-inner">
                          <Lightbulb size={20} />
                        </div>
                        <span className="px-2.5 py-0.5 rounded-md bg-[#0055EE] text-white text-[10px] font-extrabold tracking-wider uppercase shadow-[0_0_12px_rgba(0,102,255,0.5)]">
                          MOST POPULAR
                        </span>
                      </div>

                      {/* Plan Name & Description */}
                      <h3 className="text-lg font-bold text-white tracking-tight mt-3.5">
                        Intelligence
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed min-h-[34px]">
                        Connect and Insight with AI-powered conversation intelligence.
                      </p>

                      {/* Price */}
                      <div className="mt-3.5 flex items-baseline">
                        <span className="text-2xl sm:text-[26px] font-extrabold text-white tracking-tight">
                          ₹{intelligencePrice.toLocaleString("en-IN")}
                        </span>
                        <span className="text-xs text-slate-400 ml-1.5">
                          / seat / month
                        </span>
                      </div>

                      {/* Checklist */}
                      <div className="space-y-2.5 mt-5 text-xs text-slate-300">
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>All Insight features</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>AI Sentiment Analysis</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>Conversation Summaries</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>Call Scoring & Insights</span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom: Stepper + Add to Cart Button */}
                    <div className="pt-6 mt-6 border-t border-white/[0.06]">
                      <span className="text-[11px] text-slate-400 block mb-1.5">
                        Seats to add
                      </span>
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-28 sm:w-32 h-9 rounded-lg bg-[#040C1A] border border-[#142646] flex items-center justify-between px-2 shadow-inner shrink-0">
                          <button
                            type="button"
                            onClick={() => setIntelligenceAddSeats((prev) => Math.max(0, prev - 1))}
                            disabled={intelligenceAddSeats <= 0}
                            className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent text-sm font-bold transition-all cursor-pointer select-none"
                          >
                            –
                          </button>
                          <span className="text-xs font-bold text-white tabular-nums select-none">
                            {intelligenceAddSeats}
                          </span>
                          <button
                            type="button"
                            onClick={() => setIntelligenceAddSeats((prev) => prev + 1)}
                            className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 text-sm font-bold transition-all cursor-pointer select-none"
                          >
                            +
                          </button>
                        </div>
                        <span className="text-[11px] text-slate-400 truncate">
                          Users (Seats)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddPlanSeats("intelligence", intelligenceAddSeats)}
                        disabled={intelligenceAddSeats <= 0}
                        className="w-full py-2.5 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-[0_4px_16px_rgba(0,102,255,0.4)] hover:shadow-[0_6px_22px_rgba(0,102,255,0.55)] transition-all flex items-center justify-center gap-2 cursor-pointer mt-3"
                      >
                        <ShoppingCart size={14} strokeWidth={2.2} />
                        <span>Add to Cart</span>
                      </button>
                    </div>
                  </div>

                  {/* ════ CARD 4: WhatsApp Plan (USAGE BASED) ════ */}
                  <div className="rounded-2xl bg-[#06101F]/95 border border-[#12223B] hover:border-[#1C365C] p-4 sm:p-5 flex flex-col justify-between transition-all shadow-lg">
                    <div>
                      {/* Top Row: Icon + Badge */}
                      <div className="flex items-start justify-between">
                        <div className="w-10 h-10 rounded-xl bg-[#07241A] border border-[#0D3F2E] flex items-center justify-center text-[#25D366] shrink-0 shadow-inner">
                          <WhatsAppIcon size={20} />
                        </div>
                        <span className="px-2.5 py-0.5 rounded-md bg-[#062419] border border-[#00C278]/40 text-[#00E599] text-[10px] font-extrabold tracking-wider uppercase">
                          USAGE BASED
                        </span>
                      </div>

                      {/* Plan Name & Description */}
                      <h3 className="text-lg font-bold text-white tracking-tight mt-3.5">
                        WhatsApp Plan
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed min-h-[34px]">
                        Run campaigns using your own WhatsApp Business account.
                      </p>

                      {/* Price Header */}
                      <div className="mt-3.5">
                        <span className="text-base sm:text-lg font-bold text-white tracking-tight">
                          Pay per message
                        </span>
                      </div>

                      {/* Message Rates Table */}
                      <div className="mt-3 bg-[#040C1A] border border-[#112440] rounded-xl p-2.5 space-y-1.5 text-xs shadow-inner">
                        <div className="flex justify-between text-[10.5px] text-slate-400 border-b border-white/[0.06] pb-1">
                          <span>Message Type</span>
                          <span>Rate</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-slate-300">Text Message</span>
                          <span className="font-mono text-white font-semibold">₹0.10</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-slate-300">Media (Image / Video / ..</span>
                          <span className="font-mono text-white font-semibold">₹0.25</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-slate-300">Carousel / Interactive</span>
                          <span className="font-mono text-white font-semibold">₹0.50</span>
                        </div>
                      </div>

                      {/* Checklist */}
                      <div className="space-y-2 mt-4 text-xs text-slate-300">
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>Campaigns & Broadcast</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>Message Templates</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2.5} className="text-[#00E599] shrink-0" />
                          <span>Delivery & Engagement Analytics</span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom: Toggle Add to Cart Button */}
                    <div className="pt-4 mt-4 border-t border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => {
                          const activeCycle = isYearly ? "yearly" : "monthly";
                          if (!isWhatsAppSelected) {
                            toggleWhatsApp(activeCycle);
                            setInvoiceToast("WhatsApp Plan added to your cart!");
                          } else {
                            setInvoiceToast("WhatsApp Plan is already in your cart!");
                          }
                          setTimeout(() => setInvoiceToast(null), 3000);
                        }}
                        className={`w-full py-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                          isWhatsAppSelected
                            ? "bg-[#062419] border-[#00C278]/50 text-[#00E599]"
                            : "bg-[#0066FF] hover:bg-[#0055EE] border-transparent text-white shadow-[0_4px_16px_rgba(0,102,255,0.35)]"
                        }`}
                      >
                        <ShoppingCart size={14} strokeWidth={2.2} />
                        <span>{isWhatsAppSelected ? "In Cart ✓" : "Add to Cart"}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* ── Right Column: Your Cart Summary + Existing Subscription ── */}
                <div className="xl:col-span-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-4 items-start">
                  {/* ════ CARD 5A: Your Cart (Matches Reference Image) ════ */}
                  <div className="rounded-2xl bg-[#06101F]/95 border border-[#12223B] p-4 sm:p-5 shadow-lg">
                    {/* Header */}
                    <div className="flex items-center gap-2 pb-3 border-b border-white/[0.06]">
                      <ShoppingCart size={16} className="text-[#38BDF8]" />
                      <h4 className="text-sm font-bold text-white tracking-tight">
                        Your Cart ({displayCartCount})
                      </h4>
                    </div>

                    {/* Selected items list */}
                    <div className="py-3.5 space-y-3 border-b border-white/[0.06]">
                      {hasCartItems ? (
                        selectedPlans.map((item) => (
                          <div key={item.id} className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className={`w-6 h-6 rounded-md ${item.iconBg} flex items-center justify-center shrink-0`}>
                                <item.icon size={13} className="text-white" />
                              </div>
                              <span className="font-bold text-white truncate">{item.name}</span>
                              <span className="text-slate-400 text-[11px] whitespace-nowrap">
                                {item.isUsageBased ? "× Usage" : `× ${item.quantity} users`}
                              </span>
                            </div>
                            <span className="font-bold text-white whitespace-nowrap ml-2">
                              {item.isUsageBased ? "Usage" : `₹${item.total.toLocaleString("en-IN")}`}
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="py-5 text-center text-slate-500 text-xs">
                          No plans added to cart yet. Select seats above to calculate price.
                        </div>
                      )}
                    </div>

                    {/* Financial Breakdown */}
                    <div className="py-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-slate-300">
                        <span>Total Seats (New Purchase)</span>
                        <span className="font-semibold text-white">{displaySeats}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-300">
                        <span>Subtotal</span>
                        <span className="font-semibold text-white">
                          ₹{displaySubtotal.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-300">
                        <span>Taxes (18%)</span>
                        <span className="font-semibold text-white">
                          ₹{displayTax.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    {/* Total Amount Box */}
                    <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between">
                      <span className="text-xs text-slate-300 font-medium">
                        Total Amount <span className="text-[10px] text-slate-400">(Incl. taxes)</span>
                      </span>
                      <span className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                        ₹{displayTotal.toLocaleString("en-IN")}
                      </span>
                    </div>

                    {/* View Cart Button */}
                    <Link
                      href="/cart"
                      className="w-full py-2.5 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] text-white text-xs sm:text-sm font-bold shadow-[0_4px_16px_rgba(0,102,255,0.4)] hover:shadow-[0_6px_22px_rgba(0,102,255,0.55)] transition-all flex items-center justify-center gap-2 cursor-pointer mt-4"
                    >
                      <span>View Cart</span>
                      <ArrowRight size={14} strokeWidth={2.2} />
                    </Link>
                  </div>

                  {/* ════ CARD 5B: Existing Subscription ════ */}
                  <div className="rounded-2xl bg-[#06101F]/95 border border-[#12223B] p-4 sm:p-5 shadow-lg">
                    {/* Header */}
                    <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <Layers size={16} className="text-[#38BDF8]" />
                        <h4 className="text-sm font-bold text-white tracking-tight">
                          Existing Subscription
                        </h4>
                      </div>
                      <ShieldCheck size={16} className="text-slate-400" />
                    </div>

                    {/* Active Plan Pill */}
                    {products.length > 0 ? (
                      <div className="space-y-2 mt-3">
                        {products.map((p) => (
                          <div
                            key={p.id}
                            className="rounded-xl bg-[#040C1A] border border-[#112440] p-3 flex items-center justify-between"
                          >
                            <div>
                              <span className="text-xs sm:text-sm font-bold text-white block">
                                {p.name} Plan
                              </span>
                              <span className="text-[11px] text-slate-400 block mt-0.5">
                                {p.users} seats
                              </span>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-wide ${
                                p.status === "Active"
                                  ? "bg-[#05291E] border border-[#00C278]/40 text-[#00E599]"
                                  : "bg-[#241A08] border border-[#8C5D0E] text-[#F59E0B]"
                              }`}
                            >
                              {p.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-3 rounded-xl bg-[#040C1A] border border-[#112440] p-3 text-center">
                        <span className="text-xs text-slate-500">No active subscriptions yet.</span>
                      </div>
                    )}

                    {/* Explanatory Note */}
                    <p className="text-[11px] text-slate-400 mt-3 leading-relaxed">
                      The seats you purchase now will be added as a separate subscription with their own activation and renewal date. Your existing subscription remains unchanged.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </main>

      {/* ── MODAL: Admin Portal Under Review (Figma matching) ── */}
      <AnimatePresence>
        {adminModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAdminModalOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-md rounded-2xl bg-[#091426] border border-[#1A345C] shadow-[0_20px_60px_rgba(0,0,0,0.85)] p-6 relative z-10"
            >
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>

              <div className="w-12 h-12 rounded-2xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B] mb-4 shadow-inner">
                <Clock size={24} />
              </div>

              <h3 className="text-lg font-bold text-white mb-2">
                Workspace Under Scrutiny
              </h3>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-6">
                Your organization details for{" "}
                <strong className="text-white">{organizationName}</strong> are currently
                being verified by our compliance team. The Admin Portal will be unlocked as soon
                as KYC verification is approved (typically within 24 business hours).
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href="https://client.leadlens.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setAdminModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-[#0084FF] hover:bg-[#0074E0] text-white text-xs font-semibold text-center transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>Go to Admin Portal</span>
                  <ExternalLink size={13} />
                </a>
                <Link
                  href="/contact"
                  onClick={() => setAdminModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-[#0F223D] hover:bg-[#16335C] border border-[#1E4378] text-slate-200 hover:text-white text-xs font-semibold text-center transition-all cursor-pointer"
                >
                  Contact Support
                </Link>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL: Renew Plan Action (Matches Reference 1:1) ── */}
      <AnimatePresence>
        {renewModalPlan && (() => {
          const renewTargetPlan = renewModalPlan.toLowerCase();
          const matchedRenewProduct = products.find(
            (p) =>
              p.name.toLowerCase() === renewTargetPlan ||
              p.id.toLowerCase() === renewTargetPlan
          );
          const currentPlanUsers = matchedRenewProduct?.users || 10;

          let planDisplayName = "Connect";
          let planDescription = "Manage outbound & inbound calls with a powerful dialer.";
          let planIconBg = "bg-[#0066FF]";
          let PlanIcon: React.ComponentType<{
            className?: string;
            size?: number | string;
            strokeWidth?: number;
          }> = Phone;
          let monthlyUnitPrice = 499;
          let annualUnitPrice = 4990;

          if (renewTargetPlan.includes("insight")) {
            planDisplayName = "Insight";
            planDescription = "Get call analytics, reporting and team performance insights.";
            planIconBg = "bg-[#00C278]";
            PlanIcon = BarChart3;
            monthlyUnitPrice = 1999;
            annualUnitPrice = 19990;
          } else if (renewTargetPlan.includes("intelligence")) {
            planDisplayName = "Intelligence";
            planDescription = "Connect and insight, with AI-powered conversation intelligence.";
            planIconBg = "bg-[#1E4D99]";
            PlanIcon = Sparkles;
            monthlyUnitPrice = 2999;
            annualUnitPrice = 29990;
          } else if (renewTargetPlan.includes("whatsapp")) {
            planDisplayName = "WhatsApp Plan";
            planDescription = "Engage leads and customers on WhatsApp at scale.";
            planIconBg = "bg-[#25D366]";
            PlanIcon = WhatsAppIcon;
            monthlyUnitPrice = 500;
            annualUnitPrice = 5000;
          }

          const ratePerUser = renewDuration === "annual" ? annualUnitPrice : monthlyUnitPrice;
          const baseSubtotal = ratePerUser * renewUsers;
          const discountAmount = renewDuration === "annual" ? Math.round(baseSubtotal * 0.17) : 0;
          const totalPayable = baseSubtotal - discountAmount;

          return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setRenewModalPlan(null)}
                className="fixed inset-0 bg-black/80 backdrop-blur-md"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="w-full max-w-4xl rounded-2xl bg-[#060F1E] border border-[#142646] shadow-[0_25px_70px_rgba(0,0,0,0.9)] p-4 sm:p-6 relative z-10 my-auto text-left max-h-[92vh] overflow-y-auto"
              >
                {/* Header */}
                <div className="flex items-start justify-between pb-4 sm:pb-5 border-b border-white/[0.06] gap-3">
                  <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#0B1E38] border border-[#16335C] flex items-center justify-center text-[#38BDF8] shrink-0 shadow-inner">
                      <Calendar size={20} className="sm:w-[22px] sm:h-[22px]" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-white tracking-tight">
                        Renew Plan
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-400 mt-0.5 leading-relaxed">
                        Extend your subscription and keep using all features without interruption.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRenewModalPlan(null)}
                    aria-label="Close Renew Plan modal"
                    className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer shrink-0 -mr-1"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Two-Column Grid: Left (Plan Card) & Right (Duration + Users + Payment Summary) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-5 sm:mt-6 items-stretch">
                  {/* ── Left Column: Plan Card ── */}
                  <div className="lg:col-span-4 rounded-2xl bg-[#040C1A] border border-[#12223B] p-4 sm:p-5 flex flex-col justify-between shadow-inner">
                    <div>
                      {/* Top Row: Icon + Active Status */}
                      <div className="flex items-start justify-between">
                        <div
                          className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl ${planIconBg} flex items-center justify-center text-white shadow-[0_0_15px_rgba(0,102,255,0.35)] shrink-0`}
                        >
                          <PlanIcon size={22} className="fill-white text-white" />
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#05291E] border border-[#00C278]/40 text-[#00E599] text-[11px] font-semibold tracking-wide">
                          Active
                        </span>
                      </div>

                      {/* Plan Name */}
                      <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight mt-3 sm:mt-4">
                        {planDisplayName}
                      </h3>

                      {/* Description */}
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {planDescription}
                      </p>
                    </div>

                    {/* Meta Rows (horizontal on tablet/iPad, stacked on PC) */}
                    <div className="pt-4 sm:pt-5 lg:pt-6 mt-4 sm:mt-5 lg:mt-6 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 sm:gap-3 lg:gap-3">
                      {/* Users */}
                      <div className="flex items-center gap-2.5 text-xs text-slate-300">
                        <Users size={14} className="text-slate-400 shrink-0" />
                        <span>{currentPlanUsers} Users</span>
                      </div>

                      {/* Renews On */}
                      <div className="flex items-center gap-2.5 text-xs text-slate-300">
                        <Calendar size={14} className="text-slate-400 shrink-0" />
                        <span>Renews on 16 Dec 2026</span>
                      </div>

                      {/* New Expiry */}
                      <div className="flex items-start gap-2.5 text-xs">
                        <Calendar size={14} className="text-slate-400 mt-0.5 shrink-0" />
                        <div>
                          <span className="text-[11px] text-slate-400 block leading-tight">
                            New expiry (after renewal)
                          </span>
                          <span className="text-xs font-bold text-white block mt-0.5">
                            {renewDuration === "annual" ? "16 Dec 2027" : "16 Jan 2027"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ── Right Column: Configuration & Summary ── */}
                  <div className="lg:col-span-8 flex flex-col justify-between space-y-4 sm:space-y-5">
                    {/* Section 1: Choose Renewal Duration */}
                    <div>
                      <h4 className="text-[11px] font-bold text-slate-400 tracking-wider uppercase mb-2 sm:mb-2.5">
                        CHOOSE RENEWAL DURATION
                      </h4>
                      <div className="grid grid-cols-2 gap-2 sm:gap-3">
                        {/* Annual Card */}
                        <button
                          type="button"
                          onClick={() => setRenewDuration("annual")}
                          className={`p-2.5 sm:p-3.5 rounded-xl border text-left transition-all cursor-pointer relative ${
                            renewDuration === "annual"
                              ? "bg-[#06152B] border-2 border-[#0066FF] shadow-[0_0_15px_rgba(0,102,255,0.25)]"
                              : "bg-[#040C1A] border border-[#142646] hover:border-[#204068]"
                          }`}
                        >
                          <div className="flex items-start gap-2 sm:gap-3">
                            <div
                              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full mt-0.5 shrink-0 flex items-center justify-center ${
                                renewDuration === "annual"
                                  ? "border-2 border-[#0066FF]"
                                  : "border border-slate-600"
                              }`}
                            >
                              {renewDuration === "annual" && (
                                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#0066FF]" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-xs sm:text-sm font-bold text-white">
                                  Annual
                                </span>
                                <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-[#052E22] border border-[#10B981]/40 text-[#22C55E] text-[9.5px] sm:text-[10.5px] font-semibold shrink-0">
                                  Save 17%
                                </span>
                              </div>
                              <p className="text-[10.5px] sm:text-xs text-slate-400 mt-0.5 sm:mt-1 leading-tight truncate sm:overflow-visible">
                                ₹{annualUnitPrice.toLocaleString("en-IN")}/user / year
                              </p>
                            </div>
                          </div>
                        </button>

                        {/* Monthly Card */}
                        <button
                          type="button"
                          onClick={() => setRenewDuration("monthly")}
                          className={`p-2.5 sm:p-3.5 rounded-xl border text-left transition-all cursor-pointer relative ${
                            renewDuration === "monthly"
                              ? "bg-[#06152B] border-2 border-[#0066FF] shadow-[0_0_15px_rgba(0,102,255,0.25)]"
                              : "bg-[#040C1A] border border-[#142646] hover:border-[#204068]"
                          }`}
                        >
                          <div className="flex items-start gap-2 sm:gap-3">
                            <div
                              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full mt-0.5 shrink-0 flex items-center justify-center ${
                                renewDuration === "monthly"
                                  ? "border-2 border-[#0066FF]"
                                  : "border border-slate-600"
                              }`}
                            >
                              {renewDuration === "monthly" && (
                                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#0066FF]" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <span className="text-xs sm:text-sm font-semibold text-slate-200">
                                Monthly
                              </span>
                              <p className="text-[10.5px] sm:text-xs text-slate-400 mt-0.5 sm:mt-1 leading-tight truncate sm:overflow-visible">
                                ₹{monthlyUnitPrice.toLocaleString("en-IN")} / user / month
                              </p>
                            </div>
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Section 2: Number of Users */}
                    <div>
                      <h4 className="text-[11px] font-bold text-slate-400 tracking-wider uppercase mb-2 sm:mb-2.5">
                        NUMBER OF USERS
                      </h4>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
                        {/* Stepper Counter */}
                        <div className="w-full sm:w-56 h-11 rounded-xl bg-[#040C1A] border border-[#142646] flex items-center justify-between px-3 shadow-inner shrink-0">
                          <button
                            type="button"
                            onClick={() => setRenewUsers((prev) => Math.max(1, prev - 1))}
                            disabled={renewUsers <= 1}
                            className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent text-base font-bold transition-all cursor-pointer select-none"
                          >
                            –
                          </button>
                          <span className="text-sm font-bold text-white tabular-nums select-none">
                            {renewUsers}
                          </span>
                          <button
                            type="button"
                            onClick={() => setRenewUsers((prev) => prev + 1)}
                            className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 text-base font-bold transition-all cursor-pointer select-none"
                          >
                            +
                          </button>
                        </div>

                        {/* Info Note */}
                        <div className="w-full sm:flex-1 rounded-xl bg-[#061224] border border-[#112444] px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-slate-300">
                          <Clock size={14} className="text-[#38BDF8] shrink-0" />
                          <span>
                            You are renewing for{" "}
                            <strong className="text-white font-bold">{renewUsers} users</strong>{" "}
                            {renewUsers === currentPlanUsers ? "(same as current plan)." : "."}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Section 3: Payment Summary */}
                    <div>
                      <h4 className="text-[11px] font-bold text-slate-400 tracking-wider uppercase mb-2 sm:mb-2.5">
                        PAYMENT SUMMARY
                      </h4>
                      <div className="space-y-1.5 text-xs">
                        {/* Row 1: Plan rate */}
                        <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-1 xs:gap-2">
                          <span className="text-slate-300 text-xs sm:text-[13px]">
                            {planDisplayName} Plan ({renewDuration === "annual" ? "Annual" : "Monthly"})
                          </span>
                          <div className="flex items-center gap-2 sm:gap-2.5">
                            <span className="text-slate-400 text-[11px] sm:text-xs">
                              ₹{ratePerUser.toLocaleString("en-IN")} × {renewUsers} users
                            </span>
                            <span className="text-white font-bold text-xs sm:text-[13px]">
                              ₹{baseSubtotal.toLocaleString("en-IN")}
                            </span>
                          </div>
                        </div>

                        {/* Row 2: Discount (17%) if Annual */}
                        {renewDuration === "annual" && (
                          <div className="flex items-center justify-between text-xs sm:text-[13px]">
                            <span className="text-[#22C55E]">Discount (17%)</span>
                            <span className="text-[#22C55E] font-medium">
                              – ₹{discountAmount.toLocaleString("en-IN")}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Total Payable Banner */}
                      <div className="rounded-xl bg-[#0A234E] border border-[#0066FF] px-4 py-3 sm:py-3.5 flex items-center justify-between mt-3 shadow-[0_0_15px_rgba(0,102,255,0.25)]">
                        <span className="text-xs sm:text-sm font-bold text-white">
                          Total Payable
                        </span>
                        <span className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                          ₹{totalPayable.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 mt-6 sm:mt-7 pt-4 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setRenewModalPlan(null)}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 hover:text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer text-center justify-center flex items-center"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleProceedRenewal}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] text-white text-xs sm:text-sm font-bold shadow-[0_4px_20px_rgba(0,102,255,0.4)] hover:shadow-[0_6px_25px_rgba(0,102,255,0.55)] transition-all flex items-center justify-center gap-2 cursor-pointer text-center"
                  >
                    <span>Proceed to Payment</span>
                    <ArrowRight size={15} strokeWidth={2.2} />
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* ── MODAL: Plan Renewed Successfully (Post-Renewal Management - Matches Reference 1:1) ── */}
      <AnimatePresence>
        {renewSuccessData && (() => {
          const successPlanKey = renewSuccessData.planName.toLowerCase();
          let PlanIcon: React.ComponentType<{ className?: string; size?: number | string; strokeWidth?: number }> = Phone;
          let planDisplayName = "Connect Plan";
          let planIconBg = "bg-[#0066FF]";

          if (successPlanKey.includes("insight")) {
            planDisplayName = "Insight Plan";
            planIconBg = "bg-[#10B981]";
            PlanIcon = BarChart3;
          } else if (successPlanKey.includes("intelligence")) {
            planDisplayName = "Intelligence Plan";
            planIconBg = "bg-[#8B5CF6]";
            PlanIcon = Calendar;
          } else if (successPlanKey.includes("whatsapp")) {
            planDisplayName = "WhatsApp Plan";
            planIconBg = "bg-[#25D366]";
            PlanIcon = WhatsAppIcon;
          } else {
            planDisplayName = "Connect Plan";
            planIconBg = "bg-[#0066FF]";
            PlanIcon = Phone;
          }

          const isYearly = renewSuccessData.duration === "annual";
          const periodString = isYearly ? "16 Dec 2026 – 16 Dec 2027" : "16 Dec 2026 – 16 Jan 2027";
          const expiryDate = isYearly ? "16 Dec 2027" : "16 Jan 2027";
          const userCount = renewSuccessData.users || 10;

          return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setRenewSuccessData(null)}
                className="fixed inset-0 bg-black/80 backdrop-blur-md"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="w-full max-w-2xl sm:max-w-3xl rounded-2xl bg-[#060F1E] border border-[#142646] shadow-[0_25px_70px_rgba(0,0,0,0.9)] p-4 sm:p-5 relative z-10 my-auto text-left max-h-[92vh] overflow-y-auto"
              >
                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => setRenewSuccessData(null)}
                  aria-label="Close renewal success modal"
                  className="absolute top-4 right-4 text-slate-400 hover:text-white p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer z-20"
                >
                  <X size={20} />
                </button>

                {/* ── Top Celebration Header ── */}
                <div className="text-center pt-0 pb-0">
                  {/* Confetti & Green Checkmark Graphic */}
                  <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
                    {/* Confetti particles */}
                    <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-1.5 h-2.5 rounded-full bg-[#38BDF8] rotate-12" />
                    <div className="absolute top-0 right-1 w-2 h-2 rounded-full bg-[#F59E0B]" />
                    <div className="absolute top-2 right-0 w-2.5 h-1.5 rounded-full bg-[#0066FF] rotate-45" />
                    <div className="absolute bottom-1 right-1 w-2 h-2 rounded-full bg-[#38BDF8]" />
                    <div className="absolute -bottom-1 right-4 w-1.5 h-2 rounded-full bg-[#10B981] -rotate-12" />
                    <div className="absolute bottom-0 left-2 w-2.5 h-1.5 rounded-full bg-[#F59E0B] rotate-12" />
                    <div className="absolute top-3 left-0 w-2 h-2 rounded-full bg-[#38BDF8]" />
                    <div className="absolute top-0 left-2 w-1.5 h-2.5 rounded-full bg-[#10B981] -rotate-45" />

                    {/* Central Glowing Green Checkmark Circle */}
                    <div className="w-10 h-10 rounded-full bg-[#00E599] flex items-center justify-center text-[#060F1E] shadow-[0_0_22px_rgba(0,229,153,0.45)] z-10">
                      <Check size={22} strokeWidth={3.2} />
                    </div>
                  </div>

                  {/* Title & Subtitle */}
                  <h2 className="text-lg sm:text-xl md:text-2xl font-extrabold text-white tracking-tight mt-2">
                    Plan Renewed Successfully!
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 mt-0.5 max-w-md mx-auto">
                    Your {planDisplayName} has been renewed for {isYearly ? "1 year" : "1 month"}.
                  </p>
                </div>

                {/* ── Horizontal Summary Bar (4 Segments) ── */}
                <div className="rounded-xl bg-[#040C1A] border border-[#12223B] p-2.5 sm:p-3 mt-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 items-center">
                  {/* Segment 1: Plan + Badge */}
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-8 h-8 rounded-lg ${planIconBg} flex items-center justify-center text-white shrink-0 shadow-sm`}>
                      <PlanIcon size={16} className="fill-white text-white" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs sm:text-sm font-bold text-white block truncate">
                        {planDisplayName}
                      </span>
                      <span className="inline-block px-2 py-0.5 rounded-full bg-[#05291E] border border-[#00C278]/40 text-[#00E599] text-[9.5px] font-semibold tracking-wide mt-0.5">
                        Active
                      </span>
                    </div>
                  </div>

                  {/* Segment 2: New Period */}
                  <div className="flex items-center gap-2 min-w-0">
                    <Calendar size={14} className="text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block leading-tight">
                        New Period
                      </span>
                      <span className="text-[11px] sm:text-xs font-semibold text-white block mt-0.5 truncate" title={periodString}>
                        {periodString}
                      </span>
                    </div>
                  </div>

                  {/* Segment 3: Total Users */}
                  <div className="flex items-center gap-2 min-w-0">
                    <Users size={14} className="text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block leading-tight">
                        Total Users
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-white block mt-0.5">
                        {userCount}
                      </span>
                    </div>
                  </div>

                  {/* Segment 4: Assigned Users */}
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck size={14} className="text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block leading-tight">
                        Assigned Users
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-white block mt-0.5">
                        {userCount}
                      </span>
                    </div>
                  </div>
                </div>

                {/* ── Section: User Assignment Mode ── */}
                <div className="mt-3.5 sm:mt-4">
                  <h3 className="text-xs sm:text-sm font-bold text-white mb-2">
                    How would you like to manage user assignments?
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                    {/* Option 1: Keep Same Users */}
                    <button
                      type="button"
                      onClick={() => setAssignmentMode("keep")}
                      className={`p-3 sm:p-3.5 rounded-xl border text-center transition-all cursor-pointer relative flex flex-col items-center justify-between min-h-[125px] ${
                        assignmentMode === "keep"
                          ? "bg-[#06152B] border-2 border-[#0066FF] shadow-[0_0_15px_rgba(0,102,255,0.22)]"
                          : "bg-[#040C1A] border border-[#142646] hover:border-[#204068]"
                      }`}
                    >
                      {/* Top-left Radio */}
                      <div className="absolute top-2.5 left-2.5">
                        <div
                          className={`w-3.5 h-3.5 rounded-full flex items-center justify-center ${
                            assignmentMode === "keep"
                              ? "border-2 border-[#0066FF]"
                              : "border border-slate-600"
                          }`}
                        >
                          {assignmentMode === "keep" && (
                            <div className="w-1.5 h-1.5 rounded-full bg-[#0066FF]" />
                          )}
                        </div>
                      </div>

                      {/* Icon & Details */}
                      <div className="w-full flex flex-col items-center pt-0.5">
                        <Users size={20} className="text-slate-300" strokeWidth={1.8} />
                        <h4 className="text-xs sm:text-sm font-bold text-white mt-1.5">
                          Keep Same Users
                        </h4>
                        <p className="text-[11px] text-slate-400 mt-0.5 max-w-[210px] leading-relaxed">
                          Continue the plan with the same {userCount} assigned users.
                        </p>
                      </div>

                      {/* Recommended Pill Badge */}
                      <span className="px-2 py-0.5 rounded-full bg-[#052E22] border border-[#10B981]/40 text-[#22C55E] text-[10px] font-semibold mt-1.5 inline-block">
                        Recommended
                      </span>
                    </button>

                    {/* Option 2: New Assign */}
                    <button
                      type="button"
                      onClick={() => setAssignmentMode("new")}
                      className={`p-3 sm:p-3.5 rounded-xl border text-center transition-all cursor-pointer relative flex flex-col items-center justify-start min-h-[125px] ${
                        assignmentMode === "new"
                          ? "bg-[#06152B] border-2 border-[#0066FF] shadow-[0_0_15px_rgba(0,102,255,0.22)]"
                          : "bg-[#040C1A] border border-[#142646] hover:border-[#204068]"
                      }`}
                    >
                      {/* Top-left Radio */}
                      <div className="absolute top-2.5 left-2.5">
                        <div
                          className={`w-3.5 h-3.5 rounded-full flex items-center justify-center ${
                            assignmentMode === "new"
                              ? "border-2 border-[#0066FF]"
                              : "border border-slate-600"
                          }`}
                        >
                          {assignmentMode === "new" && (
                            <div className="w-1.5 h-1.5 rounded-full bg-[#0066FF]" />
                          )}
                        </div>
                      </div>

                      {/* Icon & Details */}
                      <div className="w-full flex flex-col items-center pt-0.5">
                        <Clock size={20} className="text-slate-300" strokeWidth={1.8} />
                        <h4 className="text-xs sm:text-sm font-bold text-white mt-1.5">
                          New Assign
                        </h4>
                        <p className="text-[11px] text-slate-400 mt-0.5 max-w-[210px] leading-relaxed">
                          Renew the plan now and assign users from Plan Assignment.
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* ── Advanced Options Accordion ── */}
                <div className="rounded-xl bg-[#040C1A] border border-[#142646] mt-3 sm:mt-3.5 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setAdvancedOpen(!advancedOpen)}
                    className="w-full px-3.5 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-200">
                      <Settings size={14} className="text-slate-400" />
                      <span>Advanced Options</span>
                    </div>
                    {advancedOpen ? (
                      <ChevronUp size={15} className="text-slate-400" />
                    ) : (
                      <ChevronDown size={15} className="text-slate-400" />
                    )}
                  </button>

                  {advancedOpen && (
                    <div className="px-3.5 sm:px-4 pb-3 pt-1 space-y-2.5 border-t border-white/[0.04]">
                      {/* Row 1: Enable Auto-Renewal */}
                      <div className="flex items-center justify-between gap-3 pt-1.5">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Calendar size={14} className="text-slate-400 mt-0.5 shrink-0" />
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-white block">
                              Enable Auto-Renewal
                            </span>
                            <span className="text-[11px] text-slate-400 block mt-0.5">
                              Automatically renew this plan on {expiryDate}.
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={autoRenewalEnabled}
                          onClick={() => setAutoRenewalEnabled(!autoRenewalEnabled)}
                          className={`w-10 h-5.5 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                            autoRenewalEnabled ? "bg-[#0066FF]" : "bg-slate-700"
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white transition-transform shadow ${
                              autoRenewalEnabled ? "translate-x-4.5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      {/* Row 2: Send Renewal Confirmation */}
                      <div className="flex items-center justify-between gap-3 pt-0.5">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Mail size={14} className="text-slate-400 mt-0.5 shrink-0" />
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-white block">
                              Send Renewal Confirmation
                            </span>
                            <span className="text-[11px] text-slate-400 block mt-0.5">
                              Notify assigned users about the renewed plan.
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={sendConfirmationEnabled}
                          onClick={() => setSendConfirmationEnabled(!sendConfirmationEnabled)}
                          className={`w-10 h-5.5 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                            sendConfirmationEnabled ? "bg-[#0066FF]" : "bg-slate-700"
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white transition-transform shadow ${
                              sendConfirmationEnabled ? "translate-x-4.5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      {/* Row 3: Download Renewal Invoice */}
                      <div className="flex items-center justify-between gap-3 pt-0.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText size={14} className="text-slate-400 shrink-0" />
                          <span className="text-xs font-semibold text-white">
                            Download Renewal Invoice
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={handleDownloadRenewalInvoice}
                          className="px-3 py-1 rounded-lg border border-[#0066FF] hover:bg-[#0066FF]/15 text-[#38BDF8] hover:text-white text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                        >
                          <Download size={12} strokeWidth={2.2} />
                          <span>Download Invoice</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* ── Footer Actions ── */}
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 mt-4 pt-3 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setRenewSuccessData(null)}
                    className="w-full sm:w-auto px-5 py-2 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 hover:text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer text-center justify-center flex items-center"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmRenewalSuccess}
                    className="w-full sm:w-auto px-6 py-2 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] text-white text-xs sm:text-sm font-bold shadow-[0_4px_20px_rgba(0,102,255,0.4)] hover:shadow-[0_6px_25px_rgba(0,102,255,0.55)] transition-all flex items-center justify-center gap-2 cursor-pointer text-center"
                  >
                    <span>Confirm & Continue</span>
                    <ArrowRight size={15} strokeWidth={2.2} />
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* ── MODAL: Manage Usage ── */}
      <AnimatePresence>
        {usageModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setUsageModalOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-md rounded-2xl bg-[#091426] border border-[#1A345C] shadow-[0_20px_60px_rgba(0,0,0,0.85)] p-6 relative z-10"
            >
              <button
                type="button"
                onClick={() => setUsageModalOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>

              <div className="w-12 h-12 rounded-2xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#10B981] mb-4 shadow-inner">
                <Sliders size={24} />
              </div>

              <h3 className="text-lg font-bold text-white mb-2">
                WhatsApp Usage Balance
              </h3>

              <div className="my-4 p-4 rounded-xl bg-[#070D18] border border-[#162744] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Available Balance:</span>
                  <span className="font-bold text-white text-sm">₹4,230.50</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Text Message Rate:</span>
                  <span className="text-slate-200 font-mono">₹0.10 / msg</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Media Message Rate:</span>
                  <span className="text-slate-200 font-mono">₹0.25 / msg</span>
                </div>
              </div>

              <div className="flex gap-3">
                <Link
                  href="/choose-plan"
                  onClick={() => setUsageModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold text-center transition-all cursor-pointer"
                >
                  Top-Up Credits
                </Link>
                <button
                  type="button"
                  onClick={() => setUsageModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#141C2A] text-slate-300 hover:text-white text-xs font-semibold transition-all cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Global Full-Width Footer ── */}
      <Footer />
    </div>
  );
}
