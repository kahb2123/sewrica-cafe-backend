const IngredientCategory = require('../models/IngredientCategory');

// @desc    Get all ingredient categories
// @route   GET /api/ingredient-categories
// @access  Private (admin, supply_chain)
const getAllCategories = async (req, res) => {
  try {
    const { isActive } = req.query;
    const filter = {};
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    const categories = await IngredientCategory.find(filter).sort({ name: 1 });
    res.json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load ingredient categories' });
  }
};

// @desc    Create an ingredient category
// @route   POST /api/ingredient-categories
// @access  Private (admin only)
const createCategory = async (req, res) => {
  try {
    const { name, nameAm, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required' });
    }
    const category = await IngredientCategory.create({
      name: name.trim(),
      nameAm: nameAm ? nameAm.trim() : '',
      description: description ? description.trim() : '',
      createdBy: req.user._id
    });
    res.status(201).json({ success: true, data: category });
  } catch (error) {
    const status = error.code === 11000 ? 409 : 500;
    res.status(status).json({ success: false, message: error.code === 11000 ? 'Category already exists' : 'Failed to create category' });
  }
};

// @desc    Update an ingredient category
// @route   PATCH /api/ingredient-categories/:id
// @access  Private (admin only)
const updateCategory = async (req, res) => {
  try {
    const { name, nameAm, description, isActive } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name.trim();
    if (nameAm !== undefined) updates.nameAm = nameAm.trim();
    if (description !== undefined) updates.description = description.trim();
    if (isActive !== undefined) updates.isActive = isActive;
    const category = await IngredientCategory.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    res.json({ success: true, data: category });
  } catch (error) {
    const status = error.code === 11000 ? 409 : 500;
    res.status(status).json({ success: false, message: error.code === 11000 ? 'Category already exists' : 'Failed to update category' });
  }
};

// @desc    Delete an ingredient category
// @route   DELETE /api/ingredient-categories/:id
// @access  Private (admin only)
const deleteCategory = async (req, res) => {
  try {
    const category = await IngredientCategory.findById(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    await category.deleteOne();
    res.json({ success: true, message: 'Category deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete category' });
  }
};

module.exports = { getAllCategories, createCategory, updateCategory, deleteCategory };
