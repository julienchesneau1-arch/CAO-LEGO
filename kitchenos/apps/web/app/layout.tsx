import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'KitchenOS — laboratoire Room + Passport',
  description: 'Prototype local : relevé de pièce et dossier de préparation. Aucune donnée envoyée.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">
          Aller au contenu
        </a>
        <div role="note" className="bg-amber-100 px-4 py-1 text-center text-xs text-amber-900">
          Laboratoire L1 — données stockées uniquement dans ce navigateur. Aucun envoi, aucun compte, aucun prix.
        </div>
        {children}
      </body>
    </html>
  );
}
