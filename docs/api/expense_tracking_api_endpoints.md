# Expense Tracking API

All routes use the `/api/expense-invoices` prefix and require the `accessToken`
HTTP-only cookie.

## Club Owner and Contributor

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/expense-invoices` | List visible invoices with status, scope, allocation, date and search filters |
| `GET` | `/expense-invoices/summary` | Return Approved Amount, Actual Spending, Pending Review and Unplanned Spending |
| `GET` | `/expense-invoices/reference-data` | Return Approved Budget Plans and their Budget Plan Items |
| `POST` | `/expense-invoices` | Create a Draft invoice |
| `PATCH` | `/expense-invoices/:id` | Edit a Draft using optimistic `version` |
| `POST` | `/expense-invoices/:id/documents` | Upload one PDF, JPG or PNG document, maximum 10 MB |
| `DELETE` | `/expense-invoices/:id/documents/:documentId` | Remove a document from a Draft |
| `POST` | `/expense-invoices/:id/submit` | Submit a complete Draft for review |

Contributors can only see and edit their own invoices. Club Owners can see all
invoices for their assigned club. A submitted invoice needs at least one item
and one document.

## Financial Controller

| Method | Route | Purpose |
| --- | --- | --- |
| `PATCH` | `/expense-invoices/:id/review` | Correct header or item data and write before/after history |
| `POST` | `/expense-invoices/:id/approve` | Approve the complete invoice and include all items in Actual Spending |
| `POST` | `/expense-invoices/:id/reject` | Reject the complete invoice with a required reason |
| `GET` | `/expense-invoices/unplanned` | List items without a Budget Plan Item allocation |

Review, approve and reject requests require the current invoice `version`.
They lock the invoice row inside a transaction. A stale request or a second
decision returns `409 Conflict`.

## Spending rules

```text
Actual Spending    = SUM(item.actual_amount) for APPROVED invoices
Pending Amount     = SUM(item.actual_amount) for PENDING_REVIEW invoices
Unplanned Spending = approved Actual Spending where budget_plan_item_id is null
```

Unplanned Spending is already included in Actual Spending and is never added a
second time. Draft, Pending Review and Rejected invoices do not contribute to
Actual Spending.

### Event spending summary

`GET /api/expense-invoices/event-spending-summary`

Available to Chairman and Club Owner. Returns the latest approved event budget items with approved budget, approved invoice spending, remaining budget, and a compact spending status.
