"use client";

import { FileText, MoreHorizontal, Shield, DollarSign } from "lucide-react";

export function ClaimDetailsSidebar({ claim, lineItems, lineSummaries, eligibility, totalCharges }) {
  if (!claim) return null;

  const getLineStatus = (lineNumber) => {
    const summary = (lineSummaries || []).find((s) => s.line_number === lineNumber);
    return summary?.status || null;
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-0 overflow-hidden sticky top-6">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
        <h3 className="font-semibold text-slate-900 flex items-center gap-2">
          <FileText className="w-4 h-4 text-slate-400" />
          Claim Details
        </h3>
        <button className="text-slate-400 hover:text-slate-600">
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </div>

      <div className="p-5 space-y-6">
        {/* Service Information */}
        <div>
          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Service Information
          </h4>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Date of Service</span>
              <span className="font-medium text-slate-900">{claim.dateOfService || "\u2014"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Rendering Provider</span>
              <span className="font-medium text-slate-900">{claim.renderingProviderName || "\u2014"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Payer</span>
              <span className="font-medium text-slate-900">{claim.insuranceProvider || "\u2014"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Member ID</span>
              <span className="font-medium text-slate-900">{claim.memberId || "\u2014"}</span>
            </div>
          </div>
        </div>

        <div className="h-px bg-slate-100"></div>

        {/* Eligibility */}
        {eligibility && (
          <>
            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                Eligibility
              </h4>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Coverage Status</span>
                  <span className={`font-medium ${
                    eligibility.coverageStatus === "active" ? "text-green-600" : "text-red-600"
                  }`}>
                    {eligibility.coverageStatus?.toUpperCase() || "\u2014"}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Copay</span>
                  <span className="font-medium text-slate-900">{eligibility.copay}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Deductible Remaining</span>
                  <span className="font-medium text-slate-900">{eligibility.deductibleRemaining}</span>
                </div>
              </div>
            </div>
            <div className="h-px bg-slate-100"></div>
          </>
        )}

        {/* Line Items */}
        <div>
          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Line Items
          </h4>
          <div className="space-y-3">
            {lineItems.map((item) => {
              const status = getLineStatus(item.lineNumber);
              const hasError = status === "error";
              return (
                <div
                  key={item.lineNumber}
                  className={`flex items-start justify-between text-sm p-2 -mx-2 rounded-lg transition-colors ${
                    hasError ? "border border-red-100 bg-red-50/30" : "hover:bg-slate-50"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-slate-900">
                        {item.cptCode || "No CPT"} {item.icdCode ? `- Dx: ${item.icdCode}` : ""}
                      </p>
                      {hasError && (
                        <span className="px-1.5 py-0.5 bg-red-100 text-red-600 text-[10px] font-bold rounded uppercase">
                          Error
                        </span>
                      )}
                      {status === "warning" && (
                        <span className="px-1.5 py-0.5 bg-amber-100 text-amber-600 text-[10px] font-bold rounded uppercase">
                          Warning
                        </span>
                      )}
                    </div>
                    <p className="text-slate-500 text-xs mt-0.5">
                      Line {item.lineNumber}
                      {item.placeOfService ? ` \u00B7 POS: ${item.placeOfService}` : ""}
                    </p>
                  </div>
                  <span className="font-medium text-slate-900">
                    {item.charges ? `$${item.charges.toFixed(2)}` : "\u2014"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Total */}
      <div className="bg-slate-50 px-5 py-4 border-t border-slate-100">
        <div className="flex justify-between items-center">
          <span className="text-sm font-semibold text-slate-700">Total Charges</span>
          <span className="text-lg font-bold text-slate-900">
            ${(totalCharges || 0).toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  );
}
