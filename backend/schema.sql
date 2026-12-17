
-- =========================================
-- AGUNTA MARYAM CHURCH DATABASE
-- =========================================

-- 1. MEMBERS TABLE
CREATE TABLE IF NOT EXISTS members (
    id SERIAL PRIMARY KEY,
    member_number VARCHAR(50) UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    gender VARCHAR(20),
    phone VARCHAR(30),
    email VARCHAR(150),
    address TEXT,
    joined_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(20) NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. PAYMENTS TABLE
CREATE TABLE IF NOT EXISTS payments (
    id SERIAL PRIMARY KEY,
    member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    payment_month INTEGER NOT NULL CHECK (payment_month BETWEEN 1 AND 12),
    payment_year INTEGER NOT NULL CHECK (payment_year >= 2000),
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    receipt_number VARCHAR(100) UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (member_id, payment_month, payment_year)
);

-- 3. EXPENSES TABLE
CREATE TABLE IF NOT EXISTS expenses (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(100) NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. CHURCH SETTINGS TABLE
CREATE TABLE IF NOT EXISTS church_settings (
    id SERIAL PRIMARY KEY,
    church_name VARCHAR(200) NOT NULL DEFAULT 'Agunta Maryam Church',
    church_location VARCHAR(200) DEFAULT 'Agunta, Ethiopia',
    monthly_contribution NUMERIC(12,2) NOT NULL DEFAULT 200,
    monthly_penalty NUMERIC(12,2) NOT NULL DEFAULT 20,
    currency VARCHAR(10) NOT NULL DEFAULT 'ETB',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- DEFAULT CHURCH SETTINGS
INSERT INTO church_settings (
    church_name,
    church_location,
    monthly_contribution,
    monthly_penalty,
    currency
)
SELECT
    'Agunta Maryam Church',
    'Agunta, Ethiopia',
    200,
    20,
    'ETB'
WHERE NOT EXISTS (
    SELECT 1 FROM church_settings
);

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_members_full_name
ON members(full_name);

CREATE INDEX IF NOT EXISTS idx_payments_member_id
ON payments(member_id);

CREATE INDEX IF NOT EXISTS idx_payments_year_month
ON payments(payment_year, payment_month);

CREATE INDEX IF NOT EXISTS idx_expenses_date
ON expenses(expense_date);
