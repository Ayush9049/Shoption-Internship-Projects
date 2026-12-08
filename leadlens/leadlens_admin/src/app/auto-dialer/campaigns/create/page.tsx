"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell/AppShell";
import { useSession } from "@/lib/session";
import {
  createCampaign,
  getEmployeeRegistry,
  getHierarchyUsers,
  HierarchyAgentItem,
  updateCampaignFields,
  getAgentGroups,
  getAgentGroupDetails,
  assignCampaignGroup,
} from "@/lib/api";
import { CampaignCreateRequest, CampaignResponse, CampaignFieldCreate, AgentGroupData, AgentGroupBrief } from "@/types/api";
import { DynamicColumnBuilder } from "@/components/Campaigns/DynamicColumnBuilder";
import { CreateAgentGroupModal } from "@/components/Campaigns/CreateAgentGroupModal";
import { AgentGroupDetailsModal } from "@/components/Campaigns/AgentGroupDetailsModal";
import { TimeClockPicker } from "@/components/Campaigns/TimeClockPicker";
import { ThemedDatePicker } from "@/components/Common/ThemedDatePicker";
import { getWabaAccounts, getWabaHeaders, saveWabaAccount, syncWabaAccountsFromServer, WabaAccount } from "@/lib/wabaConfig";
import { fetchTemplates, uploadHeaderImage, getHeaderImages, Template } from "@/lib/whatsappApi";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Search,
  ChevronDown,
  Megaphone,
  Lightbulb,
  Info,
  Check,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  FileSpreadsheet,
  Users,
  MessageSquare,
  Image as ImageIcon,
  UploadCloud,
  ExternalLink,
  Sparkles,
  Sliders,
  Plus,
  RefreshCw,
  Eye,
  Pencil,
  ChevronUp,
  ShieldCheck,
} from "lucide-react";

export default function CreateCampaignPage() {
  const router = useRouter();
  const { addToast, session } = useSession();

  // Form Fields
  const [name, setName] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [callingHourStart, setCallingHourStart] = useState<string>("");
  const [callingHourEnd, setCallingHourEnd] = useState<string>("");
  const [callingGap, setCallingGap] = useState<string>("");
  const [campaignType, setCampaignType] = useState<"autodialer" | "general">("autodialer");

  // WhatsApp Templates Integration State
  const [sendWhatsappTemplates, setSendWhatsappTemplates] = useState<boolean>(false);
  const [wabaAccounts, setWabaAccounts] = useState<WabaAccount[]>([]);
  const [selectedWabaAccountId, setSelectedWabaAccountId] = useState<string>("");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState<boolean>(false);
  const [selectedTemplateName, setSelectedTemplateName] = useState<string>("");
  const [headerMediaUrl, setHeaderMediaUrl] = useState<string>("");
  const [isUploadingHeader, setIsUploadingHeader] = useState<boolean>(false);
  const [templateVariables, setTemplateVariables] = useState<string[]>([]);

  // Carousel & Image Gallery State
  const [carouselImages, setCarouselImages] = useState<string[]>([]);
  const [activeCardIndex, setActiveCardIndex] = useState<number>(0);
  const [recentImages, setRecentImages] = useState<any[]>([]);
  const [isFetchingRecentImages, setIsFetchingRecentImages] = useState<boolean>(false);

  // Dynamic Custom Columns State
  const [customFields, setCustomFields] = useState<CampaignFieldCreate[]>([]);

  // Dynamic Agent Selection from Hierarchy
  const [agents, setAgents] = useState<HierarchyAgentItem[]>([]);
  const [isLoadingAgents, setIsLoadingAgents] = useState<boolean>(true);
  const [selectedAgentIds, setSelectedAgentIds] = useState<number[]>([]);
  const [isAgentDropdownOpen, setIsAgentDropdownOpen] = useState<boolean>(false);
  const [agentSearch, setAgentSearch] = useState<string>("");

  // Agent Groups State
  const [isCreateGroupModalOpen, setIsCreateGroupModalOpen] = useState<boolean>(false);
  const [savedGroups, setSavedGroups] = useState<AgentGroupBrief[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [selectedGroupName, setSelectedGroupName] = useState<string | null>(null);
  const [selectedGroupDetails, setSelectedGroupDetails] = useState<AgentGroupData | null>(null);
  const [inspectGroupId, setInspectGroupId] = useState<number | null>(null);
  const [isInspectModalOpen, setIsInspectModalOpen] = useState<boolean>(false);
  const [inspectModalInitialMode, setInspectModalInitialMode] = useState<"view" | "edit">("view");
  const [isMemberListExpanded, setIsMemberListExpanded] = useState<boolean>(false);
  const [isGroupDropdownOpen, setIsGroupDropdownOpen] = useState<boolean>(false);
  const [groupSearch, setGroupSearch] = useState<string>("");
  const [isLoadingGroups, setIsLoadingGroups] = useState<boolean>(false);
  const groupDropdownRef = useRef<HTMLDivElement>(null);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Refs for click outside
  const agentDropdownRef = useRef<HTMLDivElement>(null);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (agentDropdownRef.current && !agentDropdownRef.current.contains(e.target as Node)) {
        setIsAgentDropdownOpen(false);
      }
      if (groupDropdownRef.current && !groupDropdownRef.current.contains(e.target as Node)) {
        setIsGroupDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch real users added in hierarchy dynamically
  useEffect(() => {
    let isMounted = true;
    async function loadAgents() {
      setIsLoadingAgents(true);

      // 1. Primary source: fetch users from hierarchy tree
      try {
        const hierarchyUsers = await getHierarchyUsers();
        if (isMounted && hierarchyUsers.length > 0) {
          setAgents(hierarchyUsers);
          setIsLoadingAgents(false);
          return;
        }
      } catch (err) {
        console.warn("Could not load hierarchy tree:", err);
      }

      // 2. Secondary source: employee registry
      try {
        const now = new Date();
        const past = new Date(now.getTime() - 60 * 86400000);
        const fromDate = past.toISOString().slice(0, 10);
        const toDate = now.toISOString().slice(0, 10);
        const res = await getEmployeeRegistry({ from: fromDate, to: toDate, page: 1, page_size: 100 });
        if (isMounted && res?.items && res.items.length > 0) {
          const mapped: HierarchyAgentItem[] = res.items.map((item) => ({
            id: item.id,
            full_name: item.full_name,
            email: item.email,
            designation: item.designation_title || "Calling Agent",
          }));
          setAgents(mapped);
          setIsLoadingAgents(false);
          return;
        }
      } catch (err) {
        console.warn("Could not load employee registry:", err);
      }

      // 3. Fallback: current logged-in user from session
      if (isMounted && session?.user) {
        setAgents([
          {
            id: session.user.id,
            full_name: session.user.full_name,
            email: session.user.email,
            designation: session.user.designation?.title || "Super Admin",
          },
        ]);
      }

      if (isMounted) {
        setIsLoadingAgents(false);
      }
    }

    loadAgents();
    return () => {
      isMounted = false;
    };
  }, [session?.user]);

  // Live search when typing in search box
  useEffect(() => {
    let isCurrent = true;
    if (!agentSearch.trim()) return;

    const timer = setTimeout(async () => {
      try {
        const searchResults = await getHierarchyUsers(agentSearch.trim());
        if (isCurrent && searchResults.length > 0) {
          setAgents((prev) => {
            const map = new Map<number, HierarchyAgentItem>();
            prev.forEach((a) => map.set(a.id, a));
            searchResults.forEach((a) => map.set(a.id, a));
            return Array.from(map.values());
          });
        }
      } catch {
        // Keep in-memory filtered
      }
    }, 300);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [agentSearch]);

  // Filtered agents for dropdown
  const filteredAgents = useMemo(() => {
    if (!agentSearch.trim()) return agents;
    const q = agentSearch.toLowerCase();
    return agents.filter(
      (a) =>
        a.full_name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.designation.toLowerCase().includes(q)
    );
  }, [agents, agentSearch]);

  const toggleAgent = (id: number) => {
    setSelectedAgentIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAllAgents = () => {
    if (selectedAgentIds.length === agents.length) {
      setSelectedAgentIds([]);
    } else {
      setSelectedAgentIds(agents.map((a) => a.id));
    }
  };

  // Filtered saved groups for dropdown
  const filteredSavedGroups = useMemo(() => {
    if (!groupSearch.trim()) return savedGroups;
    const q = groupSearch.toLowerCase();
    return savedGroups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        (g.description && g.description.toLowerCase().includes(q)) ||
        (g.creator_name && g.creator_name.toLowerCase().includes(q))
    );
  }, [savedGroups, groupSearch]);

  // Fetch existing saved agent groups (GET /api/v1/admin/agent-groups?is_active=true)
  const loadSavedGroups = useCallback(async () => {
    setIsLoadingGroups(true);
    try {
      const res = await getAgentGroups(true);
      if (res && res.data) {
        setSavedGroups(res.data);
      }
    } catch (err) {
      console.warn("Could not load agent groups:", err);
    } finally {
      setIsLoadingGroups(false);
    }
  }, []);

  useEffect(() => {
    loadSavedGroups();
  }, [loadSavedGroups]);

  const handleGroupCreated = (group: AgentGroupData) => {
    // Add to saved groups list if not already present
    setSavedGroups((prev) => {
      const exists = prev.some((g) => g.id === group.id);
      if (exists) return prev;
      return [
        {
          id: group.id,
          name: group.name,
          description: group.description,
          is_active: group.is_active,
          member_count: group.member_count || group.members.length,
          created_by: group.created_by,
          creator_name: group.creator_name,
          created_at: group.created_at,
          updated_at: group.updated_at,
        },
        ...prev,
      ];
    });

    // Auto-select this group as active
    setSelectedGroupId(group.id);
    setSelectedGroupName(group.name);
    setSelectedGroupDetails(group);
    setIsMemberListExpanded(true);

    // Merge members into agents list
    setAgents((prev) => {
      const map = new Map<number, HierarchyAgentItem>();
      prev.forEach((a) => map.set(a.id, a));
      group.members.forEach((m) => {
        if (!map.has(m.user_id)) {
          map.set(m.user_id, {
            id: m.user_id,
            full_name: m.full_name,
            email: m.email,
            designation: m.designation || "Calling Agent",
          });
        }
      });
      return Array.from(map.values());
    });

    // Auto-assign member user IDs into campaign
    const memberIds = group.members.map((m) => m.user_id);
    setSelectedAgentIds(memberIds);

    if (addToast) {
      addToast(`Agent squad "${group.name}" created and assigned to campaign!`, "success");
    }
  };

  const handleSelectSavedGroup = async (group: AgentGroupBrief) => {
    if (selectedGroupId === group.id) {
      // Toggle off / deselect group
      setSelectedGroupId(null);
      setSelectedGroupName(null);
      setSelectedGroupDetails(null);
      return;
    }

    try {
      const details = await getAgentGroupDetails(group.id);
      if (details && details.data) {
        setSelectedGroupId(group.id);
        setSelectedGroupName(group.name);
        setSelectedGroupDetails(details.data);
        setIsMemberListExpanded(true);

        // Merge members into agents list
        setAgents((prev) => {
          const map = new Map<number, HierarchyAgentItem>();
          prev.forEach((a) => map.set(a.id, a));
          details.data.members.forEach((m) => {
            if (!map.has(m.user_id)) {
              map.set(m.user_id, {
                id: m.user_id,
                full_name: m.full_name,
                email: m.email,
                designation: m.designation || "Calling Agent",
              });
            }
          });
          return Array.from(map.values());
        });

        const memberIds = details.data.members.map((m) => m.user_id);
        setSelectedAgentIds(memberIds);
        if (addToast) {
          addToast(`Assigned squad "${group.name}" (${memberIds.length} agents)`, "info");
        }
      }
    } catch (err: any) {
      console.error("Failed to load group details:", err);
      if (addToast) {
        addToast(`Could not load group members: ${err.message}`, "error");
      }
    }
  };

  const handleAssignFromModal = (groupData: AgentGroupData) => {
    setSelectedGroupId(groupData.id);
    setSelectedGroupName(groupData.name);
    setSelectedGroupDetails(groupData);
    setIsMemberListExpanded(true);

    setAgents((prev) => {
      const map = new Map<number, HierarchyAgentItem>();
      prev.forEach((a) => map.set(a.id, a));
      groupData.members.forEach((m) => {
        if (!map.has(m.user_id)) {
          map.set(m.user_id, {
            id: m.user_id,
            full_name: m.full_name,
            email: m.email,
            designation: m.designation || "Calling Agent",
          });
        }
      });
      return Array.from(map.values());
    });

    const memberIds = groupData.members.map((m) => m.user_id);
    setSelectedAgentIds(memberIds);
    if (addToast) {
      addToast(`Assigned squad "${groupData.name}" (${memberIds.length} agents)`, "info");
    }
  };

  const handleDetachGroup = () => {
    setSelectedGroupId(null);
    setSelectedGroupName(null);
    setSelectedGroupDetails(null);
  };

  const handleGroupUpdated = (updatedGroup: AgentGroupData) => {
    // 1. Update in saved groups list
    setSavedGroups((prev) =>
      prev.map((g) =>
        g.id === updatedGroup.id
          ? {
              id: updatedGroup.id,
              name: updatedGroup.name,
              description: updatedGroup.description,
              is_active: updatedGroup.is_active,
              member_count: updatedGroup.member_count || updatedGroup.members.length,
              created_by: updatedGroup.created_by,
              creator_name: updatedGroup.creator_name,
              created_at: updatedGroup.created_at,
              updated_at: updatedGroup.updated_at,
            }
          : g
      )
    );

    // 2. If this group is currently selected in the campaign, update active squad and member assignment
    if (selectedGroupId === updatedGroup.id) {
      setSelectedGroupName(updatedGroup.name);
      setSelectedGroupDetails(updatedGroup);

      // Merge updated members into agents list
      setAgents((prev) => {
        const map = new Map<number, HierarchyAgentItem>();
        prev.forEach((a) => map.set(a.id, a));
        updatedGroup.members.forEach((m) => {
          if (!map.has(m.user_id)) {
            map.set(m.user_id, {
              id: m.user_id,
              full_name: m.full_name,
              email: m.email,
              designation: m.designation || "Calling Agent",
            });
          }
        });
        return Array.from(map.values());
      });

      const memberIds = updatedGroup.members.map((m) => m.user_id);
      setSelectedAgentIds(memberIds);
    }

    if (addToast) {
      addToast(`Squad "${updatedGroup.name}" updated successfully!`, "success");
    }
  };

  const handleGroupDeleted = (deletedGroupId: number) => {
    // 1. Remove from saved groups list
    setSavedGroups((prev) => prev.filter((g) => g.id !== deletedGroupId));

    // 2. If this was the active squad, detach the squad reference (users remain intact)
    if (selectedGroupId === deletedGroupId) {
      setSelectedGroupId(null);
      setSelectedGroupName(null);
      setSelectedGroupDetails(null);
      setIsMemberListExpanded(false);
    }

    if (addToast) {
      addToast("Agent group deleted successfully.", "success");
    }
  };

  // Load configured WABA accounts
  useEffect(() => {
    const accs = getWabaAccounts();
    setWabaAccounts(accs);
    if (accs.length > 0) {
      setSelectedWabaAccountId(accs[0].id);
    }
    syncWabaAccountsFromServer().then((remoteAccs) => {
      if (remoteAccs && remoteAccs.length > 0) {
        setWabaAccounts(remoteAccs);
        setSelectedWabaAccountId((prev) => prev || remoteAccs[0].id);
      }
    });
  }, []);

  // Fetch approved templates when WABA account or toggle changes
  useEffect(() => {
    if (!sendWhatsappTemplates || !selectedWabaAccountId) return;
    const account = wabaAccounts.find((a) => a.id === selectedWabaAccountId);
    if (!account) return;

    // Auto-discover and cache Phone Number ID if missing from this account
    if (!account.phoneNumberId && account.wabaId && account.accessToken) {
      fetch('/api/waba/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wabaId: account.wabaId,
          accessToken: account.accessToken,
          apiVersion: account.apiVersion || 'v21.0',
        }),
      })
        .then((r) => r.json())
        .then((resData) => {
          if (resData.phone?.id) {
            saveWabaAccount({
              ...account,
              phoneNumberId: resData.phone.id,
              displayPhoneNumber: resData.phone.display_phone_number,
              verifiedName: resData.account?.name,
            });
            setWabaAccounts(getWabaAccounts());
          }
        })
        .catch((e) => console.warn('Could not auto-resolve phone number ID:', e));
    }

    setIsLoadingTemplates(true);
    fetchTemplates(getWabaHeaders(account))
      .then((res) => {
        const approved = (res || []).filter((t) => t.status === "APPROVED" || !t.status);
        const list = approved.length > 0 ? approved : (res || []);
        setTemplates(list);
        if (list.length > 0) {
          setSelectedTemplateName((prev) => (list.some((t) => t.name === prev) ? prev : list[0].name));
        } else {
          setSelectedTemplateName("");
        }
      })
      .catch((err) => {
        console.warn("Failed to load templates:", err);
        setTemplates([]);
        setSelectedTemplateName("");
      })
      .finally(() => {
        setIsLoadingTemplates(false);
      });
  }, [sendWhatsappTemplates, selectedWabaAccountId, wabaAccounts]);

  // Derived selected template & requirements
  const selectedTemplate = useMemo(() => {
    return templates.find((t) => t.name === selectedTemplateName) || null;
  }, [templates, selectedTemplateName]);

  const templateCarouselComponent = useMemo(() => {
    return selectedTemplate?.components?.find((c) => c.type === "CAROUSEL") || null;
  }, [selectedTemplate]);

  const isCarouselTemplate = useMemo(() => {
    return !!templateCarouselComponent;
  }, [templateCarouselComponent]);

  const defaultCarouselImageUrls = useMemo(() => {
    if (!templateCarouselComponent?.cards) return [];
    const urls: string[] = [];
    for (const card of templateCarouselComponent.cards) {
      const header = card.components?.find((c: any) => c.type === "HEADER");
      const url = header?.example?.header_handle?.[0] || "";
      if (url) urls.push(url);
    }
    return urls;
  }, [templateCarouselComponent]);

  const templateHeaderComponent = useMemo(() => {
    return selectedTemplate?.components?.find((c) => c.type === "HEADER") || null;
  }, [selectedTemplate]);

  const templateNeedsHeaderMedia = useMemo(() => {
    if (isCarouselTemplate) {
      return defaultCarouselImageUrls.length === 0;
    }
    const fmt = templateHeaderComponent?.format?.toUpperCase();
    return fmt === "IMAGE" || fmt === "VIDEO" || fmt === "DOCUMENT";
  }, [templateHeaderComponent, isCarouselTemplate, defaultCarouselImageUrls]);

  const templateBodyComponent = useMemo(() => {
    return selectedTemplate?.components?.find((c) => c.type === "BODY") || null;
  }, [selectedTemplate]);

  const templatePlaceholders = useMemo(() => {
    if (!templateBodyComponent?.text) return [];
    return templateBodyComponent.text.match(/\{\{\d+\}\}/g) || [];
  }, [templateBodyComponent]);

  useEffect(() => {
    if (templatePlaceholders.length > 0) {
      const examples = templateBodyComponent?.example?.body_text?.[0] || [];
      setTemplateVariables((prev) => {
        return templatePlaceholders.map((_, idx) => {
          if (prev[idx]) return prev[idx];
          if (idx === 0) return "{{name}}";
          return examples[idx] ? String(examples[idx]) : "General Inquiry";
        });
      });
    } else {
      setTemplateVariables([]);
    }
  }, [templatePlaceholders, templateBodyComponent]);

  const loadRecentImages = useCallback(async () => {
    try {
      setIsFetchingRecentImages(true);
      const res = await getHeaderImages();
      if (res?.message?.status && Array.isArray(res?.message?.data)) {
        setRecentImages(res.message.data);
      } else if (Array.isArray(res?.data)) {
        setRecentImages(res.data);
      } else if (Array.isArray(res)) {
        setRecentImages(res);
      }
    } catch (err) {
      console.warn("Failed to load recent images list:", err);
    } finally {
      setIsFetchingRecentImages(false);
    }
  }, []);

  useEffect(() => {
    if (sendWhatsappTemplates) {
      loadRecentImages();
    }
  }, [sendWhatsappTemplates, loadRecentImages]);

  useEffect(() => {
    if (isCarouselTemplate && templateCarouselComponent?.cards) {
      const count = templateCarouselComponent.cards.length;
      setCarouselImages(new Array(count).fill(""));
      setActiveCardIndex(0);
    } else {
      setCarouselImages([]);
      setActiveCardIndex(0);
    }
  }, [isCarouselTemplate, templateCarouselComponent, selectedTemplateName]);

  const updateHeaderOrCarouselUrl = (url: string) => {
    if (isCarouselTemplate) {
      const updated = [...carouselImages];
      updated[activeCardIndex] = url;
      setCarouselImages(updated);
      const combined = updated.map((u, i) => u || defaultCarouselImageUrls[i] || "").filter(Boolean).join(",");
      setHeaderMediaUrl(combined);
    } else {
      setHeaderMediaUrl(url);
    }
  };

  const handleUploadImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      if (addToast) addToast("Please upload an image file (PNG, JPG, JPEG)", "error");
      return;
    }

    setIsUploadingHeader(true);
    try {
      const res = await uploadHeaderImage(file);
      const url = res.file_url || res.data?.file_url || res.preview || res?.message?.data?.preview || res?.message?.data?.file_url;
      if (url) {
        updateHeaderOrCarouselUrl(url);
        if (addToast) addToast("Image uploaded to Azure storage successfully", "success");
        loadRecentImages();
      }
    } catch (err: any) {
      if (addToast) addToast(err?.message || "Failed to upload image to Azure storage", "error");
    } finally {
      setIsUploadingHeader(false);
      e.target.value = "";
    }
  };

  // Submit Handler
  const handleCreateCampaign = async () => {
    setErrorMessage(null);

    // Form Validations
    if (!name.trim()) {
      setErrorMessage("Please enter a campaign name.");
      return;
    }
    if (name.trim().length < 2) {
      setErrorMessage("Campaign name must be at least 2 characters.");
      return;
    }
    if (!description.trim()) {
      setErrorMessage("Please enter a campaign description.");
      return;
    }
    if (!startDate) {
      setErrorMessage("Please select a campaign start date.");
      return;
    }
    if (!endDate) {
      setErrorMessage("Please select a campaign end date.");
      return;
    }
    if (new Date(startDate) > new Date(endDate)) {
      setErrorMessage("End date must be greater than or equal to start date.");
      return;
    }
    if (campaignType === "autodialer") {
      if (!callingHourStart) {
        setErrorMessage("Please select a calling hour start time.");
        return;
      }
      if (!callingHourEnd) {
        setErrorMessage("Please select a calling hour end time.");
        return;
      }
      if (callingHourStart >= callingHourEnd) {
        setErrorMessage("Calling hour start must be before calling hour end.");
        return;
      }
      const gap = Number(callingGap);
      if (!callingGap || isNaN(gap) || gap < 0 || gap > 3600) {
        setErrorMessage("Calling gap must be a valid number between 0 and 3600 seconds.");
        return;
      }
    }

    // WhatsApp Template Validations
    if (sendWhatsappTemplates) {
      if (!selectedWabaAccountId) {
        setErrorMessage("Please select a Meta WABA account for WhatsApp templates, or configure one in WhatsApp Settings.");
        return;
      }
      if (!selectedTemplateName) {
        setErrorMessage("Please select an approved WhatsApp template to dispatch to leads.");
        return;
      }
      if (templateNeedsHeaderMedia && !headerMediaUrl.trim()) {
        setErrorMessage("The selected WhatsApp template requires a header media image URL.");
        return;
      }
      if (templatePlaceholders.length > 0) {
        const missingIdx = templateVariables.findIndex((v) => !v || !v.trim());
        if (missingIdx !== -1) {
          setErrorMessage(`Template parameter {{${missingIdx + 1}}} is compulsory. Please select a dynamic lead attribute or enter a value.`);
          return;
        }
      }
    }

    const selectedAccount = wabaAccounts.find((a) => a.id === selectedWabaAccountId);
    const selectedTpl = templates.find((t) => t.name === selectedTemplateName);

    const gap = campaignType === "general" ? 0 : Number(callingGap);
    const payload: CampaignCreateRequest = {
      name: name.trim(),
      description: description.trim() || undefined,
      campaign_type: campaignType,
      start_date: startDate,
      end_date: endDate,
      calling_hours_start: campaignType === "general" ? (callingHourStart || "00:00") : (callingHourStart || null),
      calling_hours_end: campaignType === "general" ? (callingHourEnd || "23:59") : (callingHourEnd || null),
      call_gap_seconds: gap,
      assigned_user_ids: selectedAgentIds.length > 0 ? selectedAgentIds : undefined,
      group_id: selectedGroupId || undefined,
      send_whatsapp_templates: sendWhatsappTemplates,
      whatsapp_template_name: sendWhatsappTemplates ? (selectedTemplateName || null) : null,
      whatsapp_language_code: sendWhatsappTemplates ? (selectedTpl?.language || "en_US") : null,
      whatsapp_header_media_url: sendWhatsappTemplates
        ? (isCarouselTemplate
            ? (templateCarouselComponent?.cards || []).map((_, i) => carouselImages[i] || defaultCarouselImageUrls[i] || "").filter(Boolean).join(",")
            : headerMediaUrl.trim() || null)
        : null,
      whatsapp_meta_account_id: sendWhatsappTemplates ? (selectedAccount?.id || null) : null,
      whatsapp_phone_number_id: sendWhatsappTemplates ? (selectedAccount?.phoneNumberId || null) : null,
      whatsapp_access_token: sendWhatsappTemplates ? (selectedAccount?.accessToken || null) : null,
      whatsapp_waba_id: sendWhatsappTemplates ? (selectedAccount?.wabaId || null) : null,
      whatsapp_api_version: sendWhatsappTemplates ? (selectedAccount?.apiVersion || "v25.0") : null,
      whatsapp_body_parameters: sendWhatsappTemplates && templatePlaceholders.length > 0 && templateVariables.length > 0 ? JSON.stringify(templateVariables) : null,
    };

    // Validate custom fields if any
    const invalidField = customFields.find((f) => !f.label.trim());
    if (invalidField) {
      setErrorMessage("Please enter a label for all custom columns or delete empty columns.");
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createCampaign(payload);

      // If dynamic custom columns were specified, persist them via PUT /api/v1/admin/campaigns/{id}/fields
      if (customFields.length > 0 && created?.id) {
        try {
          await updateCampaignFields(created.id, customFields);
        } catch (fieldErr: any) {
          console.warn("Failed to persist custom campaign columns:", fieldErr);
        }
      }

      // If an agent group squad was selected, assign it via POST /api/v1/admin/campaigns/{id}/assign-group
      if (selectedGroupId && created?.id) {
        try {
          await assignCampaignGroup(created.id, {
            group_id: selectedGroupId,
            reassign_existing_leads: true,
          });
        } catch (assignErr: any) {
          console.warn("Failed to automatically link agent squad to campaign:", assignErr);
        }
      }

      if (addToast) {
        addToast("Campaign created successfully!", "success");
      }
      if (typeof window !== "undefined" && created?.id) {
        try {
          const stored = localStorage.getItem("leadlens_custom_campaigns");
          const list = stored ? JSON.parse(stored) : [];
          const updated = [
            {
              id: created.id,
              name: created.name || name.trim(),
              status: created.status || "upcoming",
              start_date: created.start_date,
              end_date: created.end_date,
              total_leads_count: 0,
              assigned_agents_count: selectedAgentIds.length,
              assigned_user_ids: selectedAgentIds,
              group_id: selectedGroupId || null,
              group_name: selectedGroupName || null,
            },
            ...list.filter((c: any) => c.id !== created.id),
          ];
          localStorage.setItem("leadlens_custom_campaigns", JSON.stringify(updated));
          window.dispatchEvent(new CustomEvent("campaign_created", { detail: created }));
        } catch (e) {
          console.warn("Could not save to localStorage", e);
        }
      }
      router.push("/auto-dialer/campaigns");
    } catch (err: any) {
      const msg = err?.message || "Failed to create campaign. Please try again.";
      setErrorMessage(msg);
      if (addToast) {
        addToast(msg, "error");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      breadcrumbs={
        <div className="flex items-center space-x-2 text-xs">
          <Link
            href="/auto-dialer/campaigns"
            className="flex items-center space-x-1 text-[#38BDF8] hover:text-[#7DD3FC] transition-colors font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Campaigns</span>
          </Link>
          <span className="text-slate-600">&gt;</span>
          <span className="text-slate-300 font-medium">Create Campaign</span>
        </div>
      }
    >
      <div className="space-y-6 pb-24">
        {/* Top Breadcrumb & Heading Area */}
        <div>
          <div className="flex items-center space-x-2 text-xs text-slate-400 mb-2">
            <Link
              href="/auto-dialer/campaigns"
              className="flex items-center space-x-1 text-[#38BDF8] hover:text-[#7DD3FC] transition-colors font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Campaigns</span>
            </Link>
            <span className="text-slate-600">&gt;</span>
            <span className="text-slate-300">Create Campaign</span>
          </div>

          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => router.push("/auto-dialer/campaigns")}
              className="p-2 rounded-xl bg-[#081023] hover:bg-[#0B1528] border border-slate-800 text-slate-300 hover:text-white transition shadow-sm"
              title="Go back to Campaigns"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Create Campaign
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Set up a new calling campaign to start reaching your leads.
              </p>
            </div>
          </div>
        </div>

        {/* Global Error Banner */}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center justify-between shadow-lg shadow-red-500/5 animate-in fade-in duration-200">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-red-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 2-Column Main Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* ======================================================== */}
          {/* LEFT COLUMN: 5 Sequential Numbered Cards                 */}
          {/* ======================================================== */}
          <div className="lg:col-span-8 space-y-5">

            {/* 0. Campaign Mode & Type */}
            <div className="bg-[#081023] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex items-start space-x-3 mb-4">
                <div className="w-7 h-7 rounded-full bg-[#2F80ED] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-md shadow-blue-500/20">
                  <Megaphone className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                    Campaign Mode & Type
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Choose how callers will interact with assigned leads.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Auto-Dialer Option */}
                <div
                  onClick={() => setCampaignType("autodialer")}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${campaignType === "autodialer"
                      ? "bg-blue-600/15 border-blue-500 shadow-md shadow-blue-500/10 ring-1 ring-blue-500"
                      : "bg-[#050C1A] border-slate-800 hover:border-slate-700"
                    }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-white flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-blue-400" />
                      Auto-Dialer Campaign
                    </span>
                    {campaignType === "autodialer" && (
                      <span className="w-2 h-2 rounded-full bg-blue-400" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Automated dialing loop through the LeadLens companion app. Enforces calling hours and wrap-up gaps between calls.
                  </p>
                </div>

                {/* General Campaign Option */}
                <div
                  onClick={() => {
                    setCampaignType("general");
                    setCallingGap("0");
                  }}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${campaignType === "general"
                      ? "bg-purple-600/15 border-purple-500 shadow-md shadow-purple-500/10 ring-1 ring-purple-500"
                      : "bg-[#050C1A] border-slate-800 hover:border-slate-700"
                    }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-white flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-purple-400" />
                      General Campaign (Manual Dialing)
                    </span>
                    {campaignType === "general" && (
                      <span className="w-2 h-2 rounded-full bg-purple-400" />
                    )}
                  </div>
                  <p className="text-[11px] text-purple-200/80 leading-relaxed">
                    Assigned callers dial leads on-demand at their own pace. Automated extension dialer loop and gap wait times are disabled.
                  </p>
                </div>
              </div>
            </div>

            {/* 1. Campaign Details */}
            <div className="bg-[#081023] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex items-start space-x-3 mb-5">
                <div className="w-7 h-7 rounded-full bg-[#2F80ED] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-md shadow-blue-500/20">
                  1
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                    Campaign Details
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Basic information about this campaign.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Campaign Name */}
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Campaign Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter campaign name"
                    className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition shadow-inner"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Description <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      maxLength={500}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Enter campaign description"
                      className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition shadow-inner"
                    />
                    <span className="block text-[10px] text-slate-500 text-right mt-1 font-mono">
                      {description.length}/500
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Campaign Schedule */}
            <div className="bg-[#081023] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex items-start space-x-3 mb-5">
                <div className="w-7 h-7 rounded-full bg-[#2F80ED] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-md shadow-blue-500/20">
                  2
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                    Campaign Schedule
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Set the start and end date for the campaign.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Start Date */}
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Start Date <span className="text-red-400">*</span>
                  </label>
                  <ThemedDatePicker
                    value={startDate}
                    onChange={(val) => setStartDate(val)}
                    placeholder="Select start date..."
                    required
                  />
                </div>

                {/* End Date */}
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    End Date <span className="text-red-400">*</span>
                  </label>
                  <ThemedDatePicker
                    value={endDate}
                    minDate={startDate || undefined}
                    onChange={(val) => setEndDate(val)}
                    placeholder="Select end date..."
                    required
                  />
                </div>
              </div>
            </div>

            {/* 3. Calling Hours */}
            <div className="bg-[#081023] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex items-start space-x-3 mb-5">
                <div className="w-7 h-7 rounded-full bg-[#2F80ED] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-md shadow-blue-500/20">
                  3
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                    Calling Hours
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Define the daily calling time window.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Calling Hour Start */}
                <TimeClockPicker
                  id="callingHourStart"
                  label="Calling Hour Start"
                  value={callingHourStart}
                  onChange={(val) => {
                    setCallingHourStart(val);
                    setErrorMessage(null);
                  }}
                  required={campaignType === "autodialer"}
                  placeholder="e.g. 09:30 or 09:15"
                />

                {/* Calling Hour End */}
                <TimeClockPicker
                  id="callingHourEnd"
                  label="Calling Hour End"
                  value={callingHourEnd}
                  onChange={(val) => {
                    setCallingHourEnd(val);
                    setErrorMessage(null);
                  }}
                  required={campaignType === "autodialer"}
                  placeholder="e.g. 17:00 or 18:45"
                  error={
                    callingHourStart && callingHourEnd && callingHourStart >= callingHourEnd
                      ? "End time must be after start time"
                      : undefined
                  }
                />
              </div>
            </div>

            {/* 4. Calling Gap */}
            <div className="bg-[#081023] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex items-start space-x-3 mb-5">
                <div className="w-7 h-7 rounded-full bg-[#2F80ED] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-md shadow-blue-500/20">
                  4
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                    Calling Gap {campaignType === "general" && <span className="text-purple-400 font-normal text-xs">(Disabled for General)</span>}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {campaignType === "general"
                      ? "General campaigns do not use calling gaps. Callers dial on-demand."
                      : "Set the time gap between calls."}
                  </p>
                </div>
              </div>

              {campaignType === "general" ? (
                <div className="flex items-center space-x-3 bg-purple-950/20 border border-purple-500/30 rounded-xl p-4">
                  <div className="w-8 h-8 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 shrink-0 font-bold text-xs">
                    ✓
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-purple-200">0 Seconds Gap (Direct On-Demand Dialing)</p>
                    <p className="text-[11px] text-purple-300/80 mt-0.5">
                      Callers can immediately call assigned leads on demand whenever ready. No automated dialer countdown or cooldown wait times.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  {/* Calling Gap Input */}
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Calling Gap (in seconds) <span className="text-red-400">*</span>
                    </label>
                    <div className="flex items-center bg-[#050C1A] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus-within:border-blue-500 transition shadow-inner">
                      <Clock className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
                      <input
                        type="number"
                        min="0"
                        max="3600"
                        value={callingGap}
                        onChange={(e) => setCallingGap(e.target.value)}
                        placeholder="Enter gap in seconds"
                        className="w-full bg-transparent text-white text-xs sm:text-sm focus:outline-none placeholder-slate-500"
                      />
                    </div>
                  </div>

                  {/* Callout box */}
                  <div className="flex items-center space-x-3 bg-[#091833]/90 border border-blue-500/20 rounded-xl p-3.5 mt-auto">
                    <div className="w-7 h-7 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 shrink-0 font-bold text-xs">
                      i
                    </div>
                    <p className="text-xs text-blue-200/90 leading-relaxed font-normal">
                      This gap will be used between each call to avoid back-to-back dialing.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* 5. Assign Users */}
            <div className="bg-[#081023] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex items-start justify-between mb-5">
                <div className="flex items-start space-x-3">
                  <div className="w-7 h-7 rounded-full bg-[#2F80ED] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-md shadow-blue-500/20">
                    5
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                      Assign Users
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Select the users who will work on this campaign.
                    </p>
                  </div>
                </div>

                {/* Pill Counter */}
                <span className="px-3 py-1 rounded-full bg-[#050C1A] border border-slate-800 text-xs text-slate-300 font-medium shrink-0">
                  {selectedAgentIds.length} users selected
                </span>
              </div>

              {/* Multiselect Dropdown */}
              <div className="relative" ref={agentDropdownRef}>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Assign User ID(s) <span className="text-red-400">*</span>
                </label>

                <button
                  type="button"
                  onClick={() => setIsAgentDropdownOpen(!isAgentDropdownOpen)}
                  className="w-full flex items-center justify-between bg-[#050C1A] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-blue-500 transition shadow-inner cursor-pointer"
                >
                  <div className="flex items-center space-x-2.5 overflow-hidden">
                    <Search className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="text-slate-400 truncate">
                      {selectedAgentIds.length === 0
                        ? "Search and select user ID(s)"
                        : `${selectedAgentIds.length} user(s) selected: ${agents
                          .filter((a) => selectedAgentIds.includes(a.id))
                          .map((a) => a.full_name)
                          .slice(0, 3)
                          .join(", ")}${selectedAgentIds.length > 3 ? "..." : ""}`}
                    </span>
                  </div>
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                {isAgentDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-2 z-30 bg-[#081023] border border-slate-800 rounded-xl p-3 shadow-2xl animate-in fade-in zoom-in-95 space-y-2">
                    {/* Search inside dropdown */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={agentSearch}
                        onChange={(e) => setAgentSearch(e.target.value)}
                        placeholder="Search agent name or email…"
                        className="w-full bg-[#050C1A] border border-slate-700/80 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>

                    {/* Toggle All */}
                    <div className="flex items-center justify-between px-2 pt-1 border-b border-slate-800 pb-2">
                      <span className="text-[11px] text-slate-400">
                        {agents.length} available agents
                      </span>
                      <button
                        type="button"
                        onClick={toggleSelectAllAgents}
                        className="text-[11px] font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
                      >
                        {selectedAgentIds.length === agents.length ? "Deselect All" : "Select All"}
                      </button>
                    </div>

                    {/* User list */}
                    <div className="max-h-52 overflow-y-auto space-y-1 pr-1">
                      {filteredAgents.map((agent) => {
                        const isSelected = selectedAgentIds.includes(agent.id);
                        return (
                          <div
                            key={agent.id}
                            onClick={() => toggleAgent(agent.id)}
                            className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition ${isSelected
                                ? "bg-blue-600/15 border border-blue-500/30 text-white"
                                : "text-slate-300 hover:bg-slate-800/50"
                              }`}
                          >
                            <div className="flex items-center space-x-2.5">
                              <div
                                className={`w-4 h-4 rounded flex items-center justify-center border transition ${isSelected
                                    ? "bg-[#2F80ED] border-blue-500 text-white"
                                    : "border-slate-600 bg-[#050C1A]"
                                  }`}
                              >
                                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                              <div>
                                <p className="font-semibold text-white">{agent.full_name}</p>
                                <p className="text-[10px] text-slate-400">{agent.designation} • {agent.email}</p>
                              </div>
                            </div>
                            <span className="text-[10px] font-mono text-slate-500">
                              #{agent.id}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Subtext info */}
                <div className="flex items-center space-x-1.5 mt-2.5 text-[11px] text-slate-400">
                  <div className="w-3.5 h-3.5 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-[9px] font-bold shrink-0">
                    i
                  </div>
                  <span>
                    You can assign multiple users. These users will be able to make calls for this campaign.
                  </span>
                </div>

                {/* Agent Groups Section */}
                <div className="mt-5 pt-4 border-t border-slate-800/80 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <div className="w-5 h-5 rounded-md bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
                        <Users className="w-3 h-3" />
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-slate-200">Agent Groups</span>
                        <span className="text-[11px] text-slate-500 ml-1.5 hidden sm:inline">
                          • Reusable squads across campaigns
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      {selectedGroupId && (
                        <button
                          type="button"
                          onClick={() => {
                            setInspectGroupId(selectedGroupId);
                            setIsInspectModalOpen(true);
                          }}
                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-300 text-xs font-semibold transition cursor-pointer"
                          title="View user details of currently selected squad"
                        >
                          <Eye className="w-3.5 h-3.5 text-blue-400" />
                          <span>View Employees</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={loadSavedGroups}
                        disabled={isLoadingGroups}
                        className="p-1.5 rounded-lg border border-slate-700/80 bg-[#050C1A] text-slate-400 hover:text-white hover:border-slate-600 transition cursor-pointer disabled:opacity-50"
                        title="Refresh squads"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isLoadingGroups ? "animate-spin" : ""}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCreateGroupModalOpen(true)}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-400 hover:text-blue-300 text-xs font-semibold transition cursor-pointer shadow-sm"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create Group</span>
                      </button>
                    </div>
                  </div>

                  {/* Dropdown Selector for Agent Groups */}
                  <div className="relative" ref={groupDropdownRef}>
                    <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Select Agent Group (Squad)
                    </label>

                    <button
                      type="button"
                      onClick={() => setIsGroupDropdownOpen(!isGroupDropdownOpen)}
                      className="w-full flex items-center justify-between bg-[#050C1A] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-blue-500 transition shadow-inner cursor-pointer"
                    >
                      <div className="flex items-center space-x-2.5 overflow-hidden">
                        <Users className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className={selectedGroupId ? "text-white font-medium truncate" : "text-slate-400 truncate"}>
                          {selectedGroupId
                            ? `${selectedGroupName} (${selectedAgentIds.length} members assigned)`
                            : isLoadingGroups
                            ? "Loading agent groups…"
                            : savedGroups.length === 0
                            ? "No saved squads found — click Create Group to add one"
                            : "Choose an agent group (e.g. Alpha Sales Squad)…"}
                        </span>
                      </div>
                      <div className="flex items-center space-x-1.5 shrink-0">
                        {selectedGroupId && (
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDetachGroup();
                            }}
                            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition"
                            title="Clear squad selection"
                          >
                            <X className="w-3.5 h-3.5" />
                          </span>
                        )}
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      </div>
                    </button>

                    {isGroupDropdownOpen && (
                      <div className="absolute top-full left-0 right-0 mt-2 z-30 bg-[#081023] border border-slate-800 rounded-xl p-3 shadow-2xl animate-in fade-in zoom-in-95 space-y-2">
                        {/* Search in groups */}
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                          <input
                            type="text"
                            value={groupSearch}
                            onChange={(e) => setGroupSearch(e.target.value)}
                            placeholder="Search squads by name or description…"
                            className="w-full bg-[#050C1A] border border-slate-700/80 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                          />
                        </div>

                        {/* Dropdown Options Header */}
                        <div className="flex items-center justify-between px-2 pt-1 border-b border-slate-800 pb-2">
                          <span className="text-[11px] text-slate-400">
                            {savedGroups.length} available squads
                          </span>
                          {selectedGroupId && (
                            <button
                              type="button"
                              onClick={() => {
                                handleDetachGroup();
                                setIsGroupDropdownOpen(false);
                              }}
                              className="text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer"
                            >
                              Clear Selection
                            </button>
                          )}
                        </div>

                        {/* Squads List */}
                        <div className="max-h-56 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                          {filteredSavedGroups.length === 0 ? (
                            <div className="py-6 text-center text-xs text-slate-400 space-y-2">
                              <p>No agent groups found.</p>
                              <button
                                type="button"
                                onClick={() => {
                                  setIsGroupDropdownOpen(false);
                                  setIsCreateGroupModalOpen(true);
                                }}
                                className="text-blue-400 hover:text-blue-300 font-semibold underline text-xs cursor-pointer"
                              >
                                + Create your first squad
                              </button>
                            </div>
                          ) : (
                            filteredSavedGroups.map((group) => {
                              const isSelected = selectedGroupId === group.id;
                              return (
                                <div
                                  key={group.id}
                                  onClick={() => {
                                    handleSelectSavedGroup(group);
                                    setIsGroupDropdownOpen(false);
                                  }}
                                  className={`flex items-start justify-between p-2.5 rounded-lg text-xs cursor-pointer transition ${
                                    isSelected
                                      ? "bg-blue-600/20 border border-blue-500/40 text-white"
                                      : "text-slate-300 hover:bg-slate-800/60 border border-transparent"
                                  }`}
                                >
                                  <div className="space-y-0.5 overflow-hidden pr-2">
                                    <div className="flex items-center space-x-2">
                                      <span className="font-semibold text-white">{group.name}</span>
                                      <span className="px-1.5 py-0.2 rounded text-[10px] bg-blue-500/20 text-blue-300 border border-blue-500/30 font-medium">
                                        {group.member_count} {group.member_count === 1 ? "member" : "members"}
                                      </span>
                                    </div>
                                    {group.description && (
                                      <p className="text-[11px] text-slate-400 line-clamp-1">{group.description}</p>
                                    )}
                                    {group.creator_name && (
                                      <p className="text-[10px] text-slate-500">Created by {group.creator_name}</p>
                                    )}
                                  </div>
                                  <div className="flex items-center space-x-2 shrink-0 pt-0.5">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setInspectGroupId(group.id);
                                        setIsInspectModalOpen(true);
                                      }}
                                      className="inline-flex items-center space-x-1 px-2 py-1 rounded-md bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/30 text-blue-300 hover:text-white text-[11px] font-medium transition cursor-pointer"
                                      title="View all employees in this squad"
                                    >
                                      <Eye className="w-3 h-3 text-blue-400" />
                                      <span>View Details</span>
                                    </button>
                                    {isSelected ? (
                                      <Check className="w-4 h-4 text-blue-400 stroke-[3]" />
                                    ) : (
                                      <span className="text-[10px] font-mono text-slate-500">#{group.id}</span>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>

                        {/* Create button in dropdown */}
                        <div className="pt-2 border-t border-slate-800">
                          <button
                            type="button"
                            onClick={() => {
                              setIsGroupDropdownOpen(false);
                              setIsCreateGroupModalOpen(true);
                            }}
                            className="w-full flex items-center justify-center space-x-1.5 py-1.5 rounded-lg bg-blue-600/10 hover:bg-blue-600/20 border border-blue-500/20 text-blue-400 hover:text-blue-300 text-xs font-semibold transition cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>+ Create New Agent Group</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Active Squad Details Banner */}
                  {selectedGroupId && (
                    <div className="space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-gradient-to-r from-blue-950/40 to-[#08152e] border border-blue-500/35 text-xs animate-in fade-in">
                        <div className="flex items-center space-x-3 overflow-hidden">
                          <div className="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-300 shrink-0 shadow-inner">
                            <Users className="w-4 h-4 text-blue-400" />
                          </div>
                          <div className="truncate">
                            <div className="flex items-center space-x-2">
                              <span className="font-bold text-white text-sm truncate">{selectedGroupName}</span>
                              <span className="px-2 py-0.5 rounded text-[10px] bg-blue-500/20 text-blue-300 border border-blue-500/30 font-semibold">
                                Active Squad Assigned
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                              {selectedAgentIds.length} employee(s) assigned to dial on this campaign
                            </p>
                          </div>
                        </div>

                        {/* Banner Action Buttons */}
                        <div className="flex items-center space-x-2 shrink-0 self-end sm:self-center">
                          {/* VIEW EMPLOYEES BUTTON */}
                          <button
                            type="button"
                            onClick={() => {
                              setInspectGroupId(selectedGroupId);
                              setInspectModalInitialMode("view");
                              setIsInspectModalOpen(true);
                            }}
                            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] active:scale-[0.98] text-white text-xs font-semibold shadow-md shadow-blue-500/25 transition cursor-pointer"
                            title="Open full employee details modal"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Employees ({selectedAgentIds.length})</span>
                          </button>

                          {/* EDIT SQUAD BUTTON */}
                          <button
                            type="button"
                            onClick={() => {
                              setInspectGroupId(selectedGroupId);
                              setInspectModalInitialMode("edit");
                              setIsInspectModalOpen(true);
                            }}
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 hover:text-white text-xs font-semibold transition cursor-pointer"
                            title="Update squad info or modify members"
                          >
                            <Pencil className="w-3.5 h-3.5 text-blue-400" />
                            <span>Edit Squad</span>
                          </button>

                          {/* Toggle Preview */}
                          <button
                            type="button"
                            onClick={() => setIsMemberListExpanded(!isMemberListExpanded)}
                            className="p-1.5 rounded-lg border border-slate-700/80 bg-[#050C1A] text-slate-300 hover:text-white hover:border-slate-600 transition cursor-pointer"
                            title={isMemberListExpanded ? "Collapse inline list" : "Expand inline list"}
                          >
                            {isMemberListExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>

                          {/* Detach */}
                          <button
                            type="button"
                            onClick={handleDetachGroup}
                            className="text-slate-400 hover:text-red-300 text-xs px-2.5 py-1.5 rounded-lg border border-slate-800 hover:border-red-500/30 hover:bg-red-500/10 transition cursor-pointer"
                            title="Detach squad from this campaign"
                          >
                            Detach
                          </button>
                        </div>
                      </div>

                      {/* Expandable Inline Squad Employees Preview */}
                      {isMemberListExpanded && selectedGroupDetails?.members && selectedGroupDetails.members.length > 0 && (
                        <div className="rounded-xl border border-blue-500/20 bg-[#050C1A] p-3 text-xs space-y-2.5 animate-in fade-in">
                          <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800/80 pb-2">
                            <div className="flex items-center space-x-2">
                              <span className="font-semibold text-slate-200">
                                Squad Employee Roster ({selectedGroupDetails.members.length})
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setInspectGroupId(selectedGroupId);
                                setIsInspectModalOpen(true);
                              }}
                              className="text-blue-400 hover:text-blue-300 font-medium text-[11px] hover:underline flex items-center space-x-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Open in Modal</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                            {selectedGroupDetails.members.map((member) => (
                              <div
                                key={member.user_id}
                                className="p-2.5 rounded-lg bg-[#081023] border border-slate-800 hover:border-slate-700 transition flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center space-x-2.5 overflow-hidden">
                                  <div className="w-7 h-7 rounded-md bg-blue-600/20 text-blue-300 font-bold text-xs flex items-center justify-center shrink-0">
                                    {member.full_name.charAt(0).toUpperCase()}
                                  </div>
                                  <div className="truncate">
                                    <p className="font-semibold text-white text-xs truncate">{member.full_name}</p>
                                    <p className="text-[10px] text-slate-400 truncate">{member.designation || "Calling Agent"}</p>
                                    <p className="text-[10px] text-slate-500 truncate">{member.email}</p>
                                  </div>
                                </div>
                                <span className="text-[10px] font-mono text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded shrink-0">
                                  #{member.user_id}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 6. Lead Schema & Dynamic Columns */}
            <DynamicColumnBuilder
              fields={customFields}
              onChange={setCustomFields}
              titlePrefix="6"
            />

            {/* 7. WhatsApp Template Automation */}
            <div className={`bg-[#081023] border rounded-2xl p-6 shadow-xl transition-all ${sendWhatsappTemplates ? "border-emerald-500/40 ring-1 ring-emerald-500/20" : "border-slate-800"
              }`}>
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-start space-x-3">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 shadow-md transition-colors ${sendWhatsappTemplates ? "bg-emerald-500 text-white shadow-emerald-500/30" : "bg-slate-700 text-slate-300"
                    }`}>
                    <MessageSquare className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-white tracking-tight flex items-center gap-2">
                      WhatsApp Template Automation
                      {sendWhatsappTemplates && (
                        <span className="px-2 py-0.5 text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full font-medium">
                          Enabled
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Automatically dispatch official WhatsApp message templates to leads when uploaded to this campaign.
                    </p>
                  </div>
                </div>
              </div>

              {/* Checkbox Toggle */}
              <label className="flex items-start sm:items-center space-x-3 cursor-pointer p-4 rounded-xl bg-[#050C1A] border border-slate-800 hover:border-slate-700 transition">
                <input
                  type="checkbox"
                  checked={sendWhatsappTemplates}
                  onChange={(e) => setSendWhatsappTemplates(e.target.checked)}
                  className="w-4 h-4 mt-0.5 sm:mt-0 rounded border-slate-700 text-emerald-500 focus:ring-emerald-500 focus:ring-offset-0 bg-[#081023] cursor-pointer"
                />
                <div className="flex flex-col">
                  <span className="text-xs sm:text-sm font-semibold text-white">
                    Send WhatsApp templates
                  </span>
                  <span className="text-[11px] text-slate-400 mt-0.5">
                    If checked, leads uploaded to this campaign will automatically receive the selected template via Meta WhatsApp.
                  </span>
                </div>
              </label>

              {/* Expanded WhatsApp Configuration Form */}
              {sendWhatsappTemplates && (
                <div className="mt-5 space-y-5 pt-5 border-t border-slate-800/80 animate-in fade-in duration-200">
                  {/* Meta WABA Account Selector */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-300">
                        Select Meta Account <span className="text-red-400">*</span>
                      </label>
                      <Link
                        href="/whatsapp/config"
                        target="_blank"
                        className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-medium"
                      >
                        <span>Configuration Section</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>

                    {wabaAccounts.length === 0 ? (
                      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>No Meta accounts configured. Add one in WhatsApp Configuration section.</span>
                        </div>
                        <Link
                          href="/whatsapp/config"
                          className="px-2.5 py-1 bg-amber-500 text-slate-950 font-bold rounded-lg text-[11px] hover:bg-amber-400 transition"
                        >
                          Configure Account
                        </Link>
                      </div>
                    ) : (
                      <select
                        value={selectedWabaAccountId}
                        onChange={(e) => setSelectedWabaAccountId(e.target.value)}
                        className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500 transition shadow-inner cursor-pointer"
                      >
                        {wabaAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name} {acc.displayPhoneNumber ? `(${acc.displayPhoneNumber})` : `(${acc.wabaId})`} {acc.isDefault ? "• Default" : ""}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Template Selector */}
                  {selectedWabaAccountId && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-300">
                          Select WhatsApp Template <span className="text-red-400">*</span>
                        </label>
                        {isLoadingTemplates && (
                          <span className="text-[11px] text-emerald-400 flex items-center gap-1.5">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Fetching from Meta...
                          </span>
                        )}
                      </div>

                      {isLoadingTemplates ? (
                        <div className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs text-slate-400 flex items-center gap-2">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                          <span>Fetching approved templates from Meta Graph API...</span>
                        </div>
                      ) : templates.length === 0 ? (
                        <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 text-xs">
                          No approved templates found for this account. Create or approve templates in Meta Business Manager.
                        </div>
                      ) : (
                        <select
                          value={selectedTemplateName}
                          onChange={(e) => setSelectedTemplateName(e.target.value)}
                          className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500 transition shadow-inner cursor-pointer"
                        >
                          {templates.map((tpl) => (
                            <option key={tpl.id || tpl.name} value={tpl.name}>
                              {tpl.name} ({tpl.language}) • {tpl.category}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}

                  {/* Header Media / Carousel Card Images Configuration */}
                  {selectedTemplate && (templateNeedsHeaderMedia || isCarouselTemplate) && (
                    <div className="p-4 rounded-xl bg-[#050C1A] border border-slate-800 space-y-4">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                          <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                          <span>
                            {isCarouselTemplate
                              ? `Configure Carousel Images (${templateCarouselComponent?.cards?.length || 0} Cards)`
                              : "Header Media / Image"}
                          </span>
                        </label>
                        <span className="text-[10px] text-emerald-400 font-mono uppercase bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          {isCarouselTemplate
                            ? (carouselImages.every((img) => img && img.trim()) ? "All custom cards set" : "Custom/Default Cards")
                            : (headerMediaUrl.trim() ? "Image URL set" : "Image required")}
                        </span>
                      </div>

                      {/* Carousel Cards Tab Selector */}
                      {isCarouselTemplate && templateCarouselComponent?.cards && (
                        <div className="flex flex-wrap gap-2 pb-2 border-b border-slate-800/80">
                          {templateCarouselComponent.cards.map((_: any, idx: number) => {
                            const isActive = activeCardIndex === idx;
                            const hasCustom = !!carouselImages[idx];
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setActiveCardIndex(idx)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition flex items-center gap-1.5 ${
                                  isActive
                                    ? "bg-emerald-500 text-white shadow-md ring-2 ring-emerald-500/30"
                                    : hasCustom
                                      ? "bg-emerald-950/40 text-emerald-300 border border-emerald-800/60"
                                      : "bg-slate-900 text-slate-400 border border-slate-800 hover:bg-slate-800"
                                }`}
                              >
                                <span>Card {idx + 1}</span>
                                {hasCustom && <span className="text-[10px] text-emerald-300 font-bold">✓</span>}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Image Preview & Upload Controls for Selected Card / Single Header */}
                      {(() => {
                        const currentUrl = isCarouselTemplate
                          ? (carouselImages[activeCardIndex] || defaultCarouselImageUrls[activeCardIndex] || "")
                          : headerMediaUrl;
                        const isCustom = isCarouselTemplate
                          ? !!carouselImages[activeCardIndex]
                          : !!headerMediaUrl;

                        return (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-medium text-slate-400">
                                {isCarouselTemplate
                                  ? `Image for Card #${activeCardIndex + 1}:`
                                  : "Header Image URL:"}
                              </span>
                              {isCustom && (
                                <button
                                  type="button"
                                  onClick={() => updateHeaderOrCarouselUrl("")}
                                  className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                                >
                                  {isCarouselTemplate ? "Reset to Template Default" : "Clear Image"}
                                </button>
                              )}
                            </div>

                            {/* Image Preview Box */}
                            {currentUrl ? (
                              <div className="relative w-full h-36 rounded-lg overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center">
                                <img
                                  src={currentUrl}
                                  alt="Card preview"
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.target as HTMLElement).style.display = "none";
                                  }}
                                />
                                <div className="absolute bottom-2 left-2 right-2 bg-slate-950/80 backdrop-blur-xs px-2.5 py-1 rounded text-[10px] text-slate-300 font-mono truncate border border-slate-800">
                                  {isCustom ? "Custom Azure Blob URL: " : "Template Default URL: "}
                                  {currentUrl}
                                </div>
                              </div>
                            ) : (
                              <div className="w-full h-24 bg-slate-950 border border-dashed border-slate-800 rounded-lg flex items-center justify-center text-slate-500 text-xs">
                                No image set for this card. Upload or select an image below.
                              </div>
                            )}

                            {/* Direct URL Input & Upload to Azure Button */}
                            <div className="flex gap-2">
                              <input
                                type="url"
                                value={isCarouselTemplate ? (carouselImages[activeCardIndex] || "") : headerMediaUrl}
                                onChange={(e) => updateHeaderOrCarouselUrl(e.target.value)}
                                placeholder="Paste image URL (Azure blob, HTTPS...)"
                                className="flex-1 bg-[#081023] border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
                              />
                              <label className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer transition flex items-center gap-1.5 shrink-0 shadow-sm">
                                {isUploadingHeader ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                                ) : (
                                  <UploadCloud className="w-3.5 h-3.5 text-white" />
                                )}
                                <span>{isUploadingHeader ? "Uploading..." : "Upload to Blob"}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handleUploadImageFile}
                                  disabled={isUploadingHeader}
                                  className="hidden"
                                />
                              </label>
                            </div>

                            {/* Recent Azure Blob Images Gallery */}
                            {recentImages.length > 0 && (
                              <div className="pt-2.5 border-t border-slate-800/70 space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                    Or pick from recently uploaded images:
                                  </span>
                                  {isFetchingRecentImages && (
                                    <span className="text-[10px] text-slate-500 flex items-center gap-1">
                                      <Loader2 className="w-3 h-3 animate-spin" /> Loading...
                                    </span>
                                  )}
                                </div>
                                <div className="flex gap-2.5 overflow-x-auto pb-1.5 scrollbar-thin">
                                  {recentImages.slice(0, 15).map((img, idx) => {
                                    const previewUrl = img.preview || img.file_url || "";
                                    const isSelected = isCarouselTemplate
                                      ? carouselImages[activeCardIndex] === previewUrl
                                      : headerMediaUrl === previewUrl;

                                    return (
                                      <button
                                        key={img.name || img.id || idx}
                                        type="button"
                                        onClick={() => updateHeaderOrCarouselUrl(previewUrl)}
                                        className={`h-16 w-20 rounded-lg border-2 overflow-hidden shrink-0 relative cursor-pointer transition-all ${
                                          isSelected
                                            ? "border-emerald-400 shadow-md ring-2 ring-emerald-500/40 scale-95"
                                            : "border-slate-800 hover:border-slate-600 opacity-80 hover:opacity-100"
                                        }`}
                                        title={img.file_name || "Select image"}
                                      >
                                        <img
                                          src={previewUrl}
                                          alt={img.file_name || "Azure image"}
                                          className="h-full w-full object-cover"
                                        />
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Template Variables / Parameters Configuration */}
                  {selectedTemplate && templatePlaceholders.length > 0 && (
                    <div className="p-4 rounded-xl bg-[#050C1A] border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                          <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Template Variables (Compulsory) <span className="text-red-400">*</span></span>
                        </label>
                        <span className="text-[10px] text-emerald-400 font-mono uppercase bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          {templatePlaceholders.length} Variable{templatePlaceholders.length > 1 ? "s" : ""} Required
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        This WhatsApp template uses dynamic parameters. Choose dynamic lead attributes or static values for each variable.
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        {templatePlaceholders.map((ph, idx) => {
                          const val = templateVariables[idx] || "";
                          const isDynamic = val.startsWith("{{") && val.endsWith("}}");
                          return (
                            <div key={idx} className="p-3 rounded-lg bg-[#081023] border border-slate-700/60 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-mono font-bold text-emerald-400">{ph}</span>
                                <span className="text-[10px] text-slate-500">
                                  {idx === 0 ? "e.g. Lead Name" : `Param #${idx + 1}`}
                                </span>
                              </div>
                              <div className="space-y-1.5">
                                <select
                                  value={isDynamic ? val : "custom"}
                                  onChange={(e) => {
                                    const sel = e.target.value;
                                    const updated = [...templateVariables];
                                    if (sel === "custom") {
                                      updated[idx] = "General";
                                    } else {
                                      updated[idx] = sel;
                                    }
                                    setTemplateVariables(updated);
                                  }}
                                  className="w-full bg-[#050C1A] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                                >
                                  <option value="{{name}}">Lead Full Name (Dynamic)</option>
                                  <option value="{{phone}}">Lead Phone (Dynamic)</option>
                                  <option value="{{city}}">Lead City (Dynamic)</option>
                                  <option value="{{id}}">Lead ID (Dynamic)</option>
                                  <option value="custom">Custom Static Text...</option>
                                </select>

                                {!isDynamic && (
                                  <input
                                    type="text"
                                    value={val}
                                    onChange={(e) => {
                                      const updated = [...templateVariables];
                                      updated[idx] = e.target.value;
                                      setTemplateVariables(updated);
                                    }}
                                    placeholder="Enter parameter value..."
                                    className="w-full bg-[#050C1A] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                                  />
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Template Preview Card */}
                  {selectedTemplate && (
                    <div className="mt-4 pt-4 border-t border-slate-800/60">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Template Preview</span>
                          {isCarouselTemplate && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                              CAROUSEL ({templateCarouselComponent?.cards?.length || 0} Cards)
                            </span>
                          )}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Will be sent automatically when leads are uploaded
                        </span>
                      </div>

                      <div className="bg-[#050C1A] border border-slate-800 rounded-xl p-4 max-w-lg space-y-3">
                        <div className="bg-[#0b141a] text-slate-200 rounded-lg p-3.5 shadow border border-emerald-950/40 text-xs space-y-2">
                          {/* Image preview if non-carousel single header image */}
                          {!isCarouselTemplate && headerMediaUrl ? (
                            <img
                              src={headerMediaUrl}
                              alt="Header"
                              className="w-full h-36 object-cover rounded-md border border-slate-800"
                            />
                          ) : (!isCarouselTemplate && templateNeedsHeaderMedia) ? (
                            <div className="w-full h-24 bg-slate-900 border border-dashed border-slate-700 rounded-md flex items-center justify-center text-slate-500 text-[11px]">
                              [Header Image Placeholder]
                            </div>
                          ) : null}

                          {/* Body text */}
                          <div className="whitespace-pre-wrap leading-relaxed text-slate-100">
                            {templateBodyComponent?.text || "No body content."}
                          </div>

                          {/* Buttons for standard template */}
                          {!isCarouselTemplate && selectedTemplate.components?.find((c) => c.type === "BUTTONS")?.buttons && (
                            <div className="pt-2 border-t border-slate-800/80 space-y-1">
                              {selectedTemplate.components
                                .find((c) => c.type === "BUTTONS")
                                ?.buttons?.map((btn, idx) => (
                                  <div
                                    key={idx}
                                    className="w-full py-1.5 text-center text-emerald-400 font-medium bg-[#111b21] rounded text-[11px] border border-slate-800"
                                  >
                                    {btn.text}
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>

                        {/* Carousel Cards Preview */}
                        {isCarouselTemplate && templateCarouselComponent?.cards && (
                          <div className="space-y-2">
                            <span className="text-[11px] font-medium text-purple-300">Carousel Cards:</span>
                            <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-thin">
                              {templateCarouselComponent.cards.map((card: any, cIdx: number) => {
                                const cardHeader = card.components?.find((c: any) => c.type === "HEADER");
                                const cardBody = card.components?.find((c: any) => c.type === "BODY");
                                const cardButtons = card.components?.find((c: any) => c.type === "BUTTONS")?.buttons;
                                const customUrls = headerMediaUrl ? headerMediaUrl.split(",").map(u => u.trim()) : [];
                                const cardImg = customUrls[cIdx] || cardHeader?.example?.header_handle?.[0] || "";

                                return (
                                  <div
                                    key={cIdx}
                                    className="min-w-[190px] max-w-[210px] bg-[#0b141a] rounded-lg p-2.5 border border-purple-500/20 text-[11px] flex flex-col justify-between space-y-1.5 shrink-0"
                                  >
                                    <div className="space-y-1.5">
                                      {cardImg ? (
                                        <img
                                          src={cardImg}
                                          alt={`Card ${cIdx + 1}`}
                                          className="w-full h-24 object-cover rounded border border-slate-800"
                                          onError={(e) => {
                                            (e.target as HTMLElement).style.display = 'none';
                                          }}
                                        />
                                      ) : (
                                        <div className="w-full h-20 bg-slate-900 border border-dashed border-slate-800 rounded flex items-center justify-center text-slate-500 text-[10px]">
                                          Card #{cIdx + 1}
                                        </div>
                                      )}
                                      <p className="text-slate-300 text-[10px] line-clamp-3">
                                        {cardBody?.text || `Card ${cIdx + 1}`}
                                      </p>
                                    </div>
                                    {cardButtons && cardButtons.length > 0 && (
                                      <div className="space-y-1 pt-1 border-t border-slate-800/80">
                                        {cardButtons.map((btn: any, bIdx: number) => (
                                          <div
                                            key={bIdx}
                                            className="w-full py-1 text-center text-purple-400 bg-[#111b21] rounded text-[10px] font-medium border border-purple-900/30 truncate px-1"
                                          >
                                            {btn.text}
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>

          {/* ======================================================== */}
          {/* RIGHT COLUMN: Campaign Summary & Quick Guidelines        */}
          {/* ======================================================== */}
          <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">

            {/* Card A: Campaign Summary */}
            <div className="bg-[#081023] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex items-start space-x-3 mb-5">
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[#2F80ED] flex items-center justify-center shrink-0">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white tracking-tight">
                    Campaign Summary
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Review the details before creating the campaign.
                  </p>
                </div>
              </div>

              <div className="space-y-3.5 text-xs">
                {/* Campaign Type */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-slate-400">Campaign Type</span>
                  <span className={`font-semibold px-2 py-0.5 rounded text-[10px] ${campaignType === "general"
                      ? "bg-purple-500/10 text-purple-400 border border-purple-500/20"
                      : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                    }`}>
                    {campaignType === "general" ? "General (Manual)" : "Auto-Dialer"}
                  </span>
                </div>

                {/* Campaign Name */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-slate-400">Campaign Name</span>
                  <span className="text-slate-200 font-medium text-right truncate max-w-[170px]">
                    {name || "-"}
                  </span>
                </div>

                {/* Description */}
                <div className="flex items-start justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-slate-400 shrink-0">Description</span>
                  <span className="text-slate-200 font-medium text-right truncate max-w-[170px]">
                    {description || "-"}
                  </span>
                </div>

                {/* Start Date */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-slate-400">Start Date</span>
                  <span className="text-slate-200 font-medium font-mono text-right">
                    {startDate || "-"}
                  </span>
                </div>

                {/* End Date */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-slate-400">End Date</span>
                  <span className="text-slate-200 font-medium font-mono text-right">
                    {endDate || "-"}
                  </span>
                </div>

                {/* Calling Hours */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-slate-400">Calling Hours</span>
                  <span className="text-slate-200 font-medium text-right">
                    {callingHourStart && callingHourEnd
                      ? `${callingHourStart} - ${callingHourEnd}`
                      : "-"}
                  </span>
                </div>

                {/* Calling Gap */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-slate-400">Calling Gap</span>
                  <span className="text-slate-200 font-medium text-right">
                    {callingGap ? `${callingGap}s` : "-"}
                  </span>
                </div>

                {/* Assigned Users */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-slate-400">Assigned Users</span>
                  <span className="text-slate-200 font-medium text-right">
                    {selectedAgentIds.length > 0 ? (
                      selectedGroupName ? (
                        <span>
                          {selectedAgentIds.length} users
                          <span className="text-blue-400 text-[10px] block font-normal">({selectedGroupName})</span>
                        </span>
                      ) : (
                        `${selectedAgentIds.length} users`
                      )
                    ) : (
                      "-"
                    )}
                  </span>
                </div>

                {/* Custom Dynamic Columns */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-slate-400">Custom Columns</span>
                  <span className="text-cyan-400 font-semibold font-mono text-right">
                    {customFields.length > 0 ? `${customFields.length} columns` : "Standard Only"}
                  </span>
                </div>

                {/* WhatsApp Broadcast */}
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">WhatsApp Broadcast</span>
                  <span className={`font-semibold px-2 py-0.5 rounded text-[10px] ${sendWhatsappTemplates
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "text-slate-500"
                    }`}>
                    {sendWhatsappTemplates ? (selectedTemplateName || "Selected") : "Disabled"}
                  </span>
                </div>
              </div>
            </div>

            {/* Card B: Quick Guidelines */}
            <div className="bg-[#081023] border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[#2F80ED] flex items-center justify-center shrink-0">
                  <Lightbulb className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-white tracking-tight">
                  Quick Guidelines
                </h3>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-300">
                <li className="flex items-start space-x-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                  <span>Enter a clear and specific campaign name.</span>
                </li>
                <li className="flex items-start space-x-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                  <span>Set a realistic start and end date.</span>
                </li>
                <li className="flex items-start space-x-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                  <span>Configure appropriate calling hours.</span>
                </li>
                <li className="flex items-start space-x-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                  <span>Use a suitable gap between calls to maintain call quality.</span>
                </li>
                <li className="flex items-start space-x-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                  <span>Assign the users who will handle this campaign.</span>
                </li>
              </ul>
            </div>

          </div>

        </div>

        {/* Fixed Bottom Action Bar */}
        <div className="fixed bottom-0 right-0 left-0 lg:left-64 bg-[#081023]/95 backdrop-blur-md border-t border-slate-800/90 px-6 py-3.5 z-40 flex items-center justify-end space-x-3 shadow-2xl">
          <button
            type="button"
            onClick={() => router.push("/auto-dialer/campaigns")}
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl border border-slate-700/80 bg-[#0B1528] hover:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-300 transition cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleCreateCampaign}
            disabled={isSubmitting}
            className="px-6 py-2.5 rounded-xl bg-[#2F80ED] hover:bg-[#2563EB] active:scale-[0.99] text-xs sm:text-sm font-semibold text-white transition shadow-lg shadow-blue-500/20 flex items-center space-x-2 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Campaign…</span>
              </>
            ) : (
              <span>Create Campaign</span>
            )}
          </button>
        </div>

      </div>
      {/* Create Agent Group Modal */}
      <CreateAgentGroupModal
        isOpen={isCreateGroupModalOpen}
        onClose={() => setIsCreateGroupModalOpen(false)}
        availableAgents={agents}
        initialSelectedUserIds={selectedAgentIds}
        onGroupCreated={handleGroupCreated}
      />

      {/* Agent Group Details Modal (GET & PUT /api/v1/admin/agent-groups/{id}) */}
      <AgentGroupDetailsModal
        groupId={inspectGroupId}
        isOpen={isInspectModalOpen}
        onClose={() => {
          setIsInspectModalOpen(false);
          setInspectGroupId(null);
          setInspectModalInitialMode("view");
        }}
        onAssignGroup={handleAssignFromModal}
        onGroupUpdated={handleGroupUpdated}
        onGroupDeleted={handleGroupDeleted}
        isCurrentlyAssigned={selectedGroupId === inspectGroupId}
        availableAgents={agents}
        initialMode={inspectModalInitialMode}
      />
    </AppShell>
  );
}
