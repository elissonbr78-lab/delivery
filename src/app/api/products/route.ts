import { NextRequest, NextResponse } from 'next/server';
import { productService } from '@/services/product-service';
import { isAdminAuthenticated } from '@/app/admin/auth';
import { DEFAULT_ORGANIZATION_ID } from '@/services/stock-service';

export async function GET() {
    try {
        const products = await productService.getProducts(DEFAULT_ORGANIZATION_ID);
        return NextResponse.json(products);
    } catch (error) {
        console.error('Error fetching products:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const authenticated = await isAdminAuthenticated();
        if (!authenticated) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();

        // Basic validation
        if (!body.name || body.price === undefined) {
            return NextResponse.json({ error: 'Name and Price are required' }, { status: 400 });
        }

        const newProduct = await productService.createProduct({
            ...body,
            organization_id: DEFAULT_ORGANIZATION_ID,
        });

        return NextResponse.json(newProduct, { status: 201 });
    } catch (error) {
        console.error('Error creating product:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
