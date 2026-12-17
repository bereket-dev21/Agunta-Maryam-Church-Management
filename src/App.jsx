
import { useState, useEffect } from 'react';

import {
  LayoutDashboard,
  Users,
  Wallet,
  Receipt,
  Calculator as CalculatorIcon,
  BarChart3,
  Settings as SettingsIcon,
  Church,
  Menu,
  Bell,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  CalendarDays,
  HandCoins,
  X,
  LogOut,
} from 'lucide-react';

import './App.css';

import Members from './components/Members';
import Payments from './components/Payments';
import UnpaidMembers from './components/UnpaidMembers';
import Calculator from './components/Calculator';
import Expenses from './components/Expenses';
import Reports from './components/Reports';
import Settings from './components/Settings';
import AdminLogin from './components/AdminLogin';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

const getAuthHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('adminToken')}`,
});

const DEFAULT_SETTINGS = {
  churchName: 'Agunta Maryam Church',
  churchLocation: 'Agunta, Ethiopia',
  monthlyContribution: 300,
  monthlyPenalty: 20,
  currency: 'ETB',
};

const MONTHS = [
  'January', 'February', 'March', 'April',
  'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December',
];

function App() {
  const [activePage, setActivePage] = useState('Dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // Authentication
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);

  // Shared application data
  const [members, setMembers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [expenses, setExpenses] = useState([]);

  const [membersLoading, setMembersLoading] = useState(true);
  const [membersError, setMembersError] = useState('');

  // Shared church settings
  const [churchSettings, setChurchSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('churchSettings');

      return saved
        ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) }
        : DEFAULT_SETTINGS;
    } catch (error) {
      console.error('Failed to load church settings:', error);
      return DEFAULT_SETTINGS;
    }
  });

  // Verify existing admin token
  useEffect(() => {
    let isMounted = true;

    async function verifySession() {
      const token = localStorage.getItem('adminToken');

      if (!token) {
        if (isMounted) setAuthChecking(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/admin/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error('Invalid or expired session');
        }

        if (isMounted) {
          setIsAuthenticated(true);
        }
      } catch (error) {
        console.error('Session verification failed:', error);
        localStorage.removeItem('adminToken');

        if (isMounted) {
          setIsAuthenticated(false);
        }
      } finally {
        if (isMounted) {
          setAuthChecking(false);
        }
      }
    }

    verifySession();

    return () => {
      isMounted = false;
    };
  }, []);

  // Login success
  const handleLogin = (token) => {
    localStorage.setItem('adminToken', token);
    setIsAuthenticated(true);
    setActivePage('Dashboard');
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem('adminToken');

    setIsAuthenticated(false);
    setActivePage('Dashboard');

    setMembers([]);
    setPayments([]);
    setExpenses([]);

    setSearchOpen(false);
    setNotificationsOpen(false);
  };

  // Load members from PostgreSQL
  useEffect(() => {
    if (!isAuthenticated) return;

    let isMounted = true;

    async function loadMembers() {
      try {
        setMembersLoading(true);
        setMembersError('');

        const response = await fetch(`${API_URL}/members`, {
          headers: getAuthHeaders(),
        });

        if (response.status === 401 || response.status === 403) {
          handleLogout();
          return;
        }

        if (!response.ok) {
          throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();

        if (!data.success) {
          throw new Error(data.message || 'Could not load members.');
        }

        const formattedMembers = (data.members || []).map((member) => ({
          id: member.id,
          name: member.full_name,
          memberNumber: member.member_number,
          phone: member.phone || '',
          address: member.address || '',
          gender: member.gender || '',
          joinedDate: member.joined_date
            ? String(member.joined_date).substring(0, 10)
            : '',
          status: member.status || 'active',
        }));

        if (isMounted) {
          setMembers(formattedMembers);
        }
      } catch (error) {
        console.error('Members loading error:', error);

        if (isMounted) {
          setMembersError(
            'Unable to load members. Please check the backend server.'
          );
        }
      } finally {
        if (isMounted) {
          setMembersLoading(false);
        }
      }
    }

    loadMembers();

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  // Load payments from PostgreSQL
  useEffect(() => {
    if (!isAuthenticated) return;

    let isMounted = true;

    async function loadPayments() {
      try {
        const response = await fetch(`${API_URL}/payments`, {
          headers: getAuthHeaders(),
        });

        if (response.status === 401 || response.status === 403) {
          handleLogout();
          return;
        }

        if (!response.ok) {
          throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();

        if (!data.success) {
          throw new Error(data.message || 'Could not load payments.');
        }

        const formattedPayments = (data.payments || []).map((payment) => {
          const description = payment.description || '';

          const methodMatch = description.match(/Payment Method:\s*([^|]+)/i);
          const receiverMatch = description.match(/Received By:\s*(.+)/i);

          return {
            id: payment.id,
            memberId: payment.member_id,
            memberName: payment.full_name || '',
            memberCode: payment.member_number || '',
            month: Number(payment.payment_month),
            year: Number(payment.payment_year),
            amount: Number(payment.amount || 0),
            date: payment.payment_date
              ? String(payment.payment_date).substring(0, 10)
              : '',
            method: methodMatch ? methodMatch[1].trim() : 'Cash',
            receiver: receiverMatch ? receiverMatch[1].trim() : '',
            receiptNumber: payment.receipt_number || '',
            description,
            paidAt: payment.created_at || payment.payment_date || '',
          };
        });

        if (isMounted) {
          setPayments(formattedPayments);
        }
      } catch (error) {
        console.error('Payments loading error:', error);
      }
    }

    loadPayments();

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  // Load expenses from PostgreSQL
  useEffect(() => {
    if (!isAuthenticated) return;

    let isMounted = true;

    async function loadExpenses() {
      try {
        const response = await fetch(`${API_URL}/expenses`, {
          headers: getAuthHeaders(),
        });

        if (response.status === 401 || response.status === 403) {
          handleLogout();
          return;
        }

        if (!response.ok) {
          throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();

        if (!data.success) {
          throw new Error(data.message || 'Could not load expenses.');
        }

        const formattedExpenses = (data.expenses || []).map((expense) => ({
          id: expense.id,
          title: expense.title,
          category: expense.category,
          amount: Number(expense.amount || 0),
          date: expense.expense_date
            ? String(expense.expense_date).substring(0, 10)
            : '',
          description: expense.description || '',
        }));

        if (isMounted) {
          setExpenses(formattedExpenses);
        }
      } catch (error) {
        console.error('Expenses loading error:', error);
      }
    }

    loadExpenses();

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  // Load church settings from PostgreSQL
  useEffect(() => {
    if (!isAuthenticated) return;

    let isMounted = true;

    async function loadChurchSettings() {
      try {
        const response = await fetch(`${API_URL}/settings`, {
          headers: getAuthHeaders(),
        });

        if (response.status === 401 || response.status === 403) {
          handleLogout();
          return;
        }

        if (!response.ok) {
          throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();

        if (!data.success || !data.settings) {
          throw new Error('Failed to load church settings.');
        }

        const formattedSettings = {
          churchName:
            data.settings.church_name || DEFAULT_SETTINGS.churchName,
          churchLocation:
            data.settings.church_location || DEFAULT_SETTINGS.churchLocation,
          monthlyContribution: Number(
            data.settings.monthly_contribution
          ),
          monthlyPenalty: Number(data.settings.monthly_penalty),
          currency: data.settings.currency || 'ETB',
        };

        if (isMounted) {
          setChurchSettings(formattedSettings);

          localStorage.setItem(
            'churchSettings',
            JSON.stringify(formattedSettings)
          );
        }
      } catch (error) {
        console.error('Church settings loading error:', error);
      }
    }

    loadChurchSettings();

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  // Authentication checking screen
  if (authChecking) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: '15px',
          background: '#080f1d',
          color: '#00c853',
        }}
      >
        <Church size={42} />
        <h2 style={{ color: '#fff' }}>Agunta Maryam Church</h2>
        <p style={{ color: '#aab5c5' }}>Checking administrator session...</p>
      </div>
    );
  }

  // Login if not authenticated
  if (!isAuthenticated) {
    return <AdminLogin onLogin={handleLogin} />;
  }

  // Settings values
  const currency = churchSettings.currency || 'ETB';

  const monthlyContribution = Number.isFinite(
    Number(churchSettings.monthlyContribution)
  )
    ? Math.max(0, Number(churchSettings.monthlyContribution))
    : 300;

  const monthlyPenalty = Number.isFinite(
    Number(churchSettings.monthlyPenalty)
  )
    ? Math.max(0, Number(churchSettings.monthlyPenalty))
    : 20;

  // Current date
  const today = new Date();
  const currentMonth = today.getMonth() + 1;
  const currentYear = today.getFullYear();

  // Sidebar menu
  const menuItems = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Members', icon: Users },
    { name: 'Monthly Payments', icon: Wallet },
    { name: 'Unpaid Members', icon: Receipt },
    { name: 'Calculator', icon: CalculatorIcon },
    { name: 'Expenses', icon: HandCoins },
    { name: 'Reports', icon: BarChart3 },
    { name: 'Settings', icon: SettingsIcon },
  ];

  // Payment period
  const getPaymentPeriod = (payment) => {
    let month = Number(payment.month);
    let year = Number(payment.year);

    if (!month || !year) {
      const dateValue = payment.date || payment.paymentDate;

      if (dateValue) {
        const date = new Date(dateValue);

        if (!Number.isNaN(date.getTime())) {
          if (!month) month = date.getMonth() + 1;
          if (!year) year = date.getFullYear();
        }
      }
    }

    if (
      typeof payment.month === 'string' &&
      !Number(payment.month)
    ) {
      const monthIndex = MONTHS.findIndex(
        (item) => item.toLowerCase() === payment.month.toLowerCase()
      );

      if (monthIndex !== -1) {
        month = monthIndex + 1;
      }
    }

    return { month, year };
  };

  // Financial calculations
  const totalCollected = payments.reduce(
    (total, payment) => total + Number(payment.amount || 0),
    0
  );

  const totalExpenses = expenses.reduce(
    (total, expense) => total + Number(expense.amount || 0),
    0
  );

  const remainingBalance = totalCollected - totalExpenses;

  const currentMonthPayments = payments.filter((payment) => {
    const period = getPaymentPeriod(payment);

    return (
      period.month === currentMonth &&
      period.year === currentYear
    );
  });

  const currentMonthCollection = currentMonthPayments.reduce(
    (total, payment) => total + Number(payment.amount || 0),
    0
  );

  const activeMembers = members.filter(
    (member) =>
      String(member.status || 'active').toLowerCase() === 'active'
  );

  const paidMemberIds = new Set(
    currentMonthPayments.map((payment) => String(payment.memberId))
  );

  const paidMembers = activeMembers.filter((member) =>
    paidMemberIds.has(String(member.id))
  ).length;

  const unpaidMembersCount = Math.max(
    0,
    activeMembers.length - paidMembers
  );

  const totalMembers = members.length;

  const formatMoney = (amount) =>
    `${Number(amount || 0).toLocaleString(undefined, {
      maximumFractionDigits: 2,
    })} ${currency}`;

  // Global search
  const searchResults = [
    ...members.map((record) => ({
      type: 'Member',
      page: 'Members',
      record,
    })),
    ...payments.map((record) => ({
      type: 'Payment',
      page: 'Monthly Payments',
      record,
    })),
    ...expenses.map((record) => ({
      type: 'Expense',
      page: 'Expenses',
      record,
    })),
  ].filter(({ record }) => {
    if (!searchQuery.trim()) return false;

    return JSON.stringify(record)
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());
  });

  const getSearchTitle = (item) => {
    const record = item.record;

    if (item.type === 'Member') {
      return (
        record.name ||
        record.fullName ||
        record.memberName ||
        record.memberNumber ||
        'Member'
      );
    }

    if (item.type === 'Payment') {
      return (
        record.memberName ||
        `Payment - ${formatMoney(record.amount)}`
      );
    }

    return record.title || record.description || 'Expense';
  };

  // Notifications
  const notificationItems = [
    ...(unpaidMembersCount > 0
      ? [
          {
            title: `${unpaidMembersCount} Unpaid Member(s)`,
            description: 'Members who have not paid this month.',
            page: 'Unpaid Members',
            icon: Receipt,
          },
        ]
      : []),

    ...(members.length === 0 && !membersLoading
      ? [
          {
            title: 'No Members Registered',
            description: 'Start by registering church members.',
            page: 'Members',
            icon: Users,
          },
        ]
      : []),

    ...(expenses.length > 0
      ? [
          {
            title: `${expenses.length} Expense Record(s)`,
            description: `Total expenses: ${formatMoney(totalExpenses)}`,
            page: 'Expenses',
            icon: HandCoins,
          },
        ]
      : []),

    ...(payments.length === 0 && members.length > 0
      ? [
          {
            title: 'No Payments Recorded',
            description: 'No monthly payments have been recorded yet.',
            page: 'Monthly Payments',
            icon: Wallet,
          },
        ]
      : []),
  ];

  const openSearchResult = (page) => {
    setActivePage(page);
    setSearchOpen(false);
    setSearchQuery('');
  };

  const openNotification = (page) => {
    setActivePage(page);
    setNotificationsOpen(false);
  };

  return (
    <div className="app">
      {/* SIDEBAR */}
      <aside className={`sidebar ${sidebarOpen ? '' : 'collapsed'}`}>
        <div className="sidebar-logo">
          <div className="logo-icon">
            <Church size={25} />
          </div>

          {sidebarOpen && (
            <div>
              <h2>AGUNTA MARYAM</h2>
              <span>SEBEKA GUBAE</span>
            </div>
          )}
        </div>

        <div className="sidebar-section">
          {sidebarOpen && (
            <p className="sidebar-label">MAIN MENU</p>
          )}

          <nav>
            {menuItems.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  className={`menu-item ${
                    activePage === item.name ? 'active' : ''
                  }`}
                  key={item.name}
                  onClick={() => setActivePage(item.name)}
                  title={item.name}
                >
                  <Icon size={19} />
                  {sidebarOpen && <span>{item.name}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {sidebarOpen && (
          <div className="sidebar-footer">
            <Church size={20} />
            <p>{churchSettings.churchName}</p>
            <span>Management System</span>
          </div>
        )}
      </aside>

      {/* MAIN CONTENT */}
      <main className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle sidebar"
            >
              <Menu size={21} />
            </button>

            <div>
              <h2>{activePage}</h2>
              <p>{churchSettings.churchName} Management</p>
            </div>
          </div>

          <div className="topbar-right">
            <div className="header-date">
              <CalendarDays size={17} />
              <span>
                {today.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
            </div>

            {/* SEARCH */}
            <div style={{ position: 'relative', display: 'inline-flex' }}>
              <button
                className="icon-button"
                aria-label="Search"
                title="Search"
                onClick={() => {
                  setSearchOpen(!searchOpen);
                  setNotificationsOpen(false);
                  setSearchQuery('');
                }}
              >
                {searchOpen ? <X size={20} /> : <Search size={20} />}
              </button>

              {searchOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: '48px',
                    right: 0,
                    width: '320px',
                    maxWidth: '85vw',
                    background: '#142238',
                    border: '1px solid #33445b',
                    borderRadius: '12px',
                    padding: '15px',
                    zIndex: 1000,
                    boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
                  }}
                >
                  <h3
                    style={{
                      color: '#fff',
                      margin: '0 0 12px',
                      fontSize: '16px',
                    }}
                  >
                    Search Records
                  </h3>

                  <input
                    type="text"
                    placeholder="Search members, payments, expenses..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    autoFocus
                    style={{
                      width: '100%',
                      padding: '12px',
                      borderRadius: '8px',
                      border: '1px solid #40516a',
                      background: '#0c1728',
                      color: '#fff',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />

                  <div
                    style={{
                      maxHeight: '280px',
                      overflowY: 'auto',
                      marginTop: '10px',
                    }}
                  >
                    {!searchQuery.trim() ? (
                      <p style={{ color: '#aab5c5', fontSize: '13px' }}>
                        Type something to search.
                      </p>
                    ) : searchResults.length === 0 ? (
                      <p style={{ color: '#aab5c5', fontSize: '13px' }}>
                        No results found.
                      </p>
                    ) : (
                      searchResults.slice(0, 10).map((item, index) => (
                        <button
                          key={`${item.type}-${item.record.id || index}`}
                          onClick={() => openSearchResult(item.page)}
                          style={{
                            display: 'block',
                            width: '100%',
                            textAlign: 'left',
                            padding: '11px',
                            marginBottom: '5px',
                            border: 'none',
                            borderRadius: '7px',
                            background: '#1c3049',
                            color: '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          <strong>{getSearchTitle(item)}</strong>

                          <div
                            style={{
                              color: '#9eacbf',
                              fontSize: '12px',
                              marginTop: '4px',
                            }}
                          >
                            {item.type} · Click to open
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* NOTIFICATIONS */}
            <div style={{ position: 'relative', display: 'inline-flex' }}>
              <button
                className="icon-button notification-button"
                aria-label="Notifications"
                title="Notifications"
                onClick={() => {
                  setNotificationsOpen(!notificationsOpen);
                  setSearchOpen(false);
                }}
                style={{ position: 'relative' }}
              >
                <Bell size={20} />

                {notificationItems.length > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '5px',
                      right: '5px',
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      background: '#ef5350',
                      border: '1px solid #142238',
                    }}
                  />
                )}
              </button>

              {notificationsOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: '48px',
                    right: 0,
                    width: '310px',
                    maxWidth: '85vw',
                    background: '#142238',
                    border: '1px solid #33445b',
                    borderRadius: '12px',
                    padding: '15px',
                    zIndex: 1000,
                    boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '12px',
                    }}
                  >
                    <h3
                      style={{
                        color: '#fff',
                        margin: 0,
                        fontSize: '16px',
                      }}
                    >
                      Notifications
                    </h3>

                    <button
                      onClick={() => setNotificationsOpen(false)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#aab5c5',
                        cursor: 'pointer',
                      }}
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {notificationItems.length === 0 ? (
                    <p style={{ color: '#aab5c5', fontSize: '13px' }}>
                      You have no new notifications.
                    </p>
                  ) : (
                    notificationItems.map((item, index) => {
                      const Icon = item.icon;

                      return (
                        <button
                          key={index}
                          onClick={() => openNotification(item.page)}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '10px',
                            width: '100%',
                            textAlign: 'left',
                            padding: '12px',
                            marginBottom: '8px',
                            border: '1px solid #33445b',
                            borderRadius: '8px',
                            background: '#1c3049',
                            color: '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          <Icon
                            size={19}
                            style={{
                              color: '#60a5fa',
                              flexShrink: 0,
                              marginTop: '2px',
                            }}
                          />

                          <div>
                            <strong style={{ fontSize: '13px' }}>
                              {item.title}
                            </strong>

                            <p
                              style={{
                                color: '#aab5c5',
                                fontSize: '12px',
                                margin: '5px 0 0',
                              }}
                            >
                              {item.description}
                            </p>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* LOGOUT */}
            <button
              className="icon-button"
              onClick={handleLogout}
              title="Logout"
              aria-label="Logout"
            >
              <LogOut size={20} />
            </button>

            <div className="profile-avatar">
              <Church size={20} />
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <section className="content">
          {activePage === 'Members' ? (
            <>
              {membersLoading && (
                <p style={{ color: '#aab5c5', marginBottom: '12px' }}>
                  Loading members from database...
                </p>
              )}

              {membersError && (
                <p style={{ color: '#ff7777', marginBottom: '12px' }}>
                  {membersError}
                </p>
              )}

              <Members
                members={members}
                setMembers={setMembers}
                payments={payments}
                setPayments={setPayments}
                monthlyContribution={monthlyContribution}
                monthlyPenalty={monthlyPenalty}
                currency={currency}
              />
            </>
          ) : activePage === 'Monthly Payments' ? (
            <Payments
              members={members}
              payments={payments}
              setPayments={setPayments}
              monthlyContribution={monthlyContribution}
              currency={currency}
            />
          ) : activePage === 'Unpaid Members' ? (
            <UnpaidMembers
              members={members}
              payments={payments}
              monthlyContribution={monthlyContribution}
              monthlyPenalty={monthlyPenalty}
              currency={currency}
            />
          ) : activePage === 'Calculator' ? (
            <Calculator
              monthlyContribution={monthlyContribution}
              monthlyPenalty={monthlyPenalty}
              currency={currency}
            />
          ) : activePage === 'Expenses' ? (
            <Expenses
              expenses={expenses}
              setExpenses={setExpenses}
              currency={currency}
            />
          ) : activePage === 'Reports' ? (
            <Reports
              payments={payments}
              expenses={expenses}
              currency={currency}
            />
          ) : activePage === 'Settings' ? (
            <Settings
              settings={churchSettings}
              setSettings={setChurchSettings}
            />
          ) : activePage === 'Dashboard' ? (
            <>
              <div className="welcome-section">
                <div>
                  <h1>Welcome to {churchSettings.churchName}</h1>
                  <p>Sebeka Gubae Management Dashboard</p>
                </div>

                <div className="welcome-icon">
                  <Church size={35} />
                </div>
              </div>

              {membersError && (
                <div className="panel" style={{ color: '#ff7777' }}>
                  {membersError}
                </div>
              )}

              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-icon members-icon">
                    <Users size={23} />
                  </div>

                  <div>
                    <p>Total Members</p>
                    <h2>{membersLoading ? '...' : totalMembers}</h2>
                    <span>Registered members</span>
                  </div>

                  <ArrowUpRight className="stat-arrow" />
                </div>

                <div className="stat-card">
                  <div className="stat-icon income-icon">
                    <Wallet size={23} />
                  </div>

                  <div>
                    <p>Paid Members</p>
                    <h2>{membersLoading ? '...' : paidMembers}</h2>
                    <span>Paid in {MONTHS[currentMonth - 1]}</span>
                  </div>

                  <ArrowUpRight className="stat-arrow" />
                </div>

                <div className="stat-card">
                  <div className="stat-icon unpaid-icon">
                    <Receipt size={23} />
                  </div>

                  <div>
                    <p>Unpaid Members</p>
                    <h2>{membersLoading ? '...' : unpaidMembersCount}</h2>
                    <span>Active members not paid this month</span>
                  </div>

                  <ArrowDownRight className="stat-arrow" />
                </div>

                <div className="stat-card">
                  <div className="stat-icon income-icon">
                    <HandCoins size={23} />
                  </div>

                  <div>
                    <p>Total Collection</p>
                    <h2>{formatMoney(totalCollected)}</h2>
                    <span>
                      This month: {formatMoney(currentMonthCollection)}
                    </span>
                  </div>

                  <ArrowUpRight className="stat-arrow" />
                </div>

                <div className="stat-card">
                  <div className="stat-icon expense-icon">
                    <ArrowDownRight size={23} />
                  </div>

                  <div>
                    <p>Total Expenses</p>
                    <h2>{formatMoney(totalExpenses)}</h2>
                    <span>All recorded expenditures</span>
                  </div>

                  <ArrowDownRight className="stat-arrow" />
                </div>

                <div className="stat-card">
                  <div className="stat-icon income-icon">
                    <Wallet size={23} />
                  </div>

                  <div>
                    <p>Remaining Balance</p>
                    <h2>{formatMoney(remainingBalance)}</h2>
                    <span>Collection minus expenses</span>
                  </div>

                  {remainingBalance >= 0 ? (
                    <ArrowUpRight className="stat-arrow" />
                  ) : (
                    <ArrowDownRight className="stat-arrow" />
                  )}
                </div>
              </div>

              {/* QUICK ACTIONS */}
              <div className="panel">
                <div className="panel-header">
                  <div>
                    <h2>Quick Actions</h2>
                    <p>Manage your church activities</p>
                  </div>
                </div>

                <div className="quick-actions">
                  <button
                    className="quick-action"
                    onClick={() => setActivePage('Members')}
                  >
                    <Users size={24} />
                    <span>Manage Members</span>
                  </button>

                  <button
                    className="quick-action"
                    onClick={() => setActivePage('Monthly Payments')}
                  >
                    <Wallet size={24} />
                    <span>Record Payment</span>
                  </button>

                  <button
                    className="quick-action"
                    onClick={() => setActivePage('Unpaid Members')}
                  >
                    <Receipt size={24} />
                    <span>View Unpaid Members</span>
                  </button>

                  <button
                    className="quick-action"
                    onClick={() => setActivePage('Expenses')}
                  >
                    <HandCoins size={24} />
                    <span>Manage Expenses</span>
                  </button>
                </div>
              </div>

              {/* CHURCH INFORMATION */}
              <div className="panel church-panel">
                <div className="church-panel-icon">
                  <Church size={35} />
                </div>

                <div>
                  <h2>{churchSettings.churchName}</h2>
                  <p>{churchSettings.churchLocation}</p>

                  <span>
                    Monthly contribution: {formatMoney(monthlyContribution)} per member
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="panel">
              <h2>{activePage}</h2>

              <p style={{ color: '#89958c', marginTop: '10px' }}>
                This module will be developed in the next steps.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
