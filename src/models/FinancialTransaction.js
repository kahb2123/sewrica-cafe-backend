const mongoose = require('mongoose');

const financialTransactionSchema = new mongoose.Schema({
  transactionNumber: {
    type: String,
    required: true,
    unique: true
  },
  type: {
    type: String,
    enum: ['sale', 'cogs', 'expense', 'purchase', 'payment_received', 'payment_made', 'adjustment', 'tax_payment', 'refund'],
    required: true
  },
  category: {
    type: String,
    trim: true,
    default: ''
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  currency: {
    type: String,
    default: 'ETB',
    uppercase: true
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'card', 'tele_birr', 'bank', 'mobile_money', 'bank_transfer'],
    default: 'cash'
  },
  referenceType: {
    type: String,
    enum: ['order', 'expense', 'purchase_order', 'supplier_payment', 'waste_record', 'stock_adjustment', 'manual'],
    default: 'manual'
  },
  referenceId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null,
    refPath: 'referenceType'
  },
  referenceNumber: {
    type: String,
    trim: true,
    default: ''
  },
  recordedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  recordedByName: {
    type: String,
    required: true,
    trim: true
  },
  isReversed: {
    type: Boolean,
    default: false
  },
  reversalOf: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FinancialTransaction',
    default: null
  },
  reversalReason: {
    type: String,
    trim: true,
    default: ''
  }
}, { timestamps: true });

financialTransactionSchema.index({ transactionNumber: 1 }, { unique: true });
financialTransactionSchema.index({ type: 1, date: -1 });
financialTransactionSchema.index({ date: -1 });
financialTransactionSchema.index({ referenceType: 1, referenceId: 1 });

module.exports = mongoose.model('FinancialTransaction', financialTransactionSchema);
