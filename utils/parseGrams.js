import { QUANTITY_CONVERSIONS } from "../config/constants.js";

export const parseProductGrams = (quantity, unit) => {
  const conversion = QUANTITY_CONVERSIONS[unit.toLowerCase()];
  if (!conversion) return null;
  return parseFloat(quantity) * conversion;
};
