import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../register/backendHelper";

export const FIXED_GST_RATES = [
  { id: 1, title: "Non-GST", gst_treatment: "Non-GST", company: "LeadLens", value: 0.0, is_enabled: true },
  { id: 2, title: "Exempted", gst_treatment: "Exempted", company: "LeadLens", value: 0.0, is_enabled: true },
  { id: 3, title: "Nil-Rated", gst_treatment: "Nil-Rated", company: "LeadLens", value: 0.0, is_enabled: true },
  { id: 4, title: "GST 5%", gst_treatment: "Taxable", company: "LeadLens", value: 5.0, is_enabled: true },
  { id: 5, title: "GST 12%", gst_treatment: "Taxable", company: "LeadLens", value: 12.0, is_enabled: true },
  { id: 6, title: "GST 18%", gst_treatment: "Taxable", company: "LeadLens", value: 18.0, is_enabled: true },
  { id: 7, title: "GST 28%", gst_treatment: "Taxable", company: "LeadLens", value: 28.0, is_enabled: true },
];

export async function GET(req: NextRequest) {
  try {
    const backendRes = await proxyToBackend("/public/gst-rates", {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    });

    if (backendRes.ok) {
      const data = await backendRes.json();
      return NextResponse.json(data);
    }
  } catch (_err) {
    // Backend offline / not yet running
  }

  return NextResponse.json(FIXED_GST_RATES);
}
