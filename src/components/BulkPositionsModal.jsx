import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import reportCardService from "../services/reportCardService";
import { displayName } from "../utils/apiData";

import Modal from "./ui/Modal";
import Button from "./ui/Button";

const isValid = (v, max) => {
  const t = String(v).trim();
  if (t === "") return true; // empty = automatic
  const n = Number(t);
  return Number.isInteger(n) && n >= 1 && n <= max;
};

// Admin: edit every student's position in one go. Anything above 12 is not
// allowed; blank rows fall back to the automatic (capped) position.
export default function BulkPositionsModal({
  isOpen,
  onClose,
  classId,
  period,
  students,
  max = 12,
  onSaved,
}) {
  const [values, setValues] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const next = {};
    students.forEach((row) => {
      next[row.student._id] = row.position?.value ?? "";
    });
    setValues(next);
  }, [isOpen, students]);

  const changed = useMemo(
    () =>
      students.filter(
        (row) =>
          String(values[row.student._id] ?? "").trim() !==
          String(row.position?.value ?? ""),
      ),
    [students, values],
  );
  const hasInvalid = changed.some((row) => !isValid(values[row.student._id], max));

  const setValue = (id, v) => setValues((prev) => ({ ...prev, [id]: v }));

  const run = async (payload, message) => {
    setSaving(true);
    try {
      await reportCardService.bulkSetPositions(classId, {
        ...payload,
        ...period,
      });
      toast.success(message);
      await onSaved();
      onClose();
    } catch {
      // handled by the axios interceptor toast
    } finally {
      setSaving(false);
    }
  };

  const save = () =>
    run(
      {
        positions: changed.map((row) => {
          const t = String(values[row.student._id]).trim();
          return { student: row.student._id, position: t === "" ? null : Number(t) };
        }),
      },
      `${changed.length} position${changed.length === 1 ? "" : "s"} saved`,
    );

  const reset = () => {
    if (!window.confirm("Remove every edited position in this class?")) return;
    run({ reset: true }, "Positions reset to automatic");
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Positions" maxWidth="2xl">
      <p className="text-xs text-slate-gray mb-3">
        Highest position is {max}. Blank = automatic. Change only the
        rows you need.
      </p>

      <div className="max-h-[55vh] overflow-y-auto rounded-lg border border-gray-200 divide-y divide-gray-100">
        {students.map((row, i) => {
          const id = row.student._id;
          const v = values[id] ?? "";
          const edited = String(v).trim() !== String(row.position?.value ?? "");
          return (
            <label
              key={id}
              className={`flex items-center gap-3 px-3 py-2 ${
                edited ? "bg-accent/5" : ""
              }`}
            >
              <span className="w-6 text-xs text-slate-gray tabular-nums">
                {i + 1}
              </span>
              <span className="flex-1 text-sm text-primary truncate">
                {displayName(row.student.user) || "Student"}
              </span>
              <input
                type="number"
                min="1"
                max={max}
                step="1"
                inputMode="numeric"
                aria-label={`Position for ${displayName(row.student.user)}`}
                value={v}
                onChange={(e) => setValue(id, e.target.value)}
                placeholder="auto"
                className={`w-20 px-2 py-1 rounded-lg border text-sm text-center text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent ${
                  isValid(v, max) ? "border-gray-200" : "border-danger"
                }`}
              />
            </label>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mt-4">
        <Button variant="ghost" size="sm" onClick={reset} disabled={saving}>
          Reset all to automatic
        </Button>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={save}
            loading={saving}
            disabled={changed.length === 0 || hasInvalid}
          >
            Save{changed.length ? ` (${changed.length})` : ""}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
