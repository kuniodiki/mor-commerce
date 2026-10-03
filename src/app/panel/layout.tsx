import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Panel", template: "%s · Panel MÓR" },
  robots: { index: false, follow: false },
};

/** Raíz de /panel: solo metadata. El acceso se controla en (app)/layout.tsx. */
export default function PanelRootLayout({ children }: LayoutProps<"/panel">) {
  return children;
}
