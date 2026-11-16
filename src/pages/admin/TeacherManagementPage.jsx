import { useState } from "react";
import toast from "react-hot-toast";
import { FaEdit } from "react-icons/fa";

import teacherService from "../../services/teacherService";
import useApi from "../../hooks/useApi";
import { asArray, displayName } from "../../utils/apiData";
import formatDate from "../../utils/formatDate";
import subjectService from "../../services/subjectService";
import usePickToLoad from "../../hooks/usePickToLoad";

import ManagePage from "../../components/ManagePage";
import FormModal from "../../components/modals/FormModal";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Button from "../../components/ui/Button";
import StatusBadge from "../../components/common/StatusBadge";

const emptyForm = {
  firstName: "",
  lastName: "",
  username: "",
  email: "",
  password: "",
  teacherId: "",
  gender: "",
  employmentDate: "",
  phoneNumber: "",
  address: "",
  qualification: "",
  specialization: "",
};

export default function TeacherManagementPage() {
  const list = usePickToLoad({
    storageKey: "teachers",
    fetcher: teacherService.list,
    groupParams: (group) =>
      group === "unassigned" || group === "inactive"
        ? { status: group }
        : { subject: group },
  });
  const { data, loading, error, refetch } = list;
  const subjectsApi = useApi(subjectService.list);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const rows = asArray(data).map((teacher) => {
    const user = teacher.user || teacher;
    const name = displayName(user);
    return {
      _id: teacher._id,
      name,
      username: user.username || "N/A",
      email: user.email || "N/A",
      teacherId: teacher.teacherId || "N/A",
      gender: teacher.gender || "N/A",
      phoneNumber: teacher.phoneNumber || user.phoneNumber || "N/A",
      qualification: teacher.qualification || "N/A",
      specialization: teacher.specialization || "N/A",
      employmentDate: formatDate(teacher.employmentDate) || "N/A",
      status: teacher.isActive === false ? "inactive" : "active",
      __doc: teacher,
      __search:
        `${name} ${user.username} ${user.email} ${teacher.teacherId} ${teacher.qualification} ${teacher.specialization}`.toLowerCase(),
    };
  });

  const filtered = list.localSearch
    ? rows.filter((row) => row.__search.includes(list.localSearch))
    : rows;

  const groupOptions = [
    ...asArray(subjectsApi.data).map((subject) => ({
      value: subject._id,
      label: subject.name,
    })),
    { value: "unassigned", label: "Unassigned (no subject yet)" },
    { value: "inactive", label: "Inactive teachers" },
  ];

  const columns = [
    { header: "Name", accessor: "name" },
    { header: "Username", accessor: "username" },
    { header: "Email", accessor: "email" },
    { header: "Teacher ID", accessor: "teacherId" },
    { header: "Gender", accessor: "gender" },
    { header: "Phone", accessor: "phoneNumber" },
    { header: "Qualification", accessor: "qualification" },
    { header: "Specialization", accessor: "specialization" },
    { header: "Employed", accessor: "employmentDate" },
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
          title="Edit teacher"
          onClick={() => openEdit(row.__doc)}
        />
      ),
    },
  ];

  const set = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  // Blank teacher ID = the server generates the next one.
  const openForm = () => {
    setSelected(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (teacher) => {
    const user = teacher.user || {};
    setSelected(teacher);
    setForm({
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      username: user.username || "",
      email: user.email || "",
      password: "",
      teacherId: teacher.teacherId || "",
      gender: teacher.gender || "",
      employmentDate: teacher.employmentDate
        ? String(teacher.employmentDate).slice(0, 10)
        : "",
      phoneNumber: teacher.phoneNumber || user.phoneNumber || "",
      address: teacher.address || "",
      qualification: teacher.qualification || "",
      specialization: teacher.specialization || "",
      isActive: teacher.isActive !== false,
    });
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      if (selected) {
        const payload = { ...form };
        Object.keys(payload).forEach((key) => {
          if (payload[key] === "") delete payload[key];
        });
        delete payload.password;
        await teacherService.update(selected._id, payload);
        toast.success("Teacher updated");
      } else {
        const payload = { ...form };
        Object.keys(payload).forEach((key) => {
          if (payload[key] === "") delete payload[key];
        });
        await teacherService.create(payload);
        toast.success("Teacher created successfully");
      }
      setFormOpen(false);
      setSelected(null);
      setForm(emptyForm);
      refetch();
    } catch {
      // handled by the axios interceptor toast (e.g. duplicate teacher ID)
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <ManagePage
        title="Teacher Management"
        subtitle="View and register teachers"
        actionLabel="Add Teacher"
        onAdd={openForm}
        pick={{
          list,
          name: "teacher-group",
          groupLabel: "Choose a subject to view...",
          options: groupOptions,
          searchPlaceholder: "Or type 2+ letters to find any teacher...",
          idleTitle: "Pick a subject to see its teachers",
          idleHint:
            "Choose a subject, Unassigned or Inactive above — or type at least 2 letters to search every teacher.",
        }}
        columns={columns}
        rows={filtered}
        loading={loading}
        error={error}
        onRetry={refetch}
        emptyTitle="No teachers found"
        emptyDescription="Register your first teacher to get started."
      />

      <FormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setSelected(null);
        }}
        title={selected ? "Edit Teacher" : "Add Teacher"}
        onSubmit={handleSubmit}
        loading={saving}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="First Name"
            name="firstName"
            value={form.firstName}
            onChange={set("firstName")}
            required
          />
          <Input
            label="Last Name"
            name="lastName"
            value={form.lastName}
            onChange={set("lastName")}
            required
          />
        </div>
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
            label="Teacher ID"
            name="teacherId"
            value={form.teacherId}
            onChange={set("teacherId")}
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
            placeholder="Select gender"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Phone Number"
            name="phoneNumber"
            value={form.phoneNumber}
            onChange={set("phoneNumber")}
          />
          <Input
            label="Employment Date"
            name="employmentDate"
            type="date"
            value={form.employmentDate}
            onChange={set("employmentDate")}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Qualification"
            name="qualification"
            value={form.qualification}
            onChange={set("qualification")}
            placeholder="e.g. B.Ed, M.Sc"
          />
          <Input
            label="Specialization"
            name="specialization"
            value={form.specialization}
            onChange={set("specialization")}
            placeholder="e.g. Mathematics"
          />
        </div>
        <Input
          label="Address"
          name="address"
          value={form.address}
          onChange={set("address")}
        />
        {selected && (
          <>
            <div className="flex items-center gap-3">
              <input
                id="teacher-active"
                type="checkbox"
                checked={form.isActive}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, isActive: e.target.checked }))
                }
                className="w-4 h-4 accent-coral"
              />
              <label htmlFor="teacher-active" className="text-sm text-primary">
                Teacher is active
              </label>
            </div>
            <p className="text-xs text-slate-gray">
              Passwords are reset from the Users page; inactive teachers can't
              sign in.
            </p>
          </>
        )}
      </FormModal>
    </>
  );
}
