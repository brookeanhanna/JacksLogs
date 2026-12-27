# JacksLogs 🐾

A private, mobile-friendly Progressive Web App (PWA) for tracking **Jack's** daily FIP treatment, weight, tummy diameter, medications, and symptoms in real time. Built to be shared between two caregivers on any phone at **$0/month** using Firebase's free Spark plan and GitHub Actions.

**Live App:** [https://jackslogs-8968a.web.app](https://jackslogs-8968a.web.app)

---

## Features

- **Real-Time Shared Logging:** Syncs instantly via Firebase Firestore so both caregivers always see the latest entries.
- **Daily Tracking Form:**
  - **Weight** (`kg`, `g`, or `lbs` toggle, normalized to `kg` for charting)
  - **Tummy Diameter** (`cm` or `in` toggle, normalized to `cm` for charting)
  - **Medication Given** checkbox + dose/amount field
  - **Temperature** (`°F`, optional)
  - **Appetite & Energy** 1–5 quick ratings
  - **Notes & Symptoms** (eye discharge, sneezing, litter box, behavior, etc.)
- **Trend Charts:** Interactive line charts (`recharts`) for **Weight (kg)** and **Tummy Diameter (cm)**.
- **Quick Stats Dashboard:** At-a-glance cards for latest weight, latest tummy measurement, total logs, and whether today's medication has been given.
- **Treatment Countdown:** Header badge tracking `Day X / 84`.
- **Private & Secure:** Google Sign-In locked down via Firestore Security Rules to whitelisted email addresses only.
- **Offline Support:** Configured with `vite-plugin-pwa` and Firestore persistent local caching so it installs cleanly to iOS/Android home screens and works with weak signal.

---

## Tech Stack

- **Frontend:** React + Vite + `vite-plugin-pwa`
- **Icons & Charts:** `lucide-react`, `recharts`
- **Backend & Hosting:** Firebase Authentication (Google Sign-In), Cloud Firestore, Firebase Hosting (Spark Plan)
- **CI/CD:** GitHub Actions (auto-deploys on push to `main`)

---

## Color Palette

| Color | Hex | Usage |
| :--- | :--- | :--- |
| **Charcoal Blue** | `#233D4D` | Headers, primary text, borders, PWA theme color |
| **Pumpkin Spice** | `#FE7F2D` | Primary buttons, day badge, weight chart line |
| **Golden Pollen** | `#FCCA46` | App icon background, active states, weight badges |
| **Muted Olive** | `#A1C181` | Medication given badges, chart dots |
| **Seagrass** | `#619B8A` | Secondary accents, tummy chart line, log borders |

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev

# Optional: Test on your phone over local Wi-Fi
npm run dev -- --host
