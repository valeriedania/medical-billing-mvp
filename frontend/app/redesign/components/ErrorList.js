"use client";

import { useState } from "react";
import { ErrorCard } from "./ErrorCard";
import { motion, AnimatePresence } from "motion/react";
import { ChevronDown, ChevronUp, Layers } from "lucide-react";

export function ErrorList({ errors, onFixNow }) {
  const [isExpanded, setIsExpanded] = useState(false);

  const severityOrder = { high: 0, medium: 1, low: 2 };
  const sortedErrors = [...errors].sort(
    (a, b) => severityOrder[a.severity] - severityOrder[b.severity]
  );

  const visibleErrors = sortedErrors.slice(0, 3);
  const hiddenErrors = sortedErrors.slice(3);
  const hasHiddenErrors = hiddenErrors.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          Errors & How to Fix
          <span className="bg-slate-100 text-slate-600 text-xs font-bold px-2.5 py-0.5 rounded-full">
            {errors.length}
          </span>
        </h3>
      </div>

      <div className="space-y-4">
        {visibleErrors.map((error) => (
          <ErrorCard key={error.id} error={error} onFixNow={onFixNow} />
        ))}
      </div>

      {hasHiddenErrors && (
        <div className="mt-4">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 rounded-xl text-slate-600 font-medium transition-all shadow-sm group"
          >
            {isExpanded ? (
              <>
                <ChevronUp className="w-4 h-4 text-slate-500" />
                Hide {hiddenErrors.length} resolved/lower priority issues
              </>
            ) : (
              <>
                <Layers className="w-4 h-4 text-slate-500 group-hover:text-blue-500 transition-colors" />
                Show {hiddenErrors.length} more issues
                <ChevronDown className="w-4 h-4 text-slate-500" />
              </>
            )}
          </button>

          <AnimatePresence>
            {isExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="pt-4 space-y-4">
                  {hiddenErrors.map((error) => (
                    <ErrorCard key={error.id} error={error} onFixNow={onFixNow} />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
