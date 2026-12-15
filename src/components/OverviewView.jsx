import React from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  GraduationCap,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { ROLL_NUMBER } from "../config.js";
import {
  getActiveLearnerBookings,
  getMemberWalletSummary,
  getMentorBookings,
  getMentorCompletedCount,
  getOpenSlots,
  verifyLedgerIntegrity,
} from "../engine/skillSwapEngine.js";
import { formatSlotRange } from "../utils/formatters.js";

export default function OverviewView({
  state,
  activeMember,
  nowMs,
  onNavigate,
}) {
  const wallet = getMemberWalletSummary(state, activeMember.id);
  const activeLearnerBookings = getActiveLearnerBookings(state, activeMember.id);
  const mentorBookings = getMentorBookings(state, activeMember.id);
  const pendingMentorCount = mentorBookings.filter((b) => b.status === "Booked").length;

  const openOffersCount = state.offers.filter(
    (offer) => getOpenSlots(offer, nowMs).length > 0
  ).length;
  const totalOpenSlots = state.offers.reduce(
    (sum, offer) => sum + getOpenSlots(offer, nowMs).length,
    0
  );
  const completedCount = state.bookings.filter(
    (b) => b.status === "Completed"
  ).length;
  const integrity = verifyLedgerIntegrity(state);

  const leaderboard = state.members
    .map((m) => ({
      member: m,
      completed: getMentorCompletedCount(state, m.id),
      offerCount: state.offers.filter((o) => o.mentorId === m.id).length,
    }))
    .sort((a, b) => b.completed - a.completed || b.offerCount - a.offerCount)
    .slice(0, 4);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <section className="hero-card">
        <div>
          <div className="hero-eyebrow">
            <span className="roll-highlight mono">
              <GraduationCap size={14} />
              ROLL NO: {ROLL_NUMBER}
            </span>
            <span className="badge badge-success">
              <ShieldCheck size={12} />
              {integrity.valid ? "All Ledgers Reconciled" : "Ledger Check Alert"}
            </span>
          </div>
          <h1 className="hero-title">
            Teach what you know. Spend time credits to learn what you need.
          </h1>
          <p className="hero-desc">
            SkillSwap is a peer-to-peer skill exchange platform powered by time
            credits. Every new member starts with 10 credits, earns credits by
            completing mentorship sessions, and books peer slots under strict
            conflict and balance rules.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate("marketplace")}
            >
              Browse Skill Marketplace
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate("mentor")}
            >
              Open Mentor Desk
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => onNavigate("wallet")}
            >
              Inspect Credit Wallet
            </button>
          </div>
        </div>

        <div className="hero-rules-box">
          <div
            style={{
              fontSize: "12px",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              color: "var(--text-muted)",
            }}
          >
            Platform Rules Enforced Live
          </div>
          <div className="hero-rule-row">
            <span className="hero-rule-dot">
              <Coins size={12} />
            </span>
            <span>
              <strong>10 starting credits</strong> per member; mentor credits move
              only after session completion.
            </span>
          </div>
          <div className="hero-rule-row">
            <span className="hero-rule-dot">
              <CheckCircle2 size={12} />
            </span>
            <span>
              <strong>Max 3 active bookings</strong> and zero overlapping times
              or self-bookings allowed.
            </span>
          </div>
          <div className="hero-rule-row">
            <span className="hero-rule-dot">
              <ShieldCheck size={12} />
            </span>
            <span>
              <strong>2-hour refund policy:</strong> 100% refund &ge; 2h before
              start, 50% rounded down within 2h.
            </span>
          </div>
        </div>
      </section>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">
            <span>Your Credit Balance</span>
            <Wallet size={15} color="var(--primary)" />
          </div>
          <div className="stat-value tabular">{wallet.balance} cr</div>
          <div className="stat-foot">
            Active member: {activeMember.name}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Bookable Skill Offers</span>
            <BookOpen size={15} color="var(--primary)" />
          </div>
          <div className="stat-value tabular">
            {openOffersCount} / {state.offers.length}
          </div>
          <div className="stat-foot">{totalOpenSlots} open future slots</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Your Active Bookings</span>
            <Users size={15} color="var(--primary)" />
          </div>
          <div className="stat-value tabular">
            {activeLearnerBookings.length} / 3
          </div>
          <div className="stat-foot">
            {pendingMentorCount} incoming as mentor
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Completed Sessions</span>
            <Award size={15} color="var(--success)" />
          </div>
          <div className="stat-value tabular">{completedCount}</div>
          <div className="stat-foot">
            Across {state.members.length} demo members
          </div>
        </div>
      </section>

      <section>
        <div className="section-header" style={{ marginBottom: "12px" }}>
          <div>
            <h2 className="section-title" style={{ fontSize: "17px" }}>
              End-to-End Exchange Flow
            </h2>
            <p className="section-subtitle">
              Switch demo members from the top bar anytime to test both learner
              and mentor perspectives.
            </p>
          </div>
        </div>
        <div className="step-list">
          <div className="step-card">
            <div className="step-num">1</div>
            <div style={{ fontWeight: 700, marginBottom: "4px" }}>
              Browse &amp; Book a Slot
            </div>
            <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              Filter offers by category, level, cost, or rating. Credits are
              held from your wallet immediately on booking.
            </div>
          </div>
          <div className="step-card">
            <div className="step-num">2</div>
            <div style={{ fontWeight: 700, marginBottom: "4px" }}>
              Teach &amp; Mark Completed
            </div>
            <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              Once a session start time passes, the mentor marks it Completed in
              Mentor Desk and receives the credits.
            </div>
          </div>
          <div className="step-card">
            <div className="step-num">3</div>
            <div style={{ fontWeight: 700, marginBottom: "4px" }}>
              Rate or Cancel Transparently
            </div>
            <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              Learners leave one 1–5 star review after completion, or cancel
              booked slots under the 2-hour rule.
            </div>
          </div>
        </div>
      </section>

      <section className="overview-two-col">
        <div className="card card-pad">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "12px",
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700 }}>
                {activeMember.name}&apos;s Active Schedule
              </h3>
              <p
                style={{
                  margin: "2px 0 0",
                  fontSize: "12.5px",
                  color: "var(--text-muted)",
                }}
              >
                Upcoming booked sessions as learner
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate("sessions")}
            >
              Manage Sessions
            </button>
          </div>

          {activeLearnerBookings.length === 0 ? (
            <div
              style={{
                padding: "20px",
                background: "var(--bg)",
                borderRadius: "8px",
                border: "1px dashed var(--border-strong)",
                fontSize: "13px",
                color: "var(--text-secondary)",
              }}
            >
              No active bookings yet. Visit the{" "}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: "0 4px", color: "var(--primary)" }}
                onClick={() => onNavigate("marketplace")}
              >
                Skill Marketplace
              </button>{" "}
              to reserve a session.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {activeLearnerBookings.map((b) => (
                <div
                  key={b.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    padding: "10px 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--border)",
                    background: "var(--bg)",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "13.5px" }}>
                      {b.skillTitle}
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                      <span className="mono">{b.id}</span> ·{" "}
                      {formatSlotRange(b.startTime, b.durationMinutes)}
                    </div>
                  </div>
                  <span className="badge badge-primary tabular">
                    {b.credits} cr
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card card-pad">
          <div style={{ marginBottom: "12px" }}>
            <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700 }}>
              Peer Mentor Activity
            </h3>
            <p
              style={{
                margin: "2px 0 0",
                fontSize: "12.5px",
                color: "var(--text-muted)",
              }}
            >
              Live ranking by completed sessions &amp; published offers
            </p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {leaderboard.map((item) => (
              <div
                key={item.member.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid var(--border)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div className="avatar avatar-sm">{item.member.initials}</div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "13px" }}>
                      {item.member.name}
                    </div>
                    <div style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>
                      {item.offerCount} published offer{item.offerCount === 1 ? "" : "s"}
                    </div>
                  </div>
                </div>
                <span className="badge badge-success tabular">
                  {item.completed} completed
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
