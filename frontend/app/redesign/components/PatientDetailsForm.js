"use client";

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA",
  "HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC",
  "SD","TN","TX","UT","VT","VA","WA","WV","WI","WY",
];

export function PatientDetailsForm({ claim, onOverrideChange, onRecheck, onReset, recheckLoading, checks }) {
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">First Name</label>
          <input
            type="text"
            data-field="patient_first_name"
            value={claim.patientFirstName || ""}
            onChange={(e) => onOverrideChange("patientFirstName", e.target.value)}
            className={inputClass("patient_first_name")}
          />
          {fieldError("patient_first_name") && (
            <p className="text-xs text-red-600 font-medium">{fieldError("patient_first_name")}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">Last Name</label>
          <input
            type="text"
            data-field="patient_last_name"
            value={claim.patientLastName || ""}
            onChange={(e) => onOverrideChange("patientLastName", e.target.value)}
            className={inputClass("patient_last_name")}
          />
          {fieldError("patient_last_name") && (
            <p className="text-xs text-red-600 font-medium">{fieldError("patient_last_name")}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">Date of Birth</label>
          <input
            type="date"
            data-field="patient_dob"
            value={claim.dob || ""}
            onChange={(e) => onOverrideChange("dob", e.target.value)}
            className={inputClass("patient_dob")}
          />
          {fieldError("patient_dob") && (
            <p className="text-xs text-red-600 font-medium">{fieldError("patient_dob")}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">Sex</label>
          <select
            data-field="patient_sex"
            value={claim.sex || ""}
            onChange={(e) => onOverrideChange("sex", e.target.value)}
            className={inputClass("patient_sex")}
          >
            <option value="">Select...</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
            <option value="Unknown">Unknown</option>
          </select>
        </div>

        <div className="col-span-1 md:col-span-2 space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">Address Line 1</label>
          <input
            type="text"
            data-field="patient_address"
            value={claim.address1 || ""}
            onChange={(e) => onOverrideChange("address1", e.target.value)}
            className={inputClass("patient_address")}
          />
          {fieldError("patient_address") && (
            <p className="text-xs text-red-600 font-medium">{fieldError("patient_address")}</p>
          )}
        </div>

        <div className="col-span-1 md:col-span-2 space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">Address Line 2</label>
          <input
            type="text"
            value={claim.address2 || ""}
            onChange={(e) => onOverrideChange("address2", e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">City</label>
          <input
            type="text"
            data-field="patient_city"
            value={claim.city || ""}
            onChange={(e) => onOverrideChange("city", e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">State</label>
          <select
            data-field="patient_state"
            value={claim.state || ""}
            onChange={(e) => onOverrideChange("state", e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            <option value="">Select state...</option>
            {US_STATES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">ZIP Code</label>
          <input
            type="text"
            data-field="patient_zip"
            maxLength={10}
            value={claim.zip || ""}
            onChange={(e) => onOverrideChange("zip", e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between items-center">
            <label className="block text-sm font-medium text-slate-700">Phone</label>
            <span className="text-xs text-slate-400 font-medium">Optional</span>
          </div>
          <input
            type="tel"
            data-field="patient_phone"
            value={claim.phone || ""}
            onChange={(e) => onOverrideChange("phone", e.target.value)}
            className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
              !claim.phone ? "border-amber-300 bg-amber-50/30" : "border-slate-300 focus:border-blue-500"
            }`}
          />
          {!claim.phone && (
            <p className="text-xs text-amber-600 font-medium">Missing phone number may delay processing</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700">Relationship to Subscriber</label>
          <select
            value={claim.relationshipToSubscriber || ""}
            onChange={(e) => onOverrideChange("relationshipToSubscriber", e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            <option value="">Select...</option>
            <option value="Self">Self</option>
            <option value="Spouse">Spouse</option>
            <option value="Child">Child</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>
    </div>
  );
}
