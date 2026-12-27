import "@fontsource-variable/dm-sans";
import "@fontsource-variable/newsreader/standard.css";
import "./style.css";
export const viewport = { viewportFit: "cover" };
export const metadata = {
  icons: { icon: "/icon.svg", apple: "/jokaya.jpg" },
  title: "Jokaya · Furniture & Interior Design",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
