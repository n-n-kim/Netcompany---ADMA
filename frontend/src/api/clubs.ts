import { apiRequest } from "../lib/api";

export type ClubStatus = "Active" | "Inactive";

export interface Club {
  id: string;
  name: string;
  code: string;
  status: ClubStatus;
  members: number;
  created: string;
  description: string;
}

export interface ClubInput {
  name: string;
  code: string;
  description: string;
  status: ClubStatus;
}

export interface ClubListParams {
  search?: string;
  status?: ClubStatus;
  page: number;
  limit: number;
}

export interface ClubPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ClubListResult {
  data: Club[];
  meta: ClubPaginationMeta;
}

type ClubApiStatus = "ACTIVE" | "INACTIVE";

interface ClubApiRecord {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  status: ClubApiStatus;
  members?: number;
  memberCount?: number;
  created?: string;
  createdAt?: string;
  _count?: {
    users?: number;
    members?: number;
  };
}

interface ApiEnvelope<T> {
  data: T;
}

interface ClubListApiResponse {
  data: ClubApiRecord[];
  meta: ClubPaginationMeta;
}

export const usesClubsApi = import.meta.env.VITE_DATA_SOURCE?.toLowerCase() === "api";

function unwrap<T>(payload: T | ApiEnvelope<T>): T {
  if (payload && typeof payload === "object" && "data" in payload) {
    return (payload as ApiEnvelope<T>).data;
  }
  return payload as T;
}

function normalizeStatus(status: ClubApiStatus): ClubStatus {
  switch (status) {
    case "ACTIVE":
      return "Active";
    case "INACTIVE":
      return "Inactive";
    default:
      throw new Error(`Unexpected club status from API: ${String(status)}`);
  }
}

function formatCreatedDate(record: ClubApiRecord) {
  if (record.created && !/^\d{4}-\d{2}-\d{2}/.test(record.created)) return record.created;

  const value = record.createdAt ?? record.created;
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function toClub(record: ClubApiRecord): Club {
  return {
    id: record.id,
    name: record.name,
    code: record.code,
    description: record.description ?? "",
    status: normalizeStatus(record.status),
    members: record.members ?? record.memberCount ?? record._count?.users ?? record._count?.members ?? 0,
    created: formatCreatedDate(record),
  };
}

function toApiStatus(status: ClubStatus): ClubApiStatus {
  switch (status) {
    case "Active":
      return "ACTIVE";
    case "Inactive":
      return "INACTIVE";
  }
}

function toApiInput(input: ClubInput) {
  return {
    ...input,
    status: toApiStatus(input.status),
  };
}

async function list(params: ClubListParams, signal?: AbortSignal): Promise<ClubListResult> {
  const query = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
  });

  const search = params.search?.trim();
  if (search) query.set("search", search);
  if (params.status) query.set("status", toApiStatus(params.status));

  const response = await apiRequest<ClubListApiResponse>(`/clubs?${query.toString()}`, { signal });
  return {
    data: response.data.map(toClub),
    meta: response.meta,
  };
}

async function create(input: ClubInput): Promise<Club> {
  const response = await apiRequest<ClubApiRecord | ApiEnvelope<ClubApiRecord>>("/clubs", {
    method: "POST",
    json: toApiInput(input),
  });
  return toClub(unwrap(response));
}

async function update(id: string, input: ClubInput): Promise<Club> {
  const response = await apiRequest<ClubApiRecord | ApiEnvelope<ClubApiRecord>>(`/clubs/${id}`, {
    method: "PATCH",
    json: toApiInput(input),
  });
  return toClub(unwrap(response));
}

async function changeStatus(id: string, status: ClubStatus): Promise<Club> {
  const response = await apiRequest<ClubApiRecord | ApiEnvelope<ClubApiRecord>>(`/clubs/${id}/status`, {
    method: "PATCH",
    json: { status: toApiStatus(status) },
  });
  return toClub(unwrap(response));
}

export const clubsApi = {
  list,
  create,
  update,
  changeStatus,
};
