CONTINUE THE EXISTING ADMA DESIGN

Extend the existing ADMA prototype by completing the full Expense Tracking module.

Do not redesign the global application shell, sidebar, header, typography, spacing, buttons, tables, status badges, cards, modals, form controls, or color system.

Reuse all existing ADMA components and design tokens.

The result must look like one continuous enterprise application, not a separate product.

Create a functional, clickable, desktop-first prototype. Use English for all user interface text.

==================================================
1. EXPENSE TRACKING BUSINESS FLOW
==================================================

Use the following confirmed workflow:

1. A Club Owner or Contributor records an expense invoice.

2. Each invoice contains:
   - One invoice header.
   - One or more invoice items.
   - One or more uploaded invoice documents or receipts.

3. The Club Owner or Contributor may:
   - Save the invoice as Draft.
   - Edit a Draft invoice.
   - Submit the complete invoice for review.

4. After submission, the invoice status becomes Pending Review.

5. A Pending Review invoice is provisional:
   - It must not be included in Actual Spending.
   - It must appear in the Financial Controller’s Pending Review queue.
   - The submitter can view it but cannot edit it while it is under review.

6. The Financial Controller reviews the entire invoice.

7. The Financial Controller may directly correct invoice information before making a decision, including:
   - Invoice header information.
   - Quantity.
   - Unit price.
   - Actual amount.
   - Budget item allocation.
   - Category.
   - Description.

8. The Financial Controller approves or rejects the entire invoice.
   - Do not support partial item approval.
   - Do not place approval checkboxes on individual invoice items.

9. When the Financial Controller approves the invoice:
   - The complete invoice becomes Approved.
   - All invoice items become part of official Actual Spending.
   - Chairman and Financial Controller dashboards update automatically.
   - Approval information is saved in the invoice history.

10. When the Financial Controller rejects the invoice:
    - The invoice becomes Rejected.
    - A rejection reason is required.
    - Its amount is not included in Actual Spending.

11. An invoice item may optionally be linked to a Budget Plan Item.

12. If no appropriate Budget Plan Item exists:
    - Allow the invoice item to remain Unplanned.
    - Clearly label it as “Unplanned”.
    - The Financial Controller is still allowed to approve the complete invoice.
    - Once approved, its amount is included in total Actual Spending.
    - It must also be shown separately as Unplanned Spending.

13. Actual Spending is calculated only from Approved invoice items.

14. Pending and Rejected invoices must never be included in Actual Spending.

15. Compare expenses against the latest Approved Budget Plan.

16. Do not create a CSV or Excel import workflow in this prototype.

The action “Approve & Import” means internally approving the invoice and including it in Actual Spending. It does not mean uploading a spreadsheet.

==================================================
2. EXPENSE ROLES AND ACCESS
==================================================

Create role-specific experiences for the following roles.

CLUB OWNER

The Club Owner can:
- View expense information for their own club.
- View all invoices submitted for their club.
- Create a new expense invoice.
- Save an invoice as Draft.
- Edit a Draft invoice.
- Submit an invoice for review.
- View Pending, Approved, and Rejected invoices.
- View rejection reasons.
- View invoice history.
- View the club’s Approved Amount and Actual Spending.

CONTRIBUTOR

The Contributor can:
- View expense information for their assigned club.
- View their own invoice submissions.
- Create a new expense invoice.
- Save an invoice as Draft.
- Edit their own Draft invoices.
- Submit an invoice for review.
- View the status of their submitted invoices.
- View rejection reasons and invoice history.

Use the same core UI for Club Owner and Contributor, but apply role-based data visibility.

Provide a “My Invoices” view for Contributors.

Provide both “All Club Invoices” and “My Invoices” views for Club Owners.

FINANCIAL CONTROLLER

The Financial Controller can:
- View invoices from all clubs.
- View the Pending Review queue.
- Open and verify invoice documents.
- Review all invoice items.
- Correct invoice data directly before approval.
- Change a planned budget allocation.
- Mark an item as Unplanned when no suitable budget item exists.
- Approve the complete invoice.
- Reject the complete invoice.
- Enter a rejection reason.
- View processed invoices.
- View Approved Amount and Actual Spending for every club.
- View unplanned expense items.
- View complete invoice history.

CHAIRMAN

The Chairman has read-only expense access.

The Chairman can:
- View expense summaries across all clubs.
- View the Approved Amount and Actual Spending for each club.
- View Pending invoice amounts separately.
- View approved Unplanned Spending.
- Open a club expense detail page.
- View expense data by budget plan item.
- View invoices and invoice documents.
- View invoice history.
- Export expense reports.

The Chairman cannot:
- Create invoices.
- Edit invoices.
- Approve or reject invoices.
- Change allocations.

==================================================
3. TERMINOLOGY
==================================================

Use these exact user-facing terms consistently:

- Approved Amount
- Actual Spending
- Pending Review
- Unplanned Spending
- Draft
- Approved
- Rejected
- Invoice
- Invoice Item
- Budget Plan Item
- Submitted By
- Reviewed By
- Approve & Import
- Rejection Reason
- Expense History

Do not use these terms:

- Delta
- Variance
- Actual Spending Entry
- Ledger Entry
- Expense Review Record
- Database Record
- Foreign Key

Do not display technical database terminology to users.

Always show Approved Amount and Actual Spending as separate values.

Do not create a “Variance” or “Delta” column.

A subtle warning badge may indicate that Actual Spending is higher than the Approved Amount, but do not display a calculated difference amount.

==================================================
4. SHARED EXPENSE COMPONENTS
==================================================

Create and reuse these components throughout the Expense Tracking module:

- Expense summary KPI card
- Invoice status badge
- Allocation status badge
- Invoice data table
- Invoice item editor table
- Invoice item read-only table
- Club expense card
- Filter bar
- Search field
- File upload area
- Invoice attachment preview
- Activity timeline
- Confirmation modal
- Rejection modal
- Empty state
- Loading state
- Validation message
- Success toast
- Warning banner
- Pagination
- Breadcrumb
- Page header
- Role badge

Status badge colors:

- Draft: neutral gray
- Pending Review: amber
- Approved: green
- Rejected: red
- Unplanned: orange
- Planned: blue or neutral outlined badge

Keep colors restrained and accessible. The overall application should remain primarily white, light gray, charcoal, and muted blue.

==================================================
5. SHARED MOCK DATA
==================================================

Use consistent mock data across all Expense Tracking pages.

Planning Cycle:
FY 2026

Primary example club:
Badminton Club

Latest Approved Budget Plan:
Badminton Club Annual Budget 2026

Approved Budget Plan Items:

1. Shuttlecocks
   - Category: Equipment
   - Approved Quantity: 100 tubes
   - Approved Unit Price: VND 10,000
   - Approved Amount: VND 1,000,000

2. Badminton Rackets
   - Category: Equipment
   - Approved Quantity: 10 rackets
   - Approved Unit Price: VND 1,000,000
   - Approved Amount: VND 10,000,000

Total Approved Amount:
VND 11,000,000

Approved Actual Spending:

1. Shuttlecocks
   - Actual Quantity: 200 tubes
   - Actual Unit Price: VND 10,000
   - Actual Spending: VND 2,000,000

2. Badminton Rackets
   - Actual Quantity: 10 rackets
   - Actual Unit Price: VND 900,000
   - Actual Spending: VND 9,000,000

3. Refreshments
   - No matching Budget Plan Item
   - Allocation: Unplanned
   - Actual Spending: VND 800,000

Total Actual Spending:
VND 11,800,000

Unplanned Spending:
VND 800,000

The total Actual Spending already includes the VND 800,000 Unplanned Spending. Never add it twice.

Also create realistic data for:
- Gaming Club
- Art Club
- Robotics Club
- Science Club

Use the same club names, amounts, statuses, invoice numbers, and users consistently across every page.

==================================================
6. EXPENSE NAVIGATION
==================================================

Under the existing EXPENSE sidebar section, add role-aware navigation.

For Club Owner and Contributor:

EXPENSE
- Expense Overview
- My Invoices
- Record Expense

For Financial Controller:

EXPENSE
- Expense Control Center
- Pending Review
- All Invoices
- Unplanned Expenses

For Chairman:

EXPENSE
- Expense Overview
- Club Spending
- Expense Reports

Keep the selected navigation item highlighted using the existing sidebar pattern.

==================================================
7. PAGE 1 — CLUB OWNER EXPENSE OVERVIEW
==================================================

Frame name:
Expense / Club Owner / Overview

Page title:
Expense Tracking

Subtitle:
Track your club’s invoices and official spending.

Top-right primary action:
+ Record Expense

Show four KPI cards:

1. Approved Amount
   - VND 11,000,000

2. Actual Spending
   - VND 11,800,000
   - Include only Approved invoices.

3. Pending Review
   - Show the number of pending invoices.
   - Show pending amount as secondary text.

4. Unplanned Spending
   - VND 800,000
   - Explain that this amount is already included in Actual Spending.

Below the KPI cards, create an “Expense Invoices” panel.

Provide scope tabs:
- All Club Invoices
- My Invoices

Provide status tabs:
- All
- Draft
- Pending Review
- Approved
- Rejected

Add filters:
- Search invoice number or vendor
- Date range
- Status
- Submitted by
- Allocation type: All, Planned, Contains Unplanned Items
- Apply
- Clear

Invoice table columns:
- Invoice Number
- Invoice Date
- Vendor
- Number of Items
- Total Amount
- Allocation
- Submitted By
- Status
- Last Updated
- Actions

Row actions:
- View
- Edit, only when the invoice is Draft
- Continue Draft, when applicable

Do not show Edit for Pending Review or Approved invoices.

Clicking “+ Record Expense” opens the Record Expense page.

Clicking an invoice opens the Invoice Detail page.

Add pagination at the bottom of the table.

==================================================
8. PAGE 2 — CONTRIBUTOR EXPENSE OVERVIEW
==================================================

Frame name:
Expense / Contributor / My Invoices

Use the same visual structure as the Club Owner overview.

Differences:

Page title:
My Expense Invoices

Subtitle:
Create invoices and track the review status of your submissions.

Default scope:
My Invoices

Show:
- My Drafts
- My Pending Invoices
- My Approved Invoices
- My Rejected Invoices

Do not show invoices submitted by unrelated users unless the Contributor has explicit access.

Top-right primary action:
+ Record Expense

Use the same table structure and status tabs as the Club Owner page.

==================================================
9. PAGE 3 — RECORD EXPENSE INVOICE
==================================================

Frame name:
Expense / Club User / Record Expense

Page title:
Record Expense Invoice

Subtitle:
Enter the invoice information and submit it to the Financial Controller.

Show a breadcrumb:
Expense Tracking / Record Expense

Create one complete form with the following sections.

SECTION A — INVOICE INFORMATION

Fields:
- Club
  - Read-only.
  - Automatically use the current user’s assigned club.

- Budget Plan
  - Default to the latest Approved Budget Plan.
  - Display plan title and planning cycle.
  - Do not allow selection of Draft or Rejected plans.

- Invoice Number
  - Required.

- Invoice Date
  - Required date picker.

- Vendor Name
  - Required.

- Description
  - Optional multiline field.

- Submitted By
  - Read-only current user.

SECTION B — INVOICE DOCUMENTS

Create a large drag-and-drop upload area.

Supported visual examples:
- PDF
- JPG
- PNG

Show uploaded files as cards with:
- File name
- File type
- File size
- Preview
- Remove action

Require at least one invoice document before submission.

SECTION C — INVOICE ITEMS

Create an editable table.

Columns:
- Item Description
- Category
- Quantity
- Unit
- Unit Price
- Actual Amount
- Budget Plan Item
- Allocation
- Action

Behavior:
- Actual Amount = Quantity × Unit Price.
- Format monetary values as VND.
- Allow decimal quantity when appropriate.
- Budget Plan Item is optional.
- When a Budget Plan Item is selected, show:
  - Approved item name
  - Approved quantity
  - Approved unit price
  - Approved amount

- When no Budget Plan Item is selected:
  - Set Allocation to Unplanned.
  - Display an orange “Unplanned” badge.
  - Show helper text:
    “This item will be reviewed as an unplanned expense.”

Provide:
- + Add Item
- Remove Item
- Duplicate Item

Display a summary below the item table:
- Number of Items
- Planned Amount
- Unplanned Amount
- Invoice Total

SECTION D — INTERNAL NOTE

Optional multiline field:
Note to Financial Controller

Page actions:
- Cancel
- Save Draft
- Submit for Review

Submission validation:
- Invoice number is required.
- Invoice date is required.
- Vendor is required.
- At least one document is required.
- At least one invoice item is required.
- Quantity must be greater than zero.
- Unit price cannot be negative.
- Every item must have a description.
- Unplanned items are allowed and must not block submission.

When “Submit for Review” is clicked:
- Open a confirmation modal.
- Show invoice number, number of items, total amount, and unplanned amount.
- Explain that the invoice will be locked while it is under review.
- Buttons:
  - Cancel
  - Confirm Submission

After confirmation:
- Change status to Pending Review.
- Show a success toast.
- Navigate to the Invoice Detail page.

==================================================
10. PAGE 4 — CLUB USER INVOICE DETAIL
==================================================

Frame name:
Expense / Club User / Invoice Detail

Page title format:
Invoice INV-BAD-2026-014

Show a prominent status badge.

Top summary panel:
- Invoice Number
- Club
- Budget Plan
- Vendor
- Invoice Date
- Submitted By
- Submitted At
- Total Amount
- Allocation Summary
- Status

Main content should use tabs:

TAB 1 — Invoice Details

Show invoice header information and a read-only invoice item table.

Columns:
- Item
- Category
- Quantity
- Unit
- Unit Price
- Actual Amount
- Budget Plan Item
- Allocation

TAB 2 — Documents

Show document preview cards.

Allow:
- Open preview
- Download

TAB 3 — Expense History

Use a vertical timeline.

Example events:
- Draft created
- Invoice document uploaded
- Item added
- Submitted for review
- Invoice information corrected by Financial Controller
- Approved and imported into Actual Spending
- Rejected with reason

Each history entry shows:
- Date and time
- User name
- User role
- Action
- Short description

Permission behavior:
- Draft invoices show an Edit button.
- Pending Review invoices are read-only for Club Owner and Contributor.
- Approved invoices are read-only.
- Rejected invoices show the rejection reason prominently.

For a Pending Review invoice, show an informational banner:
“This invoice is awaiting Financial Controller review and is not yet included in Actual Spending.”

For an Approved invoice, show:
“This invoice is included in Actual Spending.”

For a Rejected invoice, show:
“This invoice was rejected and is not included in Actual Spending.”

==================================================
11. PAGE 5 — FINANCIAL CONTROLLER CONTROL CENTER
==================================================

Frame name:
Expense / Financial Controller / Control Center

Page title:
Expense Control Center

Subtitle:
Review submitted invoices and monitor official spending across all clubs.

Show KPI cards:

1. Pending Review
   - Number of invoices

2. Pending Amount
   - Total amount from Pending Review invoices
   - Clearly state that it is not included in Actual Spending

3. Approved Today
   - Number and total amount

4. Unplanned Pending
   - Number of pending invoices containing unplanned items

5. Actual Spending
   - Sum of approved invoice items

Create a prominent Pending Review section.

Filters:
- Search invoice number or vendor
- Planning cycle
- Club
- Submission date range
- Allocation: All, Planned, Contains Unplanned Items
- Amount range
- Apply
- Clear

Pending Review table columns:
- Invoice Number
- Club
- Vendor
- Invoice Date
- Submitted By
- Submitted At
- Items
- Unplanned Items
- Total Amount
- Waiting Time
- Action

Primary row action:
Review Invoice

Highlight invoices containing unplanned items with an orange badge.

Do not provide inline Approve or Reject buttons in the table. The Financial Controller must open and inspect the complete invoice first.

Below the queue, show a “Recently Processed” table.

Columns:
- Invoice Number
- Club
- Total Amount
- Decision
- Reviewed By
- Reviewed At
- Action

==================================================
12. PAGE 6 — FINANCIAL CONTROLLER PENDING QUEUE
==================================================

Frame name:
Expense / Financial Controller / Pending Review

Page title:
Pending Invoice Review

Subtitle:
Review invoices submitted by clubs before they become official Actual Spending.

Show a full-width, data-dense queue.

Add status tabs:
- All Pending
- Contains Unplanned Items
- Waiting Over 3 Days

Add sorting:
- Oldest submission
- Newest submission
- Highest amount
- Club name

Provide pagination and result count.

Display an empty state when no invoices are pending:
“All submitted invoices have been reviewed.”

==================================================
13. PAGE 7 — FINANCIAL CONTROLLER INVOICE REVIEW
==================================================

Frame name:
Expense / Financial Controller / Invoice Review

This is the most important operational page in the Expense Tracking module.

Page title format:
Review Invoice INV-BAD-2026-014

Show breadcrumb:
Expense Control Center / Pending Review / INV-BAD-2026-014

Top information strip:
- Club
- Budget Plan
- Vendor
- Invoice Date
- Submitted By
- Submitted At
- Status: Pending Review
- Total Amount

Use a two-column review layout.

LEFT COLUMN — DOCUMENT VIEWER

Show:
- Large PDF or image preview
- Previous and next document controls
- Zoom in
- Zoom out
- Rotate
- Download
- File list

RIGHT COLUMN — STRUCTURED INVOICE DATA

Show editable invoice header fields:
- Invoice Number
- Invoice Date
- Vendor
- Description

Show an editable invoice item table:
- Item Description
- Category
- Quantity
- Unit
- Unit Price
- Actual Amount
- Budget Plan Item
- Allocation
- Action

When an item is mapped to a Budget Plan Item, display a small comparison panel:

Approved information:
- Approved Quantity
- Approved Unit Price
- Approved Amount

Invoice information:
- Actual Quantity
- Actual Unit Price
- Actual Amount

Do not calculate or display Delta or Variance.

Use the labels:
- Approved Unit Price
- Actual Unit Price
- Approved Amount
- Actual Spending

If the Financial Controller changes any field:
- Show an “Unsaved Changes” indicator.
- Enable the “Save Review Changes” button.
- Record changes in Expense History.
- Display before and after values in the history, not directly in the main invoice table.

For Unplanned items:
- Display an orange warning panel.
- Show:
  “No Budget Plan Item is assigned. If this invoice is approved, this amount will be included in Actual Spending and reported separately as Unplanned Spending.”

Allow the Financial Controller to:
- Assign a Budget Plan Item.
- Remove an allocation and mark the item as Unplanned.
- Correct quantity.
- Correct unit price.
- Correct item description.
- Add or remove an invoice item if necessary.

Show a totals panel:
- Planned Amount
- Unplanned Amount
- Invoice Total

Sticky page actions:
- Back to Queue
- Save Review Changes
- Reject
- Approve & Import

REJECT FLOW

When Reject is clicked:
- Open a modal titled “Reject Invoice”.
- Require a rejection reason.
- Show optional internal note.
- Buttons:
  - Cancel
  - Confirm Rejection

After confirmation:
- Status becomes Rejected.
- The invoice remains excluded from Actual Spending.
- Add a history event.
- Show a success toast.
- Return to Pending Review queue.

APPROVAL FLOW

When Approve & Import is clicked:
- Open a confirmation modal titled “Approve Invoice”.
- Show:
  - Invoice number
  - Club
  - Number of items
  - Planned amount
  - Unplanned amount
  - Total amount
  - Latest Approved Budget Plan

If the invoice contains unplanned items, show an orange warning:
“This invoice contains unplanned spending. The amount will be included in total Actual Spending and reported separately.”

Confirmation text:
“Approving this invoice will include all invoice items in official Actual Spending.”

Buttons:
- Cancel
- Approve & Import

After confirmation:
- Status becomes Approved.
- Store Reviewed By and Reviewed At.
- Add an approval history event.
- Update all Actual Spending summaries.
- Show a success toast:
  “Invoice approved and included in Actual Spending.”
- Navigate to the approved Invoice Detail page.

Do not allow partial invoice approval.

==================================================
14. PAGE 8 — FINANCIAL CONTROLLER ALL INVOICES
==================================================

Frame name:
Expense / Financial Controller / All Invoices

Page title:
All Expense Invoices

Create tabs:
- All
- Pending Review
- Approved
- Rejected
- Contains Unplanned Items

Filters:
- Planning cycle
- Club
- Status
- Vendor
- Invoice date
- Reviewed date
- Submitted by
- Reviewed by
- Allocation type
- Amount range

Table columns:
- Invoice Number
- Club
- Vendor
- Invoice Date
- Submitted By
- Total Amount
- Allocation
- Status
- Reviewed By
- Reviewed At
- Action

Actions:
- Review for Pending Review invoices
- View for Approved or Rejected invoices

Include:
- Pagination
- Results count
- Export current list

==================================================
15. PAGE 9 — UNPLANNED EXPENSES
==================================================

Frame name:
Expense / Financial Controller / Unplanned Expenses

Page title:
Unplanned Expenses

Subtitle:
Monitor approved and pending invoice items that are not linked to a Budget Plan Item.

Show KPI cards:
- Pending Unplanned Amount
- Approved Unplanned Spending
- Number of Clubs Affected
- Number of Unplanned Items

Tabs:
- Pending Review
- Approved

Filters:
- Planning cycle
- Club
- Category
- Date range
- Invoice status

Table columns:
- Invoice Number
- Club
- Invoice Date
- Vendor
- Item Description
- Category
- Quantity
- Unit Price
- Actual Amount
- Status
- Action

Clicking a row opens the relevant Invoice Detail or Invoice Review page.

Clearly explain:
“Approved unplanned items are included in Actual Spending.”

==================================================
16. PAGE 10 — APPROVED INVOICE DETAIL FOR FINANCIAL CONTROLLER
==================================================

Frame name:
Expense / Financial Controller / Approved Invoice Detail

Use the same invoice detail layout but make financial information read-only.

Show:
- Approved status
- Reviewed By
- Reviewed At
- Included in Actual Spending indicator

Tabs:
- Invoice Details
- Documents
- Expense History

The Expense History timeline must include all direct corrections made during review.

Example history entry:
“Unit price changed from VND 950,000 to VND 900,000 by Financial Controller before approval.”

Do not use the word “Delta”.

==================================================
17. PAGE 11 — CHAIRMAN EXPENSE OVERVIEW
==================================================

Frame name:
Expense / Chairman / Overview

Page title:
Expense Tracking

Subtitle:
Monitor approved budgets and official spending across all clubs.

This page is read-only.

Create a filter bar:
- Planning Cycle
- Date Range
- Club
- Invoice Status
- Apply
- Clear

Show summary KPI cards:

1. Number of Clubs

2. Approved Amount
   - Total from the latest Approved Budget Plans

3. Actual Spending
   - Total from Approved invoices only

4. Pending Review
   - Display count and amount separately
   - Do not include this amount in Actual Spending

5. Unplanned Spending
   - Approved unplanned amount
   - State that it is already included in Actual Spending

Below the KPI cards, display clubs as either cards or a compact table. Use cards for the default view and provide a table view toggle.

Each club card must show:
- Club Name
- Approved Amount
- Actual Spending
- Pending Review Amount
- Unplanned Spending
- Number of Approved Invoices
- View Details action

Show Approved Amount and Actual Spending next to each other.

Do not show a Variance or Delta amount.

When Actual Spending exceeds the Approved Amount:
- Use a restrained warning badge.
- Label it “Actual exceeds approved”.
- Do not show a calculated difference.

Clicking “View Details” opens the Chairman Club Expense Detail page.

==================================================
18. PAGE 12 — CHAIRMAN CLUB EXPENSE DETAIL
==================================================

Frame name:
Expense / Chairman / Club Detail

Page title:
Badminton Club Expense Detail

Subtitle:
FY 2026 · Badminton Club Annual Budget 2026

This page is read-only.

Show summary cards:
- Approved Amount: VND 11,000,000
- Actual Spending: VND 11,800,000
- Pending Review Amount
- Unplanned Spending: VND 800,000

Add tabs:

TAB 1 — Budget Item Spending

Create a detailed table.

Columns:
- Budget Plan Item
- Category
- Approved Quantity
- Approved Unit Price
- Approved Amount
- Actual Quantity
- Actual Unit Price
- Actual Spending
- Status
- Action

Example rows:

Shuttlecocks:
- Approved Amount: VND 1,000,000
- Actual Spending: VND 2,000,000

Badminton Rackets:
- Approved Amount: VND 10,000,000
- Actual Spending: VND 9,000,000

Do not add a Difference, Variance, or Delta column.

Use subtle status badges:
- Within approved amount
- Actual exceeds approved

TAB 2 — Approved Invoices

Table columns:
- Invoice Number
- Invoice Date
- Vendor
- Items
- Actual Spending
- Reviewed By
- Approved At
- Action

TAB 3 — Pending Invoices

Explain that pending amounts are provisional and excluded from Actual Spending.

Table columns:
- Invoice Number
- Vendor
- Submitted By
- Submitted At
- Total Amount
- Action

TAB 4 — Unplanned Spending

Show approved invoice items without Budget Plan Item allocation.

Table columns:
- Invoice Number
- Date
- Vendor
- Item
- Category
- Actual Spending
- Approved By
- Action

Display an informational note:
“Unplanned Spending is included in the club’s total Actual Spending.”

TAB 5 — Expense History

Show a read-only chronological activity timeline for the club’s invoices.

==================================================
19. PAGE 13 — CHAIRMAN READ-ONLY INVOICE DETAIL
==================================================

Frame name:
Expense / Chairman / Invoice Detail

Reuse the Approved Invoice Detail component.

Show:
- Invoice metadata
- Items
- Approved Amount references
- Actual Spending
- Planned or Unplanned allocation
- Documents
- Complete history
- Submitted By
- Reviewed By
- Submitted At
- Approved At

Do not show:
- Edit controls
- Save button
- Approve button
- Reject button

Provide:
- Back to Club Detail
- Download Invoice
- Export Invoice Summary

==================================================
20. PAGE 14 — CHAIRMAN EXPENSE REPORT
==================================================

Frame name:
Expense / Chairman / Report

Page title:
Expense Report

This is a read-only reporting page.

Filters:
- Planning cycle
- Date range
- Club
- Category
- Budget Plan Item
- Invoice status
- Allocation type

Summary:
- Approved Amount
- Actual Spending
- Pending Review Amount
- Unplanned Spending

Create report sections:

1. Spending by Club
2. Spending by Budget Category
3. Spending by Budget Plan Item
4. Unplanned Spending
5. Approved Invoice List

Use simple, enterprise-style bar charts and tables.

Every chart must have an accessible table representation.

Do not display Delta or Variance.

Provide actions:
- Export PDF
- Export CSV
- Print

==================================================
21. EMPTY, LOADING, AND ERROR STATES
==================================================

Create consistent states for all major pages.

EMPTY STATES

Examples:
- “No invoices found.”
- “You have not recorded any expense invoices.”
- “There are no invoices awaiting review.”
- “No unplanned expenses were found.”
- “No approved expenses are available for this period.”

Include a clear relevant action when permitted:
- Record Expense
- Clear Filters
- Return to Overview

LOADING STATES

Use:
- Skeleton KPI cards
- Skeleton table rows
- Disabled primary actions while processing

ERROR STATES

Examples:
- Failed to load invoices
- Failed to upload document
- Failed to save draft
- Approval could not be completed
- Another user has already processed this invoice

Provide:
- Retry
- Return to Queue
- Refresh Invoice

==================================================
22. VALIDATION AND CONFIRMATION
==================================================

Use inline validation directly below fields.

Do not rely only on toast messages.

Require confirmation for:
- Submit for Review
- Reject Invoice
- Approve & Import
- Remove Invoice Item
- Remove Uploaded Document
- Leave a page with unsaved changes

Disable action buttons while requests are processing.

Prevent double submission and double approval.

If an invoice has already been reviewed by another Financial Controller:
- Refresh the page.
- Show the latest status.
- Disable approval and rejection controls.

==================================================
23. PROTOTYPE CONNECTIONS
==================================================

Connect all pages into complete role-based flows.

CLUB OWNER OR CONTRIBUTOR FLOW

Expense Overview
→ Record Expense
→ Save Draft or Submit for Review
→ Invoice Detail with Pending Review status
→ Later view Approved or Rejected result

FINANCIAL CONTROLLER FLOW

Expense Control Center
→ Pending Review Queue
→ Invoice Review
→ Correct invoice information if required
→ Reject or Approve & Import
→ Processed Invoice Detail
→ Return to Queue

CHAIRMAN FLOW

Expense Overview
→ Select Club
→ Club Expense Detail
→ Select Budget Item or Invoice
→ Read-only Invoice Detail
→ Expense Report

Make every button, tab, row action, breadcrumb, modal action, and back action clickable in the prototype.

==================================================
24. FINAL CONSISTENCY REQUIREMENTS
==================================================

The completed Expense Tracking module must:

- Use the same ADMA sidebar and header as all existing modules.
- Use the same page width and content alignment.
- Use the same typography scale.
- Use the same button hierarchy.
- Use the same table density.
- Use the same filter components.
- Use the same status badge system.
- Use the same modal style.
- Use consistent mock data across all screens.
- Display the current user role in the header.
- Apply role-based permissions correctly.
- Clearly distinguish Pending Review from Approved spending.
- Include unplanned approved expenses in Actual Spending.
- Show Unplanned Spending separately without adding it twice.
- Approve or reject the entire invoice only.
- Never show item-level approval controls.
- Never show Delta or Variance.
- Always use Approved Amount and Actual Spending as the main comparison.
- Remain visually consistent with the existing ADMA Budget Planning, Event Operation, Administration, Review, and Reporting screens.

Generate every listed screen as a separate, clearly named frame or route.

Do not combine all roles into one oversized dashboard.

Create reusable components and role variants so that the Expense Tracking module behaves as one coherent system.