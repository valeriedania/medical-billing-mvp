"use client";

import { Search, Loader2 } from "lucide-react";

const PAYER_OPTIONS = [
  "Blue Cross",
  "Aetna",
  "Cigna",
  "UnitedHealthcare",
  "Humana",
  "Medicare",
  "Medicaid",
  "Other",
];

const inputBase =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm transition-shadow focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";

const KNOWN_PAYERS = PAYER_OPTIONS.filter((p) => p !== "Other");

export default function EligibilityForm({ form, onChange, onSubmit, loading }) {
  // Determine if the current payer_name is a known option or custom
  const isKnownPayer = KNOWN_PAYERS.includes(form.payer_name);
  const selectValue = isKnownPayer ? form.payer_name : "Other";

  function handleChange(field) {
    return (e) => onChange({ ...form, [field]: e.target.value });
  }

  function handlePayerSelect(e) {
    const val = e.target.value;
    if (val === "Other") {
      // Switch to Other — clear payer_name so user types it, unless already custom
      onChange({ ...form, payer_name: isKnownPayer ? "" : form.payer_name });
    } else {
      onChange({ ...form, payer_name: val });
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        {/* Patient First Name */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            Patient First Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.patient_first_name}
            onChange={handleChange("patient_first_name")}
            placeholder="Jane"
            required
            className={inputBase}
          />
        </div>

        {/* Patient Last Name */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            Patient Last Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.patient_last_name}
            onChange={handleChange("patient_last_name")}
            placeholder="Doe"
            required
            className={inputBase}
          />
        </div>

        {/* Date of Birth */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            Date of Birth <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            value={form.patient_dob}
            onChange={handleChange("patient_dob")}
            required
            className={inputBase}
          />
        </div>

        {/* Subscriber ID */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            Subscriber ID <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.subscriber_id}
            onChange={handleChange("subscriber_id")}
            placeholder="BCB123456789"
            required
            className={inputBase}
          />
        </div>

        {/* Payer */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            Payer <span className="text-red-500">*</span>
          </label>
          <select
            value={selectValue}
            onChange={handlePayerSelect}
            className={inputBase}
          >
            {PAYER_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          {selectValue === "Other" && (
            <input
              type="text"
              value={form.payer_name}
              onChange={handleChange("payer_name")}
              placeholder="Enter payer name"
              required
              className={inputBase + " mt-1.5"}
            />
          )}
        </div>

        {/* Group Number */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            Group Number
          </label>
          <input
            type="text"
            value={form.group_number}
            onChange={handleChange("group_number")}
            placeholder="GRP-001"
            className={inputBase}
          />
        </div>

        {/* Provider NPI */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            Provider NPI
          </label>
          <input
            type="text"
            value={form.provider_npi}
            onChange={handleChange("provider_npi")}
            placeholder="1234567890"
            className={inputBase}
          />
        </div>

        {/* Service Date */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            Service Date
          </label>
          <input
            type="date"
            value={form.service_date}
            onChange={handleChange("service_date")}
            className={inputBase}
          />
        </div>

        {/* CPT Codes */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            CPT Codes
          </label>
          <input
            type="text"
            value={form.cpt_codes}
            onChange={handleChange("cpt_codes")}
            placeholder="99213, 27447"
            className={inputBase}
          />
          <p className="text-xs text-slate-400">Comma-separated</p>
        </div>

        {/* ICD Codes */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            ICD-10 Codes
          </label>
          <input
            type="text"
            value={form.icd_codes}
            onChange={handleChange("icd_codes")}
            placeholder="M17.11, Z96.641"
            className={inputBase}
          />
          <p className="text-xs text-slate-400">Comma-separated</p>
        </div>
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Checking...
            </>
          ) : (
            <>
              <Search className="w-4 h-4" />
              Check Eligibility
            </>
          )}
        </button>
      </div>
    </form>
  );
}
