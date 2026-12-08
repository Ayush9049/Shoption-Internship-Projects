import { NextRequest, NextResponse } from "next/server";

export function GET(request: NextRequest) {
  const userAgent = request.headers.get("user-agent")?.toLowerCase() || "";

  const playStoreUrl = process.env.PLAY_STORE_URL;
  const appStoreUrl = process.env.APP_STORE_URL;

  if (!playStoreUrl || !appStoreUrl) {
    return new NextResponse("App download configuration is missing", {
      status: 500,
    });
  }

  if (userAgent.includes("android")) {
    return NextResponse.redirect(playStoreUrl);
  }

  if (
    userAgent.includes("iphone") ||
    userAgent.includes("ipad") ||
    userAgent.includes("ipod")
  ) {
    return NextResponse.redirect(appStoreUrl);
  }

  const forwardedHost = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  
  if (forwardedHost) {
    return NextResponse.redirect(`${forwardedProto}://${forwardedHost}/download/qr`);
  }

  const url = request.nextUrl.clone();
  url.pathname = "/download/qr";
  return NextResponse.redirect(url);
}
