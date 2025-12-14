import express from "express";
import { receiveStock, issueStock, getLots, getOnHand } from "../controllers/inventoryController.js";

const router = express.Router();

router.post("/receive", receiveStock);
router.post("/issue", issueStock);
router.get("/lots", getLots);
router.get("/onhand", getOnHand);

export default router;
