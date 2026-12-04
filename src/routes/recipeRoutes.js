const express = require('express');
const router = express.Router();
const {
  getAllRecipes, getRecipe, createRecipe, updateRecipe, toggleRecipeArchive, getRecipeVersions
} = require('../controllers/recipeController');
const { protect } = require('../middleware/authMiddleware');
const { requirePagePermission, requireRole } = require('../middleware/roleMiddleware');

router.use(protect);

router.get('/', requirePagePermission('adminIngredients', 'read'), getAllRecipes);
router.get('/:id', requirePagePermission('adminIngredients', 'read'), getRecipe);
router.get('/:id/versions', requirePagePermission('adminIngredients', 'read'), getRecipeVersions);
router.post('/', requireRole('admin', 'supply_chain'), requirePagePermission('adminIngredients', 'write'), createRecipe);
router.patch('/:id', requireRole('admin', 'supply_chain'), requirePagePermission('adminIngredients', 'write'), updateRecipe);
router.patch('/:id/archive', requireRole('admin'), requirePagePermission('adminIngredients', 'write'), toggleRecipeArchive);

module.exports = router;
