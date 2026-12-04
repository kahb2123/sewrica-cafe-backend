const mongoose = require('mongoose');

const unitConversionSchema = new mongoose.Schema({
  fromUnit: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'UnitOfMeasure',
    required: true
  },
  toUnit: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'UnitOfMeasure',
    required: true
  },
  factor: {
    type: Number,
    required: true,
    min: 0,
    description: 'Multiply quantity in fromUnit by this factor to get toUnit quantity'
  },
  isSystem: {
    type: Boolean,
    default: false,
    description: 'System conversions cannot be deleted'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, { timestamps: true });

unitConversionSchema.index({ fromUnit: 1, toUnit: 1 }, { unique: true });

module.exports = mongoose.model('UnitConversion', unitConversionSchema);
