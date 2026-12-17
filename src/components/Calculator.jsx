
import { useState } from 'react';

import {
  Calculator as CalculatorIcon,
  Wallet,
  CalendarDays,
  AlertTriangle,
  RotateCcw,
  Coins,
  CheckCircle,
  TrendingUp,
} from 'lucide-react';

function Calculator({
  monthlyContribution = 300,
  monthlyPenalty = 20,
  currency = 'ETB',
}) {
  const fee = Number.isFinite(Number(monthlyContribution))
    ? Math.max(0, Number(monthlyContribution))
    : 300;

  const penaltyRate = Number.isFinite(Number(monthlyPenalty))
    ? Math.max(0, Number(monthlyPenalty))
    : 20;

  const [unpaidMonths, setUnpaidMonths] = useState('3');
  const [penaltyMonths, setPenaltyMonths] = useState('2');
  const [paidAmount, setPaidAmount] = useState('0');

  const months = Math.max(
    0,
    Math.floor(Number(unpaidMonths) || 0)
  );

  const lateMonths = Math.min(
    months,
    Math.max(0, Math.floor(Number(penaltyMonths) || 0))
  );

  const paid = Math.max(0, Number(paidAmount) || 0);

  const contribution = months * fee;
  const penalty = lateMonths * penaltyRate;
  const totalDebt = contribution + penalty;

  const remaining = Math.max(0, totalDebt - paid);
  const extraPayment = Math.max(0, paid - totalDebt);

  const formatMoney = (amount) =>
    `${Number(amount || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${currency}`;

  const resetCalculator = () => {
    setUnpaidMonths('0');
    setPenaltyMonths('0');
    setPaidAmount('0');
  };

  const updateUnpaidMonths = (value) => {
    if (value !== '' && Number(value) < 0) return;

    setUnpaidMonths(value);

    if (value === '') return;

    const newMonths = Math.floor(Number(value) || 0);

    if (Number(penaltyMonths) > newMonths) {
      setPenaltyMonths(String(newMonths));
    }
  };

  const updatePenaltyMonths = (value) => {
    if (value === '') {
      setPenaltyMonths('');
      return;
    }

    if (Number(value) < 0) return;

    const validMonths = Math.min(
      months,
      Math.floor(Number(value) || 0)
    );

    setPenaltyMonths(String(validMonths));
  };

  const updatePaidAmount = (value) => {
    if (value !== '' && Number(value) < 0) return;
    setPaidAmount(value);
  };

  return (
    <div className="calculator-page">
      <div className="calculator-heading">
        <div>
          <h1>Contribution Calculator</h1>
          <p>
            Calculate member contributions, penalties and remaining debt.
          </p>
        </div>

        <div className="calculator-heading-icon">
          <CalculatorIcon size={28} />
        </div>
      </div>

      <div className="calculator-layout">
        {/* INPUT PANEL */}
        <div className="calculator-panel">
          <div className="calculator-panel-heading">
            <div className="calculator-small-icon">
              <Coins size={21} />
            </div>

            <div>
              <h2>Calculation Details</h2>
              <p>Enter the member's payment information</p>
            </div>
          </div>

          <div className="calculator-field">
            <label>
              <CalendarDays size={16} />
              Number of Unpaid Months
            </label>

            <input
              type="number"
              min="0"
              step="1"
              value={unpaidMonths}
              onChange={(e) =>
                updateUnpaidMonths(e.target.value)
              }
              placeholder="Enter unpaid months"
            />

            <span>
              {formatMoney(fee)} contribution for each month.
            </span>
          </div>

          <div className="calculator-field">
            <label>
              <AlertTriangle size={16} />
              Previous Unpaid Months (Penalty)
            </label>

            <input
              type="number"
              min="0"
              max={months}
              step="1"
              value={penaltyMonths}
              onChange={(e) =>
                updatePenaltyMonths(e.target.value)
              }
              placeholder="Enter previous unpaid months"
            />

            <span>
              {formatMoney(penaltyRate)} penalty for each previous
              completed unpaid month. No penalty is charged for the
              current month before it ends.
            </span>
          </div>

          <div className="calculator-field">
            <label>
              <Wallet size={16} />
              Amount Already Paid ({currency})
            </label>

            <input
              type="number"
              min="0"
              step="0.01"
              value={paidAmount}
              onChange={(e) =>
                updatePaidAmount(e.target.value)
              }
              placeholder="Enter amount already paid"
            />

            <span>
              Enter any amount the member has already paid.
            </span>
          </div>

          <button
            type="button"
            className="calculator-reset"
            onClick={resetCalculator}
          >
            <RotateCcw size={17} />
            Reset Calculator
          </button>
        </div>

        {/* RESULT PANEL */}
        <div className="calculator-result-panel">
          <div className="calculator-result-heading">
            <h2>Calculation Result</h2>
            <span>{currency}</span>
          </div>

          <div className="calculator-result-row">
            <span>Monthly Contribution</span>
            <strong>{formatMoney(contribution)}</strong>
          </div>

          <div className="calculator-result-row">
            <span>Late Penalty</span>
            <strong className="calculator-penalty">
              {formatMoney(penalty)}
            </strong>
          </div>

          <div className="calculator-result-row total-row">
            <span>Total Debt</span>
            <strong>{formatMoney(totalDebt)}</strong>
          </div>

          <div className="calculator-result-row">
            <span>Already Paid</span>
            <strong className="calculator-paid">
              {formatMoney(paid)}
            </strong>
          </div>

          <div className="calculator-final-result">
            <span>
              {extraPayment > 0
                ? 'Extra Payment'
                : 'Remaining Debt'}
            </span>

            <h1>
              {formatMoney(extraPayment || remaining)}
            </h1>

            <p>
              {extraPayment > 0
                ? 'The member has paid more than the calculated debt.'
                : remaining === 0
                  ? 'The member has fully paid the calculated debt.'
                  : 'This is the remaining amount to be paid.'}
            </p>
          </div>

          {/* PAYMENT STATUS */}
          <div className="calculator-rule">
            <strong>
              <CheckCircle size={17} />
              Church Payment Rules
            </strong>

            <p>
              Monthly contribution: {formatMoney(fee)}
            </p>

            <p>
              Late penalty: {formatMoney(penaltyRate)} per previous
              unpaid month.
            </p>

            <p>
              No penalty for the current month before it ends.
            </p>
          </div>

          <div className="calculator-rule">
            <strong>
              <TrendingUp size={17} />
              Calculation Summary
            </strong>

            <p>
              Unpaid months: {months}
            </p>

            <p>
              Penalty months: {lateMonths}
            </p>

            <p>
              Total calculated debt: {formatMoney(totalDebt)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Calculator;
