## Taja Mobile (Expo + React Query)

This is the React Native (Expo) mobile client for the Taja marketplace, built to talk to the NestJS backend at:

- `http://localhost:4000/api/v1` (configurable via `EXPO_PUBLIC_API_BASE_URL`).

### Stack

- **Expo SDK 55** (React Native 0.83, React 19)
- **Navigation**: `@react-navigation/native` (+ stack + bottom tabs)
- **Data fetching**: `@tanstack/react-query` (no Redux)
- **HTTP client**: `axios`
- **Auth storage**: `expo-secure-store`
- **Realtime**: `socket.io-client` (to connect to backend websockets later)

### Getting started

From `mobile/`:

```bash
npm install
npm run start   # then choose iOS/Android/Web from Expo
```

Environment:

- Set `EXPO_PUBLIC_API_BASE_URL` in `.env` or your Expo config to point to your backend:
  - Example: `EXPO_PUBLIC_API_BASE_URL=http://192.168.1.10:4000/api/v1`

### Auth flow (current implementation)

- Screens:
  - `LoginScreen` – email/password sign-in.
  - `RegisterScreen` – full name, email, password.
  - `HomeScreen` – placeholder home once authenticated.
- Components:
  - `AuthProvider` (`src/store/AuthContext.tsx`):
    - Loads tokens/user from `expo-secure-store` on startup.
    - Persists tokens/user after login/register.
    - Exposes `user`, `tokens`, `isLoading`, `setAuth`, `logout`.
  - `RootNavigator`:
    - If `user` is present → shows app tabs (currently just `Home`).
    - If not → shows auth stack (Login/Register).
- API:
  - `src/api/client.ts` – Axios instance + `setAuthToken`.
  - `src/api/auth.ts` – `login` and `register` that call the Nest backend.

Next steps for the app:

- Add typed query hooks for:
  - Products list & detail (`/products`, `/products/:id`).
  - Shops, cart, orders, wishlist, notifications.
- Add Socket.io wiring for:
  - Chat threads, live `new_message` events.
  - Live notifications (`new_notification`).
- Flesh out UI:
  - Bottom tabs (Home, Explore, Cart, Orders, Account).
  - Seller views if `user.role === 'seller'`.

