'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { CompanyRegistration, RegistrationStatus, RegistrationApiResponse } from '@/types/registration';
import { Header, PendingVerificationNotification } from './Header';
import { StatsCards } from './StatsCards';
import { FilterBar } from './FilterBar';
import { CompanyTable } from './CompanyTable';
import { CompanyGrid } from './CompanyGrid';
import { CompanyDetailModal } from './CompanyDetailModal';
import { ApproveConfirmationModal } from './ApproveConfirmationModal';
import { RejectConfirmationModal } from './RejectConfirmationModal';
import { ControlCenterDrawer } from './ControlCenterDrawer';
import { Sidebar, SidebarTab } from './Sidebar';
import { OrganizationsView } from './OrganizationsView';
import { SettingsView } from './SettingsView';
import { ProductPricingView } from './ProductPricingView';
import { CouponReferralsView } from './Coupon/CouponReferralsView';
import { Building2, Sparkles, AlertTriangle, RefreshCw, X, ShieldAlert, Check } from 'lucide-react';

const POLL_INTERVAL_SECONDS = 5;

export default function CompanyRegistrationDashboard() {
  const router = useRouter();
  const [registrations, setRegistrations] = useState<CompanyRegistration[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [apiSource, setApiSource] = useState<'live_api' | 'mock_fallback' | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Sidebar Navigation & Collapse state
  const [activeTab, setActiveTab] = useState<SidebarTab>('registrations');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [user, setUser] = useState<{ name: string; role: string; email?: string } | null>(null);

  // Polling State - Enabled by default (5s interval) for real-time purchase detection
  const [isPolling, setIsPolling] = useState<boolean>(true);
  const [secondsToNextPoll, setSecondsToNextPoll] = useState<number>(POLL_INTERVAL_SECONDS);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [purchaseAlert, setPurchaseAlert] = useState<{
    id: string;
    companyName: string;
    plans: string;
    amount: number | string;
    email?: string;
  } | null>(null);

  // Filter & Search States
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedIndustry, setSelectedIndustry] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  // Modal & Control Center Drawer State
  const [selectedReg, setSelectedReg] = useState<CompanyRegistration | null>(null);
  const [approvingReg, setApprovingReg] = useState<CompanyRegistration | null>(null);
  const [isSubmittingApproval, setIsSubmittingApproval] = useState<boolean>(false);
  const [rejectingReg, setRejectingReg] = useState<CompanyRegistration | null>(null);
  const [isSubmittingRejection, setIsSubmittingRejection] = useState<boolean>(false);
  const [isControlCenterOpen, setIsControlCenterOpen] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Load user session details
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isLoggedOut = localStorage.getItem('leadlens_logged_out') === 'true';
      const token = localStorage.getItem('leadlens_access_token');
      const stored = localStorage.getItem('leadlens_user_info');

      if (isLoggedOut && !token && !stored) {
        setUser(null);
      } else if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setUser({
            name: parsed.name || 'Owner Admin',
            role: parsed.role === 'owner' ? 'Owner Admin' : (parsed.role || 'Super Admin'),
            email: parsed.email,
          });
        } catch (_e) {
          setUser({ name: 'Owner Admin', role: 'Super Admin' });
        }
      } else if (token) {
        setUser({ name: 'Test Super Admin', role: 'Super Admin' });
      } else {
        setUser({ name: 'Owner Admin', role: 'Super Admin' });
      }
    }
  }, []);

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('leadlens_access_token');
      localStorage.removeItem('leadlens_user_role');
      localStorage.removeItem('leadlens_user_info');
      // Expire auth cookies
      document.cookie = 'owner_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      document.cookie = 'leadlens_access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      document.cookie = 'client_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      window.location.href = '/login';
    }
  };

  // Fetch function with automatic state reconciliation
  const fetchRegistrations = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setIsRefreshing(true);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('leadlens_access_token') : null;
      const headers: Record<string, string> = { 'Cache-Control': 'no-cache' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch('/api/register', { headers });

      if (!response.ok) throw new Error(`Server returned HTTP status ${response.status}`);

      const data: RegistrationApiResponse = await response.json();
      const freshData: CompanyRegistration[] = data.data || [];

      // Query GET /owner/verifications?status=pending to merge live plan purchases awaiting Owner approval
      try {
        const verifRes = await fetch('/api/owner/verifications?status=pending', { headers });
        if (verifRes.ok) {
          const verifJson = await verifRes.json();
          const pendingVerifs = Array.isArray(verifJson.data) ? verifJson.data : Array.isArray(verifJson) ? verifJson : [];
          for (const item of pendingVerifs) {
            const orgId = String(item.organization_id || item.id || '');
            if (!orgId) continue;
            const existingIdx = freshData.findIndex((f) => String(f.id) === orgId || f.companyName === item.org_name);
            const planNames = item.plan_quotas && item.plan_quotas.length > 0
              ? item.plan_quotas.map((q: any) => `${q.plan_name} (${q.allocated_seats} seats)`).join(', ')
              : 'Connect Plan (10 seats)';

            if (existingIdx >= 0) {
              (freshData[existingIdx] as any).organization_id = item.organization_id;
              (freshData[existingIdx] as any).org_id = item.organization_id;
              (freshData[existingIdx] as any).org_code = item.org_code;
              (freshData[existingIdx] as any).plan_quotas = item.plan_quotas;
              (freshData[existingIdx] as any).plans = planNames;
              (freshData[existingIdx] as any).amount_paid = item.amount_paid;
              (freshData[existingIdx] as any).invoice_no = item.invoice_no;
              (freshData[existingIdx] as any).verification_status = item.verification_status;
              freshData[existingIdx].id = String(item.organization_id || orgId);
              if (item.verification_status === 'pending' || !item.is_verified) {
                freshData[existingIdx].status = 'New';
              }
            } else {
              freshData.unshift({
                id: orgId,
                organization_id: item.organization_id || orgId,
                companyName: item.org_name || 'Organization',
                contactPerson: item.contact_name || 'Super Admin',
                jobTitle: 'Authorized Super Admin',
                businessEmail: item.contact_email || 'admin@company.com',
                phone: item.contact_phone || '+91 9988776655',
                industry: 'Enterprise Software',
                companySize: '10-50',
                gstin: item.gst_number || '27ABCDE1234F1Z5',
                companyRegNo: item.org_code || 'ORG1001',
                registeredAt: item.created_at || new Date().toISOString(),
                status: 'New',
                verification_status: item.verification_status || 'pending',
                notes: `Purchased: ${planNames} - ₹${item.amount_paid || 17682.3}`,
                ...item,
              } as any);
            }
          }
        }
      } catch (_e) {
        // Safe ignore
      }

      // Deduplicate freshData by item.id so duplicate keys never occur
      const dedupedFreshMap = new Map<string, CompanyRegistration>();
      for (const item of freshData) {
        dedupedFreshMap.set(String(item.id), item);
      }
      const uniqueFreshData = Array.from(dedupedFreshMap.values());

      setApiSource(data.source || 'live_api');
      setLastUpdated(new Date());
      setError(null);

      // Reconcile new registrations against existing ones to detect newly added signups
      setRegistrations((prev) => {
        const prevIds = new Set(prev.map((r) => r.id));
        const newItems = uniqueFreshData.filter((r) => {
          if (prevIds.has(r.id)) return false;
          // Only alert for first-time unverified purchases
          return !(r as any).is_verified && (r as any).verification_status !== 'verified';
        });

        if (newItems.length > 0 && prev.length > 0) {
          const firstNew = newItems[0];
          setPurchaseAlert({
            id: String(firstNew.id),
            companyName: firstNew.companyName,
            plans: (firstNew as any).plans || 'Connect Plan (10 seats)',
            amount: (firstNew as any).amount_paid || 17682.3,
            email: firstNew.businessEmail,
          });

          const names = newItems.map((i) => i.companyName).join(', ');
          setToastMessage(`⚡ Real-time Alert: New plan purchase awaiting approval (${names})!`);
          setTimeout(() => setToastMessage(null), 6000);
        }

        // Merge keeping fresh API status & notes intact
        const prevMap = new Map(prev.map((r) => [r.id, r]));
        return uniqueFreshData.map((item) => {
          const existing = prevMap.get(item.id);
          if (existing) {
            return {
              ...item,
              status: item.status || existing.status,
              notes: item.notes !== undefined ? item.notes : existing.notes,
            };
          }
          return { ...item, isNewNotification: true };
        });
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to sync registrations from LeadLens server');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchRegistrations();
  }, [fetchRegistrations]);

  // Cross-tab live purchase event listener from leadlens.in checkout
  useEffect(() => {
    const processPurchaseAlert = (item: any) => {
      const alertData = {
        id: String(item.id || item.organization_id || Date.now()),
        companyName: item.companyName || 'New Organization',
        plans: item.plans || 'Connect Plan (10 seats)',
        amount: item.amount || 17682.3,
        email: item.businessEmail || item.contact_email,
      };
      setPurchaseAlert(alertData);
      setToastMessage(`🔔 New Plan Purchase: ${alertData.companyName} bought ${alertData.plans}!`);
      fetchRegistrations(true);
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'leadlens_new_purchase_event' && e.newValue) {
        try {
          const item = JSON.parse(e.newValue);
          processPurchaseAlert(item);
        } catch (_err) {}
      }
    };
    window.addEventListener('storage', handleStorage);

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        bc = new BroadcastChannel('leadlens_purchases');
        bc.onmessage = (event) => {
          if (event.data) {
            processPurchaseAlert(event.data);
          }
        };
      }
    } catch (_bcErr) {}

    return () => {
      window.removeEventListener('storage', handleStorage);
      if (bc) {
        try {
          bc.close();
        } catch (_e) {}
      }
    };
  }, [fetchRegistrations]);

  // Polling timer hook
  useEffect(() => {
    if (!isPolling) return;

    const timer = setInterval(() => {
      setSecondsToNextPoll((prev) => {
        if (prev <= 1) {
          fetchRegistrations();
          return POLL_INTERVAL_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isPolling, fetchRegistrations]);

  // Handler for simulating a test signup dynamically
  const handleSimulateSignup = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/register?simulate=true', { method: 'GET' });
      if (res.ok) {
        await fetchRegistrations(true);
      }
    } catch (_e) {
      // ignore error
    } finally {
      setIsRefreshing(false);
    }
  };

  // Status & Action handler (POST /owner/registrations/{id}/approve & POST /owner/registrations/{id}/reject)
  const handleUpdateStatus = useCallback(
    async (id: string, newStatus: RegistrationStatus, notes?: string, isConfirmed = false, customEmail?: string) => {
      // Look up target registration email synchronously from current state
      const targetReg = registrations.find((item) => String(item.id) === String(id));

      // Intercept approval request to show popup window if not yet confirmed by user modal
      if (newStatus === 'Approved' && !isConfirmed) {
        if (targetReg) {
          setApprovingReg(targetReg);
        } else {
          setApprovingReg({
            id,
            companyName: 'Organization',
            contactPerson: '',
            businessEmail: '',
            registeredAt: new Date().toISOString(),
            status: 'New',
          } as any);
        }
        return;
      }

      // Intercept rejection request to show confirmation modal with reason selection
      if (newStatus === 'Rejected' && !isConfirmed) {
        if (targetReg) {
          setRejectingReg(targetReg);
        } else {
          setRejectingReg({
            id,
            companyName: 'Organization',
            contactPerson: '',
            businessEmail: '',
            registeredAt: new Date().toISOString(),
            status: 'New',
          } as any);
        }
        return;
      }

      const registrationEmail = customEmail || targetReg?.businessEmail || (targetReg as any)?.email || '';

      // Optimistic UI update
      setRegistrations((prev) =>
        prev.map((item) =>
          String(item.id) === String(id)
            ? {
                ...item,
                status: newStatus,
                notes: notes !== undefined ? notes : item.notes,
                rejection_reason: newStatus === 'Rejected' ? (notes || 'Invalid business registration documents and fake GST number') : item.rejection_reason,
                rejectionReason: newStatus === 'Rejected' ? (notes || 'Invalid business registration documents and fake GST number') : item.rejectionReason,
                rejected_at: newStatus === 'Rejected' ? new Date().toISOString() : item.rejected_at,
                verification_status: newStatus === 'Approved' ? 'verified' : newStatus === 'Rejected' ? 'rejected' : item.verification_status,
                is_verified: newStatus === 'Approved' ? true : newStatus === 'Rejected' ? false : item.is_verified,
                plan_assignment_locked: newStatus === 'Approved' ? false : newStatus === 'Rejected' ? true : item.plan_assignment_locked,
              }
            : item
        )
      );

      const token = typeof window !== 'undefined' ? localStorage.getItem('leadlens_access_token') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const s = (newStatus || '').toString().toLowerCase();
      const action = s === 'approved' ? 'approve' : s === 'rejected' ? 'reject' : 'update_status';
      const effectiveOrgId = (targetReg as any)?.organization_id || (targetReg as any)?.org_id || id;

      let targetEndpoint = '/api/register';
      let payload: any = { action, id: effectiveOrgId, status: newStatus, notes, reason: notes, email: registrationEmail, businessEmail: registrationEmail };

      if (action === 'approve') {
        targetEndpoint = `/api/owner/organizations/${encodeURIComponent(effectiveOrgId)}/verify`;
        payload = { action: 'accept', email: registrationEmail, businessEmail: registrationEmail };
      } else if (action === 'reject') {
        targetEndpoint = `/api/owner/organizations/${encodeURIComponent(effectiveOrgId)}/reject`;
        payload = {
          action: 'reject',
          reason: notes || 'Invalid business registration documents and fake GST number',
        };
      }

      try {
        let response = await fetch(targetEndpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });

        // Fallback to legacy endpoints if primary endpoint returned 404
        if (!response.ok && action === 'approve' && response.status === 404) {
          response = await fetch(`/api/owner/registrations/${encodeURIComponent(id)}/approve`, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
          });
        } else if (!response.ok && action === 'reject' && response.status === 404) {
          response = await fetch(`/api/owner/registrations/${encodeURIComponent(id)}/reject`, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
          });
        }

        if (response.ok) {
          const json = await response.json();
          if (action === 'approve') {
            const orgCode = json.data?.org_code || json.data?.organization_id || id;
            setToastMessage(`⚡ Allowed #${id}! Organization verified & plan assignments unlocked (Org Code: ${orgCode}).`);
            setTimeout(() => setToastMessage(null), 6000);

            // Broadcast real-time verification event to leadlens.in customer portal
            const verifyEvent = {
              type: 'ORGANIZATION_VERIFIED',
              id: String(id),
              org_code: orgCode,
              status: 'verified',
              is_verified: true,
              plan_assignment_locked: false,
              timestamp: Date.now(),
            };
            try {
              localStorage.setItem('leadlens_verification_status_updated', JSON.stringify(verifyEvent));
              localStorage.setItem('leadlens_organization_verified', 'true');
              const bc = new BroadcastChannel('leadlens_purchases');
              bc.postMessage(verifyEvent);
              bc.close();
            } catch (_e) {}
          } else if (action === 'reject') {
            const reasonGiven = payload.reason || 'Verification declined';
            setToastMessage(`🚫 Declined #${id}: ${reasonGiven}. Notification email dispatched.`);
            setTimeout(() => setToastMessage(null), 6000);

            // Broadcast real-time rejection event to leadlens.in customer portal
            const rejectEvent = {
              type: 'ORGANIZATION_REJECTED',
              id: String(id),
              status: 'rejected',
              is_verified: false,
              plan_assignment_locked: true,
              reason: reasonGiven,
              timestamp: Date.now(),
            };
            try {
              localStorage.setItem('leadlens_verification_status_updated', JSON.stringify(rejectEvent));
              localStorage.removeItem('leadlens_organization_verified');
              const bc = new BroadcastChannel('leadlens_purchases');
              bc.postMessage(rejectEvent);
              bc.close();
            } catch (_e) {}
          }
        } else {
          const errJson = await response.json().catch(() => ({}));
          const msg = errJson.message || `Server returned status ${response.status}`;
          setError(`Failed to ${action} registration #${id}: ${msg}`);
          // Revert optimistic update by fetching true backend DB state
          fetchRegistrations();
        }
      } catch (err: any) {
        setError(`Network error trying to ${action} registration #${id}: ${err.message}`);
        fetchRegistrations();
      }
    },
    [registrations, fetchRegistrations]
  );

  // Pending notifications calculated for the Header bell dropdown
  const pendingNotifications = useMemo(() => {
    const seenIds = new Set<string>();
    const result: PendingVerificationNotification[] = [];

    for (const r of registrations) {
      const idStr = String(r.id);
      if (seenIds.has(idStr)) continue;

      // Exclude dummy mock data
      if (idStr.startsWith('reg_1758')) continue;
      const name = (r.companyName || '').toLowerCase();
      if (name.includes('abc technologies') || name.includes('finpulse') || name.includes('ecogrid')) {
        continue;
      }

      // Strict: Exclude organizations that are already verified or approved
      if (
        (r as any).is_verified === true ||
        (r as any).verification_status === 'verified' ||
        (r.status || '').toLowerCase() === 'approved'
      ) {
        continue;
      }

      const s = (r.status || '').toLowerCase();
      if (s === 'new' || s === 'pending' || (r as any).verification_status === 'pending') {
        seenIds.add(idStr);
        result.push({
          id: idStr,
          companyName: r.companyName,
          contactPerson: r.contactPerson,
          email: r.businessEmail,
          phone: r.phone,
          plans:
            (r as any).plans ||
            ((r as any).plan_quotas && (r as any).plan_quotas.length > 0
              ? (r as any).plan_quotas.map((q: any) => `${q.plan_name} (${q.allocated_seats} seats)`).join(', ')
              : 'Connect Plan (10 seats)'),
          amount: (r as any).amount_paid || (r as any).amount || 17682.3,
          registeredAt: r.registeredAt,
        });
      }
    }

    return result;
  }, [registrations]);

  const handleAllowUser = useCallback((id: string) => {
    handleUpdateStatus(id, 'Approved');
    setPurchaseAlert((prev) => (prev && String(prev.id) === String(id) ? null : prev));
  }, [handleUpdateStatus]);

  const handleDenyUser = useCallback((id: string) => {
    handleUpdateStatus(id, 'Rejected');
    setPurchaseAlert((prev) => (prev && String(prev.id) === String(id) ? null : prev));
  }, [handleUpdateStatus]);

  // Confirm Approval from modal popup
  const handleConfirmApprove = async (targetEmail?: string) => {
    if (!approvingReg) return;
    setIsSubmittingApproval(true);
    try {
      await handleUpdateStatus(approvingReg.id, 'Approved', approvingReg.notes, true, targetEmail);
    } finally {
      setIsSubmittingApproval(false);
      setApprovingReg(null);
    }
  };

  // Confirm Rejection / Decline from modal popup
  const handleConfirmReject = async (reason: string) => {
    if (!rejectingReg) return;
    setIsSubmittingRejection(true);
    try {
      await handleUpdateStatus(rejectingReg.id, 'Rejected', reason, true);
    } finally {
      setIsSubmittingRejection(false);
      setRejectingReg(null);
    }
  };

  // Fetch specific registration details on clicking "View Details" (GET /owner/registrations/{id})
  const handleViewDetails = useCallback(async (reg: CompanyRegistration) => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('leadlens_access_token') : null;
      const headers: Record<string, string> = { 'Cache-Control': 'no-cache' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Hit Next.js API route with registration ID parameter, proxying to GET /owner/registrations/{id}
      const response = await fetch(`/api/register?id=${encodeURIComponent(reg.id)}`, { headers });
      if (response.ok) {
        const data: RegistrationApiResponse = await response.json();
        if (data.data && data.data.length > 0) {
          const singleDetail = data.data[0];
          setSelectedReg({
            ...reg,
            ...singleDetail,
          });
          return;
        }
      }
    } catch (_err) {
      // Fallback to local registration state if backend request fails
    }

    setSelectedReg(reg);
  }, []);

  // Text copier
  const handleCopyText = (text: string, copyKey: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(copyKey);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Derive filter dropdown options
  const industries = useMemo(() => {
    const set = new Set<string>();
    registrations.forEach((r) => r.industry && set.add(r.industry));
    return Array.from(set).sort();
  }, [registrations]);

  const companySizes = useMemo(() => {
    const set = new Set<string>();
    registrations.forEach((r) => {
  
    const bType = r.businessType || r.companySize;
      if (bType) set.add(bType);
    });
    return Array.from(set).sort();
  }, [registrations]);

  // Filtered registrations computation
  const filteredRegistrations = useMemo(() => {
    return registrations.filter((reg) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        reg.companyName.toLowerCase().includes(q) ||
        reg.contactPerson.toLowerCase().includes(q) ||
        reg.businessEmail.toLowerCase().includes(q) ||
        reg.phone.toLowerCase().includes(q) ||
        (reg.gstin && reg.gstin.toLowerCase().includes(q)) ||
        (reg.companyRegNo && reg.companyRegNo.toLowerCase().includes(q));

      const matchesIndustry = !selectedIndustry || reg.industry === selectedIndustry;
      const matchesSize = !selectedSize || (reg.businessType || reg.companySize) === selectedSize;

      const statusLower = (reg.status || 'new').toLowerCase();
      let matchesStatus = true;
      if (selectedStatus) {
        const selectedLower = selectedStatus.toLowerCase();
        if (selectedLower === 'new' || selectedLower === 'pending') {
          matchesStatus = statusLower === 'new' || statusLower === 'pending' || statusLower === 'reviewed';
        } else {
          matchesStatus = statusLower === selectedLower;
        }
      }

      return matchesSearch && matchesIndustry && matchesSize && matchesStatus;
    });
  }, [registrations, searchQuery, selectedIndustry, selectedSize, selectedStatus]);

  const hasActiveFilters = Boolean(searchQuery || selectedIndustry || selectedSize || selectedStatus);

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedIndustry('');
    setSelectedSize('');
    setSelectedStatus('');
  };

  // Export to CSV helper
  const handleExportCsv = () => {
    if (filteredRegistrations.length === 0) return;

    const headers = [
      'Registration ID',
      'Company Name',
      'Contact Person',
      'Job Title',
      'Business Email',
      'Phone',
      'Industry',
      'Company Size',
      'GSTIN',
      'Company Reg No',
      'Company Website',
      'Registered At',
      'Status',
      'Notes',
    ];

    const rows = filteredRegistrations.map((reg) => [
      `"${reg.id}"`,
      `"${reg.companyName.replace(/"/g, '""')}"`,
      `"${reg.contactPerson.replace(/"/g, '""')}"`,
      `"${reg.jobTitle.replace(/"/g, '""')}"`,
      `"${reg.businessEmail}"`,
      `"${reg.phone}"`,
      `"${reg.industry}"`,
      `"${reg.companySize}"`,
      `"${reg.gstin || ''}"`,
      `"${reg.companyRegNo || ''}"`,
      `"${reg.companyWebsite || ''}"`,
      `"${reg.registeredAt}"`,
      `"${reg.status || 'New'}"`,
      `"${(reg.notes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `LeadLens_Registrations_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const headerTitle = useMemo(() => {
    switch (activeTab) {
      case 'product_pricing':
        return 'Plan Management';
      case 'features_modules':
        return 'Features & Modules';
      case 'pricing_billing':
        return 'Pricing & Billing';
      case 'addons':
        return 'Plan Add-ons';
      case 'coupon_referrals':
        return 'Coupon & Referrals';
      case 'organizations':
        return 'Tenant Organizations';
      case 'settings':
        return 'System Settings';
      case 'registrations':
      case 'getting_started':
      default:
        return 'Company Registrations';
    }
  }, [activeTab]);

  const headerCategory = useMemo(() => {
    if (['product_pricing', 'features_modules', 'pricing_billing', 'addons', 'coupon_referrals'].includes(activeTab)) {
      return 'PRODUCT & PRICING';
    }
    return 'LEADLENS CONSOLE';
  }, [activeTab]);

  return (
    <div className="min-h-screen bg-[#070B15] text-slate-100 flex font-sans selection:bg-emerald-500 selection:text-slate-950 relative">
      {/* Real-time Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold text-xs px-5 py-3.5 rounded-2xl shadow-2xl flex items-center space-x-3 border border-emerald-400/40 animate-bounce">
          <Sparkles className="w-5 h-5 text-amber-300 fill-amber-300" />
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="p-1 hover:bg-emerald-700/50 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Left Side Menu Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        user={user}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen overflow-x-hidden">
        {/* Main Header */}
        <Header
          title={headerTitle}
          category={headerCategory}
          isPolling={isPolling}
          onTogglePolling={() => setIsPolling(!isPolling)}
          onRefresh={() => fetchRegistrations(true)}
          onSimulateSignup={handleSimulateSignup}
          isRefreshing={isRefreshing}
          lastUpdated={lastUpdated}
          apiSource={apiSource}
          secondsToNextPoll={secondsToNextPoll}
          onOpenControlCenter={() => setIsControlCenterOpen(true)}
          user={user}
          onLogout={handleLogout}
          pendingNotifications={pendingNotifications}
          onAllow={handleAllowUser}
          onDeny={handleDenyUser}
        />

        {/* Real-time Plan Purchase Notification Alert Popup Banner */}
        {purchaseAlert && (
          <div className="fixed top-20 right-6 z-50 bg-[#0B1528] border-2 border-[#1D68F2] shadow-2xl shadow-blue-900/60 rounded-2xl p-4 max-w-sm sm:max-w-md w-full animate-fadeIn backdrop-blur-md">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400 shrink-0">
                  <Sparkles className="w-5 h-5 text-blue-400 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-white">New Plan Purchase!</h4>
                    <span className="text-[10px] bg-amber-500/20 border border-amber-500/40 text-amber-400 font-bold px-2 py-0.5 rounded-full">
                      Action Required
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    <strong className="text-white">{purchaseAlert.companyName}</strong> bought{' '}
                    <span className="text-emerald-400 font-semibold">{purchaseAlert.plans}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPurchaseAlert(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                title="Dismiss Alert"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3.5 pt-2.5 border-t border-slate-800/80 flex items-center justify-between">
              <div className="text-[11px] text-slate-400">
                Amount: <strong className="text-white">₹{Number(purchaseAlert.amount || 17682).toLocaleString('en-IN')}</strong>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => handleDenyUser(purchaseAlert.id)}
                  className="px-3 py-1.5 bg-[#360E18] hover:bg-rose-950 text-rose-400 border border-rose-900/60 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Don&apos;t Allow
                </button>
                <button
                  type="button"
                  onClick={() => handleAllowUser(purchaseAlert.id)}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/30 transition-all cursor-pointer flex items-center space-x-1"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Allow User</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Content View Container */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-6">
          {(activeTab === 'registrations' || activeTab === 'getting_started') && (
            <>
              {/* Error Warning Banner if Endpoint returns error */}
              {error && (
                <div className="bg-rose-950/80 border border-rose-800/80 rounded-2xl p-4 flex items-center justify-between text-rose-200 text-xs">
                  <div className="flex items-center space-x-2">
                    <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
                    <span>{error}</span>
                  </div>
                  <button
                    onClick={() => fetchRegistrations(true)}
                    className="px-3 py-1 bg-rose-900 hover:bg-rose-800 rounded-lg font-bold text-white transition-colors"
                  >
                    Retry Sync
                  </button>
                </div>
              )}

              {/* Page Title Section matching reference screenshot */}
              <div className="space-y-1 mb-5">
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                  OWNER PORTAL
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight font-sans">
                  Company Registrations
                </h1>
                <p className="text-[11px] text-slate-400 font-medium">
                  Review and manage organization signup requests for LeadLens.
                </p>
              </div>

              {/* Summary Stats Cards */}
              <StatsCards registrations={registrations} />

              {/* Multi-faceted Filter & Search Toolbar */}
              <FilterBar
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                selectedIndustry={selectedIndustry}
                onIndustryChange={setSelectedIndustry}
                selectedSize={selectedSize}
                onSizeChange={setSelectedSize}
                selectedStatus={selectedStatus}
                onStatusChange={setSelectedStatus}
                industries={industries}
                companySizes={companySizes}
                onClearFilters={handleClearFilters}
                hasActiveFilters={hasActiveFilters}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                onExportCsv={handleExportCsv}
                filteredCount={filteredRegistrations.length}
                totalCount={registrations.length}
                registrations={registrations}
              />

              {/* Content View Area */}
              {isLoading ? (
                /* Loading Skeletons */
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-8 space-y-4">
                  <div className="h-6 bg-slate-800 rounded-lg w-1/4 animate-pulse"></div>
                  <div className="space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="h-16 bg-slate-800/60 rounded-xl animate-pulse"></div>
                    ))}
                  </div>
                </div>
              ) : filteredRegistrations.length === 0 ? (
                /* Empty State */
                <div className="bg-slate-900/80 border border-slate-800/90 rounded-3xl p-12 text-center max-w-md mx-auto space-y-4 shadow-2xl backdrop-blur-xl">
                  <div className="h-16 w-16 bg-slate-950 border border-slate-800 rounded-2xl flex items-center justify-center mx-auto text-slate-500">
                    <Building2 className="w-8 h-8" />
                  </div>
                  <h3 className="text-lg font-bold text-white">No Registrations Found</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {hasActiveFilters
                      ? 'No company signup leads match your current search query or active filters.'
                      : 'There are currently no company registrations in the system.'}
                  </p>
                  {hasActiveFilters ? (
                    <button
                      onClick={handleClearFilters}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all"
                    >
                      Clear Active Filters
                    </button>
                  ) : (
                    <button
                      onClick={handleSimulateSignup}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all"
                    >
                      Add Test Registration
                    </button>
                  )}
                </div>
              ) : viewMode === 'table' ? (
                <CompanyTable
                  registrations={filteredRegistrations}
                  onSelectRegistration={handleViewDetails}
                  onUpdateStatus={handleUpdateStatus}
                  copiedId={copiedId}
                  onCopyText={handleCopyText}
                />
              ) : (
                <CompanyGrid
                  registrations={filteredRegistrations}
                  onSelectRegistration={handleViewDetails}
                  onUpdateStatus={handleUpdateStatus}
                  copiedId={copiedId}
                  onCopyText={handleCopyText}
                />
              )}
            </>
          )}

          {activeTab === 'organizations' && (
            <OrganizationsView registrations={registrations} />
          )}

          {(activeTab === 'product_pricing' ||
            activeTab === 'features_modules' ||
            activeTab === 'pricing_billing' ||
            activeTab === 'addons') && (
            <ProductPricingView subTab={activeTab} />
          )}

          {activeTab === 'coupon_referrals' && (
            <CouponReferralsView showHeaderBar={false} />
          )}

          {activeTab === 'settings' && <SettingsView />}

          {!['registrations', 'getting_started', 'organizations', 'product_pricing', 'features_modules', 'pricing_billing', 'addons', 'coupon_referrals', 'settings'].includes(activeTab) && (
            <div className="bg-slate-900/80 border border-slate-800/90 rounded-3xl p-12 text-center max-w-lg mx-auto space-y-4 shadow-2xl backdrop-blur-xl">
              <div className="h-16 w-16 bg-slate-950 border border-slate-800 rounded-2xl flex items-center justify-center mx-auto text-blue-400">
                <Building2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-white capitalize">{activeTab.replace('_', ' ')}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                This section is part of the LeadLens Owner Portal module. Manage organization settings and access controls from here.
              </p>
              <button
                onClick={() => setActiveTab('registrations')}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-900/40 cursor-pointer"
              >
                Back to Dashboard
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Modal Profile Viewer */}
      <CompanyDetailModal
        registration={selectedReg}
        onClose={() => setSelectedReg(null)}
        onUpdateStatus={handleUpdateStatus}
        copiedId={copiedId}
        onCopyText={handleCopyText}
      />

      {/* Approve Confirmation Modal Popup */}
      <ApproveConfirmationModal
        isOpen={Boolean(approvingReg)}
        registration={approvingReg}
        onClose={() => setApprovingReg(null)}
        onConfirm={handleConfirmApprove}
        onNavigateToOrganizations={() => setActiveTab('organizations')}
        isSubmitting={isSubmittingApproval}
      />

      {/* Reject Confirmation Modal Popup */}
      <RejectConfirmationModal
        isOpen={Boolean(rejectingReg)}
        registration={rejectingReg}
        onClose={() => setRejectingReg(null)}
        onConfirm={handleConfirmReject}
        isSubmitting={isSubmittingRejection}
      />

      {/* LeadLens Control Center Admin Drawer Panel */}
      <ControlCenterDrawer
        isOpen={isControlCenterOpen}
        onClose={() => setIsControlCenterOpen(false)}
        activeItem={activeTab}
        onSelectItem={(tab) => setActiveTab(tab as any)}
        />
    </div>
  );
}
