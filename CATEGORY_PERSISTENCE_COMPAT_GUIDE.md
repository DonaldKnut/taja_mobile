# Category Persistence Compatibility Guide (Web + Mobile)

This document defines how category selection/creation should persist correctly without breaking existing web users.

## Goal

- Keep current web app behavior stable.
- Allow mobile to select existing categories and use custom categories immediately.
- Ensure submitted categories persist consistently.

## Current Constraint

Backend should avoid breaking changes because web users already depend on existing payloads/routes.

## Compatibility Rule (Important)

`POST /api/shops` must continue accepting current payload:

```json
{
  "shopName": "My Shop",
  "shopSlug": "my-shop",
  "categories": ["Beauty", "Skincare"]
}
```

Do not remove or repurpose `categories` string array.

---

## Recommended Backend Behavior (Non-breaking)

## 1) Accept category names as source-of-truth input

On shop create/update, when receiving:

- `categories: string[]`

backend should:

1. Trim whitespace
2. Normalize casing for matching (case-insensitive match)
3. Reuse existing category if equivalent exists
4. Create category record only if missing (optional, if you maintain category collection)
5. Persist canonical category references internally
6. Still return names for backward compatibility

This keeps web payload unchanged while improving persistence quality.

## 2) Return stable output without breaking web

Response can include both:

- existing web-friendly fields (`categories` names)
- optional richer fields (`categoryIds`, `categoryObjects`)

Example:

```json
{
  "success": true,
  "data": {
    "_id": "shop123",
    "shopName": "My Shop",
    "categories": ["Beauty", "Skincare"],
    "categoryIds": ["cat_a", "cat_b"]
  }
}
```

Web can ignore new fields; mobile can adopt gradually.

## 3) Category list endpoint remains unchanged

If already available:

- `GET /api/seller/categories`

keep response shape stable. Mobile uses this for searchable picker.

If custom category is submitted and category-creation is enabled, ensure subsequent list calls eventually include it.

## 4) Idempotent category creation behavior

If two clients submit the same new name around same time:

- dedupe by normalized key (lowercase + trimmed + collapsed spaces)
- return single canonical category

Avoid duplicates like:

- `Beauty`
- ` beauty `
- `BEAUTY`

---

## Frontend Behavior (No backend change required)

Mobile should be built to persist even if backend only stores string arrays.

## Required mobile payload strategy

Always send:

- `categories: [selectedOrCustomCategoryName]`

Never require a new endpoint to persist category on shop setup.

This guarantees persistence today with existing backend contract.

## Mobile UX behavior

1. Fetch existing categories from `GET /api/seller/categories`
2. Allow search
3. If no exact match, allow “Use `<typed text>`”
4. Submit typed text in `categories` array

No blocker on category-id support.

---

## Optional Future (Additive only)

If backend later adds dedicated create endpoint, keep it additive:

- `POST /api/seller/categories`

Request:

```json
{
  "name": "Skincare"
}
```

Response:

```json
{
  "success": true,
  "data": {
    "_id": "cat_123",
    "name": "Skincare",
    "slug": "skincare"
  }
}
```

Mobile may call this optionally, but must still fallback to sending `categories` names in shop payload.

---

## Validation Matrix

## Case A: Existing category selected

- Input: `["Beauty"]`
- Expected: shop saved with Beauty category

## Case B: New custom category typed

- Input: `["Organic Oils"]`
- Expected: shop saved successfully; category persists in shop record

## Case C: Same category different casing

- Input 1: `["beauty"]`, Input 2: `["Beauty"]`
- Expected: canonical dedupe, no duplicate logical categories

## Case D: Web old client still submits names

- Input: existing web payload
- Expected: unchanged success behavior

---

## Backend Do/Don’t

## Do

- Keep `categories: string[]` accepted
- Normalize/dedupe safely
- Return backward-compatible response

## Don’t

- Require `categoryId` only
- Remove name-based category support
- Ship breaking response changes used by web

---

## Final Contract Decision

To avoid breaking web and still support mobile persistence:

1. Keep current name-array contract active.
2. Treat custom category names as valid input.
3. Optionally enrich backend internals (canonical IDs/slugs) without changing required client payload.

This gives immediate persistence for mobile and full compatibility for existing web users.
