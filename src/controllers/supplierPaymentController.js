const SupplierPayment = require('../models/SupplierPayment');
const PurchaseOrder = require('../models/PurchaseOrder');
const FinancialTransaction = require('../models/FinancialTransaction');
const { mongoose } = require('mongoose');

// @desc    Get all supplier payments
// @route   GET /api/supplier-payments
// @access  Private (admin, supply_chain)
const getAllSupplierPayments = async (req, res) => {
  try {
    const { supplier, start, end, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (supplier) filter.supplier = supplier;
    if (start || end) {
      filter.paymentDate = {};
      if (start) filter.paymentDate.$gte = new Date(start);
      if (end) filter.paymentDate.$lte = new Date(end);
    }
    const skip = (Number(page) - 1) * Number(limit);
    const payments = await SupplierPayment.find(filter)
      .populate('supplier', 'name')
      .populate('purchaseOrder', 'purchaseOrderNumber')
      .populate('recordedBy', 'name')
      .sort({ paymentDate: -1 })
      .skip(skip)
      .limit(Number(limit));
    const total = await SupplierPayment.countDocuments(filter);
    res.json({
      success: true,
      data: payments,
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load supplier payments' });
  }
};

// @desc    Create a supplier payment
// @route   POST /api/supplier-payments
// @access  Private (admin, supply_chain)
const createSupplierPayment = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const { supplier, amount, paymentMethod, paymentDate, referenceNumber, notes, purchaseOrder } = req.body;

    if (!supplier) return res.status(400).json({ success: false, message: 'Supplier is required' });
    const amountNum = Number(amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      return res.status(400).json({ success: false, message: 'Amount must be greater than 0' });
    }

    const supplierDoc = await Supplier.findById(supplier).session(session);
    if (!supplierDoc) {
      const error = new Error('Supplier not found');
      error.statusCode = 404;
      throw error;
    }

    const payment = await SupplierPayment.create([{
      supplier,
      supplierName: supplierDoc.name,
      purchaseOrder: purchaseOrder || null,
      purchaseOrderNumber: '',
      amount: amountNum,
      paymentMethod: paymentMethod || 'cash',
      paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
      referenceNumber: referenceNumber || '',
      notes: notes || '',
      recordedBy: req.user._id,
      recordedByName: req.user.name || ''
    }], { session });

    // Update purchase order payment status if linked
    if (purchaseOrder) {
      const po = await PurchaseOrder.findById(purchaseOrder).session(session);
      if (po) {
        po.amountPaid = Number(po.amountPaid || 0) + amountNum;
        po.paymentStatus = po.amountPaid >= po.totalAmount ? 'paid' : 'partial';
        await po.save({ session });
      }
    }

    // Record financial transaction
    await FinancialTransaction.create([{
      transactionNumber: `FIN-${Date.now()}`,
      type: 'payment_made',
      category: 'suppliers',
      description: `Payment to ${supplierDoc.name}`,
      amount: amountNum,
      currency: 'ETB',
      date: new Date(),
      paymentMethod: paymentMethod || 'cash',
      referenceType: 'supplier_payment',
      referenceId: payment[0]._id,
      referenceNumber: referenceNumber || '',
      recordedBy: req.user._id,
      recordedByName: req.user.name || ''
    }], { session });

    await session.commitTransaction();

    const saved = await SupplierPayment.findById(payment[0]._id)
      .populate('supplier', 'name')
      .populate('recordedBy', 'name');
    res.status(201).json({ success: true, data: saved });
  } catch (error) {
    await session.abortTransaction();
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to create supplier payment' });
  } finally {
    session.endSession();
  }
};

const Supplier = require('../models/Supplier');

module.exports = { getAllSupplierPayments, createSupplierPayment };
