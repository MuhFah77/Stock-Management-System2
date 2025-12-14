// controllers/productController.js
import Product from "../models/Product.js";

// CREATE
export const createProduct = async (req, res) => {
  try {
    const { sku, name, uom, price, active } = req.body;
    if (!sku || !name) return res.status(400).json({ error: "sku and name are required" });

    const exists = await Product.findOne({ sku });
    if (exists) return res.status(409).json({ error: "SKU already exists" });

    const prod = await Product.create({ sku, name, uom, price, active });
    res.status(201).json(prod);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

// LIST (with optional search + pagination)
export const listProducts = async (req, res) => {
  try {
    const { q = "", page = 1, limit = 20, active } = req.query;
    const filter = {};

    if (q) {
      filter.$or = [
        { sku: { $regex: q, $options: "i" } },
        { name: { $regex: q, $options: "i" } },
      ];
    }
    if (active === "true") filter.active = true;
    if (active === "false") filter.active = false;

    const skip = (Number(page) - 1) * Number(limit);

    const [items, total] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Product.countDocuments(filter),
    ]);

    res.json({
      items,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

// READ by id
export const getProduct = async (req, res) => {
  try {
    const prod = await Product.findById(req.params.id);
    if (!prod) return res.status(404).json({ error: "Not found" });
    res.json(prod);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

// UPDATE
export const updateProduct = async (req, res) => {
  try {
    const { sku } = req.body;
    if (sku) {
      // ensure SKU uniqueness if changing
      const exists = await Product.findOne({ sku, _id: { $ne: req.params.id } });
      if (exists) return res.status(409).json({ error: "SKU already exists" });
    }
    const prod = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!prod) return res.status(404).json({ error: "Not found" });
    res.json(prod);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

// DELETE
export const deleteProduct = async (req, res) => {
  try {
    const prod = await Product.findByIdAndDelete(req.params.id);
    if (!prod) return res.status(404).json({ error: "Not found" });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
