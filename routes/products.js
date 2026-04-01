const express = require('express');
const router = express.Router();
const db = require('../db/init');

const validateProduct = (req, res, next) => {
    const { name, price, stock_quantity } = req.body;
    const errors = [];

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
        errors.push('Name is required and must be a non-empty string');
    }
    if (price === undefined || typeof price !== 'number' || price < 0) {
        errors.push('Price is required and must be a non-negative number');
    }
    if (stock_quantity !== undefined && (typeof stock_quantity !== 'number' || stock_quantity < 0 || !Number.isInteger(stock_quantity))) {
        errors.push('Stock quantity must be a non-negative integer');
    }

    if (errors.length > 0) {
        return res.status(400).json({ error: 'Validation failed', details: errors });
    }
    next();
};

router.get('/', (req, res) => {
    try {
        const products = db.prepare('SELECT * FROM products ORDER BY created_at DESC').all();
        res.json(products);
    } catch (error) {
        console.error('Error fetching products:', error);
        res.status(500).json({ error: 'Failed to fetch products' });
    }
});

router.get('/:id', (req, res) => {
    try {
        const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
        if (!product) {
            return res.status(404).json({ error: 'Product not found' });
        }
        res.json(product);
    } catch (error) {
        console.error('Error fetching product:', error);
        res.status(500).json({ error: 'Failed to fetch product' });
    }
});

router.post('/', validateProduct, (req, res) => {
    try {
        const { name, description, price, stock_quantity, sku } = req.body;
        const stmt = db.prepare(`
            INSERT INTO products (name, description, price, stock_quantity, sku)
            VALUES (?, ?, ?, ?, ?)
        `);
        const result = stmt.run(name.trim(), description || null, price, stock_quantity || 0, sku || null);
        const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
        res.status(201).json(product);
    } catch (error) {
        console.error('Error creating product:', error);
        if (error.message.includes('UNIQUE constraint failed')) {
            return res.status(409).json({ error: 'Product with this SKU already exists' });
        }
        res.status(500).json({ error: 'Failed to create product' });
    }
});

router.put('/:id', validateProduct, (req, res) => {
    try {
        const { name, description, price, stock_quantity, sku } = req.body;
        const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ error: 'Product not found' });
        }
        const stmt = db.prepare(`
            UPDATE products 
            SET name = ?, description = ?, price = ?, stock_quantity = ?, sku = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `);
        stmt.run(name.trim(), description || null, price, stock_quantity || 0, sku || null, req.params.id);
        const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
        res.json(product);
    } catch (error) {
        console.error('Error updating product:', error);
        if (error.message.includes('UNIQUE constraint failed')) {
            return res.status(409).json({ error: 'Product with this SKU already exists' });
        }
        res.status(500).json({ error: 'Failed to update product' });
    }
});

router.delete('/:id', (req, res) => {
    try {
        const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ error: 'Product not found' });
        }
        db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
        res.json({ message: 'Product deleted successfully', id: parseInt(req.params.id) });
    } catch (error) {
        console.error('Error deleting product:', error);
        res.status(500).json({ error: 'Failed to delete product' });
    }
});

module.exports = router;
