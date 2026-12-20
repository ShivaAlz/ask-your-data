"""Step 1 of the RAG part: collect the text the search will run over.

Each study in the CDC table links to its paper, almost always on PubMed or PMC. This script pulls the PubMed ID
out of each link, asks NCBI's free E-utilities API for the abstracts, and writes one JSON line per study with the
abstract plus the study's own fields (author, year, country...) as metadata.

The output goes to data/rag/, which is git-ignored: the abstracts belong to their publishers, so they stay local.

Run from the repo root:  python rag/fetch_abstracts.py
"""

import json
import re
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

STUDIES = Path("web/public/data/studies.json")
OUT = Path("data/rag/abstracts.jsonl")

EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"
IDCONV = "https://pmc.ncbi.nlm.nih.gov/tools/idconv/api/v1/articles/"
TOOL = "ask-your-data"  # NCBI asks clients to name themselves
PAUSE = 0.4  # without an API key NCBI allows 3 requests a second

PMID_PATTERN = re.compile(r"(?:ncbi\.nlm\.nih\.gov/pubmed|pubmed\.ncbi\.nlm\.nih\.gov)/(\d+)")
PMC_PATTERN = re.compile(r"/pmc/articles/(PMC\d+)")


def get(url: str, params: dict) -> bytes:
    query = urllib.parse.urlencode({**params, "tool": TOOL})
    with urllib.request.urlopen(f"{url}?{query}", timeout=60) as response:
        body = response.read()
    time.sleep(PAUSE)
    return body


def ids_from_link(link: str | None) -> tuple[str | None, str | None]:
    """Return (pmid, pmcid) found in a link, either may be None."""
    if not link:
        return None, None
    pmid = PMID_PATTERN.search(link)
    pmc = PMC_PATTERN.search(link)
    return (pmid.group(1) if pmid else None), (pmc.group(1) if pmc else None)


def pmc_to_pmid(pmcids: list[str]) -> dict[str, str]:
    if not pmcids:
        return {}
    data = json.loads(get(IDCONV, {"ids": ",".join(pmcids), "format": "json"}))
    return {rec["pmcid"]: str(rec["pmid"]) for rec in data.get("records", []) if rec.get("pmid")}


def abstract_of(article: ET.Element) -> str:
    """Join the abstract's parts. Structured abstracts come as labelled sections (Background, Methods...)."""
    parts = []
    for node in article.iter("AbstractText"):
        text = "".join(node.itertext()).strip()
        if not text:
            continue
        label = node.get("Label")
        parts.append(f"{label.capitalize()}: {text}" if label else text)
    return "\n".join(parts)


def fetch_abstracts(pmids: list[str]) -> dict[str, dict]:
    found = {}
    for start in range(0, len(pmids), 100):
        batch = pmids[start : start + 100]
        root = ET.fromstring(get(f"{EUTILS}/efetch.fcgi", {"db": "pubmed", "id": ",".join(batch), "retmode": "xml"}))
        for article in root.iter("PubmedArticle"):
            pmid = article.findtext(".//MedlineCitation/PMID")
            found[pmid] = {
                "title": "".join(article.find(".//ArticleTitle").itertext()).strip(),
                "journal": article.findtext(".//Journal/Title"),
                "abstract": abstract_of(article),
            }
    return found


def main() -> None:
    studies = json.loads(STUDIES.read_text(encoding="utf-8"))["rows"]

    links = [ids_from_link(s["publication_link"]) for s in studies]
    pmc_map = pmc_to_pmid([pmc for pmid, pmc in links if pmc and not pmid])
    pmids = [pmid or pmc_map.get(pmc) for pmid, pmc in links]

    papers = fetch_abstracts(sorted({p for p in pmids if p}))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    written = no_id = no_abstract = 0
    with OUT.open("w", encoding="utf-8") as out:
        for study, pmid in zip(studies, pmids):
            paper = papers.get(pmid) if pmid else None
            if not paper:
                no_id += 1
                continue
            if not paper["abstract"]:
                no_abstract += 1
                continue
            record = {
                "id": f"pmid-{pmid}",
                "pmid": pmid,
                "title": paper["title"],
                "journal": paper["journal"],
                "abstract": paper["abstract"],
                # The study's own fields, used later to filter and cite.
                "author": study["author"],
                "year": study["year_published"],
                "country": study["country"],
                "region": study["region"],
                "prevalence_per_1000": study["prevalence_per_1000"],
                "sample_size": study["sample_size"],
                "link": study["publication_link"],
            }
            out.write(json.dumps(record, ensure_ascii=False) + "\n")
            written += 1

    print(f"{len(studies)} studies, {written} abstracts written to {OUT}")
    print(f"{no_id} without a PubMed ID, {no_abstract} on PubMed but with no abstract")


if __name__ == "__main__":
    main()
