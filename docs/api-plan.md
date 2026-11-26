> **Quy ước năm (đã chốt):** `FY N` là ngân sách của năm N — lập kế hoạch trong năm N-1, vận hành trong năm N.
> Tại mọi thời điểm: năm **planning** = năm hiện tại + 1, năm **operating** = năm hiện tại. Frontend không có dropdown chọn năm và không xem lại các năm cũ.

# ADMA – Kế hoạch API (Plan → Review → Adjustment → bắt đầu Operation)

Tài liệu để review trước khi code. Bám theo data model mới (16 bảng) và quy ước trong [backend/AGENTS.md](../backend/AGENTS.md):

- Mỗi resource có **đúng 1** API list `GET /<resources>`, lọc bằng query string (đủ mọi cột, uuid nhận nhiều giá trị `a,b,c`). Không có route list lồng kiểu `/events/:id/items`.
- Response trả entity; khóa ngoại chỉ trả id, không join. Endpoint tính toán (summary, diff, validation, queue) trả object thuần.
- List có phân trang: `{ message, data: { <key>, pagination } }`.
- Quyền luôn áp sau cùng. Club Owner chỉ thấy dữ liệu club mình; với resource con thì bắt buộc gửi filter cha (`budgetPlanId`, `eventId`, ...) hoặc `ids`, thiếu thì 400. Chairman/FC không thấy plan chưa submit lần nào (`DRAFT`).

Ký hiệu quyền: **CO** = Club Owner, **CT** = Contributor, **CH** = Chairman, **FC** = Financial Controller.

---

## 0. Luật chung về trạng thái (áp cho mọi API ghi)

**Plan sửa được** khi:
- `budget_plan.status ∈ {DRAFT, CHANGES_REQUESTED}` **và** fiscal year đang `DRAFT` hoặc `PLANNING`. Plan có từ 1/1 nên club soạn được ngay cả khi chairman chưa publish; riêng **submit** thì phải chờ năm ở `PLANNING`.
- hoặc `budget_plan.status ∈ {APPROVED, OPERATING}` mà `has_pending_adjustment = false` (đang soạn adjustment), fiscal year `PLANNING` hoặc `OPERATING`.
Nếu không thỏa → `409 Conflict`. Chỉ CO của club đó được ghi.

Khi plan `APPROVED`, sửa một row đang `approval_state = APPROVED` thì row chuyển sang `MODIFIED`; row tạo mới là `DRAFT`. Xóa row đã duyệt là soft delete; diff sẽ báo row đó bị xóa.

Kiểm tra quyền đi theo chuỗi `row → event → budget_plan → club` (dùng `findOneBy` từng bước, theo quy tắc 3).

---

## 1. Auth, User, Club

| API | Quyền | Phục vụ |
|---|---|---|
| `POST /auth/login` | public | Đăng nhập |
| `GET /auth/profile` | all | Header / phân quyền FE |
| `GET /users` (`ids, clubId, roleName, email, name`) | all (CO chỉ thấy club mình) | Chọn contributor khi assign; không bao giờ trả `password` |
| `GET /clubs`, `GET /clubs/:id` | all | Tên club trong Approval Queue |

## 2. Fiscal year

Fiscal year **không tạo bằng API** và **không chuyển sang vận hành bằng API**: cả hai do background job làm (mục 11).

| API | Quyền | Phục vụ / xử lý |
|---|---|---|
| `GET /fiscal-years` (`ids, year, status, ...`) | all | Màn Fiscal Year Config; FE tìm năm hiện tại bằng `?year=<năm nay>` |
| `GET /fiscal-years/:id` | all | |
| `PATCH /fiscal-years/:id` | CH | Cấu hình `target_budget_pool`, `planning_open_date`, `planning_deadline_date`. Khi `DRAFT` thì sửa được hết; khi `PLANNING` chỉ được lùi `planning_deadline_date` |
| `POST /fiscal-years/:id/publish` | CH | `DRAFT → PLANNING`, ghi `published_at/by`. Chỉ **mở quyền submit** cho các club; **không tạo plan** (plan đã có từ 1/1) |

## 3. Budget plan

| API | Quyền | Phục vụ / xử lý |
|---|---|---|
| `GET /budget-plans` (`ids, code, clubId, fiscalYearId, status, hasPendingAdjustment, ...`) | CO (ép `clubId` = club mình), CH/FC | Setup Plan: `?fiscalYearId=<năm PLANNING>` → plan của club |
| `GET /budget-plans/:id` | CO, CH/FC | |
| `GET /budget-plans/:id/summary` | CO, CH/FC | *Tính toán*: tổng events / annual / theo category / theo event, so với `approved_total` |
| `GET /budget-plans/:id/validation` | CO | *Tính toán*: `{ valid, errors[] }`, dùng trước khi submit (event không có ngày, event không có item, ngày nằm ngoài năm vận hành, item không gắn occurrence nào, ...) |
| `GET /budget-plans/:id/diff?against=approved\|latest` | CO, CH/FC | *Tính toán*: so live rows với snapshot baseline / snapshot mới nhất. FE dùng để hiện "đã sửa gì" trước khi gửi adjustment |

Không có POST/DELETE. Plan được tạo tự động:
- **1/1**: job year-rollover tạo plan cho mọi club ACTIVE (mục 11, job 1).
- **Club mới tạo trong năm**: tạo plan cho năm hiện tại ngay trong transaction tạo club (`ClubService.create`); job ở mục 11 (job 2) chạy hằng ngày để bù nếu có club bị sót.

## 4. Nội dung plan (CO ghi, CH/FC/CT đọc)

### 4.1 Vendor – tab Vendors
| API | Ghi chú |
|---|---|
| `GET /vendors` (`ids, createdById, q, name, ...`) | Vendor dùng chung toàn hệ thống: dropdown chọn vendor ở item / annual purchase, trang Vendors. Mọi user đã đăng nhập đều xem được |
| `POST /vendors` `{ name, contactName?, phone?, email?, note? }` (club_id = club của người tạo) | Club owner / Chairman / FC (nút + ngay ở dropdown). 409 nếu trùng tên (không phân biệt hoa thường) |
| `PATCH /vendors/:id`, `DELETE /vendors/:id` | Chairman hoặc người thuộc club đã tạo vendor. Xóa → 409 nếu đang được item / annual purchase dùng |

### 4.2 Item category – "Create breakdown" bằng cách gõ tên (thuộc event)
| API | Ghi chú |
|---|---|
| `GET /item-categories` (`ids, eventId, name, sortOrder`) | Các category (breakdown) của một event ở màn Budget breakdown |
| `POST /item-categories` `{ eventId, name }` | 409 nếu trùng tên trong event |
| `PATCH /item-categories/:id`, `DELETE /item-categories/:id` | Xóa category kèm các item bên trong (item thuộc baseline đã duyệt thì soft delete) |

### 4.3 Event – Setup Plan / Create & Edit event (bước Info)
| API | Ghi chú |
|---|---|
| `GET /events` (`ids, budgetPlanId, frequency, approvalState, startDate, endDate, ...`) | Bảng Events Schedule (phân trang) |
| `GET /events/:id` | Màn Edit |
| `POST /events` `{ budgetPlanId, title, description?, location?, expectedParticipants, frequency, recurrenceRule?, startDate, endDate, startTime?, endTime?, timezone?, occurrences? }` | `created_by` = user hiện tại. Lưu event + occurrence trong cùng transaction. `occurrences` là danh sách ngày FE đang giữ trong state (xem 4.4); bỏ trống thì server tự sinh: ONCE → 1 ngày `MANUAL` = `startDate`, recurring → mọi ngày `RULE`. 422 kèm `errors[]` nếu rule không khớp frequency, ngày nằm ngoài năm vận hành, rule không ra ngày nào, hoặc `occurrences` không khớp rule |
| `PATCH /events/:id` (mọi field ở trên, kể cả `occurrences`) | Có `occurrences` → kiểm tra rồi thay toàn bộ danh sách. Không có `occurrences` nhưng đổi `frequency / recurrenceRule / startDate / endDate` → server tự sinh lại (giữ ngày `EXCLUDED` và ngày `MANUAL` còn trong khoảng). Lưu theo **ngày**: ngày không đổi giữ nguyên `id` (item_selection không mất), ngày bị bỏ thì xóa (item_selection của ngày đó bị xóa theo). Row đang `APPROVED` → `MODIFIED` |
| `DELETE /events/:id` | Row `DRAFT` thì xóa hẳn (cascade). Row đã duyệt thì soft delete, để diff của ADDITION báo là đã xóa |
| `GET /events/:id/budget-summary` | *Tính toán*: tổng theo category, theo occurrence, theo item |

### 4.4 Recurrence rule + Occurrence – bước Schedule
`event.recurrence_rule` là cột **JSONB** của event (không còn bảng / module riêng), `null` với ONCE. Rule chỉ lưu mẫu lặp; frequency lấy từ `event.frequency`, khoảng ngày là `event.start_date .. end_date`:

```jsonc
// WEEKLY
{ "interval": 1, "byWeekdays": [1, 3] }                                 // 1 = Thứ 2 … 7 = CN
// MONTHLY theo ngày (tháng không có ngày đó thì bỏ qua)
{ "interval": 1, "monthlyMode": "DAY_OF_MONTH", "byMonthDay": 15 }
// MONTHLY theo thứ: thứ 3 tuần thứ 2 / thứ 6 cuối tháng
{ "interval": 1, "monthlyMode": "NTH_WEEKDAY", "bySetPos": 2, "byWeekday": 2 }   // bySetPos -1 = cuối
```

**Ngày được sinh ở frontend và giữ trong state** (`features/budget-planning/utils/generateDates.ts`, `utils/eventSchedule.ts`, hook `useEventSchedule`). Thuật toán giống hệt `backend/src/modules/event/recurrence/generate-dates.ts` (đã so khớp 3.000 trường hợp ngẫu nhiên); sửa một bên thì phải sửa bên kia.

Luồng UI:
1. **Bước A – Setup rule** (chỉ WEEKLY/MONTHLY): đổi rule / khoảng ngày thì danh sách ngày được sinh lại ngay ở FE, không gọi API. Ngày `EXCLUDED` và ngày `MANUAL` còn trong khoảng được giữ lại.
2. **Bước B – Calendar** (chỉ mở khi rule đã ra ít nhất 1 ngày): click ngày trống → thêm `MANUAL`; click ngày `RULE` → `PLANNED ↔ EXCLUDED`; click ngày `MANUAL` → bỏ. ONCE không có calendar.
3. **Lưu**: `POST /events` hoặc `PATCH /events/:id` gửi `{ ...event, recurrenceRule, occurrences: [{ occurrenceDate, source, status, startTime?, endTime?, note? }] }`.

Server không tin danh sách gửi lên mà kiểm tra lại (`resolve-occurrences.ts`, có test):
- Các ngày `RULE` phải **đúng bằng** các ngày rule sinh ra: thiếu thì báo dùng EXCLUDED, thừa thì báo gửi dạng MANUAL.
- Ngày `MANUAL` không trùng ngày rule; mọi ngày nằm trong `startDate..endDate`; không trùng ngày; chỉ ngày `RULE` mới được `EXCLUDED`; phải có ít nhất 1 ngày `PLANNED`.
- ONCE: đúng 1 ngày `MANUAL` = `startDate`.

| API | Ghi chú |
|---|---|
| `GET /occurrences` (`ids, eventId, occurrenceDate, source, status`) | Load danh sách vào state khi Edit; chấm ngày trên mini-calendar; danh sách buổi theo tháng ở EventRow; ma trận item × buổi |
| `PATCH /occurrences/:id` `{ status, note? }` | **Chỉ cho giai đoạn vận hành**: `SCHEDULED → COMPLETED / CANCELLED` (plan `OPERATING`). Lúc planning, mọi thay đổi ngày đi qua `PATCH /events/:id` |

Đã bỏ: `POST /recurrence-previews`, `POST /occurrences`, `DELETE /occurrences/:id`.

### 4.5 Agenda & Assignment – bước Info
| API | Ghi chú |
|---|---|
| `GET /agenda-items` (`ids, eventId, ...`) | Sắp theo `sortOrder` |
| `POST /agenda-items`, `PATCH /agenda-items/:id`, `DELETE /agenda-items/:id` | |
| `PATCH /agenda-items/reorder` `{ eventId, ids: [...] }` | Kéo thả đổi thứ tự (ghi lại `sortOrder` trong transaction) |
| `GET /assignments` (`ids, eventId, userId, responsibility`) | |
| `POST /assignments` `{ eventId, userId, responsibility }` | `userId` phải thuộc club của plan và có role `CONTRIBUTOR` hoặc `CLUB_OWNER` → nếu không thì 422. Trùng thì 409 |
| `PATCH /assignments/:id` `{ responsibility }`, `DELETE /assignments/:id` | |

### 4.6 Item + Item selection – bước Budget breakdown
| API | Ghi chú |
|---|---|
| `GET /items` (`ids, eventId, categoryId, vendorId, quantityMode, approvalState, ...`) | |
| `POST /items` `{ eventId, categoryId, vendorId?, code?, name, description?, unit?, unitPrice, quantityMode, quantity, occurrenceIds? }` | `categoryId` phải là category của chính event đó, `vendorId` là vendor bất kỳ còn hoạt động. `quantityMode` FIXED = `quantity` đơn vị / buổi; PER_PARTICIPANT = `quantity` đơn vị / người / buổi. `occurrenceIds` bỏ trống = tất cả occurrence đang `PLANNED`; tạo item_selection trong cùng transaction |
| `PATCH /items/:id`, `DELETE /items/:id` | |
| `GET /item-selections` (`ids, itemId, occurrenceId`) | Ma trận item × buổi |
| `PUT /item-selections` `{ itemId, selections: [{ occurrenceId, quantityOverride? }] }` | Thay toàn bộ danh sách buổi của 1 item (checkbox trên UI). Occurrence phải thuộc cùng event |
| `PATCH /item-selections/:id` `{ quantityOverride }` | Số lượng riêng cho 1 buổi |

### 4.7 Annual purchase – tab Annual Purchases
| API | Ghi chú |
|---|---|
| `GET /annual-purchase-items` (`ids, budgetPlanId, vendorId, expectedMonth, approvalState, ...`) | |
| `POST /annual-purchase-items`, `PATCH /annual-purchase-items/:id`, `DELETE /annual-purchase-items/:id` | |

## 5. Submission – nút Submit Plan / View Feedback & Adjustment

| API | Quyền | Xử lý |
|---|---|---|
| `POST /review-submissions` `{ budgetPlanId, clubNote? }` | CO | Server tự chọn `submit_type`: plan `DRAFT` → **ORIGIN**; `CHANGES_REQUESTED` → **RESUBMIT** (base = submission vừa bị yêu cầu sửa); `APPROVED` → **ADDITION** (base = `approved_submission_id`, bắt buộc có `clubNote`, 422 nếu diff rỗng). Các bước trong 1 transaction có lock plan: validate (422 + `errors[]`) → build `snapshot` → tính `snapshot_total` / `delta_total` → `sequence_no + 1` → plan `SUBMITTED` (ADDITION: `has_pending_adjustment = true`) → `latest_submission_id`. RESUBMIT: copy các review_item `APPROVED` của object/field không đổi (`carried_from_id`) và đánh dấu change request cũ đã `resolved_in_submission_id`. 409 nếu đang có submission mở hoặc fiscal year đã quá `planning_deadline_date` (riêng ADDITION vẫn được gửi khi fiscal year `OPERATING`) |
| `GET /review-submissions` (`ids, budgetPlanId, submitType, status, sequenceNo, submittedById, ...`) | CO (plan của mình), CH/FC | Lịch sử submit; trang Feedback & Adjustment |
| `GET /review-submissions/:id` | CO, CH/FC | Entity, gồm cả `snapshot` (FE dựng màn review từ snapshot) |
| `GET /review-submissions/:id/diff` | CO, CH/FC | *Tính toán*: thêm / sửa (từng field) / xóa so với `base_submission_id`. Chairman dùng để highlight phần thay đổi |
| `POST /review-submissions/:id/withdraw` | CO | Chỉ khi `PENDING` → `WITHDRAWN`, plan về trạng thái trước đó |

## 6. Review – Approval Queue của Chairman

| API | Quyền | Xử lý |
|---|---|---|
| `GET /review-queue` (`fiscalYearId, status, q, page, limit`) | CH/FC | *Tính toán*: mỗi club 1 dòng = plan + submission mới nhất + `{ decided, total, changeRequested }` + tổng tiền. Thay `mockData.ts` ở `features/budget-review` |
| `POST /review-submissions/:id/start-review` | CH | `PENDING → IN_REVIEW`, ghi `reviewed_by` (tự gọi khi chairman mở submission) |
| `GET /review-items` (`ids, submissionId, targetType, targetId, fieldName, decision, carriedFromId, ...`) | CO, CH/FC | Trạng thái từng object/field trên màn review và màn Feedback |
| `PUT /review-items` `{ submissionId, targetType, targetId, fieldName?, decision, comment? }` | CH | Upsert theo khóa `(submission, targetType, targetId, fieldName)`. `CHANGE_REQUESTED` bắt buộc có `comment`. `targetId` phải tồn tại trong snapshot. Chỉ khi submission `IN_REVIEW` |
| `PUT /review-items/bulk` `{ submissionId, items: [...] }` | CH | "Approve section", "Approve all items", "Approve entire plan" |
| `DELETE /review-items/:id` | CH | Undo một quyết định (về PENDING) |
| `POST /review-submissions/:id/complete` `{ decisionNote? }` | CH | 422 nếu còn object chưa được quyết định. Còn `CHANGE_REQUESTED` → submission + plan `CHANGES_REQUESTED`. Tất cả `APPROVED` → submission `APPROVED`, plan `APPROVED`, `approved_submission_id` / `approved_total` cập nhật, mọi row `DRAFT/MODIFIED` → `APPROVED`, `has_pending_adjustment = false` |
| `POST /review-submissions/:id/reject` `{ decisionNote }` | CH | ORIGIN/RESUBMIT: plan `REJECTED` (kết thúc năm). ADDITION: plan vẫn `APPROVED`; server **khôi phục live rows từ snapshot baseline** (row mới bị xóa, row MODIFIED trở về giá trị cũ, row bị xóa được khôi phục) |
| `GET /review-comments` (`ids, submissionId, reviewItemId, authorId`) | CO, CH/FC | Thread trao đổi |
| `POST /review-comments` `{ submissionId, reviewItemId?, body }` | CO, CH | |
| `PATCH /review-comments/:id`, `DELETE /review-comments/:id` | tác giả | |

## 7. Màn hình FE ↔ API

| Màn hình | API |
|---|---|
| Setup Plan (Events / Annual Purchases / Vendors) | `GET /budget-plans?fiscalYearId=`, `/events`, `/annual-purchase-items`, `/vendors`, `/budget-plans/:id/summary` |
| Create/Edit event – Info & Schedule | `/events` (kèm `recurrenceRule` + `occurrences`), `GET /occurrences`, `/agenda-items`, `/assignments`, `GET /users?clubId=` |
| Create/Edit event – Budget breakdown | `/item-categories`, `/items`, `/item-selections`, `/events/:id/budget-summary` |
| Submit Plan | `GET /budget-plans/:id/validation`, `POST /review-submissions` |
| View Feedback & Adjustment | `GET /review-submissions?budgetPlanId=`, `/review-items?submissionId=`, `/review-comments`, `GET /budget-plans/:id/diff` |
| Approval Queue | `GET /review-queue` |
| Plan review → Event info → Event budget | `GET /review-submissions/:id` (snapshot), `/diff`, `/review-items`, `/review-comments`, `start-review`, `complete`, `reject` |
| Fiscal Year Config | `/fiscal-years` (GET, PATCH), `publish` |

## 8. Những điểm cần anh/chị chốt

1. **EVENT có `UK(budget_plan_id, code)` nhưng không có cột `code`** trong diagram. Entity hiện **không có `code`**. Nếu cần mã kiểu `EVT-2026-001` để hiển thị thì thêm cột vào.
2. **ITEM đã bỏ `apply_to`**: một item áp vào những buổi nằm trong `item_selection`. Đề xuất: tạo item mà không chọn buổi thì mặc định chọn tất cả buổi; thêm buổi mới sau đó thì **không** tự gắn vào item cũ, chỉ cảnh báo ở validation. OK không?
3. ~~FISCAL_YEAR không còn ngày vận hành~~ → đã chốt: ngày event phải nằm trong năm N của FY N (01/01 → 31/12).
4. **Role**: diagram ghi `FC`, code đang là `FINANCIAL_CONTROLLER`. Entity giữ nguyên enum hiện tại.
5. Unique tên vendor / category: entity dùng unique phân biệt hoa thường; migration nên dùng `lower(name)` (đã có trong `docs/database-redesign/schema.sql`).

## 9. Hiện trạng code

- **Backend xong theo plan này** (`backend/src/modules/*`, `common/access`): fiscal-year, budget-plan, vendor, item-category, event, occurrence (GET), agenda-item, assignment, item, item-selection, annual-purchase-item, review (submissions / review-items / comments / queue), jobs (year rollover + reconcile). Quyền dùng chung ở `PlanAccessService`; nội dung plan / snapshot ở `PlanDataService`; diff ở `snapshot-diff.ts`.
- **Migration** `database/migrations/1725400000000-NewPlanningModel.ts` (đã chạy trên Neon) + **seed** `database/seeds/demo.seed.ts` (5 club, đủ role, FY năm nay OPERATING + năm sau PLANNING, plan rỗng cho mỗi club).
- **Test**: `npm test` trong backend (17 test: sinh ngày, kiểm tra occurrences, budget, diff).
- **Frontend**: sidebar + route theo role; Setup Plan / event editor (ngày sinh ở FE) / Feedback & Adjustment (club); Approval Queue / Submissions / Plan review / Event review với hover request change (chairman). Chưa đụng phần event operation.
- Job 3, 4 (nhắc hạn, đóng buổi) chưa làm: cần module notification và phần operation.

## 10. Thứ tự implement đề xuất

1. Migration + xóa module cũ + đăng ký module mới (build xanh lại).
2. Background job year-rollover + tạo plan khi tạo club → Fiscal year (PATCH, publish) → Budget plan (list / summary).
3. Vendor, Item category, Event, Recurrence rule + Occurrence, Agenda, Assignment.
4. Item, Item selection, Annual purchase, budget-summary, validation.
5. Submission (snapshot builder, diff) → Review items / comments / complete / reject → Review queue.
6. ADDITION + khôi phục khi reject → phần chuyển sang vận hành trong job year-rollover.

## 11. Background job

Chạy bằng `@nestjs/schedule`, theo giờ `Asia/Ho_Chi_Minh`. Mọi job phải **idempotent** (chạy lại không tạo trùng; dựa vào unique `fiscal_year.year` và `budget_plan(club_id, fiscal_year_id)`) và chạy trong transaction. Nếu backend chạy nhiều instance, chỉ một instance được chạy mỗi job: đề xuất thêm bảng `job_run(job_name, period_key)` unique để khóa theo kỳ.

| # | Job | Lịch | Việc làm |
|---|---|---|---|
| 1 | **Year rollover** | 00:00 ngày 1/1 (và chạy lại lúc khởi động nếu kỳ này chưa chạy) | Năm mới là Y. ① Tạo `fiscal_year` Y+1 ở `DRAFT` (mặc định `planning_open_date = 01/01/Y`, `planning_deadline_date = 15/12/Y`, `target_budget_pool = 0`; chairman chỉnh rồi publish). ② Tạo `budget_plan` DRAFT (code `BP-<Y+1>-<club>`) cho mọi club ACTIVE. ③ FY Y `PLANNING → OPERATING`: plan `APPROVED → OPERATING`, occurrence `PLANNED → SCHEDULED`; submission còn `PENDING/IN_REVIEW` → `WITHDRAWN`; plan chưa được duyệt thì không vận hành. ④ FY Y-1 `OPERATING → CLOSED`, plan `OPERATING → CLOSED` |
| 2 | **Club plan reconcile** | Hằng ngày 00:10 | Club ACTIVE nào chưa có plan cho năm hiện tại thì tạo (bù cho trường hợp tạo club mà bước tạo plan bị lỗi). Việc tạo plan chính vẫn nằm trong `ClubService.create` để club mới có plan ngay |
| 3 | **Nhắc hạn nộp** | Hằng ngày 08:00 | Trước `planning_deadline_date` 7 ngày và 1 ngày: nhắc club có plan còn `DRAFT / CHANGES_REQUESTED`. Cần có module notification (chưa có trong data model) |
| 4 | **Đóng buổi đã qua** (giai đoạn vận hành) | Hằng ngày 01:00 | Occurrence `SCHEDULED` đã qua ngày mà chưa được cập nhật thì nhắc club cập nhật `COMPLETED / CANCELLED`. Để khi làm phần operation |

Đã bỏ khỏi API: `POST /fiscal-years` (job 1 tạo) và `POST /fiscal-years/:id/start-operation` (job 1 chuyển).
