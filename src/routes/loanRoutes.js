import express from "express";
import { authenticateRequest } from "../middlewares/jwt.js";
import { validateRequest } from "../middlewares/validateRequest.js";
import { createLoan, deleteLoan, getLoanById, getLoanLenders, getLoans, updateLoan } from "../controllers/loan.controller.js";
import { createLoanSchema, getLoansQuerySchema, updateLoanSchema } from "../validators/loan.validators.js";

const router = express.Router();

router.use("/loans", authenticateRequest);
router.get("/loans/lenders", getLoanLenders);
router.post("/loans", validateRequest(createLoanSchema), createLoan);
router.get("/loans", validateRequest(getLoansQuerySchema), getLoans);
router.get("/loans/:id", getLoanById);
router.patch("/loans/:id", validateRequest(updateLoanSchema), updateLoan);
router.put("/loans/:id", validateRequest(updateLoanSchema), updateLoan);
router.delete("/loans/:id", deleteLoan);

export default router;
