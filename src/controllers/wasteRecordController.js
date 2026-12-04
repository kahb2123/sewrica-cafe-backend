const WasteRecord = require('../models/WasteRecord');
const Ingredient = require('../models/Ingredient');
const FinancialTransaction = require('../models/FinancialTransaction');
const Order = require('../models/Order');
const { mongoose } = require('mongoose');

// @desc    Get all waste records
// @route   GET /api/waste-records
// @access  Private (admin, supply_chain, cook)
const getAllWasteRecords = async (req, res) => {
  try {
    const { ingredient, reason, start, end, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (ingredient) filter.ingredient = ingredient;
    if (reason) filter.reason = reason;
    if (start || end) {
      filter.date = {};
      if (start) filter.date.$gte = new Date(start);
      if (end) filter.date.$lte = new Date(end);
    }
    const skip = (Number(page) - 1) * Number(limit);
    const records = await WasteRecord.find(filter)
      .populate('ingredient', 'name unit')
      .populate('responsibleEmployee', 'name')
      .populate('order', 'orderNumber dailyOrderNumber')
      .sort({ date: -1 })
      .skip(skip)
      .limit(Number(limit));
    const total = await WasteRecord.countDocuments(filter);
    res.json({
      success: true,
      data: records,
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load waste records' });
  }
};

// @desc    Create a waste record (removes stock from ingredient)
// @route   POST /api/waste-records
// @access  Private (admin, supply_chain, cook)
const createWasteRecord = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const {
      ingredient, quantity, unit, unitCost, reason, reasonLabel,
      date, notes, order, orderNumber
    } = req.body;

    if (!ingredient) return res.status(400).json({ success: false, message: 'Ingredient is required' });
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ success: false, message: 'Quantity must be greater than 0' });
    }
    const validReasons = ['expired', 'damaged', 'waste', 'preparation_loss', 'stock_discrepancy', 'other'];
    if (!validReasons.includes(reason)) {
      return res.status(400).json({ success: false, message: 'Invalid waste reason' });
    }

    const ingredientDoc = await Ingredient.findById(ingredient).session(session);
    if (!ingredientDoc) {
      const error = new Error('Ingredient not found');
      error.statusCode = 404;
      throw error;
    }
    if (Number(ingredientDoc.quantity) < qty) {
      return res.status(400).json({
        success: false,
        message: `Insufficient stock: only ${ingredientDoc.quantity} ${ingredientDoc.unit} available`
      });
    }

    const unitCostNum = Number(unitCost) || Number(ingredientDoc.avgCost) || 0;
    const totalLossValue = round2(qty * unitCostNum);

    const waste = await WasteRecord.create([{
      ingredient,
      ingredientName: ingredientDoc.name,
      unit: unit || ingredientDoc.unit,
      unitAbbreviation: '',
      quantity: qty,
      unitCost: unitCostNum,
      totalLossValue,
      reason,
      reasonLabel: reasonLabel || '',
      date: date ? new Date(date) : new Date(),
      responsibleEmployee: req.user._id,
      responsibleEmployeeName: req.user.name || '',
      notes: notes || '',
      order: order || null,
      orderNumber: orderNumber || ''
    }], { session });

    ingredientDoc.quantity = Number(ingredientDoc.quantity) - qty;
    await ingredientDoc.save({ session });

    // Record financial transaction (cogs)
    await FinancialTransaction.create([{
      transactionNumber: `FIN-${Date.now()}`,
      type: 'cogs',
      category: 'ingredients',
      description: `Waste: ${reason} - ${qty} of ${ingredientDoc.name}`,
      amount: round2(totalLossValue),
      currency: 'ETB',
      date: new Date(),
      paymentMethod: 'cash',
      referenceType: 'waste_record',
      referenceId: waste[0]._id,
      referenceNumber: orderNumber || '',
      recordedBy: req.user._id,
      recordedByName: req.user.name || ''
    }], { session });

    await session.commitTransaction();

    const saved = await WasteRecord.findById(waste[0]._id)
      .populate('ingredient', 'name unit')
      .populate('responsibleEmployee', 'name');
    res.status(201).json({ success: true, data: saved, ingredient: ingredientDoc });
  } catch (error) {
    await session.abortTransaction();
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to create waste record' });
  } finally {
    session.endSession();
  }
};

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

module.exports = { getAllWasteRecords, createWasteRecord };
