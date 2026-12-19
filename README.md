# Bandachi business system

The business system for Bandachi Enterprises Ltd: quotations, invoices and receipts, logistics and trip pricing, fleet, stock, tenders, projects, staff, payroll, attendance, books and letters.

Developed by iSell · Powered by M&P Developers.

## How it runs

- One web page (`index.html`), built from the modules in `src/`. It keeps working with no internet and saves everything on the device first.
- When a device is signed in, work is shared through the Bandachi database (Supabase). The server checks every read and write against the person's role.
- Each person unlocks the system with their own 5-digit PIN.

## Build

```
python3 tools/pages.py
```

This writes `index.html` with the browser security rules added.

## Security notes

- The page holds only the database address and its publishable key. Both are public by design. No secret key is in this code.
- The database setup file and any admin codes are kept private and are not in this repository.
- PINs are stored on each device with PBKDF2-SHA-256 and a random salt. Backups are locked with AES-256-GCM.
- Report a security problem privately to the owner. Please don't open a public issue for it.
