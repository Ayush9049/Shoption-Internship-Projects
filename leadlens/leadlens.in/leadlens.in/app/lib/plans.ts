import React from "react";
import {
  Phone,
  MessageSquare,
  Sparkles,
  Calendar,
  Layers,
  Cpu,
  Zap,
  CheckCircle,
} from "lucide-react";

export interface FeatureDetail {
  key: string;
  description: string;
}

export interface PublicPlan {
  id: number;
  name: string;
  tag?: string | null;
  short_description?: string | null;
  icon?: string | null;
  status: string;
  display_order: number;
  currency: string;
  monthly_price: number;
  yearly_price: number;
  yearly_savings_percent: number;
  features: string[];
  feature_details: FeatureDetail[];
  pricing: {
    monthly: number;
    yearly: number;
  };
}

export const DEFAULT_PUBLIC_PLANS: PublicPlan[] = [
  {
    id: 1,
    name: "Connect",
    tag: "Basic",
    short_description: "Outbound & inbound calling with a powerful dialer.",
    icon: "phone",
    status: "published",
    display_order: 1,
    currency: "INR",
    monthly_price: 499.0,
    yearly_price: 4990.0,
    yearly_savings_percent: 17,
    features: [
      "auto_manual_dialer",
      "inbound_outbound_calling",
      "call_recording",
      "call_disposition_notes",
    ],
    feature_details: [
      { key: "auto_manual_dialer", description: "Auto & Manual Dialer" },
      { key: "inbound_outbound_calling", description: "Inbound & Outbound Calling" },
      { key: "call_recording", description: "Call Recording & Playback" },
      { key: "call_disposition_notes", description: "Call Disposition & Notes" },
    ],
    pricing: { monthly: 499.0, yearly: 4990.0 },
  },
  {
    id: 2,
    name: "Insight",
    tag: "Growth",
    short_description: "Call analytics, reporting and team performance insights.",
    icon: "message",
    status: "published",
    display_order: 2,
    currency: "INR",
    monthly_price: 799.0,
    yearly_price: 7990.0,
    yearly_savings_percent: 17,
    features: [
      "call_sync",
      "admin_dashboard",
      "call_recording",
      "auto_dialer",
      "call_analytics",
      "team_campaign_performance",
    ],
    feature_details: [
      { key: "call_sync", description: "SIM Call Log Synchronisation" },
      { key: "admin_dashboard", description: "Admin Portal & Live Monitor" },
      { key: "call_recording", description: "Call Recording & Playback" },
      { key: "auto_dialer", description: "Automated Dialer Engine" },
      { key: "call_analytics", description: "Call Analytics & Insights" },
      { key: "team_campaign_performance", description: "Team & Campaign Performance" },
    ],
    pricing: { monthly: 799.0, yearly: 7990.0 },
  },
  {
    id: 3,
    name: "Intelligence",
    tag: "Most Popular",
    short_description: "AI-powered call intelligence, sentiment analysis and advanced summaries.",
    icon: "sparkles",
    status: "published",
    display_order: 3,
    currency: "INR",
    monthly_price: 1299.0,
    yearly_price: 12990.0,
    yearly_savings_percent: 17,
    features: [
      "call_sync",
      "admin_dashboard",
      "call_recording",
      "auto_dialer",
      "sentiment_analysis",
      "ai_sales_insights",
      "conversation_intelligence",
    ],
    feature_details: [
      { key: "call_sync", description: "SIM Call Log Synchronisation" },
      { key: "admin_dashboard", description: "Admin Portal & Live Monitor" },
      { key: "call_recording", description: "Call Recording & Playback" },
      { key: "auto_dialer", description: "Automated Dialer Engine" },
      { key: "sentiment_analysis", description: "AI Sentiment Analysis" },
      { key: "ai_sales_insights", description: "AI Sales Performance Insights" },
      { key: "conversation_intelligence", description: "Conversation Intelligence" },
    ],
    pricing: { monthly: 1299.0, yearly: 12990.0 },
  },
  {
    id: 4,
    name: "WhatsApp",
    tag: "Usage Based",
    short_description: "Official WhatsApp Business API messaging and broadcast campaigns.",
    icon: "whatsapp",
    status: "published",
    display_order: 4,
    currency: "INR",
    monthly_price: 299.0,
    yearly_price: 2990.0,
    yearly_savings_percent: 17,
    features: [
      "official_whatsapp_api",
      "broadcast_campaigns",
      "template_messaging",
    ],
    feature_details: [
      { key: "official_whatsapp_api", description: "Official WhatsApp Business API" },
      { key: "broadcast_campaigns", description: "Broadcast & Bulk Campaigns" },
      { key: "template_messaging", description: "Template Messages & Automated Replies" },
    ],
    pricing: { monthly: 299.0, yearly: 2990.0 },
  },
];

export function getPlanIconComponent(
  iconName?: string | null
): React.ComponentType<{ className?: string; size?: number | string; strokeWidth?: number }> {
  switch ((iconName || "").toLowerCase()) {
    case "phone":
    case "connect":
      return Phone;
    case "message":
    case "chat":
      return MessageSquare;
    case "sparkles":
    case "ai":
    case "intelligence":
      return Sparkles;
    case "calendar":
      return Calendar;
    case "cpu":
      return Cpu;
    case "zap":
      return Zap;
    case "layers":
      return Layers;
    case "whatsapp":
      return function WhatsAppSvgIcon({
        className = "",
        size = 20,
      }: {
        className?: string;
        size?: number | string;
      }) {
        return React.createElement(
          "svg",
          {
            viewBox: "0 0 24 24",
            fill: "currentColor",
            width: size,
            height: size,
            className,
          },
          React.createElement("path", {
            d: "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.82 11.82 0 00-3.48-8.413z",
          })
        );
      };
    default:
      return CheckCircle;
  }
}

export async function fetchPublicPlans(): Promise<PublicPlan[]> {
  try {
    const res = await fetch("/api/public/plans", {
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
    }
  } catch (err) {
    console.warn("fetchPublicPlans client fetch failed, using fallback plans:", err);
  }
  return DEFAULT_PUBLIC_PLANS;
}
