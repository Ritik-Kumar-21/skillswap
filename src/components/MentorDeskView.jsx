import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Plus,
  Star,
  Trash2,
  User,
} from "lucide-react";
import { CATEGORIES, DURATIONS, LEVELS } from "../config.js";
import {
  computeOfferRating,
  getMemberById,
  getMentorBookings,
  getOpenSlots,
} from "../engine/skillSwapEngine.js";
import {
  formatRelativeTime,
  formatSlotRange,
  toDateTimeLocalValue,
} from "../utils/formatters.js";
import StudentAccessRequired from "./StudentAccessRequired.jsx";

export default function MentorDeskView({
  state,
  activeMember,
  isGuest,
  nowMs,
  onSelectStudent,
  onGoToOnboarding,
  onNavigate,
  onCreateOffer,
  onCompleteSession,
}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [level, setLevel] = useState(LEVELS[0]);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [credits, setCredits] = useState(2);
  const [description, setDescription] = useState("");

  const [slotInput, setSlotInput] = useState(() =>
    toDateTimeLocalValue(Date.now() + 4 * 60 * 60 * 1000)
  );
  const [pendingSlots, setPendingSlots] = useState([]);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setFormError("");
  }, [activeMember?.id, isGuest]);

  const mentorBookings = useMemo(
    () => (activeMember ? getMentorBookings(state, activeMember.id) : []),
    [state, activeMember]
  );

  const mentorOffers = useMemo(
    () =>
      activeMember
        ? state.offers.filter((o) => o.mentorId === activeMember.id)
        : [],
    [state.offers, activeMember]
  );

  if (isGuest || !activeMember) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
        <div className="section-header">
          <div>
            <h1 className="section-title">Mentor Desk</h1>
            <p className="section-subtitle">
              Publish peer skill offers and earn time credits by completing
              scheduled sessions.
            </p>
          </div>
        </div>
        <StudentAccessRequired
          state={state}
          title="Select a Student Profile to Open Mentor Desk"
          description="Skill offers and mentor payouts are linked to a student profile. Select a profile below or create a new student profile to publish offers and complete bookings."
          onSelectStudent={onSelectStudent}
          onGoToOnboarding={onGoToOnboarding}
          onNavigateMarketplace={() => onNavigate("marketplace")}
        />
      </div>
    );
  }

  const addSlotTimestamp = (ms) => {
    setFormError("");
    if (Number.isNaN(ms) || ms <= Date.now()) {
      setFormError("Time slot must be in the future.");
      return;
    }
    const iso = new Date(ms).toISOString();
    const endMs = ms + Number(durationMinutes) * 60 * 1000;
    const overlaps = pendingSlots.some((existingIso) => {
      const eStart = Date.parse(existingIso);
      const eEnd = eStart + Number(durationMinutes) * 60 * 1000;
      return ms < eEnd && endMs > eStart;
    });
    if (overlaps) {
      setFormError("This slot overlaps an already added slot for this offer.");
      return;
    }
    setPendingSlots((prev) =>
      [...prev, iso].sort((a, b) => Date.parse(a) - Date.parse(b))
    );
  };

  const handleAddFromPicker = () => {
    if (!slotInput) {
      setFormError("Choose a date and time before clicking Add Slot.");
      return;
    }
    const parsedMs = new Date(slotInput).getTime();
    addSlotTimestamp(parsedMs);
  };

  const handleQuickPreset = (minutesOffset) => {
    const roundedNow = Math.floor(Date.now() / 60000) * 60000;
    const targetMs = roundedNow + minutesOffset * 60 * 1000;
    addSlotTimestamp(targetMs);
  };

  const handleSubmitOffer = (e) => {
    e.preventDefault();
    setFormError("");

    const result = onCreateOffer({
      title,
      category,
      level,
      durationMinutes: Number(durationMinutes),
      credits: Number(credits),
      description,
      slots: pendingSlots,
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setTitle("");
    setDescription("");
    setPendingSlots([]);
    setSlotInput(toDateTimeLocalValue(Date.now() + 4 * 60 * 60 * 1000));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div className="section-header">
        <div>
          <h1 className="section-title">Mentor Desk</h1>
          <p className="section-subtitle">
            Publish peer skill offers as <strong>{activeMember.name}</strong>{" "}
            and mark started bookings Completed to earn time credits.
          </p>
        </div>
      </div>

      <div className="mentor-grid">
        <section className="card card-pad">
          <h2 style={{ margin: "0 0 4px", fontSize: "16px", fontWeight: 700 }}>
            Create New Skill Offer
          </h2>
          <p
            style={{
              margin: "0 0 16px",
              fontSize: "12.5px",
              color: "var(--text-muted)",
            }}
          >
            All fields are validated and require at least one future time slot.
          </p>

          <form
            onSubmit={handleSubmitOffer}
            style={{ display: "flex", flexDirection: "column", gap: "13px" }}
            noValidate
          >
            {formError && (
              <div className="inline-alert error" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: "1px" }} />
                <span>{formError}</span>
              </div>
            )}

            <div className="field-group">
              <label className="field-label" htmlFor="offer-title">
                Skill Title *
              </label>
              <input
                id="offer-title"
                type="text"
                className="input"
                placeholder="e.g. FastAPI Microservices Walkthrough"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "10px",
              }}
            >
              <div className="field-group">
                <label className="field-label" htmlFor="offer-category">
                  Category *
                </label>
                <select
                  id="offer-category"
                  className="select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="offer-level">
                  Level *
                </label>
                <select
                  id="offer-level"
                  className="select"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                >
                  {LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "10px",
              }}
            >
              <div className="field-group">
                <label className="field-label" htmlFor="offer-duration">
                  Duration *
                </label>
                <select
                  id="offer-duration"
                  className="select"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                >
                  {DURATIONS.map((dur) => (
                    <option key={dur} value={dur}>
                      {dur} minutes
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="offer-credits">
                  Credit Cost (1–5) *
                </label>
                <input
                  id="offer-credits"
                  type="number"
                  min={1}
                  max={5}
                  step={1}
                  className="input"
                  value={credits}
                  onChange={(e) => setCredits(e.target.value)}
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="offer-description">
                Session Summary (optional)
              </label>
              <textarea
                id="offer-description"
                rows={2}
                className="textarea"
                placeholder="What learners will build or practice..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="slot-builder-box">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <label className="field-label" htmlFor="slot-datetime-input">
                  Future Time Slots ({pendingSlots.length} added) *
                </label>
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <input
                  id="slot-datetime-input"
                  type="datetime-local"
                  className="input"
                  style={{ flex: "1 1 190px", minWidth: 0 }}
                  value={slotInput}
                  onChange={(e) => setSlotInput(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleAddFromPicker}
                >
                  <Plus size={14} />
                  Add
                </button>
              </div>

              <div className="preset-row">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ border: "1px solid var(--border)" }}
                  onClick={() => handleQuickPreset(45)}
                >
                  +45 mins
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ border: "1px solid var(--border)" }}
                  onClick={() => handleQuickPreset(4 * 60)}
                >
                  +4 hours
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ border: "1px solid var(--border)" }}
                  onClick={() => handleQuickPreset(24 * 60)}
                >
                  +1 day
                </button>
              </div>

              {pendingSlots.length > 0 && (
                <div className="slot-chips">
                  {pendingSlots.map((iso) => (
                    <div key={iso} className="slot-chip">
                      <span>{formatSlotRange(iso, Number(durationMinutes))}</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: "2px 6px", color: "var(--danger)" }}
                        aria-label="Remove slot"
                        onClick={() =>
                          setPendingSlots((prev) => prev.filter((s) => s !== iso))
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary">
              <Plus size={15} />
              Publish Skill Offer
            </button>
          </form>
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <section className="card card-pad">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "14px",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 700 }}>
                  Incoming Bookings (Sorted by Start Time)
                </h2>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontSize: "12.5px",
                    color: "var(--text-muted)",
                  }}
                >
                  Credits move to your wallet only after you mark a session
                  Completed (allowed at or after start time).
                </p>
              </div>
              <span className="badge badge-neutral tabular">
                {mentorBookings.length} booking
                {mentorBookings.length === 1 ? "" : "s"}
              </span>
            </div>

            {mentorBookings.length === 0 ? (
              <div
                style={{
                  padding: "24px",
                  borderRadius: "10px",
                  border: "1px dashed var(--border-strong)",
                  textAlign: "center",
                  color: "var(--text-secondary)",
                  fontSize: "13px",
                }}
              >
                No learners have booked your offers yet. Switch to another
                student profile and book one of your offers to test Mentor
                Completion.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {mentorBookings.map((booking) => {
                  const learner = getMemberById(state, booking.learnerId);
                  const hasStarted = nowMs >= Date.parse(booking.startTime);

                  const statusClass =
                    booking.status === "Booked"
                      ? "badge-primary"
                      : booking.status === "Completed"
                      ? "badge-success"
                      : "badge-danger";

                  return (
                    <div
                      key={booking.id}
                      style={{
                        border: "1px solid var(--border)",
                        borderRadius: "10px",
                        padding: "13px 15px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "14px",
                        flexWrap: "wrap",
                        background:
                          booking.status === "Booked" && hasStarted
                            ? "var(--card-highlight-bg)"
                            : "var(--surface)",
                      }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
                          <span className="mono badge badge-neutral">
                            {booking.id}
                          </span>
                          <span className={`badge ${statusClass}`}>
                            {booking.status}
                          </span>
                          <span className="credit-pill" style={{ padding: "2px 8px", fontSize: "11.5px" }}>
                            <Coins size={11} />
                            {booking.credits} cr
                          </span>
                        </div>

                        <div style={{ fontWeight: 700, fontSize: "14.5px" }}>
                          {booking.skillTitle}
                        </div>

                        <div className="session-meta-row">
                          <span>
                            <User size={12} style={{ verticalAlign: "-1px", marginRight: "4px" }} />
                            Learner: <strong>{learner?.name}</strong>
                          </span>
                          <span>
                            <Calendar size={12} style={{ verticalAlign: "-1px", marginRight: "4px" }} />
                            {formatSlotRange(
                              booking.startTime,
                              booking.durationMinutes
                            )}
                          </span>
                          <span>
                            <Clock size={12} style={{ verticalAlign: "-1px", marginRight: "4px" }} />
                            {formatRelativeTime(booking.startTime, nowMs)}
                          </span>
                        </div>
                      </div>

                      <div>
                        {booking.status === "Booked" && (
                          <button
                            type="button"
                            className={`btn btn-sm ${
                              hasStarted ? "btn-success" : "btn-secondary"
                            }`}
                            onClick={() => onCompleteSession(booking.id)}
                          >
                            <CheckCircle2 size={14} />
                            Mark Completed
                          </button>
                        )}

                        {booking.status === "Completed" && (
                          <span className="badge badge-success" style={{ padding: "5px 10px" }}>
                            Paid (+{booking.credits} cr)
                          </span>
                        )}

                        {booking.status === "Cancelled" && (
                          <span className="badge badge-neutral">
                            Cancelled (No payout)
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card card-pad">
            <div style={{ marginBottom: "12px" }}>
              <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 700 }}>
                Your Published Offers ({mentorOffers.length})
              </h2>
            </div>

            {mentorOffers.length === 0 ? (
              <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                You haven&apos;t published any skill offers yet. Use the form on
                the left to create one.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {mentorOffers.map((offer) => {
                  const openCount = getOpenSlots(offer, nowMs).length;
                  const { average, count } = computeOfferRating(offer);
                  return (
                    <div
                      key={offer.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        padding: "10px 12px",
                        border: "1px solid var(--border)",
                        borderRadius: "9px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: "13.5px" }}>
                          {offer.title}
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                          {offer.category} · {offer.level} ·{" "}
                          {offer.durationMinutes} min · {offer.credits} cr
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span className="rating-inline" style={{ fontSize: "12.5px" }}>
                          <Star
                            size={13}
                            className={average !== null ? "star-filled" : ""}
                            color={average !== null ? "#f59e0b" : "var(--text-muted)"}
                          />
                          {average !== null ? `${average.toFixed(1)} (${count})` : "New"}
                        </span>
                        <span
                          className={`badge ${
                            openCount === 0 ? "badge-danger" : "badge-success"
                          }`}
                        >
                          {openCount === 0
                            ? "Fully Booked"
                            : `${openCount} open slot${openCount === 1 ? "" : "s"}`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
