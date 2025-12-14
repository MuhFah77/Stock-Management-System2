import mongoose from "mongoose";

const StockLotSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  location: { type: String, required: true },
  qtyReceived: { type: Number, required: true },
  qtyOnHand: { type: Number, required: true },
  unitCost: { type: Number, required: true },
  supplierRef: String,
  receivedAt: { type: Date, default: Date.now },
  expiryAt: Date,
});

const StockLot = mongoose.model("StockLot", StockLotSchema);
export default StockLot; // <-- IMPORTANT