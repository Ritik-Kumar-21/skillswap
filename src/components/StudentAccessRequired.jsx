import React from "react";
import { ArrowRight, LogIn, UserPlus } from "lucide-react";
import { getMemberWalletSummary } from "../engine/skillSwapEngine.js";
import MemberAvatar from "./MemberAvatar.jsx";

export default function StudentAccessRequired({
  state,
  title,
  description,
  onSelectStudent,
  onGoToOnboarding,
  onNavigateMarketplace,
}) {
  return (
    <div className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "14px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <span className="badge badge-primary" style={{ marginBottom: "8px" }}>
            Guest Browsing Active
          </span>
          <h2 style={{ margin: "0 0 4px", fontSize: "19px", fontWeight: 700 }}>
            {title}
          </h2>
          <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "13.5px", maxWidth: "60ch" }}>
            {description}
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onGoToOnboarding}
          >
            <UserPlus size={14} />
            Create Student Profile
          </button>
          {onNavigateMarketplace && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onNavigateMarketplace}
            >
              Browse Marketplace
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      <div>
        <div
          style={{
            fontSize: "12px",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            color: "var(--text-muted)",
            marginBottom: "10px",
          }}
        >
          Quick Select an Existing Student Profile
        </div>
        <div className="student-quick-grid">
          {state.members.map((member) => {
            const wallet = getMemberWalletSummary(state, member.id);
            return (
              <button
                key={member.id}
                type="button"
                className="student-pick-card"
                onClick={() => onSelectStudent(member.id)}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                  <MemberAvatar member={member} size="sm" />
                  <div style={{ textAlign: "left", minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: "13px", color: "var(--text)" }}>
                      {member.name}
                    </div>
                    <div style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>
                      <span className="mono">{member.rollNumber}</span> · {member.semester}
                    </div>
                  </div>
                </div>
                <span className="badge badge-neutral tabular" style={{ flexShrink: 0 }}>
                  <LogIn size={11} />
                  {wallet.balance} cr
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
