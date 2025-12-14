// services/inventory.js
const mongoose = require('mongoose');
const StockLot = require('../models/StockLot');
const StockMove = require('../models/StockMove');

async function receiveStock({ productId, location, qty, unitCost, supplierRef = null, expiryAt = null }) {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const lot = await StockLot.create([{
      product: productId,
      location,
      receivedAt: new Date(),
      expiryAt,
      qtyOnHand: qty,
      unitCost,
      supplierRef
    }], { session });

    await StockMove.create([{
      product: productId,
      location,
      lot: lot[0]._id,
      qty: +qty,
      unitCost,
      kind: 'RECEIPT',
      ref: supplierRef ?? 'RECEIPT'
    }], { session });

    await session.commitTransaction();
    return { lotId: lot[0]._id };
  } catch (e) {
    await session.abortTransaction();
    throw e;
  } finally {
    session.endSession();
  }
}


// services/inventory.js (continued)
const StockMove = require('../models/StockMove');
const StockLot = require('../models/StockLot');

async function issueStockFIFO({
  productId,
  location,
  qty,
  ref = null,
  allowPartial = false,
  useFEFO = false   // switch to FEFO (expiry-first) if needed
}) {
  if (qty <= 0) throw new Error('qty must be > 0');

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    let remaining = qty;
    const issued = [];

    // Keep consuming from oldest available lots
    while (remaining > 0) {
      // 1) Find the next candidate lot (with >0 on hand)
      const sort = useFEFO
        ? { expiryAt: 1, receivedAt: 1, _id: 1 }
        : { receivedAt: 1, _id: 1 };

      const lot = await StockLot.findOne({
        product: productId,
        location,
        qtyOnHand: { $gt: 0 },
        ...(useFEFO ? {} : {}) // add expiry filters if you need to exclude expired stock
      }).sort(sort).session(session);

      if (!lot) break; // no more stock

      // 2) Decide how much to take from this lot
      const take = Math.min(lot.qtyOnHand, remaining);

      // 3) Atomically decrement this lot only if enough is still available
      const updated = await StockLot.findOneAndUpdate(
        { _id: lot._id, qtyOnHand: { $gte: take } },
        { $inc: { qtyOnHand: -take } },
        { new: true, session }
      );

      if (!updated) {
        // another worker grabbed it first → retry loop to pick the next available lot
        continue;
      }

      // 4) Record move
      await StockMove.create([{
        product: productId,
        location,
        lot: lot._id,
        qty: -take,
        unitCost: lot.unitCost,
        kind: 'ISSUE',
        ref
      }], { session });

      issued.push({ lotId: lot._id, qty: take, unitCost: lot.unitCost });
      remaining -= take;
    }

    if (remaining > 0 && !allowPartial) {
      // bail out entirely → nothing applied
      throw new Error(`Insufficient stock. Short by ${remaining}`);
    }

    await session.commitTransaction();

    const issuedQty = issued.reduce((s, x) => s + x.qty, 0);
    const cogs = issued.reduce((s, x) => s + x.qty * x.unitCost, 0);
    return {
      requestedQty: qty,
      issuedQty,
      shortQty: Math.max(0, qty - issuedQty),
      lots: issued,
      cogs
    };
  } catch (e) {
    await session.abortTransaction();
    throw e;
  } finally {
    session.endSession();
  }
}