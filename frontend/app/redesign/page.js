"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Layout } from "./components/Layout";
import { ClaimSummary } from "./components/ClaimSummary";
import { ErrorList } from "./components/ErrorList";
import { ClaimHeader } from "./components/ClaimHeader";
import { FileUploader } from "./components/FileUploader";
import { PatientDetailsForm } from "./components/PatientDetailsForm";
import { InsuranceSection } from "./components/InsuranceSection";
import { ClaimCoverageSection } from "./components/ClaimCoverageSection";
import { ProviderSubscriberSection } from "./components/ProviderSubscriberSection";
import { ClaimDetailsSidebar } from "./components/ClaimDetailsSidebar";
import { ArrowLeft, Upload, Loader2 } from "lucide-react";
import { Toaster, toast } from "sonner";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

export default function RedesignPage() {
  // --- View state ---
  const [view, setView] = useState("upload");
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // --- Data from backend ---
  const [patient, setPatient] = useState(null);
  const [insurance, setInsurance] = useState(null);
  const [readiness, setReadiness] = useState(null);
  const [readinessInput, setReadinessInput] = useState(null);
  const [eligibility, setEligibility] = useState(null);

  // --- Editable claim state (populated from backend, user can override) ---
  const [claimOverrides, setClaimOverrides] = useState({});
  const [lineItems, setLineItems] = useState([]);
  const [expandedLines, setExpandedLines] = useState([]);

  // --- Upload state ---
  const [recheckLoading, setRecheckLoading] = useState(false);

  // --- Session ---
  const [sessionId, setSessionId] = useState(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const existing = window.localStorage.getItem("claimready.sessionId");
    const id =
      existing ||
      (window.crypto?.randomUUID?.() ||
        `session_${Date.now()}_${Math.random().toString(16).slice(2)}`);
    if (!existing) window.localStorage.setItem("claimready.sessionId", id);
    setSessionId(id);
  }, []);

  // --- Derived claim object (backend data + user overrides) ---
  const getEffectiveClaim = useCallback(() => {
    if (!readinessInput || !patient || !insurance) return null;
    const nameParts = patient.name?.trim().split(/\s+/) || [];
    const firstName = nameParts.shift() || "";
    const lastName = nameParts.join(" ");
    return {
      id: `CLM-${patient.id?.slice(0, 8) || "0000"}`,
      patientName: patient.name || "",
      patientFirstName: firstName,
      patientLastName: lastName,
      patientId: patient.id || "",
      dob: patient.date_of_birth || "",
      sex: readinessInput.patient_sex || "",
      address1: readinessInput.patient_address || "",
      address2: readinessInput.patient_address_2 || "",
      city: readinessInput.patient_city || "",
      state: readinessInput.patient_state || "",
      zip: readinessInput.patient_zip || "",
      phone: readinessInput.patient_phone || "",
      relationshipToSubscriber: readinessInput.patient_relationship_to_subscriber || "",
      insuranceProvider: insurance.payer || "",
      memberId: insurance.member_id || "",
      planType: insurance.plan_type || readinessInput.plan_type || "",
      groupNumber: insurance.group_number || readinessInput.group_number || "",
      payerId: readinessInput.payer_id || "",
      dateOfService: readinessInput.date_of_service || "",
      renderingProviderName: readinessInput.rendering_provider_name || "",
      renderingProviderNpi: readinessInput.rendering_provider_npi || "",
      orderingProviderName: readinessInput.ordering_provider_name || "",
      orderingProviderNpi: readinessInput.ordering_provider_npi || "",
      cliaNumber: readinessInput.clia_number || "",
      subscriberName: readinessInput.subscriber_name || "",
      subscriberMemberId: readinessInput.subscriber_member_id || "",
      subscriberRelationship: readinessInput.subscriber_relationship || "",
      otherSubscriberMemberId: readinessInput.other_subscriber_member_id || "",
      memberEligibleAtService: readinessInput.member_eligible_at_service || false,
      ...claimOverrides,
    };
  }, [readinessInput, patient, insurance, claimOverrides]);

  const effectiveClaim = getEffectiveClaim();

  // --- Suppress "missing" errors client-side when user has entered a value ---
  const effectiveChecks = (() => {
    if (!readiness?.checks) return [];
    const claimFieldMap = {
      patient_first_name: effectiveClaim?.patientFirstName,
      patient_last_name: effectiveClaim?.patientLastName,
      patient_dob: effectiveClaim?.dob,
      date_of_service: effectiveClaim?.dateOfService,
      payer: effectiveClaim?.insuranceProvider,
      member_id: effectiveClaim?.memberId,
      patient_address: effectiveClaim?.address1,
      group_number: effectiveClaim?.groupNumber,
      rendering_provider_name: effectiveClaim?.renderingProviderName,
      rendering_provider_npi: effectiveClaim?.renderingProviderNpi,
      ordering_provider_name: effectiveClaim?.orderingProviderName,
      ordering_provider_npi: effectiveClaim?.orderingProviderNpi,
      subscriber_name: effectiveClaim?.subscriberName,
      subscriber_member_id: effectiveClaim?.subscriberMemberId,
      payer_id: effectiveClaim?.payerId,
    };
    const lineFieldMap = {
      cpt_code: "cptCode",
      icd_code: "icdCode",
      modifier: "modifier",
      diagnosis_pointer: "diagnosisPointer",
      place_of_service: "placeOfService",
      charges: "charges",
    };
    return readiness.checks.map((check) => {
      if (check.passed || !check.check_name.endsWith("_present")) return check;
      if (!check.line_number) {
        const val = claimFieldMap[check.field_key];
        if (val && String(val).trim()) return { ...check, passed: true };
      } else {
        const item = lineItems[check.line_number - 1];
        const prop = lineFieldMap[check.field_key];
        if (item && prop) {
          const val = item[prop];
          if (check.field_key === "charges" ? val > 0 : val && String(val).trim()) {
            return { ...check, passed: true };
          }
        }
      }
      return check;
    });
  })();

  // --- Computed readiness stats ---
  const readinessStats = (() => {
    if (!effectiveChecks.length) return { readinessScore: 0, highPriority: 0, warnings: 0 };
    const total = effectiveChecks.length || 1;
    const passed = effectiveChecks.filter((c) => c.passed).length;
    return {
      readinessScore: Math.round((passed / total) * 100),
      highPriority: effectiveChecks.filter((c) => !c.passed && c.priority === "high").length,
      warnings: effectiveChecks.filter((c) => !c.passed && c.priority === "warning").length,
    };
  })();

  // --- Errors for display (only failed checks) ---
  const errors = (() => {
    return effectiveChecks
      .filter((c) => !c.passed)
      .map((c, idx) => ({
        id: `err-${idx}`,
        title: c.description,
        severity: c.priority === "high" ? "high" : c.priority === "warning" ? "medium" : "low",
        description: c.description,
        action: c.fix_suggestion,
        fieldKey: c.field_key,
        lineNumber: c.line_number,
        checkName: c.check_name,
      }));
  })();

  // --- Total charges ---
  const totalCharges = lineItems.reduce((sum, li) => sum + (li.charges || 0), 0);

  // --- Handle CSV upload complete ---
  const handleUploadComplete = async (file) => {
    setLoading(true);
    setErrorMessage("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${API_BASE_URL}/api/claim-readiness/upload`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        if (payload.detail?.code === "INVALID_CSV_FORMAT") {
          throw new Error("This file does not appear to be comma-separated. Please re-export as CSV.");
        }
        if (payload.detail?.code === "INVALID_DATE") {
          throw new Error(payload.detail.message);
        }
        throw new Error(typeof payload.detail === "string" ? payload.detail : "Upload failed.");
      }
      const data = await res.json();
      setPatient(data.patient);
      setInsurance(data.insurance);
      setReadiness(data.readiness);
      setReadinessInput(data.readiness_input);
      setClaimOverrides({});

      // Populate line items
      const items = (data.readiness_input.line_items || []).map((li) => ({
        lineNumber: li.line_number,
        cptCode: li.cpt_code || "",
        modifier: li.modifier || "",
        icdCode: li.icd_code || "",
        diagnosisPointer: li.diagnosis_pointer || "",
        placeOfService: li.place_of_service || "",
        charges: li.charges || 0,
        serviceCovered: li.service_covered || false,
        nonCoveredCharges: li.non_covered_charges || false,
        inNetwork: li.in_network || false,
        memberEligible: li.member_eligible || false,
      }));
      setLineItems(items);
      setExpandedLines(items.map((_, i) => i === 0));

      // Fetch eligibility
      try {
        const eligRes = await fetch(`${API_BASE_URL}/api/verify-eligibility`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            member_id: data.insurance.member_id,
            insurance_name: data.insurance.payer,
            group_number: data.insurance.group_number || null,
          }),
        });
        if (eligRes.ok) {
          const eligData = await eligRes.json();
          setEligibility({
            coverageStatus: eligData.status,
            copay: eligData.copay ? `$${eligData.copay}` : "\u2014",
            deductibleRemaining: eligData.deductible_remaining
              ? `$${eligData.deductible_remaining}`
              : "\u2014",
          });
        }
      } catch (_) {}

      setActiveTab("overview");
      toast.success("Claim uploaded and validated");
    } catch (err) {
      setErrorMessage(err.message || "Upload failed.");
      toast.error(err.message || "Upload failed.");
    } finally {
      setLoading(false);
    }
  };

  // --- Re-check readiness with current overrides ---
  const handleRecheck = async () => {
    if (!readinessInput || !effectiveClaim) return;
    setRecheckLoading(true);
    try {
      const payload = {
        ...readinessInput,
        patient_dob: effectiveClaim.dob || null,
        patient_sex: effectiveClaim.sex || null,
        patient_address: effectiveClaim.address1 || null,
        patient_address_2: effectiveClaim.address2 || null,
        patient_city: effectiveClaim.city || null,
        patient_state: effectiveClaim.state || null,
        patient_zip: effectiveClaim.zip || null,
        patient_phone: effectiveClaim.phone || null,
        patient_relationship_to_subscriber: effectiveClaim.relationshipToSubscriber || null,
        rendering_provider_name: effectiveClaim.renderingProviderName || null,
        rendering_provider_npi: effectiveClaim.renderingProviderNpi || null,
        ordering_provider_name: effectiveClaim.orderingProviderName || null,
        ordering_provider_npi: effectiveClaim.orderingProviderNpi || null,
        clia_number: effectiveClaim.cliaNumber || null,
        subscriber_name: effectiveClaim.subscriberName || null,
        subscriber_member_id: effectiveClaim.subscriberMemberId || null,
        subscriber_relationship: effectiveClaim.subscriberRelationship || null,
        other_subscriber_member_id: effectiveClaim.otherSubscriberMemberId || null,
        payer_id: effectiveClaim.payerId || null,
        plan_type: effectiveClaim.planType || null,
        group_number: effectiveClaim.groupNumber || null,
        member_eligible_at_service: effectiveClaim.memberEligibleAtService || false,
        line_items: lineItems.map((item) => ({
          line_number: item.lineNumber,
          cpt_code: item.cptCode || null,
          modifier: item.modifier || null,
          icd_code: item.icdCode || null,
          diagnosis_pointer: item.diagnosisPointer || null,
          place_of_service: item.placeOfService || null,
          charges: item.charges || null,
          service_covered: item.serviceCovered,
          non_covered_charges: item.nonCoveredCharges,
          in_network: item.inNetwork,
        })),
      };
      const res = await fetch(`${API_BASE_URL}/api/claim-readiness`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Re-check failed.");
      const data = await res.json();
      setReadiness(data);
      setReadinessInput({ ...readinessInput, ...payload });
      toast.success("Readiness re-checked successfully");
    } catch (err) {
      toast.error(err.message || "Re-check failed.");
    } finally {
      setRecheckLoading(false);
    }
  };

  // --- Override helpers ---
  const handleOverrideChange = (field, value) => {
    setClaimOverrides((prev) => ({ ...prev, [field]: value }));
  };

  const resetOverrides = () => {
    setClaimOverrides({});
    // Reset line items to original from readinessInput
    if (readinessInput?.line_items) {
      setLineItems(
        readinessInput.line_items.map((li) => ({
          lineNumber: li.line_number,
          cptCode: li.cpt_code || "",
          modifier: li.modifier || "",
          icdCode: li.icd_code || "",
          diagnosisPointer: li.diagnosis_pointer || "",
          placeOfService: li.place_of_service || "",
          charges: li.charges || 0,
          serviceCovered: li.service_covered || false,
          nonCoveredCharges: li.non_covered_charges || false,
          inNetwork: li.in_network || false,
        }))
      );
    }
  };

  // --- Line item helpers ---
  const updateLineItem = (index, field, value) => {
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const addLineItem = () => {
    if (lineItems.length >= 50) return;
    setLineItems((prev) => [
      ...prev,
      {
        lineNumber: prev.length + 1,
        cptCode: "", modifier: "", icdCode: "", diagnosisPointer: "",
        placeOfService: "", charges: 0,
        serviceCovered: false, nonCoveredCharges: false, inNetwork: false,
      },
    ]);
    setExpandedLines((prev) => [...prev, true]);
  };

  const removeLineItem = (index) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) =>
      prev.filter((_, i) => i !== index).map((item, i) => ({ ...item, lineNumber: i + 1 }))
    );
    setExpandedLines((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleLineExpanded = (index) => {
    setExpandedLines((prev) => {
      const next = [...prev];
      next[index] = !next[index];
      return next;
    });
  };

  // --- Fix Now: scroll to field and switch tab ---
  const handleFixNow = (error) => {
    const fk = error.fieldKey;
    // Determine which tab contains this field
    const patientFields = [
      "patient_first_name", "patient_last_name", "patient_dob",
      "patient_address", "patient_city", "patient_state", "patient_zip", "patient_phone",
    ];
    const insuranceFields = ["payer", "member_id", "payer_id", "group_number", "plan_type"];
    const providerFields = [
      "rendering_provider_name", "rendering_provider_npi",
      "ordering_provider_name", "ordering_provider_npi",
      "clia_number", "subscriber_name", "subscriber_member_id",
      "other_subscriber_member_id",
    ];
    const lineFields = [
      "cpt_code", "modifier", "icd_code", "diagnosis_pointer",
      "place_of_service", "charges", "service_covered", "non_covered_charges", "in_network",
    ];

    if (patientFields.includes(fk)) {
      setActiveTab("patient");
    } else if (insuranceFields.includes(fk)) {
      setActiveTab("insurance");
    } else if (providerFields.includes(fk)) {
      setActiveTab("provider");
    } else if (lineFields.includes(fk) || error.lineNumber) {
      setActiveTab("coverage");
      if (error.lineNumber) {
        const idx = error.lineNumber - 1;
        setExpandedLines((prev) => {
          const next = [...prev];
          next[idx] = true;
          return next;
        });
      }
    } else if (fk === "member_eligible_at_service" || fk === "duplicate_claim") {
      setActiveTab("coverage");
    }

    // Scroll to the field after a brief delay for tab switch
    setTimeout(() => {
      const el = document.querySelector(`[data-field="${fk}"]`) ||
        (error.lineNumber ? document.querySelector(`[data-field="${fk}_${error.lineNumber}"]`) : null);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus?.();
      }
    }, 200);

    toast.info(`Navigate to: ${error.action}`);
  };

  // --- Navigate to dashboard ---
  const goToDashboard = () => {
    if (readiness) {
      setView("dashboard");
    }
  };

  const hasData = !!readiness;

  return (
    <Layout>
      <Toaster position="top-center" richColors />

      {view === "dashboard" && hasData ? (
        <>
          <div className="mb-4">
            <button
              onClick={() => setView("upload")}
              className="text-sm font-medium text-blue-600 hover:text-blue-800 flex items-center gap-1"
            >
              <ArrowLeft className="w-4 h-4" />
              Upload New Claim
            </button>
          </div>

          <ClaimHeader
            claim={{
              ...effectiveClaim,
              status: readiness.readiness_status === "Ready" ? "ready" : "needs_review",
              totalAmount: totalCharges,
              readinessScore: readinessStats.readinessScore,
            }}
          />

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            <div className="xl:col-span-2 space-y-6">
              <ClaimSummary
                claim={{
                  readinessScore: readinessStats.readinessScore,
                  errors,
                }}
              />

              {/* Tabs for sections */}
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="flex border-b border-slate-200 overflow-x-auto">
                  {[
                    { id: "overview", label: "Errors & Fixes" },
                    { id: "patient", label: "Patient" },
                    { id: "insurance", label: "Insurance" },
                    { id: "coverage", label: "Line Items" },
                    { id: "provider", label: "Provider" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-5 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                        activeTab === tab.id
                          ? "text-blue-600 border-b-2 border-blue-600 bg-blue-50/50"
                          : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="p-6">
                  {activeTab === "overview" && (
                    <ErrorList errors={errors} onFixNow={handleFixNow} />
                  )}

                  {activeTab === "patient" && effectiveClaim && (
                    <PatientDetailsForm
                      claim={effectiveClaim}
                      onOverrideChange={handleOverrideChange}
                      onRecheck={handleRecheck}
                      onReset={resetOverrides}
                      recheckLoading={recheckLoading}
                      checks={effectiveChecks}
                    />
                  )}

                  {activeTab === "insurance" && effectiveClaim && (
                    <InsuranceSection
                      claim={effectiveClaim}
                      onOverrideChange={handleOverrideChange}
                      checks={effectiveChecks}
                    />
                  )}

                  {activeTab === "coverage" && (
                    <ClaimCoverageSection
                      claim={effectiveClaim}
                      lineItems={lineItems}
                      expandedLines={expandedLines}
                      onUpdateLineItem={updateLineItem}
                      onToggleExpanded={toggleLineExpanded}
                      onAddLineItem={addLineItem}
                      onRemoveLineItem={removeLineItem}
                      onOverrideChange={handleOverrideChange}
                      checks={effectiveChecks}
                      lineSummaries={readiness?.line_summaries || []}
                    />
                  )}

                  {activeTab === "provider" && effectiveClaim && (
                    <ProviderSubscriberSection
                      claim={effectiveClaim}
                      onOverrideChange={handleOverrideChange}
                      checks={effectiveChecks}
                    />
                  )}
                </div>

                {/* Re-check readiness button */}
                <div className="px-6 pb-6 pt-2 border-t border-slate-100 flex items-center gap-4">
                  <button
                    onClick={handleRecheck}
                    disabled={recheckLoading}
                    className="px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60 flex items-center gap-2"
                  >
                    {recheckLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Checking...
                      </>
                    ) : (
                      "Re-check Readiness"
                    )}
                  </button>
                  <button
                    onClick={resetOverrides}
                    className="px-4 py-2.5 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    Reset to uploaded values
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Claim Details Sidebar */}
            <div className="xl:col-span-1">
              <ClaimDetailsSidebar
                claim={effectiveClaim}
                lineItems={lineItems}
                lineSummaries={readiness?.line_summaries || []}
                eligibility={eligibility}
                totalCharges={totalCharges}
              />
            </div>
          </div>
        </>
      ) : (
        /* Upload View */
        <div className="max-w-4xl mx-auto py-12">
          <div className="mb-8 text-center">
            <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-blue-100 shadow-sm">
              <Upload className="w-8 h-8" />
            </div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">
              Upload Claims
            </h1>
            <p className="text-slate-600 max-w-lg mx-auto">
              Import your claim data to instantly check for coding errors,
              eligibility issues, and compliance risks.
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 relative z-10">
            <FileUploader onUploadComplete={handleUploadComplete} />
          </div>

          {loading && (
            <div className="mt-8 text-center flex items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin" />
              Processing claim...
            </div>
          )}

          {errorMessage && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {errorMessage}
            </div>
          )}

          {hasData && !loading && (
            <div className="mt-8 text-center space-y-3">
              <button
                onClick={goToDashboard}
                className="px-6 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                View Claim Dashboard
              </button>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}
