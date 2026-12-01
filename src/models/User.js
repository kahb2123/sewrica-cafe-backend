const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true,
    unique: true
  },
  password: {
    type: String,
    required: true
  },
  phone: {
    type: String,
    required: true
  },
  profilePicture: {
    type: String,
    default: ''
  },
  role: {
    type: String,
    enum: ['customer', 'admin', 'cashier', 'cook', 'delivery', 'waiter', 'supply_chain'],
    default: 'customer'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  extraPermissions: {
    type: [String],
    default: []
  },
  deniedPermissions: {
    type: [String],
    default: []
  },
  pageAccessOverrides: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
});

// NO PRE-SAVE HOOKS AT ALL
// We'll hash passwords in the controller/routes

module.exports = mongoose.model('User', userSchema);