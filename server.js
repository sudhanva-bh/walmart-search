import express from "express";
import cors from "cors";
import searchRoutes from "./routes/search.js";
import errorHandler from "./middleware/errorHandler.js";
import { PORT } from "./config/constants.js";

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use("/search", searchRoutes);

// Global error handler
app.use(errorHandler);

// Start server
app.listen(PORT, "0.0.0.0", () =>
  console.log(`✅ Walmart scraper running on port ${PORT}`)
);
