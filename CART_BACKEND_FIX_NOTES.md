# Cart API Backend Fix Notes

## Observed Frontend Symptoms

- Add-to-cart fails with message: `No token provided`.
- Cart sometimes does not reflect newly added items immediately.
- Different environments appear to behave differently for the same cart action.

## Likely Backend Causes

### 1) Auth header handling is inconsistent on cart endpoints

- Cart routes are protected, but backend is intermittently not recognizing `Authorization: Bearer <token>`.
- This impacts routes like:
  - `GET /api/cart`
  - `POST /api/cart`
  - `PUT /api/cart/:itemId`
  - `DELETE /api/cart/:itemId`

### 2) Route contract mismatch for add-to-cart

- Frontend had to support both:
  - `POST /api/cart`
  - `POST /api/cart/add`
- If backend only supports one route in some deployments, add-to-cart fails depending on environment/version.

### 3) Request payload schema mismatch

- Common payload variants currently seen across systems:
  - `{ productId, quantity, variantId, variantName }`
  - `{ product, qty, variantId, variantName }`
- If backend strictly validates only one schema, requests with alternate keys fail (`400/422`).

### 4) Product identifier validation mismatch

- Cart add should reliably accept canonical product ID (Mongo ObjectId).
- If slug or non-ObjectId is sent, backend should either:
  - reject with explicit validation error, or
  - resolve slug -> product ID server-side.

### 5) Variant validation may be too strict or inconsistent

- `variantId` and `variantName` should be optional for non-variant products.
- Backend should validate:
  - variant exists,
  - variant belongs to product,
  - variant is active/in stock (if required).

### 6) Response envelope/shape is inconsistent

- Cart responses appear in varying shapes (`items` vs `cartItems`, nested `data` vs root).
- Inconsistent response format can cause stale/empty cart rendering despite successful add.

## Recommended Backend Contract (Single Source of Truth)

### Auth

- Require and consistently parse:
  - `Authorization: Bearer <jwt>`
- Return:
  - `401` with message `Unauthorized: missing token` if absent.
  - `401` with message `Unauthorized: invalid token` if malformed/expired.

### Canonical Routes

- `GET /api/cart` -> fetch current user cart
- `POST /api/cart` -> add/update line item
- `PUT /api/cart/:itemId` -> update line quantity
- `DELETE /api/cart/:itemId` -> remove line item
- `DELETE /api/cart` -> clear cart

### Canonical Add Payload

```json
{
  "productId": "string",
  "quantity": 1,
  "variantId": "string (optional)",
  "variantName": "string (optional)"
}
```

### Validation Rules

- `productId`: required, valid product ObjectId, must exist.
- `quantity`: required, integer >= 1.
- `variantId`: optional, but if present must belong to `productId`.
- Stock and MOQ checks should be deterministic and return clear errors.

### Canonical Success Response Shape

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "itemId": "string",
        "productId": "string",
        "title": "string",
        "unitPrice": 1000,
        "quantity": 2,
        "subtotal": 2000,
        "stock": 10,
        "moq": 1,
        "images": ["..."],
        "variantId": "string",
        "variantName": "string"
      }
    ],
    "totals": {
      "subtotal": 2000,
      "total": 2000
    }
  }
}
```

## Recommended Error Messages

- `Unauthorized: missing token`
- `Unauthorized: invalid token`
- `Validation error: productId is required`
- `Validation error: quantity must be >= 1`
- `Product not found`
- `Variant does not belong to product`
- `Insufficient stock`

## Immediate Backend Action Items

- Standardize cart auth middleware behavior across all cart routes.
- Keep only one add-to-cart route (`POST /api/cart`) and deprecate aliases.
- Enforce one payload schema (`productId`, `quantity`, optional variant fields).
- Return one stable response envelope and cart shape.
- Ensure clear, user-safe error messages for all validation/auth failures.
