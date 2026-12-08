import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function POST(req: NextRequest) {
  try {
    const { image } = await req.json();
    if (!image || typeof image !== "string") {
      return NextResponse.json({ error: "No image data provided" }, { status: 400 });
    }

    const base64Data = image.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Data, "base64");

    const targetPath = path.join(
      process.cwd(),
      "public",
      "figma_assets",
      "section6_interactions_timeline.png"
    );

    fs.writeFileSync(targetPath, buffer);

    return NextResponse.json({ success: true, size: buffer.length });
  } catch (err: any) {
    console.error("[save-last-frame] Error writing image:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

