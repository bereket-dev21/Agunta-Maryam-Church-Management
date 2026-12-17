
import { useMemo, useState } from 'react';

import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  CalendarDays,
  Printer,
  Receipt,
  HandCoins,
} from 'lucide-react';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

const MONTHS = [
  'January', 'February', 'March', 'April',
  'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December',
];

const getDateParts = (value) => {
  if (!value) return null;

  const match = String(value).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);

  if (match) {
    return {
      year: Number(match[1]),
      month: Number(match[2]),
    };
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
  };
};

const getPeriod = (record, isPayment = false) => {
  const date = getDateParts(
    isPayment
      ? record.date || record.paymentDate
      : record.date || record.expenseDate
  );

  return {
    month: Number(record.month) || date?.month || null,
    year: Number(record.year) || date?.year || null,
  };
};

function Reports({
  payments = [],
  expenses = [],
  currency = 'ETB',
}) {
  const currentYear = new Date().getFullYear();

  const [selectedYear, setSelectedYear] = useState(currentYear);

  const years = Array.from(
    { length: 6 },
    (_, index) => currentYear - index
  );

  const yearlyPayments = useMemo(
    () => payments.filter(
      (payment) => getPeriod(payment, true).year === selectedYear
    ),
    [payments, selectedYear]
  );

  const yearlyExpenses = useMemo(
    () => expenses.filter(
      (expense) => getPeriod(expense).year === selectedYear
    ),
    [expenses, selectedYear]
  );

  const reportData = useMemo(() => {
    return MONTHS.map((month, index) => {
      const monthNumber = index + 1;

      const monthlyIncome = yearlyPayments
        .filter((payment) => getPeriod(payment, true).month === monthNumber)
        .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

      const monthlyExpense = yearlyExpenses
        .filter((expense) => getPeriod(expense).month === monthNumber)
        .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

      return {
        month,
        income: monthlyIncome,
        expenses: monthlyExpense,
        balance: monthlyIncome - monthlyExpense,
      };
    });
  }, [yearlyPayments, yearlyExpenses]);

  const totalIncome = yearlyPayments.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0
  );

  const totalExpenses = yearlyExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount || 0),
    0
  );

  const netBalance = totalIncome - totalExpenses;

  const formatMoney = (amount) =>
    `${Number(amount || 0).toLocaleString()} ${currency}`;

  const printReport = () => window.print();

  return (
    <div className="reports-page">

      <div className="reports-heading">
        <div>
          <h2>Financial Reports</h2>
          <p>Church income, expenses and financial performance.</p>
        </div>

        <div className="reports-controls">
          <div className="report-year-select">
            <CalendarDays size={17} />
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
            >
              {years.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </div>

          <button
            className="report-print-btn no-print"
            onClick={printReport}
          >
            <Printer size={17} />
            Print Report
          </button>
        </div>
      </div>

      <div className="report-summary-grid">
        <div className="report-summary-card">
          <div className="report-summary-icon income">
            <TrendingUp size={23} />
          </div>
          <div>
            <span>Total Income</span>
            <h2>{formatMoney(totalIncome)}</h2>
          </div>
        </div>

        <div className="report-summary-card">
          <div className="report-summary-icon expense">
            <TrendingDown size={23} />
          </div>
          <div>
            <span>Total Expenses</span>
            <h2>{formatMoney(totalExpenses)}</h2>
          </div>
        </div>

        <div className="report-summary-card">
          <div className="report-summary-icon balance">
            <PiggyBank size={23} />
          </div>
          <div>
            <span>Net Balance</span>
            <h2>{formatMoney(netBalance)}</h2>
          </div>
        </div>

        <div className="report-summary-card">
          <div className="report-summary-icon records">
            <Receipt size={23} />
          </div>
          <div>
            <span>Payment Records</span>
            <h2>{yearlyPayments.length}</h2>
          </div>
        </div>
      </div>

      <div className="report-chart-panel">
        <div className="report-panel-heading">
          <div>
            <h3>Income vs Expenses</h3>
            <p>Monthly financial comparison for {selectedYear}</p>
          </div>
          <Wallet size={21} />
        </div>

        <div className="report-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={reportData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="month"
                tickFormatter={(value) => value.slice(0, 3)}
              />
              <YAxis />
              <Tooltip formatter={(value) => formatMoney(value)} />
              <Legend />
              <Bar
                dataKey="income"
                name="Income"
                fill="#00c853"
                radius={[5, 5, 0, 0]}
              />
              <Bar
                dataKey="expenses"
                name="Expenses"
                fill="#ff7777"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="report-table-panel">
        <div className="report-panel-heading">
          <div>
            <h3>Monthly Financial Summary</h3>
            <p>Detailed financial records for each month</p>
          </div>
          <HandCoins size={21} />
        </div>

        <div className="report-table-wrapper">
          <table className="report-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Income</th>
                <th>Expenses</th>
                <th>Net Balance</th>
              </tr>
            </thead>

            <tbody>
              {reportData.map((item) => (
                <tr key={item.month}>
                  <td>{item.month}</td>
                  <td className="report-income">{formatMoney(item.income)}</td>
                  <td className="report-expense">{formatMoney(item.expenses)}</td>
                  <td className={item.balance >= 0 ? 'report-income' : 'report-expense'}>
                    {formatMoney(item.balance)}
                  </td>
                </tr>
              ))}
            </tbody>

            <tfoot>
              <tr>
                <th>Total</th>
                <th>{formatMoney(totalIncome)}</th>
                <th>{formatMoney(totalExpenses)}</th>
                <th>{formatMoney(netBalance)}</th>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="report-note">
        <Receipt size={19} />
        <p>
          Reports are calculated from recorded payments and expenses
          for the selected year. Only recorded transactions are included.
        </p>
      </div>

    </div>
  );
}

export default Reports;
