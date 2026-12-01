import { useMemo, useState } from "react";
import toast from "react-hot-toast";

import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Select from "../ui/Select";
import Toggle from "../ui/Toggle";
import teacherAssignmentService from "../../services/teacherAssignmentService";
import { asArray, classLabel, displayName } from "../../utils/apiData";

const idOf = (value) => String(value?._id ?? value ?? "");

// One teacher → many classes × subjects for the current term.
// Step 1 pick → Preview (dry run) → step 2 confirm.
export default function BulkTeacherAssign({
  isOpen,
  onClose,
  onDone,
  teachers,
  classes,
  subjects,
  classSubjects,
}) {
  const [teacher, setTeacher] = useState("");
  const [classIds, setClassIds] = useState([]);
  const [subjectIds, setSubjectIds] = useState([]);
  const [replace, setReplace] = useState(false);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setTeacher("");
    setClassIds([]);
    setSubjectIds([]);
    setReplace(false);
    setPreview(null);
  };

  const close = () => {
    reset();
    onClose();
  };

  // Subjects offered by at least one picked class, with how many of them.
  const subjectOptions = useMemo(() => {
    const picked = new Set(classIds);
    const offeredIn = new Map();
    asArray(classSubjects).forEach((cs) => {
      if (cs.isActive === false || !picked.has(idOf(cs.schoolClass))) return;
      const key = idOf(cs.subject);
      offeredIn.set(key, (offeredIn.get(key) || 0) + 1);
    });
    return asArray(subjects)
      .filter((s) => offeredIn.has(idOf(s)))
      .map((s) => ({ value: idOf(s), label: s.name, count: offeredIn.get(idOf(s)) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [classIds, classSubjects, subjects]);

  const classOptions = asArray(classes).map((c) => ({
    value: idOf(c),
    label: classLabel(c),
  }));
  const teacherOptions = asArray(teachers)
    .filter((t) => t.isActive !== false)
    .map((t) => ({ value: idOf(t), label: displayName(t.user || t) }));

  const toggle = (setter) => (value) => {
    setPreview(null);
    setter((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value],
    );
  };
  const toggleClass = toggle(setClassIds);
  const toggleSubject = toggle(setSubjectIds);

  // Drop picked subjects no longer offered by any picked class.
  const offeredSubjectIds = subjectOptions.map((o) => o.value);
  const activeSubjectIds = subjectIds.filter((id) => offeredSubjectIds.includes(id));

  const allClassesPicked = classOptions.length > 0 && classIds.length === classOptions.length;
  const allSubjectsPicked =
    subjectOptions.length > 0 && activeSubjectIds.length === subjectOptions.length;

  const payload = {
    teacher,
    classes: classIds,
    subjects: activeSubjectIds,
    replace,
  };
  const canPreview = teacher && classIds.length > 0 && activeSubjectIds.length > 0;

  const runPreview = async () => {
    if (!canPreview) {
      toast.error("Pick a teacher, at least one class and one subject.");
      return;
    }
    setBusy(true);
    try {
      setPreview(await teacherAssignmentService.bulkAssign({ ...payload, dryRun: true }));
    } catch {
      // interceptor toast
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    try {
      const result = await teacherAssignmentService.bulkAssign(payload);
      const { created, reassigned } = result.counts;
      toast.success(
        `${created} assigned${reassigned ? `, ${reassigned} reassigned` : ""} to ${result.teacher.name}`,
      );
      reset();
      onDone?.();
      onClose();
    } catch {
      // interceptor toast (e.g. a slot taken meanwhile → preview again)
    } finally {
      setBusy(false);
    }
  };

  const changes = preview ? preview.counts.created + preview.counts.reassigned : 0;

  return (
    <Modal isOpen={isOpen} onClose={close} title="Bulk Assign Teacher" maxWidth="2xl">
      {!preview ? (
        <div className="space-y-4">
          <Select
            label="Teacher"
            name="bulkTeacher"
            value={teacher}
            onChange={(e) => {
              setTeacher(e.target.value);
              setPreview(null);
            }}
            options={teacherOptions}
            placeholder="Select teacher"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CheckList
              label="Classes"
              options={classOptions}
              selected={classIds}
              onToggle={toggleClass}
              allPicked={allClassesPicked}
              onToggleAll={() => {
                setPreview(null);
                setClassIds(allClassesPicked ? [] : classOptions.map((o) => o.value));
              }}
              empty="No classes yet."
            />
            <CheckList
              label="Subjects"
              options={subjectOptions.map((o) => ({
                ...o,
                hint:
                  classIds.length > 1
                    ? `${o.count} of ${classIds.length} classes`
                    : undefined,
              }))}
              selected={activeSubjectIds}
              onToggle={toggleSubject}
              allPicked={allSubjectsPicked}
              onToggleAll={() => {
                setPreview(null);
                setSubjectIds(allSubjectsPicked ? [] : subjectOptions.map((o) => o.value));
              }}
              empty={
                classIds.length === 0
                  ? "Pick classes first."
                  : "The picked classes have no subjects yet."
              }
            />
          </div>

          <div className="space-y-1">
            <Toggle
              label="Replace teachers already assigned"
              enabled={replace}
              onChange={(value) => {
                setReplace(value);
                setPreview(null);
              }}
            />
            <p className="text-xs text-slate-gray">
              Off: subjects that already have a teacher are left alone. On: they move
              to this teacher. Applies to the current term only.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <Button type="button" variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="button" onClick={runPreview} loading={busy} disabled={!canPreview}>
              Preview
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-primary">
            <span className="font-semibold">{preview.teacher.name}</span> ·{" "}
            {preview.session?.name} {preview.term?.name ? `· ${preview.term.name} term` : ""}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <Stat label="New" value={preview.counts.created} tone="text-green-600" />
            <Stat label="Reassigned" value={preview.counts.reassigned} tone="text-accent" />
            <Stat label="Skipped" value={preview.counts.skipped} tone="text-slate-gray" />
            <Stat label="Not offered" value={preview.counts.notOffered} tone="text-slate-gray" />
          </div>

          <div className="max-h-72 overflow-y-auto border border-gray-200 rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs text-slate-gray sticky top-0">
                <tr>
                  <th className="px-3 py-2">Class</th>
                  <th className="px-3 py-2">Subject</th>
                  <th className="px-3 py-2">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {preview.created.map((r) => (
                  <Row key={`c${r.schoolClass._id}${r.subject._id}`} row={r} tone="text-green-600" text="New" />
                ))}
                {preview.reassigned.map((r) => (
                  <Row
                    key={`r${r.schoolClass._id}${r.subject._id}`}
                    row={r}
                    tone="text-accent"
                    text={`Moves from ${r.previousTeacher}`}
                  />
                ))}
                {preview.skipped.map((r) => (
                  <Row key={`s${r.schoolClass._id}${r.subject._id}`} row={r} tone="text-slate-gray" text={r.reason} />
                ))}
              </tbody>
            </table>
            {changes + preview.counts.skipped === 0 && (
              <p className="p-3 text-sm text-slate-gray">Nothing to assign.</p>
            )}
          </div>

          {preview.counts.notOffered > 0 && (
            <p className="text-xs text-slate-gray">
              {preview.counts.notOffered} class/subject combination(s) skipped because
              the class doesn't offer that subject.
            </p>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <Button type="button" variant="secondary" onClick={() => setPreview(null)}>
              Back
            </Button>
            <Button type="button" onClick={confirm} loading={busy} disabled={changes === 0}>
              {changes === 0 ? "Nothing to save" : `Assign ${changes}`}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function CheckList({ label, options, selected, onToggle, allPicked, onToggleAll, empty }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-primary">
          {label} <span className="text-danger">*</span>
          {selected.length > 0 && (
            <span className="ml-1 font-normal text-slate-gray">({selected.length})</span>
          )}
        </label>
        {options.length > 0 && (
          <button
            type="button"
            onClick={onToggleAll}
            className="text-xs font-medium text-accent hover:underline"
          >
            {allPicked ? "Clear" : "Select all"}
          </button>
        )}
      </div>
      <div className="h-56 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
        {options.length === 0 ? (
          <p className="p-3 text-sm text-slate-gray">{empty}</p>
        ) : (
          options.map((option) => (
            <label
              key={option.value}
              className="flex items-center gap-3 px-3 py-2 text-sm text-primary hover:bg-gray-50 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selected.includes(option.value)}
                onChange={() => onToggle(option.value)}
                className="w-4 h-4 accent-coral"
              />
              <span className="flex-1">{option.label}</span>
              {option.hint && (
                <span className="text-xs text-slate-gray">{option.hint}</span>
              )}
            </label>
          ))
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div className="rounded-lg bg-gray-50 py-2">
      <p className={`text-lg font-semibold ${tone}`}>{value}</p>
      <p className="text-xs text-slate-gray">{label}</p>
    </div>
  );
}

function Row({ row, tone, text }) {
  return (
    <tr>
      <td className="px-3 py-2 whitespace-nowrap">{row.schoolClass.name}</td>
      <td className="px-3 py-2">{row.subject.name}</td>
      <td className={`px-3 py-2 text-xs ${tone}`}>{text}</td>
    </tr>
  );
}
