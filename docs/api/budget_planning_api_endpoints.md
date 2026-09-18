| # | Method | Endpoint | Role | Mô tả |
|---|---|---|---|---|
| **FISCAL YEAR** ||||
| 1 | | | System | API tạo fiscal year được tạo 1/1 hàng năm thông qua cơ chế background job |
| 2 | GET | `/fiscal-years?status=&page=&limit=&sort=` | All | Danh sách fiscal year |
| 3 | GET | `/fiscal-years/{id}` | All | Chi tiết 1 fiscal year |
| 4 | PATCH | `/fiscal-years/{id}` | Chairman | Sửa fiscal year (khi DRAFT) |
| 5 | POST | `/fiscal-years/{id}/publish` | Chairman | Publish — mở cho club nộp (DRAFT→OPEN) |
| **BUDGET PLAN** ||||
| 7 | POST | `/budget-plans` | Club Owner | Tạo plan (DRAFT) |
| 8 | GET | `/budget-plans?fiscalYearId=&clubId=&status=&page=&limit=` | Theo quyền | Danh sách plan |
| 9 | GET | `/budget-plans/{id}?include=events,clubItems,approvals` | Theo quyền | Chi tiết plan |
| 10 | PATCH | `/budget-plans/{id}` | Club Owner | Sửa metadata plan(chỉ khi DRAFT) |
| 12 | POST | `/budget-plans/{id}/submit` | Club Owner | Submit plan cho Chairman |
| **EVENT & ITEM** ||||
| 13 | POST | `/budget-plans/{planId}/events` | Club Owner, Contributor | Thêm event vào plan |
| 14 | PATCH | `/budget-plans/{planId}/events/{eventId}` | Club Owner, Contributor | Sửa event |
| 15 | DELETE | `/budget-plans/{planId}/events/{eventId}` | Club Owner, Contributor | Xóa event |
| 16 | POST | `/events/{eventId}/items` | Club Owner, Contributor | Thêm item vào event |
| 17 | PATCH | `/events/{eventId}/items/{itemId}` | Club Owner, Contributor | Sửa item |
| 18 | DELETE | `/events/{eventId}/items/{itemId}` | Club Owner, Contributor | Xóa item |
| 19 | POST | `/budget-plans/{planId}/club-items` | Club Owner, Contributor | Thêm club usage item |
| 20 | PATCH | `/budget-plans/{planId}/club-items/{itemId}` | Club Owner, Contributor | Sửa club item |
| 21 | DELETE | `/budget-plans/{planId}/club-items/{itemId}` | Club Owner, Contributor | Xóa club item |
| **REVIEW & APPROVAL** ||||
| 22 | GET | `/budget-plans?status=SUBMITTED&sort=submittedAt` | Chairman | Hàng đợi duyệt |
| 23 | GET | `/budget-plans/{id}/review-progress` | Chairman | Tiến độ duyệt + `canApproveWhole` |
| 24 | POST | `/events/{eventId}/items/{itemId}/decisions` | Chairman | Quyết định 1 item (APPROVE/REJECT/REQUEST_CHANGE) |
| 25 | POST | `/budget-plans/{planId}/events/{eventId}/decisions` | Chairman | Quyết định 1 event |
| 26 | POST | `/budget-plans/{planId}/club-items/{itemId}/decisions` | Chairman | Quyết định 1 club item |
| 27 | POST | `/budget-plans/{planId}/decisions` | Chairman | Quyết định cả plan (APPROVE/REJECT/REQUEST_CHANGE) |
| 28 | GET | `/budget-plans/{id}/approvals?sort=-createdAt` | Chairman, Club Owner, FC | Lịch sử quyết định (audit) |
| **CHANGE REQUEST** ||||
| 29 | GET | `/budget-plans/{id}/change-requests?status=OPEN` | Club Owner | Xem feedback cần sửa |
