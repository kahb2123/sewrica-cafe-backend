const mongoose = require('mongoose');

const taxSettingsSchema = new mongoose.Schema({
  businessName: {
    type: String,
    trim: true,
    default: ''
  },
  tin: {
    type: String,
    trim: true,
    default: '',
    description: 'Tax Identification Number'
  },
  vatRegistrationStatus: {
    type: String,
    enum: ['registered', 'not_registered', 'exempt'],
    default: 'not_registered'
  },
  vatRegistrationNumber: {
    type: String,
    trim: true,
    default: ''
  },
  vatRate: {
    type: Number,
    min: 0,
    max: 100,
    default: 15,
    description: 'VAT rate percentage (standard 15% under VAT Proclamation 1341/2024)'
  },
  taxPeriod: {
    type: String,
    enum: ['monthly', 'quarterly', 'yearly'],
    default: 'monthly'
  },
  taxpayerCategory: {
    type: String,
    trim: true,
    default: ''
  },
  priceIncludesTax: {
    type: Boolean,
    default: true,
    description: 'Whether selling prices are tax-inclusive'
  },
  withholdingTaxRate: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  effectiveDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  updatedByName: {
    type: String,
    trim: true,
    default: ''
  }
}, { timestamps: true });

taxSettingsSchema.index({ isActive: 1 });
taxSettingsSchema.index({ effectiveDate: -1 });

module.exports = mongoose.model('TaxSettings', taxSettingsSchema);
