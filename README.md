# CashFlow AI

AI-powered contract and cash flow management platform that helps businesses track contracts, analyze customer insights, and manage project analytics with intelligent automation.

## Features

- **Contract Management** - Upload, organize, and track contracts with automated data extraction
- **Cash Flow Analysis** - AI-powered cash flow forecasting and financial insights
- **Customer Insights** - Comprehensive customer analytics and relationship management
- **Project Analytics** - Track project performance with interactive dashboards and metrics
- **AI Chatbot Assistant** - Get instant answers and insights about your contracts and finances
- **Smart Dashboard** - Real-time overview of contracts, payments, and key metrics

## Tech Stack

**Frontend:**
- React 19.2.0 - UI framework
- TypeScript 5.8.2 - Type-safe development
- Vite 6.2.0 - Fast build tool and dev server
- Tailwind CSS - Utility-first styling

**AI & Data:**
- Google Gemini AI - Natural language processing and insights
- Recharts - Interactive data visualization

**UI Components:**
- Lucide React - Icon library

## File Structure

```
cashflowai/
│
├── backend/.env            # Backend environment variables (API keys)
├── .gitignore              # Git ignore rules
├── index.html              # HTML entry point
├── index.tsx               # React app entry point
├── App.tsx                 # Main application component with routing
├── package.json            # Project dependencies and scripts
├── tsconfig.json           # TypeScript configuration
├── vite.config.ts          # Vite build configuration
│
├── components/             # Reusable UI components
│   ├── Navbar.tsx          # Top navigation bar
│   ├── ChatBot.tsx         # AI chatbot widget
│   ├── HomeChatWidget.tsx  # Chat widget for home page
│   └── ContractDetailModal.tsx  # Shared modal for contract details
│
├── pages/                  # Main application pages
│   ├── LandingPage.tsx     # Login/landing page
│   ├── HomePage.tsx        # Main dashboard with notifications & calendar
│   ├── AnalysisPage.tsx    # Cash flow analysis page
│   ├── ContractListPage.tsx      # Contracts list and management
│   ├── ContractUploadPage.tsx    # Upload new contracts
│   ├── CustomerInsightsPage.tsx  # Customer management
│   ├── NewCustomerPage.tsx       # Add new customer form
│   ├── ProjectAnalyticsPage.tsx  # Projects dashboard
│   ├── NewProjectPage.tsx        # Add new project form
│   ├── DashboardPage.tsx         # (Additional dashboard)
│   ├── NotificationsPage.tsx     # Notifications center
│   └── HelpPage.tsx              # Help and support
│
├── services/               # External service integrations
│   └── chatService.ts      # Calls backend AI endpoints (Gemini is server-side)
│
├── types.ts                # TypeScript type definitions
│   └── Contract, Customer, Project interfaces
│   └── ContractStatus enum
│
├── constants.ts            # Mock data and constants
│   └── MOCK_CONTRACTS, MOCK_CUSTOMERS, MOCK_PROJECTS
│
└── metadata.json           # App metadata
```

## Key Architecture Decisions

### Component Structure

**Shared Components** (`/components`)
- Reusable UI elements used across multiple pages
- `ContractDetailModal` - Shared between HomePage and ContractListPage for consistent UX

**Pages** (`/pages`)
- Each page represents a distinct view in the application
- Follows single-responsibility principle
- Communicates with App.tsx through props

### State Management

- **Centralized State**: App.tsx manages global state (contracts, customers, projects)
- **Local State**: Each page manages its own UI state (modals, filters, selections)
- **Prop Drilling**: Data flows down from App.tsx to pages via props

### Navigation Flow

- **View-based routing**: Uses `currentView` state instead of React Router
- **Modal Context**: Contract details open as modals within their parent page context
  - From HomePage → Modal opens on HomePage (returns to HomePage on close)
  - From ContractListPage → Modal opens on ContractListPage

### Data Flow

```
App.tsx (Global State)
    ↓
Pages (Receive data via props)
    ↓
Components (Render UI)
    ↓
User Actions → Update handlers → App.tsx updates state
```

## Run Locally

**Prerequisites:** Node.js (v18 or higher)

1. Install dependencies:
   ```bash
   npm install
   ```

2. Set the `GEMINI_API_KEY` in `backend/.env`:
   ```
   GEMINI_API_KEY=your_api_key_here
   GEMINI_TEXT_MODEL=gemini-1.5-flash
   GEMINI_VISION_MODEL=gemini-1.5-flash
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```

4. Open http://localhost:3000 in your browser

## Build for Production

```bash
npm run build      # Build for production
npm run preview    # Preview production build locally
```

## Development Notes

### Adding New Features

1. **New Page**: Create in `/pages`, add route case in `App.tsx`
2. **Shared Component**: Create in `/components`, import where needed
3. **New Data Type**: Define in `types.ts`, add mock data to `constants.ts`

### Working with Contracts

- Contract data is stored in `App.tsx` state
- Use `handleUpdateContract` to modify contracts from any page
- Contract detail modal is shared across HomePage and ContractListPage

### Styling

- Uses Tailwind CSS utility classes
- Color palette: slate (neutral), blue (primary), green (success), red (danger)
- Responsive design with mobile-first approach
