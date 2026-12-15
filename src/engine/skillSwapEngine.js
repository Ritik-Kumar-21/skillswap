import {
  CATEGORIES,
  DURATIONS,
  LEVELS,
  MAX_ACTIVE_BOOKINGS,
  SEMESTERS,
  STARTING_CREDITS,
  STORAGE_KEY,
  TWO_HOURS_MS,
} from "../config.js";
import { createInitialState, SEED_PROFILE_DEFAULTS } from "../data/seedData.js";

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

  // Independent credit total derived directly from bookings
  let expectedSpent = 0;
  let expectedRefunded = 0;
  let expectedEarned = 0;

  for (const b of state.bookings) {
    if (b.learnerId === memberId) {
      expectedSpent += b.credits;
      if (b.status === "Cancelled") {
        expectedRefunded += b.refundAmount ?? 0;
      }
    }
    if (b.mentorId === memberId && b.status === "Completed") {
      expectedEarned += b.credits;
    }
  }

  const balance = startingCredits + netLedgerSum;
  const expectedBalance =
    startingCredits - expectedSpent + expectedRefunded + expectedEarned;
  const reconciled =
    balance === expectedBalance &&
    totalSpent === expectedSpent &&
    totalRefunded === expectedRefunded &&
    totalEarned === expectedEarned;

  return {
    startingCredits,
    balance,
    expectedBalance,
    netLedgerSum,
    totalSpent,
    totalRefunded,
    totalEarned,
    transactionCount: memberTxs.length,
    reconciled,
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
  if (!memberId) return [];
  const member = getMemberById(state, memberId);
  const bookedOfferIds = new Set(
    state.bookings.filter((b) => b.learnerId === memberId).map((b) => b.offerId)
  );
  const preferredCategories = new Set(
    state.bookings
      .filter((b) => b.learnerId === memberId)
      .map((b) => getOfferById(state, b.offerId)?.category)
      .filter(Boolean)
  );
  const interests = Array.isArray(member?.skillsToLearn)
    ? member.skillsToLearn.map((s) => s.toLowerCase())
    : [];

  if (preferredCategories.size === 0 && interests.length === 0) return [];

  return state.offers
    .filter((offer) => {
      if (offer.mentorId === memberId) return false;
      if (bookedOfferIds.has(offer.id)) return false;
      if (isOfferFullyBooked(offer, nowMs)) return false;
      if (preferredCategories.has(offer.category)) return true;
      if (interests.length === 0) return false;
      const haystack = `${offer.title} ${offer.category} ${offer.description}`.toLowerCase();
      return interests.some((kw) => kw.length >= 2 && haystack.includes(kw));
    })
    .slice(0, 3);
}

export function switchMember(state, memberId) {
  if (!getMemberById(state, memberId)) {
    return fail("INVALID_MEMBER", "Selected student profile does not exist.", state);
  }
  return {
    ok: true,
    state: {
      ...state,
      isGuest: false,
      activeMemberId: memberId,
    },
  };
}

export function enterGuestMode(state) {
  return {
    ok: true,
    state: {
      ...state,
      isGuest: true,
      activeMemberId: null,
    },
  };
}

export function parseSkillTags(input) {
  const rawList = Array.isArray(input)
    ? input
    : typeof input === "string"
    ? input.split(",")
    : [];
  const seen = new Set();
  const clean = [];
  for (const item of rawList) {
    const trimmed = String(item || "").trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push(trimmed);
  }
  return clean;
}

function buildInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function validateAvatarUrl(rawUrl) {
  const trimmed = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!trimmed) return { ok: true, value: "" };
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("https://") ||
    lower.startsWith("http://") ||
    lower.startsWith("data:image/")
  ) {
    return { ok: true, value: trimmed };
  }
  return {
    ok: false,
    error: "Profile picture must be an http(s) image URL or uploaded image file.",
  };
}

export function createStudentProfile(
  state,
  {
    name,
    rollNumber,
    course,
    semester,
    avatarUrl = "",
    skillsToTeach = [],
    skillsToLearn = [],
    bio = "",
  }
) {
  const cleanName = typeof name === "string" ? name.trim() : "";
  if (cleanName.length < 2) {
    return fail("INVALID_NAME", "Full name must be at least 2 characters.", state);
  }

  const cleanRoll = typeof rollNumber === "string" ? rollNumber.trim() : "";
  if (cleanRoll.length < 2 || !/^[A-Za-z0-9\-_/]+$/.test(cleanRoll)) {
    return fail(
      "INVALID_ROLL_NUMBER",
      "Enter a valid college roll number (letters, numbers, -, _, /).",
      state
    );
  }

  const duplicateRoll = state.members.find(
    (m) => String(m.rollNumber || "").trim().toLowerCase() === cleanRoll.toLowerCase()
  );
  if (duplicateRoll) {
    return fail(
      "DUPLICATE_ROLL_NUMBER",
      `Roll number "${cleanRoll}" is already registered to ${duplicateRoll.name}.`,
      state
    );
  }

  const cleanCourse = typeof course === "string" ? course.trim() : "";
  if (cleanCourse.length < 2) {
    return fail("INVALID_COURSE", "Course / branch is required.", state);
  }

  const cleanSemester = typeof semester === "string" ? semester.trim() : "";
  if (!cleanSemester || !SEMESTERS.includes(cleanSemester)) {
    return fail("INVALID_SEMESTER", "Please select your current semester.", state);
  }

  const teachTags = parseSkillTags(skillsToTeach);
  if (teachTags.length === 0) {
    return fail(
      "NO_TEACH_SKILLS",
      "Add at least one skill you can teach peers.",
      state
    );
  }

  const learnTags = parseSkillTags(skillsToLearn);
  const avatarCheck = validateAvatarUrl(avatarUrl);
  if (!avatarCheck.ok) {
    return fail("INVALID_AVATAR", avatarCheck.error, state);
  }

  const nextMemberNum = Math.max(
    state.counters?.member || 0,
    state.members.length
  ) + 1;
  const newId = `m-student-${nextMemberNum}`;
  const cleanBio = typeof bio === "string" ? bio.trim() : "";

  const newStudent = {
    id: newId,
    name: cleanName,
    rollNumber: cleanRoll,
    course: cleanCourse,
    semester: cleanSemester,
    role: `${cleanCourse} · ${cleanSemester}`,
    initials: buildInitials(cleanName),
    avatarUrl: avatarCheck.value,
    skillsToTeach: teachTags,
    skillsToLearn: learnTags,
    startingCredits: STARTING_CREDITS,
    bio:
      cleanBio ||
      `${cleanCourse} (${cleanSemester}) student exchanging peer skills on SkillSwap.`,
  };

  const nextState = {
    ...state,
    isGuest: false,
    activeMemberId: newId,
    counters: {
      ...state.counters,
      member: nextMemberNum,
    },
    members: [...state.members, newStudent],
  };

  return {
    ok: true,
    state: nextState,
    student: newStudent,
    message: `Student profile created for ${cleanName} (${cleanRoll}) with ${STARTING_CREDITS} starting credits.`,
  };
}

export function updateStudentProfile(
  state,
  {
    memberId,
    name,
    rollNumber,
    course,
    semester,
    avatarUrl = "",
    skillsToTeach = [],
    skillsToLearn = [],
    bio = "",
  }
) {
  const existing = getMemberById(state, memberId);
  if (!existing) {
    return fail("INVALID_MEMBER", "Student profile not found.", state);
  }

  const cleanName = typeof name === "string" ? name.trim() : "";
  if (cleanName.length < 2) {
    return fail("INVALID_NAME", "Full name must be at least 2 characters.", state);
  }

  const cleanRoll = typeof rollNumber === "string" ? rollNumber.trim() : "";
  if (cleanRoll.length < 2 || !/^[A-Za-z0-9\-_/]+$/.test(cleanRoll)) {
    return fail(
      "INVALID_ROLL_NUMBER",
      "Enter a valid college roll number (letters, numbers, -, _, /).",
      state
    );
  }

  const duplicateRoll = state.members.find(
    (m) =>
      m.id !== memberId &&
      String(m.rollNumber || "").trim().toLowerCase() === cleanRoll.toLowerCase()
  );
  if (duplicateRoll) {
    return fail(
      "DUPLICATE_ROLL_NUMBER",
      `Roll number "${cleanRoll}" already belongs to ${duplicateRoll.name}.`,
      state
    );
  }

  const cleanCourse = typeof course === "string" ? course.trim() : "";
  if (cleanCourse.length < 2) {
    return fail("INVALID_COURSE", "Course / branch is required.", state);
  }

  const cleanSemester = typeof semester === "string" ? semester.trim() : "";
  if (!cleanSemester || !SEMESTERS.includes(cleanSemester)) {
    return fail("INVALID_SEMESTER", "Please select a valid semester.", state);
  }

  const teachTags = parseSkillTags(skillsToTeach);
  if (teachTags.length === 0) {
    return fail(
      "NO_TEACH_SKILLS",
      "Keep at least one skill you can teach.",
      state
    );
  }

  const learnTags = parseSkillTags(skillsToLearn);
  const avatarCheck = validateAvatarUrl(avatarUrl);
  if (!avatarCheck.ok) {
    return fail("INVALID_AVATAR", avatarCheck.error, state);
  }

  const cleanBio = typeof bio === "string" ? bio.trim() : "";
  const updatedStudent = {
    ...existing,
    name: cleanName,
    rollNumber: cleanRoll,
    course: cleanCourse,
    semester: cleanSemester,
    role: `${cleanCourse} · ${cleanSemester}`,
    initials: buildInitials(cleanName),
    avatarUrl: avatarCheck.value,
    skillsToTeach: teachTags,
    skillsToLearn: learnTags,
    bio: cleanBio || existing.bio,
  };

  return {
    ok: true,
    state: {
      ...state,
      members: state.members.map((m) => (m.id === memberId ? updatedStudent : m)),
    },
    student: updatedStudent,
    message: `Updated student profile for ${cleanName} (${cleanRoll}).`,
  };
}

export function getStudentDashboardStats(state, memberId) {
  const wallet = getMemberWalletSummary(state, memberId);
  const learnerBookings = state.bookings.filter((b) => b.learnerId === memberId);
  const mentorBookings = state.bookings.filter((b) => b.mentorId === memberId);
  const mentorOffers = state.offers.filter((o) => o.mentorId === memberId);

  const completedAsLearner = learnerBookings.filter(
    (b) => b.status === "Completed"
  ).length;
  const completedAsMentor = mentorBookings.filter(
    (b) => b.status === "Completed"
  ).length;
  const upcomingAsLearner = learnerBookings.filter(
    (b) => b.status === "Booked"
  ).length;
  const upcomingAsMentor = mentorBookings.filter(
    (b) => b.status === "Booked"
  ).length;

  const allRatings = mentorOffers.flatMap((o) =>
    Array.isArray(o.ratings) ? o.ratings : []
  );
  const averageRating =
    allRatings.length > 0
      ? Math.round(
          (allRatings.reduce((sum, r) => sum + r, 0) / allRatings.length) * 10
        ) / 10
      : null;

  return {
    wallet,
    completedAsLearner,
    completedAsMentor,
    totalCompleted: completedAsLearner + completedAsMentor,
    upcomingAsLearner,
    upcomingAsMentor,
    totalUpcoming: upcomingAsLearner + upcomingAsMentor,
    offerCount: mentorOffers.length,
    averageRating,
    ratingCount: allRatings.length,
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
  const hasStarted = msBeforeStart <= 0;
  const isFullRefund = msBeforeStart >= TWO_HOURS_MS;
  const refundAmount = hasStarted
    ? 0
    : isFullRefund
    ? booking.credits
    : Math.floor(booking.credits * 0.5);
  return {
    canCancel: !hasStarted && booking.status === "Booked",
    hasStarted,
    isFullRefund,
    refundAmount,
    msBeforeStart,
    ruleLabel: hasStarted
      ? "Session has already started and can no longer be cancelled"
      : isFullRefund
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
  if (nowMs >= Date.parse(booking.startTime)) {
    return fail(
      "SESSION_ALREADY_STARTED",
      "This session has already started and can no longer be cancelled.",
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
    (typeof candidate.activeMemberId === "string" ||
      candidate.activeMemberId === null)
  );
}

function normalizeState(candidate) {
  const normalizedMembers = candidate.members.map((m, idx) => {
    const seed = SEED_PROFILE_DEFAULTS[m.id] || {};
    return {
      ...m,
      rollNumber: m.rollNumber || seed.rollNumber || `STU-${100 + idx}`,
      course: m.course || seed.course || "Undergraduate Studies",
      semester: m.semester || seed.semester || "Semester 5",
      avatarUrl: typeof m.avatarUrl === "string" ? m.avatarUrl : "",
      skillsToTeach: Array.isArray(m.skillsToTeach)
        ? m.skillsToTeach
        : seed.skillsToTeach || [],
      skillsToLearn: Array.isArray(m.skillsToLearn)
        ? m.skillsToLearn
        : seed.skillsToLearn || [],
      initials: m.initials || buildInitials(m.name),
      startingCredits: m.startingCredits ?? STARTING_CREDITS,
    };
  });

  const hasValidActive = normalizedMembers.some(
    (m) => m.id === candidate.activeMemberId
  );
  const isGuest =
    typeof candidate.isGuest === "boolean"
      ? candidate.isGuest || !hasValidActive
      : !hasValidActive;

  return {
    ...candidate,
    isGuest,
    activeMemberId: isGuest ? null : candidate.activeMemberId,
    counters: {
      ...candidate.counters,
      member: Math.max(
        candidate.counters?.member || 0,
        normalizedMembers.length
      ),
    },
    members: normalizedMembers,
  };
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
    return normalizeState(parsed);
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
