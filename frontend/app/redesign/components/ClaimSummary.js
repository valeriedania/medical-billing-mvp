"use client";

import { CheckCircle, XCircle } from "lucide-react";
import { motion } from "motion/react";

export function ClaimSummary({ claim }) {
  const score = claim.readinessScore || 0;
  const errs = claim.errors || [];

  const getScoreColor = (s) => {
    if (s >= 90) return "text-green-600";
    if (s >= 70) return "text-amber-600";
    return "text-red-600";
  };

  const highCount = errs.filter((e) => e.severity === "high").length;
  const warnCount = errs.filter((e) => e.severity !== "high").length;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-slate-500 text-sm font-medium uppercase tracking-wider mb-1">
            Claim Readiness Analysis
          </div>
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
            {score < 90 ? (
              <div className="flex items-center gap-2">
                <XCircle className="w-6 h-6 text-red-500" />
                <span>Action Required</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <CheckCircle className="w-6 h-6 text-green-500" />
                <span>Ready to Submit</span>
              </div>
            )}
          </h2>
          <p className="text-slate-600 mt-1">
            {errs.length > 0
              ? `${errs.length} issue${errs.length !== 1 ? "s" : ""} found. Fix critical errors to improve acceptance rate.`
              : "All checks passed. Claim is ready to submit."}
          </p>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex flex-col items-end">
            <span className="text-sm text-slate-500 font-medium">
              Readiness Score
            </span>
            <span
              className={`text-4xl font-bold ${getScoreColor(score)}`}
            >
              {score}%
            </span>
          </div>

          <div className="h-16 w-px bg-slate-200 hidden md:block"></div>

          <div className="flex gap-4">
            <div className="flex flex-col items-center p-3 rounded-lg bg-slate-50 border border-slate-100 min-w-[100px]">
              <span className="text-xs text-slate-500 font-semibold uppercase">
                High Priority
              </span>
              <span className="text-xl font-bold text-red-600">
                {highCount}
              </span>
            </div>
            <div className="flex flex-col items-center p-3 rounded-lg bg-slate-50 border border-slate-100 min-w-[100px]">
              <span className="text-xs text-slate-500 font-semibold uppercase">
                Warnings
              </span>
              <span className="text-xl font-bold text-amber-600">
                {warnCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Progress Bar Visual */}
      <div className="mt-6 w-full h-3 bg-slate-100 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 1, ease: "easeOut" }}
          className={`h-full rounded-full ${score >= 90 ? "bg-green-500" : score >= 70 ? "bg-amber-500" : "bg-red-500"}`}
        />
      </div>
    </div>
  );
}
