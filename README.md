# Finlo — Finance Dashboard

A clean, interactive personal finance dashboard built with vanilla HTML, CSS, and JavaScript. No framework dependencies, no build step — open `index.html` and go.

---

## Quick Start

```bash
# Option 1: Simply open the file
open index.html

```

No npm install. No build step. Works offline.

---

## Features

### Dashboard Overview
- **Summary Cards** — Total Balance, Monthly Income, Monthly Expenses, Savings Rate — each with month-over-month change indicators
- **Balance Trend Chart** — Line chart showing 3M / 6M / 1Y balance trajectory
- **Spending Donut Chart** — Category breakdown with interactive legend
- **Income vs Expenses Bar Chart** — 4-month comparison
- **Recent Transactions** — Quick-glance list of latest 5 entries

### Transactions
- Full transaction table with columns: Date, Description, Category, Type, Amount, Actions
- **Search** by description or category
- **Filter** by type (income/expense), category, and month
- **Sort** by any column — click headers or use the sort dropdown (ascending/descending)

### Insights
- Top spending category for the current month
- Savings rate and daily average spend
- Monthly income vs expense comparison bars (last 4 months)
- Category breakdown with animated progress bars
- Day-of-week spending heatmap
- Month-over-month % change stats
- Auto-generated natural language insight summary

### Budget Tracker
- Set monthly budgets per category
- Visual progress bars with color-coded status (green / amber / red)
- Over-budget warnings
- Add/remove budgets (Admin only)

### Role-Based UI
Switch roles via the sidebar dropdown:

| Feature | Admin | Viewer |
|---|---|---|
| View all data | ✓ | ✓ |
| Add transactions | ✓ | ✗ |
| Edit transactions | ✓ | ✗ |
| Delete transactions | ✓ | ✗ |
| Set/remove budgets | ✓ | ✗ |

---

## Technical Approach

### State Management
A single `state` object holds all application state:
```js
{
  role: 'admin' | 'viewer',
  theme: 'dark' | 'light',
  transactions: [...],
  budgets: [...],
  txFilter: { search, type, category, month, sort },
  chartPeriod: '3m' | '6m' | '1y'
}
```
Persisted to `localStorage` on every mutation. Loaded on init.

### Data
- Auto-seeded with 6 months of realistic mock transactions (~100 entries) on first load
- All data is editable via the Admin role
- Export to CSV via the Export button

### Charting
Chart.js 4.4.1 via cdnjs. Three charts:
- Line chart (balance trend, configurable period)
- Doughnut chart (category spending)
- Grouped bar chart (income vs expenses by month)

Charts are re-rendered on page navigation and destroyed cleanly to avoid canvas memory leaks.

### Theming
Full dark/light mode via CSS custom properties (`--bg`, `--text`, etc.) with a `[data-theme="light"]` override block. Toggle in the sidebar footer.

### Responsiveness
- Desktop: sidebar + full grid layouts
- Tablet (≤1024px): 2-column stat cards, stacked chart sections
- Mobile (≤768px): collapsible sidebar (hamburger), single-column layout, hidden non-essential table columns

---

## Optional Enhancements Implemented
- ✅ Dark/light mode toggle
- ✅ Data persistence via localStorage
- ✅ CSV export
- ✅ Animated transitions (cards, progress bars, chart renders, modals)
- ✅ Day-of-week spending heatmap (bonus visualization)

---

## Project Structure

```
finance-dashboard/
├── index.html    # Markup, layout, all pages (SPA structure)
├── style.css     # Design system, theming, responsive styles
├── app.js        # State management, rendering, event handling
└── README.md     # This file
```

---

## Design Decisions

**Why no framework?** Vanilla JS is sufficient for this scope. The state pattern is explicit and easy to follow. Adding React or Vue would add tooling complexity with no UX benefit here.

**Aesthetic direction:** Dark-first with a sharp lime-green accent (`#c8f564`), monospace numerics (DM Mono), and display headings in Syne. Aimed for a Bloomberg Terminal meets modern fintech SaaS feel — data-dense but readable.
