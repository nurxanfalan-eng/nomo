const express = require('express');
const router = express.Router();
const {
  getNumbers,
  searchNumbers,
  getNumberById
} = require('../controllers/numbersController');
const { searchLimiter } = require('../middleware/rateLimiter');

// Public routes
router.get('/', getNumbers);
router.get('/search', searchLimiter, searchNumbers);
router.get('/:id', getNumberById);

module.exports = router;
