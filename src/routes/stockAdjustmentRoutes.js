const express = require('express');
const router = express.Router();
const {
  getAllStockAdjustments, createStockAdjustment
} = require('../controllers/stockAdjustmentController');
const { protect } = require('../middleware/authMiddleware');
const { requirePagePermission, requireRole } = require('../middleware/roleMiddleware');

router.use(protect);

router.get('/', requirePagePermission('adminIngredients', 'read'), getAllStockAdjustments);
router.post('/', requireRole('admin', 'supply_chain'), requirePagePermission('adminIngredients', 'write'), createStockAdjustment);

module.exports = router;
