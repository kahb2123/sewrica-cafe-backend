const mongoose = require('mongoose');

const purchaseSchema = new mongoose.Schema({
  quantity: { type: Number, required: true, min: 0.01 },
  unitCost: { type: Number, min: 0, default: 0 },
  supplier: { type: String, trim: true, default: '' },
  purchasedAt: { type: Date, default: Date.now },
  purchasedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { _id: true });

const ingredientSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  unit: { type: String, required: true, trim: true, enum: ['piece', 'kg', 'g', 'liter', 'ml', 'pack', 'box'] },
  quantity: { type: Number, min: 0, default: 0 },
  unitPrice: { type: Number, min: 0, default: 0 },
  reorderLevel: { type: Number, min: 0, default: 0 },
  purchases: { type: [purchaseSchema], default: [] },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'IngredientCategory', default: null },
  supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null },
  avgCost: { type: Number, min: 0, default: 0 },
  expirationDate: { type: Date, default: null },
  isArchived: { type: Boolean, default: false },
  archivedAt: Date,
  archivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  archivedByName: { type: String, trim: true, default: '' },
  archiveReason: { type: String, trim: true, default: '' }
}, { timestamps: true });

ingredientSchema.index({ name: 1 }, { unique: true });

ingredientSchema.virtual('totalPrice').get(function () {
  return Number(this.unitPrice || 0) * Number(this.quantity || 0);
});

ingredientSchema.set('toJSON', { virtuals: true });
ingredientSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Ingredient', ingredientSchema);