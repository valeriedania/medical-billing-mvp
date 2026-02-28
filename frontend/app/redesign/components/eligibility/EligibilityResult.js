"use client";

import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Clock,
} from "lucide-react";
import FlagCard from "./FlagCard";

const STATUS_CONFIG = {
  eligible: {
    label: "Eligible",
    description: "Patient coverage is active and verified.",
    bg: "bg-emerald-50 border-emerald-200",
    text: "text-emerald-800",
    icon: <CheckCircle2 className="w-6 h-6 text-emerald-500" />,
  },
  not_eligible: {
    label: "Not Eligible",
    description: "Coverage issues detected that will likely cause a denial.",
    bg: "bg-red-50 border-red-200",
    text: "text-red-800",
    icon: <XCircle className="w-6 h-6 text-red-500" />,
  },
  needs_review: {
    label: "Needs Review",
    description: "Potential issues found that should be reviewed before submission.",
    bg: "bg-amber-50 border-amber-200",
    text: "text-amber-800",
    icon: <AlertTriangle className="w-6 h-6 text-amber-500" />,
  },
};

function formatCurrency(val) {
  if (val == null) return "N/A";
  return `$${Number(val).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(dateStr) {
  if (!dateStr) return "N/A";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function EligibilityResult({ result, onRecheck }) {
  const config = STATUS_CONFIG[result.status] || STATUS_CONFIG.needs_review;
  const raw = result.raw_result;

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div
        className={`rounded-xl border ${config.bg} p-5 shadow-sm`}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            {config.icon}
            <div>
              <h3 className={`text-lg font-semibold ${config.text}`}>
                {config.label}
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">
                {config.description}
              </p>
            </div>
          </div>
          <button
            onClick={onRecheck}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Re-check
          </button>
        </div>
      </div>

      {/* Coverage Details */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="px-5 py-4 border-b border-slate-100">
          <h4 className="text-sm font-semibold text-slate-800">
            Coverage Details
          </h4>
        </div>
        <div className="p-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <DetailItem label="Payer" value={raw.payer_name} />
            <DetailItem
              label="Plan"
              value={raw.coverages?.[0]?.plan_name || "N/A"}
            />
            <DetailItem
              label="Plan Type"
              value={raw.coverages?.[0]?.plan_type || "N/A"}
            />
            <DetailItem
              label="Network"
              value={raw.in_network ? "In-Network" : "Out-of-Network"}
              highlight={!raw.in_network}
            />
          </div>
          <div className="border-t border-slate-100 mt-4 pt-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <DetailItem label="Copay" value={formatCurrency(raw.copay)} />
              <DetailItem
                label="Coinsurance"
                value={
                  raw.coinsurance_pct != null
                    ? `${raw.coinsurance_pct}%`
                    : "N/A"
                }
              />
              <DetailItem
                label="Deductible Remaining"
                value={formatCurrency(raw.deductible_remaining)}
              />
              <DetailItem
                label="Out-of-Pocket Remaining"
                value={formatCurrency(raw.out_of_pocket_remaining)}
              />
            </div>
          </div>

          {/* Coverage Periods */}
          {raw.coverages && raw.coverages.length > 0 && (
            <div className="border-t border-slate-100 mt-4 pt-4">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-3">
                Coverage Periods
              </p>
              <div className="space-y-2">
                {raw.coverages.map((cov, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-sm bg-slate-50 rounded-lg px-3 py-2"
                  >
                    <span className="font-medium text-slate-700">
                      {cov.plan_name}
                    </span>
                    <span className="text-slate-500">
                      {formatDate(cov.coverage_start)} &ndash;{" "}
                      {cov.coverage_end
                        ? formatDate(cov.coverage_end)
                        : "Ongoing"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Flags */}
      {result.flags && result.flags.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-slate-800 mb-3">
            Flags ({result.flags.length})
          </h4>
          <div className="space-y-3">
            {result.flags.map((flag, i) => (
              <FlagCard key={i} flag={flag} />
            ))}
          </div>
        </div>
      )}

      {/* Verification Metadata */}
      <div className="flex items-center gap-4 text-xs text-slate-400 pt-2">
        <span className="flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" />
          Checked{" "}
          {new Date(result.checked_at).toLocaleString("en-US", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </span>
        <span>ID: {result.verification_id.slice(0, 8)}...</span>
      </div>
    </div>
  );
}

function DetailItem({ label, value, highlight = false }) {
  return (
    <div>
      <p className="text-xs text-slate-500 mb-0.5">{label}</p>
      <p
        className={`text-sm font-medium ${highlight ? "text-red-600" : "text-slate-800"}`}
      >
        {value}
      </p>
    </div>
  );
}
