import test from "node:test";
import assert from "node:assert/strict";
import {
  bookSession,
  cancelBooking,
  completeSession,
  computeOfferRating,
  createOffer,
  createStudentProfile,
  enterGuestMode,
  filterAndSortOffers,
  getMemberTransactions,
  getMemberWalletSummary,
  getMentorBookings,
  getOpenSlots,
  getStudentDashboardStats,
  isOfferFullyBooked,
  loadState,
  previewCancellationRefund,
  rateBooking,
  resetDemoState,
  saveState,
  switchMember,
  updateStudentProfile,
  verifyLedgerIntegrity,
} from "../src/engine/skillSwapEngine.js";
import { createInitialState } from "../src/data/seedData.js";
import { INSTITUTION_ROLL_NUMBER, resolveDisplayRollNumber } from "../src/config.js";

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

const BASE_NOW = Date.parse("2026-12-15T10:00:00.000Z");

test("1. Starting balance is 10 credits and seed data satisfies marketplace invariants", () => {
  const state = createInitialState(BASE_NOW);
  assert.ok(state.members.length >= 5, "Expected at least 5 demo members");
  assert.ok(state.offers.length >= 12, "Expected at least 12 skill offers");

  // Starting members without seeded bookings have 10 credits
  for (const id of ["m-ananya", "m-rohan", "m-meera", "m-kabir", "m-zoya"]) {
    const wallet = getMemberWalletSummary(state, id);
    assert.equal(wallet.balance, 10);
    assert.equal(wallet.startingCredits, 10);
    assert.equal(wallet.reconciled, true);
  }

  // Devansh has 10 starting credits and 3 seeded bookings totaling 6 -> 4 balance
  const devWallet = getMemberWalletSummary(state, "m-dev");
  assert.equal(devWallet.startingCredits, 10);
  assert.equal(devWallet.balance, 4);
  assert.equal(devWallet.reconciled, true);

  // Offer 14 starts Fully Booked
  const offer14 = state.offers.find((o) => o.id === "offer-14");
  assert.equal(isOfferFullyBooked(offer14, BASE_NOW), true);
  assert.equal(verifyLedgerIntegrity(state).valid, true);
});

test("2. Booking a 3-credit session with 10 credits leaves 7 credits and creates ledger entry", () => {
  const state = createInitialState(BASE_NOW);
  const res = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-1", slotId: "slot-103" },
    BASE_NOW
  );
  assert.equal(res.ok, true);
  assert.match(res.booking.id, /^BK-\d+$/);

  const wallet = getMemberWalletSummary(res.state, "m-ananya");
  assert.equal(wallet.balance, 7);
  assert.equal(wallet.totalSpent, 3);
  assert.equal(wallet.reconciled, true);

  // Mentor does NOT receive credits at booking time
  const mentorWallet = getMemberWalletSummary(res.state, "m-rohan");
  assert.equal(mentorWallet.balance, 10);
  assert.equal(verifyLedgerIntegrity(res.state).valid, true);
});

test("3. Booking with insufficient credits is blocked (4 credits trying 5-credit session)", () => {
  const state = createInitialState(BASE_NOW);
  // Devansh has 4 credits; offer-6 costs 5 credits
  const res = bookSession(
    state,
    { learnerId: "m-dev", offerId: "offer-6", slotId: "slot-118" },
    BASE_NOW
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, "INSUFFICIENT_CREDITS");
  assert.equal(getMemberWalletSummary(res.state, "m-dev").balance, 4);
});

test("4. Own-offer booking is blocked", () => {
  const state = createInitialState(BASE_NOW);
  // offer-7 belongs to m-ananya
  const res = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-7", slotId: "slot-121" },
    BASE_NOW
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, "OWN_OFFER");
});

test("5. Occupied slots and past slots are blocked", () => {
  const state = createInitialState(BASE_NOW);
  // slot-132 on offer-10 is booked by BK-1003
  const occupiedRes = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-10", slotId: "slot-132" },
    BASE_NOW
  );
  assert.equal(occupiedRes.ok, false);
  assert.equal(occupiedRes.code, "SLOT_OCCUPIED");

  // slot-101 on offer-1 is -40 min in the past
  const pastRes = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-1", slotId: "slot-101" },
    BASE_NOW
  );
  assert.equal(pastRes.ok, false);
  assert.equal(pastRes.code, "SLOT_IN_PAST");
});

test("6. Fourth active booking is blocked", () => {
  let state = createInitialState(BASE_NOW);

  // Book 3 non-overlapping low-cost offers for m-ananya
  let r1 = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-3", slotId: "slot-108" },
    BASE_NOW
  );
  assert.equal(r1.ok, true);
  state = r1.state;

  let r2 = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-10", slotId: "slot-131" },
    BASE_NOW
  );
  assert.equal(r2.ok, true);
  state = r2.state;

  let r3 = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-2", slotId: "slot-106" },
    BASE_NOW
  );
  assert.equal(r3.ok, true);
  state = r3.state;

  // Attempt 4th active booking
  const r4 = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-5", slotId: "slot-117" },
    BASE_NOW
  );
  assert.equal(r4.ok, false);
  assert.equal(r4.code, "MAX_BOOKINGS_REACHED");
});

test("7. Overlapping sessions are blocked", () => {
  let state = createInitialState(BASE_NOW);
  // Book offer-1 slot-103 (+5h, 60 min)
  const r1 = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-1", slotId: "slot-103" },
    BASE_NOW
  );
  assert.equal(r1.ok, true);
  state = r1.state;

  // Exact overlap: offer-2 slot-105 (+5h, 60 min)
  const r2 = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-2", slotId: "slot-105" },
    BASE_NOW
  );
  assert.equal(r2.ok, false);
  assert.equal(r2.code, "OVERLAPPING_SESSION");

  // Partial overlap: offer-3 slot-109 (+5h 30m, 30 min)
  const r3 = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-3", slotId: "slot-109" },
    BASE_NOW
  );
  assert.equal(r3.ok, false);
  assert.equal(r3.code, "OVERLAPPING_SESSION");
});

test("8, 9, 10. Full cancellation refunds all, late cancellation refunds 50% rounded down, and cancelled slot reopens", () => {
  let state = createInitialState(BASE_NOW);

  // Book offer-1 slot-103 (+5h from BASE_NOW, cost 3)
  const fullBook = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-1", slotId: "slot-103" },
    BASE_NOW
  );
  assert.equal(fullBook.ok, true);
  state = fullBook.state;
  assert.equal(getMemberWalletSummary(state, "m-ananya").balance, 7);

  // Cancel 5 hours before start -> 100% refund of 3 -> back to 10
  const fullCancel = cancelBooking(
    state,
    { memberId: "m-ananya", bookingId: fullBook.booking.id },
    BASE_NOW
  );
  assert.equal(fullCancel.ok, true);
  assert.equal(fullCancel.refundAmount, 3);
  assert.equal(fullCancel.isFullRefund, true);
  state = fullCancel.state;
  assert.equal(getMemberWalletSummary(state, "m-ananya").balance, 10);

  // Cancelled slot becomes available again for another member
  const rebook = bookSession(
    state,
    { learnerId: "m-meera", offerId: "offer-1", slotId: "slot-103" },
    BASE_NOW
  );
  assert.equal(rebook.ok, true);
  state = rebook.state;

  // Book offer-1 slot-102 (+55m from BASE_NOW, cost 3 -> < 2 hours before start)
  const lateBook = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-1", slotId: "slot-102" },
    BASE_NOW
  );
  assert.equal(lateBook.ok, true);
  state = lateBook.state;
  assert.equal(getMemberWalletSummary(state, "m-ananya").balance, 7);

  // Cancel 55 min before start -> 50% of 3 rounded down = 1 credit -> balance 8
  const lateCancel = cancelBooking(
    state,
    { memberId: "m-ananya", bookingId: lateBook.booking.id },
    BASE_NOW
  );
  assert.equal(lateCancel.ok, true);
  assert.equal(lateCancel.refundAmount, 1);
  assert.equal(lateCancel.isFullRefund, false);
  state = lateCancel.state;
  assert.equal(getMemberWalletSummary(state, "m-ananya").balance, 8);

  // Check Fully Booked offer-14 reopens when Devansh cancels BK-1002
  const cancelDev = cancelBooking(
    state,
    { memberId: "m-dev", bookingId: "BK-1002" },
    BASE_NOW
  );
  assert.equal(cancelDev.ok, true);
  const reopenedOffer14 = cancelDev.state.offers.find((o) => o.id === "offer-14");
  assert.equal(isOfferFullyBooked(reopenedOffer14, BASE_NOW), false);
  assert.equal(getOpenSlots(reopenedOffer14, BASE_NOW).length, 1);
  assert.equal(verifyLedgerIntegrity(cancelDev.state).valid, true);
});

test("11, 12, 13, 14, 15. Completion timing, mentor payout, duplicate completion, cancelling completed, and single rating", () => {
  let state = createInitialState(BASE_NOW);

  // Book future slot (+5h) for Ananya from Rohan (offer-1, cost 3)
  const booked = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-1", slotId: "slot-103" },
    BASE_NOW
  );
  assert.equal(booked.ok, true);
  state = booked.state;

  // 12. Mentor cannot complete before session starts
  const earlyComplete = completeSession(
    state,
    { mentorId: "m-rohan", bookingId: booked.booking.id },
    BASE_NOW
  );
  assert.equal(earlyComplete.ok, false);
  assert.equal(earlyComplete.code, "SESSION_NOT_STARTED");
  assert.equal(getMemberWalletSummary(state, "m-rohan").balance, 10);

  // Advance clock past start time (+5h 10m)
  const afterStart = BASE_NOW + (5 * 60 + 10) * 60 * 1000;

  // 13. Mentor completes session after start and receives credits
  const validComplete = completeSession(
    state,
    { mentorId: "m-rohan", bookingId: booked.booking.id },
    afterStart
  );
  assert.equal(validComplete.ok, true);
  state = validComplete.state;
  assert.equal(getMemberWalletSummary(state, "m-rohan").balance, 13);

  // 14. Duplicate completion is blocked
  const dupComplete = completeSession(
    state,
    { mentorId: "m-rohan", bookingId: booked.booking.id },
    afterStart
  );
  assert.equal(dupComplete.ok, false);
  assert.equal(dupComplete.code, "ALREADY_COMPLETED");
  assert.equal(getMemberWalletSummary(state, "m-rohan").balance, 13);

  // 11. Completed session cannot be cancelled
  const cancelCompleted = cancelBooking(
    state,
    { memberId: "m-ananya", bookingId: booked.booking.id },
    afterStart
  );
  assert.equal(cancelCompleted.ok, false);
  assert.equal(cancelCompleted.code, "CANNOT_CANCEL_COMPLETED");

  // 15. Rate completed session once, updates average rating; duplicate rating blocked
  const offerBefore = state.offers.find((o) => o.id === "offer-1");
  assert.equal(computeOfferRating(offerBefore).average, 4.7); // [5, 5, 4] -> 14/3 = 4.7

  const firstRate = rateBooking(
    state,
    { learnerId: "m-ananya", bookingId: booked.booking.id, rating: 1 },
    afterStart
  );
  assert.equal(firstRate.ok, true);
  state = firstRate.state;

  const offerAfter = state.offers.find((o) => o.id === "offer-1");
  assert.equal(computeOfferRating(offerAfter).average, 3.8); // [5, 5, 4, 1] -> 15/4 = 3.75 -> 3.8
  assert.equal(computeOfferRating(offerAfter).count, 4);

  const dupRate = rateBooking(
    state,
    { learnerId: "m-ananya", bookingId: booked.booking.id, rating: 5 },
    afterStart
  );
  assert.equal(dupRate.ok, false);
  assert.equal(dupRate.code, "ALREADY_RATED");
  assert.equal(verifyLedgerIntegrity(state).valid, true);
});

test("Cancelled session cannot be completed by mentor", () => {
  let state = createInitialState(BASE_NOW);
  const booked = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-1", slotId: "slot-102" },
    BASE_NOW
  );
  state = booked.state;

  const cancelled = cancelBooking(
    state,
    { memberId: "m-ananya", bookingId: booked.booking.id },
    BASE_NOW
  );
  state = cancelled.state;

  const afterStart = BASE_NOW + 60 * 60 * 1000;
  const completeCancelled = completeSession(
    state,
    { mentorId: "m-rohan", bookingId: booked.booking.id },
    afterStart
  );
  assert.equal(completeCancelled.ok, false);
  assert.equal(completeCancelled.code, "CANNOT_COMPLETE_CANCELLED");
});

test("16. Create offer rejects missing slots and invalid fields, accepts valid future slots", () => {
  const state = createInitialState(BASE_NOW);

  const noSlots = createOffer(
    state,
    {
      mentorId: "m-ananya",
      title: "GraphQL Basics",
      category: "Programming",
      level: "Beginner",
      durationMinutes: 30,
      credits: 2,
      slots: [],
    },
    BASE_NOW
  );
  assert.equal(noSlots.ok, false);
  assert.equal(noSlots.code, "NO_SLOTS");

  const pastSlot = createOffer(
    state,
    {
      mentorId: "m-ananya",
      title: "GraphQL Basics",
      category: "Programming",
      level: "Beginner",
      durationMinutes: 30,
      credits: 2,
      slots: [new Date(BASE_NOW - 60000).toISOString()],
    },
    BASE_NOW
  );
  assert.equal(pastSlot.ok, false);
  assert.equal(pastSlot.code, "PAST_SLOT");

  const valid = createOffer(
    state,
    {
      mentorId: "m-ananya",
      title: "GraphQL Basics",
      category: "Programming",
      level: "Beginner",
      durationMinutes: 30,
      credits: 2,
      slots: [new Date(BASE_NOW + 3 * 60 * 60 * 1000).toISOString()],
    },
    BASE_NOW
  );
  assert.equal(valid.ok, true);
  assert.equal(valid.state.offers.length, state.offers.length + 1);
});

test("17. Combined marketplace filters/sort, mentor sorting, and storage persistence", () => {
  const storage = createMemoryStorage();
  let state = loadState(storage, BASE_NOW);

  // Combined search + category + level + sort
  const results = filterAndSortOffers(
    state,
    {
      search: "kabir",
      category: "Data & Math",
      level: "Intermediate",
      sortBy: "credits-asc",
    },
    BASE_NOW
  );
  assert.equal(results.length, 2);
  assert.equal(results[0].credits <= results[1].credits, true);

  // Book, switch member, save, and reload from storage ("refresh")
  const booked = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-4", slotId: "slot-112" },
    BASE_NOW
  );
  assert.equal(booked.ok, true);
  state = switchMember(booked.state, "m-kabir").state;
  saveState(state, storage);

  const reloaded = loadState(storage, BASE_NOW);
  assert.equal(reloaded.activeMemberId, "m-kabir");
  assert.equal(getMemberWalletSummary(reloaded, "m-ananya").balance, 6);
  const mentorBookings = getMentorBookings(reloaded, "m-kabir");
  for (let i = 1; i < mentorBookings.length; i++) {
    assert.ok(
      Date.parse(mentorBookings[i - 1].startTime) <=
        Date.parse(mentorBookings[i].startTime)
    );
  }

  // Reset restores starting demo state
  const reset = resetDemoState(storage, BASE_NOW);
  assert.equal(getMemberWalletSummary(reset, "m-ananya").balance, 10);
});

test("Audit: Exact 2-hour boundary refund, duplicate refund guard, and same-ms ledger ordering", () => {
  let state = createInitialState(BASE_NOW);
  // Book offer-1 slot-103 (+5h from BASE_NOW, cost 3) and cancel at exact 2h mark vs 1ms under
  const b1 = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-1", slotId: "slot-103" },
    BASE_NOW
  );
  assert.equal(b1.ok, true);
  state = b1.state;

  const startMs = Date.parse(b1.booking.startTime);
  const exactTwoHoursBefore = startMs - 2 * 60 * 60 * 1000;
  const oneMsUnderTwoHours = exactTwoHoursBefore + 1;

  assert.equal(
    previewCancellationRefund(b1.booking, exactTwoHoursBefore).refundAmount,
    3
  );
  assert.equal(
    previewCancellationRefund(b1.booking, oneMsUnderTwoHours).refundAmount,
    1
  );

  // Cancel at exact 2h mark -> full refund
  const c1 = cancelBooking(
    state,
    { memberId: "m-ananya", bookingId: b1.booking.id },
    exactTwoHoursBefore
  );
  assert.equal(c1.ok, true);
  assert.equal(c1.refundAmount, 3);
  state = c1.state;

  // Duplicate cancellation / duplicate refund is blocked
  const dupCancel = cancelBooking(
    state,
    { memberId: "m-ananya", bookingId: b1.booking.id },
    exactTwoHoursBefore
  );
  assert.equal(dupCancel.ok, false);
  assert.equal(dupCancel.code, "ALREADY_CANCELLED");

  // Same-millisecond booking + cancellation ordering by numeric TXN ID
  const laterSameMs = exactTwoHoursBefore + 1000;
  const b2 = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-3", slotId: "slot-108" },
    laterSameMs
  );
  assert.equal(b2.ok, false); // slot-108 was +55m from BASE_NOW, which is now in the past at laterSameMs!
  const b3 = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-3", slotId: "slot-110" },
    laterSameMs
  );
  assert.equal(b3.ok, true);
  const c2 = cancelBooking(
    b3.state,
    { memberId: "m-ananya", bookingId: b3.booking.id },
    laterSameMs
  );
  assert.equal(c2.ok, true);

  const txs = getMemberTransactions(c2.state, "m-ananya");
  assert.equal(txs[0].id, c2.transaction.id);
  assert.equal(txs[1].id, b3.transaction.id);
  assert.equal(verifyLedgerIntegrity(c2.state).valid, true);
});

test("Upgrade: Guest access, student registration, duplicate roll rejection, profile editing, and persistence", () => {
  const storage = createMemoryStorage();
  let state = loadState(storage, BASE_NOW);

  // 1. Starts with Ananya Verma (10 credits, no sign-in wall) and supports switching to Guest Mode
  assert.equal(state.isGuest, false);
  assert.equal(state.activeMemberId, "m-ananya");
  assert.equal(getMemberWalletSummary(state, "m-ananya").balance, 10);
  assert.equal(INSTITUTION_ROLL_NUMBER, "2601030001");
  assert.equal(resolveDisplayRollNumber(null, true), "2601030001");

  const guestStart = enterGuestMode(state);
  assert.equal(guestStart.ok, true);
  assert.equal(guestStart.state.isGuest, true);
  assert.equal(guestStart.state.activeMemberId, null);

  // 2. Create a new student profile with 10 starting credits
  const reg = createStudentProfile(state, {
    name: "Aarav Mehta",
    rollNumber: "24BCS145",
    course: "B.Tech Computer Science",
    semester: "Semester 4",
    skillsToTeach: "Python, FastAPI, SQL",
    skillsToLearn: "React, Figma",
    bio: "Backend builder learning frontend polish.",
  });
  assert.equal(reg.ok, true);
  assert.equal(reg.student.rollNumber, "24BCS145");
  assert.equal(reg.student.startingCredits, 10);
  state = reg.state;
  assert.equal(state.isGuest, false);
  assert.equal(state.activeMemberId, reg.student.id);
  assert.equal(getMemberWalletSummary(state, reg.student.id).balance, 10);

  // 3. Reject duplicate roll numbers (case-insensitive)
  const dupSeedRoll = createStudentProfile(state, {
    name: "Duplicate User",
    rollNumber: "24bcs104", // already belongs to Ananya Verma
    course: "B.Tech CS",
    semester: "Semester 5",
    skillsToTeach: "C++",
  });
  assert.equal(dupSeedRoll.ok, false);
  assert.equal(dupSeedRoll.code, "DUPLICATE_ROLL_NUMBER");

  const dupNewRoll = createStudentProfile(state, {
    name: "Another User",
    rollNumber: "24bcs145",
    course: "B.Tech CS",
    semester: "Semester 3",
    skillsToTeach: "Java",
  });
  assert.equal(dupNewRoll.ok, false);
  assert.equal(dupNewRoll.code, "DUPLICATE_ROLL_NUMBER");

  // 4. Book a session and publish an offer as newly registered student
  const booked = bookSession(
    state,
    { learnerId: reg.student.id, offerId: "offer-1", slotId: "slot-103" },
    BASE_NOW
  );
  assert.equal(booked.ok, true);
  state = booked.state;
  assert.equal(getMemberWalletSummary(state, reg.student.id).balance, 7);

  // 5. Edit profile while preserving wallet & bookings, and check duplicate roll guard on edit
  const badEdit = updateStudentProfile(state, {
    memberId: reg.student.id,
    name: "Aarav Mehta",
    rollNumber: "24BCS118", // Rohan's roll number
    course: "B.Tech Computer Science",
    semester: "Semester 5",
    skillsToTeach: "Python, FastAPI",
  });
  assert.equal(badEdit.ok, false);
  assert.equal(badEdit.code, "DUPLICATE_ROLL_NUMBER");

  const goodEdit = updateStudentProfile(state, {
    memberId: reg.student.id,
    name: "Aarav K. Mehta",
    rollNumber: "24BCS145",
    course: "B.Tech AI & Data Science",
    semester: "Semester 5",
    skillsToTeach: "Python, FastAPI, Docker",
    skillsToLearn: "React, System Design",
  });
  assert.equal(goodEdit.ok, true);
  state = goodEdit.state;
  assert.equal(getMemberWalletSummary(state, reg.student.id).balance, 7);

  const stats = getStudentDashboardStats(state, reg.student.id);
  assert.equal(stats.upcomingAsLearner, 1);

  // 6. Persist to storage, reload, switch student, and return to guest mode
  saveState(state, storage);
  const reloaded = loadState(storage, BASE_NOW);
  const reloadedStudent = reloaded.members.find((m) => m.id === reg.student.id);
  assert.equal(reloadedStudent.name, "Aarav K. Mehta");
  assert.equal(reloadedStudent.course, "B.Tech AI & Data Science");
  assert.equal(getMemberWalletSummary(reloaded, reg.student.id).balance, 7);

  const switched = switchMember(reloaded, "m-ananya");
  assert.equal(switched.ok, true);
  assert.equal(switched.state.isGuest, false);
  assert.equal(switched.state.activeMemberId, "m-ananya");

  const guest = enterGuestMode(switched.state);
  assert.equal(guest.ok, true);
  assert.equal(guest.state.isGuest, true);
  assert.equal(guest.state.activeMemberId, null);
});

test("Task 1: Cancellation boundaries (2h, 1h59m, 1-credit refund 0, 3-credit refund 1, blocked after start)", () => {
  let state = createInitialState(BASE_NOW);

  // Book 3-credit slot (+5h from BASE_NOW)
  const b3 = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-1", slotId: "slot-103" },
    BASE_NOW
  );
  assert.equal(b3.ok, true);
  state = b3.state;
  const start3Ms = Date.parse(b3.booking.startTime);

  // Exactly 2h before -> full refund 3
  assert.equal(
    previewCancellationRefund(b3.booking, start3Ms - 2 * 60 * 60 * 1000).refundAmount,
    3
  );
  // 1h59m before -> 50% of 3 rounded down = 1
  const oneHr59mBefore = start3Ms - (1 * 60 + 59) * 60 * 1000;
  assert.equal(
    previewCancellationRefund(b3.booking, oneHr59mBefore).refundAmount,
    1
  );

  // Cannot cancel at start time or after start time
  const atStart = cancelBooking(
    state,
    { memberId: "m-ananya", bookingId: b3.booking.id },
    start3Ms
  );
  assert.equal(atStart.ok, false);
  assert.equal(atStart.code, "SESSION_ALREADY_STARTED");
  assert.equal(
    atStart.error,
    "This session has already started and can no longer be cancelled."
  );

  const afterStart = cancelBooking(
    state,
    { memberId: "m-ananya", bookingId: b3.booking.id },
    start3Ms + 10 * 60 * 1000
  );
  assert.equal(afterStart.ok, false);
  assert.equal(afterStart.code, "SESSION_ALREADY_STARTED");

  // Cancel 3-credit booking at 1h59m before start -> refund 1
  const c3Late = cancelBooking(
    state,
    { memberId: "m-ananya", bookingId: b3.booking.id },
    oneHr59mBefore
  );
  assert.equal(c3Late.ok, true);
  assert.equal(c3Late.refundAmount, 1);
  state = c3Late.state;
  assert.equal(getMemberWalletSummary(state, "m-ananya").balance, 8);

  // Book 1-credit offer (+4h from BASE_NOW on offer-10) and cancel 1h59m before -> refund 0
  const b1 = bookSession(
    state,
    { learnerId: "m-ananya", offerId: "offer-10", slotId: "slot-131" },
    BASE_NOW
  );
  assert.equal(b1.ok, true);
  state = b1.state;
  const start1Ms = Date.parse(b1.booking.startTime);
  const c1Late = cancelBooking(
    state,
    { memberId: "m-ananya", bookingId: b1.booking.id },
    start1Ms - (1 * 60 + 59) * 60 * 1000
  );
  assert.equal(c1Late.ok, true);
  assert.equal(c1Late.refundAmount, 0);
  assert.equal(getMemberWalletSummary(c1Late.state, "m-ananya").balance, 7);
  assert.equal(verifyLedgerIntegrity(c1Late.state).valid, true);
});

test("Task 2: Genuine ledger reconciliation detects corrupted transactions", () => {
  const baseState = createInitialState(BASE_NOW);
  const booked = bookSession(
    baseState,
    { learnerId: "m-ananya", offerId: "offer-1", slotId: "slot-103" },
    BASE_NOW
  );
  assert.equal(booked.ok, true);
  assert.equal(getMemberWalletSummary(booked.state, "m-ananya").reconciled, true);
  assert.equal(verifyLedgerIntegrity(booked.state).valid, true);

  // Corrupt the booking transaction amount (-3 -> -1)
  const corruptedAmountState = {
    ...booked.state,
    transactions: booked.state.transactions.map((tx) =>
      tx.id === booked.transaction.id ? { ...tx, amount: -1 } : tx
    ),
  };
  const badSummary = getMemberWalletSummary(corruptedAmountState, "m-ananya");
  assert.equal(badSummary.reconciled, false);
  const integrity1 = verifyLedgerIntegrity(corruptedAmountState);
  assert.equal(integrity1.valid, false);
  assert.ok(integrity1.issues.some((msg) => msg.includes("Ledger mismatch")));

  // Inject a rogue unbacked transaction
  const rogueTxState = {
    ...booked.state,
    transactions: [
      ...booked.state.transactions,
      {
        id: "TXN-9999",
        memberId: "m-ananya",
        type: "earning",
        amount: 5,
        bookingId: "BK-FAKE",
        skillTitle: "Fake",
        note: "Corrupted entry",
        createdAt: new Date(BASE_NOW).toISOString(),
      },
    ],
  };
  assert.equal(getMemberWalletSummary(rogueTxState, "m-ananya").reconciled, false);
  assert.equal(verifyLedgerIntegrity(rogueTxState).valid, false);
});
