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
  UserCheck,
  FolderKanban,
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
import { useStockOut } from "../hooks/useStockOut.js";
import { stockOutApi } from "../api/stockOutApi.js";

function CustomerDetailModal({ isOpen, onClose, customerId, customers }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !customerId) {
      setDetail(null);
      return;
    }
    const local = customers.find((c) => String(c.id) === String(customerId));
    if (local) {
      setDetail(local);
      return;
    }
    setLoading(true);
    stockOutApi
      .getCustomerDetail(customerId)
      .then(setDetail)
      .catch(() => setDetail(null))
      .finally(() => setLoading(false));
  }, [isOpen, customerId, customers]);

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Customer Details"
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
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Customer</p>
            <p className="text-sm font-semibold text-slate-800">{detail.name}</p>
          </div>
          {detail.phone && detail.phone !== "—" && (
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Phone</p>
              <p className="text-sm text-slate-700">{detail.phone}</p>
            </div>
          )}
          {detail.email && detail.email !== "—" && (
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Email</p>
              <p className="text-sm text-slate-700">{detail.email}</p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export function NewStockOutPage() {
  const navigate = useNavigate();
  const { selectedWarehouseId } = useWarehouseFilter();
  const { warehouses, customers, projects = [], createStockOut, isCreating } = useStockOut({});
  const { showToast } = useToast();

  const [warehouseId, setWarehouseId] = useState("");
  const [destinationType, setDestinationType] = useState("customer"); // "customer" | "project"
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerInputMode, setCustomerInputMode] = useState("select");
  const [projectId, setProjectId] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [glCode, setGlCode] = useState("");
  const [lcNumber, setLcNumber] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [note, setNote] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [showCustomerDetail, setShowCustomerDetail] = useState(false);

  const [scanInput, setScanInput] = useState("");
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState("");
  const scanInputRef = useRef(null);

  const [items, setItems] = useState([]);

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

  const handleWarehouseChange = async (newWhId) => {
    setWarehouseId(newWhId);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.barcode) {
        try {
          const res = await stockOutApi.barcodeLookup(it.barcode, newWhId);
          setItems((prev) =>
            prev.map((row) =>
              row.id === it.id
                ? {
                    ...row,
                    available_stock: res.is_error ? 0 : res.available_stock ?? 0,
                    lookup_error: res.is_error ? res.error || "Not in selected warehouse." : null,
                  }
                : row
            )
          );
        } catch {
          setItems((prev) =>
            prev.map((row) =>
              row.id === it.id
                ? { ...row, available_stock: 0, lookup_error: "Not in stock in selected warehouse." }
                : row
            )
          );
        }
      }
    }
  };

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
      const msg = `Barcode "${code}" is already added in the dispatch list.`;
      setScanError(msg);
      showToast({ title: "Duplicate Barcode", message: msg, type: "error" });
      return;
    }

    setScanLoading(true);
    setScanError("");

    try {
      const res = await stockOutApi.barcodeLookup(code, warehouseId);
      if (res.is_error || res.type === "wrong_warehouse" || res.type === "not_in_stock") {
        const errorText = res.error || "Item is not available in selected warehouse.";
        setScanError(errorText);
        showToast({ title: "Stock Out Unavailable", message: errorText, type: "error" });
        return;
      }

      const avail = res.available_stock !== undefined ? res.available_stock : 0;
      const newItem = {
        id: Date.now() + Math.random(),
        barcode: res.barcode || code,
        serial_number: res.serial_number || null,
        product_id: res.product_id,
        product_name: res.product_name,
        product_code: res.product_code,
        variant_id: res.variant_id,
        variant_sku: res.variant_sku,
        variant_name: res.variant_name,
        tracking_type: res.tracking_type || "bulk",
        allocated_project_id: res.allocated_project_id || null,
        allocated_project_name: res.allocated_project_name || null,
        allocated_project_code: res.allocated_project_code || null,
        available_stock: avail,
        quantity: 1,
        lookup_error: avail <= 0 ? "0 stock available in this warehouse." : null,
      };

      setItems((prev) => [...prev, newItem]);
      setScanInput("");
      scanInputRef.current?.focus();
      showToast({
        title: "Product Added",
        message: `${res.product_code ? `[${res.product_code}] ` : ""}${res.product_name} — Available: ${avail} units.`,
        type: avail > 0 ? "success" : "warning",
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

  const handleRemoveItem = (id) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleQuantityChange = (id, val) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, quantity: val } : it))
    );
  };

  const hasInvalidStock = items.some((item) => {
    if (item.lookup_error) return true;
    const avail = item.available_stock ?? 0;
    if (avail <= 0) return true;
    if (item.tracking_type === "bulk" && Number(item.quantity) > avail) return true;
    return false;
  });

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!warehouseId) {
      showToast({ title: "Validation Error", message: "Source warehouse is required", type: "error" });
      return;
    }
    if (destinationType === "project" && !projectId) {
      showToast({ title: "Validation Error", message: "Please select a target project", type: "error" });
      return;
    }
    if (items.length === 0) {
      showToast({ title: "No Items Added", message: "Please scan and add at least one product.", type: "error" });
      scanInputRef.current?.focus();
      return;
    }

    const formattedItems = [];
    for (const item of items) {
      const avail = item.available_stock ?? 0;
      if (avail <= 0) {
        showToast({
          title: "Out of Stock",
          message: `Product "${item.product_name}" has 0 available stock in selected warehouse.`,
          type: "error",
        });
        return;
      }
      if (item.tracking_type === "bulk") {
        const qty = Number(item.quantity);
        if (isNaN(qty) || qty <= 0) {
          showToast({
            title: "Quantity Required",
            message: `Enter a valid quantity for "${item.product_name}"`,
            type: "error",
          });
          return;
        }
        if (qty > avail) {
          showToast({
            title: "Insufficient Stock",
            message: `Cannot dispatch ${qty} units of "${item.product_name}". Only ${avail} available.`,
            type: "error",
          });
          return;
        }
      }
      formattedItems.push({
        product_id: Number(item.product_id),
        variant_id: item.variant_id ? Number(item.variant_id) : undefined,
        quantity: item.tracking_type === "serialized" ? 1 : Math.max(1, Number(item.quantity) || 1),
        serial_numbers:
          item.tracking_type === "serialized" && item.serial_number
            ? [item.serial_number]
            : undefined,
      });
    }

    try {
      const payload = {
        warehouse_id: Number(warehouseId),
        reference_number: referenceNumber.trim() || undefined,
        gl_code: glCode.trim() || undefined,
        lc_number: lcNumber.trim() || undefined,
        batch_number: batchNumber.trim() || undefined,
        note: note.trim() || undefined,
        attachment_url: attachmentUrl || undefined,
        items: formattedItems,
      };

      if (destinationType === "project") {
        payload.project_id = Number(projectId);
      } else {
        if (customerId) payload.customer_id = Number(customerId);
        if (customerName.trim()) payload.customer_name = customerName.trim();
      }

      await createStockOut(payload);
      showToast({
        title: "Submitted for Approval",
        message: "Stock Out request submitted successfully and is pending approval.",
        type: "success",
      });
      navigate("/stock-out");
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.message || "Failed to submit stock out";
      showToast({
        title: "Error",
        message: typeof detail === "string" ? detail : JSON.stringify(detail),
        type: "error",
      });
    }
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* Top Page Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/stock-out")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer shadow-xs"
          >
            <ArrowLeft size={14} />
            Back to Stock Out
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-900">New Stock Out Request</h1>
            <p className="text-xs text-slate-500">Dispatch stock to customer or project and submit for approval</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <GhostButton type="button" onClick={() => navigate("/stock-out")} disabled={isCreating}>
            Cancel
          </GhostButton>
          <PrimaryButton
            onClick={handleSubmit}
            disabled={isCreating || !warehouseId || items.length === 0 || hasInvalidStock}
          >
            {isCreating ? "Submitting..." : "Submit for Approval"}
          </PrimaryButton>
        </div>
      </div>

      {/* Approval Notice */}
      <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
        <Clock size={14} className="flex-shrink-0 text-amber-600" />
        <span>This request will be sent to the approval queue. Stock will be deducted once approved.</span>
      </div>

      {/* Card 1: 1st Line Necessary Info & 2nd Line Note + Attachment */}
      <Card>
        <div className="p-5 space-y-5">
          {/* 1st Line: Necessary Info (including GL Code, LC Number, Batch Number) */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Dispatch &amp; Accounting Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Field label="Source Warehouse *">
                <Select
                  value={warehouseId}
                  onChange={handleWarehouseChange}
                  options={warehouses.map((w) => ({
                    label: `${w.name} (${w.code || "WH"})`,
                    value: String(w.id),
                  }))}
                  placeholder="Select Warehouse"
                />
              </Field>

              {/* Dispatch Destination: Customer vs Project */}
              <div className="lg:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Dispatch Destination *
                  </label>
                  <div className="inline-flex p-0.5 bg-slate-200/80 rounded-lg text-[11px] font-medium">
                    <button
                      type="button"
                      onClick={() => {
                        setDestinationType("customer");
                        setProjectId("");
                      }}
                      className={`px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer ${
                        destinationType === "customer"
                          ? "bg-white text-blue-600 shadow-xs font-semibold"
                          : "text-slate-600"
                      }`}
                    >
                      <UserCheck size={11} /> Customer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDestinationType("project");
                        setCustomerId("");
                        setCustomerName("");
                      }}
                      className={`px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer ${
                        destinationType === "project"
                          ? "bg-white text-indigo-600 shadow-xs font-semibold"
                          : "text-slate-600"
                      }`}
                    >
                      <FolderKanban size={11} /> Project
                    </button>
                  </div>
                </div>

                {destinationType === "customer" ? (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <div className="flex-1 min-w-0">
                        {customerInputMode === "select" ? (
                          <Select
                            value={customerId}
                            onChange={setCustomerId}
                            options={[
                              { label: "— Walk-in / Optional Customer —", value: "" },
                              ...customers.map((c) => ({
                                label: c.name,
                                value: String(c.id),
                              })),
                            ]}
                          />
                        ) : (
                          <TextInput
                            value={customerName}
                            onChange={setCustomerName}
                            placeholder="Type customer name..."
                          />
                        )}
                      </div>
                      {customerInputMode === "select" && customerId && (
                        <button
                          type="button"
                          onClick={() => setShowCustomerDetail(true)}
                          className="w-9 h-9 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-200"
                        >
                          <Info size={15} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (customerInputMode === "select") {
                            setCustomerInputMode("manual");
                            setCustomerId("");
                          } else {
                            setCustomerInputMode("select");
                            setCustomerName("");
                          }
                        }}
                        className="text-[11px] text-blue-600 hover:underline font-medium shrink-0 cursor-pointer"
                      >
                        {customerInputMode === "select" ? "Manual" : "Select"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <Select
                    value={projectId}
                    onChange={setProjectId}
                    options={projects.map((p) => ({
                      label: `${p.name}${p.code ? ` (${p.code})` : ""}`,
                      value: String(p.id),
                    }))}
                    placeholder="Select Target Project"
                  />
                )}
              </div>

              <Field label="Reference # (DO / Invoice)">
                <TextInput
                  value={referenceNumber}
                  onChange={setReferenceNumber}
                  placeholder="INV-2026-001"
                />
              </Field>

              <Field label="GL Code">
                <TextInput
                  value={glCode}
                  onChange={setGlCode}
                  placeholder="e.g. GL-20012"
                />
              </Field>

              <Field label="LC Number">
                <TextInput
                  value={lcNumber}
                  onChange={setLcNumber}
                  placeholder="e.g. LC-2026-889"
                />
              </Field>

              <Field label="Batch Number">
                <TextInput
                  value={batchNumber}
                  onChange={setBatchNumber}
                  placeholder="e.g. BATCH-01"
                />
              </Field>
            </div>
          </div>

          {/* 2nd Line: Note and Attachment */}
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Notes / Remarks">
              <TextInput
                value={note}
                onChange={setNote}
                placeholder="Dispatched via courier, gate pass notes..."
              />
            </Field>

            <Field label="Attachment (Delivery Order / Gate Pass / Photo) — Optional">
              <FileUploadField
                value={attachmentUrl}
                onChange={setAttachmentUrl}
                folder="stock-out"
                helperText="PDF, PNG, JPG up to 25 MB"
              />
            </Field>
          </div>
        </div>
      </Card>

      {/* Card 2: Lower Part — Blue Add Item Button + Barcode Scan + Product List */}
      <Card>
        <div className="p-5 space-y-4">
          {/* Header with Blue Add Item Button */}
          <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <Package size={18} className="text-blue-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Items to Dispatch
                  <span className="ml-2 px-2 py-0.5 rounded-full text-xs bg-blue-50 text-blue-700 border border-blue-200 font-bold">
                    {items.length} added
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Click Add Item or scan barcode below to add products to the dispatch list
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (scanInput.trim()) {
                  handleScanBarcode();
                } else {
                  scanInputRef.current?.focus();
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-colors cursor-pointer"
            >
              <Plus size={15} />
              Add Item
            </button>
          </div>

          {/* Scan Option */}
          <div className="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200 space-y-2">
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
          </div>

          {/* Product Details Table */}
          {items.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40">
              <ScanLine size={32} className="mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-600">No items scanned yet</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Use the barcode scanner input above to add products to your Stock Out table.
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
                      <Th className="text-right">Available</Th>
                      <Th className="text-right w-32">Dispatch Qty</Th>
                      <Th className="text-right w-28">Action</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => {
                      const isCrossProject = Boolean(
                        item.allocated_project_id &&
                          (destinationType === "customer" ||
                            (destinationType === "project" &&
                              projectId &&
                              String(item.allocated_project_id) !== String(projectId)))
                      );
                      const avail = item.available_stock ?? 0;

                      return (
                        <tr
                          key={item.id}
                          className={
                            isCrossProject
                              ? "bg-rose-50/50 hover:bg-rose-50/80"
                              : avail <= 0
                              ? "bg-rose-50/30"
                              : "hover:bg-slate-50/70"
                          }
                        >
                          <Td mono className="text-xs text-slate-400">
                            {idx + 1}
                          </Td>
                          <Td>
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 inline-block">
                              {item.product_code || "—"}
                            </span>
                          </Td>
                          <Td>
                            <div className="font-semibold text-slate-900 text-sm">
                              {item.product_name}
                            </div>
                            {isCrossProject && (
                              <div className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-100 border border-rose-300 px-1.5 py-0.5 rounded mt-1">
                                <AlertCircle size={11} className="shrink-0" />
                                Reallocated from: {item.allocated_project_name}
                              </div>
                            )}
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
                            {item.serial_number ? (
                              <span className="font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                                SN: {item.serial_number}
                              </span>
                            ) : (
                              item.barcode || "—"
                            )}
                          </Td>
                          <Td className="text-right">
                            <span
                              className={`text-xs font-mono font-semibold px-2 py-0.5 rounded-full border ${
                                avail > 0
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-rose-100 text-rose-700 border-rose-200"
                              }`}
                            >
                              {avail} units
                            </span>
                          </Td>
                          <Td className="text-right">
                            {item.tracking_type === "bulk" ? (
                              <input
                                type="number"
                                min="1"
                                max={avail || undefined}
                                value={item.quantity}
                                onChange={(e) => handleQuantityChange(item.id, e.target.value)}
                                className={`w-20 px-2 py-1 text-right text-sm font-bold rounded border font-mono ${
                                  Number(item.quantity) > avail || avail <= 0
                                    ? "border-rose-400 text-rose-700 bg-rose-50"
                                    : "border-slate-300 text-slate-900 bg-white focus:border-blue-500"
                                }`}
                              />
                            ) : (
                              <span className="font-mono font-bold text-xs text-blue-700 bg-blue-50 border border-blue-200 px-2 py-1 rounded">
                                1 unit
                              </span>
                            )}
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
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200 text-xs font-bold text-slate-700">
                    <tr>
                      <td colSpan={7} className="py-2.5 px-4">
                        Total Products: {items.length}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-rose-700">
                        -{items.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0)} units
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

      <CustomerDetailModal
        isOpen={showCustomerDetail}
        onClose={() => setShowCustomerDetail(false)}
        customerId={customerId}
        customers={customers}
      />
    </div>
  );
}
