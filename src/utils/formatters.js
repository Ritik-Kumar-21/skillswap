export function formatDateTime(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatSlotRange(startIso, durationMinutes) {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return "Invalid slot";
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);

  const dayPart = start.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const startTime = start.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  const endTime = end.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${dayPart} · ${startTime} – ${endTime}`;
}

export function formatRelativeTime(isoString, nowMs = Date.now()) {
  const targetMs = Date.parse(isoString);
  if (Number.isNaN(targetMs)) return "";
  const diffMin = Math.round((targetMs - nowMs) / 60000);
  const absMin = Math.abs(diffMin);

  let label;
  if (absMin < 60) {
    label = `${absMin}m`;
  } else if (absMin < 24 * 60) {
    const hrs = Math.floor(absMin / 60);
    const mins = absMin % 60;
    label = mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  } else {
    const days = Math.floor(absMin / (24 * 60));
    const hrs = Math.floor((absMin % (24 * 60)) / 60);
    label = hrs > 0 ? `${days}d ${hrs}h` : `${days}d`;
  }

  return diffMin >= 0 ? `in ${label}` : `${label} ago`;
}

export function toDateTimeLocalValue(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function exportTransactionsToCsv(transactions, memberName) {
  const headers = [
    "Transaction ID",
    "Date",
    "Type",
    "Amount",
    "Skill",
    "Booking ID",
    "Running Balance",
    "Note",
  ];
  const escape = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const rows = transactions.map((tx) =>
    [
      tx.id,
      new Date(tx.createdAt).toISOString(),
      tx.type,
      tx.amount,
      tx.skillTitle || "",
      tx.bookingId || "",
      tx.balanceAfter ?? "",
      tx.note || "",
    ]
      .map(escape)
      .join(",")
  );
  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeName = memberName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  link.href = url;
  link.download = `skillswap-ledger-${safeName}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
