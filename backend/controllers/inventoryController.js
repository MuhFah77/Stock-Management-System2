// controllers/inventoryController.js
// Simple, beginner-friendly FIFO inventory controller (ES Modules)

import mongoose from "mongoose";
import StockLot from "../models/StockLot.js";
import Product from "../models/Product.js";

// Small helpers to keep the code clear
const isObjectId = (id) => mongoose.Types.ObjectId.isValid(id);
const toNum = (v) => Number(v);

// ------------------------------
// 1) RECEIVE STOCK  (POST /api/inventory/receive)
// ------------------------------
// What it does:
// - Validates your input
// - Creates a NEW "lot" (batch) for that product
// - qtyOnHand starts equal to qty you received
export async function receiveStock(req, res) {
  try {
    const { productId, location, qty, unitCost, supplierRef, expiryAt } = req.body;

    // Basic validation that is easy to understand
    if (!isObjectId(productId)) {
      return res.status(400).json({ error: "Invalid productId" });
    }
    if (!location) {
      return res.status(400).json({ error: "location is required" });
    }
    const qtyNum = toNum(qty);
    const costNum = toNum(unitCost);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      return res.status(400).json({ error: "qty must be a positive number" });
    }
    if (!Number.isFinite(costNum) || costNum < 0) {
      return res.status(400).json({ error: "unitCost must be a number >= 0" });
    }

    // Make sure the product exists (nice safety check)
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ error: "Product not found" });

    // Create the lot
    const lot = await StockLot.create({
      productId,        // matches StockLot schema
      location,
      receivedAt: new Date(),    // now
      expiryAt: expiryAt || null,
      qtyReceived: qtyNum,
      qtyOnHand: qtyNum,
      unitCost: costNum,
      supplierRef: supplierRef || null,
    });

    // Return something simple that you can read
    return res.json({
      message: "Stock received",
      lotId: lot._id,
      onHandInThisLot: lot.qtyOnHand,
      unitCost: lot.unitCost,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

// ------------------------------
// 2) ISSUE STOCK FIFO (POST /api/inventory/issue)
// ------------------------------
// What it does:
// - Looks up all lots for that product & location
// - Sorts them from oldest to newest
// - Takes from the oldest lot until it fulfils the requested qty
// - Returns how many units were issued, from which lots, and total cost (COGS)
export async function issueStock(req, res) {
  try {
    const { productId, location, qty, ref, allowPartial = false } = req.body;

    if (!isObjectId(productId)) {
      return res.status(400).json({ error: "Invalid productId" });
    }
    if (!location) {
      return res.status(400).json({ error: "location is required" });
    }
    const qtyNum = toNum(qty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      return res.status(400).json({ error: "qty must be a positive number" });
    }

    // 1) Find candidate lots with stock > 0, oldest first
    const lots = await StockLot.find({
      productId,
      location,
      qtyOnHand: { $gt: 0 },
    }).sort({ receivedAt: 1, _id: 1 }); // FIFO

    // 2) Walk over lots and take what we need
    let remaining = qtyNum;
    let issuedQty = 0;
    let cogs = 0;
    const takenFromLots = [];

    for (const lot of lots) {
      if (remaining <= 0) break;

      const available = lot.qtyOnHand;
      const take = Math.min(available, remaining);

      // If nothing to take from this lot, skip it
      if (take <= 0) continue;

      // Reduce the on-hand of the lot and save it
      lot.qtyOnHand = available - take;
      await lot.save();

      // Track totals so we can return an easy-to-read response
      issuedQty += take;
      cogs += take * Number(lot.unitCost || 0);
      remaining -= take;

      takenFromLots.push({
        lotId: lot._id,
        qty: take,
        unitCost: Number(lot.unitCost || 0),
      });
    }

    // 3) If we didn't issue anything → not enough stock
    if (issuedQty === 0) {
      return res.status(400).json({ error: "Insufficient stock" });
    }

    // 4) If we don't allow partial and couldn't fulfil all → tell the user
    if (!allowPartial && issuedQty < qtyNum) {
      return res.status(400).json({
        error: `Insufficient stock for full issue (issued ${issuedQty}/${qtyNum}). Set allowPartial=true to issue what's available.`,
      });
    }

    // 5) Return a friendly summary
    return res.json({
      message: "Stock issued (FIFO)",
      requestedQty: qtyNum,
      issuedQty,
      shortQty: Math.max(0, qtyNum - issuedQty),
      reference: ref || null,
      cogs, // total cost of goods issued
      lotsUsed: takenFromLots,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

// ------------------------------
// 3) GET LOTS (GET /api/inventory/lots?productId=...&location=...)
// ------------------------------
// What it does:
// - Shows all lots for a product & location so you can see
//   how much is left in each batch (handy for admin screens)
export async function getLots(req, res) {
  try {
    const { productId, location } = req.query;
    if (!isObjectId(productId)) return res.status(400).json({ error: "Invalid productId" });
    if (!location) return res.status(400).json({ error: "location is required" });

    const lots = await StockLot.find({ productId, location }).sort({
      receivedAt: 1,
      _id: 1,
    });
    return res.json(lots);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

// ------------------------------
// 4) GET ON-HAND (GET /api/inventory/onhand?productId=...&location=...)
// ------------------------------
// What it does:
// - Adds up qtyOnHand from all lots for that product & location
// - Lets you quickly see total available units
export async function getOnHand(req, res) {
  try {
    const { productId, location } = req.query;
    if (!isObjectId(productId)) return res.status(400).json({ error: "Invalid productId" });
    if (!location) return res.status(400).json({ error: "location is required" });

    const lots = await StockLot.find({ productId, location });
    const qtyOnHand = lots.reduce((sum, l) => sum + Number(l.qtyOnHand || 0), 0);

    return res.json({
      productId,
      location,
      qtyOnHand,
      lotCount: lots.length,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
