# Add Product Frontend-Backend Alignment (Mobile)

This note summarizes what the mobile frontend currently does when creating products, so backend can verify contract parity.

## 1) Gate checks before create screen use

Frontend enforces:

1. `GET /api/shops/my` must return a shop (otherwise route to `ShopSetup`).
2. `user.kyc.status` must be `approved` (otherwise route to `KycSubmit`).

## 2) Category loading and selection

- Frontend calls `GET /api/seller/categories`.
- Picker is searchable and hierarchical (supports `subcategories`).
- Submit sends `category` as selected category `_id`.

## 3) Media upload flow

Before `POST /api/products`, frontend uploads selected images one-by-one:

- Endpoint: `POST /api/upload`
- Transport: RN `fetch` + `FormData` (no manual multipart `Content-Type`)
- Body: `multipart/form-data` (boundary auto-set by runtime)
  - `file`: binary image
  - `type`: `product`
- Max images: 8
- First image is treated as cover (UI order index `0`).
- Frontend logs upload metadata per file (`url`, `kind`, `uri`, `name`, `type`) before sending.

## 4) Product create payload sent by mobile

Endpoint: `POST /api/products` with bearer token.

Payload fields currently sent:

- `title` (string)
- `description` (string)
- `category` (selected category `_id`)
- `price` (number)
- `currency` (`NGN`)
- `images` (uploaded URL array, non-empty)
- `condition` (`new | like-new | good | fair | poor`)
- `compareAtPrice` (optional number)
- `inventory`:
  - `quantity` (number)
  - `trackQuantity` (boolean)
  - `moq` (number)
- `shipping`:
  - `weight` (number)
  - `freeShipping` (boolean)
  - `shippingCost` (number)
  - `costPerKg` (number or null)
  - `processingTime` (string preset)
- `seo`:
  - `tags` (empty array by default)
  - `metaTitle` (empty string by default)
  - `metaDescription` (empty string by default)
- `variants` (array, empty if none)
  - each row can include `name`, `price`, `stock`, `sku`, `active`
- `status` (`draft` or `active`)

## 5) Validation rules currently enforced in UI

Both **Save draft** and **Publish** are disabled until all required fields pass:

- `title` length >= 2
- `description` length >= 3
- `category` selected
- `price` non-empty and numeric >= 0
- `moq` >= 1
- `images.length >= 1 && images.length <= 8`

## 6) Error diagnostics added for submit failures

Frontend now reports submit stage on failure:

- stage `upload` (image upload phase) or
- stage `create` (product creation phase)

Inline error includes:

- friendly user message
- debug line with stage, HTTP status (if available), backend message, and API host

This helps quickly isolate whether failures are upload transport or product payload/validation.

## 7) Known assumptions backend should confirm

1. `processingTime` accepted values currently used by mobile:
   - `1-2-days`, `3-5-days`, `1-week`, `2-weeks`
2. Backend accepts:
   - `costPerKg: null` when not used
   - `variants: []` when no variants entered
   - `seo` object with empty defaults
3. API success body may return `_id` or `id` (mobile supports both, including nested `data.product`).

## 8) Host/redirect note found during diagnostics

- `https://tajaapp.shop/api/upload` responds with `307` redirect to `https://www.tajaapp.shop/api/upload`.
- Multipart POST redirects can fail on some RN stacks with `Network request failed` and no status.
- Mobile now targets `https://www.tajaapp.shop` directly as API base to avoid redirected multipart upload.

