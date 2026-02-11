import "./globals.css";

export const metadata = {
  title: "ClaimReady",
  description: "Claim readiness checks for small medical clinics",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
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
          <main>{children}</main>
        </div>
      </body>
    </html>
  );
}
