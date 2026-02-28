"use client";

import { User, Calendar, FileText, Building2, ChevronLeft } from "lucide-react";

export function ClaimHeader({ claim, onBackToQueue }) {
  return (
    <div className="mb-8">
      <button
        onClick={onBackToQueue}
        className="flex items-center text-sm text-slate-500 hover:text-slate-800 mb-4 font-medium transition-colors"
      >
        <ChevronLeft className="w-4 h-4 mr-1" />
        Back to Queue
      </button>

      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-3xl font-bold text-slate-900">
              {claim.patientName}
            </h1>
            <span className="px-2.5 py-1 bg-slate-100 text-slate-600 text-xs font-semibold rounded-md uppercase tracking-wide">
              {claim.status.replace("_", " ")}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-500 mt-2">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4" />
              <span>ID: {claim.patientId}</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              <span>DOB: {claim.dob}</span>
            </div>
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              <span>Claim #{claim.id}</span>
            </div>
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              <span>{claim.insuranceProvider}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-2 md:mt-0">
          <div className="text-right">
            <p className="text-xs text-slate-500 uppercase font-semibold">
              Total Billed
            </p>
            <p className="text-2xl font-bold text-slate-900">
              ${claim.totalAmount.toFixed(2)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
