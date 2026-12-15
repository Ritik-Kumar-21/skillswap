import {
  CATEGORIES,
  DURATIONS,
  LEVELS,
  MAX_ACTIVE_BOOKINGS,
  STARTING_CREDITS,
  STORAGE_KEY,
  TWO_HOURS_MS,
} from "../config.js";
import { createInitialState } from "../data/seedData.js";

function fail(code, error, state) {
  return { ok: false, code, error, state };
}

export function getMemberById(state, memberId) {
  return state.members.find((m) => m.id === memberId) || null;
}

export function getOfferById(state, offerId) {
  return state.offers.find((o) => o.id === offerId) || null;
}

export function computeOfferRating(offer) {
  const ratings = Array.isArray(offer?.ratings) ? offer.ratings : [];
  if (ratings.length === 0) {
    return { average: null, count: 0 };
  }
  const sum = ratings.reduce((acc, r) => acc + r, 0);
  return {
    average: Math.round((sum / ratings.length) * 10) / 10,
    count: ratings.length,
  };
}

export function getOpenSlots(offer, nowMs = Date.now()) {
  if (!offer || !Array.isArray(offer.slots)) return [];
  return offer.slots.filter(
    (slot) => !slot.bookedByBookingId && Date.parse(slot.startTime) > nowMs
  );
}

export function isOfferFullyBooked(offer, nowMs = Date.now()) {
  return getOpenSlots(offer, nowMs).length === 0;
}

function parseSeqId(id) {
  const match = /-(\d+)$/.exec(String(id || ""));
  return match ? Number(match[1]) : 0;
}

export function getMemberTransactions(state, memberId) {
  return state.transactions
    .filter((tx) => tx.memberId === memberId)
    .slice()
    .sort((a, b) => {
      const timeDiff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
      if (timeDiff !== 0) return timeDiff;
      return parseSeqId(b.id) - parseSeqId(a.id);
    });
}

export function getMemberWalletSummary(state, memberId) {
  const member = getMemberById(state, memberId);
  const startingCredits = member?.startingCredits ?? STARTING_CREDITS;
  const memberTxs = state.transactions.filter((tx) => tx.memberId === memberId);

  let netLedgerSum = 0;
  let totalSpent = 0;
  let totalRefunded = 0;
  let totalEarned = 0;

  for (const tx of memberTxs) {
    netLedgerSum += tx.amount;
    if (tx.type === "booking") {
      totalSpent += Math.abs(tx.amount);
    } else if (tx.type === "refund") {
      totalRefunded += tx.amount;
    } else if (tx.type === "earning") {
      totalEarned += tx.amount;
    }
  }

  const balance = startingCredits + netLedgerSum;
  return {
    startingCredits,
    balance,
    netLedgerSum,
    totalSpent,
    totalRefunded,
    totalEarned,
    transactionCount: memberTxs.length,
    reconciled: balance === startingCredits + netLedgerSum,
  };
}

export function verifyLedgerIntegrity(state) {
  const issues = [];
  for (const member of state.members) {
    const summary = getMemberWalletSummary(state, member.id);
    if (!summary.reconciled) {
      issues.push(`Ledger mismatch for ${member.name}`);
    }
    if (summary.balance < 0) {
      issues.push(`Negative balance for ${member.name}: ${summary.balance}`);
    }
  }

  const seenTxIds = new Set();
  for (const tx of state.transactions) {
    if (seenTxIds.has(tx.id)) {
      issues.push(`Duplicate transaction ID: ${tx.id}`);
    }
    seenTxIds.add(tx.id);
  }

  return { valid: issues.length === 0, issues };
}

export function getActiveLearnerBookings(state, learnerId) {
  return state.bookings.filter(
    (b) => b.learnerId === learnerId && b.status === "Booked"
  );
}

export function getLearnerBookings(state, learnerId) {
  const rank = { Booked: 0, Completed: 1, Cancelled: 2 };
  return state.bookings
    .filter((b) => b.learnerId === learnerId)
    .slice()
    .sort((a, b) => {
      if (rank[a.status] !== rank[b.status]) {
        return rank[a.status] - rank[b.status];
      }
      if (a.status === "Booked") {
        return Date.parse(a.startTime) - Date.parse(b.startTime);
      }
      return Date.parse(b.startTime) - Date.parse(a.startTime);
    });
}

export function getMentorBookings(state, mentorId) {
  return state.bookings
    .filter((b) => b.mentorId === mentorId)
    .slice()
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
}

export function getMentorCompletedCount(state, mentorId) {
  return state.bookings.filter(
    (b) => b.mentorId === mentorId && b.status === "Completed"
  ).length;
}

export function filterAndSortOffers(
  state,
  { search = "", category = "All", level = "All", sortBy = "recommended" } = {},
  nowMs = Date.now()
) {
  const q = search.trim().toLowerCase();
  const mentorMap = new Map(state.members.map((m) => [m.id, m]));

  const filtered = state.offers.filter((offer) => {
    const mentor = mentorMap.get(offer.mentorId);
    if (q) {
      const titleMatch = offer.title.toLowerCase().includes(q);
      const mentorMatch = mentor?.name.toLowerCase().includes(q) || false;
      if (!titleMatch && !mentorMatch) return false;
    }
    if (category !== "All" && offer.category !== category) {
      return false;
    }
    if (level !== "All" && offer.level !== level) {
      return false;
    }
    return true;
  });

  return filtered.slice().sort((a, b) => {
    const aRating = computeOfferRating(a).average;
    const bRating = computeOfferRating(b).average;

    if (sortBy === "credits-asc") {
      if (a.credits !== b.credits) return a.credits - b.credits;
      return (bRating ?? 0) - (aRating ?? 0);
    }
    if (sortBy === "credits-desc") {
      if (b.credits !== a.credits) return b.credits - a.credits;
      return (bRating ?? 0) - (aRating ?? 0);
    }
    if (sortBy === "rating-desc") {
      const diff = (bRating ?? -1) - (aRating ?? -1);
      if (diff !== 0) return diff;
      const countDiff = computeOfferRating(b).count - computeOfferRating(a).count;
      if (countDiff !== 0) return countDiff;
      return a.credits - b.credits;
    }
    // Default "recommended": open offers first, then highest rating, then newest
    const aClosed = isOfferFullyBooked(a, nowMs) ? 1 : 0;
    const bClosed = isOfferFullyBooked(b, nowMs) ? 1 : 0;
    if (aClosed !== bClosed) return aClosed - bClosed;
    const rDiff = (bRating ?? 0) - (aRating ?? 0);
    if (rDiff !== 0) return rDiff;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}

export function getRecommendedOffers(state, memberId, nowMs = Date.now()) {
  const bookedOfferIds = new Set(
    state.bookings.filter((b) => b.learnerId === memberId).map((b) => b.offerId)
  );
  const preferredCategories = new Set(
    state.bookings
      .filter((b) => b.learnerId === memberId)
      .map((b) => getOfferById(state, b.offerId)?.category)
      .filter(Boolean)
  );
  if (preferredCategories.size === 0) return [];

  return state.offers
    .filter(
      (offer) =>
        offer.mentorId !== memberId &&
        !bookedOfferIds.has(offer.id) &&
        preferredCategories.has(offer.category) &&
        !isOfferFullyBooked(offer, nowMs)
    )
    .slice(0, 3);
}

export function switchMember(state, memberId) {
  if (!getMemberById(state, memberId)) {
    return fail("INVALID_MEMBER", "Selected member does not exist.", state);
  }
  return {
    ok: true,
    state: {
      ...state,
      activeMemberId: memberId,
    },
  };
}

export function bookSession(state, { learnerId, offerId, slotId }, nowMs = Date.now()) {
  const learner = getMemberById(state, learnerId);
  if (!learner) {
    return fail("INVALID_MEMBER", "Learner account not found.", state);
  }

  const offer = getOfferById(state, offerId);
  if (!offer) {
    return fail("INVALID_OFFER", "Skill offer not found.", state);
  }

  // Rule 6: Cannot book own offer
  if (offer.mentorId === learnerId) {
    return fail(
      "OWN_OFFER",
      "You cannot book your own skill offer. Switch to another member to book.",
      state
    );
  }

  const slot = offer.slots.find((s) => s.id === slotId);
  if (!slot) {
    return fail("INVALID_SLOT", "Selected time slot does not exist.", state);
  }

  // Rule 2: Slot already occupied
  const hasActiveSlotBooking = state.bookings.some(
    (b) => b.slotId === slot.id && b.status === "Booked"
  );
  if (slot.bookedByBookingId || hasActiveSlotBooking) {
    return fail(
      "SLOT_OCCUPIED",
      "Slot unavailable: this time slot has already been booked by another learner.",
      state
    );
  }

  // Rule 3: Slot is in the past
  const startMs = Date.parse(slot.startTime);
  if (Number.isNaN(startMs) || startMs <= nowMs) {
    return fail(
      "SLOT_IN_PAST",
      "Slot unavailable: you cannot book a time slot in the past.",
      state
    );
  }

  // Rule 1: Insufficient credits
  const wallet = getMemberWalletSummary(state, learnerId);
  if (wallet.balance < offer.credits) {
    return fail(
      "INSUFFICIENT_CREDITS",
      `Not enough credits: this session costs ${offer.credits} credit${offer.credits === 1 ? "" : "s"}, and your current balance is ${wallet.balance}.`,
      state
    );
  }

  // Rule 4: Maximum 3 active bookings
  const activeBookings = getActiveLearnerBookings(state, learnerId);
  if (activeBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return fail(
      "MAX_BOOKINGS_REACHED",
      `Booking limit reached: you already have ${MAX_ACTIVE_BOOKINGS} active bookings. Complete or cancel one before booking another.`,
      state
    );
  }

  // Rule 5: Overlapping session check
  const endMs = startMs + offer.durationMinutes * 60 * 1000;
  const overlapping = activeBookings.find((b) => {
    const bStart = Date.parse(b.startTime);
    const bEnd = Date.parse(b.endTime);
    return startMs < bEnd && endMs > bStart;
  });
  if (overlapping) {
    return fail(
      "OVERLAPPING_SESSION",
      `Schedule overlap: this slot clashes with your existing booking ${overlapping.id} (${overlapping.skillTitle}).`,
      state
    );
  }

  const nextBookingNumber = state.counters.booking + 1;
  const nextTxNumber = state.counters.transaction + 1;
  const bookingId = `BK-${nextBookingNumber}`;
  const txId = `TXN-${nextTxNumber}`;
  const nowIso = new Date(nowMs).toISOString();
  const mentor = getMemberById(state, offer.mentorId);

  const newBooking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    learnerId,
    mentorId: offer.mentorId,
    skillTitle: offer.title,
    durationMinutes: offer.durationMinutes,
    credits: offer.credits,
    startTime: slot.startTime,
    endTime: new Date(endMs).toISOString(),
    status: "Booked",
    createdAt: nowIso,
    completedAt: null,
    cancelledAt: null,
    refundAmount: null,
    rating: null,
    ratedAt: null,
  };

  const newTransaction = {
    id: txId,
    memberId: learnerId,
    type: "booking",
    amount: -offer.credits,
    bookingId,
    skillTitle: offer.title,
    note: `Booked session with ${mentor?.name || "Mentor"}`,
    createdAt: nowIso,
  };

  const nextOffers = state.offers.map((o) => {
    if (o.id !== offer.id) return o;
    return {
      ...o,
      slots: o.slots.map((s) =>
        s.id === slot.id ? { ...s, bookedByBookingId: bookingId } : s
      ),
    };
  });

  const nextState = {
    ...state,
    counters: {
      ...state.counters,
      booking: nextBookingNumber,
      transaction: nextTxNumber,
    },
    offers: nextOffers,
    bookings: [...state.bookings, newBooking],
    transactions: [...state.transactions, newTransaction],
  };

  return {
    ok: true,
    state: nextState,
    booking: newBooking,
    transaction: newTransaction,
    message: `Booking confirmed (${bookingId}). ${offer.credits} credit${offer.credits === 1 ? "" : "s"} deducted.`,
  };
}

export function previewCancellationRefund(booking, nowMs = Date.now()) {
  const msBeforeStart = Date.parse(booking.startTime) - nowMs;
  const isFullRefund = msBeforeStart >= TWO_HOURS_MS;
  const refundAmount = isFullRefund
    ? booking.credits
    : Math.floor(booking.credits * 0.5);
  return {
    isFullRefund,
    refundAmount,
    msBeforeStart,
    ruleLabel: isFullRefund
      ? "100% refund (>= 2 hours before start)"
      : "50% rounded down (< 2 hours before start)",
  };
}

export function cancelBooking(state, { memberId, bookingId }, nowMs = Date.now()) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return fail("INVALID_BOOKING", "Booking record not found.", state);
  }
  if (booking.learnerId !== memberId) {
    return fail("UNAUTHORIZED", "Only the learner can cancel this booking.", state);
  }
  if (booking.status === "Completed") {
    return fail(
      "CANNOT_CANCEL_COMPLETED",
      "Completed sessions cannot be cancelled.",
      state
    );
  }
  if (booking.status === "Cancelled") {
    return fail(
      "ALREADY_CANCELLED",
      "This session has already been cancelled.",
      state
    );
  }
  const existingRefund = state.transactions.some(
    (t) => t.bookingId === booking.id && t.type === "refund"
  );
  if (existingRefund) {
    return fail(
      "DUPLICATE_REFUND",
      "A refund has already been issued for this booking.",
      state
    );
  }

  const { isFullRefund, refundAmount } = previewCancellationRefund(booking, nowMs);
  const nextTxNumber = state.counters.transaction + 1;
  const txId = `TXN-${nextTxNumber}`;
  const nowIso = new Date(nowMs).toISOString();

  const refundTx = {
    id: txId,
    memberId,
    type: "refund",
    amount: refundAmount,
    bookingId: booking.id,
    skillTitle: booking.skillTitle,
    note: isFullRefund
      ? `Full refund (>= 2h notice) for ${booking.id}`
      : `Late cancellation 50% rounded down (< 2h notice) for ${booking.id}`,
    createdAt: nowIso,
  };

  const nextBookings = state.bookings.map((b) =>
    b.id === bookingId
      ? {
          ...b,
          status: "Cancelled",
          cancelledAt: nowIso,
          refundAmount,
        }
      : b
  );

  // Reopen the cancelled slot so other learners can book it again
  const nextOffers = state.offers.map((o) => {
    if (o.id !== booking.offerId) return o;
    return {
      ...o,
      slots: o.slots.map((s) =>
        s.id === booking.slotId && s.bookedByBookingId === booking.id
          ? { ...s, bookedByBookingId: null }
          : s
      ),
    };
  });

  const nextState = {
    ...state,
    counters: {
      ...state.counters,
      transaction: nextTxNumber,
    },
    offers: nextOffers,
    bookings: nextBookings,
    transactions: [...state.transactions, refundTx],
  };

  return {
    ok: true,
    state: nextState,
    refundAmount,
    isFullRefund,
    transaction: refundTx,
    message: `Booking ${booking.id} cancelled. Refunded ${refundAmount} credit${refundAmount === 1 ? "" : "s"} (${isFullRefund ? "100% policy" : "50% late policy"}) and reopened the time slot.`,
  };
}

export function completeSession(state, { mentorId, bookingId }, nowMs = Date.now()) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return fail("INVALID_BOOKING", "Booking not found.", state);
  }
  if (booking.mentorId !== mentorId) {
    return fail(
      "UNAUTHORIZED",
      "Only the assigned mentor can complete this session.",
      state
    );
  }
  if (booking.status === "Cancelled") {
    return fail(
      "CANNOT_COMPLETE_CANCELLED",
      "Cancelled sessions cannot be marked as completed.",
      state
    );
  }
  if (booking.status === "Completed") {
    return fail(
      "ALREADY_COMPLETED",
      "This session is already completed. Duplicate payouts are blocked.",
      state
    );
  }

  const existingEarning = state.transactions.some(
    (t) => t.bookingId === booking.id && t.type === "earning"
  );
  if (existingEarning) {
    return fail(
      "DUPLICATE_PAYOUT",
      "Credits for this booking have already been paid out.",
      state
    );
  }

  const startMs = Date.parse(booking.startTime);
  if (nowMs < startMs) {
    return fail(
      "SESSION_NOT_STARTED",
      "Cannot complete this session before its scheduled start time.",
      state
    );
  }

  const nextTxNumber = state.counters.transaction + 1;
  const txId = `TXN-${nextTxNumber}`;
  const nowIso = new Date(nowMs).toISOString();
  const learner = getMemberById(state, booking.learnerId);

  const earningTx = {
    id: txId,
    memberId: mentorId,
    type: "earning",
    amount: booking.credits,
    bookingId: booking.id,
    skillTitle: booking.skillTitle,
    note: `Earned for teaching ${learner?.name || "Learner"} (${booking.id})`,
    createdAt: nowIso,
  };

  const nextBookings = state.bookings.map((b) =>
    b.id === bookingId
      ? {
          ...b,
          status: "Completed",
          completedAt: nowIso,
        }
      : b
  );

  const nextState = {
    ...state,
    counters: {
      ...state.counters,
      transaction: nextTxNumber,
    },
    bookings: nextBookings,
    transactions: [...state.transactions, earningTx],
  };

  return {
    ok: true,
    state: nextState,
    transaction: earningTx,
    message: `Session ${booking.id} completed! +${booking.credits} credit${booking.credits === 1 ? "" : "s"} credited to your wallet.`,
  };
}

export function rateBooking(state, { learnerId, bookingId, rating }, nowMs = Date.now()) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return fail("INVALID_BOOKING", "Booking not found.", state);
  }
  if (booking.learnerId !== learnerId) {
    return fail("UNAUTHORIZED", "Only the learner can rate this session.", state);
  }
  if (booking.status !== "Completed") {
    return fail(
      "NOT_COMPLETED",
      "You can only rate a session after the mentor marks it Completed.",
      state
    );
  }
  if (booking.rating !== null && booking.rating !== undefined) {
    return fail(
      "ALREADY_RATED",
      `Duplicate rating blocked: you already rated this session ${booking.rating}/5.`,
      state
    );
  }

  const numericRating = Number(rating);
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    return fail(
      "INVALID_RATING",
      "Rating must be an integer between 1 and 5.",
      state
    );
  }

  const nowIso = new Date(nowMs).toISOString();

  const nextBookings = state.bookings.map((b) =>
    b.id === bookingId
      ? {
          ...b,
          rating: numericRating,
          ratedAt: nowIso,
        }
      : b
  );

  const nextOffers = state.offers.map((o) =>
    o.id === booking.offerId
      ? {
          ...o,
          ratings: [...o.ratings, numericRating],
        }
      : o
  );

  const nextState = {
    ...state,
    bookings: nextBookings,
    offers: nextOffers,
  };

  return {
    ok: true,
    state: nextState,
    rating: numericRating,
    message: `Submitted ${numericRating}/5 rating for "${booking.skillTitle}". Average rating updated.`,
  };
}

export function createOffer(
  state,
  {
    mentorId,
    title,
    category,
    level,
    durationMinutes,
    credits,
    description = "",
    slots = [],
  },
  nowMs = Date.now()
) {
  const mentor = getMemberById(state, mentorId);
  if (!mentor) {
    return fail("INVALID_MEMBER", "Mentor account not found.", state);
  }

  const cleanTitle = typeof title === "string" ? title.trim() : "";
  if (cleanTitle.length < 3) {
    return fail(
      "INVALID_TITLE",
      "Skill title must be at least 3 characters long.",
      state
    );
  }
  if (!CATEGORIES.includes(category)) {
    return fail("INVALID_CATEGORY", "Please choose a valid skill category.", state);
  }
  if (!LEVELS.includes(level)) {
    return fail(
      "INVALID_LEVEL",
      "Level must be Beginner, Intermediate, or Advanced.",
      state
    );
  }

  const duration = Number(durationMinutes);
  if (!DURATIONS.includes(duration)) {
    return fail("INVALID_DURATION", "Duration must be 30 or 60 minutes.", state);
  }

  const creditCost = Number(credits);
  if (!Number.isInteger(creditCost) || creditCost < 1 || creditCost > 5) {
    return fail(
      "INVALID_CREDITS",
      "Credit cost must be a whole number between 1 and 5.",
      state
    );
  }

  if (!Array.isArray(slots) || slots.length === 0) {
    return fail(
      "NO_SLOTS",
      "At least one future time slot is required to publish an offer.",
      state
    );
  }

  const parsedSlots = [];
  for (const rawSlot of slots) {
    const startIso = typeof rawSlot === "string" ? rawSlot : rawSlot?.startTime;
    const ms = Date.parse(startIso);
    if (!startIso || Number.isNaN(ms)) {
      return fail("INVALID_SLOT_TIME", "One or more time slots have an invalid date.", state);
    }
    if (ms <= nowMs) {
      return fail(
        "PAST_SLOT",
        "All offer time slots must be strictly in the future.",
        state
      );
    }
    const endMs = ms + duration * 60 * 1000;
    const overlapsExisting = parsedSlots.some((existing) => {
      return ms < existing.endMs && endMs > existing.startMs;
    });
    if (overlapsExisting) {
      return fail(
        "OVERLAPPING_OFFER_SLOTS",
        "Time slots within the same offer cannot overlap each other.",
        state
      );
    }
    parsedSlots.push({
      startMs: ms,
      endMs,
      startTime: new Date(ms).toISOString(),
    });
  }

  parsedSlots.sort((a, b) => a.startMs - b.startMs);

  const nextOfferNum = state.counters.offer + 1;
  let slotCounter = state.counters.slot;
  const offerId = `offer-${nextOfferNum}`;

  const createdSlots = parsedSlots.map((ps) => {
    slotCounter += 1;
    return {
      id: `slot-${slotCounter}`,
      startTime: ps.startTime,
      bookedByBookingId: null,
    };
  });

  const cleanDesc = typeof description === "string" ? description.trim() : "";
  const newOffer = {
    id: offerId,
    mentorId,
    title: cleanTitle,
    category,
    level,
    durationMinutes: duration,
    credits: creditCost,
    description:
      cleanDesc || `Peer mentoring session on ${cleanTitle} (${duration} min).`,
    ratings: [],
    slots: createdSlots,
    createdAt: new Date(nowMs).toISOString(),
  };

  const nextState = {
    ...state,
    counters: {
      ...state.counters,
      offer: nextOfferNum,
      slot: slotCounter,
    },
    offers: [newOffer, ...state.offers],
  };

  return {
    ok: true,
    state: nextState,
    offer: newOffer,
    message: `Published "${cleanTitle}" with ${createdSlots.length} future slot${createdSlots.length === 1 ? "" : "s"}.`,
  };
}

function isValidStateShape(candidate) {
  return (
    candidate &&
    typeof candidate === "object" &&
    candidate.version === 1 &&
    Array.isArray(candidate.members) &&
    candidate.members.length >= 5 &&
    Array.isArray(candidate.offers) &&
    Array.isArray(candidate.bookings) &&
    Array.isArray(candidate.transactions) &&
    candidate.counters &&
    typeof candidate.activeMemberId === "string"
  );
}

export function loadState(storage = globalThis.localStorage, nowMs = Date.now()) {
  if (!storage) {
    return createInitialState(nowMs);
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialState(nowMs);
      storage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw);
    if (!isValidStateShape(parsed)) {
      const fresh = createInitialState(nowMs);
      storage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    if (!parsed.members.some((m) => m.id === parsed.activeMemberId)) {
      return { ...parsed, activeMemberId: parsed.members[0].id };
    }
    return parsed;
  } catch {
    const fresh = createInitialState(nowMs);
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage quota errors
    }
    return fresh;
  }
}

export function saveState(state, storage = globalThis.localStorage) {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetDemoState(storage = globalThis.localStorage, nowMs = Date.now()) {
  const fresh = createInitialState(nowMs);
  saveState(fresh, storage);
  return fresh;
}
