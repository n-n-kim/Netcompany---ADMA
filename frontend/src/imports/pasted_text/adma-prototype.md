Create a complete, consistent, interactive desktop web application prototype for ADMA — After Dark Management Application.

Use the selected reference wireframes as the primary visual reference. Preserve their enterprise dashboard structure, information density, left-sidebar navigation, top header, cards, filters, tables, forms, status badges, modal dialogs, and detail-page hierarchy.

Do not generate only one dashboard or a collection of disconnected screens. Build one coherent multi-page application with shared reusable components, role-based navigation, functional interactions, consistent mock data, and working navigation between every listed page.

==================================================
1. PRODUCT PURPOSE
==================================================

ADMA is a club management platform covering:

1. Dashboard
2. System Administration
3. Budget Planning
4. Budget Adjustment
5. Budget Approval and Review
6. Event Operations
7. Expense Tracking
8. Reporting

The application has five user roles:

1. System Administrator
2. Chairman
3. Financial Controller
4. Club Owner
5. Contributor

Create a prototype-only role switcher in the top header so reviewers can change roles and inspect the correct navigation, permissions, dashboards, and actions for each role.

All interface copy must be in English.

==================================================
2. NON-NEGOTIABLE CONSISTENCY RULES
==================================================

All pages must look like they belong to the same product.

Use one shared application shell across all modules:

- Fixed top header: 64px height
- Fixed or sticky left sidebar: approximately 230px width
- Main content area with 28–32px padding
- Breadcrumb at the top of every content page
- Page title and optional subtitle below the breadcrumb
- Primary page action aligned to the top-right
- Consistent filters, cards, tables, tabs, forms, pagination, modals, drawers, alerts, and status badges
- Consistent spacing based on an 8px grid
- Use Auto Layout throughout
- Use reusable components and variants
- Use responsive constraints for 1440px, 1280px, and 1024px desktop widths
- At narrower desktop widths, allow the sidebar to collapse into an icon-only state
- Do not create mobile screens

Do not change the design language between modules.

Do not use large illustrations, stock photos, gradients, glassmorphism, excessive shadows, rounded “consumer app” cards, or decorative dashboard graphics.

The visual result should feel like a practical, professional financial and club-operation management system.

==================================================
3. DESIGN SYSTEM
==================================================

Typography:

- Use Inter or a similar clean sans-serif font
- Page title: 28px, semibold
- Section title: 18–20px, semibold
- Card value: 26–30px, semibold
- Body text: 14px
- Labels and table headers: 12px
- Helper text: 12px
- Use sentence case for normal labels
- Use uppercase only for compact KPI labels and table headers

Color palette:

- Main background: #F8FAFC
- Surface/card background: #FFFFFF
- Sidebar and header: #FFFFFF
- Border: #E2E8F0
- Primary text: #0F172A
- Secondary text: #64748B
- Muted text: #94A3B8
- Primary blue: #2563EB
- Primary blue hover: #1D4ED8
- Selected navigation background: #EFF6FF
- Approved/success: green
- Pending/warning: amber
- Rejected/error/over-budget: red
- Draft/disabled: gray
- Submitted/in-review: blue

Shapes:

- Cards and inputs: 4–6px radius
- Buttons: 4–6px radius
- Avoid highly rounded pill-shaped controls except compact status badges
- Use thin, subtle borders
- Use minimal shadows

Buttons:

- Primary: blue filled
- Secondary: white with gray or blue border
- Destructive: red outline, red text
- Text action: blue text
- Disabled state: gray
- Standard height: 40px
- Compact table action: 32px

Status badge variants:

- Draft
- Open
- Closed
- Submitted
- Pending
- In Review
- Changes Requested
- Approved
- Rejected
- Active
- Inactive
- Completed
- Cancelled
- On Track
- Warning
- Over Budget
- Planned
- Unplanned

Create shared reusable components for:

- App header
- Sidebar
- Breadcrumb
- Page header
- KPI card
- Filter bar
- Search input
- Select field
- Date picker
- Text input
- Number and currency input
- Textarea
- File upload
- Tabs
- Data table
- Pagination
- Status badge
- Alert/banner
- Empty state
- Loading skeleton
- Error state
- Confirmation dialog
- Form modal
- Side drawer
- Toast notification
- Activity timeline
- Comment thread
- Approved Amount versus Actual Spending display

==================================================
4. GLOBAL APPLICATION SHELL
==================================================

Top header:

- ADMA logo at the left: a simple “AD” square mark and “ADMA”
- Current planning cycle selector, default “FY 2026”
- Prototype role switcher
- Notification bell with unread indicator
- User avatar
- User name and current role
- Profile dropdown containing Profile, Settings, and Sign Out

Sidebar sections:

- Dashboard
- Budget Planning
- Event Operation
- Review
- Expense
- Reporting
- Administration, visible only to System Administrator

Use grouped section labels in uppercase and smaller muted text.

Highlight the current page with:

- Light blue background
- Blue icon and label
- Thin blue indicator on the left

All breadcrumbs and sidebar destinations must be clickable.

==================================================
5. ROLE AND PERMISSION BEHAVIOR
==================================================

System Administrator:

- Manage clubs
- Manage users
- Manage roles and permissions
- Manage system parameters
- View administrative action logs
- Does not approve operational budget or expense records

Chairman:

- Configure budget planning cycles
- Manage budget categories
- View price catalogue
- View all club plans
- Review and approve/reject/request changes for submitted budget plans
- Review approved-plan adjustment requests
- View all events
- View Approved Budget and Actual Spending across clubs
- View reports and histories
- Cannot record club invoices

Financial Controller:

- View approved budget plans
- View expense overview across clubs
- Review Pending expense invoices
- Approve or reject entire invoices
- View reports
- Cannot manually record an expense for a club
- Do not create an Import Expenses page
- There is no CSV/XLSX import flow in the selected expense workflow

Club Owner:

- View and manage the budget plan of their own club
- Create and edit Draft plans
- Submit plans for approval
- Revise plans after Changes Requested
- Create and manage club events
- Record invoices
- View and edit their club invoices
- View invoice status and history
- Submit budget adjustment requests where permitted
- Cannot approve their own plan or invoice

Contributor:

- View the assigned club
- Contribute to Draft budget plans
- Create or update permitted plan items
- Work on assigned events
- Record invoices
- View invoice status
- Cannot approve plans or invoices

Hide unauthorized navigation items and actions instead of showing unusable controls.

==================================================
6. SHARED MOCK DATA
==================================================

Use the same mock data consistently across all modules.

Planning cycle:

- FY 2026
- Planning window opens: 01 Oct 2025
- Planning window closes: 31 Oct 2025
- Status: Closed

Users:

- Michael Chen — Chairman
- David Wong — Financial Controller
- Sarah Lee — Club Owner, Badminton Club
- Anna Tran — Contributor, Badminton Club
- John Pham — Club Owner, Photography Club
- System Admin — System Administrator

Clubs:

- Badminton Club
- Football Club
- Music Club
- Photography Club
- Gaming Club

Primary Badminton Club budget example:

- Latest approved budget: 11,000,000 VND
- Shuttlecocks approved amount: 1,000,000 VND
- Rackets approved amount: 10,000,000 VND
- Actual spending for Shuttlecocks: 2,000,000 VND
- Actual spending for Rackets: 9,000,000 VND
- Unplanned approved actual spending: 800,000 VND
- Total Actual Spending: 11,800,000 VND
- Pending invoices are excluded from Actual Spending

Other club examples:

- Football Club: Approved Budget 36,000,000 VND; Actual Spending 33,800,000 VND
- Music Club: Approved Budget 18,000,000 VND; Actual Spending 19,250,000 VND
- Photography Club: Approved Budget 24,000,000 VND; Actual Spending 21,600,000 VND

Primary invoice:

- Invoice number: INV-2026-031
- Club: Badminton Club
- Vendor: Sports World
- Submitted by: Sarah Lee
- Submitted at: 18 Aug 2026, 09:25
- Declared total: 11,000,000 VND
- Status before review: Pending
- File: sports-world-invoice.pdf
- Item 1: Tournament shuttlecocks, 20 boxes, 100,000 VND per box, actual amount 2,000,000 VND
- Item 2: Competition rackets, 9 pieces, 1,000,000 VND per piece, actual amount 9,000,000 VND
- Approved by: David Wong

Primary event:

- Annual Badminton Tournament 2026
- Badminton Club
- Annual event
- Status: In Progress
- Start date: 01 Aug 2026
- End date: 30 Aug 2026

Use VND consistently across the entire prototype. Format monetary values as:

- 11,000,000 VND
- 1,000,000 VND
- 800,000 VND

Do not mix USD and VND.

==================================================
7. PAGE AND ROUTE INVENTORY
==================================================

Create all of the following routes and screens.

Shared:

- /dashboard

System Administration:

- /admin/clubs
- /admin/users
- /admin/roles
- /admin/parameters
- /admin/action-log

Budget Planning:

- /budget/settings
- /budget/categories
- /budget/price-catalogue
- /budget/plans
- /budget/plans/new
- /budget/plans/:planId/edit
- /budget/plans/:planId
- /budget/plans/:planId/history

Budget Adjustment:

- /budget/adjustments
- /budget/adjustments/new
- /budget/adjustments/:requestId

Event Operation:

- /events
- /events/new
- /events/:eventId
- /events/:eventId/edit
- /events/:eventId/threads/:threadId
- /events/:eventId/history

Review:

- /review/budget-plans
- /review/budget-plans/:planId
- /review/adjustments
- /review/adjustments/:requestId

Expense Tracking:

- /expenses
- /expenses/new
- /expenses/:invoiceId
- /expenses/review
- /expenses/review/:invoiceId
- /expenses/overview
- /expenses/clubs/:clubId

Reporting:

- /reports

Create functional navigation between all related pages.

==================================================
8. DASHBOARD MODULE
==================================================

Create role-aware dashboard variants using the same layout.

Chairman dashboard:

- KPI cards:
  - Number of Clubs
  - Total Approved Budget
  - Total Actual Spending
  - Pending Budget Approvals
  - Pending Expense Invoices
  - Open Exceptions
- Approved Budget versus Actual Spending grouped bar chart
- Club spending status list
- Pending review tasks
- Recently approved plans
- Recent system activity
- Quick links to Budget Approval Queue, Expense Overview, and Reports

Financial Controller dashboard:

- Pending Invoices
- Pending Amount
- Invoices with Unplanned Items
- Oldest Waiting Invoice
- Pending invoice queue preview
- Recent approvals and rejections
- Approved Budget versus Actual Spending overview
- Quick link to Invoice Review

Club Owner/Contributor dashboard:

- Current plan status
- Approved Budget
- Actual Spending
- Pending Invoices
- Upcoming Events
- Assigned Tasks
- Recent activity
- Quick actions:
  - View Plan
  - Record Expense
  - Create Event, if permitted

System Administrator dashboard:

- Active Clubs
- Active Users
- Disabled Users
- Roles
- Configuration warnings
- Recent administrative actions

==================================================
9. SYSTEM ADMINISTRATION MODULE
==================================================

9.1 Manage Clubs page

- Page title: “Manage Clubs”
- Search by club name or code
- Status filter
- Add Club button
- Table columns:
  - Club
  - Code
  - Status
  - Members
  - Created
  - Actions
- Actions:
  - View
  - Edit
  - Activate
  - Deactivate
- Add/Edit Club modal:
  - Club name
  - Club code
  - Description
  - Status
- Use confirmation before deactivation

9.2 Manage Users page

- Search by name or email
- Filter by role, club, and status
- Add User button
- Table:
  - User
  - Email
  - Role
  - Club
  - Status
  - Last Login
  - Actions
- Add/Edit User modal:
  - Full name
  - Email
  - Role
  - Club
  - Status
- Club is required for Club Owner and Contributor
- Club is not required for Chairman, Financial Controller, or System Administrator

9.3 Roles and Permissions page

- Left panel listing roles
- Right panel showing grouped permissions
- Permission groups:
  - System Administration
  - Budget Planning
  - Budget Review
  - Event Operations
  - Expense Tracking
  - Reporting
  - Audit
- Use checkbox permission rows
- Save Changes button
- Show unsaved-changes indicator

9.4 System Parameters page

- Search field
- Add Parameter button
- Table:
  - Parameter
  - Value
  - Type
  - Description
  - Last Updated
  - Actions
- Include:
  - FISCAL_YEAR_START
  - DEFAULT_CURRENCY = VND
  - BUDGET_SUBMISSION_DEADLINE
  - MAX_INVOICE_FILE_SIZE
- Edit parameter modal

9.5 Administrative Action Log page

- Search and filters for administrator, entity, action, and date range
- Table:
  - Date and Time
  - Administrator
  - Action
  - Entity
  - Details
- Export Log button
- Read-only page

==================================================
10. BUDGET PLANNING MODULE
==================================================

10.1 Budget Plan Settings

Match the referenced Chairman Settings wireframe.

Include:

- Current status card
- Scheduled open date
- Scheduled close date
- Last changed
- Date inputs for annual planning window
- Save Schedule
- Clear
- Instant Actions section:
  - Start Now
  - End Now
- Confirmation dialogs for Start Now and End Now
- Latest Plan Summary side panel
- Recent setting log
- Toast after saving

10.2 Budget Categories

Match the referenced Budget Category List.

Include:

- Page title: “Budget Categories”
- Add Category button
- Search and status filter
- Table:
  - Number
  - Category Name
  - Description
  - Status
  - Used By
  - Actions
- Add/Edit Category modal
- Activate/Deactivate action
- Prevent hard deletion when category is already used
- Show an explanatory confirmation message

Example categories:

- Recurring Activity
- Event
- Equipment
- Operational
- Sponsorship

10.3 Price Catalogue

Include:

- KPI cards:
  - Active Items
  - Categories
  - Items Updated This Month
- Search
- Category filter
- Status filter
- Add Catalogue Item button
- Table:
  - Item Name
  - Category
  - Unit
  - Reference Price
  - Currency
  - Effective From
  - Status
  - Actions
- Add/Edit modal
- Price history drawer
- Catalogue prices are reference values and do not automatically override a plan

10.4 Budget Plan Overview

Match the referenced Budget Plan Overview.

Include:

- Summary cards:
  - Total Plans
  - Approved Amount
  - Pending Review Amount
  - Clubs Submitted
- Status tabs:
  - All
  - Draft
  - Submitted
  - Changes Requested
  - Approved
  - Rejected
- Filter, sort, and search
- New Budget Plan button only for authorized Club Owner/Contributor roles
- Table:
  - Club
  - Plan Title
  - Type
  - Events
  - Total
  - Status
  - Submitted At
  - Action
- Clicking View opens the plan detail

10.5 Create/Edit Budget Plan

Use a multi-section form.

Plan Information:

- Plan title
- Club
- Planning cycle
- Plan type:
  - Annual
  - Ad Hoc
- Description
- Currency
- Status

Plan Structure:

- Add Event section
- Add Club Usage section
- Each event or club-usage card can be expanded
- Each section contains multiple budget items

Budget item fields:

- Item Name
- Category
- Unit
- Approved Quantity
- Approved Unit Price
- Approved Amount, calculated
- Number of Participants, optional
- Active Months
- Notes
- Remove item

Actions:

- Add Budget Item
- Add Event
- Add Club Usage
- Save Draft
- Submit for Review
- Cancel

Show:

- Section subtotal
- Plan total
- Validation messages
- Unsaved changes warning
- Confirmation before submission

10.6 Budget Plan Detail

Header:

- Plan name
- Club
- Planning cycle
- Type
- Status
- Created By
- Submitted By
- Submitted At
- Latest Approved Amount

Tabs:

- Overview
- Events
- Club Usage
- Comments
- History

Overview:

- Summary cards
- Event cards
- Club Usage cards
- Plan total

Event detail section:

- Event name
- Description
- Budget item table
- Approved quantity
- Approved unit price
- Approved amount
- Active months
- Event subtotal

Conditional actions:

- Edit Draft
- Submit for Review
- Revise and Resubmit after Changes Requested
- Withdraw Submission where permitted
- Create Adjustment when plan is Approved
- View Revision History

10.7 Plan Revision History

- Timeline or table of revisions
- Version number
- Date
- Changed by
- Action
- Fields changed
- Status
- View Version
- Compare two versions action
- Side-by-side comparison drawer
- Read-only

==================================================
11. BUDGET ADJUSTMENT MODULE
==================================================

11.1 Adjustment Request List

- Summary cards:
  - Draft
  - Submitted
  - Approved
  - Rejected
- Status tabs
- Search and filters
- Table:
  - Request Code
  - Club
  - Budget Plan
  - Request Type
  - Requested By
  - Submitted At
  - Status
  - Action
- New Adjustment Request button for permitted roles

11.2 Create Adjustment Request

- Budget Plan selector
- Request Type
- Required justification
- Add multiple adjustment items
- Each adjustment item:
  - Budget Item
  - Current Approved Amount
  - Proposed Amount
  - Reason
- Do not present a technical delta field
- Show Current Approved Amount and Proposed Amount side by side
- Add Item
- Remove Item
- Save Draft
- Submit Request
- Validation that at least one item exists and justification is provided

11.3 Adjustment Request Detail

- Request header and status
- Requester
- Budget plan
- Submitted date
- Justification
- Table:
  - Budget Item
  - Current Approved Amount
  - Proposed Amount
- Comments section
- Activity history
- Role-based actions:
  - Withdraw
  - Approve
  - Reject
- Require note on rejection
- Confirmation dialogs
- If approved, update the latest Approved Amount shown in the budget plan

==================================================
12. EVENT OPERATION MODULE
==================================================

12.1 Event Overview

Match the referenced Event Overview.

Include:

- Summary cards:
  - Total Events
  - Upcoming Events
  - Active Events
  - Events Requiring Attention
- Tabs:
  - Upcoming
  - In Progress
  - Past
  - All
- Search
- Club filter
- Status filter
- Date range
- Create Event button for permitted roles
- Table:
  - Event Name
  - Club
  - Type
  - Schedule
  - Status
  - Contributors
  - Tasks
  - Action

12.2 Create/Edit Event

Fields:

- Event name
- Club
- Linked Budget Plan
- Description
- Schedule type:
  - One-time
  - Recurring
- Start date
- End date
- Recurrence frequency
- Recurrence interval
- Date or weekday rules
- Event status
- Save Draft
- Publish Event
- Cancel

Use conditional recurrence fields.

12.3 Event Detail

Match the referenced Event Detail.

Header:

- Event name
- Status
- Club
- Linked Budget Plan
- Schedule
- Event Owner
- Edit Event action

Summary cards:

- Milestones
- Open Tasks
- Contributors
- Discussion Threads

Tabs:

- Overview
- Milestones
- Tasks
- Contributors
- Communication
- History

Overview:

- Description
- Event schedule
- Upcoming occurrence
- Budget reference
- Key milestones
- Recent tasks
- Recent activity

Milestones:

- Milestone name
- Due date
- Status
- Completed at
- Add Milestone
- Mark Complete

Tasks:

- Task title
- Assigner
- Assignee
- Due date
- Priority
- Status
- Add Task
- Edit Task
- Complete Task

Contributors:

- User
- Role
- Added by
- Added date
- Add Contributor
- Remove Contributor

Use modal dialogs for Create Task and Add Contributor, matching the selected wireframe style.

12.4 Event Communication Thread

Match the referenced communication page.

Include:

- Event header
- Thread list or selected discussion thread
- Thread title
- Created by
- Created at
- Comments in chronological order
- User avatar
- Comment body
- Timestamp
- Reply action
- New Thread button
- Add Comment form
- Send Message button
- Thread summary side panel
- No chat-bubble consumer styling; retain enterprise discussion layout

12.5 Event History

Match the referenced History Tracking page.

Include:

- Event summary
- Filters by event type and user
- Vertical activity timeline
- Entries for:
  - Event created
  - Status changed
  - Contributor added
  - Task created
  - Milestone completed
  - Discussion created
- Each entry shows actor, timestamp, event type, and details
- Read-only

==================================================
13. BUDGET REVIEW MODULE
==================================================

13.1 Budget Approval Queue

Match the referenced Approval Queue screens.

Include:

- Tabs:
  - Periodic
  - Ad Hoc
- Summary cards:
  - Awaiting Review
  - Changes Requested
  - Approved
  - Rejected
- Search
- Club filter
- Submission date filter
- Table:
  - Budget Plan
  - Club
  - Submitted By
  - Submitted At
  - Plan Total
  - Status
  - Action
- View Details action
- Do not place approve/reject directly in list rows

13.2 Budget Plan Review Detail

Header:

- Plan name
- Club
- Submitted By
- Created By
- Submitted At
- Status
- Plan Total

Actions at top-right:

- Reject
- Request Changes
- Approve

Main content:

- Event list
- Club Usage list
- Expandable budget sections
- Budget item tables
- Approved quantity
- Approved unit price
- Approved amount
- Category
- Participant count
- Monthly schedule
- Plan totals

Comments:

- Add comment at plan or section level
- Comment history with author and timestamp

Decision modals:

- Approve confirmation
- Reject with required reason
- Request Changes with required instructions

Revision History:

- Link to plan revision history
- Previous decisions and comments remain visible

The decision applies to the whole submitted plan.

13.3 Adjustment Review Queue and Detail

Use the same queue/detail pattern as budget approval.

Show:

- Request code
- Club
- Requester
- Current Approved Amount
- Proposed Amount
- Justification
- Comments
- History
- Approve or Reject whole request

==================================================
14. EXPENSE TRACKING MODULE
==================================================

Follow this exact business flow:

Club Owner or Contributor records an invoice.
The invoice becomes Pending.
Pending invoices are not included in Actual Spending.
The Financial Controller reviews the entire invoice.
If rejected, the invoice is not included in Actual Spending.
If approved, all invoice items become official Actual Spending.
There is no external file-import workflow.
There is no Import Expenses page.
Actual Spending is calculated from Actual Amount values belonging to Approved invoices.
An invoice may contain multiple invoice items.
An invoice item may link to a Budget Plan Item or remain Unplanned.
Unplanned approved expenses are included in total Actual Spending and also displayed separately.
Use “Approved Amount” and “Actual Spending” side by side.
Do not introduce delta, ledger-entry, or variance terminology in the UI.

14.1 Club Owner/Contributor Expense Overview

Route: /expenses

Header:

- My Club Expenses
- Club name
- Record Expense primary button
- Do not show Import Expense

Context:

- Planning Cycle
- Budget Plan
- Approved status

Summary cards:

- Approved Budget
- Actual Spending
- Pending Invoices
- Unplanned Actual

Invoice tabs:

- All
- Draft
- Pending
- Approved
- Rejected

Search and filters.

Table:

- Invoice
- Date
- Vendor
- Items
- Total
- Status
- Last Updated
- Actions

Actions:

- View
- Edit where permitted

Note:

“Only approved invoices are included in Actual Spending.”

14.2 Record Expense

Route: /expenses/new

Invoice Information:

- Invoice Number
- Vendor Name
- Invoice Date
- Currency
- Declared Total
- Invoice File upload

Expense Items editable table:

- Budget Plan Item
- Description
- Actual Quantity
- Unit
- Actual Unit Price
- Actual Amount
- Remove

Allow multiple items.

Budget Plan Item dropdown must include:

- Existing plan items
- “Unplanned”

Actions:

- Add Expense Item
- Save Draft
- Submit for Review
- Cancel

Show:

- Declared Total
- Item Total
- Difference only as form validation between declared invoice total and item total
- Do not use Difference as financial reporting
- Validation that item total equals declared total

Information banner:

“After submission, this invoice will be Pending and will not be included in Actual Spending until approved by the Financial Controller.”

14.3 Expense Submission Detail

Route: /expenses/:invoiceId

Submitter-facing read-only detail while Pending.

Header:

- Invoice number
- Submitted by
- Club
- Pending status
- Back to Expenses

Timeline:

- Created
- Submitted
- Financial Review
- Completed

Invoice Information:

- Vendor
- Date
- Budget Plan
- Declared Total
- Currency
- Invoice File

Submission Status:

- Current Status
- Submitted By
- Submitted At
- Reviewed By
- Review Note

Expense Items table:

- Budget Plan Item
- Description
- Actual Quantity
- Unit
- Actual Unit Price
- Actual Amount

Activity History:

- Created
- Submitted
- Approved
- Rejected
- Edited

14.4 Financial Controller Pending Queue

Route: /expenses/review

Header:

- Pending Expense Invoices
- Subtitle explaining that review is required before Actual Spending
- Refresh

Summary:

- Pending Invoices
- Pending Amount
- With Unplanned Items
- Oldest Waiting

Filters:

- Planning Cycle
- Club
- Submission Date
- Allocation
- Search

Tabs:

- Pending
- Approved
- Rejected
- All

Table:

- Invoice
- Club
- Submitted By
- Submitted At
- Vendor
- Items
- Total
- Unplanned
- Waiting
- Action

Use Review action only.

Do not include Import Expense or Record Expense.

14.5 Financial Controller Invoice Review

Route: /expenses/review/:invoiceId

Review the entire invoice.

Header:

- Review Invoice
- Club
- Submitted by
- Pending status
- Back to Queue

Invoice Information:

- Vendor
- Invoice Date
- Budget Plan
- Declared Total
- Currency
- Submitted At

Invoice Document:

- PDF/image preview placeholder
- Open File
- Download

Expense Items table:

- Budget Plan Item
- Description
- Quantity
- Unit
- Approved Amount
- Actual Amount
- Allocation status

Do not display delta or variance columns.

If an Actual Amount is higher than its Approved Amount, use an informational warning but continue showing the two original amounts.

Review Decision:

- Review Note
- Reject Invoice
- Approve Invoice

Review note is required for rejection.

Approval applies to all invoice items.

Confirmation message:

“Approval includes all invoice items in Actual Spending.”

14.6 Chairman Expense Overview

Route: /expenses/overview

Filters:

- Planning Cycle
- Club
- Plan Status

Summary:

- Number of Clubs
- Approved Budget
- Actual Spending
- Unplanned Actual
- Pending Invoices

Actual Spending includes Unplanned Actual.

Pending invoices are shown separately and excluded from Actual Spending.

Club table:

- Club
- Approved Budget
- Actual Spending
- Unplanned Actual
- Approved Invoices
- Pending Invoices
- Plan Status
- View Details

Do not display variance, delta, or remaining columns.

14.7 Chairman Club Expense Detail

Route: /expenses/clubs/:clubId

Header:

- Club name
- Budget plan
- Planning cycle
- Approved status
- Back to Overview
- Export

Summary:

- Approved Budget
- Actual Spending
- Unplanned Actual
- Approved Invoices
- Pending Invoices

Budget-item table:

- Budget Item
- Category
- Approved Quantity
- Approved Unit Price
- Approved Amount
- Actual Quantity
- Actual Spending
- Approved Invoices
- View Invoices

Example:

- Shuttlecocks: Approved Amount 1,000,000 VND; Actual Spending 2,000,000 VND
- Rackets: Approved Amount 10,000,000 VND; Actual Spending 9,000,000 VND
- Unplanned Expenses: Approved Amount 0 VND; Actual Spending 800,000 VND

Do not display a variance or delta column.

Approved Invoice Records:

- Invoice
- Date
- Vendor
- Budget Item
- Actual Amount
- Approved By
- Approved At
- View

==================================================
15. REPORTING MODULE
==================================================

Create one reporting workspace with tabs:

- Executive Overview
- Budget Plans
- Approved versus Actual
- Expenses
- Events
- Exceptions
- Audit

Global filters:

- Planning Cycle
- Date Range
- Club
- Budget Category
- Event
- Status

Executive Overview:

- Total Approved Budget
- Total Actual Spending
- Unplanned Actual
- Approved Plans
- Active Events
- Pending Reviews
- Grouped bar chart showing Approved Budget and Actual Spending by club
- Status distribution
- Recent exceptions

Approved versus Actual:

- Side-by-side bars
- Club table
- Budget-item drill-down
- Do not use delta terminology
- Preserve original Approved Amount and Actual Spending values

Expenses:

- Approved invoice count
- Actual Spending
- Unplanned Actual
- Vendor summary
- Category summary
- Invoice table

Events:

- Events by status
- Events by club
- Task completion
- Milestone completion

Exceptions:

- Unplanned expense
- Actual spending above approved item amount
- Missing document
- Rejected invoice
- Filters and detail links

Export:

- Export PDF
- Export CSV
- Print Report

Use confirmation or progress feedback for exports.

==================================================
16. INTERACTIONS AND PROTOTYPE LOGIC
==================================================

Implement a functional frontend prototype using mock/in-memory data only.

Required interactions:

- Sidebar navigation works
- Breadcrumbs work
- Role switcher changes visible menu items and dashboard content
- Search fields filter visible tables
- Status tabs filter rows
- Select filters update results
- Pagination changes pages
- Add/Edit forms open and save
- Modal dialogs open and close
- Add/remove dynamic Budget Items
- Add/remove dynamic Expense Items
- Form totals recalculate
- Save Draft changes status to Draft
- Submit changes status to Submitted or Pending
- Approve changes status to Approved
- Reject changes status to Rejected
- Request Changes changes status to Changes Requested
- Toast appears after successful actions
- Confirmation dialog appears for approval, rejection, deactivation, withdrawal, and immediate schedule actions
- Empty, loading, validation-error, and server-error examples exist as component variants

Expense logic:

- Pending invoice values never appear in Actual Spending
- Approving INV-2026-031 causes its items to appear in Actual Spending
- Rejected invoices remain visible in history but are excluded from Actual Spending
- Unplanned approved items are included in total Actual Spending
- Editing an Approved invoice updates the displayed Actual Amount and creates an Activity History entry
- Do not expose database implementation concepts such as delta or ledger entries

Budget logic:

- Only the latest Approved Budget Plan values are used as Approved Amount
- Draft or Submitted plan values do not replace the latest approved values
- Approved adjustment requests update the latest Approved Amount
- Prior values remain visible in Revision History

==================================================
17. FORM VALIDATION
==================================================

Show inline validation with clear messages.

Examples:

- Required field
- Invalid date range
- Planning end date must be after start date
- At least one budget item is required
- At least one expense item is required
- Invoice item total must equal declared total
- Review note is required when rejecting
- Justification is required
- Proposed amount must be zero or greater
- Duplicate invoice number warning
- File format not supported
- File exceeds maximum size

Do not rely only on red color. Include icons and readable messages.

==================================================
18. ACCESSIBILITY
==================================================

- Meet WCAG AA contrast
- Use visible keyboard focus states
- Minimum interactive target approximately 40px
- Use labels above inputs
- Do not use placeholder text as the only label
- Use icons together with text for important actions
- Make status distinguishable by text, not only by color
- Provide clear table headers
- Provide descriptive modal titles
- Avoid tiny text

==================================================
19. CONTENT AND DATA QUALITY
==================================================

Use realistic content, not lorem ipsum.

Keep all names, amounts, dates, clubs, invoice numbers, event names, and statuses consistent between modules.

Do not generate contradictory totals.

Important financial consistency:

Badminton Club:

- Approved Budget = 11,000,000 VND
- Planned Actual Spending:
  - Shuttlecocks = 2,000,000 VND
  - Rackets = 9,000,000 VND
- Unplanned Actual = 800,000 VND
- Total Actual Spending = 11,800,000 VND

Pending invoices are not included in the 11,800,000 VND total.

When displaying Unplanned Actual as a separate KPI, clearly communicate that it is already included in total Actual Spending.

==================================================
20. FINAL OUTPUT REQUIREMENTS
==================================================

Build a coherent, navigable, presentation-ready prototype.

Do not stop after creating the landing page.

Do not leave placeholder routes or empty menu items.

Every sidebar item must lead to a designed page.

Every major table must contain realistic sample data.

Every primary action must have an interaction.

Every module must use the same component library and page structure.

Create reusable components instead of recreating slightly different versions on every page.

Use the selected reference wireframes as the visual source of truth, but improve alignment, spacing, hierarchy, accessibility, and interaction clarity.

The final prototype should feel like one production-ready enterprise application rather than multiple wireframe sets created by different designers.