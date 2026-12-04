const mongoose = require('mongoose');

const stockAdjustmentSchema = new mongoose.Schema({
  ingredient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ingredient',
    required: true
  },
  ingredientName: {
    type: String,
    required: true,
    trim: true
  },
  unit: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'UnitOfMeasure',
    required: true
  },
  unitAbbreviation: {
    type: String,
    trim: true,
    default: ''
  },
  adjustmentType: {
    type: String,
    enum: ['increase', 'decrease'],
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 0.0001
  },
  unitCost: {
    type: Number,
    min: 0,
    default: 0
  },
  totalValue: {
    type: Number,
    min: 0,
    default: 0
  },
  reason: {
    type: String,
    enum: ['physical_count', 'correction', 'found', 'other'],
    required: true
  },
  reasonLabel: {
    type: String,
    trim: true,
    default: ''
  },
  previousQuantity: {
    type: Number,
    required: true,
    min: 0
  },
  newQuantity: {
    type: Number,
    required: true,
    min: 0
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  performedByName: {
    type: String,
    required: true,
    trim: true
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  }
}, { timestamps: true });

stockAdjustmentSchema.index({ ingredient: 1, date: -1 });
stockAdjustmentSchema.index({ adjustmentType: 1, date: -1 });
stockAdjustmentSchema.index({ date: -1 });

module.exports = mongoose.model('StockAdjustment', stockAdjustmentSchema);
