"use client";

export function ProviderSubscriberSection({ claim, onOverrideChange, checks }) {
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
    <div className="space-y-6">
      {/* Rendering Provider */}
      <div>
        <h4 className="text-sm font-semibold text-slate-900 mb-4">Rendering Provider</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Provider Name</label>
            <input
              type="text"
              data-field="rendering_provider_name"
              value={claim.renderingProviderName || ""}
              onChange={(e) => onOverrideChange("renderingProviderName", e.target.value)}
              className={inputClass("rendering_provider_name")}
              placeholder="Dr. Jane Smith"
            />
            {fieldError("rendering_provider_name") && (
              <p className="text-xs text-red-600 font-medium">{fieldError("rendering_provider_name")}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Provider NPI</label>
            <input
              type="text"
              data-field="rendering_provider_npi"
              value={claim.renderingProviderNpi || ""}
              onChange={(e) => onOverrideChange("renderingProviderNpi", e.target.value)}
              className={inputClass("rendering_provider_npi")}
              placeholder="10-digit NPI"
              maxLength={10}
            />
            {(fieldError("rendering_provider_npi") || fieldError("rendering_provider_npi_valid")) && (
              <p className="text-xs text-red-600 font-medium">
                {fieldError("rendering_provider_npi") || fieldError("rendering_provider_npi_valid")}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="h-px bg-slate-100"></div>

      {/* Ordering/Referring Provider */}
      <div>
        <h4 className="text-sm font-semibold text-slate-900 mb-4">Ordering/Referring Provider</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Provider Name</label>
            <input
              type="text"
              data-field="ordering_provider_name"
              value={claim.orderingProviderName || ""}
              onChange={(e) => onOverrideChange("orderingProviderName", e.target.value)}
              className={inputClass("ordering_provider_name")}
              placeholder="Dr. John Doe"
            />
            {fieldError("ordering_provider_name") && (
              <p className="text-xs text-red-600 font-medium">{fieldError("ordering_provider_name")}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Provider NPI</label>
            <input
              type="text"
              data-field="ordering_provider_npi"
              value={claim.orderingProviderNpi || ""}
              onChange={(e) => onOverrideChange("orderingProviderNpi", e.target.value)}
              className={inputClass("ordering_provider_npi")}
              placeholder="10-digit NPI"
              maxLength={10}
            />
            {fieldError("ordering_provider_npi") && (
              <p className="text-xs text-red-600 font-medium">{fieldError("ordering_provider_npi")}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">CLIA Number</label>
            <input
              type="text"
              data-field="clia_number"
              value={claim.cliaNumber || ""}
              onChange={(e) => onOverrideChange("cliaNumber", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              placeholder="Lab certification number"
            />
          </div>
        </div>
      </div>

      <div className="h-px bg-slate-100"></div>

      {/* Subscriber Information */}
      <div>
        <h4 className="text-sm font-semibold text-slate-900 mb-4">Subscriber Information</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Subscriber Name</label>
            <input
              type="text"
              data-field="subscriber_name"
              value={claim.subscriberName || ""}
              onChange={(e) => onOverrideChange("subscriberName", e.target.value)}
              className={inputClass("subscriber_name")}
              placeholder="Policy holder name"
            />
            {fieldError("subscriber_name") && (
              <p className="text-xs text-red-600 font-medium">{fieldError("subscriber_name")}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Subscriber Member ID</label>
            <input
              type="text"
              data-field="subscriber_member_id"
              value={claim.subscriberMemberId || ""}
              onChange={(e) => onOverrideChange("subscriberMemberId", e.target.value)}
              className={inputClass("subscriber_member_id")}
              placeholder="From insurance card"
            />
            {fieldError("subscriber_member_id") && (
              <p className="text-xs text-red-600 font-medium">{fieldError("subscriber_member_id")}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Subscriber Relationship</label>
            <select
              value={claim.subscriberRelationship || ""}
              onChange={(e) => onOverrideChange("subscriberRelationship", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              <option value="">Select...</option>
              <option value="Self">Self</option>
              <option value="Spouse">Spouse</option>
              <option value="Child">Child</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Other Subscriber Member ID</label>
            <input
              type="text"
              data-field="other_subscriber_member_id"
              value={claim.otherSubscriberMemberId || ""}
              onChange={(e) => onOverrideChange("otherSubscriberMemberId", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              placeholder="For secondary insurance"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
