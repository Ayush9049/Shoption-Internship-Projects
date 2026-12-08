"use server";

export async function getWhatsappLinkAction() {
  const baseUrl = process.env.ERP_BASE_URL || "https://proderp.gbru.in";
  
  try {
    const res = await fetch(`${baseUrl}/api/method/shoption_api.erp_api.utility.get_shoption_setting`, {
      method: "GET",
      headers: {
        "X-API-KEY": process.env.SHOPTION_API_KEY || "",
        "X-API-SECRET": process.env.SHOPTION_API_SECRET || "",
      },
      next: { revalidate: 3600 }, // Cache the response for 1 hour
    });
    
    if (res.ok) {
      const data = await res.json();
      if (data?.message?.status && data?.message?.data?.whatapp_bot_enabled) {
        return data.message.data.whatsapp_bot_link;
      }
    }
  } catch (error) {
    console.error("Failed to fetch WhatsApp link", error);
  }
  
  return "https://wa.me/919114151617"; // fallback link
}
