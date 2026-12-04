const PurchaseOrder = require('../models/PurchaseOrder');
const Ingredient = require('../models/Ingredient');
const Supplier = require('../models/Supplier');
const FinancialTransaction = require('../models/FinancialTransaction');
const { mongoose } = require('mongoose');

// @desc    Get all purchase orders
// @route   GET /api/purchase-orders
// @access  Private (admin, supply_chain)
const getAllPurchaseOrders = async (req, res) => {
  try {
    const { status, supplier, paymentStatus, start, end, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (supplier) filter.supplier = supplier;
    if (paymentStatus) filter.paymentStatus = paymentStatus;
    if (start || end) {
      filter.orderDate = {};
      if (start) filter.orderDate.$gte = new Date(start);
      if (end) filter.orderDate.$lte = new Date(end);
    }
    const skip = (Number(page) - 1) * Number(limit);
    const orders = await PurchaseOrder.find(filter)
      .populate('supplier', 'name phone')
      .populate('createdBy', 'name')
      .populate('receivedBy', 'name')
      .sort({ orderDate: -1 })
      .skip(skip)
      .limit(Number(limit));
    const total = await PurchaseOrder.countDocuments(filter);
    res.json({
      success: true,
      data: orders,
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load purchase orders' });
  }
};

// @desc    Get a single purchase order
// @route   GET /api/purchase-orders/:id
// @access  Private
const getPurchaseOrder = async (req, res) => {
  try {
    const order = await PurchaseOrder.findById(req.params.id)
      .populate('supplier', 'name phone email address')
      .populate('createdBy', 'name')
      .populate('receivedBy', 'name');
    if (!order) return res.status(404).json({ success: false, message: 'Purchase order not found' });
    res.json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load purchase order' });
  }
};

// @desc    Create a purchase order
// @route   POST /api/purchase-orders
// @access  Private (admin, supply_chain)
const createPurchaseOrder = async (req, res) => {
  try {
    const { supplier, items, invoiceNumber, orderDate, expectedDeliveryDate, notes } = req.body;

    if (!supplier) {
      return res.status(400).json({ success: false, message: 'Supplier is required' });
    }
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Purchase order must have at least one item' });
    }

    const supplierDoc = await Supplier.findById(supplier);
    if (!supplierDoc) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    // Generate PO number
    const count = await PurchaseOrder.countDocuments() + 1;
    const poNumber = `PO-${String(count).padStart(5, '0')}`;

    const normalizedItems = items.map(item => {
      const quantity = Number(item.orderedQuantity);
      const unitCost = Number(item.unitCost) || 0;
      return {
        ingredient: item.ingredient,
        ingredientName: item.ingredientName,
        unit: item.unit,
        unitAbbreviation: item.unitAbbreviation,
        orderedQuantity: quantity,
        receivedQuantity: 0,
        unitCost,
        totalCost: round2(quantity * unitCost),
        isReceived: false,
        notes: item.notes || ''
      };
    });

    const subtotal = round2(normalizedItems.reduce((sum, it) => sum + it.totalCost, 0));
    const totalAmount = round2(subtotal);

    const po = await PurchaseOrder.create({
      purchaseOrderNumber: poNumber,
      supplier,
      supplierName: supplierDoc.name,
      status: 'draft',
      items: normalizedItems,
      subtotal,
      totalAmount,
      invoiceNumber: invoiceNumber || '',
      orderDate: orderDate ? new Date(orderDate) : new Date(),
      expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : undefined,
      notes: notes || '',
      createdBy: req.user._id,
      createdByName: req.user.name || ''
    });

    const saved = await PurchaseOrder.findById(po._id).populate('supplier', 'name phone');
    res.status(201).json({ success: true, data: saved });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create purchase order' });
  }
};

// @desc    Update a purchase order (draft only)
// @route   PATCH /api/purchase-orders/:id
// @access  Private (admin, supply_chain)
const updatePurchaseOrder = async (req, res) => {
  try {
    const po = await PurchaseOrder.findById(req.params.id);
    if (!po) return res.status(404).json({ success: false, message: 'Purchase order not found' });
    if (po.status !== 'draft') {
      return res.status(400).json({ success: false, message: 'Only draft purchase orders can be edited' });
    }

    const { supplier, items, invoiceNumber, expectedDeliveryDate, notes, status } = req.body;
    const updates = {};
    if (supplier) {
      const supplierDoc = await Supplier.findById(supplier);
      if (!supplierDoc) return res.status(404).json({ success: false, message: 'Supplier not found' });
      updates.supplier = supplier;
      updates.supplierName = supplierDoc.name;
    }
    if (items && Array.isArray(items)) {
      const normalizedItems = items.map(item => {
        const quantity = Number(item.orderedQuantity);
        const unitCost = Number(item.unitCost) || 0;
        return {
          ...item,
          orderedQuantity: quantity,
          receivedQuantity: item.receivedQuantity !== undefined ? Number(item.receivedQuantity) : 0,
          unitCost,
          totalCost: round2(quantity * unitCost),
          isReceived: item.isReceived === true
        };
      });
      updates.items = normalizedItems;
      updates.subtotal = round2(normalizedItems.reduce((sum, it) => sum + it.totalCost, 0));
      updates.totalAmount = round2(updates.subtotal);
    }
    if (invoiceNumber !== undefined) updates.invoiceNumber = invoiceNumber;
    if (expectedDeliveryDate !== undefined) updates.expectedDeliveryDate = new Date(expectedDeliveryDate);
    if (notes !== undefined) updates.notes = notes;
    if (status) updates.status = status;

    const updated = await PurchaseOrder.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true })
      .populate('supplier', 'name phone');
    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update purchase order' });
  }
};

// @desc    Receive items on a purchase order (adds stock to ingredients)
// @route   PATCH /api/purchase-orders/:id/receive
// @access  Private (admin, supply_chain)
const receivePurchaseOrder = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const { receivedItems, receivedByName } = req.body;

    const po = await PurchaseOrder.findById(req.params.id).session(session);
    if (!po) {
      const error = new Error('Purchase order not found');
      error.statusCode = 404;
      throw error;
    }
    if (po.status === 'received') {
      return res.status(400).json({ success: false, message: 'Purchase order already fully received' });
    }

    if (!receivedItems || !Array.isArray(receivedItems) || receivedItems.length === 0) {
      return res.status(400).json({ success: false, message: 'Received items are required' });
    }

    let newlyReceived = 0;
    for (const received of receivedItems) {
      const itemIndex = po.items.findIndex(it => String(it._id) === String(received.itemId));
      if (itemIndex === -1) continue;
      const item = po.items[itemIndex];
      const receiveQty = Number(received.quantity);
      if (!Number.isFinite(receiveQty) || receiveQty <= 0) continue;

      const newReceived = Math.min(Number(item.receivedQuantity || 0) + receiveQty, Number(item.orderedQuantity));
      const added = newReceived - Number(item.receivedQuantity || 0);
      if (added <= 0) continue;

      item.receivedQuantity = newReceived;
      item.isReceived = newReceived >= Number(item.orderedQuantity);
      item.receivedAt = new Date();

      // Add stock to ingredient
      const ingredient = await Ingredient.findById(item.ingredient).session(session);
      if (ingredient) {
        ingredient.quantity = Number(ingredient.quantity) + added;
        if (!ingredient.avgCost || ingredient.avgCost === 0) {
          ingredient.avgCost = Number(item.unitCost);
        } else {
          // Weighted average cost
          const prevQty = Number(ingredient.quantity) - added;
          ingredient.avgCost = round2(((prevQty * Number(ingredient.avgCost)) + (added * Number(item.unitCost))) / Number(ingredient.quantity));
        }
        ingredient.unitPrice = Number(item.unitCost);
        ingredient.supplier = po.supplier;
        await ingredient.save({ session });
      }

      newlyReceived += added;
    }

    // Determine overall status
    const allReceived = po.items.every(it => Number(it.receivedQuantity || 0) >= Number(it.orderedQuantity));
    const anyReceived = po.items.some(it => Number(it.receivedQuantity || 0) > 0);
    po.status = allReceived ? 'received' : (anyReceived ? 'partial' : po.status);
    if (allReceived) po.receivedDate = new Date();
    po.receivedBy = req.user._id;

    await po.save({ session });

    // Record financial transaction for received value
    if (newlyReceived > 0) {
      const receivedValue = po.items.reduce((sum, it) => {
        const received = Number(it.receivedQuantity || 0);
        return sum + (received * Number(it.unitCost || 0));
      }, 0);
      await FinancialTransaction.create([{
        transactionNumber: `FIN-${Date.now()}`,
        type: 'purchase',
        category: 'ingredients',
        description: `Purchase order ${po.purchaseOrderNumber} - received stock`,
        amount: round2(receivedValue),
        currency: 'ETB',
        date: new Date(),
        paymentMethod: 'cash',
        referenceType: 'purchase_order',
        referenceId: po._id,
        referenceNumber: po.purchaseOrderNumber,
        recordedBy: req.user._id,
        recordedByName: receivedByName || (req.user.name || '')
      }], { session });
    }

    await session.commitTransaction();

    const saved = await PurchaseOrder.findById(po._id).populate('supplier', 'name phone');
    res.json({ success: true, data: saved });
  } catch (error) {
    await session.abortTransaction();
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to receive purchase order' });
  } finally {
    session.endSession();
  }
};

// @desc    Cancel a purchase order
// @route   PATCH /api/purchase-orders/:id/cancel
// @access  Private (admin only)
const cancelPurchaseOrder = async (req, res) => {
  try {
    const po = await PurchaseOrder.findById(req.params.id);
    if (!po) return res.status(404).json({ success: false, message: 'Purchase order not found' });
    if (po.status === 'received') {
      return res.status(400).json({ success: false, message: 'Cannot cancel a fully received purchase order' });
    }
    po.status = 'cancelled';
    await po.save();
    res.json({ success: true, data: po });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to cancel purchase order' });
  }
};

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

module.exports = {
  getAllPurchaseOrders,
  getPurchaseOrder,
  createPurchaseOrder,
  updatePurchaseOrder,
  receivePurchaseOrder,
  cancelPurchaseOrder
};
