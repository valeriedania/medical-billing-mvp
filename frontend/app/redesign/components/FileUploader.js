"use client";

import { useState, useCallback } from "react";
import {
  UploadCloud,
  FileText,
  X,
  FileSpreadsheet,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";

export function FileUploader({ onUploadComplete }) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileSelect = (selectedFile) => {
    setError(null);

    if (
      selectedFile.type === "application/pdf" ||
      selectedFile.name.endsWith(".pdf")
    ) {
      setError("pdf_detected");
      return;
    }

    if (
      selectedFile.type === "text/csv" ||
      selectedFile.name.endsWith(".csv")
    ) {
      setFile(selectedFile);
      setIsUploading(true);
      setTimeout(() => {
        setIsUploading(false);
        toast.success("File uploaded successfully");
        if (onUploadComplete) onUploadComplete(selectedFile);
      }, 1500);
      return;
    }

    setError("invalid_type");
  };

  const onDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragActive(true);
  }, []);

  const onDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragActive(false);
  }, []);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  }, []);

  const handleBrowseClick = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,.pdf";
    input.onchange = (e) => {
      const f = e.target.files?.[0];
      if (f) handleFileSelect(f);
    };
    input.click();
  };

  const removeFile = () => {
    setFile(null);
    setError(null);
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Header Section */}
      <div className="flex items-center gap-2 mb-2">
        <label className="text-sm font-semibold text-slate-900">
          Upload claim file (CSV)
        </label>
        <button
          className="text-slate-400 hover:text-slate-600 transition-colors"
          title="CSV files allow for instant data validation. PDF parsing is currently in beta development."
        >
          <Info className="w-4 h-4" />
        </button>
      </div>

      {/* Main Dropzone Area */}
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`
          relative group cursor-pointer
          border-2 border-dashed rounded-xl transition-all duration-200 ease-in-out
          flex flex-col items-center justify-center p-8 sm:p-12 text-center
          ${
            isDragActive
              ? "border-blue-500 bg-blue-50/50 scale-[1.01]"
              : error
                ? "border-red-200 bg-red-50/10"
                : "border-slate-300 hover:border-blue-400 hover:bg-slate-50"
          }
          ${file ? "bg-slate-50 border-solid border-slate-200" : ""}
        `}
        onClick={!file ? handleBrowseClick : undefined}
      >
        <AnimatePresence mode="wait">
          {/* STATE: File Selected */}
          {file ? (
            <motion.div
              key="file-selected"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="w-full flex items-center justify-between bg-white p-4 rounded-lg border border-slate-200 shadow-sm"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center text-green-600">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <p className="text-sm font-medium text-slate-900 truncate max-w-[200px] sm:max-w-md">
                    {file.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {(file.size / 1024).toFixed(0)} KB - Ready for validation
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isUploading ? (
                  <div className="flex items-center gap-2 text-xs text-blue-600 font-medium bg-blue-50 px-3 py-1.5 rounded-full">
                    <div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    Uploading...
                  </div>
                ) : (
                  <button
                    onClick={removeFile}
                    className="p-2 hover:bg-slate-100 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                    title="Remove file"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            </motion.div>
          ) : error === "pdf_detected" ? (
            /* STATE: PDF Error */
            <motion.div
              key="pdf-error"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-md mx-auto"
            >
              <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <FileText className="w-6 h-6" />
              </div>

              <h3 className="text-lg font-semibold text-slate-900 mb-2">
                We can&apos;t process PDFs just yet
              </h3>

              <p className="text-slate-600 text-sm leading-relaxed mb-6">
                We know it&apos;s easier to just upload the PDF, but our
                validation engine needs the raw data from a CSV to be 100%
                accurate.
                <br />
                <br />
                <span className="font-medium text-slate-700">
                  Please export as CSV from your billing system.
                </span>
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleBrowseClick();
                  }}
                  className="text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 px-4 py-2 rounded-lg transition-colors shadow-sm w-full sm:w-auto"
                >
                  Select CSV File
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setError(null);
                  }}
                  className="text-sm font-medium text-slate-600 hover:text-slate-900 px-4 py-2 rounded-lg transition-colors w-full sm:w-auto"
                >
                  Cancel
                </button>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-center gap-2">
                <div className="px-2 py-1 bg-blue-50 text-blue-700 text-[10px] font-bold uppercase tracking-wide rounded">
                  Coming Soon
                </div>
                <span className="text-xs text-slate-500">
                  PDF data extraction is on our Q3 roadmap
                </span>
              </div>
            </motion.div>
          ) : (
            /* STATE: Empty / Idle */
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-4"
            >
              <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-2 group-hover:scale-110 group-hover:bg-blue-100 group-hover:text-blue-600 transition-all duration-300">
                <UploadCloud className="w-6 h-6" />
              </div>

              <div>
                <h3 className="text-lg font-semibold text-slate-900 mb-1">
                  Drag and drop your claim file
                </h3>
                <p className="text-slate-500 text-sm">
                  Or{" "}
                  <span className="text-blue-600 font-medium hover:underline">
                    browse files
                  </span>{" "}
                  to upload
                </p>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs text-slate-400 font-medium pt-2">
                <span>Supports .csv</span>
                <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                <span>Max 10MB</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Helper Text Footer */}
      {!file && !error && (
        <div className="mt-3 flex items-start gap-2 text-sm text-slate-500 bg-slate-50 p-3 rounded-lg border border-slate-100">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <p>
            Export as{" "}
            <span className="font-medium text-slate-700">CSV</span> from your
            billing system.
            <span className="block sm:inline sm:ml-1 text-slate-400">
              PDF uploads are coming soon.
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
