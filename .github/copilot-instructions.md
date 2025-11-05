## Project overview

This is a small Express-based scraper that finds the best Walmart product match for a recipe quantity (in grams).

- Entry point: `server.js` — sets up Express, mounts `routes/search.js`, uses `middleware/errorHandler.js` and `cors`.
- Main route: `GET /search` (see `routes/search.js`). Key query params: `q` (search term) and `recipe_quantity` (grams). Other optional params: `sort`, `facet`, `min_price`, `max_price`.

## High-level data flow (what AI agents should expect)

1. Build Walmart search URL from query params in `routes/search.js`.
2. Fetch HTML via `axios` and parse it with `cheerio` to locate the first `script[type="application/json"]` tag that contains the page JSON.
3. Extract `itemStacks` from the JSON to obtain product items.
4. For each item, attempt to extract an explicit quantity (from `unitQuantity`, `size`, `measurement`, `productSize`, `sellerProductTileDescription`) or from the product title using the regex in `routes/search.js`.
5. Convert quantities into grams using `parseProductGrams` in `utils/parseGrams.js` which relies on `config/constants.js` for unit conversions.
6. Compute `units_needed = ceil(recipe_grams / grams_per_unit)`, sort results, and return the cheapest best match.

## Important patterns & conventions

- ES module imports (e.g., `import express from 'express'`). Node execution must support ESM (`package.json` with `type: "module"` or run with an ESM-aware Node).
- Async route wrapper: `asyncHandler` (in `utils/asyncHandler.js`) wraps async handlers and forwards errors to the global error handler.
- Global error handler: `middleware/errorHandler.js` logs the error and returns `{ error: "Internal Server Error", details: err.message }`.
- Centralized conversions: `config/constants.js` holds `QUANTITY_CONVERSIONS` (g, kg, oz, lb, ml, l). Use `parseProductGrams` for conversions.
- Quantity detection regex: `qtyRegex` in `routes/search.js` is the canonical extractor. Prefer reusing that logic instead of inventing new extraction unless extending supported units.
- Response shapes: client errors use 4xx with `{ error: "..." }`, success returns objects like `{ query_used, recipe_grams, best_match }` or `{ message }` when nothing found.

## Edge cases and defensive checks (from the code)

- If `script[type="application/json"]` is absent the route responds with `Blocked/unable to read Walmart JSON` — scraping can be blocked by Walmart's bot protections.
- Items may contain different fields (`title`, `name`, `productId`, `usItemId`, `priceInfo.currentPrice`); code uses fallbacks — follow those fallbacks when adding new fields.
- `grams_per_unit` may be null if unit is unsupported — filter and only sort items with valid `units_needed`.
- Sorting prioritizes fewer `units_needed`, then lower `price` (null prices are ranked last).

## Integration & external dependencies (what to check)

- Packages used (check `package.json` in repo root): `express`, `cors`, `axios`, `cheerio`. Ensure versions are compatible with ESM.
- Network: the app fetches Walmart pages directly; local development may need network access and may be rate-limited or blocked.

## Useful examples for quick testing

- Example request (local default port 3000):
  GET /search?q=all-purpose+flour&recipe_quantity=500

- Powershell start (set port):
  $env:PORT=3000; node server.js

If Node complains about ESM imports, ensure `package.json` contains:

```json
{
  "type": "module"
}
```

## Guidance for AI code edits

- When modifying scrapers, prefer small, well-tested changes: add new unit conversions to `config/constants.js` and reuse `parseProductGrams`.
- If changing the quantity extraction, update the `qtyRegex` in `routes/search.js` and add unit tests (if tests exist); keep fallback checks for `unitQuantity`/`size` fields.
- Preserve `asyncHandler` usage on async routes; errors should propagate to `middleware/errorHandler.js`.
- For feature additions that affect output shape, update the response shape in one place (`routes/search.js`) and document the change in `README.md`.

## Files to inspect first (quick map)

- `server.js` — app bootstrap and mounted routes
- `routes/search.js` — core scraping & result logic (primary area for agents to edit)
- `utils/parseGrams.js` and `config/constants.js` — unit conversion logic
- `utils/asyncHandler.js` — async wrapper used across routes
- `middleware/errorHandler.js` — centralized error handling

If anything in this guidance is unclear or you'd like the instructions to focus more on tests, deployment, or expanding supported units, tell me which area to expand and I'll iterate.
