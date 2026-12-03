import { db } from '@/lib/db';
import { Product, CreateProductDTO, UpdateProductDTO } from '@/types';

export const productService = {
    async getProducts(organizationId: string): Promise<Product[]> {
        const query = `
      SELECT * FROM products 
      WHERE organization_id = $1 
      ORDER BY created_at DESC
    `;
        const res = await db.query(query, [organizationId]);
        return res.rows;
    },

    async getProductById(id: string, organizationId: string): Promise<Product | null> {
        const query = `
      SELECT * FROM products 
      WHERE id = $1 AND organization_id = $2
    `;
        const res = await db.query(query, [id, organizationId]);
        return res.rows[0] || null;
    },

    async createProduct(data: CreateProductDTO): Promise<Product> {
        const query = `
      INSERT INTO products (organization_id, name, description, price, sku, active)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
        const values = [
            data.organization_id,
            data.name,
            data.description || null,
            data.price,
            data.sku || null,
            data.active ?? true,
        ];
        const res = await db.query(query, values);
        return res.rows[0];
    },

    async updateProduct(id: string, organizationId: string, data: UpdateProductDTO): Promise<Product | null> {
        const fields: string[] = [];
        const values: any[] = [];
        let idx = 1;

        if (data.name !== undefined) { fields.push(`name = $${idx++}`); values.push(data.name); }
        if (data.description !== undefined) { fields.push(`description = $${idx++}`); values.push(data.description); }
        if (data.price !== undefined) { fields.push(`price = $${idx++}`); values.push(data.price); }
        if (data.sku !== undefined) { fields.push(`sku = $${idx++}`); values.push(data.sku); }
        if (data.active !== undefined) { fields.push(`active = $${idx++}`); values.push(data.active); }

        if (fields.length === 0) return this.getProductById(id, organizationId);

        values.push(id);
        values.push(organizationId);

        const query = `
      UPDATE products 
      SET ${fields.join(', ')}, updated_at = NOW()
      WHERE id = $${idx++} AND organization_id = $${idx++}
      RETURNING *
    `;

        const res = await db.query(query, values);
        return res.rows[0] || null;
    },

    async deleteProduct(id: string, organizationId: string): Promise<boolean> {
        const query = `DELETE FROM products WHERE id = $1 AND organization_id = $2`;
        const res = await db.query(query, [id, organizationId]);
        return (res.rowCount ?? 0) > 0;
    }
};
