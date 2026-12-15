import React, { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  GraduationCap,
  LogIn,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { SEMESTERS } from "../config.js";
import { getMemberWalletSummary } from "../engine/skillSwapEngine.js";
import MemberAvatar from "./MemberAvatar.jsx";

export default function OnboardingView({
  state,
  activeMember,
  isGuest,
  onSelectStudent,
  onContinueAsGuest,
  onCreateStudent,
}) {
  const [name, setName] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState(SEMESTERS[2]);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [skillsToTeach, setSkillsToTeach] = useState("");
  const [skillsToLearn, setSkillsToLearn] = useState("");
  const [bio, setBio] = useState("");
  const [formError, setFormError] = useState("");

  const handlePhotoUpload = (e) => {
    setFormError("");
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Please choose a valid image file (PNG, JPG, or WebP).");
      return;
    }
    if (file.size > 400 * 1024) {
      setFormError("Profile image must be under 400 KB for local browser storage.");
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

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    setFormError("");
    const res = onCreateStudent({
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
      setFormError(res.error);
      return;
    }
    setName("");
    setRollNumber("");
    setCourse("");
    setAvatarUrl("");
    setSkillsToTeach("");
    setSkillsToLearn("");
    setBio("");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div className="section-header">
        <div>
          <h1 className="section-title">Student Onboarding &amp; Access</h1>
          <p className="section-subtitle">
            Select an existing student profile, register a new student with 10
            starting time credits, or continue browsing as a guest.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onContinueAsGuest}
        >
          <Compass size={15} />
          Continue as Guest
          <ArrowRight size={14} />
        </button>
      </div>

      <div className="onboarding-grid">
        <section className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
            <div>
              <h2 style={{ margin: "0 0 4px", fontSize: "16px", fontWeight: 700 }}>
                Select Existing Student Profile
              </h2>
              <p style={{ margin: 0, fontSize: "12.5px", color: "var(--text-muted)" }}>
                Instant local profile switching — no password or OTP required.
              </p>
            </div>
            <span className="badge badge-neutral tabular">
              <Users size={12} />
              {state.members.length} profiles
            </span>
          </div>

          <div className="student-directory-list">
            {state.members.map((member) => {
              const wallet = getMemberWalletSummary(state, member.id);
              const isCurrent = !isGuest && activeMember?.id === member.id;
              const teachPreview = (member.skillsToTeach || []).slice(0, 3);

              return (
                <div
                  key={member.id}
                  className={`student-directory-card ${isCurrent ? "active" : ""}`}
                >
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "12px", minWidth: 0 }}>
                    <MemberAvatar member={member} size="md" />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
                        <span style={{ fontWeight: 700, fontSize: "14px" }}>
                          {member.name}
                        </span>
                        <span className="mono badge badge-neutral">
                          {member.rollNumber}
                        </span>
                        {isCurrent && (
                          <span className="badge badge-success">
                            <CheckCircle2 size={11} />
                            Active
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: "12.5px", color: "var(--text-secondary)", marginTop: "2px" }}>
                        <GraduationCap size={12} style={{ verticalAlign: "-1px", marginRight: "4px" }} />
                        {member.course} · {member.semester}
                      </div>
                      {teachPreview.length > 0 && (
                        <div className="skill-tag-row" style={{ marginTop: "7px" }}>
                          {teachPreview.map((skill) => (
                            <span key={skill} className="skill-chip">
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px", flexShrink: 0 }}>
                    <span className="credit-pill">{wallet.balance} cr</span>
                    <button
                      type="button"
                      className={`btn btn-sm ${isCurrent ? "btn-secondary" : "btn-primary"}`}
                      onClick={() => onSelectStudent(member.id)}
                    >
                      <LogIn size={13} />
                      {isCurrent ? "Open Profile" : "Use Profile"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div
            style={{
              padding: "12px 14px",
              borderRadius: "10px",
              background: "var(--bg)",
              border: "1px solid var(--border)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <div style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
              Just exploring? Browse the full Skill Marketplace without creating an account.
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onContinueAsGuest}
            >
              Continue as Guest
            </button>
          </div>
        </section>

        <section className="card card-pad">
          <h2 style={{ margin: "0 0 4px", fontSize: "16px", fontWeight: 700 }}>
            Create Student Profile
          </h2>
          <p style={{ margin: "0 0 16px", fontSize: "12.5px", color: "var(--text-muted)" }}>
            New students start with 10 time credits and unique roll number verification.
          </p>

          <form
            onSubmit={handleCreateSubmit}
            style={{ display: "flex", flexDirection: "column", gap: "12px" }}
            noValidate
          >
            {formError && (
              <div className="inline-alert error" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: "1px" }} />
                <span>{formError}</span>
              </div>
            )}

            <div className="form-two-col">
              <div className="field-group">
                <label className="field-label" htmlFor="reg-name">
                  Full Name *
                </label>
                <input
                  id="reg-name"
                  type="text"
                  className="input"
                  placeholder="e.g. Aarav Mehta"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="reg-roll">
                  College Roll Number *
                </label>
                <input
                  id="reg-roll"
                  type="text"
                  className="input mono"
                  placeholder="e.g. 24BCS145"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                />
              </div>
            </div>

            <div className="form-two-col">
              <div className="field-group">
                <label className="field-label" htmlFor="reg-course">
                  Course / Branch *
                </label>
                <input
                  id="reg-course"
                  type="text"
                  className="input"
                  placeholder="e.g. B.Tech Computer Science"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="reg-semester">
                  Current Semester *
                </label>
                <select
                  id="reg-semester"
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
              <label className="field-label" htmlFor="reg-avatar-url">
                Profile Picture (optional URL or upload)
              </label>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                <input
                  id="reg-avatar-url"
                  type="url"
                  className="input"
                  style={{ flex: "1 1 180px", minWidth: 0 }}
                  placeholder="https://... (optional)"
                  value={avatarUrl.startsWith("data:") ? "" : avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                />
                <label htmlFor="reg-avatar-file" className="btn btn-secondary btn-sm" style={{ cursor: "pointer" }}>
                  <Upload size={13} />
                  Upload
                </label>
                <input
                  id="reg-avatar-file"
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
                    aria-label="Clear profile photo"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="reg-teach">
                Skills You Can Teach (comma-separated) *
              </label>
              <input
                id="reg-teach"
                type="text"
                className="input"
                placeholder="e.g. Python, SQL, Tailwind CSS"
                value={skillsToTeach}
                onChange={(e) => setSkillsToTeach(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="reg-learn">
                Skills You Want to Learn (comma-separated)
              </label>
              <input
                id="reg-learn"
                type="text"
                className="input"
                placeholder="e.g. Figma, Public Speaking, Docker"
                value={skillsToLearn}
                onChange={(e) => setSkillsToLearn(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="reg-bio">
                Short Bio (optional)
              </label>
              <textarea
                id="reg-bio"
                rows={2}
                className="textarea"
                placeholder="Share your learning goals or mentoring focus..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary">
              <UserPlus size={15} />
              Create Student Profile (+10 Credits)
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
