import { NextRequest, NextResponse } from "next/server";
import { MOCK_USER_PLAN_ASSIGNMENTS } from "@/types/userPlanAssignment";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || searchParams.get("q") || "";
  const role = searchParams.get("role") || "";
  const planIdStr = searchParams.get("plan_id");
  const page = parseInt(searchParams.get("page") || "1", 10);
  const pageSize = parseInt(searchParams.get("page_size") || searchParams.get("per_page") || "10", 10);

  const authHeader = req.headers.get("Authorization") || "";

  // Forward query parameters to FastAPI backend
  const backendBaseUrls = [
    process.env.NEXT_PUBLIC_API_BASE_URL,
    process.env.NEXT_PUBLIC_API_URL,
    "http://127.0.0.1:8000",
    "http://localhost:8000",
  ].filter(Boolean) as string[];

  const forwardParams = new URLSearchParams();
  if (search) forwardParams.set("search", search);
  if (role && role !== "All" && role !== "All Roles") forwardParams.set("role", role);
  if (planIdStr !== null) forwardParams.set("plan_id", planIdStr);
  forwardParams.set("page", String(page));
  forwardParams.set("page_size", String(pageSize));
  const queryString = forwardParams.toString() ? `?${forwardParams.toString()}` : "";

  for (const base of backendBaseUrls) {
    const cleanBase = base.replace(/\/+$/, "");
    const candidateUrls = [
      `${cleanBase}/admin/users/plan-assignments${queryString}`,
      `${cleanBase}/users/plan-assignments${queryString}`,
    ];

    for (const url of candidateUrls) {
      try {
        const headers: Record<string, string> = {
          "Accept": "application/json",
        };
        if (authHeader) headers["Authorization"] = authHeader;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3000);

        const res = await fetch(url, {
          headers,
          signal: controller.signal,
          cache: "no-store",
        });
        clearTimeout(timeout);

        if (res.ok) {
          const liveData = await res.json();
          return NextResponse.json(liveData);
        }
      } catch {
        // Continue to fallback
      }
    }
  }

  // Fallback to filtered mock response
  let usersList = [...MOCK_USER_PLAN_ASSIGNMENTS.users];

  if (search.trim()) {
    const q = search.toLowerCase().trim();
    usersList = usersList.filter(
      (u) =>
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.designation_title && u.designation_title.toLowerCase().includes(q)) ||
        u.role.toLowerCase().includes(q)
    );
  }

  if (role && role !== "All" && role !== "All Roles") {
    const r = role.toLowerCase().trim();
    usersList = usersList.filter(
      (u) =>
        (u.designation_title && u.designation_title.toLowerCase() === r) ||
        u.role.toLowerCase() === r
    );
  }

  if (planIdStr !== null) {
    const targetPlanId = parseInt(planIdStr, 10);
    if (targetPlanId === 0) {
      usersList = usersList.filter((u) => u.assigned_plans.length === 0);
    } else {
      usersList = usersList.filter((u) =>
        u.assigned_plans.some((p) => p.plan_id === targetPlanId)
      );
    }
  }

  const total = usersList.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startIndex = (page - 1) * pageSize;
  const paginatedUsers = usersList.slice(startIndex, startIndex + pageSize);

  return NextResponse.json({
    total_users: MOCK_USER_PLAN_ASSIGNMENTS.total_users,
    total,
    page,
    page_size: pageSize,
    total_pages: totalPages,
    users: paginatedUsers,
  });
}
