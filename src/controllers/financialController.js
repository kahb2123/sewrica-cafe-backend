const FinancialTransaction = require('../models/FinancialTransaction');

// @desc    Get all financial transactions
// @route   GET /api/financial-transactions
// @access  Private (admin, cashier)
const getAllFinancialTransactions = async (req, res) => {
  try {
    const { type, category, start, end, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (type) filter.type = type;
    if (category) filter.category = category;
    if (start || end) {
      filter.date = {};
      if (start) filter.date.$gte = new Date(start);
      if (end) filter.date.$lte = new Date(end);
    }
    const skip = (Number(page) - 1) * Number(limit);
    const transactions = await FinancialTransaction.find(filter)
      .populate('recordedBy', 'name role')
      .sort({ date: -1 })
      .skip(skip)
      .limit(Number(limit));
    const total = await FinancialTransaction.countDocuments(filter);
    res.json({
      success: true,
      data: transactions,
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load financial transactions' });
  }
};

// @desc    Get financial summary (P&L)
// @route   GET /api/financial-transactions/summary
// @access  Private (admin, cashier)
const getFinancialSummary = async (req, res) => {
  try {
    const { start, end } = req.query;
    const match = {};
    if (start || end) {
      match.date = {};
      if (start) match.date.$gte = new Date(start);
      if (end) match.date.$lte = new Date(end);
    }

    const [byType, totals] = await Promise.all([
      FinancialTransaction.aggregate([
        { $match: match },
        { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        { $sort: { total: -1 } }
      ]),
      FinancialTransaction.aggregate([
        { $match: match },
        { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } }
      ])
    ]);

    res.json({
      success: true,
      data: {
        period: { start: start || null, end: end || null },
        byType,
        totals: totals[0] || { totalAmount: 0, count: 0 }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to get financial summary' });
  }
};

// @desc    Create a manual financial transaction
// @route   POST /api/financial-transactions
// @access  Private (admin only)
const createFinancialTransaction = async (req, res) => {
  try {
    const {
      type, category, description, amount, currency, date,
      paymentMethod, referenceType, referenceId, referenceNumber
    } = req.body;

    if (!type || !description || !amount) {
      return res.status(400).json({ success: false, message: 'Type, description, and amount are required' });
    }
    const amountNum = Number(amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      return res.status(400).json({ success: false, message: 'Amount must be greater than 0' });
    }

    const transaction = await FinancialTransaction.create({
      transactionNumber: `FIN-${Date.now()}`,
      type,
      category: category || '',
      description: description.trim(),
      amount: amountNum,
      currency: currency ? currency.toUpperCase() : 'ETB',
      date: date ? new Date(date) : new Date(),
      paymentMethod: paymentMethod || 'cash',
      referenceType: referenceType || 'manual',
      referenceId: referenceId || null,
      referenceNumber: referenceNumber || '',
      recordedBy: req.user._id,
      recordedByName: req.user.name || ''
    });

    res.status(201).json({ success: true, data: transaction });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create financial transaction' });
  }
};

// @desc    Reverse a financial transaction
// @route   PATCH /api/financial-transactions/:id/reverse
// @access  Private (admin only)
const reverseTransaction = async (req, res) => {
  try {
    const { reversalReason } = req.body;
    const transaction = await FinancialTransaction.findById(req.params.id);
    if (!transaction) return res.status(404).json({ success: false, message: 'Transaction not found' });
    if (transaction.isReversed) {
      return res.status(400).json({ success: false, message: 'Transaction already reversed' });
    }

    const reversal = await FinancialTransaction.create({
      transactionNumber: `FIN-${Date.now()}`,
      type: transaction.type,
      category: transaction.category,
      description: `Reversal: ${transaction.description}`,
      amount: transaction.amount,
      currency: transaction.currency,
      date: new Date(),
      paymentMethod: transaction.paymentMethod,
      referenceType: 'manual',
      referenceId: transaction._id,
      referenceNumber: transaction.referenceNumber,
      recordedBy: req.user._id,
      recordedByName: req.user.name || '',
      isReversed: true,
      reversalOf: transaction._id,
      reversalReason: reversalReason || ''
    });

    transaction.isReversed = true;
    transaction.reversalOf = reversal._id;
    transaction.reversalReason = reversalReason || '';
    await transaction.save();

    res.json({ success: true, data: reversal });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to reverse transaction' });
  }
};

module.exports = {
  getAllFinancialTransactions,
  getFinancialSummary,
  createFinancialTransaction,
  reverseTransaction
};
