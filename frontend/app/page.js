"use client";

import { useEffect, useRef, useState } from "react";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

export default function Home() {
  const [patientName, setPatientName] = useState("");
  const [patientDob, setPatientDob] = useState("");
  const [payer, setPayer] = useState("");
  const [memberId, setMemberId] = useState("");
  const [planType, setPlanType] = useState("");
  const [dateOfService, setDateOfService] = useState("");
  const [cptCode, setCptCode] = useState("");
  const [icdCode, setIcdCode] = useState("");
  const [modifier, setModifier] = useState("");
  const [diagnosisPointer, setDiagnosisPointer] = useState("");
  const [memberEligibleAtService, setMemberEligibleAtService] = useState(false);
  const [benefitCovered, setBenefitCovered] = useState(false);
  const [nonCoveredCharges, setNonCoveredCharges] = useState(false);
  const [inNetworkProvider, setInNetworkProvider] = useState(false);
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
    const readinessRules = readiness.rules.map((rule, index) => ({
      id: index,
      code: rule.code,
      message: rule.message,
      fixGuidance: rule.fix_guidance,
      helpLink: rule.help_link,
      status: rule.status,
      severity: rule.severity,
    }));
    setDenialRisk(readiness.denial_risk);
    setChecklist(readinessRules);
    const hasBlocker = readinessRules.some(
      (rule) => rule.status === "fail" && rule.severity === "blocker"
    );
    const hasWarnings = readinessRules.some(
      (rule) => rule.status === "fail" && rule.severity === "warning"
    );
    setVerdict(hasBlocker ? "not_ready" : hasWarnings ? "warning" : "ready");
    setReadinessCheckedAt(formatTimestamp(Date.now()));
    const patientFieldMap = {
      patient_dob_present: "dob",
      patient_address_present: "address1",
      patient_city_present: "city",
      patient_state_present: "state",
      patient_zip_present: "zip",
      patient_phone_present: "phone",
    };
    const errors = {};
    const warnings = {};
    readinessRules.forEach((rule) => {
      const field = patientFieldMap[rule.rule_name];
      if (!field || rule.status !== "fail") {
        return;
      }
      if (rule.severity === "blocker") {
        errors[field] = rule.message;
      } else {
        warnings[field] = rule.message;
      }
    });
    setPatientIssues(errors);
    setPatientWarnings(warnings);
    setPatientBanner(Object.keys(errors).length ? "error" : "success");
    const insuranceFieldMap = {
      modifier_present: "modifier",
    };
    const insErrors = {};
    readinessRules.forEach((rule) => {
      const field = insuranceFieldMap[rule.code];
      if (!field || rule.status !== "fail") {
        return;
      }
      insErrors[field] = rule.message;
    });
    if (icdCode && !diagnosisPointer) {
      insErrors.diagnosisPointer = "Diagnosis pointer is required when an ICD-10 code is provided";
    }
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

  const readinessStats = (() => {
    const total = checklist.length || 0;
    const passed = checklist.filter((item) => item.status === "pass").length;
    const readinessScore = total ? Math.round((passed / total) * 100) : 0;
    const highPriority = checklist.filter(
      (item) => item.status === "fail" && item.severity === "blocker"
    ).length;
    const warnings = checklist.filter(
      (item) => item.status === "fail" && item.severity === "warning"
    ).length;
    return { readinessScore, highPriority, warnings };
  })();

  const checklistStats = (() => {
    const total = checklist.length;
    const passed = checklist.filter((item) => item.status === "pass").length;
    const failed = checklist.filter((item) => item.status === "fail").length;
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
        cpt_code: cptCode || null,
        icd_code: icdCode || null,
        modifier: modifier || null,
        diagnosis_pointer: diagnosisPointer || null,
        member_eligible_at_service: memberEligibleAtService,
        benefit_covered: benefitCovered,
        non_covered_charges: nonCoveredCharges,
        in_network_provider: inNetworkProvider,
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
      await runReadiness(lastReadinessPayload, "rerun");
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

      <section className="readiness-summary">
        <div
          className={`summary-pill ${
            verdict === "not_ready"
              ? "pill-not-ready"
              : verdict === "warning"
              ? "pill-warning"
              : "pill-ready"
          }`}
        >
          {verdict === "not_ready"
            ? "Not Ready"
            : verdict === "warning"
            ? "Ready with Warnings"
            : "Ready"}
        </div>
        <div className="summary-item">
          <span className="summary-label">Readiness Score</span>
          <span className="summary-value">
            {readinessStats.readinessScore}%
          </span>
        </div>
        <div className="summary-item">
          <span className="summary-label">High Priority</span>
          <span className="summary-value">{readinessStats.highPriority}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Warnings</span>
          <span className="summary-value">{readinessStats.warnings}</span>
        </div>
        <button
          className="primary-button"
          type="button"
          onClick={handleRerunReadiness}
          disabled={!lastReadinessPayload || rerunLoading}
        >
          {rerunLoading ? "Re-checking..." : "Re-check readiness"}
        </button>
      </section>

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
                  <h2>Claim Details</h2>
                </div>
                <div className="insurance-grid-3">
                  <label>
                    Date of Service
                    <input
                      type="date"
                      value={dateOfService}
                      onChange={(event) => setDateOfService(event.target.value)}
                    />
                  </label>
                  <label>
                    CPT Code
                    <input
                      type="text"
                      placeholder="Enter CPT code"
                      value={cptCode}
                      onChange={(event) => setCptCode(event.target.value)}
                    />
                  </label>
                  <label>
                    Modifier
                    <input
                      type="text"
                      placeholder="Enter modifier"
                      value={modifier}
                      onChange={(event) => setModifier(event.target.value)}
                      className={
                        validationShown && insuranceIssues.modifier
                          ? "field-error"
                          : ""
                      }
                    />
                    {validationShown && insuranceIssues.modifier ? (
                      <p className="field-error-text">
                        {insuranceIssues.modifier}
                      </p>
                    ) : null}
                  </label>
                </div>
                <div className="insurance-grid-3">
                  <label>
                    ICD-10 Code
                    <input
                      type="text"
                      placeholder="Enter ICD-10 code"
                      value={icdCode}
                      onChange={(event) => setIcdCode(event.target.value)}
                    />
                  </label>
                  <label>
                    Diagnosis Pointer
                    <input
                      type="text"
                      placeholder="Enter diagnosis pointer"
                      value={diagnosisPointer}
                      onChange={(event) =>
                        setDiagnosisPointer(event.target.value)
                      }
                      className={
                        validationShown && insuranceIssues.diagnosisPointer
                          ? "field-error"
                          : ""
                      }
                    />
                    {validationShown && insuranceIssues.diagnosisPointer ? (
                      <p className="field-error-text">
                        {insuranceIssues.diagnosisPointer}
                      </p>
                    ) : null}
                  </label>
                </div>
              </div>

              <div className="tab-card">
                <div className="patient-card-header">
                  <h2>Eligibility & Coverage</h2>
                </div>
                <div className="checkbox-grid">
                  <label className="checkbox-item">
                    <input
                      type="checkbox"
                      checked={memberEligibleAtService}
                      onChange={(event) =>
                        setMemberEligibleAtService(event.target.checked)
                      }
                    />
                    Member eligible at time of service
                  </label>
                  <label className="checkbox-item">
                    <input
                      type="checkbox"
                      checked={benefitCovered}
                      onChange={(event) => setBenefitCovered(event.target.checked)}
                    />
                    Service covered by benefit plan
                  </label>
                  <label className="checkbox-item">
                    <input
                      type="checkbox"
                      checked={nonCoveredCharges}
                      onChange={(event) =>
                        setNonCoveredCharges(event.target.checked)
                      }
                    />
                    Non-covered charges present
                  </label>
                  <label className="checkbox-item">
                    <input
                      type="checkbox"
                      checked={inNetworkProvider}
                      onChange={(event) =>
                        setInNetworkProvider(event.target.checked)
                      }
                    />
                    In-network / primary care provider
                  </label>
                </div>
              </div>

              <div className="tab-card">
                <div className="patient-card-header">
                  <h2>Provider Information</h2>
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
              </div>

              <div className="tab-card">
                <div className="patient-card-header">
                  <h2>Subscriber & Plan</h2>
                </div>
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

      {errorMessage ? <p className="error">{errorMessage}</p> : null}

      {checklist.some((item) => item.status === "fail") ? (
        <section className="card">
          <div className="issues-header">
            <h2>Errors & How to Fix</h2>
            <span className="issue-pill">
              {checklist.filter((item) => item.status === "fail").length}
            </span>
          </div>
          {(() => {
            const failedItems = checklist.filter(
              (item) => item.status === "fail"
            );
            const sortedItems = [
              ...failedItems.filter((item) => item.severity === "blocker"),
              ...failedItems.filter((item) => item.severity !== "blocker"),
            ];
            const visibleItems = showAllErrors
              ? sortedItems
              : sortedItems.slice(0, 3);
            const hiddenCount = Math.max(
              0,
              sortedItems.length - visibleItems.length
            );

            return (
              <>
                {visibleItems.map((item) => (
                  <div key={item.id} className="error-block">
                    <div className="error-row">
                      <p className="error-title">❌ {item.message}</p>
                      {item.severity === "blocker" ? (
                        <span className="issue-priority">High Priority</span>
                      ) : null}
                    </div>
                    <p className="error-guidance">💡 {item.fixGuidance}</p>
                    <div className="error-actions">
                      {item.helpLink ? (
                        <a
                          className="error-link"
                          href={item.helpLink}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Learn more
                        </a>
                      ) : (
                        <span className="error-link-muted">Learn more</span>
                      )}
                      <button className="fix-now" type="button">
                        Fix Now →
                      </button>
                    </div>
                  </div>
                ))}
                {hiddenCount > 0 ? (
                  <button
                    className="accordion-button"
                    type="button"
                    onClick={() => setShowAllErrors(true)}
                  >
                    ▼ Show {hiddenCount} more issues
                  </button>
                ) : sortedItems.length > 3 ? (
                  <button
                    className="accordion-button"
                    type="button"
                    onClick={() => setShowAllErrors(false)}
                  >
                    ▲ Show fewer issues
                  </button>
                ) : null}
              </>
            );
          })()}
        </section>
      ) : null}

      <section className="card">
        <button
          className="accordion-header"
          type="button"
          onClick={() => setChecklistOpen((prev) => !prev)}
        >
          <div>
            <h2>Claim Readiness Checklist</h2>
            <p className="accordion-subtext">
              {checklistStats.total} checks · {checklistStats.passed} passed ·{" "}
              {checklistStats.failed} failed
            </p>
          </div>
          <span className="accordion-toggle">
            {checklistOpen ? "▲" : "▼"}
          </span>
        </button>
        {checklistOpen ? (
          checklist.length ? (
            <ul className="checklist">
              {checklist.map((item) => (
                <li key={item.id} className="checklist-item">
                  <span
                    className={
                      item.status === "pass"
                        ? "status-icon pass"
                        : item.severity === "blocker"
                        ? "status-icon blocker"
                        : "status-icon warn"
                    }
                  >
                    {item.status === "pass" ? "✔" : "!"}
                  </span>
                  <span>{item.message}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="placeholder">
              Checklist results appear after verification.
            </p>
          )
        ) : null}
      </section>

      <section className="card">
        <h2>Claim Follow-Up Status</h2>
        <label className="followup-label">
          Current status
          <select
            value={followUpStatus}
            onChange={handleFollowUpChange}
          >
            <option value="not_submitted">⏳ Not submitted yet</option>
            <option value="submitted">📤 Submitted</option>
            <option value="accepted">✅ Accepted</option>
            <option value="rejected">❌ Rejected</option>
          </select>
        </label>
        {followUpUpdatedAt ? (
          <p className="followup-updated">Last updated: {followUpUpdatedAt}</p>
        ) : null}
      </section>
    </div>
  );
}
