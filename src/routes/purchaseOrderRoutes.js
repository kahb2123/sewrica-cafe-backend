const express = require('express');
const router = express.Router();
const {
  getAllPurchaseOrders, getPurchaseOrder, createPurchaseOrder,
  updatePurchaseOrder, receivePurchaseOrder, cancelPurchaseOrder
} = require('../controllers/purchaseOrderController');
const { protect } = require('../middleware/authMiddleware');
const { requirePagePermission, requireRole } = require('../middleware/roleMiddleware');

router.use(protect);

router.get('/', requirePagePermission('adminIngredients', 'read'), getAllPurchaseOrders);
router.get('/:id', requirePagePermission('adminIngredients', 'read'), getPurchaseOrder);
router.post('/', requireRole('admin', 'supply_chain'), requirePagePermission('adminIngredients', 'write'), createPurchaseOrder);
router.patch('/:id', requireRole('admin', 'supply_chain'), requirePagePermission('adminIngredients', 'write'), updatePurchaseOrder);
router.patch('/:id/receive', requireRole('admin', 'supply_chain'), requirePagePermission('adminIngredients', 'write'), receivePurchaseOrder);
router.patch('/:id/cancel', requireRole('admin'), requirePagePermission('adminIngredients', 'write'), cancelPurchaseOrder);

module.exports = router;
