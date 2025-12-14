// app.js
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import { connectDB } from "./db/connect.js";
import inventoryRoutes from "./routes/inventoryRoutes.js";
import productRoutes from "./routes/productRoutes.js";

dotenv.config();

const app = express();

// Middleware
app.use(cors({
  origin: ["http://localhost:5173"],
}));
app.use(express.json());

// Database Connection
connectDB();

// Routes
app.use("/api/inventory", inventoryRoutes);
app.use("/api/products", productRoutes);

// Root test route
app.get("/", (req, res) => {
  res.send("Inventory API Running ✅");
});

// Server listen
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
