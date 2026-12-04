const Supplier = require('../models/Supplier');

// @desc    Get all suppliers
// @route   GET /api/suppliers
// @access  Private (admin, supply_chain)
const getAllSuppliers = async (req, res) => {
  try {
    const { isActive } = req.query;
    const filter = {};
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    const suppliers = await Supplier.find(filter).sort({ name: 1 });
    res.json({ success: true, data: suppliers });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load suppliers' });
  }
};

// @desc    Create a supplier
// @route   POST /api/suppliers
// @access  Private (admin only)
const createSupplier = async (req, res) => {
  try {
    const { name, contactPerson, phone, email, address, tin, notes } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Supplier name is required' });
    }
    const supplier = await Supplier.create({
      name: name.trim(),
      contactPerson: contactPerson ? contactPerson.trim() : '',
      phone: phone ? phone.trim() : '',
      email: email ? email.trim() : '',
      address: address ? address.trim() : '',
      tin: tin ? tin.trim() : '',
      notes: notes ? notes.trim() : '',
      createdBy: req.user._id
    });
    res.status(201).json({ success: true, data: supplier });
  } catch (error) {
    const status = error.code === 11000 ? 409 : 500;
    res.status(status).json({ success: false, message: error.code === 11000 ? 'Supplier already exists' : 'Failed to create supplier' });
  }
};

// @desc    Update a supplier
// @route   PATCH /api/suppliers/:id
// @access  Private (admin only)
const updateSupplier = async (req, res) => {
  try {
    const { name, contactPerson, phone, email, address, tin, isActive, notes } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name.trim();
    if (contactPerson !== undefined) updates.contactPerson = contactPerson.trim();
    if (phone !== undefined) updates.phone = phone.trim();
    if (email !== undefined) updates.email = email.trim();
    if (address !== undefined) updates.address = address.trim();
    if (tin !== undefined) updates.tin = tin.trim();
    if (isActive !== undefined) updates.isActive = isActive;
    if (notes !== undefined) updates.notes = notes.trim();
    const supplier = await Supplier.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });
    res.json({ success: true, data: supplier });
  } catch (error) {
    const status = error.code === 11000 ? 409 : 500;
    res.status(status).json({ success: false, message: error.code === 11000 ? 'Supplier already exists' : 'Failed to update supplier' });
  }
};

// @desc    Delete a supplier
// @route   DELETE /api/suppliers/:id
// @access  Private (admin only)
const deleteSupplier = async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });
    await supplier.deleteOne();
    res.json({ success: true, message: 'Supplier deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete supplier' });
  }
};

module.exports = { getAllSuppliers, createSupplier, updateSupplier, deleteSupplier };
