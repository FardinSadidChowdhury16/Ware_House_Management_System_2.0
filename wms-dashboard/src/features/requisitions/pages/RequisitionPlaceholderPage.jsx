import { ClipboardList } from "lucide-react";
import { Card } from "../../../components/ui/index.js";

export function RequisitionPlaceholderPage({ title = "Requisition", description = "" }) {
  return (
    <div className="space-y-4">
      <Card>
        <div className="py-16 px-6 text-center">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
            <ClipboardList size={24} />
          </div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            {description || "This module is ready for development."}
          </p>
        </div>
      </Card>
    </div>
  );
}
