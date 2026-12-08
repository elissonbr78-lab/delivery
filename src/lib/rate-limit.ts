/**
 * Lightweight in-memory sliding-window rate limiter for single-instance Node deployments (EasyPanel/Docker).
 * Prevents brute-force credential stuffing on /login and automated order spam on POST /api/orders.
 */

interface RateLimitBucket {
    timestamps: number[];
    blockedUntil?: number;
}

const globalForRateLimit = global as unknown as {
    __deliveryRateLimitStore?: Map<string, RateLimitBucket>;
};

const store: Map<string, RateLimitBucket> =
    globalForRateLimit.__deliveryRateLimitStore || new Map<string, RateLimitBucket>();

if (!globalForRateLimit.__deliveryRateLimitStore) {
    globalForRateLimit.__deliveryRateLimitStore = store;
}

const MAX_STORE_ENTRIES = 5000;

function pruneStore(now: number, maxWindowMs: number) {
    if (store.size < MAX_STORE_ENTRIES) return;
    for (const [key, bucket] of store.entries()) {
        const latest = bucket.timestamps[bucket.timestamps.length - 1] ?? 0;
        const isExpiredBlock = !bucket.blockedUntil || bucket.blockedUntil <= now;
        if (isExpiredBlock && now - latest > maxWindowMs) {
            store.delete(key);
        }
    }
}

export interface RateLimitResult {
    allowed: boolean;
    retryAfterSeconds: number;
    remaining: number;
}

export function checkRateLimit(
    key: string,
    options: { maxAttempts: number; windowMs: number; blockMs?: number }
): RateLimitResult {
    const now = Date.now();
    pruneStore(now, options.windowMs);

    const bucket = store.get(key) || { timestamps: [] };

    if (bucket.blockedUntil && bucket.blockedUntil > now) {
        return {
            allowed: false,
            retryAfterSeconds: Math.max(1, Math.ceil((bucket.blockedUntil - now) / 1000)),
            remaining: 0,
        };
    }

    const windowStart = now - options.windowMs;
    bucket.timestamps = bucket.timestamps.filter((ts) => ts > windowStart);

    if (bucket.timestamps.length >= options.maxAttempts) {
        const blockDuration = options.blockMs ?? options.windowMs;
        bucket.blockedUntil = now + blockDuration;
        store.set(key, bucket);
        return {
            allowed: false,
            retryAfterSeconds: Math.max(1, Math.ceil(blockDuration / 1000)),
            remaining: 0,
        };
    }

    bucket.timestamps.push(now);
    bucket.blockedUntil = undefined;
    store.set(key, bucket);

    return {
        allowed: true,
        retryAfterSeconds: 0,
        remaining: Math.max(0, options.maxAttempts - bucket.timestamps.length),
    };
}

export function resetRateLimit(key: string): void {
    store.delete(key);
}

/**
 * Extracts best-effort client IP behind Traefik / EasyPanel reverse proxy.
 */
export function extractClientIp(headersList: { get(name: string): string | null }): string {
    const forwardedFor = headersList.get('x-forwarded-for');
    if (forwardedFor) {
        const first = forwardedFor.split(',')[0]?.trim();
        if (first) return first.slice(0, 64);
    }
    const realIp = headersList.get('x-real-ip')?.trim();
    if (realIp) return realIp.slice(0, 64);
    return 'unknown';
}
