-- NumberStore011 Database Schema
-- PostgreSQL Migration File

-- Create numbers table
CREATE TABLE IF NOT EXISTS numbers (
    id SERIAL PRIMARY KEY,
    phone VARCHAR(20) UNIQUE NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    operator VARCHAR(50) NOT NULL DEFAULT 'Unknown',
    category VARCHAR(50) NOT NULL DEFAULT 'Standard',
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'reserved', 'sold')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create index on phone for fast search
CREATE INDEX IF NOT EXISTS idx_numbers_phone ON numbers(phone);
CREATE INDEX IF NOT EXISTS idx_numbers_status ON numbers(status);
CREATE INDEX IF NOT EXISTS idx_numbers_category ON numbers(category);
CREATE INDEX IF NOT EXISTS idx_numbers_operator ON numbers(operator);
CREATE INDEX IF NOT EXISTS idx_numbers_price ON numbers(price);

-- GIN index for full text search on phone
CREATE INDEX IF NOT EXISTS idx_numbers_phone_gin ON numbers USING gin(phone gin_trgm_ops);

-- Create admins table
CREATE TABLE IF NOT EXISTS admins (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP WITH TIME ZONE
);

-- Create sessions table
CREATE TABLE IF NOT EXISTS sessions (
    id SERIAL PRIMARY KEY,
    admin_id INTEGER REFERENCES admins(id) ON DELETE CASCADE,
    token VARCHAR(500) UNIQUE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to numbers table
DROP TRIGGER IF EXISTS update_numbers_updated_at ON numbers;
CREATE TRIGGER update_numbers_updated_at
    BEFORE UPDATE ON numbers
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Enable pg_trgm extension for fuzzy search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Insert default admin (username: admin, password: Admin123!)
-- Password hash for 'Admin123!' using bcrypt
INSERT INTO admins (username, password_hash, email)
VALUES (
    'admin',
    '$2b$12$vsd4tp.o5/PW23VZw.EglezGnO.3/buM7XeJxUOezDz9/pcykK5We',
    'admin@numberstore011.az'
) ON CONFLICT (username) DO NOTHING;

-- Insert sample VIP numbers for testing
INSERT INTO numbers (phone, price, operator, category, status) VALUES
('0507777777', 2500.00, 'Azercell', 'VIP', 'active'),
('0709999999', 2200.00, 'Azercell', 'VIP', 'active'),
('0555555555', 2000.00, 'Bakcell', 'VIP', 'active'),
('0501010101', 1800.00, 'Azercell', 'VIP', 'active'),
('0701111111', 1700.00, 'Azercell', 'VIP', 'active'),
('0551011010', 1600.00, 'Bakcell', 'VIP', 'active'),
('0702020202', 1500.00, 'Azercell', 'VIP', 'active'),
('0509090909', 1400.00, 'Azercell', 'VIP', 'active'),
('0556661234', 850.00, 'Bakcell', 'Gold', 'active'),
('0706660000', 920.00, 'Azercell', 'Gold', 'active'),
('0559401234', 450.00, 'Bakcell', 'Gold', 'active'),
('0504441234', 380.00, 'Azercell', 'Gold', 'active'),
('0512345678', 280.00, 'Azercell', 'Platinum', 'active'),
('0702345678', 320.00, 'Azercell', 'Platinum', 'active'),
('0559876543', 250.00, 'Bakcell', 'Platinum', 'active'),
('0504567890', 190.00, 'Azercell', 'Budget', 'active'),
('0708765432', 175.00, 'Azercell', 'Budget', 'active'),
('0558888888', 1200.00, 'Bakcell', 'VIP', 'active'),
('0559999999', 1100.00, 'Bakcell', 'VIP', 'active'),
('0501234567', 350.00, 'Azercell', 'Platinum', 'active'),
('0707654321', 290.00, 'Azercell', 'Platinum', 'active'),
('0556543210', 220.00, 'Bakcell', 'Budget', 'active'),
('0505050505', 980.00, 'Azercell', 'Gold', 'active'),
('0556565656', 760.00, 'Bakcell', 'Gold', 'active'),
('0703030303', 850.00, 'Azercell', 'Gold', 'active'),
('0504040404', 690.00, 'Azercell', 'Gold', 'active'),
('0559406018', 450.00, 'Bakcell', 'Gold', 'active'),
('0551234560', 180.00, 'Bakcell', 'Budget', 'active'),
('0709087654', 210.00, 'Azercell', 'Budget', 'active'),
('0506660606', 670.00, 'Azercell', 'Gold', 'active')
ON CONFLICT (phone) DO NOTHING;
