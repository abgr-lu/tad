// src/lib/unsubscribeToken.js
import crypto from "crypto";

function getSecret() {
  const secret = process.env.UNSUBSCRIBE_SECRET || process.env.CRON_SECRET;
  if (!secret) {
    throw new Error("Missing UNSUBSCRIBE_SECRET in environment variables.");
  }
  return secret;
}

export function createUnsubscribeToken(userId) {
  const payload = String(userId);
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");
  return `${Buffer.from(payload, "utf8").toString("base64url")}.${sig}`;
}

export function verifyUnsubscribeToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return null;
  }
  const [encodedId, sig] = token.split(".");
  if (!encodedId || !sig) return null;

  try {
    const userId = Buffer.from(encodedId, "base64url").toString("utf8");
    const expectedSig = crypto
      .createHmac("sha256", getSecret())
      .update(userId)
      .digest("hex");

    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    return userId;
  } catch {
    return null;
  }
}