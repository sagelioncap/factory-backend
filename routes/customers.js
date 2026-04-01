const express = require('express');
const router = express.Router();
const db = require('../db/init');

const validateCustomer = (req, res, next) => {
    const { name, email, phone, address } = req.body;
    const errors = [];

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
        errors.push('Name is required and must be a non-empty string');
    }
    if (!email || typeof email !== 'string') {
        errors.push('Email is required');
    } else {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            errors.push('Email must be a valid email address');
        }
    }
    if (phone !== undefined && typeof phone !== 'string') {
        errors.push('Phone must be a string');
    }
    if (address !== undefined && typeof address !== 'string') {
        errors.push('Address must be a string');
    }

    if (errors.length > 0) {
        return res.status(400).json({ error: 'Validation failed', details: errors });
    }
    next();
};

const validateEmailUpdate = (req, res, next) => {
    if (!req.body.email || typeof req.body.email !== 'string') {
        return res.status(400).json({ 
            error: 'Validation failed', 
            details: ['Email is required and must be a string'] 
        });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(req.body.email)) {
        return res.status(400).json({ 
            error: 'Validation failed', 
            details: ['Email must be a valid email address'] 
        });
    }
    next();
};

router.get('/', (req, res) => {
    try {
        const customers = db.prepare('SELECT * FROM customers ORDER BY created_at DESC').all();
        res.json(customers);
    } catch (error) {
        console.error('Error fetching customers:', error);
        res.status(500).json({ error: 'Failed to fetch customers' });
    }
});

router.get('/:id', (req, res) => {
    try {
        const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
        if (!customer) {
            return res.status(404).json({ error: 'Customer not found' });
        }

        const orders = db.prepare(`
            SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC
        `).all(req.params.id);

        const totalSpent = db.prepare(`
            SELECT COALESCE(SUM(total_amount), 0) as total FROM orders WHERE customer_id = ?
        `).get(req.params.id);

        res.json({ 
            ...customer, 
            order_count: orders.length,
            total_spent: totalSpent.total
        });
    } catch (error) {
        console.error('Error fetching customer:', error);
        res.status(500).json({ error: 'Failed to fetch customer' });
    }
});

router.post('/', validateCustomer, (req, res) => {
    try {
        const { name, email, phone, address } = req.body;
        const stmt = db.prepare(`
            INSERT INTO customers (name, email, phone, address)
            VALUES (?, ?, ?, ?)
        `);
        const result = stmt.run(name.trim(), email.toLowerCase().trim(), phone || null, address || null);
        const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(result.lastInsertRowid);
        res.status(201).json(customer);
    } catch (error) {
        console.error('Error creating customer:', error);
        if (error.message.includes('UNIQUE constraint failed')) {
            return res.status(409).json({ error: 'Customer with this email already exists' });
        }
        res.status(500).json({ error: 'Failed to create customer' });
    }
});

router.put('/:id', validateCustomer, (req, res) => {
    try {
        const existing = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ error: 'Customer not found' });
        }

        const { name, email, phone, address } = req.body;
        const stmt = db.prepare(`
            UPDATE customers 
            SET name = ?, email = ?, phone = ?, address = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `);
        stmt.run(name.trim(), email.toLowerCase().trim(), phone || null, address || null, req.params.id);
        const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
        res.json(customer);
    } catch (error) {
        console.error('Error updating customer:', error);
        if (error.message.includes('UNIQUE constraint failed')) {
            return res.status(409).json({ error: 'Customer with this email already exists' });
        }
        res.status(500).json({ error: 'Failed to update customer' });
    }
});

router.delete('/:id', (req, res) => {
    try {
        const existing = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ error: 'Customer not found' });
        }

        const hasOrders = db.prepare('SELECT COUNT(*) as count FROM orders WHERE customer_id = ?').get(req.params.id);
        if (hasOrders.count > 0) {
            return res.status(400).json({ 
                error: 'Cannot delete customer with existing orders',
                order_count: hasOrders.count
            });
        }

        db.prepare('DELETE FROM customers WHERE id = ?').run(req.params.id);
        res.json({ message: 'Customer deleted successfully', id: parseInt(req.params.id) });
    } catch (error) {
        console.error('Error deleting customer:', error);
        res.status(500).json({ error: 'Failed to delete customer' });
    }
});

module.exports = router;
