const mongoose = require('mongoose');

const taxRateSchema = new mongoose.Schema({
  taxType: {
    type: String,
    enum: ['vat', 'income', 'withholding', 'other'],
    required: true
  },
  rate: {
    type: Number,
    required: true,
    min: 0,
    max: 100
  },
  effectiveFrom: {
    type: Date,
    required: true
  },
  effectiveTo: {
    type: Date,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  legalReference: {
    type: String,
    trim: true,
    default: '',
    description: 'e.g. VAT Proclamation 1341/2024'
  },
  notes: {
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

taxRateSchema.index({ taxType: 1, effectiveFrom: 1 });
taxRateSchema.index({ taxType: 1, isActive: 1 });

module.exports = mongoose.model('TaxRate', taxRateSchema);
