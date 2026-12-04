const mongoose = require('mongoose');

const taxTransactionSchema = new mongoose.Schema({
  taxPeriod: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxPeriod',
    required: true
  },
  transactionType: {
    type: String,
    enum: ['sale', 'purchase', 'expense', 'payment'],
    required: true
  },
  referenceType: {
    type: String,
    enum: ['order', 'expense', 'purchase_order', 'manual'],
    required: true
  },
  referenceId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  referenceNumber: {
    type: String,
    trim: true,
    default: ''
  },
  customerTin: {
    type: String,
    trim: true,
    default: ''
  },
  taxableAmount: {
    type: Number,
    required: true,
    min: 0
  },
  vatRate: {
    type: Number,
    required: true,
    min: 0
  },
  vatAmount: {
    type: Number,
    required: true,
    min: 0
  },
  isExempt: {
    type: Boolean,
    default: false
  },
  isZeroRated: {
    type: Boolean,
    default: false
  },
  isInputTaxEligible: {
    type: Boolean,
    default: false,
    description: 'Whether input VAT can be claimed'
  },
  transactionDate: {
    type: Date,
    required: true
  },
  invoiceNumber: {
    type: String,
    trim: true,
    default: ''
  },
  fiscalReceiptReference: {
    type: String,
    trim: true,
    default: ''
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, { timestamps: true });

taxTransactionSchema.index({ taxPeriod: 1, transactionType: 1 });
taxTransactionSchema.index({ referenceType: 1, referenceId: 1 });
taxTransactionSchema.index({ transactionDate: -1 });

module.exports = mongoose.model('TaxTransaction', taxTransactionSchema);
