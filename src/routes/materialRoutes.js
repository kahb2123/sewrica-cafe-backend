// src/routes/materialRoutes.js
// Delivery Material Management & Tracking
//
// Admin: create, edit, enable/disable, delete delivery materials; view & fulfil all requests; usage reports.
// Delivery staff: request/take materials without needing an order; view own request history.
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  requireRole,
  requirePermission,
  requirePagePermission,
} = require('../middleware/roleMiddleware');
const { PERMISSIONS } = require('../config/roleMap');
const mongoose = require('mongoose');
const DeliveryMaterial = require('../models/DeliveryMaterial');
const MaterialRequest = require('../models/MaterialRequest');
const Order = require('../models/Order');

// Apply auth to all material routes
router.use(protect);

// Normalise an order number for lookup: plain 5-digit or legacy "ORD"-prefixed.
const normalizeOrderNumber = (value) => {
  if (!value) return value;
  return String(value).replace(/^ORD/i, '');
};

// Find an order by its order number (orderNumber or dailyOrderNumber).
const findOrderByNumber = async (orderNumber) => {
  const normalized = normalizeOrderNumber(orderNumber);
  return Order.findOne({
    $or: [
      { orderNumber: normalized },
      { orderNumber: orderNumber },
      { dailyOrderNumber: normalized },
      { dailyOrderNumber: orderNumber },
    ],
  }).lean();
};

// ========== MATERIAL CATALOG (ADMIN) ==========

// @desc    Get delivery materials
// @route   GET /api/materials
// @access  Admin (all) / Delivery (active only)
router.get(
  '/',
  requireRole('admin', 'delivery'),
  async (req, res) => {
    try {
      const { active, category, search } = req.query;
      const query = {};
      if (active !== undefined) {
        query.isActive = active === 'true';
      }
      if (req.user.role !== 'admin') {
        query.isActive = true;
      }
      if (category) {
        query.category = category;
      }
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
        ];
      }

      const materials = await DeliveryMaterial.find(query)
        .sort({ category: 1, name: 1 })
        .lean();

      res.json({
        success: true,
        count: materials.length,
        materials,
      });
    } catch (error) {
      console.error('Get materials error:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch materials' });
    }
  }
);

// @desc    Create a delivery material
// @route   POST /api/materials
// @access  Admin only
router.post(
  '/',
  requirePermission(PERMISSIONS.MATERIALS_MANAGE),
  async (req, res) => {
    try {
      const { name, description, category, price, quantityInStock } = req.body;

      if (!name) {
        return res.status(400).json({ success: false, message: 'Material name is required' });
      }

      const material = await DeliveryMaterial.create({
        name,
        description: description || '',
        category: category || 'other',
        customCategory: category === 'other' ? (customCategory || '') : '',
        price: Number(price) || 0,
        quantityInStock: Number(quantityInStock) || 0,
        isActive: true,
        createdBy: req.user._id,
        createdByName: req.user.name || '',
      });

      res.status(201).json({
        success: true,
        message: 'Material created',
        material,
      });
    } catch (error) {
      console.error('Create material error:', error);
      res.status(500).json({ success: false, message: 'Failed to create material' });
    }
  }
);

// @desc    Update a delivery material
// @route   PUT /api/materials/:id
// @access  Admin only
router.put(
  '/:id',
  requirePermission(PERMISSIONS.MATERIALS_MANAGE),
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid material ID' });
      }

      const { name, description, category, price, quantityInStock, isActive } = req.body;
      const material = await DeliveryMaterial.findById(req.params.id);
      if (!material) {
        return res.status(404).json({ success: false, message: 'Material not found' });
      }

      if (name !== undefined) material.name = name;
      if (description !== undefined) material.description = description;
      if (category !== undefined) material.category = category;
      if (customCategory !== undefined) material.customCategory = category === 'other' ? (customCategory || '') : '';
      if (price !== undefined) material.price = Number(price);
      if (quantityInStock !== undefined) material.quantityInStock = Number(quantityInStock);
      if (isActive !== undefined) material.isActive = isActive;

      await material.save();

      res.json({ success: true, message: 'Material updated', material });
    } catch (error) {
      console.error('Update material error:', error);
      res.status(500).json({ success: false, message: 'Failed to update material' });
    }
  }
);

// @desc    Enable/disable a delivery material
// @route   PATCH /api/materials/:id/toggle
// @access  Admin only
router.patch(
  '/:id/toggle',
  requirePermission(PERMISSIONS.MATERIALS_MANAGE),
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid material ID' });
      }

      const material = await DeliveryMaterial.findById(req.params.id);
      if (!material) {
        return res.status(404).json({ success: false, message: 'Material not found' });
      }

      material.isActive = !material.isActive;
      await material.save();

      res.json({
        success: true,
        message: `Material ${material.isActive ? 'enabled' : 'disabled'}`,
        material,
      });
    } catch (error) {
      console.error('Toggle material error:', error);
      res.status(500).json({ success: false, message: 'Failed to toggle material' });
    }
  }
);

// @desc    Delete a delivery material
// @route   DELETE /api/materials/:id
// @access  Admin only
router.delete(
  '/:id',
  requirePermission(PERMISSIONS.MATERIALS_MANAGE),
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid material ID' });
      }

      const material = await DeliveryMaterial.findById(req.params.id);
      if (!material) {
        return res.status(404).json({ success: false, message: 'Material not found' });
      }

      await material.deleteOne();

      res.json({ success: true, message: 'Material deleted' });
    } catch (error) {
      console.error('Delete material error:', error);
      res.status(500).json({ success: false, message: 'Failed to delete material' });
    }
  }
);

// ========== MATERIAL REQUESTS (DELIVERY STAFF) ==========

// @desc    Request/take delivery materials
// @route   POST /api/materials/requests
// @access  Delivery staff only
router.post(
  '/requests',
  requireRole('delivery'),
  async (req, res) => {
    try {
      const { materialId, quantity, orderNumber, notes } = req.body;

      if (!materialId || !mongoose.Types.ObjectId.isValid(materialId)) {
        return res.status(400).json({ success: false, message: 'A valid material is required' });
      }
      const qty = Number(quantity);
      if (!qty || qty < 1) {
        return res.status(400).json({ success: false, message: 'Quantity must be at least 1' });
      }

      const material = await DeliveryMaterial.findById(materialId);
      if (!material) {
        return res.status(404).json({ success: false, message: 'Material not found' });
      }
      if (!material.isActive) {
        return res.status(400).json({ success: false, message: 'This material is currently disabled' });
      }

      const currentStock = Number(material.quantityInStock || 0);
      const isAutoFulfilled = currentStock >= qty;

      const request = await MaterialRequest.create({
        material: material._id,
        materialName: material.name,
        materialCategory: material.category,
        customCategory: material.customCategory || '',
        unitPrice: material.price,
        quantity: qty,
        orderNumber: orderNumber ? String(orderNumber).trim() : '',
        orderId: null,
        requestedBy: req.user._id,
        requestedByName: req.user.name,
        status: isAutoFulfilled ? 'fulfilled' : 'pending',
        fulfilledBy: isAutoFulfilled ? req.user._id : null,
        fulfilledByName: isAutoFulfilled ? req.user.name : '',
        fulfilledAt: isAutoFulfilled ? new Date() : null,
        notes: notes || '',
      });

      // Auto-decrease stock when request is auto-fulfilled
      if (isAutoFulfilled) {
        material.quantityInStock = currentStock - qty;
        await material.save();
      }

      const populated = await MaterialRequest.findById(request._id)
        .populate('requestedBy', 'name role')
        .populate('material', 'name category')
        .lean();

      res.status(201).json({
        success: true,
        message: isAutoFulfilled ? 'Material fulfilled - stock decreased' : 'Material request recorded (pending stock)',
        request: populated,
      });
    } catch (error) {
      console.error('Create material request error:', error);
      res.status(500).json({ success: false, message: 'Failed to record material request' });
    }
  }
);

// @desc    Edit a delivery staff member's pending material request
// @route   PATCH /api/materials/requests/:id
// @access  Request owner (delivery staff), while pending
router.patch(
  '/requests/:id',
  requireRole('delivery'),
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid request ID' });
      }

      const request = await MaterialRequest.findById(req.params.id);
      if (!request) {
        return res.status(404).json({ success: false, message: 'Material request not found' });
      }
      if (request.requestedBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to edit this request' });
      }
      if (request.status !== 'pending') {
        return res.status(400).json({ success: false, message: 'Only pending requests can be edited' });
      }

      const updates = {};
      if (req.body.materialId !== undefined) {
        if (!mongoose.Types.ObjectId.isValid(req.body.materialId)) {
          return res.status(400).json({ success: false, message: 'A valid material is required' });
        }

        const material = await DeliveryMaterial.findById(req.body.materialId);
        if (!material) {
          return res.status(404).json({ success: false, message: 'Material not found' });
        }
        if (!material.isActive) {
          return res.status(400).json({ success: false, message: 'This material is currently disabled' });
        }

        updates.material = material._id;
        updates.materialName = material.name;
        updates.materialCategory = material.category;
        updates.customCategory = material.customCategory || '';
        updates.unitPrice = material.price;
      }
      if (req.body.quantity !== undefined) {
        const quantity = Number(req.body.quantity);
        if (!Number.isInteger(quantity) || quantity < 1) {
          return res.status(400).json({ success: false, message: 'Quantity must be a whole number of at least 1' });
        }
        updates.quantity = quantity;
      }
      if (req.body.notes !== undefined) {
        if (typeof req.body.notes !== 'string') {
          return res.status(400).json({ success: false, message: 'Notes must be text' });
        }
        updates.notes = req.body.notes;
      }
      if (!Object.keys(updates).length) {
        return res.status(400).json({ success: false, message: 'Provide material, quantity, or notes to update' });
      }

      const updated = await MaterialRequest.findOneAndUpdate(
        { _id: request._id, requestedBy: req.user._id, status: 'pending' },
        { $set: updates },
        { new: true, runValidators: true }
      )
        .populate('material', 'name category')
        .lean();

      if (!updated) {
        return res.status(409).json({ success: false, message: 'This request is no longer pending' });
      }

      res.json({ success: true, message: 'Material request updated', request: updated });
    } catch (error) {
      console.error('Update material request error:', error);
      res.status(500).json({ success: false, message: 'Failed to update material request' });
    }
  }
);

// @desc    Get the current delivery staff's own material requests
// @route   GET /api/materials/requests/my
// @access  Delivery staff only
router.get(
  '/requests/my',
  requireRole('delivery'),
  async (req, res) => {
    try {
      const { status, orderNumber, search, page = 1, limit = 50 } = req.query;
      const query = { requestedBy: req.user._id };
      if (status) query.status = status;
      if (orderNumber) query.orderNumber = new RegExp(String(orderNumber).trim(), 'i');
      if (search) {
        query.$or = [
          { materialName: { $regex: search, $options: 'i' } },
          { orderNumber: { $regex: search, $options: 'i' } },
        ];
      }

      const pageNum = Math.max(1, parseInt(page, 10));
      const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
      const skip = (pageNum - 1) * limitNum;

      const [requests, total] = await Promise.all([
        MaterialRequest.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limitNum)
          .populate('material', 'name category')
          .lean(),
        MaterialRequest.countDocuments(query),
      ]);

      res.json({
        success: true,
        requests,
        pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
      });
    } catch (error) {
      console.error('Get my material requests error:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch material requests' });
    }
  }
);

// @desc    Delete a material request
// @route   DELETE /api/materials/requests/:id
// @access  Admin and cashier
router.delete(
  '/requests/:id',
  requireRole('admin', 'cashier'),
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid request ID' });
      }

      const request = await MaterialRequest.findByIdAndDelete(req.params.id);
      if (!request) {
        return res.status(404).json({ success: false, message: 'Material request not found' });
      }

      res.json({ success: true, message: 'Material request deleted' });
    } catch (error) {
      console.error('Delete material request error:', error);
      res.status(500).json({ success: false, message: 'Failed to delete material request' });
    }
  }
);

// ========== MATERIAL REQUESTS (ADMIN) ==========

// @desc    Get all material requests (admin)
// @route   GET /api/materials/requests/all
// @access  Admin and cashier report readers
router.get(
  '/requests/all',
  requireRole('admin', 'cashier'),
  async (req, res) => {
    try {
      const {
        status, orderNumber, staffId, start, end, page = 1, limit = 50
      } = req.query;
      const query = {};
      if (status) query.status = status;
      if (orderNumber) query.orderNumber = new RegExp(String(orderNumber).trim(), 'i');
      if (staffId) query.requestedBy = staffId;
      if (start || end) {
        query.createdAt = {};
        if (start) query.createdAt.$gte = new Date(start);
        if (end) {
          query.createdAt.$lte = new Date(end);
          query.createdAt.$lte.setHours(23, 59, 59, 999);
        }
      }

      const pageNum = Math.max(1, parseInt(page, 10));
      const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
      const skip = (pageNum - 1) * limitNum;

      const [requests, total] = await Promise.all([
        MaterialRequest.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limitNum)
          .populate('requestedBy', req.user.role === 'admin' ? 'name role email' : 'name role')
          .populate('fulfilledBy', 'name role')
          .populate('material', 'name category')
          .lean(),
        MaterialRequest.countDocuments(query),
      ]);

      res.json({
        success: true,
        requests,
        pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
      });
    } catch (error) {
      console.error('Get all material requests error:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch material requests' });
    }
  }
);

// @desc    Fulfil a material request (admin)
// @route   PATCH /api/materials/requests/:id/fulfill
// @access  Admin only
router.patch(
  '/requests/:id/fulfill',
  requirePermission(PERMISSIONS.MATERIALS_VIEW_ALL),
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid request ID' });
      }

      const request = await MaterialRequest.findById(req.params.id);
      if (!request) {
        return res.status(404).json({ success: false, message: 'Material request not found' });
      }
      if (request.status !== 'pending') {
        return res.status(400).json({ success: false, message: 'Only pending requests can be fulfilled' });
      }

      const fulfilledRequest = await MaterialRequest.findOneAndUpdate(
        { _id: request._id, status: 'pending' },
        {
          $set: {
            status: 'fulfilled',
            fulfilledBy: req.user._id,
            fulfilledByName: req.user.name || '',
            fulfilledAt: new Date(),
          },
        },
        { new: true }
      );
      if (!fulfilledRequest) {
        return res.status(409).json({ success: false, message: 'This request is no longer pending' });
      }

      const material = await DeliveryMaterial.findById(fulfilledRequest.material);
      if (material) {
        material.quantityInStock = Math.max(0, Number(material.quantityInStock || 0) - Number(fulfilledRequest.quantity || 0));
        await material.save();
      }

      const updated = await MaterialRequest.findById(fulfilledRequest._id)
        .populate('requestedBy', 'name role')
        .populate('fulfilledBy', 'name role')
        .populate('material', 'name category')
        .lean();

      res.json({ success: true, message: 'Material request fulfilled', request: updated });
    } catch (error) {
      console.error('Fulfill material request error:', error);
      res.status(500).json({ success: false, message: 'Failed to fulfil material request' });
    }
  }
);

// @desc    Cancel a material request
// @route   PATCH /api/materials/requests/:id/cancel
// @access  Delivery staff (own) / Admin
router.patch(
  '/requests/:id/cancel',
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid request ID' });
      }

      const request = await MaterialRequest.findById(req.params.id);
      if (!request) {
        return res.status(404).json({ success: false, message: 'Material request not found' });
      }

      const isAdmin = req.user.role === 'admin';
      const isOwner = request.requestedBy.toString() === req.user._id.toString();
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ success: false, message: 'Not authorized to cancel this request' });
      }
      if (['fulfilled', 'cancelled'].includes(request.status)) {
        return res.status(400).json({ success: false, message: 'Request cannot be cancelled' });
      }

      request.status = 'cancelled';
      await request.save();

      res.json({ success: true, message: 'Material request cancelled', request });
    } catch (error) {
      console.error('Cancel material request error:', error);
      res.status(500).json({ success: false, message: 'Failed to cancel material request' });
    }
  }
);

// @desc    Return a fulfilled material (stock is restored)
// @route   PATCH /api/materials/requests/:id/return
// @access  Admin only
router.patch(
  '/requests/:id/return',
  requirePermission(PERMISSIONS.MATERIALS_VIEW_ALL),
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid request ID' });
      }

      const request = await MaterialRequest.findById(req.params.id);
      if (!request) {
        return res.status(404).json({ success: false, message: 'Material request not found' });
      }
      if (request.status !== 'fulfilled') {
        return res.status(400).json({ success: false, message: 'Only fulfilled materials can be returned' });
      }

      request.status = 'returned';
      request.returnedBy = req.user._id;
      request.returnedByName = req.user.name || '';
      request.returnedAt = new Date();

      const material = await DeliveryMaterial.findById(request.material);
      if (material) {
        material.quantityInStock = Number(material.quantityInStock || 0) + Number(request.quantity || 0);
        await material.save();
      }

      await request.save();

      const updated = await MaterialRequest.findById(request._id)
        .populate('requestedBy', 'name role')
        .populate('fulfilledBy', 'name role')
        .populate('material', 'name category')
        .lean();

      res.json({ success: true, message: 'Material returned and stock restored', request: updated });
    } catch (error) {
      console.error('Return material request error:', error);
      res.status(500).json({ success: false, message: 'Failed to return material request' });
    }
  }
);

// ========== MATERIAL USAGE REPORT (ADMIN) ==========

// @desc    Get material usage report
// @route   GET /api/materials/reports/usage
// @access  Admin and cashier report readers
router.get(
  '/reports/usage',
  requirePagePermission('adminReports', 'read'),
  async (req, res) => {
    try {
      const { start, end, staffId, orderNumber, materialId } = req.query;
      const match = {};
      if (start || end) {
        match.createdAt = {};
        if (start) match.createdAt.$gte = new Date(start);
        if (end) {
          match.createdAt.$lte = new Date(end);
          match.createdAt.$lte.setHours(23, 59, 59, 999);
        }
      }
      if (staffId) match.requestedBy = staffId;
      if (orderNumber) match.orderNumber = new RegExp(String(orderNumber).trim(), 'i');
      if (materialId) match.material = materialId;

      const requests = await MaterialRequest.find(match)
        .sort({ createdAt: -1 })
        .populate('requestedBy', req.user.role === 'admin' ? 'name role email phone' : 'name role')
        .populate('material', 'name category price')
        .populate('orderId', 'orderNumber dailyOrderNumber status paymentStatus')
        .lean();

      const totalQuantity = requests.reduce((sum, r) => sum + Number(r.quantity || 0), 0);
      const totalValue = requests.reduce(
        (sum, r) => sum + Number(r.unitPrice || 0) * Number(r.quantity || 0),
        0
      );

      res.json({
        success: true,
        requests,
        summary: {
          totalRequests: requests.length,
          totalQuantity,
          totalValue: Math.round(totalValue * 100) / 100,
        },
      });
    } catch (error) {
      console.error('Material usage report error:', error);
      res.status(500).json({ success: false, message: 'Failed to build material usage report' });
    }
  }
);

module.exports = router;
