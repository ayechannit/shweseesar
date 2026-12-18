-- Daily clinic expenses (clinic-use purchases, CF fees paid back, utilities, etc.).
-- Not stock purchases and not a cash ledger: just what was spent each day.
-- The server also runs this on startup (ensureExpensesTable in index.js), so it is safe to re-run.
CREATE TABLE IF NOT EXISTS daily_expenses (
    id SERIAL PRIMARY KEY,
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    category VARCHAR(100) NOT NULL,
    description TEXT,
    paid_to VARCHAR(255),
    amount DECIMAL(14, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
    notes TEXT,
    is_active BOOLEAN DEFAULT true,
    created_by INTEGER,
    updated_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_daily_expenses_date ON daily_expenses (expense_date) WHERE is_active = true;

-- Expense categories managed in Master Data. daily_expenses.category stores the category name;
-- renaming a category in Master Data also renames it on its expenses (see index.js).
CREATE TABLE IF NOT EXISTS expense_categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_by INTEGER,
    updated_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_expense_categories_name ON expense_categories (LOWER(name)) WHERE is_active = true;

-- First run only: start with the usual categories plus any already used on expenses.
INSERT INTO expense_categories (name)
SELECT name FROM (
    SELECT unnest(ARRAY['Clinic Supplies', 'CF Fees', 'Utilities (Electricity / Water)', 'Phone & Internet',
                        'Staff Meals', 'Transport', 'Repairs & Maintenance', 'Cleaning', 'Salary', 'Rent', 'Other']) AS name
    UNION
    SELECT DISTINCT category FROM daily_expenses WHERE is_active = true
) seed
WHERE NOT EXISTS (SELECT 1 FROM expense_categories);
