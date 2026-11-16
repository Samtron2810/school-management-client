import { useState } from "react";
import toast from "react-hot-toast";
import { FaEdit, FaTrashAlt } from "react-icons/fa";

import classSubjectService from "../../services/classSubjectService";
import classService from "../../services/classService";
import subjectService from "../../services/subjectService";
import usePickToLoad from "../../hooks/usePickToLoad";
import useApi from "../../hooks/useApi";
import { asArray, classLabel } from "../../utils/apiData";

import ManagePage from "../../components/ManagePage";
import FormModal from "../../components/modals/FormModal";
import ConfirmDeleteModal from "../../components/modals/ConfirmDeleteModal";
import Select from "../../components/ui/Select";
import Button from "../../components/ui/Button";
import Toggle from "../../components/ui/Toggle";

const emptyForm = { schoolClass: "", subject: "", isCompulsory: true };
const emptyBulkForm = { schoolClass: "", subjects: [], isCompulsory: true };

export default function ClassSubjectPage() {
  const list = usePickToLoad({
    storageKey: "class-subjects",
    fetcher: classSubjectService.list,
    groupParams: (group) => ({ class: group }),
    globalSearch: false,
  });
  const { data, loading, error, refetch } = list;
  const classesApi = useApi(classService.list);
  const subjectsApi = useApi(subjectService.list);

  const [formOpen, setFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkForm, setBulkForm] = useState(emptyBulkForm);
  const [bulkSaving, setBulkSaving] = useState(false);
  // Subjects already linked to the class picked in the bulk modal.
  const activeClass = bulkOpen
    ? bulkForm.schoolClass
    : formOpen
      ? form.schoolClass
      : "";
  const linkedApi = useApi(
    () => classSubjectService.list({ class: activeClass }),
    [activeClass],
    { skip: !activeClass },
  );

  const rows = asArray(data).map((link) => {
    const schoolClass = link.schoolClass;
    const subject = link.subject;
    const cls = classLabel(schoolClass);
    const subj = subject?.name || "N/A";
    return {
      _id: link._id,
      class: cls,
      subject: subj,
      code: subject?.code || "N/A",
      compulsory: link.isCompulsory === false ? "Elective" : "Compulsory",
      __doc: link,
      __search: `${cls} ${subj} ${subject?.code}`.toLowerCase(),
    };
  });

  const filtered = list.localSearch
    ? rows.filter((row) => row.__search.includes(list.localSearch))
    : rows;

  const classOptions = asArray(classesApi.data).map((schoolClass) => ({
    value: schoolClass._id,
    label: classLabel(schoolClass),
  }));
  const subjectOptions = asArray(subjectsApi.data).map((subject) => ({
    value: subject._id,
    label: subject.name,
  }));

  const columns = [
    { header: "Class", accessor: "class" },
    { header: "Subject", accessor: "subject" },
    { header: "Subject Code", accessor: "code" },
    { header: "Type", accessor: "compulsory" },
    {
      header: "Actions",
      render: (row) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            icon={FaEdit}
            title="Edit class subject"
            onClick={() => openEdit(row.__doc)}
          />
          <Button
            variant="ghost"
            size="sm"
            icon={FaTrashAlt}
            title="Remove class subject"
            onClick={() => {
              setSelected(row.__doc);
              setDeleteOpen(true);
            }}
          />
        </div>
      ),
    },
  ];

  const set = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const openCreate = () => {
    setSelected(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (link) => {
    setSelected(link);
    setForm({
      schoolClass: link.schoolClass?._id || link.schoolClass || "",
      subject: link.subject?._id || link.subject || "",
      isCompulsory: link.isCompulsory !== false,
      isActive: link.isActive !== false,
    });
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      if (selected) {
        await classSubjectService.update(selected._id, {
          schoolClass: form.schoolClass,
          subject: form.subject,
          isCompulsory: form.isCompulsory,
          isActive: form.isActive,
        });
        toast.success("Class subject updated");
      } else {
        await classSubjectService.create({
          schoolClass: form.schoolClass,
          subject: form.subject,
          isCompulsory: form.isCompulsory,
        });
        toast.success("Subject linked to class");
      }
      setFormOpen(false);
      setSelected(null);
      setForm(emptyForm);
      refetch();
    } catch {
      // handled by the axios interceptor toast (e.g. pair already linked)
    } finally {
      setSaving(false);
    }
  };

  const linkedIds = new Set(
    activeClass
      ? asArray(linkedApi.data).map((l) => String(l.subject?._id ?? l.subject))
      : [],
  );
  const bulkOptions = subjectOptions.filter((o) => !linkedIds.has(String(o.value)));

  // Single form: hide linked subjects, but keep the one being edited.
  const editedSubject = selected
    ? String(selected.subject?._id ?? selected.subject)
    : "";
  const singleOptions = subjectOptions.filter(
    (o) =>
      !linkedIds.has(String(o.value)) || String(o.value) === editedSubject,
  );

  const toggleBulkSubject = (subjectId) => {
    setBulkForm((prev) => {
      const exists = prev.subjects.includes(subjectId);
      return {
        ...prev,
        subjects: exists
          ? prev.subjects.filter((id) => id !== subjectId)
          : [...prev.subjects, subjectId],
      };
    });
  };

  const openBulk = () => {
    setBulkForm(emptyBulkForm);
    setBulkOpen(true);
  };

  const handleBulkSubmit = async () => {
    if (!bulkForm.schoolClass || bulkForm.subjects.length === 0) {
      toast.error("Select a class and at least one subject.");
      return;
    }
    setBulkSaving(true);
    try {
      const result = await classSubjectService.bulkCreate({
        schoolClass: bulkForm.schoolClass,
        subjects: bulkForm.subjects,
        isCompulsory: bulkForm.isCompulsory,
      });
      toast.success(
        `${result?.length ?? bulkForm.subjects.length} subject(s) linked`,
      );
      setBulkOpen(false);
      setBulkForm(emptyBulkForm);
      refetch();
    } catch {
      // handled by the axios interceptor toast; batch fully rolled back on any failure
    } finally {
      setBulkSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await classSubjectService.remove(selected._id);
      toast.success("Class subject removed");
      setDeleteOpen(false);
      setSelected(null);
      refetch();
    } catch {
      // server blocks removing a link referenced by lessons/assessments
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <ManagePage
        title="Class Subjects"
        subtitle="Subjects assigned to each class"
        actionLabel="Link Class Subject"
        onAdd={openCreate}
        pick={{
          list,
          name: "classsubject-class",
          groupLabel: "Choose a class to view...",
          options: classOptions,
          idleTitle: "Pick a class to see its subjects",
          idleHint: "Choose a class above to load the subjects linked to it.",
        }}
        toolbar={
          <Button variant="secondary" onClick={openBulk}>
            Bulk Link Subjects
          </Button>
        }
        columns={columns}
        rows={filtered}
        loading={loading}
        error={error}
        onRetry={refetch}
        emptyTitle="No class subjects found"
        emptyDescription="Link a subject to a class to get started."
      />

      <FormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setSelected(null);
        }}
        title={selected ? "Edit Class Subject" : "Link Class Subject"}
        onSubmit={handleSubmit}
        loading={saving}
      >
        <Select
          label="Class"
          name="schoolClass"
          value={form.schoolClass}
          onChange={(e) =>
            setForm((prev) => ({
              ...prev,
              schoolClass: e.target.value,
              subject: "",
            }))
          }
          options={classOptions}
          placeholder="Select class"
          required
        />
        <Select
          label="Subject"
          name="subject"
          value={form.subject}
          onChange={set("subject")}
          options={form.schoolClass ? singleOptions : []}
          disabled={!form.schoolClass}
          placeholder={
            !form.schoolClass
              ? "Pick a class first"
              : linkedApi.loading
                ? "Loading..."
                : "Select subject"
          }
          required
        />
        <Toggle
          label="Compulsory subject"
          enabled={form.isCompulsory}
          onChange={(value) =>
            setForm((prev) => ({ ...prev, isCompulsory: value }))
          }
        />
        {selected && (
          <Toggle
            label="Active"
            enabled={form.isActive}
            onChange={(value) =>
              setForm((prev) => ({ ...prev, isActive: value }))
            }
          />
        )}
      </FormModal>

      <ConfirmDeleteModal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Remove Class Subject"
        message={`Remove ${selected?.subject?.name || "this subject"} from ${classLabel(selected?.schoolClass)}? The server will refuse while lessons or assessments reference the link.`}
      />

      <FormModal
        isOpen={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Bulk Link Subjects to Class"
        onSubmit={handleBulkSubmit}
        loading={bulkSaving}
        submitLabel={`Link ${bulkForm.subjects.length || ""} Subject${bulkForm.subjects.length === 1 ? "" : "s"}`}
      >
        <Select
          label="Class"
          name="bulkSchoolClass"
          value={bulkForm.schoolClass}
          onChange={(e) =>
            setBulkForm((prev) => ({
              ...prev,
              schoolClass: e.target.value,
              subjects: [],
            }))
          }
          options={classOptions}
          placeholder="Select class"
          required
        />
        <div className="space-y-1">
          <label className="block text-sm font-medium text-primary">
            Subjects <span className="text-danger">*</span>
          </label>
          <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
            {!bulkForm.schoolClass ? (
              <p className="p-3 text-sm text-slate-gray">Pick a class first.</p>
            ) : linkedApi.loading ? (
              <p className="p-3 text-sm text-slate-gray">Loading subjects...</p>
            ) : bulkOptions.length === 0 ? (
              <p className="p-3 text-sm text-slate-gray">
                Every subject is already linked to this class.
              </p>
            ) : (
              bulkOptions.map((option) => (
                <label
                  key={option.value}
                  className="flex items-center gap-3 px-3 py-2 text-sm text-primary hover:bg-gray-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={bulkForm.subjects.includes(option.value)}
                    onChange={() => toggleBulkSubject(option.value)}
                    className="w-4 h-4 accent-coral"
                  />
                  {option.label}
                </label>
              ))
            )}
          </div>
        </div>
        <Toggle
          label="Compulsory subjects"
          enabled={bulkForm.isCompulsory}
          onChange={(value) =>
            setBulkForm((prev) => ({ ...prev, isCompulsory: value }))
          }
        />
        <p className="text-xs text-slate-gray">
          If any selected subject can't be linked (already linked, etc.), the
          whole batch is rolled back and nothing is saved.
        </p>
      </FormModal>
    </>
  );
}
