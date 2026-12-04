const mongoose = require('mongoose');

const wasteRecordSchema = new mongoose.Schema({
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
  quantity: {
    type: Number,
    required: true,
    min: 0.0001
  },
  unitCost: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  totalLossValue: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  reason: {
    type: String,
    enum: ['expired', 'damaged', 'waste', 'preparation_loss', 'stock_discrepancy', 'other'],
    required: true
  },
  reasonLabel: {
    type: String,
    trim: true,
    default: ''
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  responsibleEmployee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  responsibleEmployeeName: {
    type: String,
    required: true,
    trim: true
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  },
  order: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    default: null
  },
  orderNumber: {
    type: String,
    trim: true,
    default: ''
  }
}, { timestamps: true });

wasteRecordSchema.index({ ingredient: 1, date: -1 });
wasteRecordSchema.index({ reason: 1, date: -1 });
wasteRecordSchema.index({ date: -1 });

module.exports = mongoose.model('WasteRecord', wasteRecordSchema);
