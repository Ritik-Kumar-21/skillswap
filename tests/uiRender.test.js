import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

test("UI Render Smoke: All views render without errors, display roll 2601030001, and contain zero placeholders", async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "silent",
  });

  try {
    const [
      { default: App },
      { default: OverviewView },
      { default: MarketplaceView },
      { default: WalletView },
      { default: MySessionsView },
      { default: MentorDeskView },
      { default: ProfileView },
      { default: OnboardingView },
      { createInitialState },
    ] = await Promise.all([
      vite.ssrLoadModule("/src/App.jsx"),
      vite.ssrLoadModule("/src/components/OverviewView.jsx"),
      vite.ssrLoadModule("/src/components/MarketplaceView.jsx"),
      vite.ssrLoadModule("/src/components/WalletView.jsx"),
      vite.ssrLoadModule("/src/components/MySessionsView.jsx"),
      vite.ssrLoadModule("/src/components/MentorDeskView.jsx"),
      vite.ssrLoadModule("/src/components/ProfileView.jsx"),
      vite.ssrLoadModule("/src/components/OnboardingView.jsx"),
      vite.ssrLoadModule("/src/data/seedData.js"),
    ]);

    const nowMs = Date.now();
    const state = createInitialState(nowMs);
    const ananya = state.members.find((m) => m.id === "m-ananya");
    const devansh = state.members.find((m) => m.id === "m-dev");
    const kabir = state.members.find((m) => m.id === "m-kabir");
    const noop = () => ({ ok: true });

    const appHtml = renderToStaticMarkup(React.createElement(App));
    assert.match(appHtml, /College Roll Number: 2601030001/);
    assert.match(appHtml, /Active Student/);
    assert.match(appHtml, /Reset Demo Data/);
    assert.doesNotMatch(appHtml, /YOUR_ROLL_NUMBER|ENTER_YOUR_ROLL_NUMBER|Demo Member/);

    const overviewGuestHtml = renderToStaticMarkup(
      React.createElement(OverviewView, {
        state,
        activeMember: null,
        isGuest: true,
        nowMs,
        onNavigate: noop,
        onSelectStudent: noop,
      })
    );
    assert.match(overviewGuestHtml, /College Roll Number: 2601030001/);
    assert.match(overviewGuestHtml, /Top Mentors Leaderboard/);

    const marketplaceHtml = renderToStaticMarkup(
      React.createElement(MarketplaceView, {
        state,
        activeMember: ananya,
        nowMs,
        onBookSlot: noop,
        onNavigate: noop,
      })
    );
    assert.match(marketplaceHtml, /Showing .*14.* of .*14.* offers/);
    assert.match(marketplaceHtml, /Fully Booked/);
    assert.match(marketplaceHtml, /Your Offer/);

    const walletHtml = renderToStaticMarkup(
      React.createElement(WalletView, {
        state,
        activeMember: devansh,
        isGuest: false,
        onSelectStudent: noop,
        onGoToOnboarding: noop,
        onNavigate: noop,
      })
    );
    assert.match(walletHtml, /Ledger Reconciliation Verified/);
    assert.match(walletHtml, /10 \(starting\) \+ 0 \(credits\) - 6 \(debits\) = 4 credits/);
    assert.match(walletHtml, /TXN-1001/);

    const sessionsHtml = renderToStaticMarkup(
      React.createElement(MySessionsView, {
        state,
        activeMember: devansh,
        isGuest: false,
        nowMs,
        onSelectStudent: noop,
        onGoToOnboarding: noop,
        onCancelBooking: noop,
        onRateBooking: noop,
        onNavigate: noop,
      })
    );
    assert.match(sessionsHtml, /BK-1001/);
    assert.match(sessionsHtml, /BK-1002/);
    assert.match(sessionsHtml, /Upcoming Calendar/);
    assert.match(sessionsHtml, /Cancel Session/);

    const mentorHtml = renderToStaticMarkup(
      React.createElement(MentorDeskView, {
        state,
        activeMember: kabir,
        isGuest: false,
        nowMs,
        onSelectStudent: noop,
        onGoToOnboarding: noop,
        onNavigate: noop,
        onCreateOffer: noop,
        onCompleteSession: noop,
      })
    );
    assert.match(mentorHtml, /Incoming Bookings/);
    assert.match(mentorHtml, /BK-1001/);
    assert.match(mentorHtml, /Mark Completed/);

    const profileHtml = renderToStaticMarkup(
      React.createElement(ProfileView, {
        state,
        activeMember: ananya,
        isGuest: false,
        onSelectStudent: noop,
        onGoToOnboarding: noop,
        onReturnToGuest: noop,
        onSignOut: noop,
        onUpdateProfile: noop,
        onNavigate: noop,
      })
    );
    assert.match(profileHtml, /College Roll Number: 2601030001/);
    assert.match(profileHtml, /Edit Profile/);

    const onboardingHtml = renderToStaticMarkup(
      React.createElement(OnboardingView, {
        state,
        activeMember: ananya,
        isGuest: false,
        onSelectStudent: noop,
        onContinueAsGuest: noop,
        onCreateStudent: noop,
      })
    );
    assert.match(onboardingHtml, /Create Student Profile/);
    assert.match(onboardingHtml, /Continue as Guest/);
  } finally {
    await vite.close();
  }
});
