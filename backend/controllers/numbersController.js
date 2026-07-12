const pool = require('../config/database');
const ExcelJS = require('exceljs');
const multer = require('multer');
const csv = require('csv-parser');
const stream = require('stream');

// GET /api/numbers - Public endpoint with pagination and filters
const getNumbers = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      category,
      operator,
      status = 'active',
      minPrice,
      maxPrice,
      sort = 'price',
      order = 'asc'
    } = req.query;

    const offset = (parseInt(page) - 1) * Math.min(parseInt(limit), 100);
    const maxLimit = Math.min(parseInt(limit), 100);

    let conditions = ['status = $1'];
    let params = [status];
    let paramIndex = 2;

    if (category) {
      conditions.push(`category = $${paramIndex}`);
      params.push(category);
      paramIndex++;
    }

    if (operator) {
      conditions.push(`operator = $${paramIndex}`);
      params.push(operator);
      paramIndex++;
    }

    if (minPrice) {
      conditions.push(`price >= $${paramIndex}`);
      params.push(parseFloat(minPrice));
      paramIndex++;
    }

    if (maxPrice) {
      conditions.push(`price <= $${paramIndex}`);
      params.push(parseFloat(maxPrice));
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const allowedSorts = ['price', 'created_at', 'phone'];
    const allowedOrders = ['asc', 'desc'];
    const sortColumn = allowedSorts.includes(sort) ? sort : 'price';
    const sortOrder = allowedOrders.includes(order.toLowerCase()) ? order.toUpperCase() : 'ASC';

    const query = `
      SELECT id, phone, price, operator, category, status, created_at
      FROM numbers
      ${whereClause}
      ORDER BY ${sortColumn} ${sortOrder}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    const countQuery = `
      SELECT COUNT(*) as total FROM numbers ${whereClause}
    `;

    params.push(maxLimit, offset);
    const [numbersResult, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, paramIndex - 1))
    ]);

    const total = parseInt(countResult.rows[0].total);
    const totalPages = Math.ceil(total / maxLimit);

    res.json({
      success: true,
      data: numbersResult.rows,
      pagination: {
        page: parseInt(page),
        limit: maxLimit,
        total,
        totalPages,
        hasNext: parseInt(page) < totalPages,
        hasPrev: parseInt(page) > 1
      }
    });

  } catch (error) {
    console.error('Get numbers error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// GET /api/numbers/search - Pattern search with X wildcards
const searchNumbers = async (req, res) => {
  try {
    const {
      q,
      page = 1,
      limit = 50,
      category,
      minPrice,
      maxPrice
    } = req.query;

    if (!q || q.trim().length === 0) {
      return getNumbers(req, res);
    }

    const searchTerm = q.trim();
    const offset = (parseInt(page) - 1) * Math.min(parseInt(limit), 100);
    const maxLimit = Math.min(parseInt(limit), 100);

    // Convert pattern with X to regex - X matches any single digit
    // Build SQL LIKE pattern
    let sqlPattern = searchTerm
      .replace(/[%_]/g, '') // Remove SQL wildcards for safety
      .replace(/X/gi, '_')   // X becomes _ (single char wildcard in LIKE)
      .replace(/\s/g, '');   // Remove spaces

    let conditions = ["status = 'active'", `phone LIKE $1`];
    let params = [`%${sqlPattern}%`];
    let paramIndex = 2;

    if (category) {
      conditions.push(`category = $${paramIndex}`);
      params.push(category);
      paramIndex++;
    }

    if (minPrice) {
      conditions.push(`price >= $${paramIndex}`);
      params.push(parseFloat(minPrice));
      paramIndex++;
    }

    if (maxPrice) {
      conditions.push(`price <= $${paramIndex}`);
      params.push(parseFloat(maxPrice));
      paramIndex++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const query = `
      SELECT id, phone, price, operator, category, status, created_at
      FROM numbers
      ${whereClause}
      ORDER BY price ASC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    const countQuery = `SELECT COUNT(*) as total FROM numbers ${whereClause}`;
    params.push(maxLimit, offset);

    const [numbersResult, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, paramIndex - 1))
    ]);

    const total = parseInt(countResult.rows[0].total);

    res.json({
      success: true,
      data: numbersResult.rows,
      pagination: {
        page: parseInt(page),
        limit: maxLimit,
        total,
        totalPages: Math.ceil(total / maxLimit)
      }
    });

  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// GET /api/numbers/:id
const getNumberById = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'SELECT * FROM numbers WHERE id = $1',
      [parseInt(id)]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Number not found' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Get by ID error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// POST /api/admin/numbers - Add new number
const addNumber = async (req, res) => {
  try {
    const { phone, price, operator, category, status = 'active' } = req.body;

    if (!phone || !price || !operator || !category) {
      return res.status(400).json({
        success: false,
        message: 'Phone, price, operator and category are required'
      });
    }

    // Clean phone number
    const cleanPhone = phone.replace(/\s/g, '');
    const validStatuses = ['active', 'reserved', 'sold'];
    
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const result = await pool.query(
      `INSERT INTO numbers (phone, price, operator, category, status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [cleanPhone, parseFloat(price), operator, category, status]
    );

    res.status(201).json({
      success: true,
      message: 'Number added successfully',
      data: result.rows[0]
    });

  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'This phone number already exists in the database'
      });
    }
    console.error('Add number error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// PUT /api/admin/numbers/:id - Update number
const updateNumber = async (req, res) => {
  try {
    const { id } = req.params;
    const { phone, price, operator, category, status } = req.body;

    const validStatuses = ['active', 'reserved', 'sold'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const cleanPhone = phone ? phone.replace(/\s/g, '') : null;

    const result = await pool.query(
      `UPDATE numbers
       SET phone = COALESCE($1, phone),
           price = COALESCE($2, price),
           operator = COALESCE($3, operator),
           category = COALESCE($4, category),
           status = COALESCE($5, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING *`,
      [cleanPhone, price ? parseFloat(price) : null, operator, category, status, parseInt(id)]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Number not found' });
    }

    res.json({
      success: true,
      message: 'Number updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'This phone number already exists'
      });
    }
    console.error('Update error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// DELETE /api/admin/numbers/:id
const deleteNumber = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      'DELETE FROM numbers WHERE id = $1 RETURNING *',
      [parseInt(id)]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Number not found' });
    }

    res.json({
      success: true,
      message: 'Number deleted successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// PATCH /api/admin/numbers/:id/status
const updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['active', 'reserved', 'sold'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status. Use: active, reserved, sold' });
    }

    const result = await pool.query(
      `UPDATE numbers SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
      [status, parseInt(id)]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Number not found' });
    }

    res.json({
      success: true,
      message: 'Status updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Status update error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// GET /api/admin/numbers - Admin get all numbers with full filters
const adminGetNumbers = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      category,
      operator,
      status,
      minPrice,
      maxPrice,
      search,
      sort = 'created_at',
      order = 'desc'
    } = req.query;

    const offset = (parseInt(page) - 1) * Math.min(parseInt(limit), 100);
    const maxLimit = Math.min(parseInt(limit), 100);

    let conditions = [];
    let params = [];
    let paramIndex = 1;

    if (search) {
      const cleanSearch = search.replace(/\s/g, '');
      conditions.push(`phone LIKE $${paramIndex}`);
      params.push(`%${cleanSearch}%`);
      paramIndex++;
    }

    if (category) {
      conditions.push(`category = $${paramIndex}`);
      params.push(category);
      paramIndex++;
    }

    if (operator) {
      conditions.push(`operator = $${paramIndex}`);
      params.push(operator);
      paramIndex++;
    }

    if (status) {
      conditions.push(`status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }

    if (minPrice) {
      conditions.push(`price >= $${paramIndex}`);
      params.push(parseFloat(minPrice));
      paramIndex++;
    }

    if (maxPrice) {
      conditions.push(`price <= $${paramIndex}`);
      params.push(parseFloat(maxPrice));
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const allowedSorts = ['price', 'created_at', 'phone', 'status', 'operator', 'category'];
    const allowedOrders = ['asc', 'desc'];
    const sortColumn = allowedSorts.includes(sort) ? sort : 'created_at';
    const sortOrder = allowedOrders.includes(order.toLowerCase()) ? order.toUpperCase() : 'DESC';

    const query = `
      SELECT * FROM numbers ${whereClause}
      ORDER BY ${sortColumn} ${sortOrder}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    const countQuery = `SELECT COUNT(*) as total FROM numbers ${whereClause}`;
    params.push(maxLimit, offset);

    const [numbersResult, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, paramIndex - 1))
    ]);

    const total = parseInt(countResult.rows[0].total);

    res.json({
      success: true,
      data: numbersResult.rows,
      pagination: {
        page: parseInt(page),
        limit: maxLimit,
        total,
        totalPages: Math.ceil(total / maxLimit)
      }
    });

  } catch (error) {
    console.error('Admin get numbers error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// POST /api/admin/import - Import from Excel/CSV
const importNumbers = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const fileBuffer = req.file.buffer;
    const fileName = req.file.originalname.toLowerCase();
    let numbers = [];

    if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
      // Parse Excel
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(fileBuffer);
      const worksheet = workbook.worksheets[0];

      let headers = [];
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) {
          headers = row.values.slice(1).map(h => String(h).toLowerCase().trim());
        } else {
          const values = row.values.slice(1);
          const obj = {};
          headers.forEach((h, i) => { obj[h] = values[i]; });
          if (obj.phone) {
            numbers.push({
              phone: String(obj.phone).replace(/\s/g, ''),
              price: parseFloat(obj.price) || 0,
              operator: obj.operator || 'Unknown',
              category: obj.category || 'Standard',
              status: obj.status || 'active'
            });
          }
        }
      });

    } else if (fileName.endsWith('.csv')) {
      // Parse CSV
      const results = await new Promise((resolve, reject) => {
        const rows = [];
        const readable = stream.Readable.from(fileBuffer.toString());
        readable
          .pipe(csv())
          .on('data', (data) => rows.push(data))
          .on('end', () => resolve(rows))
          .on('error', reject);
      });

      numbers = results.map(row => ({
        phone: (row.phone || '').replace(/\s/g, ''),
        price: parseFloat(row.price) || 0,
        operator: row.operator || 'Unknown',
        category: row.category || 'Standard',
        status: row.status || 'active'
      })).filter(n => n.phone);

    } else {
      return res.status(400).json({ success: false, message: 'Only .xlsx, .xls, and .csv files are supported' });
    }

    if (numbers.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid data found in file' });
    }

    // Upsert all numbers
    let inserted = 0;
    let updated = 0;
    let errors = 0;

    for (const num of numbers) {
      try {
        const result = await pool.query(
          `INSERT INTO numbers (phone, price, operator, category, status)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (phone) DO UPDATE
           SET price = EXCLUDED.price,
               operator = EXCLUDED.operator,
               category = EXCLUDED.category,
               status = EXCLUDED.status,
               updated_at = CURRENT_TIMESTAMP
           RETURNING (xmax = 0) as inserted`,
          [num.phone, num.price, num.operator, num.category, num.status]
        );
        if (result.rows[0].inserted) inserted++;
        else updated++;
      } catch (err) {
        errors++;
      }
    }

    res.json({
      success: true,
      message: 'Import completed',
      stats: { total: numbers.length, inserted, updated, errors }
    });

  } catch (error) {
    console.error('Import error:', error);
    res.status(500).json({ success: false, message: 'Import failed: ' + error.message });
  }
};

// GET /api/admin/export - Export to Excel
const exportNumbers = async (req, res) => {
  try {
    const result = await pool.query('SELECT phone, price, operator, category, status, created_at FROM numbers ORDER BY created_at DESC');

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Numbers');

    worksheet.columns = [
      { header: 'Phone', key: 'phone', width: 20 },
      { header: 'Price (AZN)', key: 'price', width: 15 },
      { header: 'Operator', key: 'operator', width: 15 },
      { header: 'Category', key: 'category', width: 15 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Created At', key: 'created_at', width: 25 }
    ];

    // Style header row
    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD4AF37' }
    };

    result.rows.forEach(row => {
      worksheet.addRow({
        phone: row.phone,
        price: parseFloat(row.price),
        operator: row.operator,
        category: row.category,
        status: row.status,
        created_at: new Date(row.created_at).toLocaleString('az-AZ')
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=numberstore-export-${Date.now()}.xlsx`);

    await workbook.xlsx.write(res);
    res.end();

  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ success: false, message: 'Export failed' });
  }
};

// GET /api/admin/dashboard - Dashboard stats
const getDashboard = async (req, res) => {
  try {
    const [stats, recent, recentUpdated] = await Promise.all([
      pool.query(`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
          SUM(CASE WHEN status = 'reserved' THEN 1 ELSE 0 END) as reserved,
          SUM(CASE WHEN status = 'sold' THEN 1 ELSE 0 END) as sold,
          AVG(price) as avg_price,
          MIN(price) as min_price,
          MAX(price) as max_price
        FROM numbers
      `),
      pool.query('SELECT * FROM numbers ORDER BY created_at DESC LIMIT 10'),
      pool.query('SELECT * FROM numbers ORDER BY updated_at DESC LIMIT 10')
    ]);

    res.json({
      success: true,
      data: {
        stats: stats.rows[0],
        recentNumbers: recent.rows,
        recentUpdated: recentUpdated.rows
      }
    });

  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = {
  getNumbers,
  searchNumbers,
  getNumberById,
  addNumber,
  updateNumber,
  deleteNumber,
  updateStatus,
  adminGetNumbers,
  importNumbers,
  exportNumbers,
  getDashboard
};
