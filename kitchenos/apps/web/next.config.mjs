/** Export statique : aucun serveur Next à l'exécution en L1 (cf. ADR-001 §6, surface d'attaque). */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  transpilePackages: ['@kitchenos/domain', '@kitchenos/geometry', '@kitchenos/rules', '@kitchenos/passport', '@kitchenos/fixtures'],
};
export default nextConfig;
