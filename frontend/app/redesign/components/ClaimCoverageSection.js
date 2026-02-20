"use client";

import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";

export function ClaimCoverageSection({
  claim,
  lineItems,
  expandedLines,
  onUpdateLineItem,
  onToggleExpanded,
  onAddLineItem,
  onRemoveLineItem,
  onOverrideChange,
  checks,
  lineSummaries,
}) {
  const getLineStatus = (lineNumber) => {
    const summary = (lineSummaries || []).find((s) => s.line_number === lineNumber);
    return summary?.status || null;
  };

  const lineFieldError = (fieldKey, lineNumber) => {
    const check = (checks || []).find(
      (c) => !c.passed && c.field_key === fieldKey && c.line_number === lineNumber
    );
    return check ? check.description : null;
  };

  const lineInputClass = (fieldKey, lineNumber) =>
    `w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
      lineFieldError(fieldKey, lineNumber)
        ? "border-red-300 focus:border-red-500 bg-red-50/30"
        : "border-slate-300 focus:border-blue-500"
    }`;

  const statusBadge = (status) => {
    const styles = {
      pass: "bg-green-100 text-green-700",
      error: "bg-red-100 text-red-700",
      warning: "bg-amber-100 text-amber-700",
      incomplete: "bg-slate-100 text-slate-500",
    };
    const labels = { pass: "Pass", error: "Error", warning: "Warning", incomplete: "Incomplete" };
    return (
      <span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-full ${styles[status] || styles.incomplete}`}>
        {labels[status] || status}
      </span>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-slate-900">Claim & Coverage Details</h4>
      </div>

      {/* Claim-level fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">Date of Service</label>
          <input
            type="date"
            data-field="date_of_service"
            value={claim?.dateOfService || ""}
            onChange={(e) => onOverrideChange("dateOfService", e.target.value)}
            className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
              (checks || []).find((c) => !c.passed && c.field_key === "date_of_service")
                ? "border-red-300 bg-red-50/30"
                : "border-slate-300 focus:border-blue-500"
            }`}
          />
        </div>

        <div className="flex items-end pb-1">
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              data-field="member_eligible_at_service"
              checked={claim?.memberEligibleAtService || false}
              onChange={(e) => onOverrideChange("memberEligibleAtService", e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Member eligible at time of service
          </label>
        </div>
      </div>

      {/* Line Items */}
      <div className="space-y-3">
        {lineItems.map((item, index) => {
          const ln = item.lineNumber;
          const status = getLineStatus(ln);
          const isExpanded = expandedLines[index];

          return (
            <div
              key={ln}
              className={`border rounded-xl overflow-hidden transition-colors ${
                status === "error" ? "border-red-200" : status === "warning" ? "border-amber-200" : "border-slate-200"
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleExpanded(index)}
                className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-slate-900">
                    Line {ln} {item.cptCode ? `\u2014 ${item.cptCode}` : ""}
                  </span>
                  {status && statusBadge(status)}
                </div>
                {isExpanded ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {isExpanded && (
                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-slate-700">CPT Code</label>
                      <input
                        type="text"
                        data-field={`cpt_code_${ln}`}
                        value={item.cptCode}
                        onChange={(e) => onUpdateLineItem(index, "cptCode", e.target.value)}
                        className={lineInputClass("cpt_code", ln)}
                        placeholder="e.g. 99213"
                      />
                      {lineFieldError("cpt_code", ln) && (
                        <p className="text-xs text-red-600 font-medium">{lineFieldError("cpt_code", ln)}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-slate-700">Modifier</label>
                      <input
                        type="text"
                        data-field={`modifier_${ln}`}
                        value={item.modifier}
                        onChange={(e) => onUpdateLineItem(index, "modifier", e.target.value)}
                        className={lineInputClass("modifier", ln)}
                        placeholder="e.g. 25"
                      />
                      {lineFieldError("modifier", ln) && (
                        <p className="text-xs text-red-600 font-medium">{lineFieldError("modifier", ln)}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-slate-700">ICD-10 Code</label>
                      <input
                        type="text"
                        data-field={`icd_code_${ln}`}
                        value={item.icdCode}
                        onChange={(e) => onUpdateLineItem(index, "icdCode", e.target.value)}
                        className={lineInputClass("icd_code", ln)}
                        placeholder="e.g. M54.5"
                      />
                      {lineFieldError("icd_code", ln) && (
                        <p className="text-xs text-red-600 font-medium">{lineFieldError("icd_code", ln)}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-slate-700">Diagnosis Pointer</label>
                      <input
                        type="text"
                        data-field={`diagnosis_pointer_${ln}`}
                        value={item.diagnosisPointer}
                        onChange={(e) => onUpdateLineItem(index, "diagnosisPointer", e.target.value)}
                        className={lineInputClass("diagnosis_pointer", ln)}
                        placeholder="e.g. A"
                      />
                      {lineFieldError("diagnosis_pointer", ln) && (
                        <p className="text-xs text-red-600 font-medium">{lineFieldError("diagnosis_pointer", ln)}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-slate-700">Place of Service</label>
                      <input
                        type="text"
                        data-field={`place_of_service_${ln}`}
                        value={item.placeOfService}
                        onChange={(e) => onUpdateLineItem(index, "placeOfService", e.target.value)}
                        className={lineInputClass("place_of_service", ln)}
                        placeholder="e.g. 11"
                      />
                      {lineFieldError("place_of_service", ln) && (
                        <p className="text-xs text-red-600 font-medium">{lineFieldError("place_of_service", ln)}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-slate-700">Charges ($)</label>
                      <input
                        type="number"
                        step="0.01"
                        data-field={`charges_${ln}`}
                        value={item.charges || ""}
                        onChange={(e) => onUpdateLineItem(index, "charges", parseFloat(e.target.value) || 0)}
                        className={lineInputClass("charges", ln)}
                        placeholder="0.00"
                      />
                      {lineFieldError("charges", ln) && (
                        <p className="text-xs text-red-600 font-medium">{lineFieldError("charges", ln)}</p>
                      )}
                    </div>
                  </div>

                  {/* Coverage checkboxes */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.serviceCovered}
                        onChange={(e) => onUpdateLineItem(index, "serviceCovered", e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      Service covered by benefit plan
                    </label>
                    <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.nonCoveredCharges}
                        onChange={(e) => onUpdateLineItem(index, "nonCoveredCharges", e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      Non-covered charges present
                    </label>
                    <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.inNetwork}
                        onChange={(e) => onUpdateLineItem(index, "inNetwork", e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      In-network / primary care provider
                    </label>
                  </div>

                  {lineItems.length > 1 && (
                    <div className="pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => onRemoveLineItem(index)}
                        className="text-sm text-red-600 hover:text-red-700 font-medium flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove Line
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {lineItems.length < 50 && (
          <button
            type="button"
            onClick={onAddLineItem}
            className="w-full py-2.5 border-2 border-dashed border-slate-300 rounded-xl text-sm font-medium text-slate-500 hover:text-blue-600 hover:border-blue-300 transition-colors flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Line Item
          </button>
        )}
      </div>
    </div>
  );
}
