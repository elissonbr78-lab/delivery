import { db } from '@/lib/db';
import { getStockStatus } from '@/lib/stock';
import type { StockConflictItem, StockMovement, StockMovementType } from '@/types';

export const DEFAULT_ORGANIZATION_ID = '00000000-0000-0000-0000-000000000000';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class InsufficientStockError extends Error {
    public readonly code = 'INSUFFICIENT_STOCK';
    public readonly conflicts: StockConflictItem[];

    constructor(conflicts: StockConflictItem[], message = 'Stock insuffisant pour certains articles.') {
        super(message);
        this.name = 'InsufficientStockError';
        this.conflicts = conflicts;
    }
}

export class StockValidationError extends Error {
    public readonly code = 'STOCK_VALIDATION_ERROR';

    constructor(message: string) {
        super(message);
        this.name = 'StockValidationError';
    }
}

export interface StockProductRow {
    id: string;
    name: string;
    category: string;
    price: number;
    image_url: string | null;
    active: boolean;
    track_stock: boolean;
    stock_quantity: number;
    min_stock_alert: number;
    stock_unit: string;
    updated_at: string;
}

export interface StockOverview {
    products: StockProductRow[];
    stats: {
        totalActive: number;
        trackedCount: number;
        inStockCount: number;
        lowStockCount: number;
        outOfStockCount: number;
        unlimitedCount: number;
        totalUnits: number;
        totalStockValue: number;
    };
}

export async function getStockOverview(organizationId = DEFAULT_ORGANIZATION_ID): Promise<StockOverview> {
    const res = await db.query(
        `
        SELECT id, name, category, price, image_url, active,
               track_stock, stock_quantity, min_stock_alert, stock_unit, updated_at
        FROM products
        WHERE organization_id = $1
        ORDER BY active DESC,
                 CASE
                     WHEN track_stock = true AND stock_quantity <= 0 THEN 0
                     WHEN track_stock = true AND stock_quantity <= min_stock_alert THEN 1
                     WHEN track_stock = true THEN 2
                     ELSE 3
                 END ASC,
                 category ASC,
                 name ASC
        `,
        [organizationId]
    );

    const products: StockProductRow[] = res.rows.map((row) => ({
        ...row,
        price: Number(row.price),
        stock_quantity: Number(row.stock_quantity ?? 0),
        min_stock_alert: Number(row.min_stock_alert ?? 5),
        track_stock: Boolean(row.track_stock),
        stock_unit: row.stock_unit || 'bocal',
        updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    }));

    const stats = {
        totalActive: 0,
        trackedCount: 0,
        inStockCount: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
        unlimitedCount: 0,
        totalUnits: 0,
        totalStockValue: 0,
    };

    for (const p of products) {
        if (!p.active) continue;
        stats.totalActive++;

        const status = getStockStatus(p);
        if (status === 'unlimited') {
            stats.unlimitedCount++;
            continue;
        }

        stats.trackedCount++;
        stats.totalUnits += p.stock_quantity;
        stats.totalStockValue += p.stock_quantity * p.price;

        if (status === 'out_of_stock') stats.outOfStockCount++;
        else if (status === 'low_stock') stats.lowStockCount++;
        else stats.inStockCount++;
    }

    return { products, stats };
}

export async function getStockMovements(
    organizationId = DEFAULT_ORGANIZATION_ID,
    options?: { productId?: string; limit?: number }
): Promise<StockMovement[]> {
    const limit = Math.min(Math.max(Number(options?.limit || 60), 1), 200);
    const params: unknown[] = [organizationId];
    let filterSql = '';

    if (options?.productId && UUID_REGEX.test(options.productId)) {
        params.push(options.productId);
        filterSql = ` AND sm.product_id = $${params.length}`;
    }

    params.push(limit);

    const res = await db.query(
        `
        SELECT sm.id,
               sm.organization_id,
               sm.product_id,
               p.name AS product_name,
               p.stock_unit AS stock_unit,
               sm.order_id,
               sm.movement_type,
               sm.quantity_delta,
               sm.quantity_before,
               sm.quantity_after,
               sm.reason,
               sm.performed_by,
               sm.created_at
        FROM stock_movements sm
        JOIN products p ON p.id = sm.product_id
        WHERE sm.organization_id = $1
        ${filterSql}
        ORDER BY sm.created_at DESC
        LIMIT $${params.length}
        `,
        params
    );

    return res.rows.map((row) => ({
        ...row,
        quantity_delta: Number(row.quantity_delta),
        quantity_before: Number(row.quantity_before),
        quantity_after: Number(row.quantity_after),
        created_at: new Date(row.created_at).toISOString(),
    }));
}

export async function adjustProductStock(params: {
    organizationId?: string;
    productId: string;
    mode: 'restock' | 'loss' | 'adjustment';
    quantity: number;
    reason?: string;
    performedBy?: string;
}): Promise<{ productId: string; quantityBefore: number; quantityAfter: number; delta: number }> {
    const organizationId = params.organizationId || DEFAULT_ORGANIZATION_ID;
    const { productId, mode, performedBy = 'admin' } = params;
    const quantity = Math.floor(Number(params.quantity));
    const cleanReason = (params.reason || '').trim() || null;

    if (!UUID_REGEX.test(productId)) {
        throw new StockValidationError('Identifiant de produit invalide.');
    }
    if (!Number.isFinite(quantity) || quantity < 0) {
        throw new StockValidationError('La quantité doit être un nombre entier positif ou nul.');
    }
    if ((mode === 'restock' || mode === 'loss') && quantity <= 0) {
        throw new StockValidationError('La quantité de mouvement doit être supérieure à 0.');
    }

    const client = await db.connect();
    try {
        await client.query('BEGIN');

        const prodRes = await client.query(
            `
            SELECT id, name, stock_quantity
            FROM products
            WHERE id = $1 AND organization_id = $2
            FOR UPDATE
            `,
            [productId, organizationId]
        );

        if (prodRes.rows.length === 0) {
            throw new StockValidationError('Produit introuvable.');
        }

        const currentQty = Number(prodRes.rows[0].stock_quantity ?? 0);
        let nextQty = currentQty;
        let movementType: StockMovementType = mode;

        if (mode === 'restock') {
            nextQty = currentQty + quantity;
            movementType = 'restock';
        } else if (mode === 'loss') {
            nextQty = currentQty - quantity;
            if (nextQty < 0) {
                throw new StockValidationError(
                    `Impossible de retirer ${quantity} unité(s) : seulement ${currentQty} en stock.`
                );
            }
            movementType = 'loss';
        } else {
            nextQty = quantity;
            movementType = 'adjustment';
        }

        const delta = nextQty - currentQty;
        if (delta === 0) {
            await client.query('COMMIT');
            return { productId, quantityBefore: currentQty, quantityAfter: nextQty, delta: 0 };
        }

        await client.query(
            `
            UPDATE products
            SET stock_quantity = $1, updated_at = CURRENT_TIMESTAMP
            WHERE id = $2 AND organization_id = $3
            `,
            [nextQty, productId, organizationId]
        );

        await client.query(
            `
            INSERT INTO stock_movements (
                organization_id,
                product_id,
                movement_type,
                quantity_delta,
                quantity_before,
                quantity_after,
                reason,
                performed_by
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            `,
            [
                organizationId,
                productId,
                movementType,
                delta,
                currentQty,
                nextQty,
                cleanReason ||
                    (mode === 'restock'
                        ? 'Réapprovisionnement / Production'
                        : mode === 'loss'
                          ? 'Sortie / Perte enregistrée'
                          : "Ajustement manuel d'inventaire"),
                performedBy,
            ]
        );

        await client.query('COMMIT');
        return { productId, quantityBefore: currentQty, quantityAfter: nextQty, delta };
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
    } finally {
        client.release();
    }
}

export interface CreateOrderItemInput {
    id: string;
    quantity: number;
}

export interface CreateOrderCustomerInput {
    name: string;
    phone: string;
    address: string;
    deliveryType: 'delivery' | 'pickup';
    paymentMethod: string;
    notes?: string;
}

/**
 * Atomically validates active status & stock with deterministic FOR UPDATE row locking,
 * recalculates totals from authoritative DB prices, inserts the order, deducts stock,
 * and writes immutable stock_movements rows.
 */
export async function createOrderWithStockDeduction(params: {
    organizationId?: string;
    items: CreateOrderItemInput[];
    customer: CreateOrderCustomerInput;
    performedBy?: string;
}): Promise<{
    orderId: string;
    total: number;
    items: Array<{ id: string; name: string; price: number; quantity: number }>;
}> {
    const organizationId = params.organizationId || DEFAULT_ORGANIZATION_ID;
    const { customer, performedBy = 'customer_checkout' } = params;

    if (!Array.isArray(params.items) || params.items.length === 0) {
        throw new StockValidationError('Le panier est vide.');
    }

    // Aggregate quantities per productId to avoid duplicate-row issues
    const requestedById = new Map<string, number>();
    for (const raw of params.items) {
        if (!raw || typeof raw.id !== 'string' || !UUID_REGEX.test(raw.id)) {
            throw new StockValidationError('Article invalide dans le panier.');
        }
        const qty = Math.floor(Number(raw.quantity));
        if (!Number.isFinite(qty) || qty <= 0) {
            throw new StockValidationError('Quantité invalide dans le panier.');
        }
        requestedById.set(raw.id, (requestedById.get(raw.id) || 0) + qty);
    }

    // Deterministic sort prevents PostgreSQL deadlocks under concurrent orders
    const sortedIds = Array.from(requestedById.keys()).sort();

    const client = await db.connect();
    try {
        await client.query('BEGIN');

        const prodRes = await client.query(
            `
            SELECT id, name, price, active, track_stock, stock_quantity, stock_unit
            FROM products
            WHERE organization_id = $1
              AND id = ANY($2::uuid[])
            ORDER BY id ASC
            FOR UPDATE
            `,
            [organizationId, sortedIds]
        );

        const productMap = new Map(prodRes.rows.map((r) => [r.id as string, r]));
        const conflicts: StockConflictItem[] = [];

        for (const id of sortedIds) {
            const requested = requestedById.get(id)!;
            const product = productMap.get(id);

            if (!product) {
                conflicts.push({
                    id,
                    name: 'Article indisponible',
                    requested,
                    available: 0,
                    active: false,
                });
                continue;
            }

            if (!product.active) {
                conflicts.push({
                    id,
                    name: product.name,
                    requested,
                    available: 0,
                    active: false,
                });
                continue;
            }

            const available = Number(product.stock_quantity ?? 0);
            if (product.track_stock && available < requested) {
                conflicts.push({
                    id,
                    name: product.name,
                    requested,
                    available,
                    active: true,
                });
            }
        }

        if (conflicts.length > 0) {
            await client.query('ROLLBACK');
            throw new InsufficientStockError(conflicts);
        }

        // Compute authoritative order items & total from DB prices
        const normalizedItems: Array<{ id: string; name: string; price: number; quantity: number }> = [];
        let authoritativeTotal = 0;

        for (const id of sortedIds) {
            const qty = requestedById.get(id)!;
            const product = productMap.get(id)!;
            const unitPrice = Number(product.price);
            authoritativeTotal += unitPrice * qty;
            normalizedItems.push({
                id,
                name: product.name,
                price: unitPrice,
                quantity: qty,
            });
        }

        authoritativeTotal = Math.round(authoritativeTotal * 100) / 100;

        const orderPayload = {
            items: normalizedItems,
            customer,
        };

        const hasAnyTracked = sortedIds.some((id) => Boolean(productMap.get(id)?.track_stock));

        const orderRes = await client.query(
            `
            INSERT INTO orders (
                organization_id,
                items,
                total,
                status,
                stock_deducted,
                stock_restored
            )
            VALUES ($1, $2, $3, 'pending', $4, false)
            RETURNING id
            `,
            [organizationId, JSON.stringify(orderPayload), authoritativeTotal, hasAnyTracked]
        );

        const orderId: string = orderRes.rows[0].id;

        // Deduct stock and record immutable audit trail for tracked products
        for (const id of sortedIds) {
            const qty = requestedById.get(id)!;
            const product = productMap.get(id)!;
            if (!product.track_stock) continue;

            const qtyBefore = Number(product.stock_quantity ?? 0);
            const qtyAfter = qtyBefore - qty;

            await client.query(
                `
                UPDATE products
                SET stock_quantity = $1, updated_at = CURRENT_TIMESTAMP
                WHERE id = $2 AND organization_id = $3
                `,
                [qtyAfter, id, organizationId]
            );

            await client.query(
                `
                INSERT INTO stock_movements (
                    organization_id,
                    product_id,
                    order_id,
                    movement_type,
                    quantity_delta,
                    quantity_before,
                    quantity_after,
                    reason,
                    performed_by
                )
                VALUES ($1, $2, $3, 'order_sale', $4, $5, $6, $7, $8)
                `,
                [
                    organizationId,
                    id,
                    orderId,
                    -qty,
                    qtyBefore,
                    qtyAfter,
                    `Commande #${orderId.slice(0, 8)} (${customer.name || 'Client'})`,
                    performedBy,
                ]
            );
        }

        await client.query('COMMIT');
        return {
            orderId,
            total: authoritativeTotal,
            items: normalizedItems,
        };
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
    } finally {
        client.release();
    }
}

/**
 * Cancels an order and idempotently restores stock if it was deducted and not yet restored.
 */
export async function cancelOrderAndRestoreStock(params: {
    organizationId?: string;
    orderId: string;
    reason?: string;
    performedBy?: string;
}): Promise<{ alreadyCancelled: boolean; restoredItemsCount: number }> {
    const organizationId = params.organizationId || DEFAULT_ORGANIZATION_ID;
    const { orderId, reason, performedBy = 'admin' } = params;

    if (!UUID_REGEX.test(orderId)) {
        throw new StockValidationError('Identifiant de commande invalide.');
    }

    const client = await db.connect();
    try {
        await client.query('BEGIN');

        const orderRes = await client.query(
            `
            SELECT id, status, items, stock_deducted, stock_restored
            FROM orders
            WHERE id = $1 AND organization_id = $2
            FOR UPDATE
            `,
            [orderId, organizationId]
        );

        if (orderRes.rows.length === 0) {
            throw new StockValidationError('Commande introuvable.');
        }

        const order = orderRes.rows[0];
        if (order.status === 'cancelled') {
            await client.query('COMMIT');
            return { alreadyCancelled: true, restoredItemsCount: 0 };
        }

        let restoredItemsCount = 0;
        const shouldRestore = Boolean(order.stock_deducted) && !Boolean(order.stock_restored);

        if (shouldRestore) {
            const rawItems = Array.isArray(order.items)
                ? order.items
                : Array.isArray(order.items?.items)
                  ? order.items.items
                  : [];

            const qtyByProductId = new Map<string, number>();
            for (const item of rawItems) {
                if (item && typeof item.id === 'string' && UUID_REGEX.test(item.id)) {
                    const qty = Math.floor(Number(item.quantity));
                    if (qty > 0) {
                        qtyByProductId.set(item.id, (qtyByProductId.get(item.id) || 0) + qty);
                    }
                }
            }

            const sortedIds = Array.from(qtyByProductId.keys()).sort();

            if (sortedIds.length > 0) {
                const prodRes = await client.query(
                    `
                    SELECT id, stock_quantity, track_stock
                    FROM products
                    WHERE organization_id = $1
                      AND id = ANY($2::uuid[])
                    ORDER BY id ASC
                    FOR UPDATE
                    `,
                    [organizationId, sortedIds]
                );

                for (const product of prodRes.rows) {
                    if (!product.track_stock) continue;
                    const qtyToRestore = qtyByProductId.get(product.id) || 0;
                    if (qtyToRestore <= 0) continue;

                    const qtyBefore = Number(product.stock_quantity ?? 0);
                    const qtyAfter = qtyBefore + qtyToRestore;

                    await client.query(
                        `
                        UPDATE products
                        SET stock_quantity = $1, updated_at = CURRENT_TIMESTAMP
                        WHERE id = $2 AND organization_id = $3
                        `,
                        [qtyAfter, product.id, organizationId]
                    );

                    await client.query(
                        `
                        INSERT INTO stock_movements (
                            organization_id,
                            product_id,
                            order_id,
                            movement_type,
                            quantity_delta,
                            quantity_before,
                            quantity_after,
                            reason,
                            performed_by
                        )
                        VALUES ($1, $2, $3, 'order_cancel', $4, $5, $6, $7, $8)
                        `,
                        [
                            organizationId,
                            product.id,
                            orderId,
                            qtyToRestore,
                            qtyBefore,
                            qtyAfter,
                            (reason || '').trim() || `Annulation commande #${orderId.slice(0, 8)}`,
                            performedBy,
                        ]
                    );

                    restoredItemsCount++;
                }
            }
        }

        await client.query(
            `
            UPDATE orders
            SET status = 'cancelled',
                stock_restored = CASE WHEN stock_deducted = true THEN true ELSE stock_restored END,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1 AND organization_id = $2
            `,
            [orderId, organizationId]
        );

        await client.query('COMMIT');
        return { alreadyCancelled: false, restoredItemsCount };
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
    } finally {
        client.release();
    }
}

