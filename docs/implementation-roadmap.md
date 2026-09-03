# Lộ trình triển khai ADMA

Mục tiêu của lộ trình là biến prototype thành hệ thống thật theo từng vertical slice, trong khi mọi phase vẫn có thể chạy và demo. Checkbox thể hiện công việc kỹ thuật; mỗi phase chỉ hoàn tất khi đạt exit criteria.

## Hiện trạng

- [x] Frontend React/Vite và toàn bộ route UI nằm trong `frontend/`.
- [x] Role switcher và dữ liệu nghiệp vụ mẫu nằm trong frontend.
- [x] Các workflow chính về budget, event, review và expense đã có màn hình prototype.
- [x] Club Management đã có một vertical slice React → NestJS → TypeORM → PostgreSQL.
- [x] Các domain NestJS còn lại đã có module và status endpoint làm điểm bắt đầu.
- [ ] Persistence/REST cho các domain còn lại, authentication và file storage thật.
- [ ] Automated tests cho quy tắc nghiệp vụ.

## Phase 0 — Giữ baseline ổn định

- [ ] Chụp lại danh sách route và smoke-test từng role.
- [x] Giữ nguyên root `dev`, `build`, port `$PORT` và Figma plugins.
- [x] Giữ `VITE_DATA_SOURCE=mock` làm mặc định; Clubs không gọi API ở mock mode.
- [x] Tạo data-source boundary và HTTP adapter cho Clubs thay vì gọi `fetch` trực tiếp trong page.
- [ ] Mở rộng data-source boundary và chuẩn hóa status/date/money cho các module còn lại.
- [x] Clubs có loading, empty, error, retry và không fallback âm thầm từ API sang mock.
- [ ] Thêm các trạng thái tương ứng khi chuyển từng route còn lại sang API.

Exit criteria: Figma Preview và production frontend build không thay đổi hành vi khi dùng mock mode.

## Phase 1 — Nền tảng API và database

- [x] Scaffold NestJS trong `backend/` với TypeScript strict.
- [x] Tách Compose, migrations và seeds thành package `database/` độc lập.
- [x] Cấu hình `PORT=3001`, global prefix `/api`, health và readiness endpoint.
- [x] Cấu hình TypeORM PostgreSQL qua `DATABASE_URL`.
- [x] Đặt `synchronize=false`, `migrationsRun=false` và tạo migration Clubs có rollback.
- [x] Thêm Config validation, global ValidationPipe, CORS và Swagger ngoài production.
- [ ] Tạo transaction helper và mapping lỗi database/domain sang HTTP.
- [x] Tạo seed Clubs idempotent với UUID cố định cho insert và giữ ID hiện hữu khi update theo code.
- [x] Smoke-test thủ công migration, seed lặp, health/readiness và Clubs CRUD trên PostgreSQL rỗng.
- [ ] Chuyển smoke-test database/API thành automated integration test.
- [ ] Thiết lập CI tối thiểu: API typecheck, unit test, build và migration check.

Exit criteria: một developer mới có thể chạy PostgreSQL, migrate, seed và gọi health endpoint chỉ bằng README.

## Phase 2 — Administration và reference data

### Database/API

- [x] Entity và migration cho `Club`.
- [ ] Entity và migration cho `User`, `Role`, `Permission`, `SystemParameter`, `AuditLog`.
- [ ] Entity và migration cho `PlanningCycle`, `BudgetCategory`, `PriceCatalogueItem`, `PriceHistory`.
- [x] Unique constraint cho club code và tên club không phân biệt hoa thường.
- [ ] Unique constraint cho user email và parameter key.
- [x] List/get/create/update/status cho Clubs, gồm search, filter, sort và pagination.
- [ ] CRUD + pagination/filter cho users.
- [x] Clubs dùng activate/deactivate và không có hard-delete endpoint.
- [ ] Endpoint role/permission và system parameter.
- [ ] Price history append-only khi giá tham chiếu thay đổi.
- [ ] Ghi audit log cho mutation quản trị.

### Frontend API integration

- [x] `/admin/clubs`
- [ ] `/admin/users`
- [ ] `/admin/roles`
- [ ] `/admin/parameters`
- [ ] `/admin/action-log`
- [ ] `/budget/settings`
- [ ] `/budget/categories`
- [ ] `/budget/price-catalogue`

Exit criteria: các trang reference/admin đọc và ghi PostgreSQL ở API mode, vẫn chạy độc lập bằng mock mode.

## Phase 3 — Budget Planning và Adjustment

### Database/API

- [ ] Entity cho `BudgetPlan`, `PlanSection`, `BudgetItem`, comments và plan history.
- [ ] Entity cho `BudgetAdjustment` và `AdjustmentItem`.
- [ ] Enforce state machine Draft → Submitted → Approved/Changes Requested/Rejected.
- [ ] Enforce quyền: Club Owner/Contributor chỉ sửa plan thuộc club và trạng thái cho phép.
- [ ] Chairman review plan; người tạo không tự approve.
- [ ] Server tính section subtotal và plan total từ item.
- [ ] Snapshot latest approved amount để lịch sử không bị thay đổi theo draft mới.
- [ ] Transaction cho submit/review/adjustment và audit event tương ứng.
- [ ] Optimistic locking cho plan/adjustment đang được chỉnh đồng thời.

### Frontend routes

- [ ] `/budget/plans`
- [ ] `/budget/plans/new`
- [ ] `/budget/plans/:planId/edit`
- [ ] `/budget/plans/:planId`
- [ ] `/budget/plans/:planId/history`
- [ ] `/budget/adjustments`
- [ ] `/budget/adjustments/new`
- [ ] `/budget/adjustments/:requestId`
- [ ] `/review/budget-plans` và detail
- [ ] `/review/adjustments` và detail

Exit criteria: tạo draft, submit, request changes, revise và approve/reject chạy xuyên suốt với history chính xác.

## Phase 4 — Event Operations

### Database/API

- [ ] Entity cho `Event`, `EventContributor`, `Milestone`, `EventTask`, `Thread`, `Comment`.
- [ ] Link event tới club và budget plan nullable.
- [ ] Quyền owner/contributor theo club và assignment.
- [ ] Validate date range, task assignee và event state transitions.
- [ ] Ghi history cho thay đổi milestone, task và event status.
- [ ] Pagination cho comments/thread thay vì load vô hạn.

### Frontend routes

- [ ] `/events`
- [ ] `/events/new`
- [ ] `/events/:eventId`
- [ ] `/events/:eventId/edit`
- [ ] `/events/:eventId/threads/:threadId`
- [ ] `/events/:eventId/history`

Exit criteria: một Club Owner tạo event, giao task; Contributor cập nhật task/comment; Chairman xem read-only toàn bộ.

## Phase 5 — Expense Tracking

Đây là phase có rủi ro nghiệp vụ cao nhất và cần test transaction trước khi nối toàn bộ UI.

### Database/API

- [ ] Entity cho `Invoice`, `InvoiceItem`, `InvoiceDocument`, `InvoiceHistory`.
- [ ] Unique invoice number và foreign key tới club, plan, budget item/category.
- [ ] Draft CRUD và document metadata.
- [ ] Submit toàn invoice sang Pending Review.
- [ ] FC được sửa dữ liệu review; before/after chỉ xuất hiện trong history.
- [ ] Approve & Import toàn invoice trong một transaction.
- [ ] Reject toàn invoice với lý do bắt buộc.
- [ ] Chống double submit/double approval bằng version + state condition.
- [ ] Trả `409 Conflict` nếu một FC khác đã xử lý.
- [ ] Test planned item, unplanned item, mixed invoice và concurrent approval.
- [ ] Xác nhận pending không vào Actual Spending.
- [ ] Xác nhận unplanned approved được tính đúng một lần trong Actual Spending.

### Frontend routes

- [ ] `/expenses` và `/expenses/new`
- [ ] `/expenses/:invoiceId`
- [ ] `/expenses/review`
- [ ] `/expenses/review/:invoiceId`
- [ ] Financial Controller control center/all invoices/unplanned expenses.
- [ ] `/expenses/overview`
- [ ] `/expenses/clubs/:clubId`
- [ ] Expense history, loading/error/empty states và conflict refresh.

Exit criteria: Club Owner submit invoice, Financial Controller review/correct/approve hoặc reject, Chairman thấy read-only totals đúng ngay sau quyết định.

## Phase 6 — Dashboard và Reporting

- [ ] Tạo read models/query service cho dashboard theo role.
- [ ] Tính Approved Amount từ latest approved plan.
- [ ] Tính Actual Spending chỉ từ approved invoice items.
- [ ] Tách Pending Amount và Unplanned Spending theo quy tắc kiến trúc.
- [ ] Endpoint aggregate theo club, category, budget item và thời gian.
- [ ] Không tạo hoặc hiển thị Delta/Variance.
- [ ] Accessible table tương ứng cho từng chart.
- [ ] Export CSV chạy server-side theo cùng filter.
- [ ] Quyết định riêng về PDF/print sau khi dữ liệu bảng ổn định.
- [ ] Nối `/dashboard`, `/reports` và expense report với API.

Exit criteria: cùng một dataset cho ra số nhất quán ở dashboard, club detail, invoice detail và report.

## Phase 7 — Authentication, authorization và file storage

- [ ] Thay prototype role header bằng authentication thật.
- [ ] Hash password bằng thuật toán phù hợp và thêm account lifecycle.
- [ ] JWT/session rotation, logout và expiration policy.
- [ ] Backend guard kiểm tra role, club ownership và record state.
- [ ] Production startup từ chối prototype authentication.
- [ ] Storage adapter cho invoice documents; local disk chỉ dùng development.
- [ ] MIME/size validation, safe filename, access-controlled download.
- [ ] Secret management, rate limit, security headers và structured logging.
- [ ] Backup/restore drill cho PostgreSQL và object storage.

Exit criteria: không thể vượt quyền bằng cách gọi API trực tiếp; file và secrets không nằm trong Git hoặc public URL.

## Phase 8 — Production hardening

- [ ] Integration test cho từng state transition và permission boundary.
- [ ] End-to-end test cho ba luồng Club Owner, Financial Controller và Chairman.
- [ ] Test migration từ database snapshot gần production.
- [ ] Monitoring cho error rate, latency, connection pool và failed jobs.
- [ ] Audit retention, privacy và data export policy.
- [ ] Zero-downtime migration/runbook và rollback plan.
- [ ] Load test queue invoice và report aggregate.
- [ ] Accessibility và desktop responsive regression test.

Exit criteria: deployment có observability, backup đã thử restore và workflow tài chính có automated regression coverage.

## Thứ tự seed đề xuất

1. Roles và permissions.
2. Clubs.
3. Users và club membership.
4. Planning cycle, system parameters, categories và catalogue.
5. Budget plans, sections và items.
6. Adjustments.
7. Events, tasks và threads.
8. Invoices, items, documents metadata và histories.
9. Audit logs mẫu.

Seed phải dùng upsert/business key và có thể chạy lại mà không nhân đôi dữ liệu.

## Definition of done cho mỗi vertical slice

- [ ] Entity + migration + rollback hợp lệ.
- [ ] Seed/fixture nhất quán với UI hiện tại.
- [ ] DTO validation và authorization ở backend.
- [ ] Service unit tests cho rule trạng thái.
- [ ] Controller/integration tests cho success, invalid input, forbidden và conflict.
- [ ] Frontend mock repository vẫn hoạt động.
- [ ] Frontend HTTP repository có loading, empty, error và retry state.
- [ ] Mutation chống double click và hiển thị lỗi inline phù hợp.
- [ ] History/audit được ghi cho mutation nhạy cảm.
- [ ] Build frontend và backend đều pass.

## Checklist nghiệm thu workflow

### Club Owner / Contributor

- [ ] Chỉ thấy và sửa dữ liệu club được phân công.
- [ ] Có thể save draft rồi submit plan/invoice.
- [ ] Không thể approve plan hoặc invoice của mình.
- [ ] Pending invoice hiển thị rõ chưa thuộc Actual Spending.

### Financial Controller

- [ ] Chỉ review invoice sau khi mở đầy đủ chi tiết.
- [ ] Mọi correction có before/after trong history.
- [ ] Approve/reject toàn invoice, không có partial approval.
- [ ] Unplanned warning xuất hiện trước khi approve.
- [ ] Concurrent review trả conflict và refresh status mới.

### Chairman

- [ ] Review budget và adjustment theo đúng trạng thái.
- [ ] Expense pages là read-only.
- [ ] Approved Amount, Actual Spending, Pending và Unplanned nhất quán giữa các màn hình.
- [ ] Unplanned đã nằm trong Actual Spending và không bị cộng đôi.

### System Administrator

- [ ] Quản lý club/user/role/parameter nhưng không duyệt record nghiệp vụ.
- [ ] Deactivate record đã được dùng thay vì xóa cứng.
- [ ] Mọi thay đổi quản trị xuất hiện trong audit log.
