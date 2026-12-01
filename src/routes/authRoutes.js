const express = require('express');
const router = express.Router();
const { 
  registerUser, 
  loginUser, 
  getUserProfile,
  updateUserProfile,
  changeUserPassword,
  getUserPermissions,
  getRoleMap,
  updatePageAccess,
  getUserPermissionOverrides,
  updateUserPermissions,
  updateUserPageAccess
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { requireRole, requirePermission } = require('../middleware/roleMiddleware');
const { uploadSingleProfileImage } = require('../middleware/uploadMiddleware');

router.post('/register', registerUser);
router.post('/login', loginUser);

router.get('/profile', protect, getUserProfile);
router.put('/profile', protect, uploadSingleProfileImage(), updateUserProfile);
router.put('/change-password', protect, changeUserPassword);
router.get('/permissions', protect, getUserPermissions);
router.get('/roles', protect, requireRole('admin'), getRoleMap);
router.put('/roles/page-access', protect, requireRole('admin'), updatePageAccess);

router.get('/staff/:userId/permissions', protect, requireRole('admin'), getUserPermissionOverrides);
router.put('/staff/:userId/permissions', protect, requireRole('admin'), updateUserPermissions);
router.put('/staff/:userId/page-access', protect, requireRole('admin'), updateUserPageAccess);

module.exports = router;