import express from "express";
import axios from "axios";
import { load } from "cheerio";
import { asyncHandler } from "../utils/asyncHandler.js";
import { parseProductGrams } from "../utils/parseGrams.js";

const router = express.Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { q, sort, facet, min_price, max_price, recipe_quantity } = req.query;

    if (!q) return res.status(400).json({ error: "Missing q param" });
    if (!recipe_quantity)
      return res
        .status(400)
        .json({ error: "Missing recipe_quantity param in grams" });

    const recipe_grams = parseFloat(recipe_quantity);
    if (isNaN(recipe_grams) || recipe_grams <= 0)
      return res
        .status(400)
        .json({ error: "Invalid recipe_quantity. Must be a positive number." });

    let url = `https://www.walmart.com/search?q=${encodeURIComponent(q)}`;
    if (sort) url += `&sort=${encodeURIComponent(sort)}`;
    if (facet) url += `&facet=${encodeURIComponent(facet)}`;
    if (min_price) url += `&min_price=${min_price}`;
    if (max_price) url += `&max_price=${max_price}`;

    const { data } = await axios.get(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
    });

    const $ = load(data);
    const scriptTag = $('script[type="application/json"]').first().html();
    if (!scriptTag)
      return res
        .status(400)
        .json({ error: "Blocked/unable to read Walmart JSON" });

    const json = JSON.parse(scriptTag);
    const stacks =
      json?.props?.pageProps?.initialData?.searchResult?.itemStacks ||
      json?.props?.pageProps?.initialData?.search?.itemStacks;

    if (!stacks) return res.json({ message: "No products found" });

    let items = [];
    for (const stack of stacks) if (stack.items) items = items.concat(stack.items);

    const qtyRegex = /\b(\d+(\.\d+)?)\s?(oz|fl oz|lb|lbs|g|kg|ml|l|pack|ct)\b/i;

    const mapped = items.map((p) => {
      const title = p.title || p.name || "";
      const explicit =
        p.unitQuantity ||
        p.size ||
        p.measurement ||
        p.productSize ||
        p.sellerProductTileDescription;

      const match = (explicit && explicit.match(qtyRegex)) || title.match(qtyRegex);
      const quantity_value = match ? parseFloat(match[1]) : null;
      const quantity_unit = match ? match[3].toLowerCase() : null;

      const grams_per_unit =
        quantity_value && quantity_unit
          ? parseProductGrams(quantity_value, quantity_unit)
          : null;
      const units_needed = grams_per_unit ? Math.ceil(recipe_grams / grams_per_unit) : null;
      const price = p.priceInfo?.currentPrice || null;

      let link = null;
      if (p.canonicalUrl) {
        link = `https://www.walmart.com${p.canonicalUrl}`;
      } else if (p.productPageUrl) {
        link = `https://www.walmart.com${p.productPageUrl}`;
      } else if (p.usItemId) {
        link = `https://www.walmart.com/ip/${title.replace(/\s+/g, '-')}/${p.usItemId}`;
      }

      return {
        product_id: p.productId || p.usItemId,
        title,
        price,
        grams_per_unit,
        quantity: quantity_value,
        unit: quantity_unit,
        units_needed,
        link,
      };
    });

    const valid = mapped.filter((x) => x.units_needed !== null && x.units_needed > 0);

    if (valid.length === 0)
      return res.json({ message: "No valid product match found" });

    valid.sort((a, b) => {
      if (a.units_needed === b.units_needed) {
        if (a.price === null) return 1;
        if (b.price === null) return -1;
        return a.price - b.price;
      }
      return a.units_needed - b.units_needed;
    });

    const best_match = valid[0];

    return res.json({
      query_used: url,
      recipe_grams,
      best_match,
    });
  })
);

export default router;
