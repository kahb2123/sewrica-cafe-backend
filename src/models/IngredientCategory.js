const mongoose = require('mongoose');

const ingredientCategorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    unique: true
  },
  nameAm: {
    type: String,
    trim: true,
    default: ''
  },
  description: {
    type: String,
    trim: true,
    default: ''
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

ingredientCategorySchema.index({ name: 1 }, { unique: true });
ingredientCategorySchema.index({ isActive: 1 });

module.exports = mongoose.model('IngredientCategory', ingredientCategorySchema);
