// Helpers for working with this API's payload shapes.
// List endpoints return either a plain array or { data: [], pagination } —
// these normalize both cases defensively.

export function asArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.data)) return payload.data;
  return [];
}

export function getPagination(payload) {
  return payload && payload.pagination ? payload.pagination : null;
}

// Populated refs (e.g. teacher.user) may render as {_id: "..."} if not
// populated — resolve to the plain id.
export function idOf(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value._id || value.id || "";
}

// Full display name for user docs: "Surname Firstname Othername".
// Built from the parts when present so a stale cached `name`/`fullName`
// never shows the old order.
export function formatFullName(user) {
  if (!user || typeof user !== "object") return "";
  return [user.lastName, user.firstName, user.otherName]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

export function displayName(user) {
  if (!user || typeof user !== "object") return user || "";
  return formatFullName(user) || user.fullName || user.name || "";
}

// A→Z by surname, then first name, then other name (case-insensitive).
const nameCollator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

export function compareByName(a, b) {
  const part = (user, key) => String(user?.[key] ?? "").trim();
  return (
    nameCollator.compare(part(a, "lastName"), part(b, "lastName")) ||
    nameCollator.compare(part(a, "firstName"), part(b, "firstName")) ||
    nameCollator.compare(part(a, "otherName"), part(b, "otherName"))
  );
}

// Human-readable class label: "JSS 1 A", "SSS 2", etc.
export function classLabel(schoolClass) {
  if (!schoolClass) return "N/A";
  if (typeof schoolClass === "string") return schoolClass;
  const name = schoolClass.className || schoolClass.name || "";
  const arm = schoolClass.arm || "";
  return [name, arm].filter(Boolean).join(" ").trim() || "N/A";
}

// Safe teacher name display - handles string IDs and unpopulated refs
// Returns display name or "N/A" if teacher cannot be resolved
export function teacherNameDisplay(teacher) {
  if (!teacher) return "N/A";
  if (typeof teacher === "string") return "N/A"; // ID only, cannot display
  return displayName(teacher.user || teacher) || "N/A";
}
