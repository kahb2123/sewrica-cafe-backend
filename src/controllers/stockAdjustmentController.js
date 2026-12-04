const StockAdjustment = require('../models/StockAdjustment');
const Ingredient = require('../models/Ingredient');
const FinancialTransaction = require('../models/FinancialTransaction');
const { mongoose } = require('mongoose');

// @desc    Get all stock adjustments
// @route   GET /api/stock-adjustments
// @access  Private (admin, supply_chain)
const getAllStockAdjustments = async (req, res) => {
  try {
    const { ingredient, adjustmentType, reason, start, end, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (ingredient) filter.ingredient = ingredient;
    if (adjustmentType) filter.adjustmentType = adjustmentType;
    if (reason) filter.reason = reason;
    if (start || end) {
      filter.date = {};
      if (start) filter.date.$gte = new Date(start);
      if (end) filter.date.$lte = new Date(end);
    }
    const skip = (Number(page) - 1) * Number(limit);
    const adjustments = await StockAdjustment.find(filter)
      .populate('ingredient', 'name unit')
      .populate('performedBy', 'name')
      .sort({ date: -1 })
      .skip(skip)
      .limit(Number(limit));
    const total = await StockAdjustment.countDocuments(filter);
    res.json({
      success: true,
      data: adjustments,
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load stock adjustments' });
  }
};

// @desc    Create a stock adjustment
// @route   POST /api/stock-adjustments
// @access  Private (admin, supply_chain)
const createStockAdjustment = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const {
      ingredient, adjustmentType, quantity, unit, unitCost, reason, reasonLabel,
      date, notes
    } = req.body;

    if (!ingredient) return res.status(400).json({ success: false, message: 'Ingredient is required' });
    if (!adjustmentType || !['increase', 'decrease'].includes(adjustmentType)) {
      return res.status(400).json({ success: false, message: 'Valid adjustment type is required' });
    }
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ success: false, message: 'Quantity must be greater than 0' });
    }

    const ingredientDoc = await Ingredient.findById(ingredient).session(session);
    if (!ingredientDoc) {
      const error = new Error('Ingredient not found');
      error.statusCode = 404;
      throw error;
    }

    const previousQuantity = Number(ingredientDoc.quantity);
    let newQuantity;
    if (adjustmentType === 'increase') {
      newQuantity = previousQuantity + qty;
    } else {
      newQuantity = previousQuantity - qty;
      if (newQuantity < 0) {
        return res.status(400).json({ success: false, message: `Insufficient stock: only ${previousQuantity} available` });
      }
    }

    const unitCostNum = Number(unitCost) || 0;
    const totalValue = round2(qty * unitCostNum);

    const adjustment = await StockAdjustment.create([{
      ingredient,
      ingredientName: ingredientDoc.name,
      unit: unit || ingredientDoc.unit,
      unitAbbreviation: '',
      quantity: qty,
      adjustmentType,
      unitCost: unitCostNum,
      totalValue,
      reason,
      reasonLabel: reasonLabel || '',
      previousQuantity,
      newQuantity,
      date: date ? new Date(date) : new Date(),
      performedBy: req.user._id,
      performedByName: req.user.name || '',
      notes: notes || ''
    }], { session });

    ingredientDoc.quantity = newQuantity;
    if (adjustmentType === 'increase' && unitCostNum > 0) {
      // Update weighted average cost on increase
      const prevQty = previousQuantity;
      ingredientDoc.avgCost = round2(((prevQty * Number(ingredientDoc.avgCost || 0)) + (qty * unitCostNum)) / newQuantity);
    }
    ingredientDoc.unitPrice = unitCostNum || ingredientDoc.unitPrice;
    await ingredientDoc.save({ session });

    // Record financial transaction for stock value change
    const finType = adjustmentType === 'increase' ? 'purchase' : 'adjustment';
    await FinancialTransaction.create([{
      transactionNumber: `FIN-${Date.now()}`,
      type: finType,
      category: 'ingredients',
      description: `Stock adjustment: ${adjustmentType} ${qty} of ${ingredientDoc.name}`,
      amount: round2(totalValue),
      currency: 'ETB',
      date: new Date(),
      paymentMethod: 'cash',
      referenceType: 'stock_adjustment',
      referenceId: adjustment[0]._id,
      referenceNumber: '',
      recordedBy: req.user._id,
      recordedByName: req.user.name || ''
    }], { session });

    await session.commitTransaction();

    const saved = await StockAdjustment.findById(adjustment[0]._id)
      .populate('ingredient', 'name unit')
      .populate('performedBy', 'name');
    res.status(201).json({ success: true, data: saved, ingredient: ingredientDoc });
  } catch (error) {
    await session.abortTransaction();
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to create stock adjustment' });
  } finally {
    session.endSession();
  }
};

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

module.exports = { getAllStockAdjustments, createStockAdjustment };
