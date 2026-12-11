import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const pretendard = localFont({
  src: "./PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
  display: "swap",
});

export const metadata: Metadata = {
  title: "우리 셀러",
  description: "둘이 함께 마신 와인을 기록하는 노트",
  appleWebApp: { capable: true, title: "우리 셀러", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#e7ebe4",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={pretendard.variable}>
      <body className="min-h-dvh antialiased">
        {children}
      </body>
    </html>
  );
}
