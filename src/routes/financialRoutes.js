const express = require('express');
const router = express.Router();
const {
  getAllFinancialTransactions, getFinancialSummary,
  createFinancialTransaction, reverseTransaction
} = require('../controllers/financialController');
const { protect } = require('../middleware/authMiddleware');
const { requirePagePermission, requireRole } = require('../middleware/roleMiddleware');

router.use(protect);

router.get('/', requirePagePermission('adminReports', 'read'), getAllFinancialTransactions);
router.get('/summary', requirePagePermission('adminReports', 'read'), getFinancialSummary);
router.post('/', requireRole('admin'), requirePagePermission('adminReports', 'write'), createFinancialTransaction);
router.patch('/:id/reverse', requireRole('admin'), requirePagePermission('adminReports', 'write'), reverseTransaction);

module.exports = router;
