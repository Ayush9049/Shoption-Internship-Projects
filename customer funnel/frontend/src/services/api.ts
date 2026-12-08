import type {
  AnalyticsOverview,
  EventListResponse,
  FunnelResponse,
  Project,
  ModularFunnelsResponse,
  EventItem,
} from "../types";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  import.meta.env.VITE_API_URL ??
  "";

export const API_KEY =
  import.meta.env.VITE_ANALYTICS_API_KEY ??
  import.meta.env.VITE_API_KEY ??
  "";

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  const method = options.method ?? "GET";

  const token =
    localStorage.getItem("token") ||
    sessionStorage.getItem("token");

  console.log("JWT Token:", token);

  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token
        ? {
            Authorization: `Bearer ${token}`,
          }
        : {}),
    },
  });

  const text = await response.text();

  console.log("API Response:", {
    url,
    method,
    status: response.status,
    statusText: response.statusText,
    body: text,
  });

  if (!response.ok) {
    throw new Error(
      `API Error: ${response.status} ${response.statusText} - ${text}`
    );
  }

  try {
    return JSON.parse(text) as T;
  } catch (parseError) {
    throw new Error(
      `Failed to parse JSON response from ${url}: ${parseError}`
    );
  }
}

export async function getProjects(): Promise<Project[]> {
  return request<Project[]>("/api/projects");
}

export async function getOverview(
  projectId: number,
  days: number = 30
): Promise<AnalyticsOverview> {
  return request<AnalyticsOverview>(
 `/api/analytics/overview?project_id=${projectId}&days=${days}`
  );
}

export async function getFunnel(
  projectId: number,
  days: number = 30
): Promise<FunnelResponse> {
  return request<FunnelResponse>(
    `/api/analytics/funnel?project_id=${projectId}&days=${days}`
  );
}

export async function getModularFunnels(
  projectId: number
): Promise<ModularFunnelsResponse> {
  return request<ModularFunnelsResponse>(
    `/api/analytics/modular-funnels?project_id=${projectId}`
  );
}

export async function getEvents(params: {
  projectId: number;
  days?: number;
  page?: number;
  pageSize?: number;
  eventName?: string;
  search?: string;
  userType?: string;
  status?: string;
}): Promise<EventListResponse> {
  const searchParams = new URLSearchParams();

  searchParams.set("project_id", String(params.projectId));
  searchParams.set("days", String(params.days ?? 30));
  searchParams.set("page", String(params.page ?? 1));
  searchParams.set("page_size", String(params.pageSize ?? 10));

  if (params.eventName) {
    searchParams.set("event_name", params.eventName);
  }
  if (params.search) {
    searchParams.set("search", params.search);
  }
  if (params.userType && params.userType !== "all") {
    searchParams.set("user_type", params.userType);
  }

  return request<EventListResponse>(
    `/api/events?${searchParams.toString()}`
  );
}

export async function trackEvent(payload: {
  user_id?: string | null;
  anonymous_id?: string | null;
  event_name: string;
  properties?: Record<string, unknown>;
}) {
  if (typeof window === "undefined") {
    throw new Error("trackEvent can only run in the browser");
  }

  if (!API_KEY) {
    throw new Error(
      "Missing analytics API key. Set VITE_ANALYTICS_API_KEY or VITE_API_KEY."
    );
  }

  const storedAnonymousId =
    window.localStorage.getItem("analytics_anonymous_id");

  const anonymousId =
    payload.anonymous_id ??
    storedAnonymousId ??
    `anon-${crypto.randomUUID()}`;

  if (!storedAnonymousId) {
    window.localStorage.setItem(
      "analytics_anonymous_id",
      anonymousId
    );
  }

  const eventName = payload.event_name.trim();

  const payloadWithKey = {
    api_key: API_KEY,
    user_id: payload.user_id ?? null,
    anonymous_id: anonymousId,
    event_name: eventName,
    properties: payload.properties ?? {},
  };

  try {
    const url = `${API_BASE_URL}/api/events/track`;

    console.log("Track event request:", {
      url,
      payload: payloadWithKey,
      apiKey: API_KEY,
    });

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payloadWithKey),
    });

    if (!response.ok) {
      throw new Error(
        `Tracking failed with status ${response.status}`
      );
    }

    return response.json();
  } catch (error) {
    console.error("Tracking event failed:", error);
    throw error;
  }
}

export interface SearchResultProduct {
  item_code: string;
  item_name: string;
  custom_image_1?: string;
  image?: string;
  price: number;
  item_group: string;
  brand?: string;
}

export async function searchProducts(query: string, projectId: number = 1): Promise<SearchResultProduct[]> {
  try {
    const url = `${API_BASE_URL}/api/products?q=${encodeURIComponent(query)}&project_id=${projectId}`;
    const response = await fetch(url);
    if (response.ok) {
      const json = await response.json();
      if (json?.message?.data?.data) {
        return json.message.data.data;
      }
    }
  } catch (e) {
    console.warn("searchProducts error:", e);
  }
  return [];
}

export async function getProductEvents(
  itemCode: string,
  itemName: string,
  projectId: number = 1
): Promise<EventItem[]> {
  try {
    const url = `${API_BASE_URL}/api/products/events?item_code=${encodeURIComponent(itemCode)}&item_name=${encodeURIComponent(itemName)}&project_id=${projectId}`;
    const response = await fetch(url);
    if (response.ok) {
      const json = await response.json();
      return json.data || [];
    }
  } catch (e) {
    console.warn("getProductEvents error:", e);
  }
  return [];
}

export interface ProductDetail {
  item_code: string;
  item_name: string;
  item_group: string;
  brand: string;
  stock_uom: string;
  moq: number;
  mrp: number;
  price: number;
  full_payment_amount: number;
  booking_payment_amount: number;
  cod_value: number;
  in_stock: boolean;
  stock_qty: number;
  image?: string;
  image_urls?: string[];
  video_url?: string;
  website_description?: string;
  specifications?: Array<{ title: string; value: string }>;
  features?: string[];
  warranty_details?: string;
  faqs?: Array<{ question: string; answer: string }>;
}

export async function getProductDetails(itemNameOrCode: string): Promise<{ status: boolean; message: string; data?: ProductDetail }> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/products/details`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ item_name: itemNameOrCode, item_code: itemNameOrCode }),
    });

    if (response.ok) {
      return await response.json();
    }
  } catch (e) {
    console.warn("Product details API fetch error, using fallback format", e);
  }

  // Demo ERP response matching specification
  const fallbackData: ProductDetail = {
    item_code: itemNameOrCode || "24529",
    item_name: itemNameOrCode || "GBRU Industrial Mini Tiller 7HP",
    item_group: "Agricultural Machinery",
    brand: "GBRU",
    stock_uom: "Nos",
    moq: 1,
    mrp: 35000,
    price: 28500,
    full_payment_amount: 27000,
    booking_payment_amount: 3000,
    cod_value: 28500,
    in_stock: true,
    stock_qty: 15,
    image: "/files/mini_tiller_7hp.png",
    image_urls: [
      "/files/mini_tiller_7hp_1.png",
      "/files/mini_tiller_7hp_2.png"
    ],
    video_url: "https://www.youtube.com/watch?v=example",
    website_description: "<p>Heavy duty 7HP petrol engine mini tiller designed for field cultivation and weed control.</p>",
    specifications: [
      { title: "Engine Power", value: "7 HP" },
      { title: "Fuel Type", value: "Petrol" },
      { title: "Working Width", value: "3 Feet" }
    ],
    features: [
      "Heavy-duty gear transmission",
      "Low fuel consumption",
      "Adjustable handlebars"
    ],
    warranty_details: "1 Year Manufacturer Warranty",
    faqs: [
      {
        question: "What fuel does this tiller use?",
        answer: "It runs on standard petrol."
      }
    ]
  };

  return {
    status: true,
    message: "Item details fetched successfully",
    data: fallbackData,
  };
}