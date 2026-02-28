"use client";

import {
  LayoutDashboard,
  FileText,
  Settings,
  Bell,
  Search,
  Menu,
  ShieldCheck,
  Shield,
  HelpCircle,
} from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useClaim } from "../context/ClaimContext";

export function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { readiness, view, setView } = useClaim();

  const isOnDashboard = pathname === "/redesign";
  const hasClaim = !!readiness;

  function handleClaimsQueueClick(e) {
    e.preventDefault();
    if (isOnDashboard && hasClaim) {
      // Already on dashboard — switch to claim view
      setView("dashboard");
    } else if (hasClaim) {
      // On another page — navigate to dashboard and show claim
      setView("dashboard");
      router.push("/redesign");
    } else {
      // No claim yet — go to upload page
      router.push("/redesign");
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans text-slate-900">
      {/* Sidebar - Desktop */}
      <aside className="hidden lg:flex flex-col w-64 bg-slate-900 text-white border-r border-slate-800 flex-shrink-0">
        <div className="h-16 flex items-center px-6 border-b border-slate-800">
          <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
            <ShieldCheck className="w-6 h-6 text-blue-400" />
            <span>ClaimReady</span>
          </div>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1">
          <SidebarItem
            icon={<LayoutDashboard className="w-5 h-5" />}
            label="Dashboard"
            href="/redesign"
            active={isOnDashboard && (view === "upload" || !hasClaim)}
          />
          <SidebarButton
            icon={<FileText className="w-5 h-5" />}
            label="Claims Queue"
            onClick={handleClaimsQueueClick}
            active={isOnDashboard && view === "dashboard" && hasClaim}
          />
          <SidebarItem
            icon={<Shield className="w-5 h-5" />}
            label="Eligibility"
            href="/redesign/eligibility"
            active={pathname === "/redesign/eligibility"}
          />
          <SidebarItem
            icon={<Settings className="w-5 h-5" />}
            label="Settings"
            href="#"
            active={false}
          />
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-slate-800 cursor-pointer transition-colors">
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-sm font-medium">
              JD
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">Jane Doe</p>
              <p className="text-xs text-slate-400 truncate">
                Billing Manager
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 flex flex-col w-64 bg-slate-900 text-white border-r border-slate-800 lg:hidden">
            <div className="h-16 flex items-center px-6 border-b border-slate-800">
              <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
                <ShieldCheck className="w-6 h-6 text-blue-400" />
                <span>ClaimReady</span>
              </div>
            </div>
            <nav className="flex-1 px-4 py-6 space-y-1">
              <SidebarItem
                icon={<LayoutDashboard className="w-5 h-5" />}
                label="Dashboard"
                href="/redesign"
                active={isOnDashboard && (view === "upload" || !hasClaim)}
                onClick={() => setSidebarOpen(false)}
              />
              <SidebarButton
                icon={<FileText className="w-5 h-5" />}
                label="Claims Queue"
                onClick={(e) => {
                  handleClaimsQueueClick(e);
                  setSidebarOpen(false);
                }}
                active={isOnDashboard && view === "dashboard" && hasClaim}
              />
              <SidebarItem
                icon={<Shield className="w-5 h-5" />}
                label="Eligibility"
                href="/redesign/eligibility"
                active={pathname === "/redesign/eligibility"}
                onClick={() => setSidebarOpen(false)}
              />
              <SidebarItem
                icon={<Settings className="w-5 h-5" />}
                label="Settings"
                href="#"
                active={false}
              />
            </nav>
          </aside>
        </>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="bg-white border-b border-slate-200 h-16 flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30 shadow-sm">
          <div className="flex items-center gap-4 lg:hidden">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 -ml-2 text-slate-500 hover:bg-slate-100 rounded-md"
            >
              <Menu className="w-6 h-6" />
            </button>
            <span className="font-bold text-lg flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-blue-600" />
              ClaimReady
            </span>
          </div>

          <div className="hidden lg:flex flex-1 max-w-xl mx-4">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search claims by ID, Patient Name, or DOB..."
                className="w-full pl-10 pr-4 py-2 bg-slate-100 border-none rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:bg-white transition-all placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button className="p-2 text-slate-500 hover:bg-slate-100 rounded-full relative">
              <Bell className="w-5 h-5" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
            </button>
            <button className="p-2 text-slate-500 hover:bg-slate-100 rounded-full hidden sm:block">
              <HelpCircle className="w-5 h-5" />
            </button>
            <div className="w-px h-8 bg-slate-200 hidden sm:block"></div>
            <button className="flex lg:hidden items-center justify-center w-8 h-8 rounded-full bg-blue-100 text-blue-600 font-medium text-sm">
              JD
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}

function SidebarItem({ icon, label, active = false, href = "#", onClick }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
        active
          ? "bg-blue-600 text-white shadow-lg shadow-blue-900/20"
          : "text-slate-400 hover:text-white hover:bg-slate-800"
      }`}
    >
      {icon}
      {label}
    </Link>
  );
}

function SidebarButton({ icon, label, active = false, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
        active
          ? "bg-blue-600 text-white shadow-lg shadow-blue-900/20"
          : "text-slate-400 hover:text-white hover:bg-slate-800"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
