/**
 * Lecture des actualités depuis WordPress (mode « headless »).
 * Actif seulement si WORDPRESS_URL est défini ; sinon le site lit MongoDB comme avant.
 * L'API est fournie par wp-content/mu-plugins/fps-actualites.php.
 */
const base = process.env.WORDPRESS_URL?.replace(/\/$/, "");

export const wordpressActif = Boolean(base);

/** Lit une liste publiée par WordPress. null seulement s'il est absent ou injoignable. */
export async function lireWordPress<T>(liste: "articles" | "albums" | "offres" | "appels" | "documents" | "diapos" | "annonces", frais = false): Promise<T[] | null> {
    if (!base) return null;
    try {
        const reponse = await fetch(`${base}/wp-json/fps/v1/${liste}`, {
            ...(frais ? { cache: "no-store" as const } : { next: { revalidate: 60 } }),
            signal: AbortSignal.timeout(15000),
        });
        if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
        const elements = await reponse.json();
        if (!Array.isArray(elements)) throw new Error(`réponse inattendue (${liste})`);
        return elements;
    } catch (error) {
        console.warn("WordPress injoignable, retour aux données actuelles :", error instanceof Error ? error.message : error);
        return null;
    }
}

/** Articles publiés, du plus récent au plus ancien. */
export async function lireArticlesWordPress(): Promise<any[] | null> {
    const articles = await lireWordPress<any>("articles");
    return articles && articles.sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
}

// Une adresse peut arriver encodée (%F0%9F%94%B4 pour un emoji) : on compare les textes décodés.
function adresse(slug: string): string {
    let texte = slug;
    try { texte = decodeURIComponent(slug); } catch { /* « % » isolé : on garde tel quel */ }
    return texte.normalize("NFC");
}

let relecture: { heure: number; articles: Promise<any[] | null> } | null = null;

/** Cherche un article par son adresse. undefined si WordPress n'est pas utilisé, null s'il n'existe pas. */
export async function trouverArticleWordPress(slug: string): Promise<any | null | undefined> {
    const articles = await lireArticlesWordPress();
    if (!articles) return undefined;
    const cherche = adresse(slug);
    const correspond = (a: any) => adresse(a.slug) === cherche;
    const trouve = articles.find(correspond);
    if (trouve) return trouve;
    // Article tout juste publié : la copie en cache ne le connaît pas encore, on relit WordPress
    // (au plus une fois toutes les 5 secondes, pour que des adresses inventées ne le surchargent pas).
    if (!relecture || Date.now() - relecture.heure > 5000) {
        relecture = { heure: Date.now(), articles: lireWordPress<any>("articles", true) };
    }
    return (await relecture.articles)?.find(correspond) ?? null;
}
