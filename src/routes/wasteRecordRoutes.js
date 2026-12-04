const express = require('express');
const router = express.Router();
const {
  getAllWasteRecords, createWasteRecord
} = require('../controllers/wasteRecordController');
const { protect } = require('../middleware/authMiddleware');
const { requirePagePermission, requireRole } = require('../middleware/roleMiddleware');

router.use(protect);

router.get('/', requirePagePermission('adminIngredients', 'read'), getAllWasteRecords);
router.post('/', requireRole('admin', 'supply_chain', 'cook'), requirePagePermission('adminIngredients', 'write'), createWasteRecord);

module.exports = router;
