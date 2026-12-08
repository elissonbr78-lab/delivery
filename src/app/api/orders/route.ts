import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { checkRateLimit, extractClientIp } from '@/lib/rate-limit';
import {
    createOrderWithStockDeduction,
    DEFAULT_ORGANIZATION_ID,
    InsufficientStockError,
    StockValidationError,
} from '@/services/stock-service';

export const dynamic = 'force-dynamic';

const ORDER_RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const ORDER_RATE_MAX = 15;
const MAX_CART_ITEMS = 50;
const ALLOWED_PAYMENT_METHODS = new Set(['TWINT', 'Carte', 'Carte Bancaire', 'Espèces', 'Cash']);

export async function POST(req: NextRequest) {
    try {
        const clientIp = extractClientIp(req.headers);
        const rateCheck = checkRateLimit(`orders:post:${clientIp}`, {
            maxAttempts: ORDER_RATE_MAX,
            windowMs: ORDER_RATE_WINDOW_MS,
        });
        if (!rateCheck.allowed) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Trop de commandes envoyées en peu de temps. Veuillez patienter quelques minutes.',
                },
                {
                    status: 429,
                    headers: { 'Retry-After': String(rateCheck.retryAfterSeconds) },
                }
            );
        }

        const body = await req.json();

        const rawItems = Array.isArray(body?.items) ? body.items : [];
        if (rawItems.length === 0) {
            return NextResponse.json(
                { success: false, error: 'Votre panier est vide.' },
                { status: 400 }
            );
        }
        if (rawItems.length > MAX_CART_ITEMS) {
            return NextResponse.json(
                { success: false, error: 'Trop d’articles différents dans la commande.' },
                { status: 400 }
            );
        }

        const customerName = String(body?.customer_name || '').trim().slice(0, 120);
        const customerPhone = String(body?.customer_phone || '').trim().slice(0, 40);
        const deliveryType = body?.delivery_type === 'pickup' ? 'pickup' : 'delivery';
        const deliveryAddress =
            deliveryType === 'delivery'
                ? String(body?.delivery_address || '').trim().slice(0, 300)
                : 'Retrait en boutique (À emporter)';
        const rawPaymentMethod = String(body?.payment_method || 'TWINT').trim().slice(0, 40);
        const paymentMethod = ALLOWED_PAYMENT_METHODS.has(rawPaymentMethod)
            ? rawPaymentMethod
            : 'TWINT';
        const notes = String(body?.notes || '').trim().slice(0, 500);

        if (customerName.length < 2 || customerPhone.length < 6) {
            return NextResponse.json(
                { success: false, error: 'Nom et téléphone du client sont obligatoires.' },
                { status: 400 }
            );
        }

        if (deliveryType === 'delivery' && !deliveryAddress) {
            return NextResponse.json(
                { success: false, error: "L'adresse de livraison est obligatoire." },
                { status: 400 }
            );
        }

        const result = await createOrderWithStockDeduction({
            organizationId: DEFAULT_ORGANIZATION_ID,
            items: rawItems.map((i: { id: string; quantity: number }) => ({
                id: i.id,
                quantity: Number(i.quantity),
            })),
            customer: {
                name: customerName,
                phone: customerPhone,
                address: deliveryAddress,
                deliveryType,
                paymentMethod,
                notes,
            },
            performedBy: 'customer_checkout',
        });

        revalidatePath('/');
        revalidatePath('/admin');
        revalidatePath('/admin/orders');
        revalidatePath('/admin/kitchen');
        revalidatePath('/admin/stock');
        revalidatePath('/admin/products');
        revalidatePath('/admin/finance');

        return NextResponse.json(
            {
                success: true,
                orderId: result.orderId,
                total: result.total,
                items: result.items,
            },
            { status: 201 }
        );
    } catch (error: unknown) {
        if (error instanceof InsufficientStockError) {
            return NextResponse.json(
                {
                    success: false,
                    code: error.code,
                    error: error.message,
                    conflicts: error.conflicts,
                },
                { status: 409 }
            );
        }

        if (error instanceof StockValidationError) {
            return NextResponse.json(
                {
                    success: false,
                    code: error.code,
                    error: error.message,
                },
                { status: 400 }
            );
        }

        console.error('[POST /api/orders] Unexpected error:', error);
        return NextResponse.json(
            {
                success: false,
                error: "Une erreur interne est survenue lors de l'enregistrement de la commande.",
            },
            { status: 500 }
        );
    }
}

