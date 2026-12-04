const express = require('express');
const router = express.Router();
const {
  getTaxSettings, createTaxSettings,
  getTaxRates, createTaxRate,
  getTaxPeriods, createTaxPeriod, closeTaxPeriod,
  getTaxTransactions, createTaxTransaction, getTaxSummary
} = require('../controllers/taxController');
const { protect } = require('../middleware/authMiddleware');
const { requirePagePermission, requireRole } = require('../middleware/roleMiddleware');

router.use(protect);

// Tax settings
router.get('/settings', requirePagePermission('adminReports', 'read'), getTaxSettings);
router.post('/settings', requireRole('admin'), requirePagePermission('adminReports', 'write'), createTaxSettings);

// Tax rates
router.get('/rates', requirePagePermission('adminReports', 'read'), getTaxRates);
router.post('/rates', requireRole('admin'), requirePagePermission('adminReports', 'write'), createTaxRate);

// Tax periods
router.get('/periods', requirePagePermission('adminReports', 'read'), getTaxPeriods);
router.post('/periods', requireRole('admin'), requirePagePermission('adminReports', 'write'), createTaxPeriod);
router.patch('/periods/:id/close', requireRole('admin'), requirePagePermission('adminReports', 'write'), closeTaxPeriod);

// Tax transactions
router.get('/transactions', requirePagePermission('adminReports', 'read'), getTaxTransactions);
router.post('/transactions', requireRole('admin'), requirePagePermission('adminReports', 'write'), createTaxTransaction);
router.get('/summary/:periodId', requirePagePermission('adminReports', 'read'), getTaxSummary);

module.exports = router;
