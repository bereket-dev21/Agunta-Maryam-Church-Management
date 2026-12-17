
import { useState, useEffect } from 'react';

import {
  UserPlus,
  Search,
  Users,
  Phone,
  MapPin,
  Pencil,
  Trash2,
  X,
  Save,
  User,
  CalendarDays,
  Wallet,
  CheckCircle,
  Clock,
  Plus,
  Printer,
} from 'lucide-react';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

const MONTHS = [
  'January', 'February', 'March', 'April',
  'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December',
];

// =====================================
// AUTHENTICATION HEADERS
// =====================================

const getAuthHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('adminToken')}`,
});

// =====================================
// MAP MEMBER DATA
// =====================================

function mapMember(row) {
  return {
    id: row.id,
    memberNumber: row.member_number || '',
    name: row.full_name || '',
    phone: row.phone || '',
    address: row.address || '',
    gender: row.gender || '',
    joinedDate: row.joined_date
      ? String(row.joined_date).slice(0, 10)
      : '',
    status: row.status || 'Active',
  };
}

// =====================================
// MAP PAYMENT DATA
// =====================================

function mapPayment(row) {
  const description = row.description || '';

  const methodMatch = description.match(/Payment Method:\s*([^|]+)/i);
  const receiverMatch = description.match(/Received By:\s*([^|]+)/i);

  return {
    id: row.id,
    memberId: row.member_id,
    memberName: row.full_name || row.member_name || '',
    memberCode: row.member_number || '',
    month: Number(row.payment_month),
    year: Number(row.payment_year),
    amount: Number(row.amount || 0),
    date: row.payment_date
      ? String(row.payment_date).slice(0, 10)
      : row.created_at
        ? String(row.created_at).slice(0, 10)
        : '',
    method: methodMatch ? methodMatch[1].trim() : 'Cash',
    receiver: receiverMatch ? receiverMatch[1].trim() : '',
    receiptNumber: row.receipt_number || '',
    description,
    paidAt: row.created_at || '',
  };
}

// =====================================
// MEMBERS COMPONENT
// =====================================

function Members({
  members = [],
  setMembers,
  payments = [],
  setPayments,
  monthlyContribution = 200,
  monthlyPenalty = 20,
  currency = 'ETB',
}) {
  const contribution = Number(monthlyContribution) || 200;
  const penaltyAmount = Number(monthlyPenalty) || 20;

  const [search, setSearch] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [selectedMember, setSelectedMember] = useState(null);
  const [showPaymentForm, setShowPaymentForm] = useState(false);

  const [receiptPayment, setReceiptPayment] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [paymentSaving, setPaymentSaving] = useState(false);

  const [error, setError] = useState('');

  const today = new Date();

  const [paymentForm, setPaymentForm] = useState({
    month: String(today.getMonth() + 1),
    year: String(today.getFullYear()),
    method: 'Cash',
  });

  const emptyForm = {
    name: '',
    phone: '',
    address: '',
    gender: '',
    joinedDate: new Date().toISOString().split('T')[0],
  };

  const [form, setForm] = useState(emptyForm);

  // =====================================
  // LOAD MEMBERS FROM DATABASE
  // =====================================

  useEffect(() => {
    let active = true;

    async function fetchMembers() {
      try {
        setLoading(true);
        setError('');

        const response = await fetch(`${API_URL}/members`, {
          headers: getAuthHeaders(),
        });

        const data = await response.json();

        if (response.status === 401) {
          localStorage.removeItem('adminToken');
          window.location.reload();
          return;
        }

        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Failed to load members.');
        }

        if (active) {
          setMembers(data.members.map(mapMember));
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Cannot connect to backend.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchMembers();

    return () => {
      active = false;
    };
  }, [setMembers]);

  // =====================================
  // FILTER MEMBERS
  // =====================================

  const filteredMembers = members.filter((member) =>
    `${member.name} ${member.phone} ${member.address}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // =====================================
  // SELECTED MEMBER PAYMENTS
  // =====================================

  const memberPayments = selectedMember
    ? payments.filter(
        (payment) =>
          String(payment.memberId) === String(selectedMember.id)
      )
    : [];

  const paidMonths = memberPayments.length;

  // =====================================
  // FORM CHANGE
  // =====================================

  function handleChange(e) {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  }

  // =====================================
  // GENERATE MEMBER NUMBER
  // =====================================

  function generateMemberNumber() {
    const numbers = members.map((member) => {
      const match = String(member.memberNumber || '').match(/AG-(\d+)/);

      return match ? Number(match[1]) : 0;
    });

    const nextNumber = Math.max(0, ...numbers) + 1;

    return `AG-${String(nextNumber).padStart(4, '0')}`;
  }

  // =====================================
  // ADD OR UPDATE MEMBER
  // =====================================

  async function handleSubmit(e) {
    e.preventDefault();

    if (saving) return;

    setSaving(true);
    setError('');

    const existingMember = members.find(
      (member) => String(member.id) === String(editingId)
    );

    const payload = {
      member_number: existingMember
        ? existingMember.memberNumber
        : generateMemberNumber(),

      full_name: form.name.trim(),
      gender: form.gender,
      phone: form.phone.trim(),
      address: form.address.trim(),
      joined_date: form.joinedDate,
      status: existingMember?.status || 'Active',
    };

    try {
      const url = editingId !== null
        ? `${API_URL}/members/${editingId}`
        : `${API_URL}/members`;

      const response = await fetch(url, {
        method: editingId !== null ? 'PUT' : 'POST',

        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },

        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem('adminToken');
        window.location.reload();
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to save member.');
      }

      const savedMember = mapMember(data.member);

      if (editingId !== null) {
        setMembers((prev) =>
          prev.map((member) =>
            String(member.id) === String(editingId)
              ? savedMember
              : member
          )
        );

        if (
          selectedMember &&
          String(selectedMember.id) === String(editingId)
        ) {
          setSelectedMember(savedMember);
        }

        window.alert('Member updated successfully!');
      } else {
        setMembers((prev) => [savedMember, ...prev]);

        window.alert('Member registered successfully!');
      }

      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
    } catch (err) {
      setError(err.message || 'Something went wrong.');

      window.alert(err.message || 'Failed to save member.');
    } finally {
      setSaving(false);
    }
  }

  // =====================================
  // EDIT MEMBER
  // =====================================

  function handleEdit(member) {
    setForm({
      name: member.name,
      phone: member.phone,
      address: member.address,
      gender: member.gender,
      joinedDate: member.joinedDate,
    });

    setEditingId(member.id);
    setShowForm(true);
  }

  // =====================================
  // DELETE MEMBER
  // =====================================

  async function handleDelete(id) {
    const confirmed = window.confirm(
      'ይህን አባል መሰረዝ ትፈልጋለህ?'
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${API_URL}/members/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem('adminToken');
        window.location.reload();
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete member.');
      }

      setMembers((prev) =>
        prev.filter((member) => String(member.id) !== String(id))
      );

      if (
        selectedMember &&
        String(selectedMember.id) === String(id)
      ) {
        setSelectedMember(null);
      }

      window.alert('Member deleted successfully!');
    } catch (err) {
      window.alert(err.message || 'Failed to delete member.');
    }
  }

  // =====================================
  // CLOSE MEMBER FORM
  // =====================================

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setError('');
  }

  // =====================================
  // OPEN MEMBER DETAILS
  // =====================================

  function openMemberDetails(member) {
    setSelectedMember(member);
    setShowPaymentForm(false);
  }

  // =====================================
  // RECORD PAYMENT IN POSTGRESQL
  // =====================================

  async function handlePaymentSubmit(e) {
    e.preventDefault();

    if (!selectedMember || paymentSaving) return;

    const month = Number(paymentForm.month);
    const year = Number(paymentForm.year);

    if (!month || month < 1 || month > 12 || !year) {
      window.alert('Please select a valid payment month and year.');
      return;
    }

    const alreadyPaid = payments.some(
      (payment) =>
        String(payment.memberId) === String(selectedMember.id) &&
        Number(payment.month) === month &&
        Number(payment.year) === year
    );

    if (alreadyPaid) {
      window.alert('ይህ አባል ለዚህ ወር ቀድሞ ከፍሏል!');
      return;
    }

    setPaymentSaving(true);

    try {
      const response = await fetch(`${API_URL}/payments`, {
        method: 'POST',

        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          member_id: selectedMember.id,
          amount: contribution,
          payment_month: month,
          payment_year: year,
          payment_date: new Date().toISOString().split('T')[0],
          description:
            `Payment Method: ${paymentForm.method} | Received By: Church Admin`,
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem('adminToken');
        window.location.reload();
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to record payment.');
      }

      const saved = data.payment || {};

      const newPayment = {
        id: saved.id || Date.now(),

        memberId: selectedMember.id,
        memberName: selectedMember.name,
        memberCode: selectedMember.memberNumber,

        month,
        year,

        amount: Number(saved.amount || contribution),

        date: saved.payment_date
          ? String(saved.payment_date).slice(0, 10)
          : new Date().toISOString().split('T')[0],

        method: paymentForm.method,
        receiver: 'Church Admin',

        receiptNumber: saved.receipt_number || '',
        description: saved.description || '',

        paidAt: saved.created_at || new Date().toISOString(),
      };

      setPayments((prev) => [...prev, newPayment]);

      setShowPaymentForm(false);

      window.alert(
        `${selectedMember.name} — ${MONTHS[month - 1]} ${year} ${contribution.toLocaleString()} ${currency} ክፍያ በDatabase ተመዝግቧል!`
      );
    } catch (err) {
      window.alert(err.message || 'Failed to record payment.');
    } finally {
      setPaymentSaving(false);
    }
  }

  // =====================================
  // RECEIPT
  // =====================================

  function openReceipt(payment) {
    setReceiptPayment(payment);
  }

  function printReceipt() {
    window.print();
  }

  // =====================================
  // CALCULATE UNPAID MONTHS
  // =====================================

  function getUnpaidMonths(member) {
    if (!member.joinedDate) return [];

    const start = new Date(`${member.joinedDate}T00:00:00`);

    if (Number.isNaN(start.getTime())) return [];

    const unpaid = [];
    const current = new Date();

    let year = start.getFullYear();
    let month = start.getMonth() + 1;

    while (
      year < current.getFullYear() ||
      (
        year === current.getFullYear() &&
        month <= current.getMonth() + 1
      )
    ) {
      const paid = payments.some(
        (payment) =>
          String(payment.memberId) === String(member.id) &&
          Number(payment.month) === month &&
          Number(payment.year) === year
      );

      if (!paid) {
        const isPastMonth =
          year < current.getFullYear() ||
          (
            year === current.getFullYear() &&
            month < current.getMonth() + 1
          );

        const penalty = isPastMonth ? penaltyAmount : 0;

        unpaid.push({
          month,
          year,
          label: `${MONTHS[month - 1]} ${year}`,
          contribution,
          penalty,
          total: contribution + penalty,
          isPastMonth,
        });
      }

      month++;

      if (month > 12) {
        month = 1;
        year++;
      }
    }

    return unpaid;
  }

  const unpaidMonths = selectedMember
    ? getUnpaidMonths(selectedMember)
    : [];

  const totalPaid = memberPayments.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0
  );

  const totalUnpaidContribution = unpaidMonths.reduce(
    (sum, item) => sum + item.contribution,
    0
  );

  const totalPenalty = unpaidMonths.reduce(
    (sum, item) => sum + item.penalty,
    0
  );

  const totalOutstanding =
    totalUnpaidContribution + totalPenalty;

  // =====================================
  // RENDER
  // =====================================

  return (
    <div className="members-page">

      {/* PAGE HEADING */}

      <div className="members-heading">
        <div>
          <h1>Member Management</h1>
          <p>
            Register and manage Agunta Maryam church members.
          </p>
        </div>

        <button
          className="add-member-btn"
          onClick={() => {
            setError('');
            setShowForm(true);
          }}
        >
          <UserPlus size={18} />
          Add New Member
        </button>
      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {/* MEMBER SUMMARY */}

      <div className="member-summary">
        <div className="member-summary-icon">
          <Users size={23} />
        </div>

        <div>
          <span>Total Registered Members</span>
          <h2>{members.length}</h2>
        </div>
      </div>

      {/* MEMBERS TABLE */}

      <div className="members-table-panel">

        <div className="members-table-heading">
          <div>
            <h3>Church Members</h3>
            <p>
              Click a member's name to view full details and payments.
            </p>
          </div>

          <div className="member-search">
            <Search size={17} />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search members..."
            />
          </div>
        </div>

        <div className="members-table-wrapper">
          <table className="members-table">

            <thead>
              <tr>
                <th>Member</th>
                <th>Member ID</th>
                <th>Phone</th>
                <th>Address</th>
                <th>Gender</th>
                <th>Joined Date</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {loading ? (
                <tr>
                  <td colSpan="7" className="empty-members">
                    Loading members from database...
                  </td>
                </tr>
              ) : filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="empty-members">
                    <Users size={35} />

                    <strong>No Members Found</strong>

                    <span>
                      {search
                        ? 'Try another search term.'
                        : 'Click Add New Member to register your first member.'}
                    </span>
                  </td>
                </tr>
              ) : (
                filteredMembers.map((member) => (
                  <tr key={member.id}>

                    <td>
                      <div className="member-name">

                        <div className="member-avatar">
                          <User size={17} />
                        </div>

                        <button
                          type="button"
                          className="member-name-link"
                          onClick={() => openMemberDetails(member)}
                        >
                          {member.name}
                        </button>

                      </div>
                    </td>

                    <td>{member.memberNumber}</td>
                    <td>{member.phone}</td>
                    <td>{member.address}</td>
                    <td>{member.gender}</td>
                    <td>{member.joinedDate}</td>

                    <td>
                      <div className="member-actions">

                        <button
                          className="edit-member"
                          onClick={() => handleEdit(member)}
                          title="Edit"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          className="delete-member"
                          onClick={() => handleDelete(member.id)}
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>

                      </div>
                    </td>

                  </tr>
                ))
              )}

            </tbody>
          </table>
        </div>

        <div className="members-table-footer">
          Showing {filteredMembers.length} of {members.length} members
        </div>

      </div>

      {/* =====================================
          REGISTER / EDIT MEMBER MODAL
      ===================================== */}

      {showForm && (
        <div className="member-modal-overlay">

          <div className="member-modal">

            <div className="modal-heading">

              <div>
                <h2>
                  {editingId !== null
                    ? 'Edit Member'
                    : 'Register New Member'}
                </h2>

                <p>
                  Agunta Maryam Church — Sebeka Gubae
                </p>
              </div>

              <button
                className="close-modal"
                onClick={closeForm}
              >
                <X size={20} />
              </button>

            </div>

            <form onSubmit={handleSubmit}>

              <div className="form-group">
                <label>Full Name *</label>

                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Enter full name"
                  required
                />
              </div>

              <div className="form-group">
                <label>Phone Number *</label>

                <div className="input-with-icon">
                  <Phone size={17} />

                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="09XXXXXXXX"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Address *</label>

                <div className="input-with-icon">
                  <MapPin size={17} />

                  <input
                    name="address"
                    value={form.address}
                    onChange={handleChange}
                    placeholder="Enter member address"
                    required
                  />
                </div>
              </div>

              <div className="form-row">

                <div className="form-group">
                  <label>Gender *</label>

                  <select
                    name="gender"
                    value={form.gender}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Joined Date *</label>

                  <input
                    type="date"
                    name="joinedDate"
                    value={form.joinedDate}
                    onChange={handleChange}
                    required
                  />
                </div>

              </div>

              <div className="modal-buttons">

                <button
                  type="button"
                  className="cancel-btn"
                  onClick={closeForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-member-btn"
                  disabled={saving}
                >
                  <Save size={17} />

                  {saving
                    ? 'Saving...'
                    : editingId !== null
                      ? 'Update Member'
                      : 'Save Member'}
                </button>

              </div>

            </form>

          </div>
        </div>
      )}

      {/* =====================================
          MEMBER DETAILS MODAL
      ===================================== */}

      {selectedMember && (
        <div className="member-modal-overlay">

          <div className="member-modal member-details-modal">

            <div className="modal-heading">

              <div>
                <h2>Member Details</h2>

                <p>
                  {selectedMember.memberNumber} — Agunta Maryam Church
                </p>
              </div>

              <button
                className="close-modal"
                onClick={() => {
                  setSelectedMember(null);
                  setShowPaymentForm(false);
                  setReceiptPayment(null);
                }}
              >
                <X size={20} />
              </button>

            </div>

            {/* MEMBER PROFILE */}

            <div className="member-detail-profile">

              <div className="member-detail-avatar">
                <User size={30} />
              </div>

              <div>
                <h2>{selectedMember.name}</h2>
                <span>{selectedMember.memberNumber}</span>
              </div>

            </div>

            {/* MEMBER INFORMATION */}

            <div className="member-detail-info">

              <div>
                <Phone size={17} />
                <span>{selectedMember.phone}</span>
              </div>

              <div>
                <MapPin size={17} />
                <span>{selectedMember.address}</span>
              </div>

              <div>
                <User size={17} />
                <span>{selectedMember.gender}</span>
              </div>

              <div>
                <CalendarDays size={17} />
                <span>Joined: {selectedMember.joinedDate}</span>
              </div>

            </div>

            {/* PAYMENT SUMMARY */}

            <div className="member-payment-summary">

              <div>
                <Wallet size={20} />
                <span>Total Paid</span>
                <strong>
                  {totalPaid.toLocaleString()} {currency}
                </strong>
              </div>

              <div>
                <CheckCircle size={20} />
                <span>Payments</span>
                <strong>{paidMonths}</strong>
              </div>

              <div>
                <Clock size={20} />
                <span>Unpaid Months</span>
                <strong>{unpaidMonths.length}</strong>
              </div>

            </div>

            {/* PAYMENT HISTORY HEADING */}

            <div className="member-detail-section-heading">

              <h3>Payment History</h3>

              <button
                className="add-member-btn"
                onClick={() => setShowPaymentForm(!showPaymentForm)}
              >
                <Plus size={17} />
                Add Payment
              </button>

            </div>

            {/* ADD PAYMENT FORM */}

            {showPaymentForm && (
              <form
                className="member-add-payment-form"
                onSubmit={handlePaymentSubmit}
              >

                <h3>Record Monthly Payment</h3>

                <div className="form-row">

                  <div className="form-group">
                    <label>Month</label>

                    <select
                      value={paymentForm.month}
                      onChange={(e) =>
                        setPaymentForm((prev) => ({
                          ...prev,
                          month: e.target.value,
                        }))
                      }
                    >
                      {MONTHS.map((month, index) => (
                        <option key={month} value={index + 1}>
                          {month}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Year</label>

                    <input
                      type="number"
                      min="2000"
                      max="2100"
                      value={paymentForm.year}
                      onChange={(e) =>
                        setPaymentForm((prev) => ({
                          ...prev,
                          year: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>

                </div>

                <div className="form-group">
                  <label>Payment Amount</label>

                  <input
                    value={`${contribution.toLocaleString()} ${currency}`}
                    readOnly
                  />
                </div>

                <div className="form-group">
                  <label>Payment Method</label>

                  <select
                    value={paymentForm.method}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({
                        ...prev,
                        method: e.target.value,
                      }))
                    }
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank">Bank</option>
                    <option value="Telebirr">Telebirr</option>
                  </select>
                </div>

                <div className="modal-buttons">

                  <button
                    type="button"
                    className="cancel-btn"
                    onClick={() => setShowPaymentForm(false)}
                    disabled={paymentSaving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="save-member-btn"
                    disabled={paymentSaving}
                  >
                    <Wallet size={17} />

                    {paymentSaving
                      ? 'Recording...'
                      : `Record ${contribution.toLocaleString()} ${currency}`}
                  </button>

                </div>

              </form>
            )}

            {/* PAYMENT HISTORY */}

            <div className="member-history-list">

              {memberPayments.length === 0 ? (
                <p className="member-no-history">
                  No payments recorded for this member yet.
                </p>
              ) : (
                [...memberPayments]
                  .sort((a, b) =>
                    Number(b.year) - Number(a.year) ||
                    Number(b.month) - Number(a.month)
                  )
                  .map((payment) => (
                    <div
                      className="member-history-item"
                      key={payment.id}
                    >

                      <div>
                        <CheckCircle size={18} />

                        <div>
                          <strong>
                            {MONTHS[Number(payment.month) - 1]} {payment.year}
                          </strong>

                          <span>
                            {payment.date || 'Date not available'}
                            {' · '}
                            {payment.method || 'Cash'}
                          </span>
                        </div>
                      </div>

                      <div className="member-history-actions">

                        <strong>
                          {Number(payment.amount).toLocaleString()} {currency}
                        </strong>

                        <button
                          type="button"
                          className="print-receipt-btn no-print"
                          onClick={() => openReceipt(payment)}
                          title="View and print receipt"
                        >
                          <Printer size={15} />
                          Receipt
                        </button>

                      </div>

                    </div>
                  ))
              )}

            </div>

            {/* UNPAID MONTHS */}

            <div className="member-detail-section-heading unpaid-heading">

              <h3>Unpaid Months</h3>

              <span>{unpaidMonths.length} months</span>

            </div>

            {unpaidMonths.length > 0 && (
              <div className="unpaid-total-summary">

                <div>
                  <span>Unpaid Contribution</span>

                  <strong>
                    {totalUnpaidContribution.toLocaleString()} {currency}
                  </strong>
                </div>

                <div>
                  <span>
                    Late Penalty (
                    {penaltyAmount.toLocaleString()} {currency}
                    {' × previous unpaid months'})
                  </span>

                  <strong>
                    {totalPenalty.toLocaleString()} {currency}
                  </strong>
                </div>

                <div className="unpaid-grand-total">
                  <span>Total Outstanding</span>

                  <strong>
                    {totalOutstanding.toLocaleString()} {currency}
                  </strong>
                </div>

              </div>
            )}

            <div className="unpaid-month-list">

              {unpaidMonths.length === 0 ? (
                <p className="member-no-history">
                  No unpaid months. This member is up to date!
                </p>
              ) : (
                unpaidMonths.map((item) => (
                  <div key={`${item.year}-${item.month}`}>

                    <Clock size={16} />

                    <div className="unpaid-month-details">

                      <strong>{item.label}</strong>

                      <span>
                        Contribution: {item.contribution.toLocaleString()} {currency}
                        {' + '}
                        Penalty: {item.penalty.toLocaleString()} {currency}
                        {!item.isPastMonth ? ' (current month)' : ''}
                      </span>

                    </div>

                    <strong>
                      {item.total.toLocaleString()} {currency}
                    </strong>

                  </div>
                ))
              )}

            </div>

          </div>
        </div>
      )}

      {/* =====================================
          PAYMENT RECEIPT
      ===================================== */}

      {receiptPayment && selectedMember && (
        <div className="member-modal-overlay receipt-modal-overlay">

          <div className="receipt-modal">

            <div className="receipt-toolbar no-print">

              <h2>Payment Receipt</h2>

              <div>

                <button
                  type="button"
                  className="save-member-btn"
                  onClick={printReceipt}
                >
                  <Printer size={17} />
                  Print Receipt
                </button>

                <button
                  type="button"
                  className="close-modal"
                  onClick={() => setReceiptPayment(null)}
                  aria-label="Close receipt"
                >
                  <X size={20} />
                </button>

              </div>

            </div>

            <div className="receipt-print-area">

              <div className="receipt-church-heading">

                <div className="receipt-church-mark">✝</div>

                <h1>AGUNTA MARYAM CHURCH</h1>

                <h2>Sebeka Gubae Management</h2>

                <p>Agunta Maryam Church — Sebeka Gubae</p>

              </div>

              <div className="receipt-title">

                <h2>OFFICIAL PAYMENT RECEIPT</h2>

                <span>የክፍያ ደረሰኝ</span>

              </div>

              <div className="receipt-number-row">

                <span>Receipt No.</span>

                <strong>
                  {receiptPayment.receiptNumber ||
                    `AG-REC-${receiptPayment.id}`}
                </strong>

              </div>

              <div className="receipt-details-grid">

                <div>
                  <span>Member Name</span>
                  <strong>{selectedMember.name}</strong>
                </div>

                <div>
                  <span>Member ID</span>
                  <strong>{selectedMember.memberNumber}</strong>
                </div>

                <div>
                  <span>Contribution Month</span>

                  <strong>
                    {MONTHS[Number(receiptPayment.month) - 1]}
                    {' '}
                    {receiptPayment.year}
                  </strong>
                </div>

                <div>
                  <span>Payment Date</span>

                  <strong>
                    {receiptPayment.date || 'Not available'}
                  </strong>
                </div>

                <div>
                  <span>Payment Method</span>

                  <strong>
                    {receiptPayment.method || 'Cash'}
                  </strong>
                </div>

                <div>
                  <span>Amount Paid</span>

                  <strong>
                    {Number(receiptPayment.amount || 0).toLocaleString()}
                    {' '}
                    {currency}
                  </strong>
                </div>

              </div>

              <div className="receipt-amount-box">

                <span>Total received</span>

                <strong>
                  {Number(receiptPayment.amount || 0).toLocaleString()}
                  {' '}
                  {currency}
                </strong>

              </div>

              <p className="receipt-thank-you">
                Thank you for your contribution and support.
              </p>

              <div className="receipt-signatures">

                <div>
                  <span>Member Signature</span>
                </div>

                <div>
                  <span>Received By</span>
                </div>

              </div>

              <p className="receipt-footer">
                Agunta Maryam Church · Sebeka Gubae
              </p>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default Members;
