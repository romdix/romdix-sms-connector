import crypto from 'node:crypto';

// HighLevel signs Conversation Provider delivery webhooks with Ed25519.
// Public key rotation: new key effective Dec 21, 2026; keep previous key during transition.
const NEW_GHL_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAzhX2Zu2n99HuGVhwjXS13e9gkypdaI/p6YN8XLpFLOY=
-----END PUBLIC KEY-----`;

const PREVIOUS_GHL_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAi2HR1srL4o18O8BRa7gVJY7G7bupbN3H9AwJrHCDiOg=
-----END PUBLIC KEY-----`;

function normalizePem(raw: string): string {
  // Environment variables usually cannot hold real newlines.
  return raw.includes('\\n') ? raw.replace(/\\n/g, '\n') : raw;
}

export function ghlWebhookPublicKeys(): string[] {
  const configured = process.env.GHL_WEBHOOK_PUBLIC_KEY;
  if (configured && configured.trim()) {
    return [normalizePem(configured.trim())];
  }
  return [NEW_GHL_PUBLIC_KEY, PREVIOUS_GHL_PUBLIC_KEY];
}

export function ghlWebhookPublicKey(): string {
  return ghlWebhookPublicKeys()[0];
}

/**
 * Verifies the X-GHL-Signature header against the raw request body.
 * Must be called with the exact bytes received (before JSON parsing).
 */
export function verifyGhlSignature(
  rawBody: Buffer | string | undefined,
  signature: string | string[] | undefined
): boolean {
  if (!rawBody) return false;
  if (!signature || Array.isArray(signature) || signature === 'N/A') return false;

  try {
    const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
    const signatureBuffer = Buffer.from(signature, 'base64');
    return ghlWebhookPublicKeys().some((key) => {
      try {
        return crypto.verify(null, payload, key, signatureBuffer);
      } catch {
        return false;
      }
    });
  } catch (error) {
    console.error('[Webhook] Signature verification failed:', (error as Error).message);
    return false;
  }
}
