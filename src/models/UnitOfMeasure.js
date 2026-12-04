const mongoose = require('mongoose');

const unitOfMeasureSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    unique: true
  },
  abbreviation: {
    type: String,
    required: true,
    trim: true,
    unique: true,
    uppercase: true
  },
  type: {
    type: String,
    enum: ['weight', 'volume', 'count'],
    required: true
  },
  baseUnit: {
    type: String,
    enum: ['g', 'ml', 'piece'],
    required: true
  },
  conversionFactor: {
    type: Number,
    required: true,
    min: 0,
    default: 1,
    description: 'Multiply quantity in this unit by this factor to get base unit quantity'
  },
  isSystem: {
    type: Boolean,
    default: false,
    description: 'System units cannot be deleted'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, { timestamps: true });

unitOfMeasureSchema.index({ abbreviation: 1 }, { unique: true });
unitOfMeasureSchema.index({ type: 1, isActive: 1 });

module.exports = mongoose.model('UnitOfMeasure', unitOfMeasureSchema);
