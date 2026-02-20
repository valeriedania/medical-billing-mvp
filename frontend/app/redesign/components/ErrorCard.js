"use client";

import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
} from "lucide-react";
import { toast } from "sonner";

export function ErrorCard({ error, onFixNow }) {
  const getSeverityStyles = (severity) => {
    switch (severity) {
      case "high":
        return {
          border: "border-red-200",
          bg: "bg-white",
          icon: <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />,
          iconBg: "bg-red-50",
          badge: "bg-red-100 text-red-700",
          btn: "bg-red-600 hover:bg-red-700 text-white shadow-red-200",
        };
      case "medium":
        return {
          border: "border-amber-200",
          bg: "bg-white",
          icon: <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />,
          iconBg: "bg-amber-50",
          badge: "bg-amber-100 text-amber-700",
          btn: "bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 shadow-sm",
        };
      case "low":
        return {
          border: "border-blue-200",
          bg: "bg-white",
          icon: <Info className="w-5 h-5 text-blue-600 shrink-0" />,
          iconBg: "bg-blue-50",
          badge: "bg-blue-100 text-blue-700",
          btn: "bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 shadow-sm",
        };
      default:
        return {
          border: "border-slate-200",
          bg: "bg-white",
          icon: <Info className="w-5 h-5 text-slate-500 shrink-0" />,
          iconBg: "bg-slate-50",
          badge: "bg-slate-100 text-slate-700",
          btn: "bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 shadow-sm",
        };
    }
  };

  const styles = getSeverityStyles(error.severity);

  const handleFix = () => {
    if (onFixNow) {
      onFixNow(error);
    } else {
      toast.success("Fix applied: " + error.action);
    }
  };

  return (
    <div
      className={`group relative rounded-xl border ${styles.border} ${styles.bg} p-5 shadow-sm transition-all hover:shadow-md`}
    >
      <div className="flex items-start gap-4">
        <div className={`mt-0.5 p-2 rounded-lg ${styles.iconBg}`}>
          {styles.icon}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-1">
            <h3 className="font-semibold text-slate-900 leading-tight">
              {error.title}
            </h3>
            <span
              className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded-full ${styles.badge}`}
            >
              {error.severity} Priority
            </span>
          </div>

          <p className="text-slate-600 text-sm mb-4 leading-relaxed">
            {error.description}
          </p>

          <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm">
              <span className="font-medium text-slate-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                Recommended Fix:
              </span>
              <span className="text-slate-600">{error.action}</span>
            </div>

            <button
              onClick={handleFix}
              className={`hidden sm:flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors shadow-sm ${styles.btn}`}
            >
              Fix Now
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          {/* Mobile button variant */}
          <button
            onClick={handleFix}
            className={`mt-3 sm:hidden w-full flex justify-center items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors shadow-sm ${styles.btn}`}
          >
            Fix Now
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
