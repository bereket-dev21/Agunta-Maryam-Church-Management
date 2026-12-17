
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

// =====================================
// MIDDLEWARE
// =====================================
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true
}));
app.use(express.json({ limit: '2mb' }));

// =====================================
// HOME
// =====================================

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Agunta Maryam Church Backend API is running!'
  });
});

// =====================================
// HEALTH CHECK
// =====================================

app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS current_time');

    res.json({
      success: true,
      message: 'Backend and PostgreSQL are connected successfully!',
      databaseTime: result.rows[0].current_time
    });
  } catch (error) {
    console.error('DATABASE ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Database connection failed.'
    });
  }
});

// =====================================
// ADMIN INITIALIZATION
// =====================================

const initializeAdmin = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      username VARCHAR(100) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      full_name VARCHAR(150) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;

  if (!username || !password) {
    throw new Error('ADMIN_USERNAME or ADMIN_PASSWORD is missing in .env');
  }

  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is missing in .env');
  }

  const cleanUsername = username.trim();

  const hashedPassword = await bcrypt.hash(password, 12);

  const existing = await pool.query(
    'SELECT id FROM admins WHERE username = $1',
    [cleanUsername]
  );

  if (existing.rows.length === 0) {
    await pool.query(
      `INSERT INTO admins (username, password, full_name)
       VALUES ($1, $2, $3)`,
      [cleanUsername, hashedPassword, 'Church Administrator']
    );

    console.log('Initial admin account created successfully.');
  } else {
    await pool.query(
      `UPDATE admins
       SET password = $1
       WHERE username = $2`,
      [hashedPassword, cleanUsername]
    );

    console.log('Admin password synchronized successfully.');
  }

  console.log('Admin authentication table is ready.');
};

// =====================================
// ADMIN LOGIN
// =====================================

app.post('/api/admin/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      !username.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required.'
      });
    }

    const result = await pool.query(
      `SELECT id, username, password, full_name
       FROM admins
       WHERE username = $1`,
      [username.trim()]
    );

    if (!result.rows.length) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password.'
      });
    }

    const admin = result.rows[0];

    const passwordMatch = await bcrypt.compare(
      password,
      admin.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password.'
      });
    }

    const token = jwt.sign(
      {
        id: admin.id,
        username: admin.username,
        role: 'admin'
      },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({
      success: true,
      message: 'Admin login successful!',
      token,
      admin: {
        id: admin.id,
        username: admin.username,
        full_name: admin.full_name
      }
    });
  } catch (error) {
    console.error('ADMIN LOGIN ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Admin login failed.'
    });
  }
});

// =====================================
// VERIFY ADMIN TOKEN
// =====================================

const verifyAdmin = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    const token = authHeader.split(' ')[1];

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    if (decoded.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin access required.'
      });
    }

    req.admin = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.'
    });
  }
};

// =====================================
// VERIFY CURRENT ADMIN
// =====================================

app.get('/api/admin/me', verifyAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, username, full_name, created_at
       FROM admins
       WHERE id = $1`,
      [req.admin.id]
    );

    if (!result.rows.length) {
      return res.status(401).json({
        success: false,
        message: 'Admin account not found.'
      });
    }

    res.json({
      success: true,
      admin: result.rows[0]
    });
  } catch (error) {
    console.error('ADMIN VERIFY ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Failed to verify admin.'
    });
  }
});

// =====================================
// PROTECT ALL REMAINING API ROUTES
// =====================================

// From here onward, every /api route requires an admin token.
app.use('/api', verifyAdmin);

// =====================================
// MEMBERS MANAGEMENT API
// =====================================

// GET ALL MEMBERS
app.get('/api/members', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM members ORDER BY id DESC'
    );

    res.json({
      success: true,
      count: result.rows.length,
      members: result.rows
    });
  } catch (error) {
    console.error('GET MEMBERS ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve members.'
    });
  }
});

// GET SINGLE MEMBER
app.get('/api/members/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid member ID.'
      });
    }

    const result = await pool.query(
      'SELECT * FROM members WHERE id = $1',
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Member not found.'
      });
    }

    res.json({
      success: true,
      member: result.rows[0]
    });
  } catch (error) {
    console.error('GET MEMBER ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve member.'
    });
  }
});

// ADD MEMBER
app.post('/api/members', async (req, res) => {
  try {
    const {
      member_number,
      full_name,
      gender,
      phone,
      email,
      address,
      joined_date,
      status
    } = req.body;

    if (typeof full_name !== 'string' || !full_name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Full name is required.'
      });
    }

    const result = await pool.query(
      `INSERT INTO members
       (member_number, full_name, gender, phone, email,
        address, joined_date, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [
        member_number || null,
        full_name.trim(),
        gender || null,
        phone || null,
        email || null,
        address || null,
        joined_date || new Date().toISOString().slice(0, 10),
        status || 'Active'
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Member registered successfully!',
      member: result.rows[0]
    });
  } catch (error) {
    console.error('ADD MEMBER ERROR:', error);

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'This member number already exists.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to register member.'
    });
  }
});

// UPDATE MEMBER
app.put('/api/members/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid member ID.'
      });
    }

    const {
      member_number,
      full_name,
      gender,
      phone,
      email,
      address,
      joined_date,
      status
    } = req.body;

    if (typeof full_name !== 'string' || !full_name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Full name is required.'
      });
    }

    const result = await pool.query(
      `UPDATE members SET
        member_number = $1,
        full_name = $2,
        gender = $3,
        phone = $4,
        email = $5,
        address = $6,
        joined_date = $7,
        status = $8,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $9
       RETURNING *`,
      [
        member_number || null,
        full_name.trim(),
        gender || null,
        phone || null,
        email || null,
        address || null,
        joined_date || new Date().toISOString().slice(0, 10),
        status || 'Active',
        id
      ]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Member not found.'
      });
    }

    res.json({
      success: true,
      message: 'Member updated successfully!',
      member: result.rows[0]
    });
  } catch (error) {
    console.error('UPDATE MEMBER ERROR:', error);

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'This member number already exists.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to update member.'
    });
  }
});

// DELETE MEMBER
app.delete('/api/members/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid member ID.'
      });
    }

    const result = await pool.query(
      'DELETE FROM members WHERE id = $1 RETURNING *',
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Member not found.'
      });
    }

    res.json({
      success: true,
      message: 'Member deleted successfully!'
    });
  } catch (error) {
    console.error('DELETE MEMBER ERROR:', error);

    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete this member because payment records are linked to them.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to delete member.'
    });
  }
});

// =====================================
// MONTHLY PAYMENTS API
// =====================================

// GET ALL PAYMENTS
app.get('/api/payments', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        p.*,
        m.full_name,
        m.member_number,
        m.phone
      FROM payments p
      INNER JOIN members m ON m.id = p.member_id
      ORDER BY p.payment_year DESC,
               p.payment_month DESC,
               p.id DESC
    `);

    res.json({
      success: true,
      count: result.rows.length,
      payments: result.rows
    });
  } catch (error) {
    console.error('GET PAYMENTS ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve payments.'
    });
  }
});

// GET PAYMENTS FOR ONE MEMBER
app.get('/api/payments/member/:memberId', async (req, res) => {
  try {
    const memberId = Number(req.params.memberId);

    if (!Number.isInteger(memberId) || memberId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid member ID.'
      });
    }

    const result = await pool.query(
      `SELECT * FROM payments
       WHERE member_id = $1
       ORDER BY payment_year DESC, payment_month DESC`,
      [memberId]
    );

    res.json({
      success: true,
      count: result.rows.length,
      payments: result.rows
    });
  } catch (error) {
    console.error('GET MEMBER PAYMENTS ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve member payments.'
    });
  }
});

// ADD PAYMENT
app.post('/api/payments', async (req, res) => {
  try {
    const {
      member_id,
      amount,
      payment_month,
      payment_year,
      payment_date,
      description
    } = req.body;

    const memberId = Number(member_id);
    const paymentAmount = Number(amount);
    const month = Number(payment_month);
    const year = Number(payment_year);

    if (!Number.isInteger(memberId) || memberId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'A valid member is required.'
      });
    }

    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Payment amount must be greater than zero.'
      });
    }

    if (!Number.isInteger(month) || month < 1 || month > 12) {
      return res.status(400).json({
        success: false,
        message: 'Payment month must be between 1 and 12.'
      });
    }

    if (!Number.isInteger(year) || year < 2000 || year > 9999) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment year.'
      });
    }

    const memberResult = await pool.query(
      'SELECT id FROM members WHERE id = $1',
      [memberId]
    );

    if (!memberResult.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Member not found.'
      });
    }

    const receiptNumber =
      `AGM-${year}${String(month).padStart(2, '0')}-${Date.now()}`;

    const result = await pool.query(
      `INSERT INTO payments
       (member_id, amount, payment_month, payment_year,
        payment_date, receipt_number, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [
        memberId,
        paymentAmount,
        month,
        year,
        payment_date || new Date().toISOString().slice(0, 10),
        receiptNumber,
        description || null
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Payment recorded successfully!',
      payment: result.rows[0]
    });
  } catch (error) {
    console.error('ADD PAYMENT ERROR:', error);

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'This member has already paid for the selected month.'
      });
    }

    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: 'Invalid member selected.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to record payment.'
    });
  }
});

// DELETE PAYMENT
app.delete('/api/payments/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment ID.'
      });
    }

    const result = await pool.query(
      'DELETE FROM payments WHERE id = $1 RETURNING *',
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found.'
      });
    }

    res.json({
      success: true,
      message: 'Payment deleted successfully!'
    });
  } catch (error) {
    console.error('DELETE PAYMENT ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Failed to delete payment.'
    });
  }
});

// =====================================
// EXPENSES MANAGEMENT API
// =====================================

// GET ALL EXPENSES
app.get('/api/expenses', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM expenses ORDER BY expense_date DESC, id DESC'
    );

    res.json({
      success: true,
      count: result.rows.length,
      expenses: result.rows
    });
  } catch (error) {
    console.error('GET EXPENSES ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve expenses.'
    });
  }
});

// ADD EXPENSE
app.post('/api/expenses', async (req, res) => {
  try {
    const { title, category, amount, date, description } = req.body;
    const expenseAmount = Number(amount);

    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Expense title is required.'
      });
    }

    if (typeof category !== 'string' || !category.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Expense category is required.'
      });
    }

    if (!Number.isFinite(expenseAmount) || expenseAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Amount must be greater than zero.'
      });
    }

    const result = await pool.query(
      `INSERT INTO expenses
       (title, category, amount, expense_date, description)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        title.trim(),
        category.trim(),
        expenseAmount,
        date || new Date().toISOString().slice(0, 10),
        description || null
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Expense added successfully!',
      expense: result.rows[0]
    });
  } catch (error) {
    console.error('ADD EXPENSE ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Failed to add expense.'
    });
  }
});

// UPDATE EXPENSE
app.put('/api/expenses/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { title, category, amount, date, description } = req.body;
    const expenseAmount = Number(amount);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expense ID.'
      });
    }

    if (
      typeof title !== 'string' || !title.trim() ||
      typeof category !== 'string' || !category.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Title and category are required.'
      });
    }

    if (!Number.isFinite(expenseAmount) || expenseAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Amount must be greater than zero.'
      });
    }

    const result = await pool.query(
      `UPDATE expenses SET
        title = $1,
        category = $2,
        amount = $3,
        expense_date = $4,
        description = $5
       WHERE id = $6
       RETURNING *`,
      [
        title.trim(),
        category.trim(),
        expenseAmount,
        date || new Date().toISOString().slice(0, 10),
        description || null,
        id
      ]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Expense not found.'
      });
    }

    res.json({
      success: true,
      message: 'Expense updated successfully!',
      expense: result.rows[0]
    });
  } catch (error) {
    console.error('UPDATE EXPENSE ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Failed to update expense.'
    });
  }
});

// DELETE EXPENSE
app.delete('/api/expenses/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expense ID.'
      });
    }

    const result = await pool.query(
      'DELETE FROM expenses WHERE id = $1 RETURNING *',
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Expense not found.'
      });
    }

    res.json({
      success: true,
      message: 'Expense deleted successfully!'
    });
  } catch (error) {
    console.error('DELETE EXPENSE ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Failed to delete expense.'
    });
  }
});

// =====================================
// CHURCH SETTINGS API
// =====================================

// GET CHURCH SETTINGS
app.get('/api/settings', async (req, res) => {
  try {
    let result = await pool.query(
      'SELECT * FROM church_settings ORDER BY id ASC LIMIT 1'
    );

    if (!result.rows.length) {
      result = await pool.query(
        'INSERT INTO church_settings DEFAULT VALUES RETURNING *'
      );
    }

    res.json({
      success: true,
      settings: result.rows[0]
    });
  } catch (error) {
    console.error('GET SETTINGS ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve church settings.'
    });
  }
});

// UPDATE CHURCH SETTINGS
app.put('/api/settings', async (req, res) => {
  try {
    const {
      church_name,
      church_location,
      monthly_contribution,
      monthly_penalty,
      currency
    } = req.body;

    const contribution = Number(monthly_contribution);
    const penalty = Number(monthly_penalty);

    if (typeof church_name !== 'string' || !church_name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Church name is required.'
      });
    }

    if (!Number.isFinite(contribution) || contribution <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Monthly contribution must be greater than zero.'
      });
    }

    if (!Number.isFinite(penalty) || penalty < 0) {
      return res.status(400).json({
        success: false,
        message: 'Monthly penalty cannot be negative.'
      });
    }

    const existing = await pool.query(
      'SELECT id FROM church_settings ORDER BY id ASC LIMIT 1'
    );

    let result;

    if (existing.rows.length) {
      result = await pool.query(
        `UPDATE church_settings SET
          church_name = $1,
          church_location = $2,
          monthly_contribution = $3,
          monthly_penalty = $4,
          currency = $5,
          updated_at = CURRENT_TIMESTAMP
         WHERE id = $6
         RETURNING *`,
        [
          church_name.trim(),
          church_location || 'Agunta, Ethiopia',
          contribution,
          penalty,
          currency || 'ETB',
          existing.rows[0].id
        ]
      );
    } else {
      result = await pool.query(
        `INSERT INTO church_settings
          (church_name, church_location, monthly_contribution,
           monthly_penalty, currency)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
          church_name.trim(),
          church_location || 'Agunta, Ethiopia',
          contribution,
          penalty,
          currency || 'ETB'
        ]
      );
    }

    res.json({
      success: true,
      message: 'Church settings saved successfully!',
      settings: result.rows[0]
    });
  } catch (error) {
    console.error('UPDATE SETTINGS ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Failed to save church settings.'
    });
  }
});

// =====================================
// 404 HANDLER
// =====================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'API route not found.'
  });
});

// =====================================
// START SERVER
// =====================================

const startServer = async () => {
  try {
    await pool.query('SELECT 1');

    console.log('Connected to PostgreSQL database.');

    await initializeAdmin();

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('SERVER START FAILED:', error);
    process.exit(1);
  }
};

startServer();
