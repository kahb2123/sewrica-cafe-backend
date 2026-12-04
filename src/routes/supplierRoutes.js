const express = require('express');
const router = express.Router();
const {
  getAllSuppliers, createSupplier, updateSupplier, deleteSupplier
} = require('../controllers/supplierController');
const { protect } = require('../middleware/authMiddleware');
const { requirePagePermission, requireRole } = require('../middleware/roleMiddleware');

router.use(protect);

router.get('/', requirePagePermission('adminIngredients', 'read'), getAllSuppliers);
router.post('/', requireRole('admin'), requirePagePermission('adminIngredients', 'write'), createSupplier);
router.patch('/:id', requireRole('admin'), requirePagePermission('adminIngredients', 'write'), updateSupplier);
router.delete('/:id', requireRole('admin'), requirePagePermission('adminIngredients', 'write'), deleteSupplier);

module.exports = router;
