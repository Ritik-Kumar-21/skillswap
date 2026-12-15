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
  LogOut,
  Menu,
  Moon,
  RotateCcw,
  Store,
  Sun,
  UserCheck,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import { resolveDisplayRollNumber } from "./config.js";
import {
  bookSession,
  cancelBooking,
  completeSession,
  createOffer,
  createStudentProfile,
  enterGuestMode,
  getActiveLearnerBookings,
  getMemberById,
  getMemberWalletSummary,
  getMentorBookings,
  loadState,
  rateBooking,
  resetDemoState,
  saveState,
  switchMember,
  updateStudentProfile,
} from "./engine/skillSwapEngine.js";
import OverviewView from "./components/OverviewView.jsx";
import OnboardingView from "./components/OnboardingView.jsx";
import ProfileView from "./components/ProfileView.jsx";
import MarketplaceView from "./components/MarketplaceView.jsx";
import WalletView from "./components/WalletView.jsx";
import MySessionsView from "./components/MySessionsView.jsx";
import MentorDeskView from "./components/MentorDeskView.jsx";
import MemberAvatar from "./components/MemberAvatar.jsx";

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "onboarding", label: "Student Access", icon: UserPlus },
  { id: "profile", label: "Student Profile", icon: UserCheck },
  { id: "marketplace", label: "Marketplace", icon: Store },
  { id: "wallet", label: "Credit Wallet", icon: Wallet },
  { id: "sessions", label: "My Sessions", icon: CalendarCheck },
  { id: "mentor", label: "Mentor Desk", icon: GraduationCap },
];

const THEME_STORAGE_KEY = "skillswap_theme_v1";

function getInitialTheme() {
  try {
    const saved = globalThis.localStorage?.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
    if (globalThis.window?.matchMedia?.("(prefers-color-scheme: dark)")?.matches) {
      return "dark";
    }
  } catch {
    // Ignore storage access failures in non-browser/SSR contexts
  }
  return "light";
}

export default function App() {
  const [state, setState] = useState(() => loadState());
  const [theme, setTheme] = useState(() => getInitialTheme());
  const [activeTab, setActiveTab] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    try {
      globalThis.document?.documentElement?.setAttribute("data-theme", theme);
      globalThis.localStorage?.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access failures
    }
  }, [theme]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 20000);
    return () => clearInterval(timer);
  }, []);

  const isGuest = Boolean(state.isGuest || !state.activeMemberId);
  const activeMember = isGuest
    ? null
    : getMemberById(state, state.activeMemberId);

  const wallet = activeMember
    ? getMemberWalletSummary(state, activeMember.id)
    : null;
  const activeLearnerCount = activeMember
    ? getActiveLearnerBookings(state, activeMember.id).length
    : 0;
  const pendingMentorCount = activeMember
    ? getMentorBookings(state, activeMember.id).filter(
        (b) => b.status === "Booked"
      ).length
    : 0;
  const displayRoll = resolveDisplayRollNumber(activeMember, isGuest);

  const showBanner = (type, message) => {
    setBanner({ type, message, id: Date.now() });
  };

  const handleSelectStudent = (memberId, nextTab = null) => {
    const res = switchMember(state, memberId);
    if (res.ok) {
      setState(res.state);
      const nextMember = getMemberById(res.state, memberId);
      const nextWallet = getMemberWalletSummary(res.state, memberId);
      showBanner(
        "info",
        `Active student set to ${nextMember.name} (${nextMember.rollNumber}, ${nextWallet.balance} credits).`
      );
      if (nextTab) {
        setActiveTab(nextTab);
      }
      setMobileMenuOpen(false);
      setNowMs(Date.now());
    }
  };

  const handleNavigate = (tabId, arg = null) => {
    if (tabId === "select-student" && arg) {
      handleSelectStudent(arg);
      return;
    }
    setActiveTab(tabId);
    setMobileMenuOpen(false);
    setNowMs(Date.now());
  };

  const handleReturnToGuest = (nextTab = null) => {
    const res = enterGuestMode(state);
    if (res.ok) {
      setState(res.state);
      showBanner(
        "info",
        "Switched to Guest Mode. You can browse the marketplace freely without signing in."
      );
      if (nextTab) {
        setActiveTab(nextTab);
      }
      setMobileMenuOpen(false);
    }
  };

  const handleSignOut = () => {
    const res = enterGuestMode(state);
    if (res.ok) {
      setState(res.state);
      setActiveTab("onboarding");
      setMobileMenuOpen(false);
      showBanner(
        "info",
        "Signed out of student profile. Select another profile, create a new one, or continue as Guest."
      );
    }
  };

  const handleMemberSelectChange = (value) => {
    if (value === "__guest__") {
      handleReturnToGuest();
      return;
    }
    handleSelectStudent(value);
  };

  const handleCreateStudent = (payload) => {
    const res = createStudentProfile(state, payload);
    if (res.ok) {
      setState(res.state);
      setActiveTab("profile");
      setMobileMenuOpen(false);
      showBanner("success", res.message);
    } else {
      showBanner("error", res.error);
    }
    return res;
  };

  const handleUpdateProfile = (payload) => {
    const res = updateStudentProfile(state, payload);
    if (res.ok) {
      setState(res.state);
      showBanner("success", res.message);
    } else {
      showBanner("error", res.error);
    }
    return res;
  };

  const handleBookSlot = (offerId, slotId) => {
    if (!activeMember) {
      const msg = "Select or create a student profile to book a session.";
      showBanner("error", msg);
      return { ok: false, error: msg, state };
    }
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
    if (!activeMember) return { ok: false, error: "Select a student profile first." };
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
    if (!activeMember) return { ok: false, error: "Select a student profile first." };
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
    if (!activeMember) return { ok: false, error: "Select a student profile first." };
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
    if (!activeMember) return { ok: false, error: "Select a student profile first." };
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
      "Platform sample data restored (all balances, profiles, and slots reset)."
    );
  };

  const getNavBadge = (id) => {
    if (id === "marketplace") return state.offers.length;
    if (id === "wallet") return wallet ? `${wallet.balance} cr` : "Guest";
    if (id === "sessions") return activeMember ? `${activeLearnerCount}/3` : null;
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
              <p className="brand-sub">Peer Skill Exchange</p>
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
          <div className="nav-section-label">Platform</div>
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
          {activeMember ? (
            <>
              <div className="member-mini-card">
                <MemberAvatar member={activeMember} size="md" />
                <div style={{ minWidth: 0 }}>
                  <div className="member-mini-name">{activeMember.name}</div>
                  <div className="member-mini-meta tabular">
                    <span className="mono">{activeMember.rollNumber}</span> ·{" "}
                    {wallet.balance} cr
                  </div>
                  {displayRoll && (
                    <div className="member-mini-meta mono" style={{ fontSize: "10.5px" }}>
                      College Roll Number: {displayRoll}
                    </div>
                  )}
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleNavigate("profile")}
                >
                  Profile
                </button>
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={handleSignOut}
                >
                  <LogOut size={12} />
                  Sign Out
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="member-mini-card">
                <div className="avatar">GS</div>
                <div style={{ minWidth: 0 }}>
                  <div className="member-mini-name">Guest Mode</div>
                  <div className="member-mini-meta">Browse without sign-in</div>
                  {displayRoll && (
                    <div className="member-mini-meta mono" style={{ fontSize: "10.5px" }}>
                      College Roll Number: {displayRoll}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ width: "100%" }}
                onClick={() => handleNavigate("onboarding")}
              >
                <UserPlus size={13} />
                Select / Create Profile
              </button>
            </>
          )}

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ width: "100%", border: "1px solid var(--border)" }}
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
            <span className="roll-pill mono">
              {displayRoll ? `College Roll Number: ${displayRoll}` : "Guest Access"}
            </span>
          </div>

          <div className="topbar-controls">
            <div className="member-switcher-wrap">
              <label
                htmlFor="active-student-select"
                className="member-switcher-label"
              >
                Active Student
              </label>
              <select
                id="active-student-select"
                className="member-select"
                value={isGuest || !activeMember ? "__guest__" : activeMember.id}
                onChange={(e) => handleMemberSelectChange(e.target.value)}
              >
                <option value="__guest__">Guest Mode (Browse Only)</option>
                {state.members.map((m) => {
                  const mWallet = getMemberWalletSummary(state, m.id);
                  return (
                    <option key={m.id} value={m.id}>
                      {m.name} · {m.rollNumber} ({mWallet.balance} cr)
                    </option>
                  );
                })}
              </select>
            </div>

            <button
              type="button"
              className="theme-toggle-btn"
              aria-label={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              title={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              onClick={() =>
                setTheme((prev) => (prev === "dark" ? "light" : "dark"))
              }
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {activeMember ? (
              <button
                type="button"
                className="balance-chip tabular"
                onClick={() => handleNavigate("wallet")}
                title="Open Credit Wallet"
              >
                <Coins size={15} />
                <span>{wallet.balance} cr</span>
              </button>
            ) : (
              <button
                type="button"
                className="balance-chip"
                onClick={() => handleNavigate("onboarding")}
                title="Select or Create Student Profile"
              >
                <UserPlus size={14} />
                <span>Join / Select</span>
              </button>
            )}
          </div>
        </header>

        <main className="page-content">
          {banner && (
            <div
              className={`toast-banner ${banner.type}`}
              role={banner.type === "error" ? "alert" : "status"}
            >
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
              isGuest={isGuest}
              nowMs={nowMs}
              onNavigate={handleNavigate}
              onSelectStudent={(id) => handleSelectStudent(id)}
            />
          )}

          {activeTab === "onboarding" && (
            <OnboardingView
              state={state}
              activeMember={activeMember}
              isGuest={isGuest}
              onSelectStudent={(id) => handleSelectStudent(id, "profile")}
              onContinueAsGuest={() => handleReturnToGuest("marketplace")}
              onCreateStudent={handleCreateStudent}
            />
          )}

          {activeTab === "profile" && (
            <ProfileView
              state={state}
              activeMember={activeMember}
              isGuest={isGuest}
              onSelectStudent={(id) => handleSelectStudent(id)}
              onGoToOnboarding={() => handleNavigate("onboarding")}
              onReturnToGuest={() => handleReturnToGuest()}
              onSignOut={handleSignOut}
              onUpdateProfile={handleUpdateProfile}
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
              isGuest={isGuest}
              onSelectStudent={(id) => handleSelectStudent(id)}
              onGoToOnboarding={() => handleNavigate("onboarding")}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === "sessions" && (
            <MySessionsView
              state={state}
              activeMember={activeMember}
              isGuest={isGuest}
              nowMs={nowMs}
              onSelectStudent={(id) => handleSelectStudent(id)}
              onGoToOnboarding={() => handleNavigate("onboarding")}
              onCancelBooking={handleCancelBooking}
              onRateBooking={handleRateBooking}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === "mentor" && (
            <MentorDeskView
              state={state}
              activeMember={activeMember}
              isGuest={isGuest}
              nowMs={nowMs}
              onSelectStudent={(id) => handleSelectStudent(id)}
              onGoToOnboarding={() => handleNavigate("onboarding")}
              onNavigate={handleNavigate}
              onCreateOffer={handleCreateOffer}
              onCompleteSession={handleCompleteSession}
            />
          )}
        </main>
      </div>
    </div>
  );
}
