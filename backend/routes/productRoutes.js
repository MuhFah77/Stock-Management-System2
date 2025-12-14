// routes/productRoutes.js
import express from "express";
import {
  createProduct,
  listProducts,
  getProduct,
  updateProduct,
  deleteProduct,
} from "../controllers/productController.js";

const router = express.Router();

router.post("/", createProduct);         // POST /api/products
router.get("/", listProducts);           // GET  /api/products?q=&page=&limit=&active=true|false
router.get("/:id", getProduct);          // GET  /api/products/:id used to get a single product by ID
router.put("/:id", updateProduct);       // PUT  /api/products/:id used for full updates
router.patch("/:id", updateProduct);    // PATCH /api/products/:id Used for partial updates
router.delete("/:id", deleteProduct);    // DELETE /api/products/:id

export default router;
