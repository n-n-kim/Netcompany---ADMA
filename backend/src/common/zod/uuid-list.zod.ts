import { z } from 'zod';

/**
 * Nhận chuỗi "a,b,c" → mảng uuid, tối đa 200 phần tử.
 * Dùng cho mọi query param dạng danh sách id.
 */
export const uuidList = z
  .string()
  .transform((s) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.string().uuid()).min(1).max(200));
