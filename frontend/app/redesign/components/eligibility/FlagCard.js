"use client";

import {
  AlertTriangle,
  XCircle,
  Info,
  ShieldAlert,
  Clock,
  UserX,
  DollarSign,
  Globe,
  Layers,
} from "lucide-react";

const SEVERITY_STYLES = {
  error: {
    border: "border-red-200",
    bg: "bg-red-50",
    badge: "bg-red-100 text-red-700",
    icon: <XCircle className="w-5 h-5 text-red-500" />,
  },
  warning: {
    border: "border-amber-200",
    bg: "bg-amber-50",
    badge: "bg-amber-100 text-amber-700",
    icon: <AlertTriangle className="w-5 h-5 text-amber-500" />,
  },
  info: {
    border: "border-blue-200",
    bg: "bg-blue-50",
    badge: "bg-blue-100 text-blue-700",
    icon: <Info className="w-5 h-5 text-blue-500" />,
  },
};

const FLAG_ICONS = {
  INACTIVE_COVERAGE: <ShieldAlert className="w-4 h-4" />,
  COVERAGE_EXPIRED: <Clock className="w-4 h-4" />,
  PRIOR_AUTH_REQUIRED: <AlertTriangle className="w-4 h-4" />,
  SUBSCRIBER_MISMATCH: <UserX className="w-4 h-4" />,
  HIGH_DEDUCTIBLE: <DollarSign className="w-4 h-4" />,
  OUT_OF_NETWORK: <Globe className="w-4 h-4" />,
  COORDINATION_BENEFITS: <Layers className="w-4 h-4" />,
};

function formatFlagType(flagType) {
  return flagType
    .split("_")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

export default function FlagCard({ flag }) {
  const styles = SEVERITY_STYLES[flag.severity] || SEVERITY_STYLES.info;

  return (
    <div
      className={`rounded-xl border ${styles.border} ${styles.bg} p-4 shadow-sm transition-all hover:shadow-md`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex-shrink-0">{styles.icon}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              {FLAG_ICONS[flag.flag_type]}
              {formatFlagType(flag.flag_type)}
            </span>
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${styles.badge}`}
            >
              {flag.severity}
            </span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            {flag.message}
          </p>
          {flag.recommendation && (
            <div className="mt-3 pt-3 border-t border-slate-200/60">
              <p className="text-xs text-slate-500">
                <span className="font-medium">Recommendation:</span>{" "}
                {flag.recommendation}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
