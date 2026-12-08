import crypto from 'crypto';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;
const SALT_BYTES = 16;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: string): string {
    return raw.trim().toLowerCase();
}

export function validateEmail(email: string): string | null {
    const normalized = normalizeEmail(email);
    if (!normalized || normalized.length > 255 || !EMAIL_REGEX.test(normalized)) {
        return 'Adresse e-mail invalide.';
    }
    return null;
}

export function validatePasswordStrength(password: string): string | null {
    if (!password || password.length < 8) {
        return 'Le mot de passe doit contenir au moins 8 caractères.';
    }
    if (password.length > 128) {
        return 'Le mot de passe ne peut pas dépasser 128 caractères.';
    }
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumber = /\d/.test(password);
    if (!hasLetter || !hasNumber) {
        return 'Le mot de passe doit contenir au moins une lettre et un chiffre.';
    }
    return null;
}

export function hashPassword(password: string): string {
    const salt = crypto.randomBytes(SALT_BYTES).toString('hex');
    const derived = crypto
        .scryptSync(password, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P })
        .toString('hex');
    return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
    if (!password || !storedHash) return false;

    const parts = storedHash.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') {
        return false;
    }

    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4];
    const expectedHex = parts[5];

    if (
        !Number.isInteger(N) ||
        !Number.isInteger(r) ||
        !Number.isInteger(p) ||
        !salt ||
        !expectedHex
    ) {
        return false;
    }

    try {
        const expectedBuf = Buffer.from(expectedHex, 'hex');
        const derivedBuf = crypto.scryptSync(password, salt, expectedBuf.length, { N, r, p });
        if (derivedBuf.length !== expectedBuf.length) {
            return false;
        }
        return crypto.timingSafeEqual(derivedBuf, expectedBuf);
    } catch {
        return false;
    }
}

