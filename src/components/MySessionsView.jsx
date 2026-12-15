import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Coins,
  List,
  Star,
  User,
  XCircle,
} from "lucide-react";
import {
  getLearnerBookings,
  getMemberById,
  getMentorBookings,
  previewCancellationRefund,
} from "../engine/skillSwapEngine.js";
import { formatRelativeTime, formatSlotRange } from "../utils/formatters.js";
import StudentAccessRequired from "./StudentAccessRequired.jsx";

function formatDayGroupLabel(isoString, nowMs) {
  const date = new Date(isoString);
  const now = new Date(nowMs);
  const dayKey = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

  const label = date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  if (dayKey(date) === dayKey(now)) return `${label} · Today`;
  const tomorrow = new Date(nowMs + 24 * 60 * 60 * 1000);
  if (dayKey(date) === dayKey(tomorrow)) return `${label} · Tomorrow`;
  return label;
}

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
  const [viewMode, setViewMode] = useState("list");
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [draftRatings, setDraftRatings] = useState({});

  useEffect(() => {
    setConfirmCancelId(null);
  }, [activeMember?.id, isGuest]);

  const allBookings = useMemo(
    () => (activeMember ? getLearnerBookings(state, activeMember.id) : []),
    [state, activeMember]
  );

  const upcomingAgendaGroups = useMemo(() => {
    if (!activeMember) return [];
    const learnerUpcoming = allBookings
      .filter((b) => b.status === "Booked" && Date.parse(b.endTime) >= nowMs)
      .map((b) => ({ ...b, agendaRole: "Learning" }));
    const mentorUpcoming = getMentorBookings(state, activeMember.id)
      .filter((b) => b.status === "Booked" && Date.parse(b.endTime) >= nowMs)
      .map((b) => ({ ...b, agendaRole: "Teaching" }));

    const combined = [...learnerUpcoming, ...mentorUpcoming].sort(
      (a, b) => Date.parse(a.startTime) - Date.parse(b.startTime)
    );

    const groups = [];
    const map = new Map();
    for (const item of combined) {
      const d = new Date(item.startTime);
      const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      if (!map.has(key)) {
        const group = {
          key,
          label: formatDayGroupLabel(item.startTime, nowMs),
          items: [],
        };
        map.set(key, group);
        groups.push(group);
      }
      map.get(key).items.push(item);
    }
    return groups;
  }, [activeMember, allBookings, state, nowMs]);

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

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <div className="tabs-row" role="group" aria-label="Sessions view mode">
            <button
              type="button"
              className={`tab-btn ${viewMode === "list" ? "active" : ""}`}
              onClick={() => setViewMode("list")}
            >
              <List size={13} style={{ verticalAlign: "-2px", marginRight: "5px" }} />
              List
            </button>
            <button
              type="button"
              className={`tab-btn ${viewMode === "calendar" ? "active" : ""}`}
              onClick={() => setViewMode("calendar")}
            >
              <CalendarDays size={13} style={{ verticalAlign: "-2px", marginRight: "5px" }} />
              Upcoming Calendar
            </button>
          </div>

          {viewMode === "list" && (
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
          )}
        </div>
      </div>

      {viewMode === "calendar" ? (
        upcomingAgendaGroups.length === 0 ? (
          <div className="empty-state">
            <CalendarDays size={28} color="var(--text-muted)" />
            <div style={{ fontWeight: 700, fontSize: "15px", color: "var(--text)" }}>
              No upcoming booked sessions on your calendar
            </div>
            <div style={{ fontSize: "13px", maxWidth: "44ch" }}>
              Reserve a skill session in the Marketplace or wait for a learner
              to book one of your mentor slots.
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onNavigate("marketplace")}
            >
              Explore Skill Marketplace
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            {upcomingAgendaGroups.map((group) => (
              <section key={group.key} className="calendar-day-group">
                <div className="calendar-day-header">
                  <span>{group.label}</span>
                  <span className="badge badge-neutral tabular">
                    {group.items.length} session
                    {group.items.length === 1 ? "" : "s"}
                  </span>
                </div>
                {group.items.map((item) => {
                  const counterparty = getMemberById(
                    state,
                    item.agendaRole === "Learning"
                      ? item.mentorId
                      : item.learnerId
                  );
                  return (
                    <div key={`${item.agendaRole}-${item.id}`} className="session-card">
                      <div className="session-main">
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <span className="mono badge badge-neutral">{item.id}</span>
                          <span
                            className={`badge ${
                              item.agendaRole === "Learning"
                                ? "badge-primary"
                                : "badge-success"
                            }`}
                          >
                            {item.agendaRole}
                          </span>
                          <span className="credit-pill" style={{ padding: "2px 8px", fontSize: "12px" }}>
                            <Coins size={12} />
                            {item.credits} cr
                          </span>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: "15px" }}>
                          {item.skillTitle}
                        </div>
                        <div className="session-meta-row">
                          <span>
                            <User size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
                            {item.agendaRole === "Learning" ? "Mentor" : "Learner"}:{" "}
                            <strong>{counterparty?.name}</strong>
                          </span>
                          <span>
                            <Calendar size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
                            {formatSlotRange(item.startTime, item.durationMinutes)}
                          </span>
                          <span>
                            <Clock size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
                            {formatRelativeTime(item.startTime, nowMs)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </section>
            ))}
          </div>
        )
      ) : visibleBookings.length === 0 ? (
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
                        color: refundPreview.hasStarted
                          ? "var(--danger)"
                          : refundPreview.isFullRefund
                          ? "var(--success)"
                          : "var(--warning)",
                        fontWeight: 500,
                      }}
                    >
                      {refundPreview.hasStarted ? (
                        <span>
                          This session has already started and can no longer be
                          cancelled.
                        </span>
                      ) : (
                        <>
                          Cancellation policy right now:{" "}
                          <strong>
                            {refundPreview.refundAmount} credit
                            {refundPreview.refundAmount === 1 ? "" : "s"} refund
                          </strong>{" "}
                          ({refundPreview.ruleLabel})
                        </>
                      )}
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
                      {refundPreview?.hasStarted ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled
                          title="This session has already started and can no longer be cancelled."
                        >
                          Cancel Closed (Started)
                        </button>
                      ) : confirmCancelId === booking.id ? (
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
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
