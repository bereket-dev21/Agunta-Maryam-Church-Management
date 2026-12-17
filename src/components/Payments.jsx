
import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  CheckCircle,
  Clock,
  Wallet,
  CalendarDays,
  X,
  History,
  Printer,
  Eye,
} from 'lucide-react';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;
const MONTHS = [
  'January', 'February', 'March', 'April',
  'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December',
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

function readDescription(description = '') {
  const method = description.match(/Payment Method:\s*([^|]+)/);
  const receiver = description.match(/Received By:\s*(.+)$/);

  return {
    method: method ? method[1].trim() : 'Cash',
    receiver: receiver ? receiver[1].trim() : '',
  };
}

function mapPayment(payment, members = []) {
  const details = readDescription(payment.description);

  const member = members.find(
    (item) => Number(item.id) === Number(payment.member_id)
  );

  return {
    id: payment.id,
    memberId: Number(payment.member_id),
    memberName: payment.full_name || member?.name || 'Unknown Member',
    memberCode:
      payment.member_number ||
      member?.memberNumber ||
      member?.memberId ||
      '',
    month: Number(payment.payment_month),
    year: Number(payment.payment_year),
    amount: Number(payment.amount),
    date: String(payment.payment_date || '').slice(0, 10),
    method: details.method,
    receiver: details.receiver,
    receiptNumber: payment.receipt_number || `PAY-${payment.id}`,
    description: payment.description || '',
  };
}

function Payments({
  members = [],
  payments = [],
  setPayments,
  monthlyContribution = 300,
  currency = 'ETB',
}) {
  const contribution = Number.isFinite(Number(monthlyContribution))
    ? Number(monthlyContribution)
    : 300;

  const [search, setSearch] = useState('');

  const [selectedMonth, setSelectedMonth] = useState(
    new Date().getMonth() + 1
  );

  const [selectedYear, setSelectedYear] = useState(
    new Date().getFullYear()
  );

  const [showForm, setShowForm] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [viewMember, setViewMember] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    amount: String(contribution),
    method: 'Cash',
    receiver: '',
  });

  const formatMoney = (amount) =>
    `${Number(amount || 0).toLocaleString()} ${currency}`;

  // Load payments from PostgreSQL
  const loadPayments = useCallback(async () => {
    try {
      setError('');

      const response = await fetch(`${API_URL}/payments`, {
        method: 'GET',
        headers: getAuthHeaders(),
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to load payments.');
      }

      const mappedPayments = (data.payments || []).map((payment) =>
        mapPayment(payment, members)
      );

      setPayments?.(mappedPayments);
    } catch (err) {
      console.error('LOAD PAYMENTS ERROR:', err);
      setError(err.message || 'Could not connect to the server.');
    } finally {
      setLoading(false);
    }
  }, [members, setPayments]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  // Synchronize default amount with Settings
  useEffect(() => {
    if (!showForm) {
      setForm((previous) => ({
        ...previous,
        amount: String(contribution),
      }));
    }
  }, [contribution, showForm]);

  const filteredMembers = members.filter((member) =>
    `${member.name || ''} ${
      member.memberNumber || member.memberId || ''
    }`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const getMemberPayments = (memberId) =>
    payments.filter(
      (payment) => Number(payment.memberId) === Number(memberId)
    );

  const isPaid = (memberId) =>
    payments.some(
      (payment) =>
        Number(payment.memberId) === Number(memberId) &&
        Number(payment.month) === Number(selectedMonth) &&
        Number(payment.year) === Number(selectedYear)
    );

  const openPaymentForm = (member) => {
    setSelectedMember(member);
    setError('');

    setForm({
      date: new Date().toISOString().slice(0, 10),
      amount: String(contribution),
      method: 'Cash',
      receiver: '',
    });

    setShowForm(true);
  };

  const closePaymentForm = () => {
    setShowForm(false);
    setSelectedMember(null);
  };

  // Save payment to PostgreSQL with JWT
  const recordPayment = async (event) => {
    event.preventDefault();

    if (!selectedMember || !form.receiver.trim()) {
      alert('Please enter the receiver name.');
      return;
    }

    if (isPaid(selectedMember.id)) {
      alert('This member has already paid for this month.');
      return;
    }

    const amount = Number(form.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      alert('Please enter a valid payment amount.');
      return;
    }

    if (!form.date) {
      alert('Please select the payment date.');
      return;
    }

    try {
      setSaving(true);
      setError('');

      const description =
        `Payment Method: ${form.method} | Received By: ${form.receiver.trim()}`;

      const response = await fetch(`${API_URL}/payments`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          member_id: selectedMember.id,
          amount,
          payment_month: selectedMonth,
          payment_year: selectedYear,
          payment_date: form.date,
          description,
        }),
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to record payment.');
      }

      await loadPayments();

      closePaymentForm();

      alert(
        `Payment recorded successfully!\nReceipt: ${
          data.payment?.receipt_number || ''
        }`
      );
    } catch (err) {
      console.error('RECORD PAYMENT ERROR:', err);
      setError(err.message || 'Failed to record payment.');
      alert(err.message || 'Failed to record payment.');
    } finally {
      setSaving(false);
    }
  };

  const currentMonthPayments = payments.filter(
    (payment) =>
      Number(payment.month) === Number(selectedMonth) &&
      Number(payment.year) === Number(selectedYear)
  );

  const paidMembers = filteredMembers.filter((member) =>
    isPaid(member.id)
  ).length;

  const unpaidMembers = filteredMembers.length - paidMembers;

  const totalCollected = currentMonthPayments.reduce(
    (total, payment) => total + Number(payment.amount || 0),
    0
  );

  // Print official receipt
  const printReceipt = (payment) => {
    const receiptWindow = window.open('', '_blank');

    if (!receiptWindow) {
      alert('Please allow pop-ups to print the receipt.');
      return;
    }

    const safe = (value) =>
      String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      }[char]));

    receiptWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Payment Receipt</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 35px;
            color: #111;
          }
          .receipt {
            max-width: 600px;
            margin: auto;
            border: 2px solid #16864a;
            padding: 30px;
          }
          h1, h2 { text-align: center; }
          h1 { color: #16864a; }
          .line {
            display: flex;
            justify-content: space-between;
            gap: 20px;
            padding: 12px 0;
            border-bottom: 1px solid #ddd;
          }
          .total {
            font-size: 22px;
            font-weight: bold;
          }
          .footer {
            margin-top: 35px;
            text-align: center;
          }
          @media print {
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="receipt">
          <h1>AGUNTA MARYAM CHURCH</h1>
          <h2>SEBEKA GUBAE</h2>
          <h2>OFFICIAL PAYMENT RECEIPT</h2>

          <div class="line">
            <span>Receipt No.</span>
            <b>${safe(payment.receiptNumber)}</b>
          </div>
          <div class="line">
            <span>Member Name</span>
            <b>${safe(payment.memberName)}</b>
          </div>
          <div class="line">
            <span>Member ID</span>
            <b>${safe(payment.memberCode)}</b>
          </div>
          <div class="line">
            <span>Payment Month</span>
            <b>${MONTHS[payment.month - 1]} ${payment.year}</b>
          </div>
          <div class="line">
            <span>Payment Date</span>
            <b>${safe(payment.date)}</b>
          </div>
          <div class="line">
            <span>Payment Method</span>
            <b>${safe(payment.method)}</b>
          </div>
          <div class="line">
            <span>Received By</span>
            <b>${safe(payment.receiver)}</b>
          </div>
          <div class="line total">
            <span>Amount Paid</span>
            <b>${Number(payment.amount).toLocaleString()} ${safe(currency)}</b>
          </div>

          <div class="footer">
            <p>Thank you for your contribution!</p>
            <p>Receiver Signature: __________________</p>
            <p>Agunta Maryam Church</p>
          </div>
          <button onclick="window.print()">Print Receipt</button>
        </div>
      </body>
      </html>
    `);

    receiptWindow.document.close();
  };

  return (
    <div className="payments-page">
      <div className="page-heading">
        <div>
          <h1>Monthly Payments</h1>
          <p>Manage monthly Sebeka Gubae contributions.</p>
        </div>
      </div>

      {error && (
        <div className="payment-error" role="alert">
          {error}
          <button type="button" onClick={loadPayments}>
            Retry
          </button>
        </div>
      )}

      <div className="payment-summary">
        <div className="payment-summary-card">
          <Wallet size={22} />
          <span>Total Collected</span>
          <h2>{formatMoney(totalCollected)}</h2>
        </div>

        <div className="payment-summary-card">
          <CheckCircle size={22} />
          <span>Paid Members</span>
          <h2>{paidMembers}</h2>
        </div>

        <div className="payment-summary-card">
          <Clock size={22} />
          <span>Unpaid Members</span>
          <h2>{unpaidMembers}</h2>
        </div>
      </div>

      <div className="payment-toolbar">
        <div className="payment-search">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search member..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="payment-filters">
          <CalendarDays size={18} />

          <select
            value={selectedMonth}
            onChange={(event) =>
              setSelectedMonth(Number(event.target.value))
            }
          >
            {MONTHS.map((month, index) => (
              <option key={month} value={index + 1}>
                {month}
              </option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(event) =>
              setSelectedYear(Number(event.target.value))
            }
          >
            {[2025, 2026, 2027, 2028].map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="payments-table-container">
        <table className="payments-table">
          <thead>
            <tr>
              <th>Member ID</th>
              <th>Member Name</th>
              <th>Monthly Fee</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="5" className="empty-payments">
                  Loading payments...
                </td>
              </tr>
            ) : (
              <>
                {filteredMembers.map((member) => {
                  const paid = isPaid(member.id);
                  const memberCode =
                    member.memberNumber || member.memberId || '';

                  return (
                    <tr key={member.id}>
                      <td>{memberCode}</td>
                      <td>
                        <button
                          type="button"
                          className="member-detail-link"
                          onClick={() => setViewMember(member)}
                        >
                          {member.name}
                        </button>
                      </td>
                      <td>{formatMoney(contribution)}</td>
                      <td>
                        <span
                          className={`payment-status ${
                            paid ? 'paid' : 'unpaid'
                          }`}
                        >
                          {paid ? 'Paid' : 'Unpaid'}
                        </span>
                      </td>
                      <td>
                        {paid ? (
                          <button
                            type="button"
                            className="payment-action completed"
                            onClick={() => setViewMember(member)}
                          >
                            <Eye size={15} />
                            View Details
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="payment-action"
                            onClick={() => openPaymentForm(member)}
                          >
                            Record Payment
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {filteredMembers.length === 0 && (
                  <tr>
                    <td colSpan="5" className="empty-payments">
                      No members found. Register members first.
                    </td>
                  </tr>
                )}
              </>
            )}
          </tbody>
        </table>
      </div>

      {showForm && selectedMember && (
        <div className="payment-modal-overlay">
          <div className="payment-modal">
            <div className="payment-modal-header">
              <div>
                <h2>Record Payment</h2>
                <p>
                  {selectedMember.name} ·{' '}
                  {selectedMember.memberNumber ||
                    selectedMember.memberId ||
                    ''}
                </p>
              </div>

              <button
                type="button"
                className="payment-close"
                onClick={closePaymentForm}
              >
                <X />
              </button>
            </div>

            <form onSubmit={recordPayment}>
              <label>Payment Month</label>
              <input
                value={`${MONTHS[selectedMonth - 1]} ${selectedYear}`}
                disabled
              />

              <label>Payment Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(event) =>
                  setForm({ ...form, date: event.target.value })
                }
                required
              />

              <label>Amount ({currency})</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={(event) =>
                  setForm({ ...form, amount: event.target.value })
                }
                required
              />

              <p className="payment-fee-note">
                Expected monthly contribution: {formatMoney(contribution)}
              </p>

              <label>Payment Method</label>
              <select
                value={form.method}
                onChange={(event) =>
                  setForm({ ...form, method: event.target.value })
                }
              >
                <option value="Cash">Cash</option>
                <option value="Bank">Bank</option>
                <option value="Telebirr">Telebirr</option>
              </select>

              <label>Received By</label>
              <input
                type="text"
                placeholder="Enter receiver name"
                value={form.receiver}
                onChange={(event) =>
                  setForm({ ...form, receiver: event.target.value })
                }
                required
              />

              <div className="payment-form-actions">
                <button
                  type="button"
                  className="payment-cancel"
                  onClick={closePaymentForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="payment-submit"
                  disabled={saving}
                >
                  <CheckCircle size={17} />
                  {saving ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewMember && (
        <div className="payment-modal-overlay">
          <div className="payment-modal payment-history-modal">
            <div className="payment-modal-header">
              <div>
                <h2>Member Payment Details</h2>
                <p>
                  {viewMember.name} ·{' '}
                  {viewMember.memberNumber || viewMember.memberId || ''}
                </p>
              </div>

              <button
                type="button"
                className="payment-close"
                onClick={() => setViewMember(null)}
              >
                <X />
              </button>
            </div>

            <div className="member-payment-total">
              <span>Total Paid</span>
              <h2>
                {formatMoney(
                  getMemberPayments(viewMember.id).reduce(
                    (sum, payment) =>
                      sum + Number(payment.amount || 0),
                    0
                  )
                )}
              </h2>
            </div>

            <h3>
              <History size={17} />
              Payment History
            </h3>

            <div className="payments-table-container">
              <table className="payments-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Date</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Receipt</th>
                  </tr>
                </thead>

                <tbody>
                  {getMemberPayments(viewMember.id).map((payment) => (
                    <tr key={payment.id}>
                      <td>
                        {MONTHS[payment.month - 1]} {payment.year}
                      </td>
                      <td>{payment.date}</td>
                      <td>{formatMoney(payment.amount)}</td>
                      <td>{payment.method}</td>
                      <td>
                        <button
                          type="button"
                          className="payment-action"
                          onClick={() => printReceipt(payment)}
                        >
                          <Printer size={15} />
                          Print
                        </button>
                      </td>
                    </tr>
                  ))}

                  {getMemberPayments(viewMember.id).length === 0 && (
                    <tr>
                      <td colSpan="5" className="empty-payments">
                        No payment history found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              className="payment-cancel history-close-button"
              onClick={() => setViewMember(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Payments;
