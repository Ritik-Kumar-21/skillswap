import React, { useMemo, useState } from "react";
import {
  Clock,
  Coins,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { CATEGORIES, LEVELS } from "../config.js";
import {
  computeOfferRating,
  filterAndSortOffers,
  getMemberById,
  getOpenSlots,
  getRecommendedOffers,
  isOfferFullyBooked,
} from "../engine/skillSwapEngine.js";
import BookingModal from "./BookingModal.jsx";
import MemberAvatar from "./MemberAvatar.jsx";

export default function MarketplaceView({
  state,
  activeMember,
  nowMs,
  onBookSlot,
  onNavigate,
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [level, setLevel] = useState("All");
  const [sortBy, setSortBy] = useState("recommended");
  const [selectedOfferId, setSelectedOfferId] = useState(null);

  const filteredOffers = useMemo(
    () =>
      filterAndSortOffers(
        state,
        { search, category, level, sortBy },
        nowMs
      ),
    [state, search, category, level, sortBy, nowMs]
  );

  const recommendedOffers = useMemo(
    () =>
      activeMember ? getRecommendedOffers(state, activeMember.id, nowMs) : [],
    [state, activeMember, nowMs]
  );

  const selectedOffer = selectedOfferId
    ? state.offers.find((o) => o.id === selectedOfferId) || null
    : null;

  const hasActiveFilters =
    search.trim() !== "" ||
    category !== "All" ||
    level !== "All" ||
    sortBy !== "recommended";

  const clearFilters = () => {
    setSearch("");
    setCategory("All");
    setLevel("All");
    setSortBy("recommended");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div className="section-header">
        <div>
          <h1 className="section-title">Skill Marketplace</h1>
          <p className="section-subtitle">
            Explore {state.offers.length} peer skill offers. Search, filter, and
            book an open 1-on-1 slot using your time credits.
          </p>
        </div>
        <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
          Showing <strong className="tabular">{filteredOffers.length}</strong> of{" "}
          <strong className="tabular">{state.offers.length}</strong> offers
        </div>
      </div>

      {recommendedOffers.length > 0 && (
        <div className="recommended-strip">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12.5px",
              fontWeight: 700,
              color: "var(--primary-hover)",
            }}
          >
            <Sparkles size={14} />
            Recommended for {activeMember?.name} (based on your profile &amp; bookings)
          </div>
          <div className="recommended-list">
            {recommendedOffers.map((offer) => {
              const mentor = getMemberById(state, offer.mentorId);
              return (
                <div key={offer.id} className="recommended-mini">
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: "13px",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {offer.title}
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                      {mentor?.name} · {offer.credits} cr
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setSelectedOfferId(offer.id)}
                  >
                    Book
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="filter-bar">
        <div className="field-group search-field">
          <label className="field-label" htmlFor="marketplace-search">
            Search Skill or Mentor
          </label>
          <div className="search-input-wrap">
            <Search size={15} className="search-icon" />
            <input
              id="marketplace-search"
              type="text"
              className="input"
              placeholder="e.g. React, Figma, Kabir, Spanish..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="filter-category">
            Category
          </label>
          <select
            id="filter-category"
            className="select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="filter-level">
            Level
          </label>
          <select
            id="filter-level"
            className="select"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          >
            <option value="All">All Levels</option>
            {LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="sort-offers">
            Sort By
          </label>
          <select
            id="sort-offers"
            className="select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="recommended">Recommended</option>
            <option value="credits-asc">Credit Cost: Low to High</option>
            <option value="credits-desc">Credit Cost: High to Low</option>
            <option value="rating-desc">Rating: Highest First</option>
          </select>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={clearFilters}
          disabled={!hasActiveFilters}
          title="Reset search and filters"
        >
          <RotateCcw size={14} />
          Reset
        </button>
      </div>

      {filteredOffers.length === 0 ? (
        <div className="empty-state">
          <Search size={28} color="var(--text-muted)" />
          <div style={{ fontWeight: 700, fontSize: "15px", color: "var(--text)" }}>
            No matching skill offers found
          </div>
          <div style={{ fontSize: "13px", maxWidth: "42ch" }}>
            Try adjusting your search term or clearing the category and level
            filters.
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={clearFilters}
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="offers-grid">
          {filteredOffers.map((offer) => {
            const mentor = getMemberById(state, offer.mentorId);
            const openSlots = getOpenSlots(offer, nowMs);
            const fullyBooked = isOfferFullyBooked(offer, nowMs);
            const isOwnOffer = activeMember
              ? offer.mentorId === activeMember.id
              : false;
            const { average, count } = computeOfferRating(offer);

            return (
              <article
                key={offer.id}
                className={`offer-card ${fullyBooked ? "fully-booked" : ""}`}
              >
                <div>
                  <div className="offer-top-meta">
                    <div className="offer-badges">
                      <span className="badge badge-neutral">{offer.category}</span>
                      <span
                        className={`badge ${
                          offer.level === "Beginner"
                            ? "badge-success"
                            : offer.level === "Intermediate"
                            ? "badge-primary"
                            : "badge-warning"
                        }`}
                      >
                        {offer.level}
                      </span>
                      {isOwnOffer && (
                        <span className="badge badge-warning">Your Offer</span>
                      )}
                    </div>
                    <span className="credit-pill">
                      <Coins size={13} />
                      {offer.credits} cr
                    </span>
                  </div>

                  <h3 className="offer-title">{offer.title}</h3>
                  <p className="offer-desc">{offer.description}</p>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div className="offer-stats-row">
                    <span className="offer-stat-item">
                      <Clock size={13} />
                      {offer.durationMinutes} min
                    </span>
                    <span className="offer-stat-item rating-inline">
                      <Star
                        size={13}
                        className={average !== null ? "star-filled" : ""}
                        color={average !== null ? "#f59e0b" : "var(--text-muted)"}
                      />
                      {average !== null ? (
                        <span className="tabular">
                          {average.toFixed(1)}{" "}
                          <span
                            style={{
                              fontWeight: 400,
                              color: "var(--text-muted)",
                            }}
                          >
                            ({count})
                          </span>
                        </span>
                      ) : (
                        <span style={{ fontWeight: 500, color: "var(--text-muted)" }}>
                          New
                        </span>
                      )}
                    </span>
                    <span className="offer-stat-item">
                      <Users size={13} />
                      {fullyBooked ? (
                        <span style={{ color: "var(--danger)", fontWeight: 600 }}>
                          Fully Booked
                        </span>
                      ) : (
                        <span className="tabular">
                          {openSlots.length} open slot
                          {openSlots.length === 1 ? "" : "s"}
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="offer-mentor-row">
                    <div className="offer-mentor-info">
                      <MemberAvatar member={mentor} size="sm" />
                      <div style={{ minWidth: 0 }}>
                        <div className="offer-mentor-name">{mentor?.name}</div>
                        <div
                          style={{
                            fontSize: "11.5px",
                            color: "var(--text-muted)",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {mentor?.role}
                        </div>
                      </div>
                    </div>

                    {fullyBooked ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled
                      >
                        Fully Booked
                      </button>
                    ) : isOwnOffer ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSelectedOfferId(offer.id)}
                      >
                        Your Offer
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setSelectedOfferId(offer.id)}
                      >
                        Book Slot
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedOffer && (
        <BookingModal
          state={state}
          offer={selectedOffer}
          activeMember={activeMember}
          nowMs={nowMs}
          onClose={() => setSelectedOfferId(null)}
          onConfirmBooking={onBookSlot}
          onSelectStudent={(memberId) => onNavigate("select-student", memberId)}
          onGoToOnboarding={() => {
            setSelectedOfferId(null);
            onNavigate("onboarding");
          }}
          onGoToSessions={() => {
            setSelectedOfferId(null);
            onNavigate("sessions");
          }}
        />
      )}
    </div>
  );
}
