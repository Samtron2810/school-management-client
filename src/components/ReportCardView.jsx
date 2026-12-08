import { useState } from "react";

import { asArray, displayName, classLabel } from "../utils/apiData";
import Card from "./ui/Card";
import Badge from "./ui/Badge";
import Button from "./ui/Button";
import Textarea from "./ui/Textarea";
import GradeBadge from "./GradeBadge";
import DataTable from "./tables/DataTable";

const COMMENT_MAX_LENGTH = 500;

// Position in class: the automatic rank by average, or the number staff set.
// Read-only unless `onSave(number | "")` is passed (staff views); saving an
// empty value restores the automatic position.
function PositionCard({ position, onSave }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  const current = position?.value ?? null;
  const source = position?.source;
  const max = position?.max ?? 12;
  if (!onSave && current === null) return null;

  const save = async (next) => {
    setSaving(true);
    try {
      await onSave(next);
      setEditing(false);
    } catch {
      // handled by the axios interceptor toast
    } finally {
      setSaving(false);
    }
  };

  const trimmed = String(value).trim();
  const invalid =
    trimmed !== "" &&
    (!Number.isInteger(Number(trimmed)) ||
      Number(trimmed) < 1 ||
      Number(trimmed) > max);

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-slate-gray">Position</p>
        {onSave && source === "override" && <Badge variant="info">Edited</Badge>}
      </div>

      {editing ? (
        <div className="mt-2 space-y-2">
          <input
            type="number"
            min="1"
            max={max}
            step="1"
            autoFocus
            aria-label="Position"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. 3"
            className={`w-full px-3 py-1.5 rounded-lg border text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent ${
              invalid ? "border-danger" : "border-gray-200"
            }`}
          />
          <p className="text-xs text-slate-gray">
            Highest number allowed is {max}. Leave empty to use the automatic position.
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              loading={saving}
              disabled={invalid}
              onClick={() => save(trimmed)}
            >
              Save
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={saving}
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className="text-2xl font-bold text-primary mt-1">
            {current ?? "—"}
          </p>
          {onSave && (
            <div className="flex flex-wrap gap-2 mt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setValue(current ?? "");
                  setEditing(true);
                }}
              >
                Edit
              </Button>
              {source === "override" && (
                <Button
                  variant="ghost"
                  size="sm"
                  loading={saving}
                  onClick={() => save("")}
                  title="Remove the edited position and use the automatic one"
                >
                  Use automatic
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

// Teacher's comment: filled automatically from the average, or the staff
// override. Read-only unless `onSave(text)` is passed (staff views); saving
// an empty text restores the automatic comment.
function TeacherComment({ comment, onSave }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  const text = comment?.text || "";
  const source = comment?.source;
  if (!onSave && !text) return null;

  const save = async (next) => {
    setSaving(true);
    try {
      await onSave(next);
      setEditing(false);
    } catch {
      // handled by the axios interceptor toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-semibold text-primary">
            Teacher's Comment
          </h3>
          {onSave && source === "override" && (
            <Badge variant="info">Edited</Badge>
          )}
          {onSave && source === "auto" && <Badge>Automatic</Badge>}
        </div>
        {onSave && !editing && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setValue(text);
                setEditing(true);
              }}
            >
              Edit
            </Button>
            {source === "override" && (
              <Button
                variant="ghost"
                size="sm"
                loading={saving}
                onClick={() => save("")}
                title="Remove the edited comment and use the automatic one"
              >
                Use automatic
              </Button>
            )}
          </div>
        )}
      </div>

      {editing ? (
        <div className="space-y-3">
          <Textarea
            name="teacherComment"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            rows={3}
            placeholder="Write a comment for this student"
            error={
              value.length > COMMENT_MAX_LENGTH
                ? `Keep it under ${COMMENT_MAX_LENGTH} characters`
                : undefined
            }
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-gray">
              {value.length}/{COMMENT_MAX_LENGTH} · leave empty to use the
              automatic comment
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={saving}
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                loading={saving}
                disabled={value.length > COMMENT_MAX_LENGTH}
                onClick={() => save(value)}
              >
                Save
              </Button>
            </div>
          </div>
        </div>
      ) : text ? (
        <p className="text-sm text-primary whitespace-pre-line">{text}</p>
      ) : (
        <p className="text-sm text-slate-gray">
          No comment yet. It fills in automatically once every subject has
          scores, or you can write one.
        </p>
      )}
    </Card>
  );
}

// Renders the /report-cards/:studentId payload:
// { student, enrollment{schoolClass}, session, term,
//   summary: { subjectCount, totalScore, totalMaxMarks, averagePercentage,
//              gradeDistribution, attendance: {...} },
//   subjects: [<SubjectScore, populated classSubject.subject/schoolClass>],
//   isPublished }
export default function ReportCardView({
  card,
  onSaveComment,
  onSavePosition,
}) {
  if (!card) return null;

  const student = card.student || {};
  const user = student.user || student;
  const name = displayName(user) || "N/A";
  const cls = classLabel(card.enrollment?.schoolClass);
  const summary = card.summary || {};
  const attendance = summary.attendance || {};
  const subjects = asArray(card.subjects);
  const gradeDistribution = summary.gradeDistribution || {};

  const columns = [
    {
      header: "Subject",
      accessor: "subject",
      render: (row) => row.classSubject?.subject?.name || "N/A",
    },
    {
      header: "Score",
      accessor: "score",
      render: (row) => `${row.total ?? 0} / ${row.totalMaxMarks ?? 0}`,
    },
    {
      header: "%",
      accessor: "percentage",
      render: (row) => `${row.percentage ?? 0}%`,
    },
    {
      header: "Grade",
      accessor: "grade",
      render: (row) => <GradeBadge grade={row.grade} />,
    },
    { header: "Remark", accessor: "remark" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 rounded-xl bg-accent-light">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-primary">{name}</h3>
            {card.isPublished ? (
              <Badge variant="success">Published</Badge>
            ) : (
              <Badge variant="warning">Draft</Badge>
            )}
          </div>
          <p className="text-sm text-slate-gray">
            {student.admissionNumber
              ? `Adm. No: ${student.admissionNumber} · `
              : ""}
            {cls}
          </p>
        </div>
        <div className="text-sm text-slate-gray">
          <p>
            Session:{" "}
            <span className="font-medium text-primary">
              {card.session?.name || "N/A"}
            </span>
          </p>
          <p>
            Term:{" "}
            <span className="font-medium text-primary">
              {card.term?.name || "N/A"}
            </span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <p className="text-sm text-slate-gray">Subjects</p>
          <p className="text-2xl font-bold text-primary mt-1">
            {summary.subjectCount ?? subjects.length}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-slate-gray">Total Score</p>
          <p className="text-2xl font-bold text-primary mt-1">
            {summary.totalScore ?? 0} / {summary.totalMaxMarks ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-slate-gray">Average</p>
          <p className="text-2xl font-bold text-accent mt-1">
            {summary.averagePercentage ?? 0}%
          </p>
        </Card>
        <PositionCard position={card.position} onSave={onSavePosition} />
        <Card>
          <p className="text-sm text-slate-gray">Attendance</p>
          <p className="text-2xl font-bold text-primary mt-1">
            {attendance.attendancePercentage ?? 0}%
          </p>
        </Card>
      </div>

      <div>
        <h2 className="text-base font-semibold text-primary mb-3">
          Subject Results
        </h2>
        <DataTable columns={columns} data={subjects} pageSize={20} />
      </div>

      <TeacherComment comment={card.teacherComment} onSave={onSaveComment} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <h3 className="text-base font-semibold text-primary mb-3">
            Grade Distribution
          </h3>
          <div className="flex flex-wrap gap-2">
            {Object.entries(gradeDistribution).map(([grade, count]) => (
              <span key={grade} className="text-sm text-slate-gray">
                <GradeBadge grade={grade} /> × {count}
              </span>
            ))}
          </div>
        </Card>
        <Card>
          <h3 className="text-base font-semibold text-primary mb-3">
            Attendance Summary
          </h3>
          <div className="flex flex-wrap gap-2 text-sm text-slate-gray">
            <Badge variant="success">Present: {attendance.present ?? 0}</Badge>
            <Badge variant="danger">Absent: {attendance.absent ?? 0}</Badge>
            <Badge variant="warning">Late: {attendance.late ?? 0}</Badge>
            <Badge variant="info">Excused: {attendance.excused ?? 0}</Badge>
            <span className="ml-1 text-slate-gray">
              of {attendance.total ?? 0} records
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}
