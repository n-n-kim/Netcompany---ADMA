# Quy ước viết Service (NestJS + TypeORM)

Áp dụng cho mọi service trong backend ADMA. Đọc file này trước khi viết hoặc sửa service. Nếu một yêu cầu buộc phải làm khác quy ước, ghi rõ lý do bằng comment ngay tại chỗ đó.

---

## Quy tắc 1: Trả về entity, không map sang DTO response

Service trả thẳng **entity** hoặc **mảng entity**. Không viết hàm `mapToResponse`, `toDto`, không tạo class response riêng.

**Ngoại lệ duy nhất:** `UserService` và `AuthService` dùng `mapToResponse` để bỏ `password` trước khi trả về. Không service nào khác được trả về entity `User`.

```ts
// ✅ Đúng
async findOne(id: string): Promise<Event> {
  const event = await this.eventRepository.findOneBy({ id });
  if (!event) throw new NotFoundException('Event not found');
  return event;
}

async findAll(query: ListEventQuery): Promise<Event[]> {
  return this.eventRepository.find({ where: { budgetPlanVersionId: query.budgetPlanVersionId } });
}

// ❌ Sai: map thủ công không cần thiết
async findOne(id: string) {
  const event = await this.eventRepository.findOneBy({ id });
  return { id: event.id, title: event.title, versionId: event.budgetPlanVersionId };
}
```

Endpoint **tính toán** (tổng tiền, danh sách buổi, kiểm tra trước khi nộp, diff) không có entity tương ứng, nên trả về object thuần. Object đó cũng chỉ chứa id khóa ngoại (quy tắc 3).

---

## Quy tắc 2: Ưu tiên hàm của BaseRepository và ORM, hạn chế query thuần

Chọn theo thứ tự, chỉ xuống bậc sau khi bậc trước không làm được:

1. **Hàm có sẵn trong BaseRepository** của repo. Đọc file BaseRepository trước khi viết; hàm nào đã có thì dùng, không viết lại.
2. **Hàm của TypeORM Repository**: `findOneBy`, `findOne`, `find`, `findBy`, `findAndCount`, `exists`, `count`, `save`, `insert`, `update`, `upsert`, `delete`, `increment`, `sum`, cùng các operator `In`, `Not`, `IsNull`, `Between`, `LessThanOrEqual`…
3. **QueryBuilder**: chỉ khi bậc 2 không biểu diễn được (ví dụ `INSERT … ON CONFLICT DO NOTHING RETURNING`, điều kiện OR phức tạp). Thêm một dòng comment giải thích vì sao không dùng được bậc 2.
4. **SQL thuần (`query()`, `manager.query()`)**: không dùng. Nếu thật sự bắt buộc, comment lý do và nêu trong phần tóm tắt khi bàn giao.

```ts
// ✅ Đúng: lọc nhiều id bằng operator của ORM
return this.eventItemRepository.find({
  where: { eventId: In(eventIds) },
  order: { sortOrder: 'ASC' },
});

// ✅ Đúng: kiểm tra tồn tại
const hasDraft = await this.versionRepository.exists({
  where: { budgetPlanId: planId, status: BudgetPlanVersionStatus.DRAFT },
});

// ✅ Đúng: khóa dòng trong transaction
const plan = await manager.getRepository(BudgetPlan).findOne({
  where: { id: planId },
  lock: { mode: 'pessimistic_write' },
});

// ❌ Sai: SQL thuần cho việc ORM làm được
await this.dataSource.query('SELECT * FROM event_item WHERE event_id = ANY($1)', [eventIds]);
```

Thao tác ghi nhiều bảng chạy trong một transaction:

```ts
await this.dataSource.transaction(async (manager) => {
  const eventRepo = manager.getRepository(Event);
  // ... chỉ dùng repository lấy từ manager bên trong transaction
});
```

---

## Quy tắc 3: Khóa ngoại chỉ trả về id, không join

Response chỉ chứa cột khóa ngoại dạng id (`eventId`, `breakdownId`, `submittedBy`…). Không nhúng object liên quan. Frontend tự gọi API của resource kia bằng id đó.

### Cách khai báo entity

Mỗi khóa ngoại **phải** có một cột scalar. Relation được phép khai báo (để TypeORM sinh FK), nhưng không bao giờ được load.

```ts
@Column({ type: 'uuid', name: 'event_id' })
eventId: string;

@ManyToOne(() => Event, { onDelete: 'CASCADE' })
@JoinColumn({ name: 'event_id' })
event?: Event;   // chỉ để khai báo FK, không load
```

Không dùng `eager: true` trên bất kỳ relation nào.

### Khi đọc

```ts
// ✅ Đúng
return this.eventItemRepository.findBy({ eventId });

// ❌ Sai: load relation để trả về
return this.eventItemRepository.find({
  where: { eventId },
  relations: { breakdown: true, vendor: true },
});

// ❌ Sai: join trong QueryBuilder để trả về
return this.eventItemRepository
  .createQueryBuilder('item')
  .leftJoinAndSelect('item.vendor', 'vendor')
  .getMany();
```

### Khi ghi

Chỉ gán cột id, không gán object relation. Gán cả hai, hoặc load relation rồi chỉ đổi id, có thể khiến TypeORM ghi đè id mới bằng giá trị của object cũ.

```ts
// ✅ Đúng
version.submittedBy = currentUser.id;
await this.versionRepository.save(version);

// ❌ Sai
version.submitter = currentUser;
```

### Khi cần dữ liệu của bảng khác để xử lý nội bộ

Ví dụ kiểm tra quyền phải đi từ `event → version → plan → club`: lấy từng bản ghi theo id bằng `findOneBy`, hoặc dùng helper dùng chung đã có. Dữ liệu lấy thêm chỉ dùng để quyết định, **không đưa vào response**.

```ts
const event = await this.eventRepository.findOneBy({ id: eventId });
const version = await this.versionRepository.findOneBy({ id: event.budgetPlanVersionId });
const plan = await this.planRepository.findOneBy({ id: version.budgetPlanId });
if (plan.clubId !== currentUser.clubId) throw new NotFoundException('Event not found');
return event;   // chỉ trả event
```

---

## Quy tắc 4: Mỗi resource chỉ có một API list, lọc bằng object `where`

Mỗi resource có **đúng một** endpoint lấy danh sách: `GET /<resources>`. Không viết thêm endpoint kiểu `/event-items/by-event/:eventId` hay `/events/:id/items` chỉ để lấy list. Mọi nhu cầu lọc đi qua query string của endpoint đó.

### Zod query schema: đủ các field của entity

Schema query của list khai báo **mọi cột của entity**, tất cả đều optional. Ngoại lệ: không đưa `password` hay cột nhạy cảm vào schema.

Cách parse theo kiểu cột:

| Kiểu cột | Zod | Lọc trong `where` |
|---|---|---|
| `id` và khóa ngoại uuid | chuỗi `a,b,c` → mảng uuid (tối đa 200) | `In([...])` |
| string / enum | `z.string()` / `z.enum([...])` | so bằng |
| number | `z.coerce.number()` | so bằng |
| boolean | `z.stringbool()` (`"true"` / `"false"`) | so bằng |
| date | `z.iso.date()` | so bằng |
| timestamptz | `z.iso.datetime({ offset: true })` | so bằng |

Đặt helper dùng chung cho danh sách uuid, ví dụ trong `src/common/zod`:

```ts
export const uuidList = z
  .string()
  .transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean))
  .pipe(z.array(z.uuid()).min(1).max(200));
```

Ví dụ cho `event_item`:

```ts
export const listEventItemQuerySchema = z.object({
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  lineageId: uuidList.optional(),
  breakdownId: uuidList.optional(),
  vendorId: uuidList.optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  dependsOnParticipant: z.stringbool().optional(),
  quantity: z.coerce.number().optional(),
  unitPrice: z.coerce.number().optional(),
  sortOrder: z.coerce.number().int().optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});
export type ListEventItemQuery = z.infer<typeof listEventItemQuerySchema>;
```

Tham số `ids` lọc theo khóa chính (`id`), dùng tên `ids` vì nhận nhiều giá trị.

### Service: gom dần vào `where` rồi truyền xuống repository

```ts
async findAll(query: ListEventItemQuery, currentUser: CurrentUser): Promise<EventItem[]> {
  const where: FindOptionsWhere<EventItem> = {};

  if (query.ids) where.id = In(query.ids);
  if (query.eventId) where.eventId = In(query.eventId);
  if (query.lineageId) where.lineageId = In(query.lineageId);
  if (query.breakdownId) where.breakdownId = In(query.breakdownId);
  if (query.vendorId) where.vendorId = In(query.vendorId);
  if (query.title !== undefined) where.title = query.title;
  if (query.description !== undefined) where.description = query.description;
  if (query.dependsOnParticipant !== undefined) where.dependsOnParticipant = query.dependsOnParticipant;
  if (query.quantity !== undefined) where.quantity = query.quantity;
  if (query.unitPrice !== undefined) where.unitPrice = query.unitPrice;
  if (query.sortOrder !== undefined) where.sortOrder = query.sortOrder;
  if (query.createdAt) where.createdAt = new Date(query.createdAt);
  if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);

  await this.applyAccessScope(where, currentUser);   // xem bên dưới

  return this.eventItemRepository.find({ where, order: { sortOrder: 'ASC' } });
}
```

- Kiểm tra `!== undefined` với field có thể mang giá trị falsy (`false`, `0`, chuỗi rỗng); dùng `if (query.x)` chỉ với mảng id.
- Nếu BaseRepository đã có hàm nhận `where` (ví dụ dạng `findAll(where, options)`), dùng hàm đó thay cho `repository.find`.

### Giới hạn quyền luôn được áp sau cùng

Filter từ query chỉ thu hẹp kết quả, **không được** mở rộng quyền. Sau khi gom filter, service thêm điều kiện quyền và điều kiện này luôn thắng:

- Resource có cột `clubId` (ví dụ `budget_plan`): Club Owner luôn bị gán `where.clubId = currentUser.clubId`, bất kể query gửi gì.
- Resource con không có `clubId` (event, event_item, vendor…): Club Owner **bắt buộc** gửi ít nhất một filter cha (`eventId`, `budgetPlanVersionId`) hoặc `ids`. Không có thì trả 400. Service kiểm tra từng id cha đó thuộc club của user (theo cách ở quy tắc 3); id nào không thuộc thì trả 404.
- Chairman / FC: loại bỏ dữ liệu thuộc version `DRAFT` theo cùng cách.

### Controller

```ts
@Get()
findAll(
  @Query(new ZodValidationPipe(listEventItemQuerySchema)) query: ListEventItemQuery,
  @CurrentUser() user: CurrentUser,
) {
  return this.eventItemService.findAll(query, user);
}
```

---

## Ghi chú chung

- **Lỗi:** service ném exception của Nest (`NotFoundException`, `ForbiddenException`, `ConflictException`, `UnprocessableEntityException`, `BadRequestException`). Không tự build object lỗi; exception filter của repo sẽ định dạng response.
- **Controller mỏng:** controller chỉ nhận input đã được validate bằng Zod và gọi service. Logic nghiệp vụ nằm ở service.
- **Không bật `synchronize`:** mọi thay đổi schema đi qua migration.

## Checklist trước khi bàn giao

- [ ] Không có `mapToResponse` / DTO response ngoài `UserService`, `AuthService`.
- [ ] Không có `relations`, `leftJoinAndSelect`, `innerJoinAndSelect`, `eager: true` dùng để dựng response.
- [ ] Mọi khóa ngoại trong entity có cột scalar `xxxId`; code ghi chỉ gán cột này.
- [ ] Không có `query()` / `manager.query()`; mỗi QueryBuilder có comment giải thích.
- [ ] Không response nào chứa entity `User` hay trường `password`.
- [ ] Thao tác ghi nhiều bảng nằm trong `dataSource.transaction`.
- [ ] Mỗi resource chỉ có một `GET /<resources>` để lấy list; không có endpoint list phụ.
- [ ] Zod query schema của list có đủ mọi cột của entity (trừ cột nhạy cảm), tất cả optional; uuid nhận nhiều giá trị.
- [ ] Service gom filter vào một object `where`, áp giới hạn quyền sau cùng, rồi mới truyền xuống repository.