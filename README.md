# JacksLogs 🐾

A mobile-friendly Progressive Web App (PWA) for tracking a cat's 84-day FIP treatment journey—built for caregivers, partners, and families to stay on the same page in real time.

## Features

- **Multi-Cat & Co-Caregiver Sharing:** Create a profile for your cat with a custom Day 1 start date and share a unique **join code** (e.g., `JACK-4829`) so a partner, spouse, or pet sitter can log updates to the exact same chart from their own account.
- **Daily Quick Logging:** Track weight (lbs), tummy diameter (cm/in), temperature (°F), medication status & dosage, appetite (1–5), energy (1–5), and daily symptom notes.
- **Visual Progress Charts:** Real-time line charts for both **Weight** and **Tummy Diameter** so you can spot trends at a glance or show them to your vet.
- **84-Day Stepper & Pre-Treatment View:** Easily jump between past and future dates. Viewing any date before Day 1 shows a friendly countdown screen.
- **Treatment Cycle Archiving:** Need to restart an 84-day round? Archiving saves your previous round as strictly read-only in Settings so you never lose historical data while starting fresh at Day 1.
- **Auth & Account Controls:** Supports both **Email/Password** and **Google Sign-In**, a mobile-friendly hamburger menu, editable cat profiles/account settings, and one-click account deletion.

## Tech Stack

- **Frontend:** React + Vite + Lucide Icons + Recharts
- **Backend / Database:** Firebase Authentication & Cloud Firestore (real-time listeners with per-cat membership security rules)
- **Installable PWA:** Works directly in mobile browsers and can be added to iOS and Android home screens like a native app.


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
