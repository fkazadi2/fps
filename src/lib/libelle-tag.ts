// Libellé affiché dans le tag d'un article (les valeurs internes restent sans accent).
export function libelleTag(categorie: string): string {
  if (categorie === 'actualite' || categorie === 'autre') return 'Actualités';
  if (categorie === 'communique') return 'Communiqué';
  return categorie;
}
