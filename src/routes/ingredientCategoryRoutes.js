const express = require('express');
const router = express.Router();
const {
  getAllCategories, createCategory, updateCategory, deleteCategory
} = require('../controllers/ingredientCategoryController');
const { protect } = require('../middleware/authMiddleware');
const { requirePagePermission, requireRole } = require('../middleware/roleMiddleware');

router.use(protect);

router.get('/', requirePagePermission('adminIngredients', 'read'), getAllCategories);
router.post('/', requireRole('admin'), requirePagePermission('adminIngredients', 'write'), createCategory);
router.patch('/:id', requireRole('admin'), requirePagePermission('adminIngredients', 'write'), updateCategory);
router.delete('/:id', requireRole('admin'), requirePagePermission('adminIngredients', 'write'), deleteCategory);

module.exports = router;
