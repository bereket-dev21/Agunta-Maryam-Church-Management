
import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Wallet,
  Pencil,
  Trash2,
  X,
  Save,
  FileText,
} from 'lucide-react';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

const CATEGORIES = [
  'Church Maintenance',
  'Electricity',
  'Water',
  'Transportation',
  'Office Supplies',
  'Charity',
  'Events',
  'Other',
];

// JWT Authorization headers
const getAuthHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('adminToken')}`,
});

function handleUnauthorized(response) {
  if (response.status === 401) {
    localStorage.removeItem('adminToken');
    window.location.reload();
    return true;
  }
  return false;
}

function mapExpense(expense) {
  return {
    id: expense.id,
    title: expense.title || '',
    category: expense.category || 'Other',
    amount: Number(expense.amount || 0),
    date: expense.expense_date
      ? String(expense.expense_date).substring(0, 10)
      : expense.date
        ? String(expense.date).substring(0, 10)
        : '',
    description: expense.description || '',
  };
}

function Expenses({
  expenses = [],
  setExpenses,
  currency = 'ETB',
}) {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    title: '',
    category: 'Other',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    description: '',
  });

  // LOAD EXPENSES FROM DATABASE
  const loadExpenses = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/expenses`, {
        method: 'GET',
        headers: getAuthHeaders(),
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to load expenses.');
      }

      setExpenses((data.expenses || []).map(mapExpense));
    } catch (error) {
      console.error('LOAD EXPENSES ERROR:', error);
      alert(error.message || 'Unable to load expenses.');
    } finally {
      setLoading(false);
    }
  }, [setExpenses]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const totalExpenses = expenses.reduce(
    (total, expense) => total + Number(expense.amount || 0),
    0
  );

  const filteredExpenses = expenses.filter((expense) =>
    `${expense.title} ${expense.category} ${expense.description || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const formatMoney = (amount) =>
    `${Number(amount || 0).toLocaleString()} ${currency}`;

  const resetForm = () => {
    setForm({
      title: '',
      category: 'Other',
      amount: '',
      date: new Date().toISOString().split('T')[0],
      description: '',
    });

    setEditingId(null);
    setShowForm(false);
  };

  // ADD OR UPDATE EXPENSE
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.title.trim() || Number(form.amount) <= 0) {
      alert('Please enter a valid title and amount.');
      return;
    }

    if (!form.date) {
      alert('Please select an expense date.');
      return;
    }

    const expenseData = {
      title: form.title.trim(),
      category: form.category,
      amount: Number(form.amount),
      date: form.date,
      description: form.description.trim(),
    };

    try {
      setSaving(true);

      const url = editingId
        ? `${API_URL}/expenses/${editingId}`
        : `${API_URL}/expenses`;

      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(expenseData),
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to save expense.');
      }

      await loadExpenses();
      resetForm();

      alert(data.message || 'Expense saved successfully!');
    } catch (error) {
      console.error('SAVE EXPENSE ERROR:', error);
      alert(error.message || 'Could not save expense.');
    } finally {
      setSaving(false);
    }
  };

  const editExpense = (expense) => {
    setForm({
      title: expense.title,
      category: expense.category,
      amount: String(expense.amount),
      date: expense.date,
      description: expense.description || '',
    });

    setEditingId(expense.id);
    setShowForm(true);
  };

  // DELETE EXPENSE
  const deleteExpense = async (id) => {
    if (!window.confirm('Are you sure you want to delete this expense?')) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/expenses/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete expense.');
      }

      await loadExpenses();
      alert('Expense deleted successfully!');
    } catch (error) {
      console.error('DELETE EXPENSE ERROR:', error);
      alert(error.message || 'Could not delete expense.');
    }
  };

  return (
    <div className="expenses-page">
      <div className="members-heading">
        <div>
          <h2>Expenses Management</h2>
          <p>Track and manage church expenditures.</p>
        </div>

        <button
          className="add-member-btn"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
        >
          <Plus size={18} />
          Add Expense
        </button>
      </div>

      <div className="expenses-summary">
        <div className="expenses-summary-card">
          <div className="expenses-icon">
            <Wallet size={22} />
          </div>
          <div>
            <span>Total Expenses</span>
            <h2>{formatMoney(totalExpenses)}</h2>
          </div>
        </div>

        <div className="expenses-summary-card">
          <div className="expenses-icon">
            <FileText size={22} />
          </div>
          <div>
            <span>Total Records</span>
            <h2>{expenses.length}</h2>
          </div>
        </div>
      </div>

      <div className="expenses-panel">
        <div className="expenses-toolbar">
          <h3>Expense Records</h3>

          <div className="expenses-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search expenses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="expenses-table-wrapper">
          <table className="expenses-table">
            <thead>
              <tr>
                <th>Expense</th>
                <th>Category</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="expenses-empty">
                    Loading expenses from database...
                  </td>
                </tr>
              ) : filteredExpenses.length > 0 ? (
                filteredExpenses.map((expense) => (
                  <tr key={expense.id}>
                    <td>
                      <div className="expense-title">
                        <span className="expense-title-icon">
                          <FileText size={17} />
                        </span>
                        <div>
                          <strong>{expense.title}</strong>
                          <small>
                            {expense.description || 'No description'}
                          </small>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="expense-category">
                        {expense.category}
                      </span>
                    </td>

                    <td>{expense.date}</td>

                    <td className="expense-amount">
                      {formatMoney(expense.amount)}
                    </td>

                    <td>
                      <div className="expense-actions">
                        <button
                          type="button"
                          onClick={() => editExpense(expense)}
                          title="Edit"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteExpense(expense.id)}
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="expenses-empty">
                    No expense records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="expense-modal-overlay">
          <div className="expense-modal">
            <div className="expense-modal-header">
              <div>
                <h3>{editingId ? 'Edit Expense' : 'Add New Expense'}</h3>
                <p>Enter church expenditure information.</p>
              </div>

              <button type="button" onClick={resetForm}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="expense-form-field">
                <label>Expense Title</label>
                <input
                  type="text"
                  placeholder="e.g. Church electricity bill"
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                  required
                />
              </div>

              <div className="expense-form-grid">
                <div className="expense-form-field">
                  <label>Category</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                  >
                    {CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="expense-form-field">
                  <label>Amount ({currency})</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="Enter amount"
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                    required
                  />
                </div>
              </div>

              <div className="expense-form-field">
                <label>Expense Date</label>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) =>
                    setForm({ ...form, date: e.target.value })
                  }
                  required
                />
              </div>

              <div className="expense-form-field">
                <label>Description</label>
                <textarea
                  rows="3"
                  placeholder="Additional details..."
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </div>

              <div className="expense-form-actions">
                <button
                  type="button"
                  className="expense-cancel"
                  onClick={resetForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="expense-save"
                  disabled={saving}
                >
                  <Save size={17} />
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Update Expense'
                      : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Expenses;
