const express = require('express');
const router = express.Router();
const {
  getAllSupplierPayments, createSupplierPayment
} = require('../controllers/supplierPaymentController');
const { protect } = require('../middleware/authMiddleware');
const { requirePagePermission, requireRole } = require('../middleware/roleMiddleware');

router.use(protect);

router.get('/', requirePagePermission('adminIngredients', 'read'), getAllSupplierPayments);
router.post('/', requireRole('admin', 'supply_chain'), requirePagePermission('adminIngredients', 'write'), createSupplierPayment);

module.exports = router;
