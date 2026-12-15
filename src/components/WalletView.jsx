import React, { useMemo } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  RefreshCw,
  ShieldCheck,
  Wallet as WalletIcon,
} from "lucide-react";
import {
  getMemberTransactions,
  getMemberWalletSummary,
} from "../engine/skillSwapEngine.js";
import {
  exportTransactionsToCsv,
  formatDateTime,
} from "../utils/formatters.js";
import StudentAccessRequired from "./StudentAccessRequired.jsx";

export default function WalletView({
  state,
  activeMember,
  isGuest,
  onSelectStudent,
  onGoToOnboarding,
  onNavigate,
}) {
  const wallet = activeMember
    ? getMemberWalletSummary(state, activeMember.id)
    : null;
  const transactions = useMemo(
    () => (activeMember ? getMemberTransactions(state, activeMember.id) : []),
    [state, activeMember]
  );

  // Compute running balance chronologically (tie-breaking by numeric TXN id)
  const rowsWithRunningBalance = useMemo(() => {
    if (!wallet) return [];
    const parseSeq = (id) => {
      const match = /-(\d+)$/.exec(String(id || ""));
      return match ? Number(match[1]) : 0;
    };
    const chronological = transactions.slice().sort((a, b) => {
      const timeDiff = Date.parse(a.createdAt) - Date.parse(b.createdAt);
      if (timeDiff !== 0) return timeDiff;
      return parseSeq(a.id) - parseSeq(b.id);
    });

    let running = wallet.startingCredits;
    const withBal = chronological.map((tx) => {
      running += tx.amount;
      return { ...tx, balanceAfter: running };
    });

    return withBal.reverse();
  }, [transactions, wallet]);

  if (isGuest || !activeMember || !wallet) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
        <div className="section-header">
          <div>
            <h1 className="section-title">Credit Wallet</h1>
            <p className="section-subtitle">
              Select or create a student profile to view your 10 starting
              credits and reconciled transaction ledger.
            </p>
          </div>
        </div>
        <StudentAccessRequired
          state={state}
          title="Select a Student Profile to View Wallet"
          description="Credit wallets and transaction ledgers belong to individual student profiles. Select an existing student below or register a new profile to start with 10 credits."
          onSelectStudent={onSelectStudent}
          onGoToOnboarding={onGoToOnboarding}
          onNavigateMarketplace={() => onNavigate("marketplace")}
        />
      </div>
    );
  }

  const netSign = wallet.netLedgerSum >= 0 ? "+" : "";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div className="section-header">
        <div>
          <h1 className="section-title">Credit Wallet</h1>
          <p className="section-subtitle">
            Complete, reconciled credit ledger for{" "}
            <strong>{activeMember.name}</strong>. Every booking, refund, and
            mentoring payout is tracked.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          disabled={rowsWithRunningBalance.length === 0}
          onClick={() =>
            exportTransactionsToCsv(rowsWithRunningBalance, activeMember.name)
          }
        >
          <Download size={14} />
          Export Ledger CSV
        </button>
      </div>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">
            <span>Current Balance</span>
            <WalletIcon size={15} color="var(--primary)" />
          </div>
          <div className="stat-value tabular">{wallet.balance} cr</div>
          <div className="stat-foot">
            Starting grant: {wallet.startingCredits} credits
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Earned Teaching</span>
            <ArrowDownLeft size={15} color="var(--success)" />
          </div>
          <div className="stat-value tabular" style={{ color: "var(--success)" }}>
            +{wallet.totalEarned} cr
          </div>
          <div className="stat-foot">Credited only upon completion</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Spent Booking</span>
            <ArrowUpRight size={15} color="var(--danger)" />
          </div>
          <div className="stat-value tabular" style={{ color: "var(--danger)" }}>
            -{wallet.totalSpent} cr
          </div>
          <div className="stat-foot">Held immediately when booked</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Cancellation Refunds</span>
            <RefreshCw size={15} color="var(--primary)" />
          </div>
          <div className="stat-value tabular">+{wallet.totalRefunded} cr</div>
          <div className="stat-foot">2-hour full / 50% policy</div>
        </div>
      </section>

      <div
        className={`inline-alert ${wallet.reconciled ? "success" : "error"}`}
        role={wallet.reconciled ? "status" : "alert"}
        style={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <ShieldCheck size={17} />
          <span>
            <strong>
              {wallet.reconciled
                ? "Ledger Reconciliation Verified:"
                : "Ledger Reconciliation Mismatch:"}
            </strong>{" "}
            <span className="mono tabular">
              {wallet.startingCredits} (starting) +{" "}
              {wallet.totalEarned + wallet.totalRefunded} (credits) -{" "}
              {wallet.totalSpent} (debits) = {wallet.balance} credits
            </span>
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <span className={`badge ${wallet.reconciled ? "badge-success" : "badge-danger"}`}>
            {wallet.reconciled ? "Ledger verified ✓" : "Reconciliation failed"}
          </span>
          <span className="badge badge-neutral tabular">
            {wallet.transactionCount} transaction
            {wallet.transactionCount === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {rowsWithRunningBalance.length === 0 ? (
        <div className="empty-state">
          <WalletIcon size={28} color="var(--text-muted)" />
          <div style={{ fontWeight: 700, fontSize: "15px", color: "var(--text)" }}>
            No transactions yet for {activeMember.name}
          </div>
          <div style={{ fontSize: "13px", maxWidth: "44ch" }}>
            Your wallet starts with 10 credits. Book a session in the Skill
            Marketplace or complete a mentoring session to record ledger entries.
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate("marketplace")}
          >
            Browse Skill Marketplace
          </button>
        </div>
      ) : (
        <>
          <div className="card desktop-table-card">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Transaction ID</th>
                    <th>Date &amp; Time</th>
                    <th>Type</th>
                    <th>Booking</th>
                    <th>Description</th>
                    <th style={{ textAlign: "right" }}>Amount</th>
                    <th style={{ textAlign: "right" }}>Running Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {rowsWithRunningBalance.map((tx) => {
                    const typeBadge =
                      tx.type === "earning"
                        ? "badge-success"
                        : tx.type === "refund"
                        ? "badge-primary"
                        : "badge-warning";
                    const typeLabel =
                      tx.type === "earning"
                        ? "Earning"
                        : tx.type === "refund"
                        ? "Refund"
                        : "Booking";
                    const amountClass =
                      tx.amount > 0
                        ? "amount-positive"
                        : tx.amount < 0
                        ? "amount-negative"
                        : "amount-zero";
                    const amountText =
                      tx.amount > 0 ? `+${tx.amount} cr` : `${tx.amount} cr`;

                    return (
                      <tr key={tx.id}>
                        <td className="mono" style={{ fontWeight: 600, fontSize: "12.5px" }}>
                          {tx.id}
                        </td>
                        <td style={{ color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                          {formatDateTime(tx.createdAt)}
                        </td>
                        <td>
                          <span className={`badge ${typeBadge}`}>{typeLabel}</span>
                        </td>
                        <td className="mono" style={{ fontSize: "12.5px" }}>
                          {tx.bookingId}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{tx.skillTitle}</div>
                          <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                            {tx.note}
                          </div>
                        </td>
                        <td
                          className={`tabular ${amountClass}`}
                          style={{ textAlign: "right", whiteSpace: "nowrap" }}
                        >
                          {amountText}
                        </td>
                        <td
                          className="tabular"
                          style={{
                            textAlign: "right",
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {tx.balanceAfter} cr
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="wallet-mobile-list">
            {rowsWithRunningBalance.map((tx) => {
              const typeBadge =
                tx.type === "earning"
                  ? "badge-success"
                  : tx.type === "refund"
                  ? "badge-primary"
                  : "badge-warning";
              const typeLabel =
                tx.type === "earning"
                  ? "Earning"
                  : tx.type === "refund"
                  ? "Refund"
                  : "Booking";
              const amountClass =
                tx.amount > 0
                  ? "amount-positive"
                  : tx.amount < 0
                  ? "amount-negative"
                  : "amount-zero";
              const amountText =
                tx.amount > 0 ? `+${tx.amount} cr` : `${tx.amount} cr`;

              return (
                <article key={tx.id} className="wallet-mobile-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                    <span className={`badge ${typeBadge}`}>{typeLabel}</span>
                    <span className={`tabular ${amountClass}`}>{amountText}</span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: "14px" }}>{tx.skillTitle}</div>
                  <div style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                    {tx.note}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-muted)", flexWrap: "wrap", gap: "6px" }}>
                    <span className="mono">{tx.bookingId} · {tx.id}</span>
                    <span>{formatDateTime(tx.createdAt)}</span>
                  </div>
                  <div style={{ fontSize: "12.5px", fontWeight: 600, borderTop: "1px solid var(--border)", paddingTop: "6px" }} className="tabular">
                    Running Balance: {tx.balanceAfter} cr
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
