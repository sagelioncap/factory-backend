const express = require('express');
const router = express.Router();
const db = require('../db/init');

const validateOrder = (req, res, next) => {
    const { customer_id, items } = req.body;
    const errors = [];

    if (!customer_id || typeof customer_id !== 'number' || !Number.isInteger(customer_id)) {
        errors.push('Valid customer_id is required');
    }
    if (!items || !Array.isArray(items) || items.length === 0) {
        errors.push('Items array is required and must not be empty');
    } else {
        items.forEach((item, index) => {
            if (!item.product_id || typeof item.product_id !== 'number') {
                errors.push(`Item ${index}: valid product_id is required`);
            }
            if (!item.quantity || typeof item.quantity !== 'number' || item.quantity < 1 || !Number.isInteger(item.quantity)) {
                errors.push(`Item ${index}: quantity must be a positive integer`);
            }
        });
    }

    if (errors.length > 0) {
        return res.status(400).json({ error: 'Validation failed', details: errors });
    }
    next();
};

const validateStatusUpdate = (req, res, next) => {
    const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!req.body.status || !validStatuses.includes(req.body.status)) {
        return res.status(400).json({ 
            error: 'Validation failed', 
            details: [`Status must be one of: ${validStatuses.join(', ')}`] 
        });
    }
    next();
};

router.get('/', (req, res) => {
    try {
        const orders = db.prepare(`
            SELECT o.*, c.name as customer_name, c.email as customer_email
            FROM orders o
            LEFT JOIN customers c ON o.customer_id = c.id
            ORDER BY o.created_at DESC
        `).all();
        res.json(orders);
    } catch (error) {
        console.error('Error fetching orders:', error);
        res.status(500).json({ error: 'Failed to fetch orders' });
    }
});

router.get('/:id', (req, res) => {
    try {
        const order = db.prepare(`
            SELECT o.*, c.name as customer_name, c.email as customer_email
            FROM orders o
            LEFT JOIN customers c ON o.customer_id = c.id
            WHERE o.id = ?
        `).get(req.params.id);
        
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        const items = db.prepare(`
            SELECT oi.*, p.name as product_name
            FROM order_items oi
            LEFT JOIN products p ON oi.product_id = p.id
            WHERE oi.order_id = ?
        `).all(req.params.id);

        res.json({ ...order, items });
    } catch (error) {
        console.error('Error fetching order:', error);
        res.status(500).json({ error: 'Failed to fetch order' });
    }
});

router.post('/', validateOrder, (req, res) => {
    try {
        const { customer_id, shipping_address, items } = req.body;

        const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(customer_id);
        if (!customer) {
            return res.status(404).json({ error: 'Customer not found' });
        }

        let totalAmount = 0;
        const validatedItems = [];

        for (const item of items) {
            const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
            if (!product) {
                return res.status(404).json({ error: `Product with id ${item.product_id} not found` });
            }
            if (product.stock_quantity < item.quantity) {
                return res.status(400).json({ 
                    error: `Insufficient stock for product "${product.name}". Available: ${product.stock_quantity}` 
                });
            }
            totalAmount += product.price * item.quantity;
            validatedItems.push({ ...item, unit_price: product.price });
        }

        const createOrder = db.transaction(() => {
            const orderResult = db.prepare(`
                INSERT INTO orders (customer_id, total_amount, shipping_address, status)
                VALUES (?, ?, ?, 'pending')
            `).run(customer_id, totalAmount, shipping_address || null);

            const orderId = orderResult.lastInsertRowid;

            for (const item of validatedItems) {
                db.prepare(`
                    INSERT INTO order_items (order_id, product_id, quantity, unit_price)
                    VALUES (?, ?, ?, ?)
                `).run(orderId, item.product_id, item.quantity, item.unit_price);

                db.prepare(`
                    UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?
                `).run(item.quantity, item.product_id);
            }

            return orderId;
        });

        const orderId = createOrder();

        const order = db.prepare(`
            SELECT o.*, c.name as customer_name, c.email as customer_email
            FROM orders o
            LEFT JOIN customers c ON o.customer_id = c.id
            WHERE o.id = ?
        `).get(orderId);

        const createdItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);

        res.status(201).json({ ...order, items: createdItems });
    } catch (error) {
        console.error('Error creating order:', error);
        res.status(500).json({ error: 'Failed to create order' });
    }
});

router.put('/:id', validateStatusUpdate, (req, res) => {
    try {
        const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ error: 'Order not found' });
        }

        db.prepare(`
            UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
        `).run(req.body.status, req.params.id);

        const order = db.prepare(`
            SELECT o.*, c.name as customer_name, c.email as customer_email
            FROM orders o
            LEFT JOIN customers c ON o.customer_id = c.id
            WHERE o.id = ?
        `).get(req.params.id);

        const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(req.params.id);

        res.json({ ...order, items });
    } catch (error) {
        console.error('Error updating order:', error);
        res.status(500).json({ error: 'Failed to update order' });
    }
});

router.delete('/:id', (req, res) => {
    try {
        const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ error: 'Order not found' });
        }

        if (existing.status !== 'pending' && existing.status !== 'cancelled') {
            return res.status(400).json({ 
                error: 'Cannot delete order. Only pending or cancelled orders can be deleted.',
                current_status: existing.status
            });
        }

        const deleteOrder = db.transaction(() => {
            const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(req.params.id);
            for (const item of items) {
                db.prepare('UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?')
                    .run(item.quantity, item.product_id);
            }
            db.prepare('DELETE FROM order_items WHERE order_id = ?').run(req.params.id);
            db.prepare('DELETE FROM orders WHERE id = ?').run(req.params.id);
        });

        deleteOrder();
        res.json({ message: 'Order deleted successfully', id: parseInt(req.params.id) });
    } catch (error) {
        console.error('Error deleting order:', error);
        res.status(500).json({ error: 'Failed to delete order' });
    }
});

module.exports = router;
