import express from "express";
import { authenticateRequest } from "../middlewares/jwt.js";
import { getEtfBySymbol, searchEtfs } from "../controllers/etf.controller.js";
import {
  addEtfTransaction,
  deleteEtf,
  getEtfHoldingById,
  getEtfHoldings,
  getEtfNetWorth,
  getEtfs,
  getEtfSummary,
  refreshEtfPrice,
  updateEtf,
} from "../controllers/etfHolding.controller.js";

const router = express.Router();

// ETF market discovery is public only when a search term is supplied. Without
// one, continue to the authenticated GET /api/etfs holdings endpoint below.
router.get("/etfs", (req, res, next) => {
  if (req.query.query || req.query.search) return searchEtfs(req, res, next);
  return next();
});
router.get("/etfs/quote/:symbol", getEtfBySymbol);

// Saving and managing ETF holdings uses the same authenticated portfolio
// pattern as stocks and mutual funds.
router.use("/etfs", authenticateRequest);
router.post("/etfs", addEtfTransaction);
router.get("/etfs", getEtfs);
router.get("/etfs/summary", getEtfSummary);
router.get("/etfs/holdings", getEtfHoldings);
router.get("/etfs/net-worth", getEtfNetWorth);
router.patch("/etfs/:id/refresh-price", refreshEtfPrice);
router.get("/etfs/:id", getEtfHoldingById);
router.put("/etfs/:id", updateEtf);
router.patch("/etfs/:id", updateEtf);
router.delete("/etfs/:id", deleteEtf);

export default router;
