import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Check,
  Info,
  ScanLine,
  AlertCircle,
  Clock,
  Package,
} from "lucide-react";
import {
  Card,
  Select,
  PrimaryButton,
  GhostButton,
  TextInput,
  Badge,
  Modal,
  FileUploadField,
  Th,
  Td,
  useToast,
} from "../../../components/ui/index.js";
import { Field } from "../../../components/ui/Field.jsx";
import { useWarehouseFilter } from "../../../app/context/WarehouseFilterContext.jsx";
import { useStockIn } from "../hooks/useStockIn.js";
import { stockInApi } from "../api/stockInApi.js";
import { projectsApi } from "../../projects/api/projectsApi.js";

function SupplierDetailModal({ isOpen, onClose, supplierId, suppliers }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !supplierId) {
      setDetail(null);
      return;
    }
    const local = suppliers.find((s) => String(s.id) === String(supplierId));
    if (local) {
      setDetail(local);
      return;
    }
    setLoading(true);
    stockInApi
      .getSupplierDetail(supplierId)
      .then(setDetail)
      .catch(() => setDetail(null))
      .finally(() => setLoading(false));
  }, [isOpen, supplierId, suppliers]);

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Supplier Details"
      size="sm"
      footer={<GhostButton onClick={onClose}>Close</GhostButton>}
    >
      {loading ? (
        <p className="text-sm text-slate-400 text-center py-4">Loading...</p>
      ) : !detail ? (
        <p className="text-sm text-slate-400 text-center py-4">No details found.</p>
      ) : (
        <div className="space-y-3">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Supplier</p>
            <p className="text-sm font-semibold text-slate-800">{detail.name}</p>
            {detail.supplier_code && (
              <p className="text-xs text-slate-400 font-mono">{detail.supplier_code}</p>
            )}
          </div>
          {detail.phone && (
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Phone</p>
              <p className="text-sm text-slate-700">{detail.phone}</p>
            </div>
          )}
          {detail.email && (
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Email</p>
              <p className="text-sm text-slate-700">{detail.email}</p>
            </div>
          )}
          {detail.address && (
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Address</p>
              <p className="text-sm text-slate-600">{detail.address}</p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export function NewStockInPage() {
  const navigate = useNavigate();
  const { selectedWarehouseId } = useWarehouseFilter();
  const { warehouses, suppliers, createStockIn, isCreating } = useStockIn({});
  const { showToast } = useToast();

  const [warehouseId, setWarehouseId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [projects, setProjects] = useState([]);
  const [referenceNumber, setReferenceNumber] = useState("");
  const [glCode, setGlCode] = useState("");
  const [lcNumber, setLcNumber] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [note, setNote] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [showSupplierDetail, setShowSupplierDetail] = useState(false);

  const [scanInput, setScanInput] = useState("");
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState("");
  const scanInputRef = useRef(null);

  // Mandatory quantity prompt when scanning a Bulk item
  const [pendingBulkItem, setPendingBulkItem] = useState(null);
  const [pendingBulkQty, setPendingBulkQty] = useState("");
  const bulkQtyInputRef = useRef(null);

  const [items, setItems] = useState([]);

  useEffect(() => {
    projectsApi
      .listProjects()
      .then((res) => setProjects(res?.items || []))
      .catch((err) => console.error("Failed to load projects", err));
  }, []);

  useEffect(() => {
    if (warehouses && warehouses.length > 0) {
      const match = warehouses.find((w) => String(w.id) === String(selectedWarehouseId));
      if (match) {
        setWarehouseId(String(match.id));
      } else if (!warehouseId || !warehouses.some((w) => String(w.id) === String(warehouseId))) {
        setWarehouseId(String(warehouses[0].id));
      }
    }
  }, [warehouses, selectedWarehouseId]);

  const handleScanBarcode = async () => {
    const code = scanInput.trim();
    if (!code) {
      scanInputRef.current?.focus();
      return;
    }

    const isDuplicate = items.some(
      (it) => (it.barcode || "").trim().toLowerCase() === code.toLowerCase()
    );
    if (isDuplicate) {
      const msg = `Barcode "${code}" is already added in the list below.`;
      setScanError(msg);
      showToast({ title: "Duplicate Barcode", message: msg, type: "error" });
      return;
    }

    setScanLoading(true);
    setScanError("");

    try {
      const res = await stockInApi.barcodeLookup(code);
      if (res.is_error || res.type === "already_in_stock") {
        const errorText =
          res.error ||
          `Barcode "${code}" is already in stock in warehouse "${res.warehouse_name || "Unknown"}".`;
        setScanError(errorText);
        showToast({ title: "Duplicate / Already in Stock", message: errorText, type: "error" });
        return;
      }

      const trackingType = res.tracking_type || "bulk";
      const newItem = {
        id: Date.now() + Math.random(),
        barcode: res.barcode || code,
        product_id: res.product_id,
        product_name: res.product_name,
        product_code: res.product_code,
        variant_id: res.variant_id,
        variant_sku: res.variant_sku,
        variant_name: res.variant_name,
        tracking_type: trackingType,
        quantity: 1,
        cost_price: res.cost_price ?? 0,
      };

      if (trackingType === "bulk") {
        setPendingBulkItem(newItem);
        setPendingBulkQty("");
        setScanInput("");
        setTimeout(() => bulkQtyInputRef.current?.focus(), 50);
        return;
      }

      setItems((prev) => [...prev, newItem]);
      setScanInput("");
      scanInputRef.current?.focus();
      showToast({
        title: "Product Added",
        message: `${res.product_code ? `[${res.product_code}] ` : ""}${res.product_name} added to list.`,
        type: "success",
      });
    } catch (err) {
      const detail =
        err?.response?.data?.detail ||
        "No product found with this barcode. Please verify the barcode or SKU.";
      setScanError(detail);
      showToast({ title: "Lookup Failed", message: detail, type: "error" });
    } finally {
      setScanLoading(false);
    }
  };

  const handleConfirmBulkItem = () => {
    if (!pendingBulkItem) return;
    const qty = Number(pendingBulkQty);
    if (!pendingBulkQty || isNaN(qty) || qty <= 0) {
      showToast({
        title: "Quantity Required",
        message: `Please enter a valid quantity (> 0) for bulk product "${pendingBulkItem.product_name}".`,
        type: "error",
      });
      bulkQtyInputRef.current?.focus();
      return;
    }
    setItems((prev) => [...prev, { ...pendingBulkItem, quantity: qty }]);
    showToast({
      title: "Bulk Product Added",
      message: `${pendingBulkItem.product_code ? `[${pendingBulkItem.product_code}] ` : ""}${pendingBulkItem.product_name} (${qty} units) added.`,
      type: "success",
    });
    setPendingBulkItem(null);
    setPendingBulkQty("");
    setTimeout(() => scanInputRef.current?.focus(), 50);
  };

  const handleRemoveItem = (id) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleQuantityChange = (id, val) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, quantity: val } : it))
    );
  };

  const handleCostPriceChange = (id, val) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, cost_price: val } : it))
    );
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!warehouseId) {
      showToast({ title: "Validation Error", message: "Destination warehouse is required", type: "error" });
      return;
    }
    if (items.length === 0) {
      showToast({ title: "No Items Added", message: "Please scan and add at least one product.", type: "error" });
      scanInputRef.current?.focus();
      return;
    }

    const formattedItems = [];
    for (const item of items) {
      if (item.tracking_type === "bulk") {
        const qty = Number(item.quantity);
        if (isNaN(qty) || qty <= 0) {
          showToast({
            title: "Quantity Required",
            message: `Please enter a valid quantity for bulk product "${item.product_name}"`,
            type: "error",
          });
          return;
        }
      }
      const bCode = (item.barcode || "").trim();
      formattedItems.push({
        product_id: Number(item.product_id),
        variant_id: item.variant_id ? Number(item.variant_id) : undefined,
        quantity: item.tracking_type === "serialized" ? 1 : Math.max(1, Number(item.quantity) || 1),
        cost_price:
          item.cost_price !== "" && item.cost_price !== undefined && item.cost_price !== null
            ? Math.max(0, Number(item.cost_price) || 0)
            : undefined,
        serial_numbers: item.tracking_type === "serialized" && bCode ? [bCode] : undefined,
      });
    }

    try {
      await createStockIn({
        warehouse_id: Number(warehouseId),
        supplier_id: supplierId ? Number(supplierId) : undefined,
        project_id: projectId ? Number(projectId) : undefined,
        reference_number: referenceNumber.trim() || undefined,
        gl_code: glCode.trim() || undefined,
        lc_number: lcNumber.trim() || undefined,
        batch_number: batchNumber.trim() || undefined,
        note: note.trim() || undefined,
        attachment_url: attachmentUrl || undefined,
        items: formattedItems,
      });
      showToast({
        title: "Submitted for Approval",
        message: "Stock In request submitted successfully and is pending approval.",
        type: "success",
      });
      navigate("/stock-in");
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.message || "Failed to submit stock in";
      showToast({
        title: "Error",
        message: typeof detail === "string" ? detail : JSON.stringify(detail),
        type: "error",
      });
    }
  };

  return (
    <div className="space-y-3">
      {/* Top Page Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/stock-in")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer shadow-xs"
          >
            <ArrowLeft size={14} />
            Back to Stock In
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <GhostButton type="button" onClick={() => navigate("/stock-in")} disabled={isCreating}>
            Cancel
          </GhostButton>
          <PrimaryButton onClick={handleSubmit} disabled={isCreating || !warehouseId || items.length === 0}>
            {isCreating ? "Submitting..." : "Submit for Approval"}
          </PrimaryButton>
        </div>
      </div>

      {/* Card 1: Compact Structured Receipt & Accounting Details */}
      <Card>
        <div className="p-3.5 space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Receipt &amp; Accounting Details
            </h3>
          </div>

          {/* Row 1: Primary Receipt Info (4 balanced columns) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <Field label="Destination Warehouse *">
              <Select
                value={warehouseId}
                onChange={setWarehouseId}
                options={warehouses.map((w) => ({
                  label: `${w.name} (${w.code || "WH"})`,
                  value: String(w.id),
                }))}
                placeholder="Select Warehouse"
              />
            </Field>

            <Field label="Supplier (Optional)">
              <div className="flex items-center gap-1.5">
                <div className="flex-1 min-w-0">
                  <Select
                    value={supplierId}
                    onChange={setSupplierId}
                    options={[
                      { label: "— No Supplier —", value: "" },
                      ...suppliers.map((s) => ({
                        label: s.name,
                        value: String(s.id),
                      })),
                    ]}
                  />
                </div>
                {supplierId && (
                  <button
                    type="button"
                    title="View supplier details"
                    onClick={() => setShowSupplierDetail(true)}
                    className="flex-shrink-0 w-9 h-9 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-100 border border-blue-200"
                  >
                    <Info size={15} />
                  </button>
                )}
              </div>
            </Field>

            <Field label="Project Allocation (Optional)">
              <Select
                value={projectId}
                onChange={setProjectId}
                options={[
                  { label: "— General Stock (No Project) —", value: "" },
                  ...projects.map((p) => ({
                    label: `${p.name} (${p.code || "PRJ"})`,
                    value: String(p.id),
                  })),
                ]}
              />
            </Field>

            <Field label="Reference # (PO / Chalan)">
              <TextInput
                value={referenceNumber}
                onChange={setReferenceNumber}
                placeholder="PO-2026-001"
              />
            </Field>
          </div>

          {/* Row 2: Accounting Codes, Notes & Attachment (12-column balanced row) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
            <Field label="GL Code" className="lg:col-span-2">
              <TextInput
                value={glCode}
                onChange={setGlCode}
                placeholder="GL-10045"
              />
            </Field>

            <Field label="LC Number" className="lg:col-span-2">
              <TextInput
                value={lcNumber}
                onChange={setLcNumber}
                placeholder="LC-2026-889"
              />
            </Field>

            <Field label="Batch Number" className="lg:col-span-2">
              <TextInput
                value={batchNumber}
                onChange={setBatchNumber}
                placeholder="BATCH-01"
              />
            </Field>

            <Field label="Notes / Remarks" className="lg:col-span-3">
              <TextInput
                value={note}
                onChange={setNote}
                placeholder="Loading dock, remarks..."
              />
            </Field>

            <Field label="Attachment (Chalan / PO / Photo)" className="lg:col-span-3">
              <FileUploadField
                compact
                label=""
                helperText=""
                value={attachmentUrl}
                onChange={setAttachmentUrl}
                folder="stock-in"
              />
            </Field>
          </div>
        </div>
      </Card>

      {/* Card 2: Lower Part — Barcode Scan + Product List */}
      <Card>
        <div className="p-5 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <Package size={18} className="text-blue-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Items to Stock In
                  <span className="ml-2 px-2 py-0.5 rounded-full text-xs bg-blue-50 text-blue-700 border border-blue-200 font-bold">
                    {items.length} added
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Scan barcode or enter SKU below to add products to the list
                </p>
              </div>
            </div>
          </div>

          {/* Scan Option */}
          <div className="w-full lg:w-1/2 bg-slate-50/80 p-3 rounded-xl border border-slate-200 space-y-2">
            <label className="text-xs font-semibold text-slate-700 block">
              Scan / Enter Barcode or SKU
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <ScanLine size={16} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  ref={scanInputRef}
                  type="text"
                  value={scanInput}
                  onChange={(e) => {
                    setScanInput(e.target.value);
                    if (scanError) setScanError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleScanBarcode();
                    }
                  }}
                  placeholder="Scan barcode with scanner or type SKU / code and press Enter..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-mono"
                  autoFocus
                />
              </div>
              <button
                type="button"
                onClick={handleScanBarcode}
                disabled={scanLoading || !scanInput.trim()}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-lg transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer"
              >
                <ScanLine size={14} />
                {scanLoading ? "Scanning..." : "Scan & Add"}
              </button>
            </div>
            {scanError && (
              <div className="flex items-center gap-1.5 text-xs text-rose-700 bg-rose-50 p-2 rounded border border-rose-200 font-medium">
                <AlertCircle size={14} className="shrink-0" />
                <span>{scanError}</span>
              </div>
            )}

            {/* Mandatory Bulk Quantity Prompt */}
            {pendingBulkItem && (
              <div className="p-3.5 rounded-lg border-2 border-blue-400 bg-blue-50/90 flex items-center justify-between gap-3 flex-wrap shadow-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Package size={18} className="text-blue-600 shrink-0" />
                  <div className="text-xs">
                    <div className="font-bold text-blue-950 flex items-center gap-1.5 flex-wrap">
                      <span>Bulk Product Scanned — Enter Quantity:</span>
                      {pendingBulkItem.product_code && (
                        <span className="font-mono px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                          {pendingBulkItem.product_code}
                        </span>
                      )}
                      <span>{pendingBulkItem.product_name}</span>
                    </div>
                    <span className="text-blue-700 font-mono text-[11px]">
                      {pendingBulkItem.variant_name || pendingBulkItem.variant_sku || "Standard"} • Barcode: {pendingBulkItem.barcode}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <label className="text-xs font-bold text-blue-900">Qty *:</label>
                  <input
                    ref={bulkQtyInputRef}
                    type="number"
                    min="1"
                    value={pendingBulkQty}
                    onChange={(e) => setPendingBulkQty(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleConfirmBulkItem();
                      }
                    }}
                    placeholder="Enter qty..."
                    className="w-28 px-2.5 py-1.5 text-sm font-bold text-slate-900 bg-white border-2 border-blue-400 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={handleConfirmBulkItem}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors cursor-pointer"
                  >
                    Confirm &amp; Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingBulkItem(null);
                      setPendingBulkQty("");
                      scanInputRef.current?.focus();
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Product Details Table */}
          {items.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40">
              <ScanLine size={32} className="mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-600">No items scanned yet</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Use the barcode scanner input above to add products to your Stock In table.
              </p>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr>
                      <Th className="w-12">#</Th>
                      <Th className="w-28">Product Code</Th>
                      <Th>Product Name</Th>
                      <Th>Tracking</Th>
                      <Th>Item / Variant</Th>
                      <Th>Barcode / Serial</Th>
                      <Th className="text-right w-32">Quantity</Th>
                      <Th className="text-right w-36">Buy Value</Th>
                      <Th className="text-right w-28">Action</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <Td mono className="text-xs text-slate-400">
                          {idx + 1}
                        </Td>
                        <Td>
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 inline-block">
                            {item.product_code || "—"}
                          </span>
                        </Td>
                        <Td>
                          <span className="font-semibold text-slate-900 text-sm">
                            {item.product_name}
                          </span>
                        </Td>
                        <Td>
                          <Badge color={item.tracking_type === "serialized" ? "blue" : "emerald"}>
                            {item.tracking_type === "serialized" ? "Serialized" : "Bulk"}
                          </Badge>
                        </Td>
                        <Td className="text-xs text-slate-700">
                          <div className="font-medium">{item.variant_name || "Standard"}</div>
                          {item.variant_sku && (
                            <div className="text-[11px] font-mono text-slate-400">SKU: {item.variant_sku}</div>
                          )}
                        </Td>
                        <Td mono className="text-xs text-slate-700">
                          {item.barcode || "—"}
                        </Td>
                        <Td className="text-right">
                          {item.tracking_type === "bulk" ? (
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => handleQuantityChange(item.id, e.target.value)}
                              className="w-20 px-2 py-1 text-right text-sm font-bold text-slate-900 bg-white border border-slate-300 rounded font-mono focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            />
                          ) : (
                            <span className="font-mono font-bold text-xs text-blue-700 bg-blue-50 border border-blue-200 px-2 py-1 rounded">
                              1 unit
                            </span>
                          )}
                        </Td>
                        <Td className="text-right">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.cost_price ?? ""}
                            onChange={(e) => handleCostPriceChange(item.id, e.target.value)}
                            placeholder="0.00"
                            className="w-28 px-2 py-1 text-right text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded font-mono focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                          />
                        </Td>
                        <Td className="text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                            title="Remove item"
                          >
                            <Trash2 size={12} />
                            Remove
                          </button>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200 text-xs font-bold text-slate-700">
                    <tr>
                      <td colSpan={6} className="py-2.5 px-4">
                        Total Products: {items.length}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-emerald-700">
                        {items.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0)} units
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-900">
                        {items
                          .reduce(
                            (acc, it) => acc + (Number(it.cost_price) || 0) * (Number(it.quantity) || 1),
                            0
                          )
                          .toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </div>
      </Card>

      <SupplierDetailModal
        isOpen={showSupplierDetail}
        onClose={() => setShowSupplierDetail(false)}
        supplierId={supplierId}
        suppliers={suppliers}
      />
    </div>
  );
}
