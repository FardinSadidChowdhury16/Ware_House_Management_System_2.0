import { httpClient } from "../../../core/api/httpClient.js";

function normalizeOrganization(o) {
  return {
    ...o,
    id: String(o.id),
    name: o.name || "",
    address: o.address || "—",
    contact_person_name: o.contact_person_name || "—",
    contact_number: o.contact_number || "—",
    email: o.email || "—",
    status: o.status === true || o.status === "Active" ? "Active" : "Inactive",
    isActive: o.status === true || o.status === "Active",
    created_at: o.created_at || null,
    updated_at: o.updated_at || null,
  };
}

export const organizationsApi = {
  async listOrganizations(params = {}) {
    const { data } = await httpClient.get("/organizations", { params });
    const rawList = Array.isArray(data) ? data : data?.items || [];
    return rawList.map(normalizeOrganization);
  },

  async createOrganization(payload) {
    const body = {
      name: payload.name.trim(),
      address: payload.address?.trim() || null,
      contact_person_name: payload.contact_person_name?.trim() || null,
      contact_number: payload.contact_number?.trim() || null,
      email: payload.email?.trim() || null,
    };
    const { data } = await httpClient.post("/organizations", body);
    return normalizeOrganization(data);
  },

  async updateOrganization(id, payload) {
    const body = {
      name: payload.name?.trim(),
      address: payload.address !== undefined ? payload.address?.trim() || null : undefined,
      contact_person_name:
        payload.contact_person_name !== undefined
          ? payload.contact_person_name?.trim() || null
          : undefined,
      contact_number:
        payload.contact_number !== undefined
          ? payload.contact_number?.trim() || null
          : undefined,
      email: payload.email !== undefined ? payload.email?.trim() || null : undefined,
    };
    Object.keys(body).forEach((k) => body[k] === undefined && delete body[k]);

    const { data } = await httpClient.put(`/organizations/${id}`, body);
    return normalizeOrganization(data);
  },

  async toggleOrganizationStatus(id) {
    const { data } = await httpClient.patch(`/organizations/${id}/toggle-status`);
    return normalizeOrganization(data);
  },
};
