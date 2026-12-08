import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const audioUrl = searchParams.get("url");

    if (!audioUrl) {
      return NextResponse.json(
        { detail: "Missing audio URL parameter" },
        { status: 400 }
      );
    }

    // Forward range header if present from the browser
    const rangeHeader = req.headers.get("range");

    const upstreamHeaders: Record<string, string> = {
      // Azure Blob Storage version that enables standard HTTP 206 Partial Content / byte ranges
      "x-ms-version": "2020-10-02",
    };
    if (rangeHeader) {
      upstreamHeaders["Range"] = rangeHeader;
    }

    const audioRes = await fetch(audioUrl, {
      headers: upstreamHeaders,
    });

    if (!audioRes.ok || !audioRes.body) {
      return NextResponse.json(
        { detail: `Failed to fetch audio stream: ${audioRes.statusText}` },
        { status: audioRes.status || 502 }
      );
    }

    const responseHeaders = new Headers();
    responseHeaders.set("Content-Type", audioRes.headers.get("content-type") || "audio/mpeg");
    responseHeaders.set("Accept-Ranges", "bytes");

    const contentRange = audioRes.headers.get("content-range");
    if (contentRange) {
      responseHeaders.set("Content-Range", contentRange);
    }

    const contentLength = audioRes.headers.get("content-length");
    if (contentLength) {
      responseHeaders.set("Content-Length", contentLength);
    }

    // Cache to allow smooth seeking and replay
    responseHeaders.set("Cache-Control", "public, max-age=86400, stale-while-revalidate=86400");

    return new Response(audioRes.body, {
      status: audioRes.status,
      headers: responseHeaders,
    });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Failed to stream recording" },
      { status: 500 }
    );
  }
}
