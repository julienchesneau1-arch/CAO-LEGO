import Link from 'next/link';
import { ResumeLink } from '../components/ResumeLink';

/** S01 Accueil : démarrer, reprendre — sans mur d'inscription. */
export default function Home() {
  return (
    <main id="main" className="mx-auto max-w-3xl space-y-6 p-6">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-wide text-oak-700">KitchenOS · laboratoire L1</p>
        <h1 className="text-3xl font-semibold">Préparez le plan de votre cuisine avant le rendez-vous</h1>
        <p className="text-stone-700">
          Relevez vos murs, portes et fenêtres en millimètres, repérez ce qui reste à mesurer, puis téléchargez un dossier PDF
          daté et versionné. Le professionnel garde le métré, la conception et le devis.
        </p>
      </header>
      <div className="flex flex-wrap gap-3">
        <Link href="/room/" className="btn btn-primary text-base">Démarrer ou reprendre le relevé</Link>
        <ResumeLink />
      </div>
      <ul className="list-disc space-y-1 pl-5 text-sm text-stone-700">
        <li>Aucun compte. Vos données restent dans ce navigateur.</li>
        <li>Une cote inconnue reste inconnue : rien n’est deviné ni corrigé en silence.</li>
        <li>Aucun prix : KitchenOS n’établit ni devis ni estimation.</li>
      </ul>
    </main>
  );
}
