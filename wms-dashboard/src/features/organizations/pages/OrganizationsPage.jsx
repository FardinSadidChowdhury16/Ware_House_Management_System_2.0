import { useMemo, useState } from "react";
import {
  Landmark,
  Plus,
  Edit2,
  ChevronDown,
  Phone,
  Mail,
  MapPin,
  Power,
  Eye,
  User,
} from "lucide-react";
import {
  Card,
  PrimaryButton,
  Th,
  Td,
  StatCard,
  TextInput,
  Modal,
  Select,
  SearchBox,
  Toolbar,
  EmptyTable,
  useConfirm,
  useToast,
  ExportCSVButton,
} from "../../../components/ui/index.js";
import { Field } from "../../../components/ui/Field.jsx";
import { StatusPill } from "../../../components/ui/StatusPill.jsx";
import { useOrganizations } from "../hooks/useOrganizations.js";
import { useAuth } from "../../auth/hooks/useAuth.js";
import { hasPermission } from "../../../components/layout/navigationConfig.js";

export function OrganizationsPage() {
  const { isAdmin, user } = useAuth();
  const canWrite =
    isAdmin ||
    hasPermission(user, "customer_write") ||
    hasPermission(user, "supplier_write");
  const { confirm } = useConfirm();
  const { toast } = useToast();

  const {
    organizations,
    isLoading,
    createOrganization,
    updateOrganization,
    toggleOrganizationStatus,
  } = useOrganizations();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showModal, setShowModal] = useState(false);
  const [editingOrg, setEditingOrg] = useState(null);
  const [viewingOrg, setViewingOrg] = useState(null);
  const [openActionMenuId, setOpenActionMenuId] = useState(null);

  const [form, setForm] = useState({
    name: "",
    address: "",
    contact_person_name: "",
    contact_number: "",
    email: "",
  });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const stats = useMemo(() => {
    const total = organizations.length;
    const active = organizations.filter((o) => o.status === "Active").length;
    return { total, active };
  }, [organizations]);

  const filtered = useMemo(() => {
    return organizations.filter((o) => {
      const matchStatus = statusFilter === "All" || o.status === statusFilter;
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        o.name.toLowerCase().includes(q) ||
        (o.address && o.address.toLowerCase().includes(q)) ||
        (o.contact_person_name && o.contact_person_name.toLowerCase().includes(q)) ||
        (o.contact_number && o.contact_number.toLowerCase().includes(q)) ||
        (o.email && o.email.toLowerCase().includes(q));
      return matchStatus && matchSearch;
    });
  }, [organizations, statusFilter, search]);

  const openCreateModal = () => {
    setEditingOrg(null);
    setForm({
      name: "",
      address: "",
      contact_person_name: "",
      contact_number: "",
      email: "",
    });
    setFormError("");
    setShowModal(true);
  };

  const openEditModal = (org) => {
    setEditingOrg(org);
    setForm({
      name: org.name,
      address: org.address !== "—" ? org.address : "",
      contact_person_name:
        org.contact_person_name !== "—" ? org.contact_person_name : "",
      contact_number: org.contact_number !== "—" ? org.contact_number : "",
      email: org.email !== "—" ? org.email : "",
    });
    setFormError("");
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) {
      setFormError("Organization name is required.");
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      if (editingOrg) {
        await updateOrganization({ id: editingOrg.id, data: form });
        toast.success("Organization updated successfully.");
      } else {
        await createOrganization(form);
        toast.success("Organization created successfully.");
      }
      setShowModal(false);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      const msg = Array.isArray(detail)
        ? detail.map((d) => d.msg || JSON.stringify(d)).join(", ")
        : detail || err?.message || "Failed to save organization.";
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (org) => {
    const nextAction = org.status === "Active" ? "deactivate" : "activate";
    const ok = await confirm({
      title: `${org.status === "Active" ? "Deactivate" : "Activate"} Organization`,
      message: `Are you sure you want to ${nextAction} "${org.name}"?`,
      confirmText: org.status === "Active" ? "Deactivate" : "Activate",
      variant: org.status === "Active" ? "danger" : "default",
    });
    if (!ok) return;

    try {
      await toggleOrganizationStatus(org.id);
      toast.success(`Organization ${nextAction}d.`);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Failed to update status.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <StatCard
          label="Total Organizations"
          value={stats.total}
          subtext="All registered organizations"
          icon={Landmark}
        />
        <StatCard
          label="Active Organizations"
          value={stats.active}
          subtext="Currently active"
          icon={Landmark}
        />
      </div>

      <Toolbar
        action={
          <div className="flex items-center gap-2">
            <ExportCSVButton
              filename="organizations"
              columns={[
                { label: "ID", key: "id" },
                { label: "Organization Name", key: "name" },
                { label: "Address", key: "address" },
                { label: "Contact Person", key: "contact_person_name" },
                { label: "Number", key: "contact_number" },
                { label: "Email", key: "email" },
                { label: "Status", key: "status" },
              ]}
              data={filtered}
            />
            {canWrite && (
              <PrimaryButton icon={Plus} onClick={openCreateModal}>
                Add Organization
              </PrimaryButton>
            )}
          </div>
        }
      >
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search by org name, address, contact person, number, email..."
        />
        <Select
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "All", label: "All Status" },
            { value: "Active", label: "Active" },
            { value: "Inactive", label: "Inactive" },
          ]}
          className="w-auto min-w-32 text-xs py-1.5"
        />
      </Toolbar>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <Th>ID</Th>
                <Th>Organization Name</Th>
                <Th>Address</Th>
                <Th>Contact Person</Th>
                <Th>Number</Th>
                <Th>Email</Th>
                <Th>Status</Th>
                <Th>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((org) => (
                <tr key={org.id} className="hover:bg-slate-50/50">
                  <Td>
                    <span className="text-xs wms-mono text-slate-500 font-medium">
                      #{org.id}
                    </span>
                  </Td>
                  <Td>
                    <p className="font-semibold text-slate-900 text-sm">{org.name}</p>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1.5 text-xs text-slate-700 max-w-xs truncate">
                      <MapPin size={12} className="text-slate-400 shrink-0" />
                      <span className="truncate">{org.address || "—"}</span>
                    </div>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1.5 text-xs text-slate-700">
                      <User size={12} className="text-slate-400 shrink-0" />
                      <span>{org.contact_person_name || "—"}</span>
                    </div>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1.5 text-xs text-slate-700">
                      <Phone size={12} className="text-slate-500 shrink-0" />
                      <span className="wms-mono">{org.contact_number || "—"}</span>
                    </div>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1.5 text-xs text-slate-700">
                      <Mail size={12} className="text-slate-500 shrink-0" />
                      <span>{org.email || "—"}</span>
                    </div>
                  </Td>
                  <Td>
                    <StatusPill status={org.status} />
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingOrg(org)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded transition-colors cursor-pointer"
                      >
                        <Eye size={12} />
                        View
                      </button>

                      {canWrite && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenActionMenuId((id) => (id === org.id ? null : org.id))
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 rounded transition-colors cursor-pointer"
                          >
                            <Edit2 size={12} />
                            <span>Edit</span>
                            <ChevronDown size={12} />
                          </button>

                          {openActionMenuId === org.id && (
                            <div className="absolute right-0 top-full z-20 mt-1 w-44 rounded-md border border-slate-200 bg-white p-1 text-left shadow-lg">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionMenuId(null);
                                  openEditModal(org);
                                }}
                                className="flex w-full items-center gap-2 rounded px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <Edit2 size={13} />
                                Edit details
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionMenuId(null);
                                  handleToggleStatus(org);
                                }}
                                className={`flex w-full items-center gap-2 rounded px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer ${
                                  org.status === "Active"
                                    ? "text-red-700"
                                    : "text-emerald-700"
                                }`}
                              >
                                <Power size={13} />
                                {org.status === "Active" ? "Deactivate" : "Activate"}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <EmptyTable
                  cols={8}
                  message={isLoading ? "Loading organizations..." : "No organizations found."}
                />
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create / Edit Modal */}
      {showModal && (
        <Modal
          title={editingOrg ? "Edit Organization" : "Add Organization"}
          onClose={() => setShowModal(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-sm text-slate-500 hover:text-slate-700 px-3.5 py-2"
                disabled={submitting}
              >
                Cancel
              </button>
              <PrimaryButton onClick={handleSubmit} disabled={submitting}>
                {submitting
                  ? "Saving..."
                  : editingOrg
                  ? "Save Changes"
                  : "Create Organization"}
              </PrimaryButton>
            </>
          }
        >
          {formError && (
            <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-xs text-red-600 font-medium rounded">
              {formError}
            </div>
          )}
          <div className="space-y-4">
            <Field label="Organization Name *">
              <TextInput
                value={form.name}
                onChange={(v) => setForm({ ...form, name: v })}
                placeholder="e.g. Acme Telecom Ltd."
              />
            </Field>
            <Field label="Address">
              <TextInput
                value={form.address}
                onChange={(v) => setForm({ ...form, address: v })}
                placeholder="e.g. House 12, Road 5, Banani, Dhaka"
              />
            </Field>
            <Field label="Contact Person Name">
              <TextInput
                value={form.contact_person_name}
                onChange={(v) => setForm({ ...form, contact_person_name: v })}
                placeholder="e.g. Md. Karim"
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Contact Number">
                <TextInput
                  value={form.contact_number}
                  onChange={(v) => setForm({ ...form, contact_number: v })}
                  placeholder="e.g. +88017XXXXXXXX"
                />
              </Field>
              <Field label="Email">
                <TextInput
                  type="email"
                  value={form.email}
                  onChange={(v) => setForm({ ...form, email: v })}
                  placeholder="e.g. contact@org.com"
                />
              </Field>
            </div>
          </div>
        </Modal>
      )}

      {/* View Modal */}
      {viewingOrg && (
        <Modal
          title={viewingOrg.name}
          onClose={() => setViewingOrg(null)}
          footer={
            <PrimaryButton onClick={() => setViewingOrg(null)}>Close</PrimaryButton>
          }
        >
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Status</span>
              <StatusPill status={viewingOrg.status} />
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 gap-4">
              <span className="text-slate-500 shrink-0">Address</span>
              <span className="text-slate-900 text-right">{viewingOrg.address}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Contact Person</span>
              <span className="text-slate-900 font-medium">
                {viewingOrg.contact_person_name}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Contact Number</span>
              <span className="text-slate-900 wms-mono">{viewingOrg.contact_number}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-500">Email</span>
              <span className="text-slate-900">{viewingOrg.email}</span>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
