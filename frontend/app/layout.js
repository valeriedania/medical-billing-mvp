import "./globals.css";

export const metadata = {
  title: "ClaimReady",
  description: "Claim readiness checks for small medical clinics",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
