const UnitOfMeasure = require('../models/UnitOfMeasure');

// @desc    Get all units of measure
// @route   GET /api/uom
// @access  Private (admin, supply_chain)
const getAllUOM = async (req, res) => {
  try {
    const { isActive } = req.query;
    const filter = {};
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    const units = await UnitOfMeasure.find(filter).sort({ type: 1, name: 1 });
    res.json({ success: true, data: units });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load units of measure' });
  }
};

// @desc    Create a unit of measure
// @route   POST /api/uom
// @access  Private (admin only)
const createUOM = async (req, res) => {
  try {
    const { name, abbreviation, type, baseUnit, conversionFactor, isSystem } = req.body;
    if (!name || !abbreviation || !type || !baseUnit) {
      return res.status(400).json({ success: false, message: 'Name, abbreviation, type, and base unit are required' });
    }
    if (!['weight', 'volume', 'count'].includes(type)) {
      return res.status(400).json({ success: false, message: 'Invalid unit type' });
    }
    if (!['g', 'ml', 'piece'].includes(baseUnit)) {
      return res.status(400).json({ success: false, message: 'Invalid base unit' });
    }
    const unit = await UnitOfMeasure.create({
      name,
      abbreviation: abbreviation.toUpperCase(),
      type,
      baseUnit,
      conversionFactor: Number(conversionFactor) || 1,
      isSystem: isSystem === true,
      createdBy: req.user._id
    });
    res.status(201).json({ success: true, data: unit });
  } catch (error) {
    const status = error.code === 11000 ? 409 : 500;
    res.status(status).json({ success: false, message: error.code === 11000 ? 'Unit of measure already exists' : 'Failed to create unit of measure' });
  }
};

// @desc    Update a unit of measure
// @route   PATCH /api/uom/:id
// @access  Private (admin only)
const updateUOM = async (req, res) => {
  try {
    const { name, abbreviation, type, baseUnit, conversionFactor, isActive, isSystem } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (abbreviation !== undefined) updates.abbreviation = abbreviation.toUpperCase();
    if (type !== undefined) updates.type = type;
    if (baseUnit !== undefined) updates.baseUnit = baseUnit;
    if (conversionFactor !== undefined) updates.conversionFactor = Number(conversionFactor);
    if (isActive !== undefined) updates.isActive = isActive;
    if (isSystem !== undefined) updates.isSystem = isSystem;
    const unit = await UnitOfMeasure.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!unit) return res.status(404).json({ success: false, message: 'Unit of measure not found' });
    res.json({ success: true, data: unit });
  } catch (error) {
    const status = error.code === 11000 ? 409 : 500;
    res.status(status).json({ success: false, message: error.code === 11000 ? 'Unit of measure already exists' : 'Failed to update unit of measure' });
  }
};

// @desc    Delete a unit of measure
// @route   DELETE /api/uom/:id
// @access  Private (admin only)
const deleteUOM = async (req, res) => {
  try {
    const unit = await UnitOfMeasure.findById(req.params.id);
    if (!unit) return res.status(404).json({ success: false, message: 'Unit of measure not found' });
    if (unit.isSystem) {
      return res.status(400).json({ success: false, message: 'System units cannot be deleted' });
    }
    await unit.deleteOne();
    res.json({ success: true, message: 'Unit of measure deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete unit of measure' });
  }
};

module.exports = { getAllUOM, createUOM, updateUOM, deleteUOM };
