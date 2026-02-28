"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Shield } from "lucide-react";
import EligibilityForm from "../components/eligibility/EligibilityForm";
import EligibilityResult from "../components/eligibility/EligibilityResult";
import { useClaim } from "../context/ClaimContext";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

const INITIAL_FORM = {
  patient_first_name: "",
  patient_last_name: "",
  patient_dob: "",
  subscriber_id: "",
  payer_name: "Blue Cross",
  group_number: "",
  provider_npi: "",
  service_date: "",
  cpt_codes: "",
  icd_codes: "",
};

export default function EligibilityPage() {
  const { patient, insurance, readinessInput, lineItems } = useClaim();
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [autoFilled, setAutoFilled] = useState(false);

  // Auto-fill from claim context when available
  useEffect(() => {
    if (autoFilled || !patient) return;

    const nameParts = patient.name?.trim().split(/\s+/) || [];
    const firstName = nameParts.shift() || "";
    const lastName = nameParts.join(" ");

    const cptCodes = lineItems
      ?.map((li) => li.cptCode)
      .filter(Boolean)
      .join(", ") || "";

    const icdCodes = lineItems
      ?.map((li) => li.icdCode)
      .filter(Boolean)
      .join(", ") || "";

    setForm({
      patient_first_name: firstName,
      patient_last_name: lastName,
      patient_dob: patient.date_of_birth || "",
      subscriber_id: insurance?.member_id || "",
      payer_name: insurance?.payer || "Blue Cross",
      group_number: insurance?.group_number || readinessInput?.group_number || "",
      provider_npi: readinessInput?.rendering_provider_npi || "",
      service_date: readinessInput?.date_of_service || "",
      cpt_codes: cptCodes,
      icd_codes: icdCodes,
    });
    setAutoFilled(true);
  }, [patient, insurance, readinessInput, lineItems, autoFilled]);

  async function handleSubmit() {
    setLoading(true);
    setResult(null);

    const payload = {
      subscriber_id: form.subscriber_id,
      patient_first_name: form.patient_first_name,
      patient_last_name: form.patient_last_name,
      patient_dob: form.patient_dob,
      payer_name: form.payer_name,
    };

    if (form.group_number) payload.group_number = form.group_number;
    if (form.provider_npi) payload.provider_npi = form.provider_npi;
    if (form.service_date) payload.service_date = form.service_date;
    if (form.cpt_codes.trim()) {
      payload.cpt_codes = form.cpt_codes
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
    }
    if (form.icd_codes.trim()) {
      payload.icd_codes = form.icd_codes
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
    }

    try {
      const resp = await fetch(`${API_BASE}/api/v1/eligibility/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => null);
        throw new Error(err?.detail || `Server error (${resp.status})`);
      }

      const data = await resp.json();
      setResult(data);

      if (data.status === "eligible") {
        toast.success("Patient is eligible");
      } else if (data.status === "not_eligible") {
        toast.error("Patient is not eligible");
      } else {
        toast.warning("Eligibility needs review");
      }
    } catch (err) {
      toast.error(err.message || "Failed to verify eligibility");
    } finally {
      setLoading(false);
    }
  }

  function handleRecheck() {
    handleSubmit();
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Shield className="w-5 h-5 text-blue-600" />
          <h1 className="text-2xl font-bold text-slate-900">
            Eligibility Verification
          </h1>
        </div>
        <p className="text-sm text-slate-500">
          Verify patient coverage before claim submission to prevent denials.
        </p>
      </div>

      {/* Auto-fill notice */}
      {autoFilled && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-sm text-blue-700">
          Form auto-filled from your uploaded claim. Review and adjust as needed.
        </div>
      )}

      {/* Form Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <EligibilityForm
          form={form}
          onChange={setForm}
          onSubmit={handleSubmit}
          loading={loading}
        />
      </div>

      {/* Result */}
      {result && (
        <EligibilityResult result={result} onRecheck={handleRecheck} />
      )}
    </div>
  );
}
