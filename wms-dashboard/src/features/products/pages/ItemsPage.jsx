import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Layers,
  Package,
  Search,
  ChevronDown,
  X,
  Eye,
  Trash2,
  Building2,
} from "lucide-react";
import {
  Card,
  Th,
  Td,
  Badge,
  SearchBox,
  Select,
  EmptyTable,
  Pagination,
  useToast,
  useConfirm,
} from "../../../components/ui/index.js";
import { StatusPill } from "../../../components/ui/StatusPill.jsx";
import { useAuth } from "../../auth/hooks/useAuth.js";
import { hasPermission } from "../../../components/layout/navigationConfig.js";
import { useProducts } from "../hooks/useProducts.js";
import { productsApi } from "../api/productsApi.js";
import { ItemDetailsModal } from "../components/ItemDetailsModal.jsx";

function ProductFilterDropdown({ products, value, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const formatOptionLabel = (p) =>
    p.product_code ? `${p.name} - ${p.product_code}` : p.name;

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === String(value)) || null,
    [products, value]
  );

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const label = formatOptionLabel(p).toLowerCase();
      return label.includes(q);
    });
  }, [products, query]);

  return (
    <div className="relative w-full sm:w-96" ref={containerRef}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (!disabled && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setOpen((prev) => !prev);
          }
        }}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-sm transition-colors cursor-pointer bg-white ${
          open
            ? "border-blue-500 ring-2 ring-blue-500/20"
            : "border-slate-300 hover:border-slate-400"
        } ${disabled ? "opacity-60 cursor-not-allowed" : ""}`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Package size={15} className="text-slate-400 shrink-0" />
          <span
            className={`truncate ${
              selectedProduct ? "text-slate-900 font-medium" : "text-slate-400"
            }`}
          >
            {selectedProduct
              ? formatOptionLabel(selectedProduct)
              : "Select Product (Product Name - Product Code)"}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {selectedProduct && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setQuery("");
                setOpen(false);
              }}
              className="p-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              title="Clear selection"
            >
              <X size={14} />
            </button>
          )}
          <ChevronDown
            size={15}
            className={`text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-40 overflow-hidden">
          <div className="p-2 border-b border-slate-100 bg-slate-50/70">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Product Name or Product Code..."
                autoFocus
                className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto py-1">
            {filteredProducts.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">
                No matching products found
              </div>
            ) : (
              filteredProducts.map((p) => {
                const isSelected = String(p.id) === String(value);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onChange(String(p.id));
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-blue-50 text-blue-700 font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="truncate">{formatOptionLabel(p)}</span>
                    <Badge color={p.tracking === "Serialized" ? "blue" : "slate"}>
                      {p.tracking}
                    </Badge>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ItemsPage() {
  const { user } = useAuth();
  const canWrite = hasPermission(user, "product_write");
  const { toast } = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const { products, productTypes, isLoading: isProductsLoading } = useProducts();

  // Initially NO product is selected and page shows empty state
  const [selectedProductId, setSelectedProductId] = useState("");
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [viewingVariant, setViewingVariant] = useState(null);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === String(selectedProductId)) || null,
    [products, selectedProductId]
  );

  const {
    data: variantsData,
    isLoading: isVariantsLoading,
    isFetching: isVariantsFetching,
    refetch: refetchVariants,
  } = useQuery({
    queryKey: [
      "items-page",
      "variants",
      selectedProductId,
      page,
      pageSize,
      search.trim(),
      stockFilter,
    ],
    queryFn: () =>
      productsApi.listVariants(Number(selectedProductId), {
        page,
        page_size: pageSize,
        search: search.trim() || undefined,
        stock_status: stockFilter !== "all" ? stockFilter : undefined,
      }),
    enabled: Boolean(selectedProductId),
    keepPreviousData: true,
  });

  const items = selectedProductId ? variantsData?.items || [] : [];
  const totalItems = selectedProductId ? variantsData?.total || 0 : 0;
  const totalPages = selectedProductId ? variantsData?.totalPages || 1 : 1;

  const handleProductSelect = (newId) => {
    setSelectedProductId(newId);
    setSearch("");
    setStockFilter("all");
    setPage(1);
  };

  const handleDeleteItem = async (variant) => {
    if (!selectedProduct) return;
    const ok = await confirm({
      title: "Delete Item",
      message: `Are you sure you want to delete "${variant.name || variant.barcode || "this item"}"?`,
      confirmText: "Delete",
      danger: true,
    });
    if (!ok) return;

    try {
      await productsApi.deleteVariant(Number(selectedProduct.id), variant.id);
      toast.success("Item deleted successfully.");
      refetchVariants();
      queryClient.invalidateQueries({ queryKey: ["products"] });
    } catch (err) {
      const msg = err?.response?.data?.detail || err?.message || "Failed to delete item.";
      toast.error(typeof msg === "string" ? msg : JSON.stringify(msg));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Items</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Filter by product to view all items under it
          </p>
        </div>
      </div>

      {/* Top Product Filter Bar */}
      <Card>
        <div className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider whitespace-nowrap">
              Product Filter
            </label>
            <ProductFilterDropdown
              products={products}
              value={selectedProductId}
              onChange={handleProductSelect}
              disabled={isProductsLoading}
            />
          </div>

          {selectedProduct && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {selectedProduct.product_code && (
                <span className="font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {selectedProduct.product_code}
                </span>
              )}
              <Badge color="slate">{selectedProduct.category}</Badge>
              <Badge color={selectedProduct.tracking === "Serialized" ? "blue" : "slate"}>
                {selectedProduct.tracking}
              </Badge>
              <span className="text-slate-500 font-medium">
                Total Items: <strong className="text-slate-900">{totalItems}</strong>
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* Initial Empty State vs Selected Product Items Table */}
      {!selectedProductId ? (
        <Card>
          <div className="py-16 px-6 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Layers size={24} />
            </div>
            <h3 className="text-sm font-semibold text-slate-800">
              No Product Selected
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Select an option from the filter above (<span className="font-medium text-slate-700">Product Name - Product Code</span>) to view all items under that product.
            </p>
          </div>
        </Card>
      ) : (
        <Card>
          <div className="p-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="w-64">
                <SearchBox
                  value={search}
                  onChange={(v) => {
                    setSearch(v);
                    setPage(1);
                  }}
                  placeholder="Search item name, barcode..."
                />
              </div>
              <Select
                value={stockFilter}
                onChange={(v) => {
                  setStockFilter(v);
                  setPage(1);
                }}
                options={[
                  { value: "all", label: "All Items" },
                  { value: "stocked_in", label: "Stocked In" },
                  { value: "not_stocked_in", label: "Not Stocked In" },
                  { value: "sold", label: "Sold" },
                ]}
                className="w-auto min-w-36 text-xs py-1.5"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <Th className="w-12">#</Th>
                  <Th>Name / Serial Number</Th>
                  <Th>Barcode</Th>
                  <Th>Pieces / Qty</Th>
                  <Th>Stock Status</Th>
                  <Th>Warehouse</Th>
                  <Th className="text-right">Cost Price</Th>
                  <Th className="text-right">Selling Price</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {isVariantsLoading || isVariantsFetching ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-xs text-slate-500">
                      Loading items...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <EmptyTable
                    cols={10}
                    message={
                      search.trim() || stockFilter !== "all"
                        ? "No items match the current search or filter."
                        : "No items found under this product."
                    }
                  />
                ) : (
                  items.map((v, idx) => {
                    const isStocked = Boolean(
                      v.is_stocked_in ||
                        v.warehouse_name ||
                        (Array.isArray(v.assigned_warehouses) && v.assigned_warehouses.length > 0)
                    );
                    const isSold = Boolean(
                      v.is_sold || v.isSold || v.stock_status === "sold"
                    );
                    const whName =
                      v.warehouse_name ||
                      (Array.isArray(v.assigned_warehouses) && v.assigned_warehouses.length > 0
                        ? v.assigned_warehouses.join(", ")
                        : null);
                    const qtyVal = Number(v.quantity) || 1;

                    return (
                      <tr key={v.id} className="hover:bg-slate-50/50">
                        <Td mono className="text-xs text-slate-400">
                          {(page - 1) * pageSize + idx + 1}
                        </Td>
                        <Td>
                          <span className="font-semibold text-slate-900 text-sm">
                            {v.name || "—"}
                          </span>
                        </Td>
                        <Td>
                          {v.barcode ? (
                            <span className="wms-mono text-xs text-slate-700 font-medium">
                              {v.barcode}
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs">—</span>
                          )}
                        </Td>
                        <Td>
                          {selectedProduct?.tracking === "Bulk" ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {qtyVal} pcs
                            </span>
                          ) : (
                            <span className="text-xs font-mono text-slate-500">1 pc</span>
                          )}
                        </Td>
                        <Td>
                          {isStocked ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Stocked In
                            </span>
                          ) : isSold ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              Sold
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                              Not Stocked In
                            </span>
                          )}
                        </Td>
                        <Td>
                          {whName ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                              <Building2 size={12} className="shrink-0 text-blue-500" />
                              <span>{whName}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
                              Unassigned
                            </span>
                          )}
                        </Td>
                        <Td className="text-right">
                          <span className="wms-mono text-xs text-slate-700">
                            ৳{Number(v.cost_price || 0).toLocaleString()}
                          </span>
                        </Td>
                        <Td className="text-right">
                          <span className="wms-mono text-xs font-semibold text-slate-900">
                            ৳{Number(v.selling_price || 0).toLocaleString()}
                          </span>
                        </Td>
                        <Td>
                          <StatusPill status={v.status === "active" ? "Active" : "Inactive"} />
                        </Td>
                        <Td className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewingVariant(v)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded transition-colors cursor-pointer"
                            >
                              <Eye size={12} />
                              View
                            </button>
                            {canWrite && (
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(v)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded transition-colors cursor-pointer"
                              >
                                <Trash2 size={12} />
                                Delete
                              </button>
                            )}
                          </div>
                        </Td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="p-3 border-t border-slate-100">
              <Pagination
                page={page}
                totalPages={totalPages}
                total={totalItems}
                pageSize={pageSize}
                onPageChange={setPage}
                itemName="items"
              />
            </div>
          )}
        </Card>
      )}

      {viewingVariant && (
        <ItemDetailsModal
          isOpen={Boolean(viewingVariant)}
          onClose={() => setViewingVariant(null)}
          variant={viewingVariant}
          product={selectedProduct}
          productTypes={productTypes}
          canWrite={canWrite}
        />
      )}
    </div>
  );
}
