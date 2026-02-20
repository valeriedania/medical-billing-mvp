"use client";

import { useEffect, useRef, useState } from "react";
import ClaimSummaryPanel from "./ClaimSummaryPanel";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

const MAX_LINE_ITEMS = 50; // matches backend config.MAX_LINE_ITEMS_PER_CLAIM

export default function Home() {
  const [patientName, setPatientName] = useState("");
  const [patientDob, setPatientDob] = useState("");
  const [payer, setPayer] = useState("");
  const [memberId, setMemberId] = useState("");
  const [planType, setPlanType] = useState("");
  const [dateOfService, setDateOfService] = useState("");
  const [lineItems, setLineItems] = useState([
    { lineNumber: 1, cptCode: "", modifier: "", icdCode: "", diagnosisPointer: "",
      serviceCovered: false, nonCoveredCharges: false, inNetwork: false },
  ]);
  const [expandedLines, setExpandedLines] = useState([true]);
  const [memberEligibleAtService, setMemberEligibleAtService] = useState(false);
  const [orderingProviderName, setOrderingProviderName] = useState("");
  const [orderingProviderNpi, setOrderingProviderNpi] = useState("");
  const [cliaNumber, setCliaNumber] = useState("");
  const [feeScheduleOk, setFeeScheduleOk] = useState(false);
  const [diagnosisProcedureMatch, setDiagnosisProcedureMatch] = useState(false);
  const [cptSupportedByDiagnosis, setCptSupportedByDiagnosis] = useState(false);
  const [ndcNumber, setNdcNumber] = useState("");
  const [subscriberName, setSubscriberName] = useState("");
  const [subscriberMemberId, setSubscriberMemberId] = useState("");
  const [otherSubscriberMemberId, setOtherSubscriberMemberId] = useState("");
  const [payerId, setPayerId] = useState("");
  const [planValid, setPlanValid] = useState(false);
  const [duplicateClaim, setDuplicateClaim] = useState(false);
  const [eligibility, setEligibility] = useState(null);
  const [checklist, setChecklist] = useState([]);
  const [denialRisk, setDenialRisk] = useState(null);
  const [verdict, setVerdict] = useState(null);
  const [followUpStatus, setFollowUpStatus] = useState("not_submitted");
  const [followUpUpdatedAt, setFollowUpUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadUiError, setUploadUiError] = useState(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const fileInputRef = useRef(null);
  const [sessionId, setSessionId] = useState(null);
  const [lastReadinessPayload, setLastReadinessPayload] = useState(null);
  const [readinessCheckedAt, setReadinessCheckedAt] = useState(null);
  const [rerunLoading, setRerunLoading] = useState(false);
  const [rerunError, setRerunError] = useState("");
  const [parsedClaim, setParsedClaim] = useState(null);
  const [claimOverrides, setClaimOverrides] = useState({});
  const [patientIssues, setPatientIssues] = useState({});
  const [patientWarnings, setPatientWarnings] = useState({});
  const [patientBanner, setPatientBanner] = useState("error");
  const [insuranceIssues, setInsuranceIssues] = useState({});
  const [recheckLoading, setRecheckLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [validationShown, setValidationShown] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [showAllErrors, setShowAllErrors] = useState(false);

  const logEvent = (eventName, metadata = {}, overrideSessionId = null) => {
    const id = overrideSessionId || sessionId;
    fetch(`${API_BASE_URL}/api/telemetry/log`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_name: eventName,
        session_id: id,
        metadata,
      }),
      keepalive: true,
    }).catch(() => {});
  };

  const submitFeedback = (message, metadata = {}) => {
    fetch(`${API_BASE_URL}/api/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        session_id: sessionId,
        metadata,
      }),
      keepalive: true,
    }).catch(() => {});
  };

  const formatTimestamp = (value) =>
    new Date(value).toLocaleString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const applyReadiness = (readiness) => {
    const checkItems = (readiness.checks || []).map((c, index) => ({
      id: index,
      checkName: c.check_name,
      description: c.description,
      passed: c.passed,
      priority: c.priority,
      lineNumber: c.line_number || null,
      fixSuggestion: c.fix_suggestion,
    }));
    setDenialRisk(readiness.denial_risk);
    setChecklist(checkItems);
    const hasHighFail = checkItems.some(
      (c) => !c.passed && c.priority === "high"
    );
    setVerdict(hasHighFail ? "not_ready" : "ready");
    setReadinessCheckedAt(formatTimestamp(Date.now()));
    const patientFieldMap = {
      patient_dob_present: "dob",
      patient_address_present: "address1",
    };
    const errors = {};
    const warnings = {};
    checkItems.forEach((c) => {
      const field = patientFieldMap[c.checkName];
      if (!field || c.passed) return;
      if (c.priority === "high") {
        errors[field] = c.description;
      } else {
        warnings[field] = c.description;
      }
    });
    setPatientIssues(errors);
    setPatientWarnings(warnings);
    setPatientBanner(Object.keys(errors).length ? "error" : "success");
    const insErrors = {};
    checkItems.forEach((c) => {
      if (c.passed || c.lineNumber === null) return;
      const ln = c.lineNumber;
      if (c.checkName === "modifier_valid_format") {
        insErrors[`modifier_${ln}`] = c.description;
      }
      if (c.checkName === "diagnosis_pointer_present") {
        insErrors[`diagnosisPointer_${ln}`] = c.description;
      }
    });
    lineItems.forEach((item) => {
      if (item.icdCode && !item.diagnosisPointer) {
        insErrors[`diagnosisPointer_${item.lineNumber}`] = "Diagnosis pointer is required when an ICD-10 code is provided";
      }
    });
    setInsuranceIssues(insErrors);
    setValidationShown(true);
  };

  const buildParsedClaim = (payload) => {
    const nameParts = payload.patient?.name?.trim().split(/\s+/) || [];
    const firstName = nameParts.shift() || "";
    const lastName = nameParts.join(" ");
    return {
      firstName,
      lastName,
      dob: payload.patient?.date_of_birth || "",
      sex: "",
      address1: payload.readiness_input?.patient_address || "",
      city: payload.readiness_input?.patient_city || "",
      state: payload.readiness_input?.patient_state || "",
      zip: payload.readiness_input?.patient_zip || "",
      phone: payload.readiness_input?.patient_phone || "",
    };
  };

  const effectiveClaim = parsedClaim
    ? {
        ...parsedClaim,
        ...claimOverrides,
      }
    : null;

  const handleOverrideChange = (field, value) => {
    setClaimOverrides((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const runPatientRecheck = async () => {
    if (!lastReadinessPayload || !effectiveClaim) {
      return;
    }
    setRecheckLoading(true);
    try {
      const payload = {
        ...lastReadinessPayload,
        patient_dob: effectiveClaim.dob || null,
        patient_address: effectiveClaim.address1 || null,
        patient_city: effectiveClaim.city || null,
        patient_state: effectiveClaim.state || null,
        patient_zip: effectiveClaim.zip || null,
        patient_phone: effectiveClaim.phone || null,
      };
      await runReadiness(payload, "patient_recheck");
    } finally {
      setRecheckLoading(false);
    }
  };

  const resetPatientOverrides = () => {
    setClaimOverrides({});
    setPatientIssues({});
    setPatientWarnings({});
    setPatientBanner("error");
    setValidationShown(false);
  };

  const updateLineItem = (index, field, value) => {
    setLineItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const addLineItem = () => {
    if (lineItems.length >= MAX_LINE_ITEMS) return;
    setLineItems(prev => [...prev, {
      lineNumber: prev.length + 1, cptCode: "", modifier: "", icdCode: "", diagnosisPointer: "",
      serviceCovered: false, nonCoveredCharges: false, inNetwork: false,
    }]);
    setExpandedLines(prev => [...prev, true]);
  };

  const removeLineItem = (index) => {
    if (lineItems.length <= 1) return;
    setLineItems(prev => prev.filter((_, i) => i !== index).map((item, i) => ({ ...item, lineNumber: i + 1 })));
    setExpandedLines(prev => prev.filter((_, i) => i !== index));
  };

  const getLineStatus = (lineNumber) => {
    const lineChecks = checklist.filter(c => c.lineNumber === lineNumber);
    if (!lineChecks.length) return null;
    if (lineChecks.some(c => !c.passed && c.priority === "high")) return "error";
    if (lineChecks.some(c => !c.passed)) return "warning";
    if (lineChecks.every(c => c.passed)) return "pass";
    return "incomplete";
  };

  const toggleLineExpanded = (index) => {
    setExpandedLines(prev => {
      const next = [...prev];
      next[index] = !next[index];
      return next;
    });
  };

  const readinessStats = (() => {
    const total = checklist.length || 0;
    const passed = checklist.filter((c) => c.passed).length;
    const readinessScore = total ? Math.round((passed / total) * 100) : 0;
    const highPriority = checklist.filter(
      (c) => !c.passed && c.priority === "high"
    ).length;
    const warnings = checklist.filter(
      (c) => !c.passed && c.priority === "warning"
    ).length;
    return { readinessScore, highPriority, warnings };
  })();

  const checklistStats = (() => {
    const total = checklist.length;
    const passed = checklist.filter((c) => c.passed).length;
    const failed = checklist.filter((c) => !c.passed).length;
    return { total, passed, failed };
  })();

  const runReadiness = async (payload, source) => {
    const readinessResponse = await fetch(
      `${API_BASE_URL}/api/claim-readiness`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    if (!readinessResponse.ok) {
      throw new Error("Unable to run claim readiness check.");
    }

    const readiness = await readinessResponse.json();
    applyReadiness(readiness);
    logEvent("readiness_run_succeeded", {
      denial_risk: readiness.denial_risk,
      source,
    });
    return readiness;
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    setLoading(true);
    setErrorMessage("");
    logEvent("verify_clicked");

    try {
      const patientResponse = await fetch(`${API_BASE_URL}/api/patients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: patientName,
          date_of_birth: patientDob,
        }),
      });

      if (!patientResponse.ok) {
        throw new Error("Unable to create patient record.");
      }

      const patient = await patientResponse.json();

      const insuranceResponse = await fetch(`${API_BASE_URL}/api/insurance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payer,
          member_id: memberId,
          plan_type: planType,
        }),
      });

      if (!insuranceResponse.ok) {
        throw new Error("Unable to save insurance information.");
      }

      const insurance = await insuranceResponse.json();

      const readinessPayload = {
        patient_id: patient.id,
        insurance_id: insurance.id,
        date_of_service: dateOfService || new Date().toISOString().slice(0, 10),
        line_items: lineItems.map(item => ({
          line_number: item.lineNumber,
          cpt_code: item.cptCode || null,
          modifier: item.modifier || null,
          icd_code: item.icdCode || null,
          diagnosis_pointer: item.diagnosisPointer || null,
          service_covered: item.serviceCovered,
          non_covered_charges: item.nonCoveredCharges,
          in_network: item.inNetwork,
        })),
        member_eligible_at_service: memberEligibleAtService,
        ordering_provider_name: orderingProviderName || null,
        ordering_provider_npi: orderingProviderNpi || null,
        clia_number: cliaNumber || null,
        fee_schedule_ok: feeScheduleOk,
        diagnosis_procedure_match: diagnosisProcedureMatch,
        cpt_supported_by_diagnosis: cptSupportedByDiagnosis,
        ndc_number: ndcNumber || null,
        subscriber_name: subscriberName || null,
        subscriber_member_id: subscriberMemberId || null,
        other_subscriber_member_id: otherSubscriberMemberId || null,
        payer_id: payerId || null,
        plan_valid: planValid,
        duplicate_claim: duplicateClaim,
      };

      setLastReadinessPayload(readinessPayload);
      const readiness = await runReadiness(readinessPayload, "manual");
      logEvent("readiness_success", { denial_risk: readiness.denial_risk });

      const eligibilityResponse = await fetch(
        `${API_BASE_URL}/api/verify-eligibility`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            member_id: memberId,
            insurance_name: payer,
            group_number: null,
          }),
        }
      );

      if (!eligibilityResponse.ok) {
        throw new Error("Unable to verify eligibility.");
      }

      const eligibilityData = await eligibilityResponse.json();
      setEligibility({
        coverageStatus: eligibilityData.status,
        copay: eligibilityData.copay ? `$${eligibilityData.copay}` : "—",
        deductibleRemaining: eligibilityData.deductible_remaining
          ? `$${eligibilityData.deductible_remaining}`
          : "—",
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
      logEvent("readiness_error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const existingSession =
      window.localStorage.getItem("claimready.sessionId") || null;
    const newSession =
      existingSession ||
      (window.crypto?.randomUUID?.() ||
        `session_${Date.now()}_${Math.random().toString(16).slice(2)}`);
    if (!existingSession) {
      window.localStorage.setItem("claimready.sessionId", newSession);
    }
    setSessionId(newSession);
    logEvent("page_loaded", {}, newSession);
    const savedStatus = window.localStorage.getItem("claimready.followupStatus");
    const savedUpdatedAt = window.localStorage.getItem(
      "claimready.followupUpdatedAt"
    );
    if (savedStatus) {
      setFollowUpStatus(savedStatus);
    }
    if (savedUpdatedAt) {
      setFollowUpUpdatedAt(savedUpdatedAt);
    }

    const params = new URLSearchParams(window.location.search);
    const feedbackMessage = params.get("feedback");
    if (feedbackMessage) {
      submitFeedback(feedbackMessage, { source: "query_param" });
      params.delete("feedback");
      const next = window.location.pathname;
      const query = params.toString();
      window.history.replaceState(
        {},
        document.title,
        query ? `${next}?${query}` : next
      );
    }
  }, []);

  const handleFollowUpChange = (event) => {
    const nextStatus = event.target.value;
    const formatted = new Date().toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
    setFollowUpStatus(nextStatus);
    setFollowUpUpdatedAt(formatted);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("claimready.followupStatus", nextStatus);
      window.localStorage.setItem("claimready.followupUpdatedAt", formatted);
    }
    logEvent("followup_status_changed", { status: nextStatus });
  };

  const handleRerunReadiness = async () => {
    if (!lastReadinessPayload) {
      setRerunError("Run a readiness check first.");
      return;
    }
    setRerunLoading(true);
    setRerunError("");
    logEvent("readiness_rerun_started");

    try {
      // Rebuild payload from current form state, keeping server-assigned IDs
      const freshPayload = {
        patient_id: lastReadinessPayload.patient_id,
        insurance_id: lastReadinessPayload.insurance_id,
        date_of_service: dateOfService || new Date().toISOString().slice(0, 10),
        line_items: lineItems.map(item => ({
          line_number: item.lineNumber,
          cpt_code: item.cptCode || null,
          modifier: item.modifier || null,
          icd_code: item.icdCode || null,
          diagnosis_pointer: item.diagnosisPointer || null,
          service_covered: item.serviceCovered,
          non_covered_charges: item.nonCoveredCharges,
          in_network: item.inNetwork,
        })),
        member_eligible_at_service: memberEligibleAtService,
        ordering_provider_name: orderingProviderName || null,
        ordering_provider_npi: orderingProviderNpi || null,
        clia_number: cliaNumber || null,
        fee_schedule_ok: feeScheduleOk,
        diagnosis_procedure_match: diagnosisProcedureMatch,
        cpt_supported_by_diagnosis: cptSupportedByDiagnosis,
        ndc_number: ndcNumber || null,
        subscriber_name: subscriberName || null,
        subscriber_member_id: subscriberMemberId || null,
        other_subscriber_member_id: otherSubscriberMemberId || null,
        payer_id: payerId || null,
        plan_valid: planValid,
        duplicate_claim: duplicateClaim,
      };
      setLastReadinessPayload(freshPayload);
      await runReadiness(freshPayload, "rerun");
    } catch (error) {
      setRerunError(
        error instanceof Error
          ? error.message
          : "Unable to re-run readiness."
      );
      logEvent("readiness_rerun_failed");
    } finally {
      setRerunLoading(false);
    }
  };

  const handleUpload = async (fileToUpload) => {
    if (!fileToUpload) {
      setUploadError("Please choose a CSV file first.");
      return;
    }
    setUploading(true);
    setUploadError("");
    setUploadSuccess(false);
    logEvent("csv_upload_started");

    try {
      const formData = new FormData();
      formData.append("file", fileToUpload);

      const response = await fetch(
        `${API_BASE_URL}/api/claim-readiness/upload`,
        {
          method: "POST",
          body: formData,
        }
      );

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        if (payload.detail?.code === "INVALID_CSV_FORMAT") {
          setUploadError(
            "This file does not appear to be comma-separated. Please re-export as “CSV (comma-separated)” and try again."
          );
          return;
        }
        if (payload.detail?.code === "INVALID_DATE") {
          setUploadError(payload.detail.message);
          return;
        }
        throw new Error(payload.detail || "Upload failed.");
      }

      const payload = await response.json();
      setPatientName(payload.patient.name);
      setPatientDob(payload.patient.date_of_birth);
      setPayer(payload.insurance.payer);
      setMemberId(payload.insurance.member_id);
      setPlanType(payload.insurance.plan_type);
      setLastReadinessPayload(payload.readiness_input);
      // Populate line items from response
      const ri = payload.readiness_input;
      if (ri.line_items && ri.line_items.length > 0) {
        const items = ri.line_items.map((li) => ({
          lineNumber: li.line_number,
          cptCode: li.cpt_code || "",
          modifier: li.modifier || "",
          icdCode: li.icd_code || "",
          diagnosisPointer: li.diagnosis_pointer || "",
          serviceCovered: li.service_covered || false,
          nonCoveredCharges: li.non_covered_charges || false,
          inNetwork: li.in_network || false,
        }));
        setLineItems(items);
        setExpandedLines(items.map((_, i) => i === 0));
      }
      if (ri.member_eligible_at_service != null) {
        setMemberEligibleAtService(ri.member_eligible_at_service);
      }
      if (ri.date_of_service) setDateOfService(ri.date_of_service);
      const parsed = buildParsedClaim(payload);
      setParsedClaim(parsed);
      setClaimOverrides({});
      setActiveTab("overview");
      setValidationShown(false);
      applyReadiness(payload.readiness);

      const eligibilityResponse = await fetch(
        `${API_BASE_URL}/api/verify-eligibility`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            member_id: payload.insurance.member_id,
            insurance_name: payload.insurance.payer,
            group_number: payload.insurance.group_number || null,
          }),
        }
      );

      if (!eligibilityResponse.ok) {
        throw new Error("Unable to verify eligibility.");
      }

      const eligibilityData = await eligibilityResponse.json();
      setEligibility({
        coverageStatus: eligibilityData.status,
        copay: eligibilityData.copay ? `$${eligibilityData.copay}` : "—",
        deductibleRemaining: eligibilityData.deductible_remaining
          ? `$${eligibilityData.deductible_remaining}`
          : "—",
      });
      setUploadSuccess(true);
      logEvent("csv_upload_succeeded", {
        denial_risk: payload.readiness.denial_risk,
      });
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Upload failed. Please try again."
      );
      logEvent("csv_upload_failed", {
        message: error instanceof Error ? error.message : "unknown_error",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleFileSelect = (selectedFile) => {
    setUploadError("");
    setUploadUiError(null);
    setUploadSuccess(false);

    const isPdf =
      selectedFile.type === "application/pdf" ||
      selectedFile.name.toLowerCase().endsWith(".pdf");
    if (isPdf) {
      setUploadUiError("pdf_detected");
      setUploadFile(null);
      return;
    }

    const isCsv =
      selectedFile.type === "text/csv" ||
      selectedFile.name.toLowerCase().endsWith(".csv");
    if (!isCsv) {
      setUploadUiError("invalid_type");
      setUploadFile(null);
      return;
    }

    setUploadFile(selectedFile);
    handleUpload(selectedFile);
  };

  const handleBrowseClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragActive(false);
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      handleFileSelect(event.dataTransfer.files[0]);
    }
  };


  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">ClaimReady</p>
          <h1>Insurance Eligibility + Claim Readiness</h1>
        </div>
        <div className="header-note">
          Internal tool for a pilot clinic
        </div>
      </header>
      <main>
    <div className="page">
      <section className="card">
        <div className="upload-header">
          <h2>Upload Claims</h2>
          <p className="upload-subtext">
            Import your claim data to instantly check for coding errors,
            eligibility issues, and compliance risks.
          </p>
        </div>
        <div className="upload-shell">
          <div className="upload-label-row">
            <span>Upload claim file (CSV)</span>
            <span className="upload-info" aria-label="Upload info">
              <span className="tooltip-text">
                <span>CSV files allow for instant data validation.</span>
                <span>PDF parsing is currently in beta development.</span>
              </span>
              i
            </span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="upload-hidden-input"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                handleFileSelect(file);
              }
            }}
          />
          <div
            className={`upload-dropzone ${
              isDragActive ? "is-dragging" : ""
            } ${uploadUiError ? "has-error" : ""} ${
              uploadFile ? "has-file" : ""
            }`}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragActive(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              setIsDragActive(false);
            }}
            onDrop={handleDrop}
            onClick={!uploadFile && !uploadUiError ? handleBrowseClick : undefined}
          >
            {uploadFile ? (
              <div className="upload-file-row">
                <div>
                  <p className="upload-file-name">{uploadFile.name}</p>
                  <p className="upload-file-meta">
                    {(uploadFile.size / 1024).toFixed(0)} KB · Ready for
                    validation
                  </p>
                </div>
                <div className="upload-actions">
                  {uploading ? (
                    <span className="upload-status">Uploading...</span>
                  ) : uploadSuccess ? (
                    <span className="upload-success">Uploaded</span>
                  ) : null}
                  <button
                    className="upload-remove"
                    type="button"
                    onClick={() => {
                      setUploadFile(null);
                      setUploadError("");
                      setUploadSuccess(false);
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : uploadUiError === "pdf_detected" ? (
              <div className="upload-error-state">
                <h3>We can&apos;t process PDFs just yet</h3>
                <p>
                  We know it’s easier to upload the PDF, but our validation
                  engine needs the raw data from a CSV to be accurate. Please
                  export as CSV from your billing system.
                </p>
                <div className="upload-error-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={handleBrowseClick}
                  >
                    Select CSV File
                  </button>
                  <button
                    className="upload-remove"
                    type="button"
                    onClick={() => setUploadUiError(null)}
                  >
                    Cancel
                  </button>
                </div>
                <div className="upload-coming-soon">
                  <span>Coming Soon</span>
                  <p>PDF data extraction is on our roadmap</p>
                </div>
              </div>
            ) : (
              <div className="upload-idle">
                <h3>Drag and drop your claim file</h3>
                <p>
                  Or <span>browse files</span> to upload
                </p>
                <div className="upload-hint">
                  Supports .csv · Max 10MB
                </div>
              </div>
            )}
          </div>
          {!uploadFile && !uploadUiError ? (
            <div className="upload-helper">
              Export as CSV from your billing system. PDF uploads are coming
              soon.
            </div>
          ) : null}
          {uploadUiError === "invalid_type" ? (
            <p className="error">Only CSV files are supported.</p>
          ) : null}
          {uploadError ? <p className="error">{uploadError}</p> : null}
        </div>
      </section>

      <div className="claim-layout">
        <div className="claim-workspace">
      <section className="tabs-card">
        <div className="tabs-header">
          <div className="tabs">
          {[
            { id: "overview", label: "Overview" },
            { id: "patient", label: "Patient Details" },
            { id: "insurance", label: "Insurance Information" },
          ].map((tab) => {
            const disabled = !parsedClaim && tab.id !== "overview";
            return (
              <button
                key={tab.id}
                className={`tab ${activeTab === tab.id ? "active" : ""}`}
                type="button"
                onClick={() => !disabled && setActiveTab(tab.id)}
                disabled={disabled}
              >
                {tab.label}
              </button>
            );
          })}
          </div>
        </div>
        <div className="tab-content">
          {activeTab === "overview" ? (
            <div className="overview-panel">
              <h3>Overview</h3>
              <p>
                Upload a claim to review readiness issues, then use the tabs to
                fix patient and insurance details.
              </p>
            </div>
          ) : null}

          {activeTab === "patient" && parsedClaim ? (
            <>
              {validationShown && Object.keys(patientIssues).length ? (
                <div
                  className={`alert-panel ${
                    patientBanner === "success" ? "alert-success" : "alert-warning"
                  }`}
                >
                  <span className="alert-icon">
                    {patientBanner === "success" ? "✔" : "⚠"}
                  </span>
                  <div>
                    <p className="alert-title">
                      {patientBanner === "success"
                        ? "All patient demographic issues resolved"
                        : "Patient demographic issues detected"}
                    </p>
                    <p className="alert-subtext">
                      {patientBanner === "success"
                        ? "You may proceed with claim submission."
                        : "Fix the highlighted fields below to proceed."}
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="patient-fix-card tab-card">
                <div className="patient-card-header">
                  <h2>Patient Details</h2>
                </div>
                <div className="patient-group">
                  <div className="patient-row two-col">
                    <div className="patient-field">
                      <label>First Name</label>
                      <input
                        type="text"
                        placeholder="Enter first name"
                        value={effectiveClaim?.firstName ?? ""}
                        onChange={(event) =>
                          handleOverrideChange("firstName", event.target.value)
                        }
                      />
                    </div>
                    <div className="patient-field">
                      <label>Last Name</label>
                      <input
                        type="text"
                        placeholder="Enter last name"
                        value={effectiveClaim?.lastName ?? ""}
                        onChange={(event) =>
                          handleOverrideChange("lastName", event.target.value)
                        }
                      />
                    </div>
                  </div>
                  <div className="patient-row two-col">
                    <div className="patient-field">
                      <label>Date of Birth</label>
                      <input
                        type="date"
                        placeholder="mm/dd/yyyy"
                        value={effectiveClaim?.dob ?? ""}
                        onChange={(event) =>
                          handleOverrideChange("dob", event.target.value)
                        }
                        className={
                          validationShown && patientIssues.dob ? "field-error" : ""
                        }
                      />
                      {validationShown && patientIssues.dob ? (
                        <p className="field-error-text">{patientIssues.dob}</p>
                      ) : null}
                    </div>
                    <div className="patient-field">
                      <label>Sex</label>
                      <select
                        value={effectiveClaim?.sex ?? ""}
                        onChange={(event) =>
                          handleOverrideChange("sex", event.target.value)
                        }
                      >
                        <option value="">Select sex...</option>
                        <option>Male</option>
                        <option>Female</option>
                        <option>Other</option>
                        <option>Unknown</option>
                      </select>
                    </div>
                  </div>
                  <div className="patient-row">
                    <div className="patient-field">
                      <label>Address Line 1</label>
                      <input
                        type="text"
                        placeholder="Enter address line 1"
                        value={effectiveClaim?.address1 ?? ""}
                        onChange={(event) =>
                          handleOverrideChange("address1", event.target.value)
                        }
                        className={
                          validationShown && patientIssues.address1 ? "field-error" : ""
                        }
                      />
                      {validationShown && patientIssues.address1 ? (
                        <p className="field-error-text">
                          {patientIssues.address1}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="patient-row three-col">
                    <div className="patient-field">
                      <label>City</label>
                      <input
                        type="text"
                        placeholder="Enter city"
                        value={effectiveClaim?.city ?? ""}
                        onChange={(event) =>
                          handleOverrideChange("city", event.target.value)
                        }
                        className={
                          validationShown && patientIssues.city ? "field-error" : ""
                        }
                      />
                      {validationShown && patientIssues.city ? (
                        <p className="field-error-text">{patientIssues.city}</p>
                      ) : null}
                    </div>
                    <div className="patient-field">
                      <label>State</label>
                      <select
                        value={effectiveClaim?.state ?? ""}
                        onChange={(event) =>
                          handleOverrideChange("state", event.target.value)
                        }
                        className={
                          validationShown && patientIssues.state ? "field-error" : ""
                        }
                      >
                        <option value="">Select state...</option>
                        {[
                          "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA",
                          "HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
                          "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
                          "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC",
                          "SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"
                        ].map((state) => (
                          <option key={state} value={state}>{state}</option>
                        ))}
                      </select>
                      {validationShown && patientIssues.state ? (
                        <p className="field-error-text">{patientIssues.state}</p>
                      ) : null}
                    </div>
                    <div className="patient-field">
                      <label>ZIP Code</label>
                      <input
                        type="text"
                        placeholder="Enter ZIP code"
                        value={effectiveClaim?.zip ?? ""}
                        onChange={(event) =>
                          handleOverrideChange("zip", event.target.value)
                        }
                        className={
                          validationShown && patientIssues.zip ? "field-error" : ""
                        }
                      />
                      {validationShown && patientIssues.zip ? (
                        <p className="field-error-text">{patientIssues.zip}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="patient-row">
                    <div className="patient-field phone-field">
                      <label className="optional-label">
                        <span>Phone</span>
                        <span>Optional</span>
                      </label>
                      <input
                        type="text"
                        placeholder="Enter phone number"
                        value={effectiveClaim?.phone ?? ""}
                        onChange={(event) =>
                          handleOverrideChange("phone", event.target.value)
                        }
                        className={
                          validationShown && patientWarnings.phone
                            ? "field-warning"
                            : ""
                        }
                      />
                      {validationShown && patientWarnings.phone ? (
                        <p className="field-warning-text">
                          {patientWarnings.phone}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
                <div className="patient-actions">
                  <button
                    className="primary-button"
                    type="button"
                    onClick={runPatientRecheck}
                    disabled={recheckLoading}
                  >
                    {recheckLoading ? "Checking..." : "Re-check readiness"}
                  </button>
                  <button
                    className="reset-button"
                    type="button"
                    onClick={() => {
                      setClaimOverrides(parsedClaim || {});
                      setPatientIssues({});
                      setPatientWarnings({});
                      setPatientBanner("error");
                      setValidationShown(false);
                    }}
                  >
                    ↺ Reset to uploaded values
                  </button>
                </div>
              </div>
            </>
          ) : null}

          {activeTab === "insurance" && parsedClaim ? (
            <form onSubmit={handleVerify} className="insurance-panel">
              <div className="tab-card">
                <div className="patient-card-header">
                  <h2>Insurance Basics</h2>
                </div>
                <div className="insurance-grid-2">
                  <label>
                    Payer
                    <input
                      type="text"
                      placeholder="Enter payer name"
                      value={payer}
                      onChange={(event) => setPayer(event.target.value)}
                    />
                  </label>
                  <label>
                    Member ID
                    <input
                      type="text"
                      placeholder="Enter member ID"
                      value={memberId}
                      onChange={(event) => setMemberId(event.target.value)}
                    />
                  </label>
                </div>
                <div className="insurance-full">
                  <label>
                    Plan Type
                    <select
                      value={planType}
                      onChange={(event) => setPlanType(event.target.value)}
                    >
                      <option value="" disabled>
                        Select plan type
                      </option>
                      <option>PPO</option>
                      <option>HMO</option>
                      <option>EPO</option>
                      <option>Medicare</option>
                      <option>Medicaid</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="tab-card">
                <div className="patient-card-header">
                  <h2>Claim & Coverage</h2>
                </div>
                <div className="insurance-full">
                  <label>
                    Date of Service
                    <input
                      type="date"
                      value={dateOfService}
                      onChange={(event) => setDateOfService(event.target.value)}
                    />
                  </label>
                </div>
                <div className="checkbox-grid" style={{ marginTop: 4 }}>
                  <label className="checkbox-item">
                    <input type="checkbox" checked={memberEligibleAtService} onChange={(e) => setMemberEligibleAtService(e.target.checked)} />
                    Member eligible at time of service
                  </label>
                </div>

                {lineItems.map((item, index) => {
                  const ln = item.lineNumber;
                  const status = getLineStatus(ln);
                  return (
                    <div key={ln} className="line-item-card">
                      <button
                        className="line-item-header"
                        type="button"
                        onClick={() => toggleLineExpanded(index)}
                      >
                        <span>
                          Line {ln} — {item.cptCode || "No CPT"}
                          {status ? (
                            <span className={`line-status-badge ${status}`}>
                              {status === "pass" ? "Pass" : status === "error" ? "Error" : status === "warning" ? "Warning" : "Incomplete"}
                            </span>
                          ) : null}
                        </span>
                        <span className="accordion-toggle">{expandedLines[index] ? "\u25B2" : "\u25BC"}</span>
                      </button>
                      {expandedLines[index] ? (
                        <div className="line-item-body">
                          <div className="insurance-grid-2">
                            <label>
                              CPT Code
                              <input
                                type="text"
                                placeholder="Enter CPT code"
                                value={item.cptCode}
                                onChange={(e) => updateLineItem(index, "cptCode", e.target.value)}
                              />
                            </label>
                            <label>
                              Modifier
                              <input
                                type="text"
                                placeholder="Enter modifier"
                                value={item.modifier}
                                onChange={(e) => updateLineItem(index, "modifier", e.target.value)}
                                className={validationShown && insuranceIssues[`modifier_${ln}`] ? "field-error" : ""}
                              />
                              {validationShown && insuranceIssues[`modifier_${ln}`] ? (
                                <p className="field-error-text">{insuranceIssues[`modifier_${ln}`]}</p>
                              ) : null}
                            </label>
                          </div>
                          <div className="insurance-grid-2">
                            <label>
                              ICD-10 Code
                              <input
                                type="text"
                                placeholder="Enter ICD-10 code"
                                value={item.icdCode}
                                onChange={(e) => updateLineItem(index, "icdCode", e.target.value)}
                              />
                            </label>
                            <label>
                              Diagnosis Pointer
                              <input
                                type="text"
                                placeholder="Enter diagnosis pointer"
                                value={item.diagnosisPointer}
                                onChange={(e) => updateLineItem(index, "diagnosisPointer", e.target.value)}
                                className={validationShown && insuranceIssues[`diagnosisPointer_${ln}`] ? "field-error" : ""}
                              />
                              {validationShown && insuranceIssues[`diagnosisPointer_${ln}`] ? (
                                <p className="field-error-text">{insuranceIssues[`diagnosisPointer_${ln}`]}</p>
                              ) : null}
                            </label>
                          </div>
                          <div className="checkbox-grid">
                            <label className="checkbox-item">
                              <input type="checkbox" checked={item.serviceCovered} onChange={(e) => updateLineItem(index, "serviceCovered", e.target.checked)} />
                              Service covered by benefit plan
                            </label>
                            <label className="checkbox-item">
                              <input type="checkbox" checked={item.nonCoveredCharges} onChange={(e) => updateLineItem(index, "nonCoveredCharges", e.target.checked)} />
                              Non-covered charges present
                            </label>
                            <label className="checkbox-item">
                              <input type="checkbox" checked={item.inNetwork} onChange={(e) => updateLineItem(index, "inNetwork", e.target.checked)} />
                              In-network / primary care provider
                            </label>
                          </div>
                          {lineItems.length > 1 ? (
                            <div className="line-item-actions">
                              <button type="button" className="remove-line-btn" onClick={() => removeLineItem(index)}>Remove Line</button>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                {lineItems.length < MAX_LINE_ITEMS ? (
                  <button type="button" className="add-line-btn" onClick={addLineItem}>+ Add Line Item</button>
                ) : null}
              </div>

              <div className="tab-card">
                <div className="patient-card-header">
                  <h2>Provider & Subscriber</h2>
                </div>
                <div className="insurance-grid-2">
                  <label>
                    Ordering/Referring Provider Name
                    <input
                      type="text"
                      placeholder="Enter provider name"
                      value={orderingProviderName}
                      onChange={(event) =>
                        setOrderingProviderName(event.target.value)
                      }
                    />
                  </label>
                  <label>
                    Ordering/Referring Provider NPI
                    <input
                      type="text"
                      placeholder="Enter provider NPI"
                      value={orderingProviderNpi}
                      onChange={(event) =>
                        setOrderingProviderNpi(event.target.value)
                      }
                    />
                  </label>
                </div>
                <div className="insurance-full">
                  <label>
                    CLIA Number
                    <input
                      type="text"
                      placeholder="Enter CLIA number"
                      value={cliaNumber}
                      onChange={(event) => setCliaNumber(event.target.value)}
                    />
                  </label>
                </div>
                <div className="card-divider" />
                <div className="insurance-grid-2">
                  <label>
                    Subscriber Name
                    <input
                      type="text"
                      placeholder="Enter subscriber name"
                      value={subscriberName}
                      onChange={(event) =>
                        setSubscriberName(event.target.value)
                      }
                    />
                  </label>
                  <label>
                    Subscriber Member ID
                    <input
                      type="text"
                      placeholder="Enter subscriber member ID"
                      value={subscriberMemberId}
                      onChange={(event) =>
                        setSubscriberMemberId(event.target.value)
                      }
                    />
                  </label>
                  <label>
                    Other Subscriber Member ID
                    <input
                      type="text"
                      placeholder="Enter other subscriber ID"
                      value={otherSubscriberMemberId}
                      onChange={(event) =>
                        setOtherSubscriberMemberId(event.target.value)
                      }
                    />
                  </label>
                  <label>
                    Payer ID
                    <input
                      type="text"
                      placeholder="Enter payer ID"
                      value={payerId}
                      onChange={(event) => setPayerId(event.target.value)}
                    />
                  </label>
                </div>
                <div className="insurance-checkbox-row">
                  <label className="checkbox-item">
                    <input
                      type="checkbox"
                      checked={duplicateClaim}
                      onChange={(event) =>
                        setDuplicateClaim(event.target.checked)
                      }
                    />
                    Possible duplicate claim
                  </label>
                </div>
                <div className="insurance-actions">
                  <button className="primary-button" type="submit">
                    Verify Insurance
                  </button>
                </div>
              </div>
            </form>
          ) : null}
        </div>
      </section>
        </div>

        <div className="claim-summary">
          <ClaimSummaryPanel
            verdict={verdict}
            readinessStats={readinessStats}
            readinessCheckedAt={readinessCheckedAt}
            lastReadinessPayload={lastReadinessPayload}
            rerunLoading={rerunLoading}
            handleRerunReadiness={handleRerunReadiness}
            checklist={checklist}
            checklistStats={checklistStats}
            checklistOpen={checklistOpen}
            setChecklistOpen={setChecklistOpen}
            showAllErrors={showAllErrors}
            setShowAllErrors={setShowAllErrors}
            followUpStatus={followUpStatus}
            handleFollowUpChange={handleFollowUpChange}
            followUpUpdatedAt={followUpUpdatedAt}
            errorMessage={errorMessage}
          />
        </div>
      </div>
    </div>
      </main>
    </div>
  );
}
