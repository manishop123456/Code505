# Frontend (Next.js, App Router, TypeScript, Tailwind)

```
cp .env.example .env.local      # then edit NEXT_PUBLIC_API_URL
npm install
npm run dev          # laptop only:      http://localhost:3000
npm run dev:lan      # phone on same Wi-Fi: http://<laptop-LAN-IP>:3000
```

## Demo on a phone
1. Find the laptop's LAN IP (`ipconfig` -> IPv4, e.g. 192.168.1.23).
2. Start the backend on all interfaces: `uvicorn app.main:app --host 0.0.0.0 --port 8000` (from `backend/`, venv active).
3. In `frontend/.env.local` set `NEXT_PUBLIC_API_URL=http://192.168.1.23:8000`, then restart `npm run dev:lan` (the value is read at start).
4. Open `http://192.168.1.23:3000` on the phone. Allow Windows Firewall access for Node and Python on private networks if prompted.

Camera note: browsers only allow live `getUserMedia` on HTTPS/localhost. Over plain `http://<LAN-IP>` the Take photo button instead opens the phone's native camera through a file input, which works fine.

`NEXT_PUBLIC_HIDE_DEMO_BADGE=true` hides the "demo model" badge. Only set it once real weights are loaded in the backend (`/health` shows `is_dummy_model: false`).
