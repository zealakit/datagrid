import type { ReactNode } from "react";

export const metadata = {
  title: "Zealagrid Next.js Example",
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
