"""Fetch the PubMed abstract for each study, for the agent's search_studies tool.

Uses NCBI E-utilities (public, no key needed at this volume). Studies with a PubMed or PMC link
are looked up by ID; the rest by title and year. Writes data/text/abstracts.json, which is not
committed: abstracts belong to their publishers, so they stay out of the public repo.

Run from the repo root:  python analysis/fetch_abstracts.py
"""

import csv
import json
import re
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

SOURCE = Path("data/raw/autism_prevalence_studies.csv")
OUT = Path("data/text/abstracts.json")
EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"
IDCONV = "https://www.ncbi.nlm.nih.gov/pmc/utils/idconv/v1.0/"
TOOL = "ask-your-data"


def get(url: str, params: dict) -> bytes:
    time.sleep(0.4)  # NCBI asks for at most 3 requests per second without a key
    query = urllib.parse.urlencode({**params, "tool": TOOL})
    with urllib.request.urlopen(f"{url}?{query}", timeout=30) as response:
        return response.read()


def pmid_from_link(link: str) -> str | None:
    match = re.search(r"pubmed[^0-9]*(\d{6,9})", link)
    return match.group(1) if match else None


def pmc_from_link(link: str) -> str | None:
    match = re.search(r"(PMC\d+)", link)
    return match.group(1) if match else None


def pmids_for_pmcs(pmcs: list[str]) -> dict[str, str]:
    if not pmcs:
        return {}
    data = json.loads(get(IDCONV, {"ids": ",".join(pmcs), "format": "json"}))
    return {r["pmcid"]: str(r["pmid"]) for r in data.get("records", []) if r.get("pmid")}


def search_title(title: str, year: str) -> str | None:
    words = " ".join(re.findall(r"[A-Za-z]{4,}", title)[:8])
    data = json.loads(get(f"{EUTILS}/esearch.fcgi", {"db": "pubmed", "retmode": "json", "term": f"{words}[ti] AND {year}[dp]"}))
    ids = data["esearchresult"]["idlist"]
    return ids[0] if len(ids) == 1 else None


def fetch_abstracts(pmids: list[str]) -> dict[str, str]:
    root = ET.fromstring(get(f"{EUTILS}/efetch.fcgi", {"db": "pubmed", "retmode": "xml", "id": ",".join(pmids)}))
    abstracts = {}
    for article in root.iter("PubmedArticle"):
        pmid = article.findtext(".//PMID")
        parts = ["".join(node.itertext()).strip() for node in article.iter("AbstractText")]
        if pmid and any(parts):
            abstracts[pmid] = " ".join(p for p in parts if p)
    return abstracts


def main() -> None:
    rows = list(csv.DictReader(SOURCE.open(encoding="utf-8")))
    link_pmids = {i: pmid_from_link(r["Link to Publication"]) for i, r in enumerate(rows)}
    pmcs = {i: pmc_from_link(r["Link to Publication"]) for i, r in enumerate(rows) if not link_pmids[i]}
    converted = pmids_for_pmcs([p for p in pmcs.values() if p])

    pmid_of: dict[int, str | None] = {}
    for i, r in enumerate(rows):
        pmid_of[i] = link_pmids[i] or converted.get(pmcs.get(i) or "") or search_title(r["Title"], r["Year Published"])

    found = [p for p in pmid_of.values() if p]
    abstracts: dict[str, str] = {}
    for start in range(0, len(found), 100):
        abstracts.update(fetch_abstracts(found[start : start + 100]))

    studies = []
    for i, r in enumerate(rows):
        pmid = pmid_of[i]
        studies.append({
            "author": r["Author"],
            "title": r["Title"],
            "year_published": int(r["Year Published"]),
            "country": r["Country"],
            "pmid": pmid,
            "abstract": abstracts.get(pmid or "", ""),
        })

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(studies, ensure_ascii=False, indent=1), encoding="utf-8")
    with_abstract = sum(1 for s in studies if s["abstract"])
    print(f"{len(studies)} studies, {sum(1 for s in studies if s['pmid'])} with a PubMed ID, {with_abstract} with an abstract")


if __name__ == "__main__":
    main()
