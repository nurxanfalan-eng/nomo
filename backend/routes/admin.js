const express = require('express');
const router = express.Router();
const multer = require('multer');
const { authMiddleware } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const { login, changePassword, verifyToken } = require('../controllers/authController');
const {
  addNumber,
  updateNumber,
  deleteNumber,
  updateStatus,
  adminGetNumbers,
  importNumbers,
  exportNumbers,
  getDashboard
} = require('../controllers/numbersController');

// Multer setup - memory storage for file imports
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (req, file, cb) => {
    const allowed = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv',
      'application/csv'
    ];
    if (allowed.includes(file.mimetype) ||
        file.originalname.endsWith('.xlsx') ||
        file.originalname.endsWith('.xls') ||
        file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel and CSV files are allowed'));
    }
  }
});

// Auth routes
router.post('/login', authLimiter, login);
router.get('/verify', authMiddleware, verifyToken);
router.post('/change-password', authMiddleware, changePassword);

// Protected admin routes
router.get('/dashboard', authMiddleware, getDashboard);
router.get('/numbers', authMiddleware, adminGetNumbers);
router.post('/numbers', authMiddleware, addNumber);
router.put('/numbers/:id', authMiddleware, updateNumber);
router.delete('/numbers/:id', authMiddleware, deleteNumber);
router.patch('/numbers/:id/status', authMiddleware, updateStatus);
router.post('/import', authMiddleware, upload.single('file'), importNumbers);
router.get('/export', authMiddleware, exportNumbers);

module.exports = router;
