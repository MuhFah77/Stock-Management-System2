// models/IssueLog.js
import mongoose from "mongoose";

const IssueLogSchema = new mongoose.Schema({
  productId: mongoose.Schema.Types.ObjectId,
  location: String,
  qtyIssued: Number,
  cogs: Number,
  ref: String,
  issuedAt: { type: Date, default: Date.now },
  lots: [
    {
      lotId: mongoose.Schema.Types.ObjectId,
      qty: Number,
      unitCost: Number,
    },
  ],
});

const IssueLog = mongoose.model("IssueLog", IssueLogSchema);
export default IssueLog;

