# Post-quantum notes

Checked on 19 December 2026.

## What the system does itself

- One crypto module: `src/core/crypto.js`. Only the browser's Web Crypto is used.
- PINs: PBKDF2-SHA-256, random 16-byte salt per person, 310,000 rounds, stored as `p2$rounds$salt$hash`. Older single-SHA-256 PINs are read once and upgraded at the next sign-in.
- Backups: AES-256-GCM, key from the passphrase with PBKDF2-SHA-256 (600,000 rounds), tagged `bandachi-sealed-v1` so the method can change later.
- Random ids and tracking codes come from the browser's secure random numbers.
- No MD5 or SHA-1 anywhere. No RSA or elliptic-curve crypto in the app's own code.

## What others control

- Connections (TLS) to the database (Supabase) and to this website (GitHub Pages) are set by the browser and those hosts. Current Chrome, Edge and Firefox offer the hybrid X25519MLKEM768 key exchange; whether it is used depends on each host. Not checked from here.
- Sign-in tokens are issued by Supabase Auth.

## Still classical

- TLS certificates (RSA/ECDSA), as for every website today. TODO(pqc): switches when browsers and certificate authorities support post-quantum certificates.
