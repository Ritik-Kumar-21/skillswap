import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Coins,
  Compass,
  GraduationCap,
  LayoutDashboard,
  Menu,
  RotateCcw,
  Store,
  Wallet,
  X,
} from "lucide-react";
import { ROLL_NUMBER } from "./config.js";
import {
  bookSession,
  cancelBooking,
  completeSession,
  createOffer,
  getActiveLearnerBookings,
  getMemberById,
  getMemberWalletSummary,
  getMentorBookings,
  loadState,
  rateBooking,
  resetDemoState,
  saveState,
  switchMember,
} from "./engine/skillSwapEngine.js";
import OverviewView from "./components/OverviewView.jsx";
import MarketplaceView from "./components/MarketplaceView.jsx";
import WalletView from "./components/WalletView.jsx";
import MySessionsView from "./components/MySessionsView.jsx";
import MentorDeskView from "./components/MentorDeskView.jsx";

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "marketplace", label: "Marketplace", icon: Store },
  { id: "wallet", label: "Credit Wallet", icon: Wallet },
  { id: "sessions", label: "My Sessions", icon: CalendarCheck },
  { id: "mentor", label: "Mentor Desk", icon: GraduationCap },
];

export default function App() {
  const [state, setState] = useState(() => loadState());
  const [activeTab, setActiveTab] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 20000);
    return () => clearInterval(timer);
  }, []);

  const activeMember =
    getMemberById(state, state.activeMemberId) || state.members[0];
  const wallet = getMemberWalletSummary(state, activeMember.id);
  const activeLearnerCount = getActiveLearnerBookings(
    state,
    activeMember.id
  ).length;
  const pendingMentorCount = getMentorBookings(state, activeMember.id).filter(
    (b) => b.status === "Booked"
  ).length;

  const showBanner = (type, message) => {
    setBanner({ type, message, id: Date.now() });
  };

  const handleNavigate = (tabId) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
    setNowMs(Date.now());
  };

  const handleMemberChange = (nextMemberId) => {
    const res = switchMember(state, nextMemberId);
    if (res.ok) {
      setState(res.state);
      const nextMember = getMemberById(res.state, nextMemberId);
      const nextWallet = getMemberWalletSummary(res.state, nextMemberId);
      showBanner(
        "info",
        `Switched active member to ${nextMember.name} (${nextWallet.balance} credits).`
      );
    }
  };

  const handleBookSlot = (offerId, slotId) => {
    const now = Date.now();
    setNowMs(now);
    const res = bookSession(
      state,
      { learnerId: activeMember.id, offerId, slotId },
      now
    );
    if (res.ok) {
      setState(res.state);
      showBanner("success", res.message);
    } else {
      showBanner("error", res.error);
    }
    return res;
  };

  const handleCancelBooking = (bookingId) => {
    const now = Date.now();
    setNowMs(now);
    const res = cancelBooking(
      state,
      { memberId: activeMember.id, bookingId },
      now
    );
    if (res.ok) {
      setState(res.state);
      showBanner("success", res.message);
    } else {
      showBanner("error", res.error);
    }
    return res;
  };

  const handleRateBooking = (bookingId, rating) => {
    const now = Date.now();
    setNowMs(now);
    const res = rateBooking(
      state,
      { learnerId: activeMember.id, bookingId, rating },
      now
    );
    if (res.ok) {
      setState(res.state);
      showBanner("success", res.message);
    } else {
      showBanner("error", res.error);
    }
    return res;
  };

  const handleCreateOffer = (payload) => {
    const now = Date.now();
    setNowMs(now);
    const res = createOffer(
      state,
      { mentorId: activeMember.id, ...payload },
      now
    );
    if (res.ok) {
      setState(res.state);
      showBanner("success", res.message);
    } else {
      showBanner("error", res.error);
    }
    return res;
  };

  const handleCompleteSession = (bookingId) => {
    const now = Date.now();
    setNowMs(now);
    const res = completeSession(
      state,
      { mentorId: activeMember.id, bookingId },
      now
    );
    if (res.ok) {
      setState(res.state);
      showBanner("success", res.message);
    } else {
      showBanner("error", res.error);
    }
    return res;
  };

  const handleResetDemo = () => {
    const now = Date.now();
    setNowMs(now);
    const fresh = resetDemoState(window.localStorage, now);
    setState(fresh);
    showBanner(
      "info",
      "Demo data reset to initial state (all balances and slots restored)."
    );
  };

  const getNavBadge = (id) => {
    if (id === "marketplace") return state.offers.length;
    if (id === "wallet") return `${wallet.balance} cr`;
    if (id === "sessions") return `${activeLearnerCount}/3`;
    if (id === "mentor") return pendingMentorCount || null;
    return null;
  };

  const currentNavLabel =
    NAV_ITEMS.find((n) => n.id === activeTab)?.label || "Overview";

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${mobileMenuOpen ? "open" : ""}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      <aside className={`sidebar ${mobileMenuOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-lockup">
            <div className="brand-icon">
              <Compass size={18} />
            </div>
            <div>
              <p className="brand-title">SkillSwap</p>
              <p className="brand-sub">Time-Credit Exchange</p>
            </div>
          </div>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary Navigation">
          <div className="nav-section-label">Workspace</div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const badge = getNavBadge(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activeTab === item.id ? "active" : ""}`}
                onClick={() => handleNavigate(item.id)}
              >
                <span className="nav-item-left">
                  <Icon size={17} />
                  <span>{item.label}</span>
                </span>
                {badge !== null && <span className="nav-badge">{badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="member-mini-card">
            <div className="avatar">{activeMember.initials}</div>
            <div style={{ minWidth: 0 }}>
              <div className="member-mini-name">{activeMember.name}</div>
              <div className="member-mini-meta tabular">
                {wallet.balance} credits · {activeLearnerCount}/3 active
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: "100%" }}
            onClick={handleResetDemo}
          >
            <RotateCcw size={13} />
            Reset Demo Data
          </button>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={18} />
            </button>
            <h2 className="topbar-title">{currentNavLabel}</h2>
            <span className="roll-pill mono">Roll: {ROLL_NUMBER}</span>
          </div>

          <div className="topbar-controls">
            <div className="member-switcher-wrap">
              <label
                htmlFor="demo-member-select"
                className="member-switcher-label"
              >
                Demo Member
              </label>
              <select
                id="demo-member-select"
                className="member-select"
                value={activeMember.id}
                onChange={(e) => handleMemberChange(e.target.value)}
              >
                {state.members.map((m) => {
                  const mWallet = getMemberWalletSummary(state, m.id);
                  return (
                    <option key={m.id} value={m.id}>
                      {m.name} ({mWallet.balance} cr)
                    </option>
                  );
                })}
              </select>
            </div>

            <button
              type="button"
              className="balance-chip tabular"
              onClick={() => handleNavigate("wallet")}
              title="Open Credit Wallet"
            >
              <Coins size={15} />
              <span>{wallet.balance} cr</span>
            </button>
          </div>
        </header>

        <main className="page-content">
          {banner && (
            <div className={`toast-banner ${banner.type}`} role="status">
              <div className="toast-left">
                {banner.type === "error" ? (
                  <AlertCircle size={17} />
                ) : banner.type === "success" ? (
                  <CheckCircle2 size={17} />
                ) : (
                  <BookOpen size={17} />
                )}
                <span>{banner.message}</span>
              </div>
              <button
                type="button"
                className="toast-close"
                aria-label="Dismiss notification"
                onClick={() => setBanner(null)}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {activeTab === "overview" && (
            <OverviewView
              state={state}
              activeMember={activeMember}
              nowMs={nowMs}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === "marketplace" && (
            <MarketplaceView
              state={state}
              activeMember={activeMember}
              nowMs={nowMs}
              onBookSlot={handleBookSlot}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === "wallet" && (
            <WalletView
              state={state}
              activeMember={activeMember}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === "sessions" && (
            <MySessionsView
              state={state}
              activeMember={activeMember}
              nowMs={nowMs}
              onCancelBooking={handleCancelBooking}
              onRateBooking={handleRateBooking}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === "mentor" && (
            <MentorDeskView
              state={state}
              activeMember={activeMember}
              nowMs={nowMs}
              onCreateOffer={handleCreateOffer}
              onCompleteSession={handleCompleteSession}
            />
          )}
        </main>
      </div>
    </div>
  );
}
