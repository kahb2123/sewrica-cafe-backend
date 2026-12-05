const express = require('express');
const router = express.Router();
const {
  getAllUOM, createUOM, updateUOM, deleteUOM
} = require('../controllers/unitOfMeasureController');
const { protect } = require('../middleware/authMiddleware');
const { requirePagePermission, requireRole } = require('../middleware/roleMiddleware');

router.use(protect);

router.get('/', requirePagePermission('adminIngredients', 'read'), getAllUOM);
router.post('/', requireRole('admin', 'supply_chain'), requirePagePermission('adminIngredients', 'write'), createUOM);
router.patch('/:id', requireRole('admin'), requirePagePermission('adminIngredients', 'write'), updateUOM);
router.delete('/:id', requireRole('admin'), requirePagePermission('adminIngredients', 'write'), deleteUOM);

module.exports = router;
