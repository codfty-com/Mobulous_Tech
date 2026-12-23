import express from "express";
import { authenticateRequest } from "../middlewares/jwt.js";
import { validateRequest } from "../middlewares/validateRequest.js";
import { createCreditCard, deleteCreditCard, getCreditCardById, getCreditCards, updateCreditCard } from "../controllers/creditCard.controller.js";
import { createCreditCardSchema, getCreditCardsQuerySchema, updateCreditCardSchema } from "../validators/creditCard.validators.js";

const router = express.Router();

router.use("/credit-cards", authenticateRequest);
router.post("/credit-cards", validateRequest(createCreditCardSchema), createCreditCard);
router.get("/credit-cards", validateRequest(getCreditCardsQuerySchema), getCreditCards);
router.get("/credit-cards/:id", getCreditCardById);
router.patch("/credit-cards/:id", validateRequest(updateCreditCardSchema), updateCreditCard);
router.put("/credit-cards/:id", validateRequest(updateCreditCardSchema), updateCreditCard);
router.delete("/credit-cards/:id", deleteCreditCard);

export default router;
