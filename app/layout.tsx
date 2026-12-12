import type { Metadata } from "next";
import { Inter, Noto_Sans_SC } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansSC = Noto_Sans_SC({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sc",
  display: "swap",
});

export const metadata: Metadata = {
  title: "HSK LADDER — Luyện nói 1:1 cùng Tiểu Hổ | Bài 2: Làm quen & Hỏi nghề nghiệp",
  description:
    "Nền tảng luyện nói tiếng Trung đối thoại 1:1 cùng AI Coach Tiểu Hổ chuẩn HSK 1 - Bài 2: Làm quen & Hỏi nghề nghiệp.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${inter.variable} ${notoSansSC.variable}`}>
      <body className="min-h-screen bg-[#FAF6F0] text-[#1E293B] font-sans selection:bg-[#E86B4D]/20 selection:text-[#1E293B]">
        {children}
      </body>
    </html>
  );
}
