import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  Award,
  BookOpen,
  Calendar,
  Compass,
  Edit3,
  GraduationCap,
  LogOut,
  Save,
  Star,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { INSTITUTION_ROLL_NUMBER, SEMESTERS } from "../config.js";
import { getStudentDashboardStats } from "../engine/skillSwapEngine.js";
import MemberAvatar from "./MemberAvatar.jsx";
import StudentAccessRequired from "./StudentAccessRequired.jsx";

export default function ProfileView({
  state,
  activeMember,
  isGuest,
  onSelectStudent,
  onGoToOnboarding,
  onReturnToGuest,
  onSignOut,
  onUpdateProfile,
  onNavigate,
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState(SEMESTERS[0]);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [skillsToTeach, setSkillsToTeach] = useState("");
  const [skillsToLearn, setSkillsToLearn] = useState("");
  const [bio, setBio] = useState("");
  const [editError, setEditError] = useState("");

  useEffect(() => {
    setEditing(false);
    setEditError("");
  }, [activeMember?.id, isGuest]);

  const startEditing = () => {
    if (!activeMember) return;
    setName(activeMember.name || "");
    setRollNumber(activeMember.rollNumber || "");
    setCourse(activeMember.course || "");
    setSemester(activeMember.semester || SEMESTERS[0]);
    setAvatarUrl(activeMember.avatarUrl || "");
    setSkillsToTeach((activeMember.skillsToTeach || []).join(", "));
    setSkillsToLearn((activeMember.skillsToLearn || []).join(", "));
    setBio(activeMember.bio || "");
    setEditError("");
    setEditing(true);
  };

  const handlePhotoUpload = (e) => {
    setEditError("");
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setEditError("Please upload a valid image file.");
      return;
    }
    if (file.size > 400 * 1024) {
      setEditError("Profile picture must be under 400 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e) => {
    e.preventDefault();
    setEditError("");
    const res = onUpdateProfile({
      memberId: activeMember.id,
      name,
      rollNumber,
      course,
      semester,
      avatarUrl,
      skillsToTeach,
      skillsToLearn,
      bio,
    });
    if (!res.ok) {
      setEditError(res.error);
      return;
    }
    setEditing(false);
  };

  if (isGuest || !activeMember) {
    const roll = String(INSTITUTION_ROLL_NUMBER || "").trim();
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
        <div className="section-header">
          <div>
            <h1 className="section-title">Student Profile</h1>
            <p className="section-subtitle">
              Select an existing student profile or register a new profile to
              access your personalized dashboard.
            </p>
          </div>
          {roll && (
            <span className="roll-highlight mono">
              <GraduationCap size={13} />
              College Roll Number: {roll}
            </span>
          )}
        </div>
        <StudentAccessRequired
          state={state}
          title="No Student Profile Selected"
          description="You are currently browsing in Guest Mode. Choose any student profile below or create your own to manage your profile, track sessions, and exchange credits."
          onSelectStudent={onSelectStudent}
          onGoToOnboarding={onGoToOnboarding}
          onNavigateMarketplace={() => onNavigate("marketplace")}
        />
      </div>
    );
  }

  const stats = getStudentDashboardStats(state, activeMember.id);
  const mentorOffers = state.offers.filter((o) => o.mentorId === activeMember.id);
  const globalRoll = String(INSTITUTION_ROLL_NUMBER || "").trim();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div className="section-header">
        <div>
          <h1 className="section-title">Student Profile</h1>
          <p className="section-subtitle">
            Academic identity, skill exchange summary, and account settings for{" "}
            <strong>{activeMember.name}</strong>.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {!editing && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={startEditing}
            >
              <Edit3 size={14} />
              Edit Profile
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onGoToOnboarding}
          >
            <ArrowLeftRight size={14} />
            Switch Student
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onReturnToGuest}
          >
            <Compass size={14} />
            Guest Mode
          </button>
          <button
            type="button"
            className="btn btn-danger-outline btn-sm"
            onClick={onSignOut}
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </div>

      <section className="card card-pad">
        {editing ? (
          <form
            onSubmit={handleSave}
            style={{ display: "flex", flexDirection: "column", gap: "14px" }}
            noValidate
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 700 }}>
                Edit Student Profile
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditing(false)}
              >
                <X size={15} />
                Cancel
              </button>
            </div>

            {editError && (
              <div className="inline-alert error" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: "1px" }} />
                <span>{editError}</span>
              </div>
            )}

            <div className="form-two-col">
              <div className="field-group">
                <label className="field-label" htmlFor="edit-name">
                  Full Name *
                </label>
                <input
                  id="edit-name"
                  type="text"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="edit-roll">
                  College Roll Number *
                </label>
                <input
                  id="edit-roll"
                  type="text"
                  className="input mono"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                />
              </div>
            </div>

            <div className="form-two-col">
              <div className="field-group">
                <label className="field-label" htmlFor="edit-course">
                  Course / Branch *
                </label>
                <input
                  id="edit-course"
                  type="text"
                  className="input"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="edit-semester">
                  Current Semester *
                </label>
                <select
                  id="edit-semester"
                  className="select"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                >
                  {SEMESTERS.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="edit-avatar-url">
                Profile Picture (URL or Upload)
              </label>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                <input
                  id="edit-avatar-url"
                  type="url"
                  className="input"
                  style={{ flex: "1 1 220px", minWidth: 0 }}
                  placeholder="https://... or upload an image"
                  value={avatarUrl.startsWith("data:") ? "" : avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                />
                <label htmlFor="edit-avatar-file" className="btn btn-secondary btn-sm" style={{ cursor: "pointer" }}>
                  <Upload size={13} />
                  Upload
                </label>
                <input
                  id="edit-avatar-file"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={handlePhotoUpload}
                />
                {avatarUrl && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setAvatarUrl("")}
                  >
                    Remove Photo
                  </button>
                )}
              </div>
            </div>

            <div className="form-two-col">
              <div className="field-group">
                <label className="field-label" htmlFor="edit-teach">
                  Skills You Can Teach *
                </label>
                <input
                  id="edit-teach"
                  type="text"
                  className="input"
                  value={skillsToTeach}
                  onChange={(e) => setSkillsToTeach(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="edit-learn">
                  Skills Interested In Learning
                </label>
                <input
                  id="edit-learn"
                  type="text"
                  className="input"
                  value={skillsToLearn}
                  onChange={(e) => setSkillsToLearn(e.target.value)}
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="edit-bio">
                Bio
              </label>
              <textarea
                id="edit-bio"
                rows={2}
                className="textarea"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditing(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                <Save size={14} />
                Save Profile Changes
              </button>
            </div>
          </form>
        ) : (
          <div className="profile-hero-row">
            <div style={{ display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap" }}>
              <MemberAvatar member={activeMember} size="lg" />
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "4px" }}>
                  <h2 style={{ margin: 0, fontSize: "21px", fontWeight: 700 }}>
                    {activeMember.name}
                  </h2>
                  <span className="roll-highlight mono">
                    <GraduationCap size={13} />
                    College Roll Number: {globalRoll || activeMember.rollNumber}
                  </span>
                  {globalRoll && globalRoll !== activeMember.rollNumber && (
                    <span className="badge badge-neutral mono">
                      Profile Roll: {activeMember.rollNumber}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: "13.5px", fontWeight: 600, color: "var(--primary-hover)", marginBottom: "6px" }}>
                  {activeMember.course} · {activeMember.semester}
                </div>
                <p style={{ margin: 0, fontSize: "13.5px", color: "var(--text-secondary)", maxWidth: "64ch" }}>
                  {activeMember.bio}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">
            <span>Credit Balance</span>
            <Wallet size={15} color="var(--primary)" />
          </div>
          <div className="stat-value tabular">{stats.wallet.balance} cr</div>
          <div className="stat-foot">
            Reconciled from {stats.wallet.transactionCount} ledger entries
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Completed Sessions</span>
            <Award size={15} color="var(--success)" />
          </div>
          <div className="stat-value tabular">{stats.totalCompleted}</div>
          <div className="stat-foot">
            {stats.completedAsMentor} taught · {stats.completedAsLearner} attended
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Upcoming Sessions</span>
            <Calendar size={15} color="var(--primary)" />
          </div>
          <div className="stat-value tabular">{stats.totalUpcoming}</div>
          <div className="stat-foot">
            {stats.upcomingAsLearner}/3 learner · {stats.upcomingAsMentor} mentor
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Student Mentor Rating</span>
            <Star size={15} className="star-filled" />
          </div>
          <div className="stat-value tabular">
            {stats.averageRating !== null ? `${stats.averageRating.toFixed(1)} / 5` : "New"}
          </div>
          <div className="stat-foot">
            {stats.ratingCount} learner review{stats.ratingCount === 1 ? "" : "s"} across {stats.offerCount} offer{stats.offerCount === 1 ? "" : "s"}
          </div>
        </div>
      </section>

      <section className="overview-two-col">
        <div className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, fontSize: "15.5px", fontWeight: 700 }}>
              Skills Offered &amp; Teaching Focus
            </h3>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate("mentor")}
            >
              Mentor Desk
            </button>
          </div>

          <div>
            <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-muted)", marginBottom: "8px" }}>
              Declared Teaching Skills
            </div>
            <div className="skill-tag-row">
              {(activeMember.skillsToTeach || []).length > 0 ? (
                activeMember.skillsToTeach.map((skill) => (
                  <span key={skill} className="badge badge-primary">
                    {skill}
                  </span>
                ))
              ) : (
                <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                  No teaching skills added yet.
                </span>
              )}
            </div>
          </div>

          <div>
            <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-muted)", marginBottom: "8px" }}>
              Published Marketplace Offers ({mentorOffers.length})
            </div>
            {mentorOffers.length === 0 ? (
              <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                No published offers yet. Create one in Mentor Desk to start earning credits.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                {mentorOffers.map((offer) => (
                  <div
                    key={offer.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "8px 11px",
                      borderRadius: "8px",
                      border: "1px solid var(--border)",
                      background: "var(--bg)",
                    }}
                  >
                    <span style={{ fontWeight: 600, fontSize: "13px" }}>{offer.title}</span>
                    <span className="credit-pill" style={{ fontSize: "11.5px" }}>
                      {offer.credits} cr
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, fontSize: "15.5px", fontWeight: 700 }}>
              Skills Interested In Learning
            </h3>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate("marketplace")}
            >
              <BookOpen size={13} />
              Find Mentors
            </button>
          </div>

          <div className="skill-tag-row">
            {(activeMember.skillsToLearn || []).length > 0 ? (
              activeMember.skillsToLearn.map((skill) => (
                <span key={skill} className="badge badge-success">
                  {skill}
                </span>
              ))
            ) : (
              <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                No learning interests listed yet. Click Edit Profile to add skills you want to learn.
              </span>
            )}
          </div>

          <div
            style={{
              marginTop: "auto",
              padding: "12px 14px",
              borderRadius: "9px",
              border: "1px solid var(--border)",
              background: "var(--bg)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            <div style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
              Need to check all bookings or cancel an upcoming session?
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate("sessions")}
            >
              Open My Sessions
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
