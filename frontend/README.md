# Sparklets.im Frontend

Vue 3 frontend for Sparklets.im

## Setup

1. Install dependencies:
```bash
cd frontend
npm install
```

2. Run the development server:
```bash
npm run dev
```

The app will be available at http://localhost:18003

## Build

Build for production:
```bash
npm run build
```

Preview production build:
```bash
npm run preview
```

## Tests

Browser layout tests (Playwright). They start their own dev server and mock the API, so no backend is needed:
```bash
npx playwright install chromium   # first time only
npm test
```

## Tech Stack

- Vue 3
- Vite
- Vue Router
- Axios (HTTP client)
