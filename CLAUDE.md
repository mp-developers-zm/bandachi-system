# Rules for changes to this repository

- Never commit the database setup file, admin codes, .env files, secret or service-role keys, or real client or staff records.
- The page may hold only the database address and its publishable key.
- All cryptography goes through src/core/crypto.js and uses the browser's Web Crypto. AES-256-GCM for encryption, PBKDF2-SHA-256 or stronger for PINs and passphrases, no MD5 or SHA-1, no hand-made crypto.
- Escape every value shown on the page (B.esc). Keep the Content-Security-Policy in tools/pages.py as tight as the page allows.
- Build index.html with `python3 tools/pages.py` before each push.
