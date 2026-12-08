import { NextRequest, NextResponse } from 'next/server';
import { productService } from '@/services/product-service';
import { getCurrentAdminSession } from '@/app/admin/auth';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PUT(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await getCurrentAdminSession();
        if (!session) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        if (session.role !== 'admin' && session.role !== 'manager') {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const { id } = await params;
        if (!UUID_REGEX.test(id)) {
            return NextResponse.json({ error: 'Invalid product ID' }, { status: 400 });
        }

        const body = await req.json();
        const payload: {
            name?: string;
            description?: string;
            price?: number;
            sku?: string;
            active?: boolean;
        } = {};

        if (body?.name !== undefined) payload.name = String(body.name).trim().slice(0, 255);
        if (body?.description !== undefined) payload.description = String(body.description).trim().slice(0, 2000);
        if (body?.price !== undefined) {
            const parsedPrice = Number(body.price);
            if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
                return NextResponse.json({ error: 'Invalid price' }, { status: 400 });
            }
            payload.price = parsedPrice;
        }
        if (body?.sku !== undefined) payload.sku = String(body.sku).trim().slice(0, 100);
        if (body?.active !== undefined) payload.active = Boolean(body.active);

        const updatedProduct = await productService.updateProduct(
            id,
            session.organizationId,
            payload
        );

        if (!updatedProduct) {
            return NextResponse.json({ error: 'Product not found' }, { status: 404 });
        }

        return NextResponse.json(updatedProduct);
    } catch (error) {
        console.error('Error updating product:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

export async function DELETE(
    _req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await getCurrentAdminSession();
        if (!session) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        if (session.role !== 'admin' && session.role !== 'manager') {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const { id } = await params;
        if (!UUID_REGEX.test(id)) {
            return NextResponse.json({ error: 'Invalid product ID' }, { status: 400 });
        }

        const success = await productService.deleteProduct(id, session.organizationId);

        if (!success) {
            return NextResponse.json({ error: 'Product not found' }, { status: 404 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Error deleting product:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
