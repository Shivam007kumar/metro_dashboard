# Metro Gate Dashboard

This is the front-end dashboard for the Metro Gate System. It provides a real-time view of station traffic, active trips, daily revenue, and the online status of entry/exit gates.

This project was built with:
*   **Vite** (Build Tool)
*   **React** (UI Framework)
*   **Tailwind CSS** (Styling via CDN)
*   **Recharts** (Data Visualization)
*   **Lucide React** (Icons)

## Prerequisites

Before running the dashboard, ensure you have the following installed:
*   [Node.js](https://nodejs.org/en/) (v16 or higher)
*   [npm](https://www.npmjs.com/) (usually comes with Node.js)

## 🚀 How to Run Locally

### 1. Install Dependencies
Open your terminal, navigate to the `dashboard` directory, and run:
```bash
npm install
```

### 2. Configure Environment Variables (Optional)
By default, the dashboard expects the `master.py` backend to be running locally at `http://localhost:8001`. 
If your backend is hosted elsewhere (e.g., on Railway), create a `.env` file in the root of the `dashboard` directory and add your backend URL:

```env
VITE_API_BASE=https://your-railway-url.up.railway.app
```

*Note: If the backend is not running, the dashboard will still load gracefully using mock data so you can preview the UI.*

### 3. Start the Development Server
Start the Vite dev server by running:
```bash
npm run dev
```

### 4. View the App
Vite will provide a local URL (typically `http://localhost:5173/`). Open this URL in your web browser to view the dashboard!

---

## ☁️ Deployment

Since this project will be a separate GitHub repository, it is incredibly easy to deploy it to platforms like **Vercel** or **Netlify**.

### Deploying to Vercel

1. Push this `dashboard` folder to a new GitHub repository.
2. Go to [Vercel](https://vercel.com/) and click **Add New Project**.
3. Import your new GitHub repository.
4. Vercel will automatically detect that it's a **Vite** project.
    *   **Build Command**: `npm run build`
    *   **Output Directory**: `dist`
5. If you have a live backend URL, add it to the **Environment Variables** section as `VITE_API_BASE`.
6. Click **Deploy**.

A `vercel.json` file is already included to handle React's client-side routing properly in production.
