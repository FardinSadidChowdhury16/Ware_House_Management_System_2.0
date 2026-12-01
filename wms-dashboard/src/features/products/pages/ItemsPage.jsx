import { useState, useMemo, useRef, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Layers,
  Package,
  Search,
  ChevronDown,
  X,
  Eye,
  Edit2,
  Trash2,
  Building2,
  SlidersHorizontal,
  Upload,
} from "lucide-react";
import {
  Card,
  Th,
  Td,
  Badge,
  PrimaryButton,
  TextInput,
  Modal,
  SearchBox,
  Select,
  EmptyTable,
  Pagination,
  ExportCSVButton,
  useToast,
  useConfirm,
} from "../../../components/ui/index.js";
import { Field } from "../../../components/ui/Field.jsx";
import { StatusPill } from "../../../components/ui/StatusPill.jsx";
import { useAuth } from "../../auth/hooks/useAuth.js";
import { hasPermission } from "../../../components/layout/navigationConfig.js";
import { useWarehouseFilter } from "../../../app/context/WarehouseFilterContext.jsx";
import { useColumnVisibility } from "../../../shared/hooks/useColumnVisibility.js";
import { useProducts } from "../hooks/useProducts.js";
import { productsApi } from "../api/productsApi.js";
import { ItemDetailsModal } from "../components/ItemDetailsModal.jsx";
import { BatchUpdateVariantsModal } from "../components/BatchUpdateVariantsModal.jsx";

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
    return products.filter((p) => formatOptionLabel(p).toLowerCase().includes(q));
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
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAdmin, user } = useAuth();
  const canWrite = isAdmin || hasPermission(user, "product_write");
  const { toast } = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const { selectedWarehouseId } = useWarehouseFilter();

  const {
    products,
    productTypes,
    isLoading: isProductsLoading,
    updateVariant,
    deleteVariant,
  } = useProducts({ page: 1, pageSize: 500 });

  // Sync with ?product_id=... when navigated from Products > View Items; initially empty if not provided
  const urlProductId = searchParams.get("product_id") || "";
  const [selectedProductId, setSelectedProductId] = useState(urlProductId);

  useEffect(() => {
    setSelectedProductId(urlProductId);
    setSearch("");
    setStockFilter("all");
    setPage(1);
  }, [urlProductId]);

  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [viewingVariant, setViewingVariant] = useState(null);
  const [editingVariant, setEditingVariant] = useState(null);
  const [editVariantForm, setEditVariantForm] = useState({});
  const [editVariantError, setEditVariantError] = useState("");
  const [isEditVariantSubmitting, setIsEditVariantSubmitting] = useState(false);
  const [showBatchUpdateModal, setShowBatchUpdateModal] = useState(false);

  const [colFilterOpen, setColFilterOpen] = useState(false);
  const colFilterRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (colFilterRef.current && !colFilterRef.current.contains(e.target)) {
        setColFilterOpen(false);
      }
    }
    if (colFilterOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [colFilterOpen]);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === String(selectedProductId)) || null,
    [products, selectedProductId]
  );

  // Column visibility (matches Products > View Items)
  const BASE_ITEM_COLUMNS = useMemo(
    () => [
      { key: "name", label: "Name/Serial Number" },
      { key: "barcode", label: "Barcode" },
      { key: "quantity", label: "Pieces / Qty" },
      { key: "stock_status", label: "Stock Status" },
      { key: "warehouse", label: "Warehouse" },
      { key: "cost_price", label: "Cost Price" },
      { key: "selling_price", label: "Selling Price" },
      { key: "tax_rules", label: "Tax Rules" },
      { key: "status", label: "Status" },
    ],
    []
  );

  const extraInfoColumns = useMemo(() => {
    const category = selectedProduct
      ? productTypes.find((t) => t.id === selectedProduct.category_id)
      : null;

    return (category?.attributes || []).map((attr) => ({
      key: `attr_${attr.id}`,
      label: attr.field_label
        ? `${attr.field_label}${attr.unit ? ` (${attr.unit})` : ""}`
        : attr.field_key || "Info",
      type: "attribute",
      attributeId: attr.id,
    }));
  }, [selectedProduct, productTypes]);

  const ITEM_COLUMNS = useMemo(
    () => [...BASE_ITEM_COLUMNS, ...extraInfoColumns],
    [BASE_ITEM_COLUMNS, extraInfoColumns]
  );

  const {
    visibleKeys: visibleColumns,
    visibleColumns: visibleItemColumns,
    toggleColumn,
    showAll: showAllColumns,
  } = useColumnVisibility({
    tableKey: "product_items",
    columns: ITEM_COLUMNS,
    userId: user?.id,
  });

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
      selectedWarehouseId,
    ],
    queryFn: () =>
      productsApi.listVariants(Number(selectedProductId), {
        page,
        page_size: pageSize,
        search: search.trim() || undefined,
        stock_status: stockFilter !== "all" ? stockFilter : undefined,
        warehouse_id: selectedWarehouseId ?? undefined,
      }),
    enabled: Boolean(selectedProductId),
    keepPreviousData: true,
  });

  const items = selectedProductId ? variantsData?.items || [] : [];
  const totalItems = selectedProductId ? variantsData?.total || 0 : 0;
  const totalPages = selectedProductId ? variantsData?.totalPages || 1 : 1;

  const getVariantAttributeValue = (variant, attributeId) => {
    const found = (variant.attribute_values || []).find(
      (av) => av.attribute_id === attributeId
    );
    return found && found.value !== undefined && found.value !== "" ? found.value : "—";
  };

  const itemExportColumns = useMemo(
    () => [
      { label: "Item Name", key: "name" },
      { label: "Barcode", key: "barcode" },
      { label: "Pieces / Qty", value: (v) => (selectedProduct?.tracking === "Bulk" ? Number(v.quantity) || 1 : 1) },
      {
        label: "Stock Status",
        value: (v) =>
          v.is_stocked_in || v.warehouse_name
            ? "Stocked In"
            : v.is_sold || v.stock_status === "sold"
            ? "Sold"
            : "Not Stocked In",
      },
      {
        label: "Warehouse",
        value: (v) =>
          v.warehouse_name ||
          (Array.isArray(v.assigned_warehouses) && v.assigned_warehouses.length > 0
            ? v.assigned_warehouses.join(", ")
            : "Unassigned"),
      },
      { label: "Cost Price", value: (v) => Number(v.cost_price || 0).toFixed(2) },
      { label: "Selling Price", value: (v) => Number(v.selling_price || 0).toFixed(2) },
      { label: "Tax Rules", value: (v) => (v.taxes || []).map((t) => t.name).join(", ") },
      { label: "Status", value: (v) => (v.status === "active" ? "Active" : "Inactive") },
      ...extraInfoColumns.map((col) => ({
        label: col.label,
        value: (v) => getVariantAttributeValue(v, col.attributeId),
      })),
    ],
    [extraInfoColumns, selectedProduct]
  );

  const handleFetchAllVariantsForExport = async () => {
    if (!selectedProductId) return [];
    const firstRes = await productsApi.listVariants(Number(selectedProductId), {
      page: 1,
      page_size: 500,
      search: search.trim() || undefined,
      stock_status: stockFilter !== "all" ? stockFilter : undefined,
      warehouse_id: selectedWarehouseId ?? undefined,
    });
    return Array.isArray(firstRes?.items) ? firstRes.items : [];
  };

  const handleProductSelect = (newId) => {
    setSelectedProductId(newId);
    if (newId) {
      setSearchParams({ product_id: newId });
    } else {
      setSearchParams({});
    }
    setSearch("");
    setStockFilter("all");
    setPage(1);
  };

  const openEditVariant = (variant) => {
    setEditingVariant(variant);
    setEditVariantForm({
      name: variant.name || "",
      barcode: variant.barcode || "",
      cost_price: String(variant.cost_price ?? 0),
      selling_price: String(variant.selling_price ?? 0),
      quantity: String(variant.quantity ?? 1),
      warranty_start_date: variant.warranty_start_date || "",
      warranty_end_date: variant.warranty_end_date || "",
      status: variant.status || "active",
    });
    setEditVariantError("");
  };

  const handleEditVariant = async () => {
    if (!selectedProduct || !editingVariant) return;
    setIsEditVariantSubmitting(true);
    try {
      await updateVariant({
        productId: Number(selectedProduct.id),
        variantId: editingVariant.id,
        variantData: {
          sku: null,
          name: editVariantForm.name.trim() || null,
          barcode: editVariantForm.barcode.trim() || null,
          cost_price: Number(editVariantForm.cost_price) || 0,
          selling_price: Number(editVariantForm.selling_price) || 0,
          quantity:
            selectedProduct.tracking === "Bulk"
              ? Math.max(1, Number(editVariantForm.quantity) || 1)
              : 1,
          warranty_start_date: editVariantForm.warranty_start_date || null,
          warranty_end_date: editVariantForm.warranty_end_date || null,
          status: editVariantForm.status,
        },
      });
      refetchVariants();
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Item updated successfully!");
      setEditingVariant(null);
    } catch (err) {
      const msg = err?.response?.data?.detail || err?.message || "Failed to update item.";
      const errStr = typeof msg === "string" ? msg : JSON.stringify(msg);
      setEditVariantError(errStr);
      toast.error(errStr);
    } finally {
      setIsEditVariantSubmitting(false);
    }
  };

  const handleDeleteItem = async (variant) => {
    if (!selectedProduct) return;
    const ok = await confirm({
      title: "Delete Item",
      message: `Are you sure you want to delete "${variant.name || variant.barcode || "this item"}"?`,
      confirmText: "Yes, Delete Item",
      variant: "danger",
    });
    if (!ok) return;

    try {
      await deleteVariant({
        productId: Number(selectedProduct.id),
        variantId: Number(variant.id),
      });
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
                Min Stock: <strong className="text-slate-900">{selectedProduct.min}</strong>
              </span>
              <span className="text-slate-300">|</span>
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
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-800">Product Items</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Item variations — each with its own price, stock status and tax rules
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-56">
                <SearchBox
                  value={search}
                  onChange={(v) => {
                    setSearch(v);
                    setPage(1);
                  }}
                  placeholder="Search items across all columns..."
                />
              </div>
              <Select
                value={stockFilter}
                onChange={(v) => {
                  setStockFilter(v);
                  setPage(1);
                }}
                title="Filter by Stock Status"
                options={[
                  { value: "all", label: "All Items" },
                  { value: "stocked_in", label: "Stocked In" },
                  { value: "not_stocked_in", label: "Not Stocked In" },
                  { value: "sold", label: "Sold" },
                ]}
                className={`w-auto min-w-36 text-xs py-1 ${
                  stockFilter !== "all" ? "border-amber-400 bg-amber-50 text-amber-800" : ""
                }`}
              />

              {/* Column Visibility Filter */}
              <div className="relative" ref={colFilterRef}>
                <button
                  type="button"
                  onClick={() => setColFilterOpen((o) => !o)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                    colFilterOpen
                      ? "border-amber-400 bg-amber-50 text-amber-700"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                  title="Show / hide columns"
                >
                  <SlidersHorizontal size={13} />
                  Columns
                  {visibleColumns.size < ITEM_COLUMNS.length && (
                    <span className="ml-0.5 bg-amber-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                      {visibleColumns.size}
                    </span>
                  )}
                </button>

                {colFilterOpen && (
                  <div className="absolute right-0 mt-2.5 w-56 bg-white rounded-lg shadow-xl border border-slate-200 p-2.5 z-40 space-y-1 text-xs">
                    <div className="flex items-center justify-between px-1 py-0.5 border-b border-slate-100 mb-1">
                      <p className="font-semibold text-slate-700">Toggle Columns</p>
                      <span className="text-[10px] text-slate-400">
                        {visibleColumns.size}/{ITEM_COLUMNS.length} visible
                      </span>
                    </div>
                    <div className="max-h-60 overflow-y-auto space-y-0.5 pr-0.5">
                      {ITEM_COLUMNS.map((col) => {
                        const isVisible = visibleColumns.has(col.key);
                        return (
                          <label
                            key={col.key}
                            className="flex items-center gap-2 px-1.5 py-1 hover:bg-slate-50 rounded cursor-pointer select-none text-slate-700 transition-colors"
                          >
                            <input
                              type="checkbox"
                              checked={isVisible}
                              onChange={() => toggleColumn(col.key)}
                              className="rounded border-slate-300 text-amber-500 focus:ring-amber-400"
                            />
                            <span className="truncate">{col.label}</span>
                          </label>
                        );
                      })}
                    </div>
                    <div className="border-t border-slate-100 pt-1.5 mt-1 flex items-center justify-between px-1 text-[10px]">
                      <span className="text-slate-400 italic">Saved for session</span>
                      <button
                        type="button"
                        onClick={showAllColumns}
                        className="font-medium text-amber-600 hover:text-amber-700 transition-colors cursor-pointer"
                      >
                        Show all
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <ExportCSVButton
                filename={`product-${selectedProduct?.name?.toLowerCase().replace(/\s+/g, "-") || "items"}`}
                columns={itemExportColumns}
                data={items}
                getData={handleFetchAllVariantsForExport}
                label="Export CSV"
              />

              {canWrite && (
                <button
                  type="button"
                  onClick={() => setShowBatchUpdateModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-xs transition-colors cursor-pointer"
                  title="Batch update product items via CSV upload"
                >
                  <Upload size={15} className="text-slate-500" />
                  <span>Batch Update</span>
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  {visibleItemColumns.map((column) => (
                    <Th key={column.key}>{column.label}</Th>
                  ))}
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {isVariantsLoading || isVariantsFetching ? (
                  <tr>
                    <td
                      colSpan={visibleItemColumns.length + 1}
                      className="py-10 text-center text-xs text-slate-500"
                    >
                      Loading items...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <EmptyTable
                    cols={visibleItemColumns.length + 1}
                    message={
                      search.trim() || stockFilter !== "all"
                        ? "No items match the current search or filter."
                        : "No items found under this product."
                    }
                  />
                ) : (
                  items.map((v) => {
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
                        {visibleItemColumns.map((column) => {
                          if (column.key === "name") {
                            return (
                              <Td key={column.key}>
                                <span className="font-semibold text-slate-900 text-sm">
                                  {v.name || "—"}
                                </span>
                              </Td>
                            );
                          }
                          if (column.key === "barcode") {
                            return (
                              <Td key={column.key}>
                                {v.barcode ? (
                                  <span className="wms-mono text-xs text-slate-700 font-medium">
                                    {v.barcode}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 text-xs">—</span>
                                )}
                              </Td>
                            );
                          }
                          if (column.key === "quantity") {
                            return (
                              <Td key={column.key}>
                                {selectedProduct?.tracking === "Bulk" ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    {qtyVal} pcs
                                  </span>
                                ) : (
                                  <span className="text-xs font-mono text-slate-500">1 pc</span>
                                )}
                              </Td>
                            );
                          }
                          if (column.key === "stock_status") {
                            return (
                              <Td key={column.key}>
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
                            );
                          }
                          if (column.key === "warehouse") {
                            return (
                              <Td key={column.key}>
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
                            );
                          }
                          if (column.key === "cost_price") {
                            return (
                              <Td key={column.key}>
                                <span className="wms-mono">
                                  ৳{Number(v.cost_price || 0).toLocaleString()}
                                </span>
                              </Td>
                            );
                          }
                          if (column.key === "selling_price") {
                            return (
                              <Td key={column.key}>
                                <span className="wms-mono">
                                  ৳{Number(v.selling_price || 0).toLocaleString()}
                                </span>
                              </Td>
                            );
                          }
                          if (column.key === "tax_rules") {
                            return (
                              <Td key={column.key}>
                                {v.taxes && v.taxes.length > 0 ? (
                                  <div className="flex flex-wrap gap-1">
                                    {v.taxes.map((t) => (
                                      <span
                                        key={t.id}
                                        className="inline-flex items-center text-xs bg-amber-50 text-amber-700 border border-amber-200 rounded px-1.5 py-0.5"
                                      >
                                        {t.name}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-slate-400 text-xs">—</span>
                                )}
                              </Td>
                            );
                          }
                          if (column.key === "status") {
                            return (
                              <Td key={column.key}>
                                <StatusPill
                                  status={v.status === "active" ? "Active" : "Inactive"}
                                />
                              </Td>
                            );
                          }
                          if (column.type === "attribute") {
                            return (
                              <Td key={column.key}>
                                <span className="text-sm text-slate-700">
                                  {getVariantAttributeValue(v, column.attributeId)}
                                </span>
                              </Td>
                            );
                          }
                          return null;
                        })}

                        <Td className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewingVariant(v)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded transition-colors cursor-pointer"
                            >
                              <Eye size={12} />
                              View
                            </button>
                            {canWrite && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditVariant(v)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 rounded transition-colors cursor-pointer"
                                >
                                  <Edit2 size={12} />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteItem(v)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 px-2.5 py-1.5 rounded transition-colors cursor-pointer"
                                >
                                  <Trash2 size={12} />
                                  Delete
                                </button>
                              </>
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

          <div className="p-3 border-t border-slate-100">
            <Pagination
              page={page}
              totalPages={totalPages}
              total={totalItems}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(s) => {
                setPageSize(s);
                setPage(1);
              }}
              itemName="items"
            />
          </div>
        </Card>
      )}

      {showBatchUpdateModal && selectedProduct && (
        <BatchUpdateVariantsModal
          isOpen={showBatchUpdateModal}
          onClose={() => {
            setShowBatchUpdateModal(false);
            refetchVariants();
            queryClient.invalidateQueries({ queryKey: ["products"] });
          }}
          selectedProduct={selectedProduct}
          onSuccess={() => {
            refetchVariants();
            queryClient.invalidateQueries({ queryKey: ["products"] });
          }}
        />
      )}

      {viewingVariant && (
        <ItemDetailsModal
          isOpen={Boolean(viewingVariant)}
          onClose={() => setViewingVariant(null)}
          variant={viewingVariant}
          product={selectedProduct}
          productTypes={productTypes}
          canWrite={canWrite}
          onEdit={openEditVariant}
        />
      )}

      {editingVariant && (
        <Modal
          title="Edit Item"
          onClose={() => setEditingVariant(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setEditingVariant(null)}
                className="text-sm text-slate-500 hover:text-slate-700 px-3.5 py-2"
                disabled={isEditVariantSubmitting}
              >
                Cancel
              </button>
              <PrimaryButton onClick={handleEditVariant} disabled={isEditVariantSubmitting}>
                {isEditVariantSubmitting ? "Saving..." : "Save Changes"}
              </PrimaryButton>
            </>
          }
        >
          {editVariantError && (
            <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-xs text-red-600 font-medium rounded">
              {editVariantError}
            </div>
          )}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Name / Serial Number">
                <TextInput
                  value={editVariantForm.name}
                  onChange={(v) => setEditVariantForm({ ...editVariantForm, name: v })}
                />
              </Field>
              <Field label="Barcode">
                <TextInput
                  value={editVariantForm.barcode}
                  onChange={(v) => setEditVariantForm({ ...editVariantForm, barcode: v })}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Cost Price (৳)">
                <TextInput
                  type="number"
                  value={editVariantForm.cost_price}
                  onChange={(v) => setEditVariantForm({ ...editVariantForm, cost_price: v })}
                />
              </Field>
              <Field label="Selling Price (৳)">
                <TextInput
                  type="number"
                  value={editVariantForm.selling_price}
                  onChange={(v) => setEditVariantForm({ ...editVariantForm, selling_price: v })}
                />
              </Field>
            </div>
            {selectedProduct?.tracking === "Bulk" && (
              <Field label="Pieces / Quantity">
                <TextInput
                  type="number"
                  min="1"
                  value={editVariantForm.quantity}
                  onChange={(v) => setEditVariantForm({ ...editVariantForm, quantity: v })}
                />
              </Field>
            )}
            <Field label="Status">
              <Select
                value={editVariantForm.status}
                onChange={(v) => setEditVariantForm({ ...editVariantForm, status: v })}
                options={[
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
              />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  );
}
