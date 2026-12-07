const Recipe = require('../models/Recipe');
const RecipeVersion = require('../models/RecipeVersion');
const Ingredient = require('../models/Ingredient');
const UnitOfMeasure = require('../models/UnitOfMeasure');
const MenuItem = require('../models/MenuItem');

// @desc    Get all recipes
// @route   GET /api/recipes
// @access  Private (admin, supply_chain, cook)
const getAllRecipes = async (req, res) => {
  try {
    const { isActive, menuItem } = req.query;
    const filter = {};
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    if (menuItem) filter.menuItem = menuItem;
    const recipes = await Recipe.find(filter)
      .populate('menuItem', 'name price category')
      .populate('items.ingredient', 'name unit avgCost unitPrice')
      .populate('items.unit', 'name abbreviation type baseUnit conversionFactor')
      .sort({ menuItemName: 1 });

    // Attach the latest version (costing) to each recipe
    const recipeIds = recipes.map((r) => r._id);
    const latestVersions = await RecipeVersion.aggregate([
      { $match: { recipe: { $in: recipeIds } } },
      { $sort: { versionNumber: -1 } },
      { $group: { _id: '$recipe', doc: { $first: '$$ROOT' } } }
    ]);
    const versionByRecipe = new Map(latestVersions.map((v) => [String(v._id), v.doc]));

    // Compute current costing from live ingredient prices so the table always reflects
    // actual ingredient costs even when no version snapshot exists.
    const data = recipes.map((r) => {
      const obj = r.toObject();
      const latest = versionByRecipe.get(String(r._id)) || null;
      const sellingPrice = Number(obj.menuItemSellingPrice) || 0;
      const versionItems = latest?.items || [];
      const costingIssues = [];
      const totalRecipeCost = round2(
        (obj.items || []).reduce((sum, item, index) => {
          const ingredientId = item.ingredient?._id || item.ingredient;
          const versionItem = versionItems.find(
            (entry) => String(entry.ingredient) === String(ingredientId)
          ) || versionItems[index];
          const unitCost = getIngredientUnitCost(item.ingredient)
            || Number(versionItem?.unitCost)
            || 0;
          const conversionFactor = getUnitConversionFactor(item.ingredient?.unit, item.unit);
          if (conversionFactor === null) {
            costingIssues.push(
              `Cannot convert ${item.unit?.abbreviation || 'recipe unit'} to ${item.ingredient?.unit || 'ingredient unit'} for ${item.ingredient?.name || 'ingredient'}`
            );
            return sum;
          }
          return sum + round2(Number(item.quantity || 0) * conversionFactor * unitCost);
        }, 0)
      );
      const costingIsValid = costingIssues.length === 0;
      const grossProfit = costingIsValid ? round2(sellingPrice - totalRecipeCost) : null;
      const foodCostPercent = costingIsValid && sellingPrice > 0
        ? round2((totalRecipeCost / sellingPrice) * 100)
        : null;
      const grossProfitMarginPercent = costingIsValid && sellingPrice > 0
        ? round2((grossProfit / sellingPrice) * 100)
        : null;
      obj.latestVersion = {
        ...latest,
        totalRecipeCost: costingIsValid ? totalRecipeCost : null,
        grossProfit,
        foodCostPercent,
        grossProfitMarginPercent,
        costingIssues
      };
      return obj;
    });
    res.json({ success: true, data });
  } catch (error) {
    console.error('Get recipes error:', error);
    res.status(500).json({ success: false, message: 'Failed to load recipes' });
  }
};

// @desc    Get a single recipe with its latest version
// @route   GET /api/recipes/:id
// @access  Private
const getRecipe = async (req, res) => {
  try {
    const recipe = await Recipe.findById(req.params.id)
      .populate('menuItem', 'name price category')
      .populate('items.ingredient', 'name unit avgCost')
      .populate('items.unit', 'abbreviation')
      .populate('createdBy', 'name')
      .populate('updatedBy', 'name');
    if (!recipe) return res.status(404).json({ success: false, message: 'Recipe not found' });

    const latestVersion = await RecipeVersion.findOne({ recipe: recipe._id })
      .sort({ versionNumber: -1, effectiveDate: -1 })
      .populate('items.ingredient', 'name unit')
      .populate('items.unit', 'abbreviation')
      .populate('changedBy', 'name');

    res.json({ success: true, data: { ...recipe.toObject(), latestVersion } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load recipe' });
  }
};

// @desc    Create a recipe (and its first version)
// @route   POST /api/recipes
// @access  Private (admin, supply_chain)
const createRecipe = async (req, res) => {
  const { mongoose } = require('mongoose');
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const {
      menuItem, category, prepTime, preparationYield, portionSize,
      instructions, items, createdByName
    } = req.body;

    if (!menuItem) {
      return res.status(400).json({ success: false, message: 'Menu item is required' });
    }
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Recipe must have at least one ingredient' });
    }

    const menuItemDoc = await MenuItem.findById(menuItem).session(session);
    if (!menuItemDoc) {
      const error = new Error('Menu item not found');
      error.statusCode = 404;
      throw error;
    }

    // Validate and normalize items
    const normalizedItems = [];
    const versionItems = [];
    let totalRecipeCost = 0;
    for (const item of items) {
      const ingredient = await Ingredient.findById(item.ingredient).session(session);
      if (!ingredient) {
        const error = new Error(`Ingredient ${item.ingredientName || item.ingredient} not found`);
        error.statusCode = 404;
        throw error;
      }
      let unit = null;
      try {
        unit = await UnitOfMeasure.findById(item.unit).session(session);
      } catch (e) {
        // Not a valid ObjectId — try matching by abbreviation or name
      }
      if (!unit) {
        unit = await UnitOfMeasure.findOne({
          $or: [
            { abbreviation: new RegExp(`^${item.unit}$`, 'i') },
            { name: new RegExp(`^${item.unit}$`, 'i') }
          ]
        }).session(session);
      }
      if (!unit) {
        const error = new Error(`Unit of measure not found: ${item.unit}`);
        error.statusCode = 404;
        throw error;
      }
      const quantity = Number(item.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        return res.status(400).json({ success: false, message: `Invalid quantity for ${item.ingredientName || ingredient.name}` });
      }
      const conversionFactor = getUnitConversionFactor(ingredient.unit, unit);
      if (conversionFactor === null) {
        const error = new Error(`Unit ${unit.abbreviation} is not compatible with ingredient unit ${ingredient.unit}`);
        error.statusCode = 400;
        throw error;
      }
      const unitCost = getIngredientUnitCost(ingredient);
      const totalCost = round2(quantity * conversionFactor * unitCost);
      totalRecipeCost = round2(totalRecipeCost + totalCost);
      const normalizedItem = {
        ingredient: ingredient._id,
        ingredientName: item.ingredientName || ingredient.name,
        unit: unit._id,
        unitAbbreviation: unit.abbreviation,
        quantity,
        notes: item.notes || ''
      };
      normalizedItems.push(normalizedItem);
      versionItems.push({ ...normalizedItem, unitCost, totalCost });
    }

    const sellingPrice = Number(menuItemDoc.price) || 0;
    const grossProfit = round2(sellingPrice - totalRecipeCost);
    const foodCostPercent = sellingPrice > 0 ? round2((totalRecipeCost / sellingPrice) * 100) : 0;
    const grossProfitMarginPercent = sellingPrice > 0 ? round2((grossProfit / sellingPrice) * 100) : 0;

    const recipe = await Recipe.create([{
      menuItem,
      menuItemName: menuItemDoc.name,
      menuItemSellingPrice: sellingPrice,
      category: category || 'other',
      prepTime: prepTime || '',
      preparationYield: Number(preparationYield) || 1,
      portionSize: portionSize || '1 portion',
      instructions: instructions || '',
      items: normalizedItems,
      isActive: true,
      currentVersion: 1,
      createdBy: req.user._id,
      updatedBy: req.user._id
    }], { session });

    await RecipeVersion.create([{
      recipe: recipe[0]._id,
      versionNumber: 1,
      effectiveDate: new Date(),
      menuItemName: menuItemDoc.name,
      menuItemSellingPrice: sellingPrice,
      category: category || 'other',
      prepTime: prepTime || '',
      preparationYield: Number(preparationYield) || 1,
      portionSize: portionSize || '1 portion',
      instructions: instructions || '',
      items: versionItems,
      totalRecipeCost,
      grossProfit,
      foodCostPercent,
      grossProfitMarginPercent,
      changedBy: req.user._id,
      changedByName: createdByName || (req.user.name || ''),
      changeReason: 'Initial recipe version'
    }], { session });

    await session.commitTransaction();

    const savedRecipe = await Recipe.findById(recipe[0]._id)
      .populate('menuItem', 'name price category')
      .populate('items.ingredient', 'name unit')
      .populate('items.unit', 'abbreviation');

    res.status(201).json({ success: true, data: savedRecipe });
  } catch (error) {
    await session.abortTransaction();
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to create recipe' });
  } finally {
    session.endSession();
  }
};

// @desc    Update a recipe (creates a new version)
// @route   PATCH /api/recipes/:id
// @access  Private (admin, supply_chain)
const updateRecipe = async (req, res) => {
  const { mongoose } = require('mongoose');
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const { category, prepTime, preparationYield, portionSize, instructions, items, changeReason, updatedByName } = req.body;

    const recipe = await Recipe.findById(req.params.id).session(session);
    if (!recipe) {
      const error = new Error('Recipe not found');
      error.statusCode = 404;
      throw error;
    }

    const menuItemDoc = await MenuItem.findById(recipe.menuItem).session(session);
    const sellingPrice = Number(menuItemDoc ? menuItemDoc.price : recipe.menuItemSellingPrice) || 0;

    // Update base recipe fields
    if (category !== undefined) recipe.category = category;
    if (prepTime !== undefined) recipe.prepTime = prepTime;
    if (preparationYield !== undefined) recipe.preparationYield = Number(preparationYield);
    if (portionSize !== undefined) recipe.portionSize = portionSize;
    if (instructions !== undefined) recipe.instructions = instructions;
    recipe.updatedBy = req.user._id;

    let normalizedItems = recipe.items;
    let versionItems = [];
    let totalRecipeCost = 0;

    if (items && Array.isArray(items)) {
      normalizedItems = [];
      for (const item of items) {
        const ingredient = await Ingredient.findById(item.ingredient).session(session);
        if (!ingredient) {
          const error = new Error(`Ingredient ${item.ingredientName || item.ingredient} not found`);
          error.statusCode = 404;
          throw error;
        }
        let unit = null;
        try {
          unit = await UnitOfMeasure.findById(item.unit).session(session);
        } catch (e) {
          // Not a valid ObjectId — try matching by abbreviation or name
        }
        if (!unit) {
          unit = await UnitOfMeasure.findOne({
            $or: [
              { abbreviation: new RegExp(`^${item.unit}$`, 'i') },
              { name: new RegExp(`^${item.unit}$`, 'i') }
            ]
          }).session(session);
        }
        if (!unit) {
          const error = new Error(`Unit of measure not found: ${item.unit}`);
          error.statusCode = 404;
          throw error;
        }
        const quantity = Number(item.quantity);
        if (!Number.isFinite(quantity) || quantity <= 0) {
          return res.status(400).json({ success: false, message: `Invalid quantity for ${item.ingredientName || ingredient.name}` });
        }
        const conversionFactor = getUnitConversionFactor(ingredient.unit, unit);
        if (conversionFactor === null) {
          const error = new Error(`Unit ${unit.abbreviation} is not compatible with ingredient unit ${ingredient.unit}`);
          error.statusCode = 400;
          throw error;
        }
        const unitCost = getIngredientUnitCost(ingredient);
        const totalCost = round2(quantity * conversionFactor * unitCost);
        totalRecipeCost = round2(totalRecipeCost + totalCost);
        const normalizedItem = {
          _id: item._id || new mongoose.Types.ObjectId(),
          ingredient: ingredient._id,
          ingredientName: item.ingredientName || ingredient.name,
          unit: unit._id,
          unitAbbreviation: unit.abbreviation,
          quantity,
          notes: item.notes || ''
        };
        normalizedItems.push(normalizedItem);
        versionItems.push({ ...normalizedItem, unitCost, totalCost });
      }
    } else {
      for (const item of recipe.items) {
        const ingredient = await Ingredient.findById(item.ingredient).session(session);
        const unit = await UnitOfMeasure.findById(item.unit).session(session);
        const conversionFactor = getUnitConversionFactor(ingredient?.unit, unit);
        if (conversionFactor === null) {
          const error = new Error(`Unit ${unit?.abbreviation || item.unitAbbreviation} is not compatible with ingredient unit ${ingredient?.unit}`);
          error.statusCode = 400;
          throw error;
        }
        const unitCost = getIngredientUnitCost(ingredient);
        const totalCost = round2(item.quantity * conversionFactor * unitCost);
        totalRecipeCost = round2(totalRecipeCost + totalCost);
        versionItems.push({ ...item.toObject(), unitCost, totalCost });
      }
    }

    if (normalizedItems.length) {
      recipe.items = normalizedItems;
    }

    const grossProfit = round2(sellingPrice - totalRecipeCost);
    const foodCostPercent = sellingPrice > 0 ? round2((totalRecipeCost / sellingPrice) * 100) : 0;
    const grossProfitMarginPercent = sellingPrice > 0 ? round2((grossProfit / sellingPrice) * 100) : 0;

    recipe.currentVersion = (recipe.currentVersion || 1) + 1;
    await recipe.save({ session });

    const versionTotalCost = round2(versionItems.reduce((sum, item) => sum + item.totalCost, 0));
    const versionGrossProfit = round2(sellingPrice - versionTotalCost);
    const versionFoodCostPercent = sellingPrice > 0 ? round2((versionTotalCost / sellingPrice) * 100) : 0;
    const versionGrossProfitMarginPercent = sellingPrice > 0 ? round2((versionGrossProfit / sellingPrice) * 100) : 0;

    await RecipeVersion.create([{
      recipe: recipe._id,
      versionNumber: recipe.currentVersion,
      effectiveDate: new Date(),
      menuItemName: recipe.menuItemName,
      menuItemSellingPrice: sellingPrice,
      category: recipe.category,
      prepTime: recipe.prepTime,
      preparationYield: recipe.preparationYield,
      portionSize: recipe.portionSize,
      instructions: recipe.instructions,
      items: versionItems,
      totalRecipeCost: versionTotalCost,
      grossProfit: versionGrossProfit,
      foodCostPercent: versionFoodCostPercent,
      grossProfitMarginPercent: versionGrossProfitMarginPercent,
      changedBy: req.user._id,
      changedByName: updatedByName || (req.user.name || ''),
      changeReason: changeReason || 'Recipe updated'
    }], { session });

    await session.commitTransaction();

    const savedRecipe = await Recipe.findById(recipe._id)
      .populate('menuItem', 'name price category')
      .populate('items.ingredient', 'name unit')
      .populate('items.unit', 'abbreviation');

    res.json({ success: true, data: savedRecipe });
  } catch (error) {
    await session.abortTransaction();
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to update recipe' });
  } finally {
    session.endSession();
  }
};

// @desc    Archive/restore a recipe
// @route   PATCH /api/recipes/:id/archive
// @access  Private (admin only)
const toggleRecipeArchive = async (req, res) => {
  try {
    const { isActive } = req.body;
    if (isActive === undefined) {
      return res.status(400).json({ success: false, message: 'isActive is required' });
    }
    const recipe = await Recipe.findByIdAndUpdate(
      req.params.id,
      { isActive, updatedBy: req.user._id },
      { new: true }
    );
    if (!recipe) return res.status(404).json({ success: false, message: 'Recipe not found' });
    res.json({ success: true, data: recipe });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update recipe' });
  }
};

// @desc    Get recipe versions
// @route   GET /api/recipes/:id/versions
// @access  Private
const getRecipeVersions = async (req, res) => {
  try {
    const versions = await RecipeVersion.find({ recipe: req.params.id })
      .sort({ versionNumber: -1 })
      .populate('items.ingredient', 'name unit')
      .populate('items.unit', 'abbreviation')
      .populate('changedBy', 'name');
    res.json({ success: true, data: versions });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load recipe versions' });
  }
};

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const getIngredientUnitCost = (ingredient) => (
  Number(ingredient?.avgCost) || Number(ingredient?.unitPrice) || 0
);

const UNIT_ALIASES = {
  piece: ['piece', 'pieces', 'pc', 'pcs', 'each', 'ea'],
  kg: ['kg', 'kgs', 'kilogram', 'kilograms'],
  g: ['g', 'gram', 'grams'],
  liter: ['l', 'liter', 'liters', 'litre', 'litres'],
  ml: ['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'],
  pack: ['pack', 'packs'],
  box: ['box', 'boxes']
};
const INGREDIENT_UNIT_DETAILS = {
  piece: { type: 'count', baseUnit: 'piece', conversionFactor: 1 },
  kg: { type: 'weight', baseUnit: 'g', conversionFactor: 1000 },
  g: { type: 'weight', baseUnit: 'g', conversionFactor: 1 },
  liter: { type: 'volume', baseUnit: 'ml', conversionFactor: 1000 },
  ml: { type: 'volume', baseUnit: 'ml', conversionFactor: 1 },
  pack: { type: 'count', baseUnit: 'piece', conversionFactor: 1 },
  box: { type: 'count', baseUnit: 'piece', conversionFactor: 1 }
};

const getCanonicalUnit = (value) => {
  const normalized = String(value || '').trim().toLowerCase().replace(/[\s_-]/g, '');
  return Object.entries(UNIT_ALIASES)
    .find(([, aliases]) => aliases.includes(normalized))?.[0] || null;
};

const getUnitConversionFactor = (ingredientUnit, recipeUnit) => {
  const ingredientUnitKey = getCanonicalUnit(ingredientUnit);
  const ingredientDetails = INGREDIENT_UNIT_DETAILS[ingredientUnitKey];
  if (!ingredientDetails || !recipeUnit) return null;

  const recipeUnitKey = getCanonicalUnit(recipeUnit.abbreviation)
    || getCanonicalUnit(recipeUnit.name);
  if (
    (['pack', 'box'].includes(ingredientUnitKey) || ['pack', 'box'].includes(recipeUnitKey))
    && ingredientUnitKey !== recipeUnitKey
  ) {
    return null;
  }
  if (ingredientDetails.type !== recipeUnit.type || ingredientDetails.baseUnit !== recipeUnit.baseUnit) {
    return null;
  }

  const recipeFactor = Number(recipeUnit.conversionFactor);
  if (!Number.isFinite(recipeFactor) || recipeFactor <= 0) return null;
  return recipeFactor / ingredientDetails.conversionFactor;
};

module.exports = {
  getAllRecipes,
  getRecipe,
  createRecipe,
  updateRecipe,
  toggleRecipeArchive,
  getRecipeVersions
};
