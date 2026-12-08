/**
 * Edge & Node compatible HMAC-SHA256 session token utilities using Web Crypto API.
 * Used both in `src/middleware.ts` (Edge Runtime) and in server auth actions (Node Runtime).
 */

export const SESSION_COOKIE_NAME = 'admin_session';
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionTokenPayload {
    sid: string;
    uid: string;
    orgId: string;
    role: string;
    exp: number; // Unix timestamp in milliseconds
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

let warnedFallbackSecret = false;

function getRawSecretMaterial(): string {
    const explicit = process.env.SESSION_SECRET?.trim();
    if (explicit && explicit.length >= 16) {
        return explicit;
    }

    if (!warnedFallbackSecret && process.env.NODE_ENV === 'production') {
        warnedFallbackSecret = true;
        console.warn(
            '[SECURITY WARNING] SESSION_SECRET is not set. Falling back to a derived secret from DATABASE_URL. Configure SESSION_SECRET (min 32 random chars) in your production environment.'
        );
    }

    const dbFallback = process.env.DATABASE_URL?.trim();
    if (dbFallback) {
        return `delivery-session-key::${dbFallback}`;
    }

    if (process.env.NODE_ENV === 'production') {
        throw new Error(
            '[SECURITY CRITICAL] SESSION_SECRET must be configured in production environment.'
        );
    }

    return 'delivery-dev-fallback-session-secret-change-in-production';
}

function bytesToBase64Url(bytes: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
    try {
        const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
        const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
        const binary = atob(normalized + padding);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes;
    } catch {
        return null;
    }
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
        diff |= a[i] ^ b[i];
    }
    return diff === 0;
}

async function getHmacKey(): Promise<CryptoKey> {
    const rawKeyBytes = await crypto.subtle.digest(
        'SHA-256',
        encoder.encode(getRawSecretMaterial())
    );
    return crypto.subtle.importKey(
        'raw',
        rawKeyBytes,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign', 'verify']
    );
}

export async function signSessionToken(payload: SessionTokenPayload): Promise<string> {
    const payloadB64 = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
    const key = await getHmacKey();
    const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
    const sigB64 = bytesToBase64Url(new Uint8Array(sigBuffer));
    return `${payloadB64}.${sigB64}`;
}

export async function verifySignedSessionToken(token: string | undefined): Promise<SessionTokenPayload | null> {
    if (!token || typeof token !== 'string') return null;

    const dotIndex = token.indexOf('.');
    if (dotIndex <= 0 || dotIndex !== token.lastIndexOf('.')) {
        return null;
    }

    const payloadB64 = token.slice(0, dotIndex);
    const sigB64 = token.slice(dotIndex + 1);
    if (!payloadB64 || !sigB64) return null;

    const providedSig = base64UrlToBytes(sigB64);
    if (!providedSig) return null;

    try {
        const key = await getHmacKey();
        const expectedSigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
        const expectedSig = new Uint8Array(expectedSigBuf);

        if (!constantTimeEqual(providedSig, expectedSig)) {
            return null;
        }

        const payloadBytes = base64UrlToBytes(payloadB64);
        if (!payloadBytes) return null;

        const parsed = JSON.parse(decoder.decode(payloadBytes)) as Partial<SessionTokenPayload>;
        if (
            typeof parsed.sid !== 'string' ||
            typeof parsed.uid !== 'string' ||
            typeof parsed.orgId !== 'string' ||
            typeof parsed.role !== 'string' ||
            typeof parsed.exp !== 'number'
        ) {
            return null;
        }

        if (parsed.exp <= Date.now()) {
            return null;
        }

        return parsed as SessionTokenPayload;
    } catch {
        return null;
    }
}

export async function hashSessionToken(token: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(token));
    return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}

