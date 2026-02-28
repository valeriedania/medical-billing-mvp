"use client";

import { Toaster } from "sonner";
import { Layout } from "./components/Layout";
import { ClaimProvider } from "./context/ClaimContext";

export default function RedesignLayout({ children }) {
  return (
    <ClaimProvider>
      <Layout>
        <Toaster position="top-center" richColors />
        {children}
      </Layout>
    </ClaimProvider>
  );
}
