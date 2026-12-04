const TaxSettings = require('../models/TaxSettings');
const TaxRate = require('../models/TaxRate');
const TaxPeriod = require('../models/TaxPeriod');
const TaxTransaction = require('../models/TaxTransaction');
const FinancialTransaction = require('../models/FinancialTransaction');

// ========== TAX SETTINGS ==========

// @desc    Get tax settings
// @route   GET /api/tax/settings
// @access  Private (admin)
const getTaxSettings = async (req, res) => {
  try {
    const settings = await TaxSettings.findOne({ isActive: true }).sort({ effectiveDate: -1 });
    if (!settings) {
      return res.status(404).json({ success: false, message: 'No tax settings configured' });
    }
    res.json({ success: true, data: settings });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load tax settings' });
  }
};

// @desc    Create/update tax settings
// @route   POST /api/tax/settings
// @access  Private (admin)
const createTaxSettings = async (req, res) => {
  try {
    const { businessName, tin, vatRegistrationStatus, vatRegistrationNumber, vatRate, taxPeriod, taxpayerCategory, priceIncludesTax, withholdingTaxRate, notes } = req.body;

    // Deactivate previous settings
    await TaxSettings.updateMany({}, { isActive: false });

    const settings = await TaxSettings.create({
      businessName: businessName || '',
      tin: tin || '',
      vatRegistrationStatus: vatRegistrationStatus || 'not_registered',
      vatRegistrationNumber: vatRegistrationNumber || '',
      vatRate: Number(vatRate) || 15,
      taxPeriod: taxPeriod || 'monthly',
      taxpayerCategory: taxpayerCategory || '',
      priceIncludesTax: priceIncludesTax !== false,
      withholdingTaxRate: Number(withholdingTaxRate) || 0,
      effectiveDate: new Date(),
      isActive: true,
      updatedBy: req.user._id,
      updatedByName: req.user.name || '',
      notes: notes || ''
    });

    res.status(201).json({ success: true, data: settings });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to save tax settings' });
  }
};

// ========== TAX RATES ==========

// @desc    Get all tax rates
// @route   GET /api/tax/rates
// @access  Private (admin)
const getTaxRates = async (req, res) => {
  try {
    const { taxType } = req.query;
    const filter = {};
    if (taxType) filter.taxType = taxType;
    const rates = await TaxRate.find(filter).sort({ taxType: 1, effectiveFrom: -1 });
    res.json({ success: true, data: rates });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load tax rates' });
  }
};

// @desc    Create a tax rate
// @route   POST /api/tax/rates
// @access  Private (admin)
const createTaxRate = async (req, res) => {
  try {
    const { taxType, rate, effectiveFrom, effectiveTo, legalReference, notes } = req.body;
    if (!taxType || !['vat', 'income', 'withholding', 'other'].includes(taxType)) {
      return res.status(400).json({ success: false, message: 'Valid tax type is required' });
    }
    const rateNum = Number(rate);
    if (!Number.isFinite(rateNum) || rateNum < 0 || rateNum > 100) {
      return res.status(400).json({ success: false, message: 'Rate must be between 0 and 100' });
    }

    const taxRate = await TaxRate.create({
      taxType,
      rate: rateNum,
      effectiveFrom: new Date(effectiveFrom),
      effectiveTo: effectiveTo ? new Date(effectiveTo) : null,
      isActive: true,
      legalReference: legalReference || '',
      notes: notes || '',
      createdBy: req.user._id
    });

    res.status(201).json({ success: true, data: taxRate });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create tax rate' });
  }
};

// ========== TAX PERIODS ==========

// @desc    Get all tax periods
// @route   GET /api/tax/periods
// @access  Private (admin)
const getTaxPeriods = async (req, res) => {
  try {
    const { periodType, status } = req.query;
    const filter = {};
    if (periodType) filter.periodType = periodType;
    if (status) filter.status = status;
    const periods = await TaxPeriod.find(filter).sort({ startDate: -1 });
    res.json({ success: true, data: periods });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load tax periods' });
  }
};

// @desc    Create a tax period
// @route   POST /api/tax/periods
// @access  Private (admin)
const createTaxPeriod = async (req, res) => {
  try {
    const { periodKey, periodType, startDate, endDate, notes } = req.body;
    if (!periodKey || !periodType || !startDate || !endDate) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }
    const period = await TaxPeriod.create({
      periodKey,
      periodType,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      status: 'open',
      notes: notes || ''
    });
    res.status(201).json({ success: true, data: period });
  } catch (error) {
    const status = error.code === 11000 ? 409 : 500;
    res.status(status).json({ success: false, message: error.code === 11000 ? 'Tax period already exists' : 'Failed to create tax period' });
  }
};

// @desc    Close/file a tax period
// @route   PATCH /api/tax/periods/:id/close
// @access  Private (admin)
const closeTaxPeriod = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['closed', 'filed'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }
    const period = await TaxPeriod.findByIdAndUpdate(
      req.params.id,
      { status, filedDate: status === 'filed' ? new Date() : undefined, filedBy: req.user._id },
      { new: true }
    );
    if (!period) return res.status(404).json({ success: false, message: 'Tax period not found' });
    res.json({ success: true, data: period });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update tax period' });
  }
};

// ========== TAX TRANSACTIONS ==========

// @desc    Get all tax transactions
// @route   GET /api/tax/transactions
// @access  Private (admin)
const getTaxTransactions = async (req, res) => {
  try {
    const { taxPeriod, transactionType, start, end, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (taxPeriod) filter.taxPeriod = taxPeriod;
    if (transactionType) filter.transactionType = transactionType;
    if (start || end) {
      filter.transactionDate = {};
      if (start) filter.transactionDate.$gte = new Date(start);
      if (end) filter.transactionDate.$lte = new Date(end);
    }
    const skip = (Number(page) - 1) * Number(limit);
    const transactions = await TaxTransaction.find(filter)
      .populate('taxPeriod', 'periodKey')
      .sort({ transactionDate: -1 })
      .skip(skip)
      .limit(Number(limit));
    const total = await TaxTransaction.countDocuments(filter);
    res.json({
      success: true,
      data: transactions,
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load tax transactions' });
  }
};

// @desc    Create a tax transaction
// @route   POST /api/tax/transactions
// @access  Private (admin)
const createTaxTransaction = async (req, res) => {
  try {
    const {
      taxPeriod, transactionType, referenceType, referenceId, referenceNumber,
      customerTin, taxableAmount, vatRate, vatAmount, isExempt, isZeroRated,
      isInputTaxEligible, transactionDate, invoiceNumber, fiscalReceiptReference
    } = req.body;

    if (!taxPeriod || !transactionType || !referenceType || !referenceId) {
      return res.status(400).json({ success: false, message: 'All required fields must be provided' });
    }
    const taxableAmt = Number(taxableAmount);
    const vatRateNum = Number(vatRate);
    const vatAmt = Number(vatAmount);
    if (!Number.isFinite(taxableAmt) || taxableAmt < 0) {
      return res.status(400).json({ success: false, message: 'Valid taxable amount is required' });
    }

    const taxTransaction = await TaxTransaction.create({
      taxPeriod,
      transactionType,
      referenceType,
      referenceId,
      referenceNumber: referenceNumber || '',
      customerTin: customerTin || '',
      taxableAmount: taxableAmt,
      vatRate: vatRateNum,
      vatAmount: vatAmt,
      isExempt: isExempt === true,
      isZeroRated: isZeroRated === true,
      isInputTaxEligible: isInputTaxEligible === true,
      transactionDate: new Date(transactionDate),
      invoiceNumber: invoiceNumber || '',
      fiscalReceiptReference: fiscalReceiptReference || '',
      createdBy: req.user._id
    });

    res.status(201).json({ success: true, data: taxTransaction });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create tax transaction' });
  }
};

// @desc    Get tax summary report for a period
// @route   GET /api/tax/summary/:periodId
// @access  Private (admin)
const getTaxSummary = async (req, res) => {
  try {
    const period = await TaxPeriod.findById(req.params.periodId);
    if (!period) return res.status(404).json({ success: false, message: 'Tax period not found' });

    const [summary] = await TaxTransaction.aggregate([
      { $match: { taxPeriod: period._id } },
      {
        $group: {
          _id: null,
          totalTaxableSales: { $sum: { $cond: [{ $eq: ['$transactionType', 'sale'] }, '$taxableAmount', 0] } },
          totalVatOutput: { $sum: { $cond: [{ $eq: ['$transactionType', 'sale'] }, '$vatAmount', 0] } },
          totalVatInput: { $sum: { $cond: [{ $and: [{ $eq: ['$transactionType', 'purchase'] }, { $eq: ['$isInputTaxEligible', true] }] }, '$vatAmount', 0] } },
          totalExemptSales: { $sum: { $cond: [{ $and: [{ $eq: ['$transactionType', 'sale'] }, { $eq: ['$isExempt', true] }] }, '$taxableAmount', 0] } },
          totalZeroRatedSales: { $sum: { $cond: [{ $and: [{ $eq: ['$transactionType', 'sale'] }, { $eq: ['$isZeroRated', true] }] }, '$taxableAmount', 0] } },
          count: { $sum: 1 }
        }
      }
    ]);

    const vatPayable = Math.max(0, (summary && summary.totalVatOutput || 0) - (summary && summary.totalVatInput || 0));

    res.json({
      success: true,
      data: {
        period: { periodKey: period.periodKey, startDate: period.startDate, endDate: period.endDate, status: period.status },
        ...(summary || {}),
        vatPayable: round2(vatPayable)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to get tax summary' });
  }
};

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

module.exports = {
  getTaxSettings,
  createTaxSettings,
  getTaxRates,
  createTaxRate,
  getTaxPeriods,
  createTaxPeriod,
  closeTaxPeriod,
  getTaxTransactions,
  createTaxTransaction,
  getTaxSummary
};
