const mongoose = require('mongoose');

const recipeVersionItemSchema = new mongoose.Schema({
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
  unitCost: {
    type: Number,
    required: true,
    min: 0,
    default: 0,
    description: 'Ingredient unit cost at the time of this recipe version'
  },
  totalCost: {
    type: Number,
    required: true,
    min: 0,
    default: 0,
    description: 'Converted recipe quantity multiplied by ingredient unit cost (ETB)'
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  }
}, { _id: true });

const recipeVersionSchema = new mongoose.Schema({
  recipe: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Recipe',
    required: true
  },
  versionNumber: {
    type: Number,
    required: true,
    min: 1
  },
  effectiveDate: {
    type: Date,
    required: true,
    default: Date.now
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
    default: 1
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
  items: [recipeVersionItemSchema],
  totalRecipeCost: {
    type: Number,
    required: true,
    min: 0,
    default: 0,
    description: 'Sum of all item totalCost values'
  },
  grossProfit: {
    type: Number,
    default: 0,
    description: 'menuItemSellingPrice - totalRecipeCost'
  },
  foodCostPercent: {
    type: Number,
    default: 0,
    description: '(totalRecipeCost / menuItemSellingPrice) * 100'
  },
  grossProfitMarginPercent: {
    type: Number,
    default: 0,
    description: '(grossProfit / menuItemSellingPrice) * 100'
  },
  changedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  changedByName: {
    type: String,
    required: true,
    trim: true
  },
  changeReason: {
    type: String,
    trim: true,
    default: ''
  }
}, { timestamps: true });

recipeVersionSchema.index({ recipe: 1, versionNumber: 1 }, { unique: true });
recipeVersionSchema.index({ recipe: 1, effectiveDate: -1 });
recipeVersionSchema.index({ effectiveDate: -1 });

module.exports = mongoose.model('RecipeVersion', recipeVersionSchema);
