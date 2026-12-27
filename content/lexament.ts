export const divisions = [
  {
    name: "EdLexa", label: "Education", path: "edlexa", color: "#ffcf68",
    icon: "m2 8 10-5 10 5-10 5L2 8Zm4 2v6q6 5 12 0v-6m4-2v9",
    description: "Run a school, college or academy. Manage enrolment, publish courses and see how each learner is doing.",
    example: "A trainer can teach a lesson, run a live quiz and use a practice test to check what students remember.",
    features: ["Campus administration", "Online courses", "Assessments", "Live quizzes"],
  },
  {
    name: "MedLexa", label: "Healthcare", path: "medlexa", color: "#ffa7b4",
    icon: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
    description: "Coordinate patient registration, appointments, ward admissions and billing across hospital departments.",
    example: "When a clinician orders a scan, the imaging team can track the request through to a verified report.",
    features: ["Outpatient visits", "Bed assignments", "Diagnostics", "Pharmacy"],
  },
  {
    name: "BldLexa", label: "Construction", path: "bldlexa", color: "#a4e5b4",
    icon: "M2 21h20M4 21V6l10-3v18m0-12 6 2v10M8 9h2m-2 4h2m-2 4h2",
    description: "Give site engineers and office teams a shared record of drawings, site progress and project costs.",
    example: "A site engineer can record an inspection offline, sync it back at the office and share the finished report as a PDF.",
    features: ["Drawing revisions", "Field inspections", "Cost tracking", "PDF reports"],
  },
  {
    name: "StayLexa", label: "Hotels", path: "staylexa", color: "#78d7ff",
    icon: "M3 20V4h18v16M1 20h22M7 8h2m6 0h2M7 12h2m6 0h2M10 20v-4h4v4",
    description: "Manage reservations, assign rooms and coordinate housekeeping from the front desk.",
    example: "At checkout, reception can review the stay and room service charges together before finalising the guest’s bill.",
    features: ["Reservations", "Check-in", "Housekeeping", "Guest bills"],
  },
  {
    name: "DineLexa", label: "Restaurants", path: "dinelexa", color: "#ffae78",
    icon: "M4 3v5a3 3 0 0 0 6 0V3M7 3v18M19 21V3q-5 3-5 10h5",
    description: "Take orders at the table, send tickets to the kitchen and settle the bill after service.",
    example: "For hotel dining, staff can send a meal charge to a guest’s room in StayLexa instead of taking payment at the table.",
    features: ["Table orders", "Kitchen tickets", "Room service", "Billing"],
  },
];

export const education = [
  {name: "CampusLexa", path: "edlexa/campuslexa", description: "Manage admissions, attendance, assignments, grades and fees for schools and colleges."},
  {name: "CourseLexa", path: "courselexa", description: "Publish lessons in a branded academy, track progress and issue course certificates."},
  {name: "QuizLexa", path: "quizlexa", description: "Build a question bank, deliver timed assessments and review results by topic."},
  {name: "TikLexa", path: "edlexa/tiklexa", description: "Host a live quiz with a six-digit join code, timed questions and a shared leaderboard."},
];

export const tools = [
  { group: "People & training", items: [
    ["HRLexa", "hrlexa", "Hiring, attendance, leave and payslips"],
    ["SkillLexa", "skilllexa", "Qualifications, training and renewals"],
    ["LexaSim", "lexasim", "Workplace scenarios and decision practice"],
  ]},
  { group: "Clients, fieldwork & billing", items: [
    ["BizLexa", "bizlexa", "Client quotes, invoices and receipts"],
    ["FieldLexa", "fieldlexa", "Service visits, dispatch and job sheets"],
    ["RentLexa", "rentlexa", "Leases, rent and repairs"],
    ["Lexa Collections", "collections", "Payment reconciliation and ledger exports"],
  ]},
  { group: "Events, clubs & fitness", items: [
    ["EventLexa", "eventlexa", "Event registration, guest lists and QR check-in"],
    ["ClubLexa", "clublexa", "Memberships, dues and activities"],
    ["FitLexa", "fitlexa", "Workouts, check-ins and personal progress"],
  ]},
  { group: "Vehicles & logistics", items: [
    ["AutoLexa", "autolexa", "Service jobs, vehicle history and parts"],
    ["LogiLexa", "logilexa", "Fleet management, drivers and deliveries"],
  ]},
  { group: "Forms & team workflows", items: [
    ["Lexa Studio", "studio", "Build forms and collect responses"],
    ["Lexa Marketplace", "marketplace", "Find and install editable form templates"],
    ["Lexa Flow", "flow", "Route incoming work by priority"],
    ["Lexa Insights", "insights", "Review activity and workload across tools"],
  ]},
  { group: "Personal workspace & access", items: [
    ["Lexa Home", "home", "Daily priorities and workspace shortcuts"],
    ["Lexa Inbox", "inbox", "Tasks, reminders and follow-ups"],
    ["Lexa ID", "access", "Account access and invitations"],
    ["Lexa Mobile", "mobile", "Mobile shortcuts and offline checklists"],
  ]},
];
