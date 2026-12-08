import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const audioUrl = searchParams.get("url");
    let rawFilename = searchParams.get("filename") || "call_recording.mp3";
    // Ensure filename ends with .mp3
    if (rawFilename.toLowerCase().endsWith(".mp4") || rawFilename.toLowerCase().endsWith(".m4a")) {
      rawFilename = rawFilename.replace(/\.(mp4|m4a)$/i, ".mp3");
    } else if (!rawFilename.toLowerCase().endsWith(".mp3")) {
      rawFilename = `${rawFilename}.mp3`;
    }
    const filename = rawFilename.replace(/[^a-zA-Z0-9_\-\.]/g, "_");

    if (!audioUrl) {
      return NextResponse.json(
        { detail: "Missing audio URL parameter" },
        { status: 400 }
      );
    }

    // Server-side fetch to bypass browser cross-origin CORS limitations
    const audioRes = await fetch(audioUrl);
    if (!audioRes.ok || !audioRes.body) {
      return NextResponse.json(
        { detail: `Failed to fetch audio source: ${audioRes.statusText}` },
        { status: audioRes.status || 502 }
      );
    }

    return new Response(audioRes.body, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Failed to download recording" },
      { status: 500 }
    );
  }
}
