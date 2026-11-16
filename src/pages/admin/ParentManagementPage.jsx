import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { FaEdit, FaLink } from "react-icons/fa";

import parentService from "../../services/parentService";
import studentService from "../../services/studentService";
import ConfirmDeleteModal from "../../components/modals/ConfirmDeleteModal";
import useApi from "../../hooks/useApi";
import { asArray, displayName } from "../../utils/apiData";
import classService from "../../services/classService";
import usePickToLoad from "../../hooks/usePickToLoad";
import { classLabel } from "../../utils/apiData";

import ManagePage from "../../components/ManagePage";
import FormModal from "../../components/modals/FormModal";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Textarea from "../../components/ui/Textarea";
import Button from "../../components/ui/Button";
import StatusBadge from "../../components/common/StatusBadge";

const emptyForm = {
  firstName: "",
  lastName: "",
  username: "",
  email: "",
  password: "",
  parentId: "",
  gender: "",
  occupation: "",
  workplace: "",
  address: "",
};

const emptyLinkForm = { parent: "", student: "", relationship: "" };

export default function ParentManagementPage() {
  const list = usePickToLoad({
    storageKey: "parents",
    fetcher: parentService.list,
    groupParams: (group) =>
      group === "nochild" || group === "inactive"
        ? { status: group }
        : { class: group },
  });
  const { data, loading, error, refetch } = list;
  const classesApi = useApi(classService.list);
  const [formOpen, setFormOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  // The link picker needs full lists — fetched only when the modal opens.
  const studentsApi = useApi(studentService.list, [], { skip: !linkOpen });
  const allParentsApi = useApi(parentService.list, [], { skip: !linkOpen });
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [linkForm, setLinkForm] = useState(emptyLinkForm);
  const [saving, setSaving] = useState(false);
  const [linkedStudents, setLinkedStudents] = useState({ id: null, rows: [] });
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [linkToUnlink, setLinkToUnlink] = useState(null);

  useEffect(() => {
    if (!selected) return undefined;
    let cancelled = false;
    parentService
      .getChildren(selected._id)
      .then((res) => !cancelled && setLinkedStudents({ id: selected._id, rows: asArray(res) }))
      .catch(() => !cancelled && setLinkedStudents({ id: selected._id, rows: [] }));
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const loadingLinks = Boolean(selected) && linkedStudents.id !== selected._id;
  const childRows = selected && !loadingLinks ? linkedStudents.rows : [];

  // Blank parent ID = the server generates the next one.
  const openForm = () => {
    setSelected(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (parent) => {
    const user = parent.user || {};
    setSelected(parent);
    setForm({
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      username: user.username || "",
      email: user.email || "",
      password: "",
      parentId: parent.parentId || "",
      gender: parent.gender || "",
      occupation: parent.occupation || "",
      workplace: parent.workplace || "",
      address: parent.address || "",
      isActive: parent.isActive !== false,
    });
    setFormOpen(true);
  };

  const rows = asArray(data).map((parent) => {
    const user = parent.user || parent;
    const name = displayName(user);
    return {
      _id: parent._id,
      name,
      username: user.username || "N/A",
      email: user.email || "N/A",
      occupation: parent.occupation || "N/A",
      workplace: parent.workplace || "N/A",
      status: parent.isActive === false ? "inactive" : "active",
      __doc: parent,
      __search:
        `${name} ${user.username} ${user.email} ${parent.occupation}`.toLowerCase(),
    };
  });

  const filtered = list.localSearch
    ? rows.filter((row) => row.__search.includes(list.localSearch))
    : rows;

  const groupOptions = [
    ...asArray(classesApi.data).map((c) => ({
      value: c._id,
      label: `Parents of ${classLabel(c)}`,
    })),
    { value: "nochild", label: "No child linked yet" },
    { value: "inactive", label: "Inactive parents" },
  ];

  const parentOptions = asArray(allParentsApi.data).map((parent) => ({
    value: parent._id,
    label: displayName(parent.user || parent),
  }));
  const studentOptions = asArray(studentsApi.data).map((student) => ({
    value: student._id,
    label: displayName(student.user || student),
  }));

  const columns = [
    { header: "Name", accessor: "name" },
    { header: "Username", accessor: "username" },
    { header: "Email", accessor: "email" },
    { header: "Occupation", accessor: "occupation" },
    { header: "Workplace", accessor: "workplace" },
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
          title="Edit parent"
          onClick={() => openEdit(row.__doc)}
        />
      ),
    },
  ];

  const set = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  const setLink = (field) => (e) =>
    setLinkForm((prev) => ({ ...prev, [field]: e.target.value }));

  const submit = async () => {
    setSaving(true);
    try {
      if (selected) {
        const payload = { ...form };
        Object.keys(payload).forEach((key) => {
          if (payload[key] === "") delete payload[key];
        });
        delete payload.password;
        await parentService.update(selected._id, payload);
        toast.success("Parent updated");
      } else {
        const payload = { ...form };
        Object.keys(payload).forEach((key) => {
          if (payload[key] === "") delete payload[key];
        });
        await parentService.create(payload);
        toast.success("Parent created successfully");
      }
      setFormOpen(false);
      setSelected(null);
      setForm(emptyForm);
      refetch();
    } catch {
      // handled by the axios interceptor toast (e.g. duplicate parent ID)
    } finally {
      setSaving(false);
    }
  };

  const submitLink = async () => {
    setSaving(true);
    try {
      const payload = { ...linkForm };
      if (!payload.relationship) delete payload.relationship;
      await parentService.linkStudent(payload);
      toast.success("Parent linked to student");
      setLinkOpen(false);
      setLinkForm(emptyLinkForm);
      if (!list.idle) refetch();
    } catch {
      // handled by the axios interceptor toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <ManagePage
        title="Parent Management"
        subtitle="View parents and link them to students"
        actionLabel="Add Parent"
        onAdd={openForm}
        pick={{
          list,
          name: "parent-group",
          groupLabel: "Choose a class to view its parents...",
          options: groupOptions,
          searchPlaceholder: "Or type 2+ letters to find any parent...",
          idleTitle: "Pick a class to see its parents",
          idleHint:
            "Choose a class, No child linked or Inactive above — or type at least 2 letters to search every parent.",
        }}
        columns={columns}
        rows={filtered}
        loading={loading}
        error={error}
        onRetry={refetch}
        emptyTitle="No parents found"
        emptyDescription="Register your first parent to get started."
        toolbar={
          <Button
            variant="outline"
            icon={FaLink}
            onClick={() => setLinkOpen(true)}
          >
            Link to Student
          </Button>
        }
      />

      <FormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setSelected(null);
        }}
        title={selected ? "Edit Parent" : "Add Parent"}
        onSubmit={submit}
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
            label="Parent ID"
            name="parentId"
            value={form.parentId}
            onChange={set("parentId")}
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
            label="Occupation"
            name="occupation"
            value={form.occupation}
            onChange={set("occupation")}
          />
          <Input
            label="Workplace"
            name="workplace"
            value={form.workplace}
            onChange={set("workplace")}
          />
        </div>
        <Textarea
          label="Address"
          name="address"
          value={form.address}
          onChange={set("address")}
          rows={2}
        />
        {selected && (
          <div className="flex items-center gap-3">
            <input
              id="parent-active"
              type="checkbox"
              checked={form.isActive}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, isActive: e.target.checked }))
              }
              className="w-4 h-4 accent-coral"
            />
            <label htmlFor="parent-active" className="text-sm text-primary">
              Parent is active
            </label>
          </div>
        )}
        {selected && (
          <div className="border-t border-gray-100 pt-4 mt-4">
            <h4 className="text-sm font-semibold text-primary mb-2">
              Linked Students
            </h4>
            {loadingLinks ? (
              <p className="text-xs text-slate-gray">Loading links...</p>
            ) : childRows.length === 0 ? (
              <p className="text-xs text-slate-gray">
                No linked students found.
              </p>
            ) : (
              <ul className="space-y-2">
                {childRows.map((item) => (
                  <li
                    key={item._id}
                    className="flex items-center justify-between p-2 rounded-lg bg-gray-50 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-primary">
                        {displayName(item.student?.user || item.student)}
                      </span>{" "}
                      ({item.relationship || "Child"})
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

      <FormModal
        isOpen={linkOpen}
        onClose={() => setLinkOpen(false)}
        title="Link Parent to Student"
        onSubmit={submitLink}
        loading={saving}
      >
        <Select
          label="Parent"
          name="parent"
          value={linkForm.parent}
          onChange={setLink("parent")}
          options={parentOptions}
          placeholder="Select parent"
          required
        />
        <Select
          label="Student"
          name="student"
          value={linkForm.student}
          onChange={setLink("student")}
          options={studentOptions}
          placeholder="Select student"
          required
        />
        <Input
          label="Relationship"
          name="relationship"
          value={linkForm.relationship}
          onChange={setLink("relationship")}
          placeholder="e.g. Father, Mother, Guardian"
        />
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
            toast.success("Student unlinked successfully");
            const updated = await parentService.getChildren(selected._id);
            setLinkedStudents({ id: selected._id, rows: asArray(updated) });
          } catch {
            toast.error("Failed to unlink student");
          } finally {
            setUnlinkOpen(false);
            setLinkToUnlink(null);
          }
        }}
        title="Unlink Student"
        message={`Are you sure you want to unlink ${displayName(linkToUnlink?.student?.user || linkToUnlink?.student)} from this parent?`}
      />
    </>
  );
}
