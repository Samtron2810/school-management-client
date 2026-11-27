import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { FaEdit, FaFileUpload } from "react-icons/fa";

import studentService from "../../services/studentService";
import parentService from "../../services/parentService";
import classService from "../../services/classService";
import ConfirmDeleteModal from "../../components/modals/ConfirmDeleteModal";
import useApi from "../../hooks/useApi";
import usePickToLoad from "../../hooks/usePickToLoad";
import { asArray, displayName, classLabel, compareByName } from "../../utils/apiData";

import PageHeader from "../../components/common/PageHeader";
import PickToLoadBar from "../../components/common/PickToLoadBar";
import PickPrompt from "../../components/common/PickPrompt";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import DataTable from "../../components/tables/DataTable";
import ActionButton from "../../components/buttons/ActionButton";
import { FaPlus } from "react-icons/fa";
import FormModal from "../../components/modals/FormModal";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Button from "../../components/ui/Button";
import StatusBadge from "../../components/common/StatusBadge";
import BulkStudentImport from "../../components/students/BulkStudentImport";

const emptyForm = {
  firstName: "",
  lastName: "",
  otherName: "",
  username: "",
  email: "",
  password: "",
  admissionNumber: "",
  gender: "Male",
  dateOfBirth: "",
  admissionDate: "",
};

export default function StudentManagementPage() {
  const list = usePickToLoad({
    storageKey: "students",
    fetcher: studentService.list,
    groupParams: (group) =>
      group === "unassigned" || group === "inactive"
        ? { status: group }
        : { class: group },
  });
  const { data, loading, error, refetch } = list;
  const classesApi = useApi(classService.list);
  const [formOpen, setFormOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [linkedParents, setLinkedParents] = useState({ id: null, rows: [] });
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [linkToUnlink, setLinkToUnlink] = useState(null);

  useEffect(() => {
    if (!selected) return undefined;
    let cancelled = false;
    parentService
      .getParentsOfStudent(selected._id)
      .then((res) => !cancelled && setLinkedParents({ id: selected._id, rows: asArray(res) }))
      .catch(() => !cancelled && setLinkedParents({ id: selected._id, rows: [] }));
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const loadingLinks = Boolean(selected) && linkedParents.id !== selected._id;
  const parentRows = selected && !loadingLinks ? linkedParents.rows : [];

  // Blank admission number = the server generates the next one.
  const openForm = () => {
    setSelected(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (student) => {
    const user = student.user || {};
    setSelected(student);
    setForm({
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      otherName: user.otherName || "",
      username: user.username || "",
      email: user.email || "",
      password: "",
      admissionNumber: student.admissionNumber || "",
      gender: student.gender || "Male",
      dateOfBirth: student.dateOfBirth
        ? String(student.dateOfBirth).slice(0, 10)
        : "",
      admissionDate: student.admissionDate
        ? String(student.admissionDate).slice(0, 10)
        : "",
      isActive: student.isActive !== false,
    });
    setFormOpen(true);
  };

  const rows = asArray(data).map((student) => {
    const user = student.user || student;
    const name = displayName(user);
    const className = student.currentClass
      ? classLabel(student.currentClass)
      : "Unassigned";
    return {
      _id: student._id,
      name,
      username: user.username || "N/A",
      email: user.email || "N/A",
      admissionNumber: student.admissionNumber || "N/A",
      gender: student.gender || "N/A",
      status: student.isActive === false ? "inactive" : "active",
      className,
      __doc: student,
      __search:
        `${name} ${user.username} ${user.email} ${student.admissionNumber}`.toLowerCase(),
    };
  });

  // Group mode: the search box narrows the loaded class. Search mode: the
  // server already matched, so show everything it returned.
  const filtered = list.localSearch
    ? rows.filter((row) => row.__search.includes(list.localSearch))
    : rows;

  // A→Z by surname inside each class group.
  const groups = new Map();
  [...filtered]
    .sort((a, b) =>
      compareByName(a.__doc.user || a.__doc, b.__doc.user || b.__doc),
    )
    .forEach((row) => {
      if (!groups.has(row.className)) groups.set(row.className, []);
      groups.get(row.className).push(row);
    });
  const sortedGroupNames = [...groups.keys()].sort((a, b) => {
    if (a === "Unassigned") return 1;
    if (b === "Unassigned") return -1;
    return a.localeCompare(b);
  });

  const groupOptions = [
    ...asArray(classesApi.data).map((c) => ({
      value: c._id,
      label: classLabel(c),
    })),
    { value: "unassigned", label: "Unassigned (no class yet)" },
    { value: "inactive", label: "Inactive students" },
  ];

  const columns = [
    { header: "Name", accessor: "name" },
    { header: "Username", accessor: "username" },
    { header: "Email", accessor: "email" },
    { header: "Admission No.", accessor: "admissionNumber" },
    { header: "Gender", accessor: "gender" },
    {
      header: "Status",
      accessor: "status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      header: "Actions",
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          icon={FaEdit}
          title="Edit student"
          onClick={() => openEdit(row.__doc)}
        />
      ),
    },
  ];

  const set = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async () => {
    setSaving(true);
    try {
      if (selected) {
        const payload = {
          firstName: form.firstName,
          lastName: form.lastName,
          otherName: form.otherName || undefined,
          username: form.username,
          email: form.email,
          admissionNumber: form.admissionNumber || undefined,
          gender: form.gender,
          // Blank clears a saved date of birth.
          dateOfBirth: form.dateOfBirth || null,
          admissionDate: form.admissionDate || undefined,
          isActive: form.isActive,
        };
        await studentService.update(selected._id, payload);
        toast.success("Student updated");
      } else {
        const payload = { ...form };
        Object.keys(payload).forEach((key) => {
          if (payload[key] === "") delete payload[key];
        });
        await studentService.create(payload);
        toast.success("Student created successfully");
      }
      setFormOpen(false);
      setSelected(null);
      setForm(emptyForm);
      refetch();
    } catch {
      // handled by the axios interceptor toast (e.g. duplicate username)
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Student Management"
        subtitle="View and register students, grouped by class"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" icon={FaFileUpload} onClick={() => setBulkOpen(true)}>
              Bulk Add
            </Button>
            <ActionButton label="Add Student" icon={FaPlus} onClick={openForm} />
          </div>
        }
      />

      <PickToLoadBar
        name="student-group"
        groupLabel="Choose a class to view..."
        options={groupOptions}
        list={list}
        searchPlaceholder="Or type 2+ letters to find any student..."
      />

      {list.idle ? (
        <PickPrompt
          title="Pick a class to see its students"
          hint="Choose a class, Unassigned or Inactive above — or type at least 2 letters to search every student."
          tooShort={list.tooShort}
        />
      ) : loading ? (
        <Loader text="Loading students..." />
      ) : error ? (
        <ErrorState description={error?.message} onRetry={refetch} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No students found"
          description={
            list.mode === "search"
              ? "No student matches that search."
              : "Nothing in this group."
          }
        />
      ) : (
        <div className="space-y-6">
          {list.mode === "search" && filtered.length >= 50 && (
            <p className="text-xs text-slate-gray">
              Showing the first 50 matches — type more to narrow down.
            </p>
          )}
          {sortedGroupNames.map((className) => (
            <div key={className}>
              <h3 className="text-sm font-semibold text-primary mb-2">
                {className}{" "}
                <span className="text-slate-gray font-normal">
                  ({groups.get(className).length})
                </span>
              </h3>
              <DataTable columns={columns} data={groups.get(className)} />
            </div>
          ))}
        </div>
      )}

      <BulkStudentImport
        isOpen={bulkOpen}
        onClose={() => setBulkOpen(false)}
        onDone={() => {
          refetch();
        }}
      />

      <FormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setSelected(null);
        }}
        title={selected ? "Edit Student" : "Add Student"}
        onSubmit={handleSubmit}
        loading={saving}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Surname"
            name="lastName"
            value={form.lastName}
            onChange={set("lastName")}
            required
          />
          <Input
            label="First Name"
            name="firstName"
            value={form.firstName}
            onChange={set("firstName")}
            required
          />
        </div>
        <Input
          label="Other Name"
          name="otherName"
          value={form.otherName}
          onChange={set("otherName")}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Username"
            name="username"
            value={form.username}
            onChange={set("username")}
            required
          />
          <Input
            label="Email"
            name="email"
            type="email"
            value={form.email}
            onChange={set("email")}
            required
          />
        </div>
        {!selected && (
          <Input
            label="Password"
            name="password"
            type="password"
            value={form.password}
            onChange={set("password")}
            required
          />
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Admission Number"
            name="admissionNumber"
            value={form.admissionNumber}
            onChange={set("admissionNumber")}
            placeholder="Leave blank to auto-generate"
          />
          <Select
            label="Gender"
            name="gender"
            value={form.gender}
            onChange={set("gender")}
            options={[
              { value: "Male", label: "Male" },
              { value: "Female", label: "Female" },
            ]}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Date of Birth (optional)"
            name="dateOfBirth"
            type="date"
            value={form.dateOfBirth}
            onChange={set("dateOfBirth")}
          />
          <Input
            label="Admission Date"
            name="admissionDate"
            type="date"
            value={form.admissionDate}
            onChange={set("admissionDate")}
          />
        </div>
        {selected && (
          <div className="flex items-center gap-3">
            <input
              id="student-active"
              type="checkbox"
              checked={form.isActive}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, isActive: e.target.checked }))
              }
              className="w-4 h-4 accent-coral"
            />
            <label htmlFor="student-active" className="text-sm text-primary">
              Student is active
            </label>
          </div>
        )}
        {selected && (
          <p className="text-xs text-slate-gray">
            Passwords are reset from the Users page; inactive students can't
            sign in.
          </p>
        )}
        {selected && (
          <div className="border-t border-gray-100 pt-4 mt-4">
            <h4 className="text-sm font-semibold text-primary mb-2">
              Linked Parents
            </h4>
            {loadingLinks ? (
              <p className="text-xs text-slate-gray">Loading links...</p>
            ) : parentRows.length === 0 ? (
              <p className="text-xs text-slate-gray">
                No linked parents found.
              </p>
            ) : (
              <ul className="space-y-2">
                {parentRows.map((item) => (
                  <li
                    key={item._id}
                    className="flex items-center justify-between p-2 rounded-lg bg-gray-50 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-primary">
                        {displayName(item.parent?.user || item.parent)}
                      </span>{" "}
                      ({item.relationship || "Guardian"})
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-danger border-danger hover:bg-danger/5 py-1 px-2 text-[10px]"
                      onClick={() => {
                        setLinkToUnlink(item);
                        setUnlinkOpen(true);
                      }}
                    >
                      Unlink
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </FormModal>

      <ConfirmDeleteModal
        isOpen={unlinkOpen}
        onClose={() => {
          setUnlinkOpen(false);
          setLinkToUnlink(null);
        }}
        onConfirm={async () => {
          if (!linkToUnlink) return;
          try {
            await parentService.removeLink(linkToUnlink._id);
            toast.success("Parent unlinked successfully");
            const updated = await parentService.getParentsOfStudent(
              selected._id,
            );
            setLinkedParents({ id: selected._id, rows: asArray(updated) });
          } catch {
            toast.error("Failed to unlink parent");
          } finally {
            setUnlinkOpen(false);
            setLinkToUnlink(null);
          }
        }}
        title="Unlink Parent"
        message={`Are you sure you want to unlink ${displayName(linkToUnlink?.parent?.user || linkToUnlink?.parent)} from this student?`}
      />
    </>
  );
}
