const mongoose = require('mongoose');

const materialRequestSchema = new mongoose.Schema({
  material: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DeliveryMaterial',
    required: true
  },
  materialName: {
    type: String,
    required: true
  },
  materialCategory: {
    type: String,
    default: ''
  },
  customCategory: {
    type: String,
    default: ''
  },
  unitPrice: {
    type: Number,
    default: 0,
    min: 0
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  orderNumber: {
    type: String,
    required: true
  },
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    default: null
  },
  requestedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  requestedByName: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'fulfilled', 'returned', 'cancelled'],
    default: 'pending'
  },
  notes: {
    type: String,
    default: ''
  },
  fulfilledBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  fulfilledByName: {
    type: String,
    default: ''
  },
  fulfilledAt: Date,
  returnedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  returnedByName: {
    type: String,
    default: ''
  },
  returnedAt: Date
}, { timestamps: true });

materialRequestSchema.index({ requestedBy: 1, createdAt: -1 });
materialRequestSchema.index({ orderNumber: 1 });
materialRequestSchema.index({ status: 1, createdAt: -1 });
materialRequestSchema.index({ material: 1 });

module.exports = mongoose.model('MaterialRequest', materialRequestSchema);
