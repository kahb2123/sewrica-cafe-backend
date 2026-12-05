const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Recipe = require('../models/Recipe');
const RecipeVersion = require('../models/RecipeVersion');
const Ingredient = require('../models/Ingredient');
const UnitOfMeasure = require('../models/UnitOfMeasure');
const MenuItem = require('../models/MenuItem');
const { createRecipe, updateRecipe } = require('./recipeController');

const createQuery = (result) => {
  const query = {
    session() {
      return Promise.resolve(result);
    },
    populate() {
      return query;
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    }
  };
  return query;
};

const createResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

test('creates a recipe and records each ingredient cost in its initial version', async (t) => {
  const originals = {
    startSession: mongoose.startSession,
    menuItemFindById: MenuItem.findById,
    ingredientFindById: Ingredient.findById,
    unitFindById: UnitOfMeasure.findById,
    recipeCreate: Recipe.create,
    recipeFindById: Recipe.findById,
    versionCreate: RecipeVersion.create
  };
  t.after(() => {
    mongoose.startSession = originals.startSession;
    MenuItem.findById = originals.menuItemFindById;
    Ingredient.findById = originals.ingredientFindById;
    UnitOfMeasure.findById = originals.unitFindById;
    Recipe.create = originals.recipeCreate;
    Recipe.findById = originals.recipeFindById;
    RecipeVersion.create = originals.versionCreate;
  });

  let versionDocument;
  let transactionCommitted = false;
  const session = {
    startTransaction() {},
    async commitTransaction() { transactionCommitted = true; },
    async abortTransaction() { assert.fail('The recipe transaction should not be aborted'); },
    endSession() {}
  };
  const menuItem = { _id: 'menu-1', name: 'Test dish', price: 100 };
  const ingredient = { _id: 'ingredient-1', name: 'Flour', avgCost: 2.5 };
  const unit = { _id: 'unit-1', abbreviation: 'KG' };
  const recipe = { _id: 'recipe-1' };
  const savedRecipe = { _id: recipe._id, menuItem };

  mongoose.startSession = async () => session;
  MenuItem.findById = () => createQuery(menuItem);
  Ingredient.findById = () => createQuery(ingredient);
  UnitOfMeasure.findById = () => createQuery(unit);
  Recipe.create = async () => [recipe];
  Recipe.findById = () => createQuery(savedRecipe);
  RecipeVersion.create = async (documents) => {
    versionDocument = documents[0];
    return documents;
  };

  const res = createResponse();
  await createRecipe({
    body: {
      menuItem: menuItem._id,
      items: [{
        ingredient: ingredient._id,
        ingredientName: ingredient.name,
        unit: unit._id,
        quantity: 2
      }]
    },
    user: { _id: 'user-1', name: 'Test admin' }
  }, res);

  assert.equal(res.statusCode, 201);
  assert.equal(transactionCommitted, true);
  assert.equal(versionDocument.items[0].unitCost, 2.5);
  assert.equal(versionDocument.items[0].totalCost, 5);
  assert.equal(versionDocument.totalRecipeCost, 5);
});

test('updates a recipe and records each ingredient cost in its new version', async (t) => {
  const originals = {
    startSession: mongoose.startSession,
    menuItemFindById: MenuItem.findById,
    ingredientFindById: Ingredient.findById,
    unitFindById: UnitOfMeasure.findById,
    recipeFindById: Recipe.findById,
    versionCreate: RecipeVersion.create
  };
  t.after(() => {
    mongoose.startSession = originals.startSession;
    MenuItem.findById = originals.menuItemFindById;
    Ingredient.findById = originals.ingredientFindById;
    UnitOfMeasure.findById = originals.unitFindById;
    Recipe.findById = originals.recipeFindById;
    RecipeVersion.create = originals.versionCreate;
  });

  let versionDocument;
  let transactionCommitted = false;
  let recipeLookups = 0;
  const session = {
    startTransaction() {},
    async commitTransaction() { transactionCommitted = true; },
    async abortTransaction() { assert.fail('The recipe transaction should not be aborted'); },
    endSession() {}
  };
  const menuItem = { _id: 'menu-1', name: 'Test dish', price: 100 };
  const ingredient = { _id: 'ingredient-1', name: 'Flour', avgCost: 2.5 };
  const unit = { _id: 'unit-1', abbreviation: 'KG' };
  const recipe = {
    _id: 'recipe-1',
    menuItem: menuItem._id,
    menuItemName: menuItem.name,
    menuItemSellingPrice: menuItem.price,
    category: 'other',
    prepTime: '',
    preparationYield: 1,
    portionSize: '1 portion',
    instructions: '',
    items: [],
    currentVersion: 1,
    async save() {}
  };
  const savedRecipe = { _id: recipe._id, menuItem };

  mongoose.startSession = async () => session;
  MenuItem.findById = () => createQuery(menuItem);
  Ingredient.findById = () => createQuery(ingredient);
  UnitOfMeasure.findById = () => createQuery(unit);
  Recipe.findById = () => createQuery(recipeLookups++ === 0 ? recipe : savedRecipe);
  RecipeVersion.create = async (documents) => {
    versionDocument = documents[0];
    return documents;
  };

  const res = createResponse();
  await updateRecipe({
    params: { id: recipe._id },
    body: {
      category: recipe.category,
      preparationYield: 1,
      portionSize: recipe.portionSize,
      items: [{
        _id: 'recipe-item-1',
        ingredient: ingredient._id,
        ingredientName: ingredient.name,
        unit: unit._id,
        quantity: 2
      }]
    },
    user: { _id: 'user-1', name: 'Test admin' }
  }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(transactionCommitted, true);
  assert.equal(versionDocument.items[0].unitCost, 2.5);
  assert.equal(versionDocument.items[0].totalCost, 5);
  assert.equal(versionDocument.totalRecipeCost, 5);
});
