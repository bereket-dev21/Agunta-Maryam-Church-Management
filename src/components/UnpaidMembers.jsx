
import { useState, useMemo } from 'react';

import {
  Search,
  Users,
  Clock,
  Wallet,
  AlertTriangle,
} from 'lucide-react';

const MONTHS = [
  'January', 'February', 'March', 'April',
  'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December',
];

function UnpaidMembers({
  members = [],
  payments = [],
  monthlyContribution = 300,
  monthlyPenalty = 20,
  currency = 'ETB',
}) {
  const [search, setSearch] = useState('');

  const contributionAmount = Number.isFinite(
    Number(monthlyContribution)
  )
    ? Math.max(0, Number(monthlyContribution))
    : 300;

  const penaltyAmount = Number.isFinite(
    Number(monthlyPenalty)
  )
    ? Math.max(0, Number(monthlyPenalty))
    : 20;

  const formatMoney = (amount) =>
    `${Number(amount || 0).toLocaleString(undefined, {
      maximumFractionDigits: 2,
    })} ${currency}`;

  // GET PAYMENT PERIOD
  const getPaymentPeriod = (payment) => {
    let month = Number(payment.month);
    let year = Number(payment.year);

    if (!month || !year) {
      const dateValue = payment.date || payment.paymentDate;

      if (dateValue) {
        const date = new Date(dateValue);

        if (!Number.isNaN(date.getTime())) {
          month = month || date.getMonth() + 1;
          year = year || date.getFullYear();
        }
      }
    }

    return { month, year };
  };

  // CALCULATE UNPAID MONTHS
  const calculateUnpaid = (member) => {
    if (!member.joinedDate) return [];

    const start = new Date(`${member.joinedDate}T00:00:00`);

    if (Number.isNaN(start.getTime())) return [];

    const now = new Date();

    const unpaid = [];

    let year = start.getFullYear();
    let month = start.getMonth() + 1;

    while (
      year < now.getFullYear() ||
      (year === now.getFullYear() &&
        month <= now.getMonth() + 1)
    ) {
      const paid = payments.some((payment) => {
        const period = getPaymentPeriod(payment);

        return (
          Number(payment.memberId) === Number(member.id) &&
          period.month === month &&
          period.year === year
        );
      });

      if (!paid) {
        const isPastMonth =
          year < now.getFullYear() ||
          (year === now.getFullYear() &&
            month < now.getMonth() + 1);

        unpaid.push({
          label: `${MONTHS[month - 1]} ${year}`,
          month,
          year,
          contribution: contributionAmount,
          penalty: isPastMonth ? penaltyAmount : 0,
        });
      }

      month++;

      if (month > 12) {
        month = 1;
        year++;
      }
    }

    return unpaid;
  };

  // BUILD UNPAID MEMBERS
  const unpaidMembers = useMemo(() => {
    return members
      .filter((member) => {
        const status = String(
          member.status || 'active'
        ).toLowerCase();

        return status === 'active';
      })
      .map((member) => {
        const unpaidMonths = calculateUnpaid(member);

        const contribution = unpaidMonths.reduce(
          (sum, item) => sum + item.contribution,
          0
        );

        const penalty = unpaidMonths.reduce(
          (sum, item) => sum + item.penalty,
          0
        );

        return {
          ...member,
          unpaidMonths,
          contribution,
          penalty,
          totalDebt: contribution + penalty,
        };
      })
      .filter((member) => member.unpaidMonths.length > 0)
      .filter((member) =>
        `${member.name || ''} ${
          member.memberNumber || ''
        } ${member.phone || ''}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      );
  }, [
    members,
    payments,
    monthlyContribution,
    monthlyPenalty,
    search,
  ]);

  // SUMMARY
  const totalDebt = unpaidMembers.reduce(
    (sum, member) => sum + member.totalDebt,
    0
  );

  const totalPenalty = unpaidMembers.reduce(
    (sum, member) => sum + member.penalty,
    0
  );

  const totalUnpaidMonths = unpaidMembers.reduce(
    (sum, member) => sum + member.unpaidMonths.length,
    0
  );

  const totalContribution = unpaidMembers.reduce(
    (sum, member) => sum + member.contribution,
    0
  );

  return (
    <div className="unpaid-page">
      {/* HEADER */}
      <div className="members-heading">
        <div>
          <h1>Unpaid Members</h1>
          <p>
            Track members with outstanding monthly contributions.
          </p>
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="unpaid-dashboard-cards">
        <div className="unpaid-dashboard-card">
          <div className="unpaid-card-icon">
            <Users size={22} />
          </div>

          <span>Members With Unpaid Months</span>
          <h2>{unpaidMembers.length}</h2>
        </div>

        <div className="unpaid-dashboard-card">
          <div className="unpaid-card-icon">
            <Clock size={22} />
          </div>

          <span>Total Unpaid Months</span>
          <h2>{totalUnpaidMonths}</h2>
        </div>

        <div className="unpaid-dashboard-card">
          <div className="unpaid-card-icon">
            <AlertTriangle size={22} />
          </div>

          <span>Total Penalties</span>
          <h2>{formatMoney(totalPenalty)}</h2>
        </div>

        <div className="unpaid-dashboard-card debt-card">
          <div className="unpaid-card-icon">
            <Wallet size={22} />
          </div>

          <span>Total Outstanding Debt</span>
          <h2>{formatMoney(totalDebt)}</h2>
        </div>
      </div>

      {/* UNPAID TABLE */}
      <div className="members-table-panel">
        <div className="members-table-heading">
          <div>
            <h3>Unpaid Member List</h3>
            <p>
              Members who have outstanding contributions
            </p>
          </div>

          <div className="member-search">
            <Search size={17} />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, ID or phone..."
            />
          </div>
        </div>

        <div className="members-table-wrapper">
          <table className="members-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Member ID</th>
                <th>Unpaid Months</th>
                <th>Contribution</th>
                <th>Penalty</th>
                <th>Total Debt</th>
              </tr>
            </thead>

            <tbody>
              {unpaidMembers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="empty-members">
                    <Users size={35} />

                    <strong>No Unpaid Members</strong>

                    <span>
                      {search
                        ? 'No members match your search.'
                        : 'All registered members are up to date.'}
                    </span>
                  </td>
                </tr>
              ) : (
                unpaidMembers.map((member) => (
                  <tr key={member.id}>
                    <td>
                      <div className="member-name">
                        <div className="member-avatar">
                          <Users size={17} />
                        </div>

                        <strong>{member.name}</strong>
                      </div>
                    </td>

                    <td>
                      {member.memberNumber || '-'}
                    </td>

                    <td>
                      <div className="unpaid-month-tags">
                        {member.unpaidMonths.map((item) => (
                          <span key={item.label}>
                            {item.label}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td>
                      {formatMoney(member.contribution)}
                    </td>

                    <td className="penalty-amount">
                      {formatMoney(member.penalty)}
                    </td>

                    <td className="debt-amount">
                      <strong>
                        {formatMoney(member.totalDebt)}
                      </strong>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="members-table-footer">
          Showing {unpaidMembers.length} unpaid members
        </div>
      </div>

      {/* TOTALS */}
      <div className="unpaid-rule-note">
        <AlertTriangle size={16} />

        <span>
          Monthly contribution: {formatMoney(contributionAmount)}.
          Total unpaid contributions: {formatMoney(totalContribution)}.
          Late penalty: {formatMoney(penaltyAmount)} for each missed
          previous month. No penalty is charged for the current month
          before it ends.
        </span>
      </div>
    </div>
  );
}

export default UnpaidMembers;
