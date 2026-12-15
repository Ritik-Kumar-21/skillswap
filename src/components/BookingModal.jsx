import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  LogIn,
  UserPlus,
  X,
} from "lucide-react";
import { TWO_HOURS_MS } from "../config.js";
import {
  getActiveLearnerBookings,
  getMemberById,
  getMemberWalletSummary,
} from "../engine/skillSwapEngine.js";
import { formatRelativeTime, formatSlotRange } from "../utils/formatters.js";

export default function BookingModal({
  state,
  offer,
  activeMember,
  nowMs,
  onClose,
  onConfirmBooking,
  onSelectStudent,
  onGoToOnboarding,
  onGoToSessions,
}) {
  const sortedSlots = offer.slots
    .slice()
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));

  const firstOpen = sortedSlots.find(
    (s) => !s.bookedByBookingId && Date.parse(s.startTime) > nowMs
  );

  const [selectedSlotId, setSelectedSlotId] = useState(
    firstOpen?.id || sortedSlots[0]?.id || ""
  );
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmedResult, setConfirmedResult] = useState(null);

  useEffect(() => {
    setErrorMsg("");
  }, [selectedSlotId]);

  useEffect(() => {
    setErrorMsg("");
    setConfirmedResult(null);
  }, [activeMember?.id, offer.id]);

  const mentor = getMemberById(state, offer.mentorId);
  const wallet = activeMember
    ? getMemberWalletSummary(state, activeMember.id)
    : null;
  const activeCount = activeMember
    ? getActiveLearnerBookings(state, activeMember.id).length
    : 0;
  const isOwnOffer = activeMember ? offer.mentorId === activeMember.id : false;

  const handleConfirm = () => {
    if (!activeMember) {
      setErrorMsg(
        "You are browsing in Guest Mode. Select or create a student profile above to book this slot."
      );
      return;
    }
    if (!selectedSlotId) {
      setErrorMsg("Please select a time slot first.");
      return;
    }
    const res = onConfirmBooking(offer.id, selectedSlotId);
    if (!res.ok) {
      setErrorMsg(res.error);
      setConfirmedResult(null);
    } else {
      setErrorMsg("");
      setConfirmedResult(res);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
              <span className="badge badge-neutral">{offer.category}</span>
              <span className="badge badge-primary">{offer.level}</span>
            </div>
            <h2
              id="booking-modal-title"
              style={{ margin: 0, fontSize: "18px", fontWeight: 700 }}
            >
              {offer.title}
            </h2>
            <p
              style={{
                margin: "4px 0 0",
                fontSize: "13px",
                color: "var(--text-secondary)",
              }}
            >
              Mentor: <strong>{mentor?.name}</strong> · {offer.durationMinutes}{" "}
              min ·{" "}
              <strong className="tabular">
                {offer.credits} credit{offer.credits === 1 ? "" : "s"}
              </strong>
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Close booking dialog"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {activeMember ? (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              padding: "10px 14px",
              borderRadius: "9px",
              background: "var(--surface-subtle)",
              fontSize: "12.5px",
              flexWrap: "wrap",
            }}
          >
            <span>
              Booking as <strong>{activeMember.name}</strong> (
              <span className="mono">{activeMember.rollNumber}</span>)
            </span>
            <span className="tabular">
              Balance: <strong>{wallet.balance} cr</strong> · Active bookings:{" "}
              <strong>{activeCount}/3</strong>
            </span>
          </div>
        ) : (
          <div
            style={{
              padding: "12px 14px",
              borderRadius: "9px",
              background: "var(--primary-soft)",
              border: "1px solid var(--primary-border)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div style={{ fontSize: "13px", color: "var(--info-text)", fontWeight: 600 }}>
              Guest Mode: choose a student profile or create yours (10 starting credits) to book a slot.
            </div>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {state.members.slice(0, 4).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onSelectStudent(m.id)}
                >
                  <LogIn size={12} />
                  {m.name}
                </button>
              ))}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onGoToOnboarding}
              >
                <UserPlus size={12} />
                New Student Profile
              </button>
            </div>
          </div>
        )}

        {isOwnOffer && !confirmedResult && (
          <div className="inline-alert warning">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: "1px" }} />
            <span>
              This is your own skill offer. Self-booking is blocked — switch to
              another student profile or click Confirm to verify the validation
              guard.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="inline-alert error" role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: "1px" }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {confirmedResult ? (
          <div
            style={{
              border: "1px solid var(--success-border)",
              background: "var(--success-soft)",
              borderRadius: "12px",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                color: "var(--success-text)",
                fontWeight: 700,
                fontSize: "15px",
              }}
            >
              <CheckCircle2 size={18} />
              Session Confirmed!
            </div>
            <div style={{ fontSize: "13px", color: "var(--success-text)" }}>
              <div>
                Booking ID:{" "}
                <strong className="mono">{confirmedResult.booking.id}</strong>
              </div>
              <div>
                Time:{" "}
                <strong>
                  {formatSlotRange(
                    confirmedResult.booking.startTime,
                    confirmedResult.booking.durationMinutes
                  )}
                </strong>
              </div>
              <div>
                Credits deducted:{" "}
                <strong className="tabular">
                  {confirmedResult.booking.credits} credits
                </strong>{" "}
                (New balance:{" "}
                <strong className="tabular">{wallet?.balance} cr</strong>)
              </div>
            </div>
            <div style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onGoToSessions}
              >
                View in My Sessions
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onClose}
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <div>
              <div
                style={{
                  fontSize: "12.5px",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                  marginBottom: "8px",
                }}
              >
                Select a Time Slot ({sortedSlots.length} total)
              </div>
              <div className="slot-list">
                {sortedSlots.map((slot) => {
                  const startMs = Date.parse(slot.startTime);
                  const isPast = startMs <= nowMs;
                  const isOccupied = Boolean(slot.bookedByBookingId);
                  const isNearTerm = !isPast && startMs - nowMs < TWO_HOURS_MS;
                  const isSelected = selectedSlotId === slot.id;

                  return (
                    <button
                      key={slot.id}
                      type="button"
                      className={`slot-option ${isSelected ? "selected" : ""} ${
                        isPast || isOccupied ? "unavailable" : ""
                      }`}
                      onClick={() => setSelectedSlotId(slot.id)}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span style={{ fontWeight: 600, fontSize: "13px" }}>
                          <Calendar
                            size={13}
                            style={{ verticalAlign: "-2px", marginRight: "6px" }}
                          />
                          {formatSlotRange(slot.startTime, offer.durationMinutes)}
                        </span>
                        <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                          <Clock
                            size={11}
                            style={{ verticalAlign: "-1px", marginRight: "4px" }}
                          />
                          {formatRelativeTime(slot.startTime, nowMs)}
                          {isNearTerm && !isOccupied
                            ? " · Within 2h (50% refund if cancelled)"
                            : ""}
                        </span>
                      </div>

                      {isOccupied ? (
                        <span className="badge badge-danger">
                          Occupied ({slot.bookedByBookingId})
                        </span>
                      ) : isPast ? (
                        <span className="badge badge-warning">Past Slot</span>
                      ) : (
                        <span className="badge badge-success">Available</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                paddingTop: "10px",
                borderTop: "1px solid var(--border)",
              }}
            >
              <div
                style={{
                  fontSize: "12.5px",
                  color: "var(--text-muted)",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <Coins size={14} />
                <span>Deducts {offer.credits} cr immediately</span>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleConfirm}
                >
                  Confirm Booking
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
