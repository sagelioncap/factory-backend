# SageLion Agent Factory (Backend)

**The core backend engine for the SageLion Agent Storefront.**

This repository contains the Node.js + Express API backend that powers the e-commerce operations for the SageLion Agent Factory (`sagelion-store.vercel.app`). It is a minimal, WooCommerce-inspired architecture designed to manage digital product inventory, process B2B/B2C transactions, and securely deliver proprietary n8n JSON automation architectures to our clients.

## Architecture

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** SQLite3 (`db/database.sqlite`)
- **API Structure:** RESTful
- **CORS:** Enabled for the frontend storefront

## Core API Routes

The backend exposes three core operational domains:

- `/api/products` — Manages the digital product catalog (the n8n JSON agents and enterprise consultation SKUs).
- `/api/orders` — Handles checkout flows, payment processing webhooks, and digital delivery status.
- `/api/customers` — The CRM backbone tracking registered users, agencies, and enterprise clients.
- `/api/health` — Simple health check to verify engine uptime.

## Local Development

To spin up the backend locally for development or testing:

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```

2. Initialize the SQLite database:
   ```bash
   node db/init.js
   ```

3. Boot the development server (runs on port 3000 by default):
   ```bash
   npm run dev
   ```

You can then test the health route via `http://localhost:3000/api/health`.

---
*Crafted with precision by SageLion Capital Ltd.*
