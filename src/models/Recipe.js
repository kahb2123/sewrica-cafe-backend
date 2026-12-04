const mongoose = require('mongoose');

const recipeItemSchema = new mongoose.Schema({
  ingredient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ingredient',
    required: true
  },
  ingredientName: {
    type: String,
    required: true,
    trim: true
  },
  unit: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'UnitOfMeasure',
    required: true
  },
  unitAbbreviation: {
    type: String,
    trim: true,
    default: ''
  },
  quantity: {
    type: Number,
    required: true,
    min: 0.0001
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  }
}, { _id: true });

const recipeSchema = new mongoose.Schema({
  menuItem: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MenuItem',
    required: true,
    unique: true
  },
  menuItemName: {
    type: String,
    required: true,
    trim: true
  },
  menuItemSellingPrice: {
    type: Number,
    required: true,
    min: 0
  },
  category: {
    type: String,
    trim: true,
    default: 'other'
  },
  prepTime: {
    type: String,
    trim: true,
    default: ''
  },
  preparationYield: {
    type: Number,
    min: 0.0001,
    default: 1,
    description: 'Number of portions this recipe produces'
  },
  portionSize: {
    type: String,
    trim: true,
    default: '1 portion'
  },
  instructions: {
    type: String,
    trim: true,
    default: ''
  },
  items: [recipeItemSchema],
  isActive: {
    type: Boolean,
    default: true
  },
  currentVersion: {
    type: Number,
    default: 1
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, { timestamps: true });

recipeSchema.index({ menuItem: 1 }, { unique: true });
recipeSchema.index({ isActive: 1 });
recipeSchema.index({ category: 1 });

// Virtual: total recipe cost calculated from current ingredient prices
recipeSchema.virtual('totalIngredientCost').get(function () {
  // This is computed dynamically; the actual cost is stored in snapshots
  return 0;
});

recipeSchema.set('toJSON', { virtuals: true });
recipeSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Recipe', recipeSchema);
