'use server';

import { db } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
    requireAdminRole,
    requireAdminSession,
    requireManagerOrAdmin,
} from '@/app/admin/auth';
import {
    adjustProductStock,
    cancelOrderAndRestoreStock,
    DEFAULT_ORGANIZATION_ID,
} from '@/services/stock-service';

const ORGANIZATION_ID = DEFAULT_ORGANIZATION_ID;

function parseNonNegativeInt(raw: FormDataEntryValue | null, fallback: number): number {
    if (raw === null || raw === '') return fallback;
    const parsed = Math.floor(Number(raw));
    if (!Number.isFinite(parsed) || parsed < 0) return fallback;
    return parsed;
}

export async function createProduct(formData: FormData) {
    const session = await requireManagerOrAdmin();

    const name = String(formData.get('name') || '').trim();
    const description = String(formData.get('description') || '').trim();
    const price = parseFloat(String(formData.get('price') || '0'));
    const category = String(formData.get('category') || '').trim();
    const image_url = String(formData.get('image_url') || '').trim() || null;
    const active = formData.get('active') === 'on';
    const track_stock = formData.get('track_stock') === 'on';
    const stock_quantity = parseNonNegativeInt(formData.get('stock_quantity'), 0);
    const min_stock_alert = parseNonNegativeInt(formData.get('min_stock_alert'), 5);
    const stock_unit = String(formData.get('stock_unit') || 'bocal').trim() || 'bocal';

    const client = await db.connect();
    try {
        await client.query('BEGIN');

        const insertRes = await client.query(
            `
            INSERT INTO products (
                organization_id, name, description, price, category, image_url, active,
                track_stock, stock_quantity, min_stock_alert, stock_unit
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            RETURNING id
            `,
            [
                ORGANIZATION_ID,
                name,
                description,
                price,
                category,
                image_url,
                active,
                track_stock,
                stock_quantity,
                min_stock_alert,
                stock_unit,
            ]
        );

        const productId = insertRes.rows[0].id;

        if (stock_quantity > 0) {
            await client.query(
                `
                INSERT INTO stock_movements (
                    organization_id, product_id, movement_type,
                    quantity_delta, quantity_before, quantity_after,
                    reason, performed_by
                )
                VALUES ($1, $2, 'initial', $3, 0, $3, 'Stock initial à la création du produit', $4)
                `,
                [ORGANIZATION_ID, productId, stock_quantity, session.email]
            );
        }

        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }

    revalidatePath('/');
    revalidatePath('/admin');
    revalidatePath('/admin/products');
    revalidatePath('/admin/stock');
    redirect('/admin/products');
}

export async function updateProduct(id: string, formData: FormData) {
    const session = await requireManagerOrAdmin();

    const name = String(formData.get('name') || '').trim();
    const description = String(formData.get('description') || '').trim();
    const price = parseFloat(String(formData.get('price') || '0'));
    const category = String(formData.get('category') || '').trim();
    const image_url = String(formData.get('image_url') || '').trim() || null;
    const active = formData.get('active') === 'on';
    const track_stock = formData.get('track_stock') === 'on';
    const stock_quantity = parseNonNegativeInt(formData.get('stock_quantity'), 0);
    const min_stock_alert = parseNonNegativeInt(formData.get('min_stock_alert'), 5);
    const stock_unit = String(formData.get('stock_unit') || 'bocal').trim() || 'bocal';

    const client = await db.connect();
    try {
        await client.query('BEGIN');

        const existingRes = await client.query(
            `SELECT stock_quantity FROM products WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
            [id, ORGANIZATION_ID]
        );

        if (existingRes.rows.length === 0) {
            throw new Error('Produit introuvable.');
        }

        const previousStock = Number(existingRes.rows[0].stock_quantity ?? 0);
        const delta = stock_quantity - previousStock;

        await client.query(
            `
            UPDATE products
            SET name = $1,
                description = $2,
                price = $3,
                category = $4,
                image_url = $5,
                active = $6,
                track_stock = $7,
                stock_quantity = $8,
                min_stock_alert = $9,
                stock_unit = $10,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $11 AND organization_id = $12
            `,
            [
                name,
                description,
                price,
                category,
                image_url,
                active,
                track_stock,
                stock_quantity,
                min_stock_alert,
                stock_unit,
                id,
                ORGANIZATION_ID,
            ]
        );

        if (delta !== 0) {
            await client.query(
                `
                INSERT INTO stock_movements (
                    organization_id, product_id, movement_type,
                    quantity_delta, quantity_before, quantity_after,
                    reason, performed_by
                )
                VALUES ($1, $2, 'adjustment', $3, $4, $5, 'Modification depuis la fiche produit', $6)
                `,
                [ORGANIZATION_ID, id, delta, previousStock, stock_quantity, session.email]
            );
        }

        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }

    revalidatePath('/');
    revalidatePath('/admin');
    revalidatePath('/admin/products');
    revalidatePath('/admin/stock');
    redirect('/admin/products');
}

export async function deleteProduct(id: string) {
    const session = await requireManagerOrAdmin();

    await db.query(
        'DELETE FROM products WHERE id = $1 AND organization_id = $2',
        [id, session.organizationId]
    );

    revalidatePath('/');
    revalidatePath('/admin');
    revalidatePath('/admin/products');
    revalidatePath('/admin/stock');
}

export async function adjustStockAction(input: {
    productId: string;
    mode: 'restock' | 'loss' | 'adjustment';
    quantity: number;
    reason?: string;
}) {
    const session = await requireAdminSession();

    try {
        const result = await adjustProductStock({
            organizationId: ORGANIZATION_ID,
            productId: input.productId,
            mode: input.mode,
            quantity: input.quantity,
            reason: input.reason,
            performedBy: session.email,
        });

        revalidatePath('/');
        revalidatePath('/admin');
        revalidatePath('/admin/stock');
        revalidatePath('/admin/products');

        return { success: true as const, ...result };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Erreur lors de la mise à jour du stock.';
        return { success: false as const, error: message };
    }
}

export async function updateProductStockSettingsAction(input: {
    productId: string;
    track_stock: boolean;
    min_stock_alert: number;
    stock_unit: string;
}) {
    await requireAdminSession();

    const minAlert = Math.max(0, Math.floor(Number(input.min_stock_alert) || 0));
    const unit = (input.stock_unit || 'bocal').trim().slice(0, 30) || 'bocal';

    try {
        await db.query(
            `
            UPDATE products
            SET track_stock = $1,
                min_stock_alert = $2,
                stock_unit = $3,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $4 AND organization_id = $5
            `,
            [Boolean(input.track_stock), minAlert, unit, input.productId, ORGANIZATION_ID]
        );

        revalidatePath('/');
        revalidatePath('/admin');
        revalidatePath('/admin/stock');
        revalidatePath('/admin/products');
        return { success: true };
    } catch (error) {
        console.error('Update stock settings error:', error);
        return { success: false, error: 'Impossible de mettre à jour la configuration du stock.' };
    }
}

export async function createCategory(formData: FormData) {
    const session = await requireManagerOrAdmin();

    const rawFormData = {
        name: formData.get('name') as string,
        icon: formData.get('icon') as string,
    };

    if (!rawFormData.name || !rawFormData.icon) {
        throw new Error('Nome e ícone são obrigatórios');
    }

    const id = rawFormData.name.trim();

    try {
        await db.query(
            `
            INSERT INTO categories (id, organization_id, name, icon)
            VALUES ($1, $2, $3, $4)
            `,
            [id, session.organizationId, rawFormData.name, rawFormData.icon]
        );

        revalidatePath('/admin/categories');
        revalidatePath('/admin/products/new');
        revalidatePath('/admin/products/[id]');
        revalidatePath('/');
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Falha ao criar categoria');
    }
}

export async function deleteCategory(id: string) {
    const session = await requireManagerOrAdmin();

    const check = await db.query(
        'SELECT COUNT(*) FROM products WHERE category = $1 AND organization_id = $2',
        [id, session.organizationId]
    );
    if (Number(check.rows[0].count) > 0) {
        throw new Error('Cannot delete category with associated products.');
    }

    try {
        await db.query(
            'DELETE FROM categories WHERE id = $1 AND organization_id = $2',
            [id, session.organizationId]
        );
        revalidatePath('/admin/categories');
        revalidatePath('/');
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to delete category');
    }
}

export async function getCategories() {
    try {
        const result = await db.query(
            'SELECT * FROM categories WHERE organization_id = $1 ORDER BY created_at ASC',
            [ORGANIZATION_ID]
        );
        return result.rows;
    } catch (error) {
        console.error('Database Error:', error);
        return [];
    }
}

export async function updateSettings(formData: FormData) {
    const session = await requireAdminRole();

    const whatsapp = String(formData.get('whatsapp') || '').trim().slice(0, 40);
    const name = String(formData.get('name') || '').trim().slice(0, 120);
    const twint_enabled = formData.get('twint_enabled') === 'on';
    const twint_phone = String(formData.get('twint_phone') || '').trim().slice(0, 40);
    const twint_qr_url = String(formData.get('twint_qr_url') || '').trim().slice(0, 500);
    const card_enabled = formData.get('card_enabled') === 'on';
    const cash_enabled = formData.get('cash_enabled') === 'on';

    try {
        await db.query(
            `
            UPDATE organizations
            SET whatsapp = $1,
                display_name = $2,
                twint_enabled = $3,
                twint_phone = $4,
                twint_qr_url = $5,
                card_enabled = $6,
                cash_enabled = $7
            WHERE id = $8
            `,
            [
                whatsapp,
                name,
                twint_enabled,
                twint_phone,
                twint_qr_url,
                card_enabled,
                cash_enabled,
                session.organizationId,
            ]
        );

        revalidatePath('/admin/settings');
        revalidatePath('/');
        return { success: true };
    } catch (error) {
        console.error('Settings Update Error:', error);
        throw new Error('Failed to update settings');
    }
}

export async function getSettings() {
    try {
        const result = await db.query(
            `
            SELECT whatsapp, display_name, twint_enabled, twint_phone, twint_qr_url, card_enabled, cash_enabled
            FROM organizations
            WHERE id = $1
            `,
            [ORGANIZATION_ID]
        );
        return result.rows[0];
    } catch (error) {
        console.error('Fetch Settings Error:', error);
        return null;
    }
}

const ALLOWED_ORDER_STATUSES = new Set([
    'pending',
    'confirmed',
    'preparing',
    'ready',
    'completed',
    'cancelled',
]);

export async function updateOrderStatus(id: string, status: string) {
    const session = await requireAdminSession();

    if (!ALLOWED_ORDER_STATUSES.has(status)) {
        throw new Error('Statut de commande invalide.');
    }

    if (status === 'cancelled') {
        return cancelOrder(id);
    }

    try {
        await db.query(
            `
            UPDATE orders
            SET status = $1, updated_at = CURRENT_TIMESTAMP
            WHERE id = $2 AND organization_id = $3
            `,
            [status, id, session.organizationId]
        );

        revalidatePath('/admin/orders');
        revalidatePath('/admin/kitchen');
        revalidatePath('/admin/finance');
        revalidatePath('/admin');
        return { success: true };
    } catch (error) {
        console.error('Update Order Status Error:', error);
        throw new Error('Falha ao atualizar status do pedido');
    }
}

export async function cancelOrder(id: string, reason?: string) {
    const session = await requireAdminSession();

    try {
        const result = await cancelOrderAndRestoreStock({
            organizationId: session.organizationId,
            orderId: id,
            reason,
            performedBy: session.email,
        });

        revalidatePath('/');
        revalidatePath('/admin');
        revalidatePath('/admin/orders');
        revalidatePath('/admin/kitchen');
        revalidatePath('/admin/finance');
        revalidatePath('/admin/stock');
        revalidatePath('/admin/products');

        return { success: true as const, ...result };
    } catch (error: unknown) {
        console.error('Cancel Order Error:', error);
        const message = error instanceof Error ? error.message : "Erreur lors de l'annulation de la commande.";
        return { success: false as const, error: message };
    }
}

export async function getOrders() {
    const session = await requireAdminSession();

    try {
        const result = await db.query(
            `
            SELECT id, total, status, items, stock_deducted, stock_restored, created_at, updated_at
            FROM orders
            WHERE organization_id = $1
            ORDER BY created_at DESC
            LIMIT 250
            `,
            [session.organizationId]
        );
        return result.rows;
    } catch (error) {
        console.error('Fetch Orders Error:', error);
        return [];
    }
}

export async function getFinancialStats() {
    const session = await requireManagerOrAdmin();

    try {
        const ordersResult = await db.query(
            `
            SELECT id, total, status, items, created_at
            FROM orders
            WHERE organization_id = $1
            ORDER BY created_at DESC
            `,
            [session.organizationId]
        );

        const orders = ordersResult.rows;
        const activeOrders = orders.filter((o) => o.status !== 'cancelled');

        let totalRevenue = 0;
        let todayRevenue = 0;
        let pendingRevenue = 0;
        let completedOrdersCount = 0;
        const totalOrdersCount = activeOrders.length;

        const paymentBreakdown: Record<string, { count: number; total: number }> = {
            'TWINT': { count: 0, total: 0 },
            'Carte': { count: 0, total: 0 },
            'Espèces': { count: 0, total: 0 },
            'Autre': { count: 0, total: 0 },
        };

        const channelBreakdown = {
            delivery: { count: 0, total: 0 },
            pickup: { count: 0, total: 0 },
        };

        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        activeOrders.forEach((order) => {
            const amount = Number(order.total) || 0;
            const createdAt = new Date(order.created_at);
            const isToday = createdAt >= todayStart;

            totalRevenue += amount;
            if (isToday) {
                todayRevenue += amount;
            }

            if (order.status === 'completed' || order.status === 'ready') {
                completedOrdersCount++;
            } else if (order.status === 'pending' || order.status === 'preparing') {
                pendingRevenue += amount;
            }

            let customer: any = null;
            if (order.items && typeof order.items === 'object') {
                customer = order.items.customer;
            }

            const rawPayment = customer?.paymentMethod || '';
            let paymentKey = 'Autre';
            if (rawPayment.toLowerCase().includes('twint')) {
                paymentKey = 'TWINT';
            } else if (rawPayment.toLowerCase().includes('carte')) {
                paymentKey = 'Carte';
            } else if (rawPayment.toLowerCase().includes('espèce') || rawPayment.toLowerCase().includes('cash')) {
                paymentKey = 'Espèces';
            }

            if (!paymentBreakdown[paymentKey]) {
                paymentBreakdown[paymentKey] = { count: 0, total: 0 };
            }
            paymentBreakdown[paymentKey].count++;
            paymentBreakdown[paymentKey].total += amount;

            const deliveryType = customer?.deliveryType === 'pickup' ? 'pickup' : 'delivery';
            channelBreakdown[deliveryType].count++;
            channelBreakdown[deliveryType].total += amount;
        });

        const averageTicket = totalOrdersCount > 0 ? totalRevenue / totalOrdersCount : 0;

        return {
            totalRevenue,
            todayRevenue,
            pendingRevenue,
            totalOrdersCount,
            completedOrdersCount,
            averageTicket,
            paymentBreakdown,
            channelBreakdown,
            orders,
        };
    } catch (error) {
        console.error('Fetch Financial Stats Error:', error);
        return {
            totalRevenue: 0,
            todayRevenue: 0,
            pendingRevenue: 0,
            totalOrdersCount: 0,
            completedOrdersCount: 0,
            averageTicket: 0,
            paymentBreakdown: {},
            channelBreakdown: { delivery: { count: 0, total: 0 }, pickup: { count: 0, total: 0 } },
            orders: [],
        };
    }
}
