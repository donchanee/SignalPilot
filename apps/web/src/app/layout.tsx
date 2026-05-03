import type { Metadata } from "next";
import "./styles.css";

export const metadata: Metadata = {
  title: "SignalPilot",
  description: "Open-source AI-native observability investigation agent"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
