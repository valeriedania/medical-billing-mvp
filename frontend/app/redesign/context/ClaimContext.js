"use client";

import { createContext, useContext, useState } from "react";

const ClaimContext = createContext(null);

export function ClaimProvider({ children }) {
  // --- Core data from CSV upload ---
  const [patient, setPatient] = useState(null);
  const [insurance, setInsurance] = useState(null);
  const [readiness, setReadiness] = useState(null);
  const [readinessInput, setReadinessInput] = useState(null);
  const [eligibility, setEligibility] = useState(null);

  // --- Editable state ---
  const [claimOverrides, setClaimOverrides] = useState({});
  const [lineItems, setLineItems] = useState([]);
  const [expandedLines, setExpandedLines] = useState([]);

  // --- Dashboard view state ---
  const [view, setView] = useState("upload");
  const [activeTab, setActiveTab] = useState("overview");

  return (
    <ClaimContext.Provider
      value={{
        patient, setPatient,
        insurance, setInsurance,
        readiness, setReadiness,
        readinessInput, setReadinessInput,
        eligibility, setEligibility,
        claimOverrides, setClaimOverrides,
        lineItems, setLineItems,
        expandedLines, setExpandedLines,
        view, setView,
        activeTab, setActiveTab,
      }}
    >
      {children}
    </ClaimContext.Provider>
  );
}

export function useClaim() {
  const ctx = useContext(ClaimContext);
  if (!ctx) throw new Error("useClaim must be used within ClaimProvider");
  return ctx;
}
