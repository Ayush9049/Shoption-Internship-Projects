"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Menu,
  X,
  ChevronDown,
  ShoppingCart,
  User,
  LogOut,
  Layers,
  LayoutDashboard,
  ExternalLink,
} from "lucide-react";
import LeadLensLogo from "./LeadLensLogo";
import {
  getStoredUser,
  setRegistrationCompleted,
  isUserRegistered,
  UserAccount,
} from "../../lib/user";
import { logoutUser, clearAuthToken, LEADLENS_AUTH_EVENT } from "../../lib/auth";
import { useCart } from "../../lib/cart";

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const { selectedPlans, isWhatsAppSelected } = useCart();
  const pathname = usePathname();

  const hasWhatsAppInPlans = selectedPlans.some(
    (p) => p.planId === "whatsapp" || p.id === "whatsapp"
  );
  const totalCartCount =
    selectedPlans.length + (isWhatsAppSelected && !hasWhatsAppInPlans ? 1 : 0);

  useEffect(() => {
    setUserAccount(getStoredUser());
    setIsRegistered(isUserRegistered());

    const handleUpdate = () => {
      setUserAccount(getStoredUser());
      setIsRegistered(isUserRegistered());
    };

    window.addEventListener("leadlens_user_updated", handleUpdate);
    window.addEventListener(LEADLENS_AUTH_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener("leadlens_user_updated", handleUpdate);
      window.removeEventListener(LEADLENS_AUTH_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  }, [pathname]);

  // Click outside to close user account menu
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    };

    if (accountMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [accountMenuOpen]);

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    hash: string
  ) => {
    if (pathname === "/") {
      e.preventDefault();
      const target = document.querySelector(hash);
      if (target) {
        if ((window as any).__lenis) {
          (window as any).__lenis.scrollTo(target, {
            offset: -20,
            duration: 0.8,
          });
        } else {
          target.scrollIntoView({ behavior: "smooth" });
        }
        window.history.pushState(null, "", hash);
      }
    }
  };

  const handleMobileNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    hash: string
  ) => {
    setMobileMenuOpen(false);
    if (pathname === "/") {
      e.preventDefault();
      setTimeout(() => {
        const target = document.querySelector(hash);
        if (target) {
          if ((window as any).__lenis) {
            (window as any).__lenis.scrollTo(target, {
              offset: -20,
              duration: 0.8,
            });
          } else {
            target.scrollIntoView({ behavior: "smooth" });
          }
          window.history.pushState(null, "", hash);
        }
      }, 100);
    }
  };

  const organizationName =
    userAccount?.organization?.name?.trim() || "Workspace";
  const isLoggedIn = Boolean(userAccount);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-[80] h-20 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] border-b ${
        scrolled
          ? "bg-[#030714]/95 backdrop-blur-md border-white/[0.08] shadow-[0_4px_25px_rgba(0,0,0,0.85)]"
          : "bg-[#030714]/85 backdrop-blur-[6px] border-white/[0.05]"
      }`}
    >
      <div className="max-w-[1280px] w-full mx-auto px-6 sm:px-8 h-full relative flex items-center justify-between">
        {/* ── Official Local LeadLens Logo ── */}
        <div className="flex items-center shrink-0">
          <LeadLensLogo
            href="/"
            height={34}
            width={158}
            imageClassName="h-8 sm:h-9 w-auto object-contain transition-transform duration-200 group-hover:scale-105"
          />
        </div>

        {/* ── Desktop Navigation Links (Centered) ── */}
        <nav className="hidden md:flex items-center gap-7 lg:gap-8 text-[14px] font-medium text-[#CBD5E1] absolute left-1/2 -translate-x-1/2">
          {/* Product with chevron */}
          <Link
            href="/#features"
            onClick={(e) => handleNavClick(e, "#features")}
            className="flex items-center gap-1.5 hover:text-white transition-colors duration-200 group py-1 select-none"
          >
            <span>Product</span>
            <ChevronDown
              size={14}
              className="text-slate-400 group-hover:text-white group-hover:rotate-180 transition-all duration-200"
            />
          </Link>

          {/* Solutions with chevron */}
          <Link
            href="/#solutions"
            onClick={(e) => handleNavClick(e, "#solutions")}
            className="flex items-center gap-1.5 hover:text-white transition-colors duration-200 group py-1 select-none"
          >
            <span>Solutions</span>
            <ChevronDown
              size={14}
              className="text-slate-400 group-hover:text-white group-hover:rotate-180 transition-all duration-200"
            />
          </Link>

          {/* Pricing */}
          <Link
            href="/pricing"
            className={`hover:text-white transition-colors duration-200 py-1 select-none ${
              pathname === "/pricing" ? "text-white font-semibold" : ""
            }`}
          >
            <span>Pricing</span>
          </Link>

          {/* Discover (Figma node 666:449) */}
          <Link
            href="/discover"
            className={`hover:text-white transition-colors duration-200 py-1 select-none ${
              pathname === "/discover"
                ? "text-white font-semibold drop-shadow-[0px_0px_7.5px_rgba(47,128,237,0.35)]"
                : ""
            }`}
          >
            <span>Discover</span>
          </Link>

          {/* My Products (Figma node 380:995) - only visible when logged in */}
          {isLoggedIn && (
            <Link
              href="/my-products"
              className={`hover:text-white transition-colors duration-200 py-1 select-none ${
                pathname === "/my-products"
                  ? "text-white font-semibold drop-shadow-[0px_0px_7.5px_rgba(47,128,237,0.35)]"
                  : ""
              }`}
            >
              <span>My Products</span>
            </Link>
          )}
        </nav>

        {/* ── Desktop Right Action Items (Figma node 380:661) ── */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {isLoggedIn ? (
            <>
              {/* User Account Dropdown (Figma node 380:1003) */}
              <div className="relative" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  className="h-9 flex items-center gap-2.5 px-3 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-white/20 transition-all cursor-pointer select-none group"
                  aria-label="User account menu"
                  aria-expanded={accountMenuOpen}
                >
                  {/* Silhouette Avatar Circle */}
                  <div className="w-6 h-6 rounded-full bg-[#1B273D] border border-[#182438] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                    <User size={13} className="text-[#CBD5E1]" />
                  </div>

                  {/* Organization / Company Name */}
                  <span className="text-[#F1F5F9] text-[13.5px] font-medium max-w-[200px] sm:max-w-[240px] truncate whitespace-nowrap leading-none flex items-center">
                    {organizationName}
                  </span>

                  {/* Downward Chevron */}
                  <ChevronDown
                    size={13}
                    className={`text-slate-400 group-hover:text-white transition-transform duration-200 shrink-0 ${
                      accountMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Account Popover Menu */}
                <AnimatePresence>
                  {accountMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-[#07101E]/95 border border-[#1A2D4C] shadow-[0_12px_40px_rgba(0,0,0,0.85)] backdrop-blur-xl p-3 z-50 origin-top-right"
                    >
                      {/* Account Details Header */}
                      <div className="px-3 py-2.5 rounded-xl bg-[#0B172B] border border-white/[0.05] mb-2">
                        <p className="text-[10.5px] font-semibold text-[#00C2FF] uppercase tracking-wider mb-0.5">
                          {userAccount?.role || "Workspace Owner"}
                        </p>
                        <p className="text-sm font-bold text-white truncate">
                          {organizationName}
                        </p>
                        <p className="text-xs text-slate-400 truncate mt-0.5">
                          {userAccount?.email || "billing@acme.com"}
                        </p>
                      </div>

                      {/* Navigation Options */}
                      <div className="space-y-1 text-xs font-medium">
                        <Link
                          href="/my-products"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
                        >
                          <Layers size={14} className="text-[#00C2FF]" />
                          <span>My Products</span>
                        </Link>

                        <Link
                          href="/cart"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center justify-between px-3 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
                        >
                          <div className="flex items-center gap-2.5">
                            <ShoppingCart size={14} className="text-[#38BDF8]" />
                            <span>Shopping Cart</span>
                          </div>
                          {totalCartCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#0066FF] text-white text-[10px] font-bold">
                              {totalCartCount}
                            </span>
                          )}
                        </Link>

                        <a
                          href="https://client.leadlens.in"
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center justify-between px-3 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors group"
                        >
                          <div className="flex items-center gap-2.5">
                            <LayoutDashboard size={14} className="text-[#34D399]" />
                            <span>Go to Admin Dashboard</span>
                          </div>
                          <ExternalLink size={12} className="text-slate-400 group-hover:text-white transition-colors" />
                        </a>
                      </div>

                      <div className="my-2 border-t border-white/[0.08]" />

                      <button
                        type="button"
                        onClick={async () => {
                          setAccountMenuOpen(false);
                          await logoutUser();
                          setRegistrationCompleted(false);
                          setUserAccount(null);
                          setIsRegistered(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <LogOut size={14} />
                        <span>Switch Account / Sign Out</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Cart Icon Shortcut (Visible if items in cart) */}
              {totalCartCount > 0 && (
                <Link
                  href="/cart"
                  className="relative h-9 w-9 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-all cursor-pointer shrink-0"
                  aria-label={`View Cart with ${totalCartCount} items`}
                >
                  <ShoppingCart size={16} />
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#0066FF] text-white text-[10px] font-extrabold rounded-full flex items-center justify-center shadow-[0_0_10px_rgba(0,102,255,0.7)]">
                    {totalCartCount}
                  </span>
                </Link>
              )}
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-[#E2E8F0] hover:text-white text-[14px] font-medium transition-colors select-none py-1"
              >
                Login
              </Link>

              {/* Register Now Pill Button (Figma node 380:665) */}
              <Link
                href="/register"
                className="relative bg-[#0066FF] hover:bg-[#0055EE] px-5 py-2.5 rounded-full text-[14px] font-semibold text-white shadow-[0px_10px_15px_-3px_rgba(59,130,246,0.25),0px_4px_6px_-4px_rgba(59,130,246,0.25)] hover:shadow-[0_4px_20px_rgba(0,102,255,0.5)] transition-all duration-200 active:scale-[0.98] flex items-center justify-center shrink-0 cursor-pointer select-none"
              >
                Register Now
              </Link>
            </>
          )}
        </div>

        {/* ── Mobile menu toggle button ── */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          aria-label="Toggle menu"
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* ── Mobile Drawer ── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden bg-[#030714] border-b border-white/10 px-6 py-6 flex flex-col gap-4 text-sm shadow-2xl overflow-hidden"
          >
            <div className="pb-3 border-b border-white/[0.08] flex items-center justify-between">
              <LeadLensLogo href="/" imageClassName="h-7 w-auto object-contain" />
            </div>

            {/* User Account Card (if logged in) or Login Link (if not) */}
            {isLoggedIn ? (
              <div className="flex items-center justify-between p-3 rounded-xl bg-[#0B172B] border border-white/[0.06] mb-1">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#1B273D] border border-[#182438] flex items-center justify-center text-[#CBD5E1] shrink-0">
                    <User size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white truncate">
                      {organizationName}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {userAccount?.email || "billing@acme.com"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setMobileMenuOpen(false);
                    await logoutUser();
                    setRegistrationCompleted(false);
                    setUserAccount(null);
                    setIsRegistered(false);
                  }}
                  className="text-xs text-rose-400 hover:text-rose-300 font-medium pl-2 cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-[#0B172B] border border-white/[0.06] text-white font-medium mb-1 hover:bg-[#0E203C] transition-colors"
              >
                <User size={16} className="text-[#00C2FF]" />
                <span>Sign In to Existing Account</span>
              </Link>
            )}

            <Link
              href="/#features"
              onClick={(e) => handleMobileNavClick(e, "#features")}
              className="flex items-center justify-between text-slate-300 hover:text-white transition-colors py-1.5"
            >
              <span>Product</span>
              <ChevronDown size={16} className="text-slate-400" />
            </Link>

            <Link
              href="/#solutions"
              onClick={(e) => handleMobileNavClick(e, "#solutions")}
              className="flex items-center justify-between text-slate-300 hover:text-white transition-colors py-1.5"
            >
              <span>Solutions</span>
              <ChevronDown size={16} className="text-slate-400" />
            </Link>

            <Link
              href="/pricing"
              onClick={() => setMobileMenuOpen(false)}
              className={`text-slate-300 hover:text-white transition-colors py-1.5 ${
                pathname === "/pricing" ? "text-white font-semibold" : ""
              }`}
            >
              Pricing
            </Link>

            <Link
              href="/discover"
              onClick={() => setMobileMenuOpen(false)}
              className={`text-slate-300 hover:text-white transition-colors py-1.5 ${
                pathname === "/discover" ? "text-white font-semibold" : ""
              }`}
            >
              Discover
            </Link>

            {isLoggedIn && (
              <Link
                href="/my-products"
                onClick={() => setMobileMenuOpen(false)}
                className={`text-slate-300 hover:text-white transition-colors py-1.5 ${
                  pathname === "/my-products" ? "text-white font-semibold" : ""
                }`}
              >
                My Products
              </Link>
            )}

            {isRegistered && (
              <a
                href="https://client.leadlens.in"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between text-slate-300 hover:text-white transition-colors py-1.5"
              >
                <div className="flex items-center gap-2">
                  <LayoutDashboard size={16} className="text-[#34D399]" />
                  <span>Go to Admin Dashboard</span>
                </div>
                <ExternalLink size={14} className="text-slate-400" />
              </a>
            )}

            <Link
              href="/cart"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between text-slate-300 hover:text-white transition-colors py-1.5"
            >
              <div className="flex items-center gap-2">
                <ShoppingCart size={16} className="text-[#38BDF8]" />
                <span>Cart</span>
              </div>
              {totalCartCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#0066FF] text-white text-[11px] font-bold">
                  {totalCartCount}
                </span>
              )}
            </Link>

            {/* Mobile CTA (only shown for guests) */}
            {!isRegistered && (
              <div className="pt-3 border-t border-white/10 flex flex-col gap-2.5">
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full h-11 rounded-full text-sm font-semibold text-white bg-[#0066FF] hover:bg-[#0055EE] shadow-[0_4px_16px_rgba(0,102,255,0.45)] flex items-center justify-center transition-all cursor-pointer"
                >
                  Register Now
                </Link>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
export default Navbar;
