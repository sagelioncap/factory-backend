const express = require('express');
const router = express.Router();

// GET all orders
router.get('/', (req, res) => {
    res.json({ message: "List of all orders" });
});

// GET single order
router.get('/:id', (req, res) => {
    res.json({ message: `Details for order ${req.params.id}` });
});

// POST new order (checkout)
router.post('/', (req, res) => {
    res.json({ message: "Create new order" });
});

// PUT update order status (processing, shipped, etc)
router.put('/:id', (req, res) => {
    res.json({ message: `Update status for order ${req.params.id}` });
});

module.exports = router;
