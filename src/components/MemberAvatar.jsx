import React, { useState } from "react";

export default function MemberAvatar({ member, size = "md" }) {
  const [imgFailed, setImgFailed] = useState(false);

  const sizeClass =
    size === "sm" ? "avatar-sm" : size === "lg" ? "avatar-lg" : "";

  if (member?.avatarUrl && !imgFailed) {
    return (
      <img
        src={member.avatarUrl}
        alt={member.name || "Student avatar"}
        className={`avatar avatar-img ${sizeClass}`}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <div className={`avatar ${sizeClass}`} aria-hidden="true">
      {member?.initials || "GS"}
    </div>
  );
}
