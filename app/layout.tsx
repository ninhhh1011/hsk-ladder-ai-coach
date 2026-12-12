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
  title: "HSK LADDER — Không gian học tập HSK 1",
  description:
    "Nền tảng luyện tập tiếng Trung HSK 1 trọn bộ 15 bài học kèm Sách học, Sách bài tập và AI Coach Tiểu Hổ.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${inter.variable} ${notoSansSC.variable}`}>
      <head>
        <link rel="icon" href="/logo-hsk-ladder.jpg" />
        <link rel="stylesheet" href="/hsk-portal.css" />
      </head>
      <body>
        <div
          className="brand-themed"
          style={{ display: "contents", ["--brand" as string]: "#C41A1F" }}
        >
          {children}
        </div>
      </body>
    </html>
  );
}
