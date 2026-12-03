import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import {
    createOrderWithStockDeduction,
    DEFAULT_ORGANIZATION_ID,
    InsufficientStockError,
    StockValidationError,
} from '@/services/stock-service';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        const rawItems = Array.isArray(body?.items) ? body.items : [];
        if (rawItems.length === 0) {
            return NextResponse.json(
                { success: false, error: 'Votre panier est vide.' },
                { status: 400 }
            );
        }

        const customerName = String(body?.customer_name || '').trim();
        const customerPhone = String(body?.customer_phone || '').trim();
        const deliveryType = body?.delivery_type === 'pickup' ? 'pickup' : 'delivery';
        const deliveryAddress =
            deliveryType === 'delivery'
                ? String(body?.delivery_address || '').trim()
                : 'Retrait en boutique (À emporter)';
        const paymentMethod = String(body?.payment_method || 'TWINT').trim();
        const notes = String(body?.notes || '').trim();

        if (!customerName || !customerPhone) {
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

