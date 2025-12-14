const API = import.meta.env.VITE_API_URL;

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${url}`, {
    headers: {
      "Content-Type": "application/json",
    },
    ...options,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "API error");
  }

  return res.json();
}

// ---------- PRODUCTS ----------
export const productAPI = {
  list: () => request<any[]>("/api/products"),

  create: (data: {
    sku: string;
    name: string;
    uom?: string;
    price?: number;
    active?: boolean;
  }) =>
    request("/api/products", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

// ---------- INVENTORY ----------
export const inventoryAPI = {
  receive: (data: {
    productId: string;
    qty: number;
    unitCost: number;
    location?: string;
    supplierRef?: string;
  }) =>
    request("/api/inventory/receive", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  issue: (data: {
    productId: string;
    qty: number;
    location?: string;
    reference?: string;
  }) =>
    request("/api/inventory/issue", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  onHand: (productId: string, location = "MAIN") =>
    fetch(
      `${import.meta.env.VITE_API_URL}/api/inventory/onhand?productId=${productId}&location=${location}`
    ).then((r) => r.json()),

  lots: (productId?: string) =>
    request(
      productId
        ? `/api/inventory/lots?productId=${productId}`
        : "/api/inventory/lots"
    ),
};
