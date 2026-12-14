// Keyword search (BM25) over the titles and PubMed abstracts of the studies, for the search_studies tool.
// About 200 short texts, so a small in-memory index is enough: no vector database, no extra AWS service.
// The abstracts come from analysis/fetch_abstracts.py and are bundled into the Lambda at build time.

import abstracts from "../../data/text/abstracts.json" with { type: "json" };

type Study = { author: string; title: string; year_published: number; country: string; pmid: string | null; abstract: string };

export type StudyHit = {
  author: string;
  year_published: number;
  country: string;
  title: string;
  pmid: string | null;
  excerpt: string;
  score: number;
};

const STOPWORDS = new Set(
  "the a an of in and or for to on with by at from as is are was were be been this that these those we our it its than which who into using used study studies children child autism autistic".split(" "),
);
const K1 = 1.2;
const B = 0.75;
const EXCERPT_SENTENCES = 2;

const tokenize = (text: string): string[] =>
  text.toLowerCase().match(/[a-z0-9-]+/g)?.filter((word) => word.length > 1 && !STOPWORDS.has(word)) ?? [];

const studies: Study[] = abstracts;
const documents = studies.map((study) => tokenize(`${study.title} ${study.title} ${study.abstract}`));
const averageLength = documents.reduce((sum, doc) => sum + doc.length, 0) / documents.length;
const documentFrequency = new Map<string, number>();
for (const doc of documents) {
  for (const word of new Set(doc)) documentFrequency.set(word, (documentFrequency.get(word) ?? 0) + 1);
}

const idf = (word: string): number => {
  const df = documentFrequency.get(word) ?? 0;
  return Math.log(1 + (documents.length - df + 0.5) / (df + 0.5));
};

const score = (doc: string[], queryWords: string[]): number => {
  let total = 0;
  for (const word of queryWords) {
    const tf = doc.filter((w) => w === word).length;
    if (tf === 0) continue;
    total += idf(word) * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * doc.length) / averageLength)));
  }
  return total;
};

// The sentences that share the most words with the query, so the model sees the relevant part, not the whole abstract.
const excerpt = (study: Study, queryWords: Set<string>): string => {
  if (!study.abstract) return "(no abstract available)";
  const sentences = study.abstract.split(/(?<=[.!?])\s+/);
  const ranked = sentences
    .map((sentence, index) => ({ sentence, index, hits: tokenize(sentence).filter((w) => queryWords.has(w)).length }))
    .sort((a, b) => b.hits - a.hits)
    .slice(0, EXCERPT_SENTENCES)
    .sort((a, b) => a.index - b.index);
  return ranked.map((r) => r.sentence).join(" ");
};

export const searchStudies = (query: string, limit = 5): StudyHit[] => {
  const queryWords = [...new Set(tokenize(query))];
  if (queryWords.length === 0) return [];
  return documents
    .map((doc, i) => ({ i, score: score(doc, queryWords) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ i, score: s }) => {
      const study = studies[i];
      return {
        author: study.author,
        year_published: study.year_published,
        country: study.country,
        title: study.title,
        pmid: study.pmid,
        excerpt: excerpt(study, new Set(queryWords)),
        score: Math.round(s * 100) / 100,
      };
    });
};
