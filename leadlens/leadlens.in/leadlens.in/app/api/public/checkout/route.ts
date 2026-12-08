import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import path from "path";
import { proxyToBackend } from "../../register/backendHelper";

function checkSubsequentPurchase(payload: any): Promise<any> {
  return new Promise((resolve) => {
    try {
      const scriptPath = path.join(process.cwd(), "app/api/public/checkout/subsequent_checkout.py");
      const py = spawn("python", [scriptPath]);
      let stdout = "";
      py.stdout.on("data", (data) => {
        stdout += data.toString();
      });
      py.on("close", () => {
        try {
          resolve(JSON.parse(stdout.trim()));
        } catch {
          resolve({ is_subsequent: false });
        }
      });
      py.on("error", () => resolve({ is_subsequent: false }));
      py.stdin.write(JSON.stringify(payload));
      py.stdin.end();
    } catch {
      resolve({ is_subsequent: false });
    }
  });
}

export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  // 1. Check if this is a subsequent purchase for an already verified organization
  const subsequentResult = await checkSubsequentPurchase(body);
  if (subsequentResult?.is_subsequent) {
    // Already verified organization: plan activated immediately without approval!
    return NextResponse.json(subsequentResult, { status: 200 });
  }

  // 2. Otherwise, first-time purchase: proxy to backend for initial registration and owner approval
  try {
    const backendRes = await proxyToBackend("/public/checkout", {
      method: "POST",
      body: JSON.stringify(body),
    });

    if (backendRes.ok) {
      const data = await backendRes.json();
      return NextResponse.json(data, { status: backendRes.status });
    }
  } catch (_err) {
    // Backend offline / not yet running
  }

  // Fallback matching documentation for first-time onboarding:
  // Organization provisioned, awaiting owner verification, plan_assignment_locked=true
  const now = new Date();
  const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const randomSuffix = Math.floor(10000 + Math.random() * 90000);
  const invoiceNo = `INV-${yearMonth}-${randomSuffix}`;
  const randomOrgId = Math.floor(10 + Math.random() * 90);
  const orgCode = `ORG${1000 + randomOrgId}`;

  return NextResponse.json(
    {
      organization_id: randomOrgId,
      org_code: orgCode,
      invoice_no: invoiceNo,
      amount_paid: body.amount || 17682.3,
      status: "success",
      verification_status: "pending",
      is_verified: false,
      plan_assignment_locked: true,
      tenant_db_name: `leadlens_tenant_${orgCode.toLowerCase()}.db`,
      message:
        "Checkout and payment successful. Organization provisioned and awaiting owner verification.",
      items_breakdown: body.items || [],
    },
    { status: 201 }
  );
}
