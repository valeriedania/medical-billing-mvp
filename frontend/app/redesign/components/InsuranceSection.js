"use client";

export function InsuranceSection({ claim, onOverrideChange, checks }) {
  const failedFields = new Set(
    (checks || []).filter((c) => !c.passed && !c.line_number).map((c) => c.field_key)
  );

  const fieldError = (fieldKey) => {
    const check = (checks || []).find((c) => !c.passed && c.field_key === fieldKey && !c.line_number);
    return check ? check.description : null;
  };

  const inputClass = (fieldKey) =>
    `w-full px-3 py-2 rounded-lg border text-sm transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
      failedFields.has(fieldKey)
        ? "border-red-300 focus:border-red-500 bg-red-50/30"
        : "border-slate-300 focus:border-blue-500"
    }`;

  return (
    <div className="space-y-5">
      <h4 className="text-sm font-semibold text-slate-900">Insurance Information</h4>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">Payer</label>
          <input
            type="text"
            data-field="payer"
            value={claim.insuranceProvider || ""}
            onChange={(e) => onOverrideChange("insuranceProvider", e.target.value)}
            className={inputClass("payer")}
            placeholder="Insurance company name"
          />
          {fieldError("payer") && (
            <p className="text-xs text-red-600 font-medium">{fieldError("payer")}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">Member ID</label>
          <input
            type="text"
            data-field="member_id"
            value={claim.memberId || ""}
            onChange={(e) => onOverrideChange("memberId", e.target.value)}
            className={inputClass("member_id")}
            placeholder="Patient's insurance member ID"
          />
          {fieldError("member_id") && (
            <p className="text-xs text-red-600 font-medium">{fieldError("member_id")}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">Plan Type</label>
          <select
            data-field="plan_type"
            value={claim.planType || ""}
            onChange={(e) => onOverrideChange("planType", e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            <option value="">Select plan type...</option>
            <option value="PPO">PPO</option>
            <option value="HMO">HMO</option>
            <option value="EPO">EPO</option>
            <option value="POS">POS</option>
            <option value="Medicare">Medicare</option>
            <option value="Medicaid">Medicaid</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">Group Number</label>
          <input
            type="text"
            data-field="group_number"
            value={claim.groupNumber || ""}
            onChange={(e) => onOverrideChange("groupNumber", e.target.value)}
            className={inputClass("group_number")}
            placeholder="Insurance group number"
          />
          {fieldError("group_number") && (
            <p className="text-xs text-red-600 font-medium">{fieldError("group_number")}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">Payer ID</label>
          <input
            type="text"
            data-field="payer_id"
            value={claim.payerId || ""}
            onChange={(e) => onOverrideChange("payerId", e.target.value)}
            className={inputClass("payer_id")}
            placeholder="Electronic payer identifier"
          />
          {fieldError("payer_id") && (
            <p className="text-xs text-red-600 font-medium">{fieldError("payer_id")}</p>
          )}
        </div>
      </div>
    </div>
  );
}
