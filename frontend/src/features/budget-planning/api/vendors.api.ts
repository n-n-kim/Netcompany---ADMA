import { http } from '@/lib/axios';
import type { Pagination, VendorDto } from './api.types';

/** The plan's vendor list: event items and annual purchases pick their vendor from here. */

export interface VendorInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  sortOrder?: number;
}

export async function getVendorsApi(versionId: string): Promise<VendorDto[]> {
  const { data } = await http.get<{ data: { vendors: VendorDto[]; pagination: Pagination } }>('/vendors', {
    params: { budgetPlanVersionId: versionId, limit: 200 },
  });
  return data.data.vendors;
}

export async function createVendorApi(versionId: string, body: VendorInput): Promise<VendorDto> {
  const { data } = await http.post<{ data: { vendor: VendorDto } }>('/vendors', {
    budgetPlanVersionId: versionId,
    ...body,
  });
  return data.data.vendor;
}

export async function updateVendorApi(id: string, body: Partial<VendorInput>): Promise<VendorDto> {
  const { data } = await http.patch<{ data: { vendor: VendorDto } }>(`/vendors/${id}`, body);
  return data.data.vendor;
}

/** 409 when an event item or an annual purchase still uses the vendor. */
export async function deleteVendorApi(id: string): Promise<void> {
  await http.delete(`/vendors/${id}`);
}
