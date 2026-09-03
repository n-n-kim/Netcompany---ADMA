# Kiến trúc ADMA

## 1. Mục tiêu

Kiến trúc này cho phép giữ nguyên prototype React/Vite từ Figma Make, đồng thời bổ sung NestJS, TypeORM và PostgreSQL theo từng module. UI phải tiếp tục xem được bằng mock data ngay cả khi API hoặc database chưa chạy.

Các quyết định nền tảng:

- Frontend nằm độc lập trong `frontend/`; root `dev` và `build` chỉ chuyển tiếp cho Figma Make.
- NestJS nằm trong `backend/`, chạy độc lập trên port `3001`.
- PostgreSQL migration, seed và Compose nằm trong package `database/` riêng.
- API có global prefix `/api`.
- PostgreSQL là nguồn dữ liệu lâu dài; TypeORM dùng migration, không dùng `synchronize`.
- `VITE_DATA_SOURCE=mock|api` là công tắc rõ ràng, không tự động fallback khi API lỗi.
- Chuyển đổi sang API theo vertical slice để mỗi phase vẫn build và demo được.
- Trạng thái hiện tại là hybrid: Clubs đã có vertical slice đầy đủ; các domain khác vẫn dùng mock ở frontend và mới có status endpoint ở backend.

## 2. System context

```mermaid
flowchart LR
    User[Người dùng ADMA] --> Web[React + Vite\nport 8443]
    Web --> Source{Data source theo module}
    Source -->|mock mặc định| Mock[frontend/src/data/mock.ts\nAppContext]
    Source -->|Clubs khi API mode| Client[frontend/src/api/clubs.ts\nfrontend/src/lib/api.ts]
    Client -->|HTTP JSON /api| API[NestJS API\nport 3001]
    API --> Boundary[Validation hiện có\nAuthorization dự kiến]
    Boundary --> Modules[Domain modules/services]
    Modules --> ORM[TypeORM repositories]
    ORM --> DB[(PostgreSQL\nport 5432)]
    Modules --> Audit[(History / Audit log)]
```

Figma Make chỉ build và deploy static frontend từ `dist`. NestJS và PostgreSQL phải được deploy như dịch vụ riêng. Vite dev/preview proxy `/api` tới port 3001; production cần reverse proxy cùng origin hoặc truyền URL API tuyệt đối qua `VITE_API_URL` tại build time.

## 3. Ranh giới frontend

Frontend hiện chọn nguồn dữ liệu theo module. Vertical slice Clubs đã có HTTP client và adapter; các trang còn lại vẫn đọc constants/AppContext:

```text
/admin/clubs
    -> VITE_DATA_SOURCE=mock -> frontend/src/data/mock.ts
    -> VITE_DATA_SOURCE=api  -> frontend/src/api/clubs.ts -> frontend/src/lib/api.ts

Các route khác
    -> frontend/src/data/mock.ts + AppContext
```

Đích đến cho mỗi vertical slice tiếp theo là `page -> module adapter -> mock hoặc HTTP implementation`. Quy tắc chuyển đổi:

1. Không xóa `frontend/src/data/mock.ts` khi module đầu tiên dùng API.
2. Không âm thầm trả mock data khi request API thất bại; hiển thị error state để lỗi tích hợp không bị che khuất.
3. DTO/API adapter chuyển dữ liệu server sang view model hiện có. Adapter Clubs hiện chuyển status `ACTIVE/INACTIVE`, `memberCount` và ISO date sang định dạng UI.
4. Các mutation phải disable nút trong lúc xử lý và xử lý HTTP `409 Conflict` cho bản ghi đã bị người khác thay đổi.
5. Khi API mode chưa hoàn tất cho một route, route đó vẫn dùng mock data một cách tường minh.
6. List lớn phải gửi filter/phân trang tới server; Clubs hiện gửi `search`, `status`, `page`, `limit` và giữ pagination metadata.

## 4. Cấu trúc ba package

### Cấu trúc hiện tại

```text
frontend/
├── src/                           # pages, components, API adapters, mock data
├── vite.config.ts                 # Figma plugins + /api proxy
└── package.json

backend/src/
├── main.ts
├── app.module.ts
├── config/                        # runtime env + TypeORM connection
├── health/
├── clubs/                         # controller + DTO + entity + service
├── iam/                           # module + status endpoint
├── configuration/
├── budget-catalog/
├── budget-plans/
├── adjustments/
├── events/
├── expenses/
├── reports/
└── audit/

database/
├── docker-compose.yml
├── typeorm.datasource.ts
├── migrations/
├── seeds/
└── package.json
```

Clubs là domain duy nhất hiện có controller/DTO/entity/service/repository và persistence thật. Các module còn lại cố ý là wireframe với `GET /api/<module>/status` để triển khai dần.

### Cấu trúc mục tiêu bên trong mỗi domain

Khi một module được triển khai, bổ sung DTO, entities, service và repository trong chính thư mục hiện tại. Các concern dùng chung như auth, error mapping, transaction và pagination có thể được đưa vào `common/` khi có consumer thật; chưa cần tạo thư mục rỗng. Controller chỉ xử lý HTTP, còn state transition, quyền và transaction nằm trong service. Reports/dashboard chỉ đọc từ nguồn dữ liệu nghiệp vụ ở phase đầu.

Bootstrap tối thiểu:

- `ConfigModule` với kiểm tra biến môi trường khi khởi động.
- `app.setGlobalPrefix('api')`.
- Global `ValidationPipe` với `whitelist`, `forbidNonWhitelisted` và `transform`.
- CORS chỉ cho các origin phân tách bằng dấu phẩy trong `CORS_ORIGINS`.
- Swagger/OpenAPI tại `/api/docs` ở môi trường không phải production.
- Graceful shutdown cho TypeORM connection.
- TypeORM `synchronize` luôn bị tắt trong source; schema chỉ thay đổi qua migration đã commit.

## 5. Domain map

```mermaid
flowchart TB
    Identity[Identity & Access\nUsers · Roles · Permissions] --> Clubs[Club Administration]
    Clubs --> Budget[Budget Planning\nCycles · Categories · Plans · Adjustments]
    Clubs --> Events[Event Operations\nMilestones · Tasks · Threads]
    Budget --> Expenses[Expense Tracking\nInvoices · Items · Documents · Review]
    Events --> Expenses
    Identity --> Budget
    Identity --> Events
    Identity --> Expenses
    Budget --> Reporting[Dashboard & Reporting]
    Expenses --> Reporting
    Clubs --> Reporting
    Identity --> Audit[Audit & Histories]
    Budget --> Audit
    Events --> Audit
    Expenses --> Audit
```

### Ownership chính

| Module | Dữ liệu sở hữu | Vai trò chính |
| --- | --- | --- |
| Administration | clubs, users, roles, permissions, parameters | System Administrator |
| Budget Planning | cycles, categories, catalogue, plans, plan items | Club Owner, Contributor, Chairman |
| Budget Adjustment | adjustment requests và items | Club Owner, Chairman |
| Event Operations | events, contributors, milestones, tasks, threads | Club Owner, Contributor, Chairman đọc |
| Expense Tracking | invoices, invoice items, documents, review history | Club Owner/Contributor ghi, Financial Controller duyệt |
| Reporting | projections/query từ dữ liệu approved | Chairman, Financial Controller |
| Audit | sự kiện quản trị và nghiệp vụ append-only | người có quyền xem audit |

## 6. ER model định hướng

Đây là ER map logic cho các entity chính. Tên field cuối cùng có thể thay đổi trong migration, nhưng quan hệ và nguồn sự thật tài chính cần được giữ.

```mermaid
erDiagram
    ROLE ||--o{ USER : assigns
    CLUB o|--o{ USER : contains

    PLANNING_CYCLE ||--o{ BUDGET_PLAN : scopes
    CLUB ||--o{ BUDGET_PLAN : owns
    USER ||--o{ BUDGET_PLAN : creates
    BUDGET_PLAN ||--o{ PLAN_SECTION : contains
    PLAN_SECTION ||--o{ BUDGET_ITEM : contains
    BUDGET_CATEGORY ||--o{ BUDGET_ITEM : classifies
    BUDGET_CATEGORY ||--o{ PRICE_CATALOGUE_ITEM : classifies
    PRICE_CATALOGUE_ITEM ||--o{ PRICE_HISTORY : records

    BUDGET_PLAN ||--o{ BUDGET_ADJUSTMENT : receives
    BUDGET_ADJUSTMENT ||--|{ ADJUSTMENT_ITEM : contains
    BUDGET_ITEM ||--o{ ADJUSTMENT_ITEM : targets

    CLUB ||--o{ EVENT : owns
    BUDGET_PLAN o|--o{ EVENT : funds
    EVENT ||--o{ EVENT_CONTRIBUTOR : has
    USER ||--o{ EVENT_CONTRIBUTOR : participates
    EVENT ||--o{ MILESTONE : tracks
    EVENT ||--o{ EVENT_TASK : tracks
    USER o|--o{ EVENT_TASK : assigned_to
    EVENT ||--o{ THREAD : discusses
    THREAD ||--o{ COMMENT : contains
    USER ||--o{ COMMENT : writes

    CLUB ||--o{ INVOICE : submits
    BUDGET_PLAN o|--o{ INVOICE : references
    USER ||--o{ INVOICE : creates
    INVOICE ||--|{ INVOICE_ITEM : contains
    BUDGET_ITEM o|--o{ INVOICE_ITEM : allocates
    BUDGET_CATEGORY ||--o{ INVOICE_ITEM : classifies
    INVOICE ||--o{ INVOICE_DOCUMENT : attaches
    INVOICE ||--o{ INVOICE_HISTORY : records

    USER ||--o{ AUDIT_LOG : acts
    SYSTEM_PARAMETER ||--o{ AUDIT_LOG : changes
```

Các quan hệ reviewer/approver tới `USER` nên được lưu bằng khóa ngoại nullable cùng snapshot tên/vai trò trong history khi cần giữ dấu vết lâu dài.

## 7. Mô hình dữ liệu và constraint

### Quy ước chung

- Persisted primary key dùng UUID v4. Seed Clubs dùng UUID xác định trước cho row mới; khi trùng business key `code`, seed cập nhật dữ liệu nhưng giữ nguyên ID đang có trong database.
- Các ID ngắn như `c1`, `bp1` chỉ thuộc mock data. Khi nối thêm domain vào API, resolve quan hệ bằng business key ổn định trong seed hoặc chuyển fixture liên quan sang UUID tập trung; không gửi mock ID vào endpoint có `ParseUUIDPipe`.
- Business key cần unique: club code, user email, invoice number và parameter key.
- Mọi entity mutable có `createdAt`, `updatedAt`; record cần chống xử lý đồng thời có `version` (`@VersionColumn`).
- Club, user, category và catalogue item dùng trạng thái active/inactive hoặc soft delete; không hard-delete khi đã được tham chiếu.
- Date/time lưu UTC bằng `timestamptz`; API trả ISO 8601. Planning dates thuần ngày có thể dùng PostgreSQL `date`.
- Tiền VND lưu `numeric(18,0)`, không dùng `float`/`double`. TypeORM transformer chỉ đổi sang JavaScript number sau khi xác nhận `Number.isSafeInteger`; nếu contract mở ra bên ngoài, ưu tiên decimal string.
- Quantity có thể là `numeric`, amount được tính và kiểm tra lại ở server; client calculation chỉ để preview.

### Index thiết yếu

- `users(email)`, `users(role_id, club_id, status)`.
- `budget_plans(club_id, planning_cycle_id, status)`.
- `events(club_id, status, start_date)`.
- `invoices(status, submitted_at)`, `invoices(club_id, invoice_date)`, `invoices(number)` unique.
- `invoice_items(invoice_id, budget_item_id)`.
- `audit_logs(created_at, actor_id, entity_type, entity_id)`.

## 8. State machines

### Budget plan

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Submitted: submit
    Submitted --> Approved: chairman approves
    Submitted --> ChangesRequested: chairman requests changes
    Submitted --> Rejected: chairman rejects
    ChangesRequested --> Draft: owner revises
    Draft --> Submitted: resubmit
```

### Invoice

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> PendingReview: submit
    PendingReview --> Approved: FC approves and imports
    PendingReview --> Rejected: FC rejects
    Rejected --> Draft: owner creates revision if policy permits
```

Server phải kiểm tra transition, role và ownership; việc ẩn nút ở frontend không phải authorization.

## 9. Tính đúng của Expense Tracking

Nguồn sự thật:

```text
Actual Spending = SUM(invoice_item.actual_amount)
                  WHERE invoice.status = APPROVED

Unplanned Spending = phần của Actual Spending
                     WHERE invoice_item.budget_item_id IS NULL

Pending Amount = SUM(invoice_item.actual_amount)
                 WHERE invoice.status = PENDING_REVIEW
```

Do đó:

- Không cộng Unplanned Spending vào Actual Spending lần nữa.
- Pending Amount luôn nằm ngoài Actual Spending.
- Không lưu một cột “variance/delta” làm nguồn sự thật.
- Approve invoice là transaction duy nhất: lock/version check, cập nhật toàn invoice, reviewer metadata, invoice history và audit log.
- Không có item-level approval.
- Khi hai Financial Controller cùng mở một invoice, request đến sau nhận `409 Conflict`, tải lại status mới và không được ghi đè.

## 10. API conventions

- Base URL local: `http://localhost:3001/api`.

### Contract hiện tại

- `GET /health` và `GET /health/ready`: liveness và database readiness.
- `/clubs`: `GET` list, `POST` create; `/clubs/:id`: `GET`, `PATCH`; `/clubs/:id/status`: `PATCH`.
- `GET /{iam,configuration,budget-catalog,budget-plans,adjustments,events,expenses,reports,audit}/status`: wireframe status endpoints.
- Swagger ở `/docs` tương đối với base `/api`, tức `/api/docs`, và bị tắt trong production.
- Clubs list nhận `search`, `status`, `page`, `limit`, `sortBy`, `sortOrder` và trả `{ data, meta: { page, limit, total, totalPages } }`.
- Single-resource endpoints trả entity trực tiếp, không bọc trong `data`. Health và status endpoints cũng trả object trực tiếp.
- Lỗi hiện theo format mặc định của NestJS, thường là `{ statusCode, message, error }`; `message` có thể là string hoặc array từ validation.
- UUID path params của Clubs bắt buộc là UUID v4. Status database/API là `ACTIVE|INACTIVE`, adapter frontend đổi sang `Active|Inactive`.

OpenAPI là contract máy đọc; frontend không import trực tiếp TypeORM entity hoặc decorator DTO của NestJS. Nếu sau này chuẩn hóa một global envelope khác, phải đổi backend, OpenAPI và adapter trong cùng một vertical slice.

### Contract mục tiêu

- Resource dùng danh từ số nhiều; action nghiệp vụ rõ nghĩa, ví dụ `POST /invoices/:id/submit`, `POST /invoices/:id/approve`, `POST /invoices/:id/reject`.
- Validation lỗi trả `400`, không có quyền `403`, không tìm thấy `404`, xung đột version/state `409`.
- Submit/approve dùng version hoặc idempotency key để chống double click và retry.

Authentication chưa được triển khai. Bearer scheme trong Swagger hiện chỉ chuẩn bị contract và không bảo vệ endpoint. Nếu cần nối role switcher trước auth thật, `x-prototype-user-id` là phương án dự kiến chỉ cho development; phải bổ sung guard và production fail-fast trước khi sử dụng.

## 11. Bảo mật và file

- Secrets chỉ nằm trong `.env` local hoặc secret manager, không commit.
- CORS dùng allow-list, không wildcard khi có credentials.
- Giới hạn kích thước và MIME type invoice document; tên file server-generated.
- File metadata nằm trong PostgreSQL, binary nằm ở storage adapter. Local filesystem chỉ dùng development; production chuyển sang object storage.
- Audit/history là append-only ở tầng service; không cung cấp endpoint sửa/xóa thông thường.
- Log không chứa password, token hoặc nội dung file hóa đơn.

## 12. Quyết định PostgreSQL local

`database/docker-compose.yml` chỉ chạy PostgreSQL để backend chạy trên host dễ debug. API kết nối bằng `localhost:${POSTGRES_PORT}`. Nếu đổi `POSTGRES_PORT` trong `database/.env`, phải cập nhật port tương ứng trong `backend/.env` `DATABASE_URL`. Nếu sau này API cũng chạy trong Compose, hostname phải đổi từ `localhost` thành tên service `postgres`.

Named volume giữ dữ liệu giữa các lần restart. Migration và seed phải idempotent; không dùng `synchronize=true`, kể cả development, để local và production đi cùng một lịch sử schema.
