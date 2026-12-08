export interface Organization {
    id: string;
    name: string;
    slug: string;
    created_at: Date;
    updated_at: Date;
}

export type StockStatus = 'unlimited' | 'in_stock' | 'low_stock' | 'out_of_stock';

export type StockMovementType =
    | 'initial'
    | 'restock'
    | 'order_sale'
    | 'order_cancel'
    | 'adjustment'
    | 'loss';

export interface Product {
    id: string;
    organization_id: string;
    name: string;
    description?: string;
    price: number;
    sku?: string;
    image_url?: string | null;
    category?: string;
    active: boolean;
    track_stock: boolean;
    stock_quantity: number;
    min_stock_alert: number;
    stock_unit: string;
    created_at: Date;
    updated_at: Date;
}

export interface StockMovement {
    id: string;
    organization_id: string;
    product_id: string;
    product_name?: string;
    stock_unit?: string;
    order_id?: string | null;
    movement_type: StockMovementType;
    quantity_delta: number;
    quantity_before: number;
    quantity_after: number;
    reason: string | null;
    performed_by: string;
    created_at: string | Date;
}

export interface StockConflictItem {
    id: string;
    name: string;
    requested: number;
    available: number;
    active: boolean;
}

export type CreateProductDTO = Omit<
    Product,
    'id' | 'created_at' | 'updated_at' | 'track_stock' | 'stock_quantity' | 'min_stock_alert' | 'stock_unit'
> & {
    track_stock?: boolean;
    stock_quantity?: number;
    min_stock_alert?: number;
    stock_unit?: string;
};

export type UpdateProductDTO = Partial<CreateProductDTO>;

export interface Category {
    id: string;
    name: string;
    icon: string;
    organization_id?: string;
}

export type UserRole = 'admin' | 'manager' | 'staff';

export interface AdminUser {
    id: string;
    organization_id: string;
    name: string;
    email: string;
    role: UserRole;
    active: boolean;
    last_login_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface AuthSession {
    sessionId: string;
    userId: string;
    organizationId: string;
    name: string;
    email: string;
    role: UserRole;
}
