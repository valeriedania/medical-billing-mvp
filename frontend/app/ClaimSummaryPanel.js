"use client";

export default function ClaimSummaryPanel({
  verdict,
  readinessStats,
  readinessCheckedAt,
  lastReadinessPayload,
  rerunLoading,
  handleRerunReadiness,
  checklist,
  checklistStats,
  checklistOpen,
  setChecklistOpen,
  showAllErrors,
  setShowAllErrors,
  followUpStatus,
  handleFollowUpChange,
  followUpUpdatedAt,
  errorMessage,
}) {
  const failedItems = checklist.filter((item) => item.status === "fail");
  const sortedErrors = [
    ...failedItems.filter((item) => item.severity === "blocker"),
    ...failedItems.filter((item) => item.severity !== "blocker"),
  ];
  const visibleErrors = showAllErrors ? sortedErrors : sortedErrors.slice(0, 3);
  const hiddenCount = Math.max(0, sortedErrors.length - visibleErrors.length);

  const claimLevelItems = checklist.filter((item) => !item.lineNumber);
  const lineNumbers = [...new Set(checklist.filter((item) => item.lineNumber).map((item) => item.lineNumber))].sort((a, b) => a - b);

  return (
    <div className="summary-panel-inner">
      {/* Status + Metrics + Follow-Up — single compact card */}
      <div className="summary-status-card">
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

        <div className="summary-metrics">
          <div className="summary-metric">
            <span className="summary-metric-value">
              {readinessStats.readinessScore}%
            </span>
            <span className="summary-metric-label">Readiness Score</span>
          </div>
          <div className="summary-metric">
            <span className="summary-metric-value">
              {readinessStats.highPriority}
            </span>
            <span className="summary-metric-label">High Priority</span>
          </div>
          <div className="summary-metric">
            <span className="summary-metric-value">
              {readinessStats.warnings}
            </span>
            <span className="summary-metric-label">Warnings</span>
          </div>
        </div>

        {readinessCheckedAt ? (
          <p className="summary-timestamp">
            Readiness checked: {readinessCheckedAt}
          </p>
        ) : null}

        <button
          className="primary-button summary-recheck-btn"
          type="button"
          disabled={!lastReadinessPayload || rerunLoading}
          onClick={handleRerunReadiness}
        >
          {rerunLoading ? "Re-checking..." : "Re-check readiness"}
        </button>

        <div className="summary-followup">
          <label className="followup-label">
            Current status
            <select value={followUpStatus} onChange={handleFollowUpChange}>
              <option value="not_submitted">Not submitted yet</option>
              <option value="submitted">Submitted</option>
              <option value="accepted">Accepted</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
          {followUpUpdatedAt ? (
            <p className="followup-updated">
              Last updated: {followUpUpdatedAt}
            </p>
          ) : null}
        </div>
      </div>

      {/* Errors & How to Fix */}
      {sortedErrors.length > 0 ? (
        <div className="summary-errors-card">
          <div className="issues-header">
            <h2>Errors & How to Fix</h2>
            <span className="issue-pill">{sortedErrors.length}</span>
          </div>
          {visibleErrors.map((item) => (
            <div key={item.id} className="error-block">
              <div className="error-row">
                <p className="error-title">{item.message}</p>
                {item.severity === "blocker" ? (
                  <span className="issue-priority">High Priority</span>
                ) : null}
              </div>
              <p className="error-guidance">{item.fixGuidance}</p>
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
                  Fix Now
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
              Show {hiddenCount} more issues
            </button>
          ) : sortedErrors.length > 3 ? (
            <button
              className="accordion-button"
              type="button"
              onClick={() => setShowAllErrors(false)}
            >
              Show fewer issues
            </button>
          ) : null}
        </div>
      ) : null}

      {errorMessage ? <p className="error">{errorMessage}</p> : null}

      {/* Claim Readiness Checklist */}
      <div className="summary-checklist-card">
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
            {checklistOpen ? "\u25B2" : "\u25BC"}
          </span>
        </button>
        {checklistOpen ? (
          checklist.length ? (
            <div className="checklist-scroll">
              {claimLevelItems.length > 0 ? (
                <>
                  <h3 className="checklist-group-header">Claim</h3>
                  <ul className="checklist">
                    {claimLevelItems.map((item) => (
                      <li key={item.id} className="checklist-item">
                        <span className={item.status === "pass" ? "status-icon pass" : item.severity === "blocker" ? "status-icon blocker" : "status-icon warn"}>
                          {item.status === "pass" ? "\u2714" : "!"}
                        </span>
                        <span>{item.message}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              {lineNumbers.map((ln) => (
                <div key={ln}>
                  <h3 className="checklist-group-header">Line {ln}</h3>
                  <ul className="checklist">
                    {checklist.filter((item) => item.lineNumber === ln).map((item) => (
                      <li key={item.id} className="checklist-item">
                        <span className={item.status === "pass" ? "status-icon pass" : item.severity === "blocker" ? "status-icon blocker" : "status-icon warn"}>
                          {item.status === "pass" ? "\u2714" : "!"}
                        </span>
                        <span>{item.message}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="placeholder">
              Checklist results appear after verification.
            </p>
          )
        ) : null}
      </div>
    </div>
  );
}
