import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Star,
  User,
  XCircle,
} from "lucide-react";
import {
  getLearnerBookings,
  getMemberById,
  previewCancellationRefund,
} from "../engine/skillSwapEngine.js";
import { formatRelativeTime, formatSlotRange } from "../utils/formatters.js";
import StudentAccessRequired from "./StudentAccessRequired.jsx";

export default function MySessionsView({
  state,
  activeMember,
  isGuest,
  nowMs,
  onSelectStudent,
  onGoToOnboarding,
  onCancelBooking,
  onRateBooking,
  onNavigate,
}) {
  const [statusFilter, setStatusFilter] = useState("All");
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [draftRatings, setDraftRatings] = useState({});

  useEffect(() => {
    setConfirmCancelId(null);
  }, [activeMember?.id, isGuest]);

  const allBookings = useMemo(
    () => (activeMember ? getLearnerBookings(state, activeMember.id) : []),
    [state, activeMember]
  );

  const counts = useMemo(() => {
    const res = { All: allBookings.length, Booked: 0, Completed: 0, Cancelled: 0 };
    for (const b of allBookings) {
      if (res[b.status] !== undefined) res[b.status] += 1;
    }
    return res;
  }, [allBookings]);

  const visibleBookings = useMemo(() => {
    if (statusFilter === "All") return allBookings;
    return allBookings.filter((b) => b.status === statusFilter);
  }, [allBookings, statusFilter]);

  if (isGuest || !activeMember) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
        <div className="section-header">
          <div>
            <h1 className="section-title">My Sessions</h1>
            <p className="section-subtitle">
              Track your booked, completed, and cancelled peer sessions.
            </p>
          </div>
        </div>
        <StudentAccessRequired
          state={state}
          title="Select a Student Profile to Manage Sessions"
          description="Session bookings, 2-hour policy cancellations, and completed ratings belong to your student profile. Choose an existing profile below or create yours."
          onSelectStudent={onSelectStudent}
          onGoToOnboarding={onGoToOnboarding}
          onNavigateMarketplace={() => onNavigate("marketplace")}
        />
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div className="section-header">
        <div>
          <h1 className="section-title">My Sessions</h1>
          <p className="section-subtitle">
            Manage learner bookings for <strong>{activeMember.name}</strong>.
            Cancel booked slots under the 2-hour rule or rate completed sessions.
          </p>
        </div>

        <div className="tabs-row" role="tablist" aria-label="Session status filter">
          {["All", "Booked", "Completed", "Cancelled"].map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab}
              className={`tab-btn ${statusFilter === tab ? "active" : ""}`}
              onClick={() => setStatusFilter(tab)}
            >
              {tab} ({counts[tab]})
            </button>
          ))}
        </div>
      </div>

      {visibleBookings.length === 0 ? (
        <div className="empty-state">
          <Calendar size={28} color="var(--text-muted)" />
          <div style={{ fontWeight: 700, fontSize: "15px", color: "var(--text)" }}>
            {allBookings.length === 0
              ? `No sessions booked yet for ${activeMember.name}`
              : `No ${statusFilter.toLowerCase()} sessions`}
          </div>
          <div style={{ fontSize: "13px", maxWidth: "42ch" }}>
            {allBookings.length === 0
              ? "Browse the Skill Marketplace to reserve a peer mentoring slot (up to 3 active bookings at once)."
              : "Switch tabs or book a new session from the Skill Marketplace."}
          </div>
          {allBookings.length === 0 && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onNavigate("marketplace")}
            >
              Explore Skill Marketplace
            </button>
          )}
        </div>
      ) : (
        <div className="session-list">
          {visibleBookings.map((booking) => {
            const mentor = getMemberById(state, booking.mentorId);
            const refundPreview =
              booking.status === "Booked"
                ? previewCancellationRefund(booking, nowMs)
                : null;
            const selectedDraftRating = draftRatings[booking.id] ?? 5;

            const statusBadgeClass =
              booking.status === "Booked"
                ? "badge-primary"
                : booking.status === "Completed"
                ? "badge-success"
                : "badge-danger";

            return (
              <div key={booking.id} className="session-card">
                <div className="session-main">
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span className="mono badge badge-neutral">{booking.id}</span>
                    <span className={`badge ${statusBadgeClass}`}>
                      {booking.status}
                    </span>
                    <span className="credit-pill" style={{ padding: "2px 8px", fontSize: "12px" }}>
                      <Coins size={12} />
                      {booking.credits} cr
                    </span>
                  </div>

                  <div style={{ fontWeight: 700, fontSize: "15.5px", color: "var(--text)" }}>
                    {booking.skillTitle}
                  </div>

                  <div className="session-meta-row">
                    <span>
                      <User size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
                      Mentor: <strong>{mentor?.name}</strong>
                    </span>
                    <span>
                      <Calendar size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
                      {formatSlotRange(booking.startTime, booking.durationMinutes)}
                    </span>
                    <span>
                      <Clock size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
                      {formatRelativeTime(booking.startTime, nowMs)}
                    </span>
                  </div>

                  {booking.status === "Booked" && refundPreview && (
                    <div
                      style={{
                        fontSize: "12px",
                        color: refundPreview.isFullRefund
                          ? "#065f46"
                          : "var(--warning)",
                        fontWeight: 500,
                      }}
                    >
                      Cancellation policy right now:{" "}
                      <strong>
                        {refundPreview.refundAmount} credit
                        {refundPreview.refundAmount === 1 ? "" : "s"} refund
                      </strong>{" "}
                      ({refundPreview.ruleLabel})
                    </div>
                  )}

                  {booking.status === "Cancelled" && (
                    <div style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                      Refund issued:{" "}
                      <strong className="tabular">
                        +{booking.refundAmount ?? 0} credit
                        {booking.refundAmount === 1 ? "" : "s"}
                      </strong>{" "}
                      · Time slot reopened in marketplace
                    </div>
                  )}
                </div>

                <div className="session-actions">
                  {booking.status === "Booked" && (
                    <>
                      {confirmCancelId === booking.id ? (
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => {
                              onCancelBooking(booking.id);
                              setConfirmCancelId(null);
                            }}
                          >
                            <XCircle size={14} />
                            Confirm Cancel (+{refundPreview.refundAmount} cr)
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setConfirmCancelId(null)}
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => setConfirmCancelId(booking.id)}
                        >
                          Cancel Session
                        </button>
                      )}
                    </>
                  )}

                  {booking.status === "Completed" && (
                    <>
                      {booking.rating !== null ? (
                        <div
                          className="badge badge-success"
                          style={{ padding: "6px 12px", fontSize: "12.5px" }}
                        >
                          <CheckCircle2 size={14} />
                          Rated {booking.rating}/5
                        </div>
                      ) : (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            padding: "6px 10px",
                            borderRadius: "9px",
                            border: "1px solid var(--border)",
                            background: "var(--bg)",
                          }}
                        >
                          <div className="star-picker" role="group" aria-label="Rate 1 to 5 stars">
                            {[1, 2, 3, 4, 5].map((starVal) => (
                              <button
                                key={starVal}
                                type="button"
                                className={`star-btn ${
                                  starVal <= selectedDraftRating ? "active" : ""
                                }`}
                                aria-label={`${starVal} star${starVal === 1 ? "" : "s"}`}
                                onClick={() =>
                                  setDraftRatings((prev) => ({
                                    ...prev,
                                    [booking.id]: starVal,
                                  }))
                                }
                              >
                                <Star
                                  size={16}
                                  fill={
                                    starVal <= selectedDraftRating
                                      ? "#f59e0b"
                                      : "none"
                                  }
                                />
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              onRateBooking(booking.id, selectedDraftRating)
                            }
                          >
                            Submit ({selectedDraftRating}/5)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
