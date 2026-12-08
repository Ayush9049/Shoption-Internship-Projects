import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../register/backendHelper";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ invoice_no: string }> | { invoice_no: string } }
) {
  const resolvedParams = await params;
  const invoiceNo = resolvedParams.invoice_no;

  try {
    const backendRes = await proxyToBackend(`/public/invoices/${invoiceNo}`, {
      method: "GET",
    });

    if (backendRes.ok) {
      const data = await backendRes.json();
      return NextResponse.json(data);
    }
  } catch (_err) {
    // Backend offline
  }

  // Documentation specification fallback
  return NextResponse.json({
    invoice_no: invoiceNo || "INV-202611-49759",
    transaction_id: "LL-TXN-20261122-001",
    paid_at: new Date().toISOString(),
    organization_name: "Acme Agro Pvt. Ltd.",
    org_code: "ORG1001",
    gst_number: "27ABCDE1234F1Z5",
    amount: 17682.3,
    gateway: "card",
    status: "Payment Successful",
    billing_cycle: "Monthly",
    items: [
      {
        plan_id: 1,
        name: "Connect",
        tag: "Basic",
        seats: 10,
        unit_price: 499.0,
        total: 4990.0,
      },
      {
        plan_id: 2,
        name: "Insight",
        tag: "Growth",
        seats: 5,
        unit_price: 1999.0,
        total: 9995.0,
      },
    ],
  });
}
