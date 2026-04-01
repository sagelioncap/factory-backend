const express = require('express');
const router = express.Router();

// GET all customers
router.get('/', (req, res) => {
    res.json({ message: "List of all customers" });
});

// GET single customer
router.get('/:id', (req, res) => {
    res.json({ message: `Details for customer ${req.params.id}` });
});

// POST new customer (register)
router.post('/', (req, res) => {
    res.json({ message: "Register new customer" });
});

// PUT update customer profile
router.put('/:id', (req, res) => {
    res.json({ message: `Update customer profile ${req.params.id}` });
});

module.exports = router;
