const mongoose = require('mongoose');

const deliveryMaterialSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: ''
  },
  category: {
    type: String,
    enum: ['thermal_bag', 'packaging', 'utensils', 'container', 'other'],
    default: 'other'
  },
  customCategory: {
    type: String,
    default: '',
    trim: true
  },
  price: {
    type: Number,
    default: 0,
    min: 0
  },
  quantityInStock: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  createdByName: {
    type: String,
    default: ''
  }
}, { timestamps: true });

deliveryMaterialSchema.index({ isActive: 1, category: 1 });
deliveryMaterialSchema.index({ name: 1 });

module.exports = mongoose.model('DeliveryMaterial', deliveryMaterialSchema);
