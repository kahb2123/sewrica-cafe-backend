const mongoose = require('mongoose');

const taxPeriodSchema = new mongoose.Schema({
  periodKey: {
    type: String,
    required: true,
    unique: true,
    description: 'e.g. 2026-12 for monthly, 2026-Q4 for quarterly, 2026 for yearly'
  },
  periodType: {
    type: String,
    enum: ['monthly', 'quarterly', 'yearly'],
    required: true
  },
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['open', 'closed', 'filed'],
    default: 'open'
  },
  vatOutput: {
    type: Number,
    min: 0,
    default: 0
  },
  vatInput: {
    type: Number,
    min: 0,
    default: 0
  },
  vatPayable: {
    type: Number,
    min: 0,
    default: 0
  },
  taxableSales: {
    type: Number,
    min: 0,
    default: 0
  },
  exemptSales: {
    type: Number,
    min: 0,
    default: 0
  },
  zeroRatedSales: {
    type: Number,
    min: 0,
    default: 0
  },
  estimatedIncomeTax: {
    type: Number,
    min: 0,
    default: 0
  },
  filedDate: Date,
  filedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  }
}, { timestamps: true });

taxPeriodSchema.index({ periodKey: 1 }, { unique: true });
taxPeriodSchema.index({ periodType: 1, status: 1 });
taxPeriodSchema.index({ startDate: 1, endDate: 1 });

module.exports = mongoose.model('TaxPeriod', taxPeriodSchema);
