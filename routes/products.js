const express = require('express');
const router = express.Router();

// GET all products
router.get('/', (req, res) => {
    res.json({ message: "List of all products" });
});

// GET single product
router.get('/:id', (req, res) => {
    res.json({ message: `Details for product ${req.params.id}` });
});

// POST new product
router.post('/', (req, res) => {
    res.json({ message: "Create new product" });
});

// PUT update product
router.put('/:id', (req, res) => {
    res.json({ message: `Update product ${req.params.id}` });
});

// DELETE product
router.delete('/:id', (req, res) => {
    res.json({ message: `Delete product ${req.params.id}` });
});

module.exports = router;
