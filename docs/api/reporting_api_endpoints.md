# Reporting and Forecast API

The Reporting module is read-only. It derives every value from the latest approved budget plan and expense invoices; it does not store duplicated totals or forecast values.

## Authorization

- Chairman and Financial Controller can view all clubs or filter by `clubId`.
- Club Owner is always restricted to the assigned club.
- Contributor cannot access financial reports.

## Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/reports/financial?fiscalYear=&clubId=&asOfDate=` | Budget, actual spending, remaining budget, monthly pace and year-end forecast |
| GET | `/api/reports/financial/export?fiscalYear=&clubId=&asOfDate=` | Export the same filtered dataset as CSV |

## Calculation rules

- Approved Budget comes from the latest approved plan per club for the selected fiscal year.
- Actual Spending includes only items belonging to an approved invoice.
- Pending Amount includes only pending-review invoices and is excluded from Actual Spending.
- Unplanned Spending is a subset of Actual Spending and is not added twice.
- Remaining Budget is `max(Approved Budget - Actual Spending, 0)`.
- Forecast uses a transparent linear pace: `Actual Spending / elapsed fiscal days × total fiscal days`.
- Forecast values are calculated at request time and are never treated as accounting source data.

