import React from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  GraduationCap,
  LogIn,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { resolveDisplayRollNumber } from "../config.js";
import {
  getActiveLearnerBookings,
  getMemberWalletSummary,
  getMentorBookings,
  getMentorCompletedCount,
  getOpenSlots,
  getStudentDashboardStats,
  verifyLedgerIntegrity,
} from "../engine/skillSwapEngine.js";
import { formatSlotRange } from "../utils/formatters.js";
import MemberAvatar from "./MemberAvatar.jsx";

export default function OverviewView({
  state,
  activeMember,
  isGuest,
  nowMs,
  onNavigate,
  onSelectStudent,
}) {
  const wallet = activeMember
    ? getMemberWalletSummary(state, activeMember.id)
    : null;
  const activeLearnerBookings = activeMember
    ? getActiveLearnerBookings(state, activeMember.id)
    : [];
  const mentorBookings = activeMember
    ? getMentorBookings(state, activeMember.id)
    : [];
  const pendingMentorCount = mentorBookings.filter(
    (b) => b.status === "Booked"
  ).length;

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
  const displayRoll = resolveDisplayRollNumber(activeMember, isGuest);

  const leaderboard = state.members
    .map((m) => {
      const mStats = getStudentDashboardStats(state, m.id);
      return {
        member: m,
        completed: getMentorCompletedCount(state, m.id),
        offerCount: mStats.offerCount,
        averageRating: mStats.averageRating,
      };
    })
    .sort(
      (a, b) =>
        b.completed - a.completed ||
        (b.averageRating ?? 0) - (a.averageRating ?? 0) ||
        b.offerCount - a.offerCount
    )
    .slice(0, 4);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <section className="hero-card">
        <div>
          <div className="hero-eyebrow">
            <span className="roll-highlight mono">
              <GraduationCap size={14} />
              College Roll Number: {displayRoll}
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
            SkillSwap connects college peers for structured 1-on-1 mentoring
            paid in time credits instead of money. Create a student profile,
            switch between campus profiles, or browse openly as a guest.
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
            {isGuest ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onNavigate("onboarding")}
              >
                <UserPlus size={15} />
                Create or Select Student Profile
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onNavigate("profile")}
              >
                View Student Profile
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => onNavigate("mentor")}
            >
              Open Mentor Desk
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
              <strong>10 starting credits</strong> per student; mentor credits
              transfer only after session completion.
            </span>
          </div>
          <div className="hero-rule-row">
            <span className="hero-rule-dot">
              <CheckCircle2 size={12} />
            </span>
            <span>
              <strong>Max 3 active bookings</strong> with strict overlap,
              past-slot, and self-booking protection.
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
            <span>{isGuest ? "Starting Credit Grant" : "Your Credit Balance"}</span>
            <Wallet size={15} color="var(--primary)" />
          </div>
          <div className="stat-value tabular">
            {isGuest ? "10 cr" : `${wallet.balance} cr`}
          </div>
          <div className="stat-foot">
            {isGuest
              ? "Awarded when you create or select a profile"
              : `Active student: ${activeMember.name}`}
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
            <span>{isGuest ? "Registered Students" : "Your Active Bookings"}</span>
            <Users size={15} color="var(--primary)" />
          </div>
          <div className="stat-value tabular">
            {isGuest ? state.members.length : `${activeLearnerBookings.length} / 3`}
          </div>
          <div className="stat-foot">
            {isGuest
              ? "Click Student Access to sign in locally"
              : `${pendingMentorCount} incoming as mentor`}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Completed Sessions</span>
            <Award size={15} color="var(--success)" />
          </div>
          <div className="stat-value tabular">{completedCount}</div>
          <div className="stat-foot">
            Across {state.members.length} student profiles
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
              Switch active student profiles from the top bar anytime to manage
              learner bookings and mentor payouts.
            </p>
          </div>
        </div>
        <div className="step-list">
          <div className="step-card">
            <div className="step-num">1</div>
            <div style={{ fontWeight: 700, marginBottom: "4px" }}>
              Join or Browse as Guest
            </div>
            <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              Explore offers openly as a guest, select a campus student profile,
              or register your own profile with 10 starting credits.
            </div>
          </div>
          <div className="step-card">
            <div className="step-num">2</div>
            <div style={{ fontWeight: 700, marginBottom: "4px" }}>
              Book &amp; Complete Sessions
            </div>
            <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              Credits are held on booking and transferred to the mentor&apos;s
              reconciled ledger once the started session is marked Completed.
            </div>
          </div>
          <div className="step-card">
            <div className="step-num">3</div>
            <div style={{ fontWeight: 700, marginBottom: "4px" }}>
              Rate or Cancel Transparently
            </div>
            <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              Learners leave one 1–5 star review after completion, or cancel
              booked slots under the 2-hour refund policy.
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
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700 }}>
                {isGuest
                  ? "Quick Student Profile Access"
                  : `${activeMember.name}'s Active Schedule`}
              </h3>
              <p
                style={{
                  margin: "2px 0 0",
                  fontSize: "12.5px",
                  color: "var(--text-muted)",
                }}
              >
                {isGuest
                  ? "Choose a local student profile to start booking and mentoring"
                  : "Upcoming booked sessions as learner"}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate(isGuest ? "onboarding" : "sessions")}
            >
              {isGuest ? "All Profiles & Register" : "Manage Sessions"}
            </button>
          </div>

          {isGuest ? (
            <div className="student-quick-grid">
              {state.members.slice(0, 4).map((member) => {
                const mWallet = getMemberWalletSummary(state, member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    className="student-pick-card"
                    onClick={() => onSelectStudent(member.id)}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "9px", minWidth: 0 }}>
                      <MemberAvatar member={member} size="sm" />
                      <div style={{ textAlign: "left", minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: "13px" }}>
                          {member.name}
                        </div>
                        <div style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>
                          <span className="mono">{member.rollNumber}</span> ·{" "}
                          {member.semester}
                        </div>
                      </div>
                    </div>
                    <span className="badge badge-neutral tabular">
                      <LogIn size={11} />
                      {mWallet.balance} cr
                    </span>
                  </button>
                );
              })}
            </div>
          ) : activeLearnerBookings.length === 0 ? (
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
              Top Mentors Leaderboard
            </h3>
            <p
              style={{
                margin: "2px 0 0",
                fontSize: "12.5px",
                color: "var(--text-muted)",
              }}
            >
              Live ranking by completed mentoring sessions &amp; rating
            </p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {leaderboard.map((item, idx) => (
              <div
                key={item.member.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid var(--border)",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                  <span
                    className="badge badge-neutral mono"
                    style={{ fontSize: "11px", minWidth: "28px", justifyContent: "center" }}
                  >
                    #{idx + 1}
                  </span>
                  <MemberAvatar member={item.member} size="sm" />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: "13px" }}>
                      {item.member.name}
                    </div>
                    <div style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>
                      <span className="mono">{item.member.rollNumber}</span> ·{" "}
                      {item.offerCount} offer{item.offerCount === 1 ? "" : "s"}
                      {item.averageRating !== null
                        ? ` · ${item.averageRating.toFixed(1)}★`
                        : ""}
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
