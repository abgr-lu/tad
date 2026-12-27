// src/app/api/unsubscribe/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyUnsubscribeToken } from "@/lib/unsubscribeToken";

export const dynamic = "force-dynamic";

function renderPage({ title, message, isError = false }) {
  return new NextResponse(
    `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} | Ourios Analytics</title>
</head>
<body style="margin:0;padding:24px;background:#07162C;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;box-sizing:border-box;">
  <div style="max-width:460px;width:100%;background:#0c213f;border:1px solid ${isError ? "#ef4444" : "#fbbf24"};border-radius:16px;padding:32px;text-align:center;box-shadow:0 20px 40px rgba(0,0,0,0.4);">
    <div style="font-size:18px;font-weight:900;letter-spacing:0.08em;color:#ffffff;text-transform:uppercase;margin-bottom:20px;">
      OURIOS <span style="color:#fbbf24;">ANALYTICS</span>
    </div>
    <h1 style="margin:0 0 12px 0;font-size:22px;color:#ffffff;">${title}</h1>
    <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#cbd5e1;">${message}</p>
    <a href="https://ouriosanalytics.com" style="display:inline-block;padding:12px 24px;background:#fbbf24;color:#07162C;font-weight:800;font-size:13px;text-decoration:none;border-radius:8px;text-transform:uppercase;letter-spacing:0.06em;">
      Return to Ourios Analytics
    </a>
  </div>
</body>
</html>`,
    {
      status: isError ? 400 : 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    }
  );
}

async function processUnsubscribe(request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");
  const userId = verifyUnsubscribeToken(token);

  if (!userId) {
    return {
      ok: false,
      response: renderPage({
        title: "Invalid Link",
        message: "This unsubscribe link is invalid or corrupted. If you want to stop receiving tutorial emails, please contact info@ouriosanalytics.com.",
        isError: true,
      }),
    };
  }

  await query(
    `UPDATE users SET marketing_opt_out = TRUE WHERE id::text = $1`,
    [userId]
  );

  return {
    ok: true,
    response: renderPage({
      title: "You've Been Unsubscribed",
      message: "You will no longer receive onboarding or video tutorial emails from Ourios Analytics. You will still receive essential account emails (like password resets or billing receipts).",
    }),
  };
}

export async function GET(request) {
  try {
    const result = await processUnsubscribe(request);
    return result.response;
  } catch (err) {
    console.error("Error in GET /api/unsubscribe:", err);
    return renderPage({
      title: "Something Went Wrong",
      message: "We could not process your request right now. Please try again later.",
      isError: true,
    });
  }
}

export async function POST(request) {
  try {
    const result = await processUnsubscribe(request);
    if (!result.ok) {
      return NextResponse.json({ error: "Invalid token" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, unsubscribed: true });
  } catch (err) {
    console.error("Error in POST /api/unsubscribe:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}