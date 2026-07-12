const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
// Also try local .env (for Render deployment where .env is in backend/)
require('dotenv').config();

const { apiLimiter } = require('./middleware/rateLimiter');
const numbersRouter = require('./routes/numbers');
const adminRouter = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 5000;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // Allow inline scripts for admin panel
  crossOriginEmbedderPolicy: false
}));

// CORS configuration
const allowedOrigins = process.env.ALLOWED_ORIGINS 
  ? process.env.ALLOWED_ORIGINS.split(',') 
  : ['http://localhost:3000', 'http://localhost:5000', 'http://localhost:8080'];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin) || 
        origin.endsWith('.onrender.com') ||
        origin.endsWith('.render.com')) {
      callback(null, true);
    } else {
      callback(null, true); // Allow all in development; restrict in production if needed
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate limiting
app.use('/api/', apiLimiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// API Routes
app.use('/api/numbers', numbersRouter);
app.use('/api/admin', adminRouter);

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    service: 'NumberStore011 API'
  });
});

// API info
app.get('/api', (req, res) => {
  res.json({
    name: 'NumberStore011 API',
    version: '1.0.0',
    endpoints: {
      public: [
        'GET /api/numbers',
        'GET /api/numbers/search',
        'GET /api/numbers/:id'
      ],
      admin: [
        'POST /api/admin/login',
        'GET /api/admin/verify',
        'GET /api/admin/dashboard',
        'GET /api/admin/numbers',
        'POST /api/admin/numbers',
        'PUT /api/admin/numbers/:id',
        'DELETE /api/admin/numbers/:id',
        'PATCH /api/admin/numbers/:id/status',
        'POST /api/admin/import',
        'GET /api/admin/export'
      ]
    }
  });
});

// Serve frontend static files (production)
const frontendPath = path.join(__dirname, '../frontend');
app.use(express.static(frontendPath));

// Admin panel route
app.get('/admin*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'admin.html'));
});

// Frontend routes
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ success: false, message: 'File too large (max 10MB)' });
  }
  res.status(500).json({ success: false, message: 'Internal server error' });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 NumberStore011 Server running on port ${PORT}`);
  console.log(`📡 API: http://localhost:${PORT}/api`);
  console.log(`🏠 Frontend: http://localhost:${PORT}`);
  console.log(`⚙️  Admin: http://localhost:${PORT}/admin`);
  console.log(`\n📊 Database: ${process.env.DATABASE_URL ? '✅ Connected' : '❌ DATABASE_URL not set'}`);
});

module.exports = app;
