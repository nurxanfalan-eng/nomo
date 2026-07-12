const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
require('dotenv').config();

async function runMigrations() {
  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL environment variable is not set');
    console.error('Please add DATABASE_URL to your .env file');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  try {
    console.log('🚀 Starting database migration...');

    // Enable pg_trgm extension first
    await pool.query('CREATE EXTENSION IF NOT EXISTS pg_trgm;');
    console.log('✅ pg_trgm extension enabled');

    // Read schema file
    const schemaPath = path.join(__dirname, '../../migrations/schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');

    // Execute schema
    await pool.query(schema);
    console.log('✅ Database schema created successfully');

    // Verify tables
    const result = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);
    console.log('📋 Tables created:', result.rows.map(r => r.table_name).join(', '));

    // Count numbers
    const countResult = await pool.query('SELECT COUNT(*) FROM numbers');
    console.log('📊 Numbers in database:', countResult.rows[0].count);

    console.log('✅ Migration completed successfully!');
    console.log('🔐 Default admin credentials:');
    console.log('   Username: admin');
    console.log('   Password: Admin123!');

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    throw error;
  } finally {
    await pool.end();
  }
}

runMigrations().catch(console.error);
