"""Compare three ways to find the right abstracts for a question: keywords, embeddings, and both combined.

1. Keyword search: the Ask agent's own BM25 (lambda/src/studySearch.ts), run through rag/keyword_search_dump.mts.
2. Embedding search: Titan Text Embeddings V2, closest vectors first (same cache as rag/embedding_demo.py).
3. Hybrid: the two rankings merged with reciprocal rank fusion (RRF): a study scores 1/(60 + rank) in each list.

Which abstracts are "right"? Nobody labelled 187 abstracts for these questions, so this uses pooling, the usual trick
in search evaluation: take the top 10 of each method, and ask a judge model (Claude Haiku) whether each abstract helps
answer the question. The judgements are saved to evals/retrieval_labels.json, so they are made once and can be
checked by hand. Recall is measured against the relevant studies found by either method, not the whole collection.

Run from the repo root:  python rag/compare_search.py
"""

import json
import subprocess
import time
from pathlib import Path

import boto3
from botocore.config import Config

REGION = "eu-central-1"
EMBED_MODEL = "amazon.titan-embed-text-v2:0"
JUDGE_MODEL = "eu.anthropic.claude-haiku-4-5-20251001-v1:0"
ABSTRACTS = Path("data/text/abstracts.json")
CACHE = Path("data/text/embeddings_cache.json")
QUESTIONS = Path("evals/retrieval_questions.json")
LABELS = Path("evals/retrieval_labels.json")
POOL_DEPTH = 10
K = 5
RRF_K = 60

# Adaptive retries slow down by themselves when Bedrock says "too many requests" (new accounts get low limits).
bedrock = boto3.client("bedrock-runtime", region_name=REGION, config=Config(retries={"max_attempts": 10, "mode": "adaptive"}))
usage = {"embed_tokens": 0, "judge_in": 0, "judge_out": 0}


def load_studies() -> dict[str, dict]:
    """One entry per paper. Some papers appear several times in the table (one row per country)."""
    papers: dict[str, dict] = {}
    for row in json.loads(ABSTRACTS.read_text(encoding="utf-8")):
        if row["abstract"] and row["pmid"] not in papers:
            papers[row["pmid"]] = row
    return papers


def unique(ids: list[str]) -> list[str]:
    seen: set[str] = set()
    return [i for i in ids if i and not (i in seen or seen.add(i))]


def embed(text: str) -> list[float]:
    body = json.dumps({"inputText": text, "dimensions": 1024, "normalize": True})
    response = json.loads(bedrock.invoke_model(modelId=EMBED_MODEL, body=body)["body"].read())
    usage["embed_tokens"] += response["inputTextTokenCount"]
    return response["embedding"]


def document_text(p: dict) -> str:
    return f"{p['title']}\n{p['author']} ({p['year_published']}), {p['country']}\n\n{p['abstract']}"


def embedding_rankings(questions: list[dict], papers: dict[str, dict]) -> list[list[str]]:
    cache = json.loads(CACHE.read_text()) if CACHE.exists() else {}
    for pmid, paper in papers.items():
        if pmid not in cache:
            cache[pmid] = embed(document_text(paper))
    for q in questions:
        key = "question:" + q["question"]
        if key not in cache:
            cache[key] = embed(q["question"])
    CACHE.write_text(json.dumps(cache))

    def dot(a: list[float], b: list[float]) -> float:
        return sum(x * y for x, y in zip(a, b))

    return [
        sorted(papers, key=lambda pmid: dot(cache["question:" + q["question"]], cache[pmid]), reverse=True)
        for q in questions
    ]


def keyword_rankings(papers: dict[str, dict]) -> list[list[str]]:
    result = subprocess.run(
        ["node", "lambda/node_modules/tsx/dist/cli.mjs", "rag/keyword_search_dump.mts", str(QUESTIONS)],
        capture_output=True, text=True, check=True,
    )
    return [[i for i in unique(ids) if i in papers] for ids in json.loads(result.stdout)]


def hybrid(a: list[str], b: list[str]) -> list[str]:
    scores: dict[str, float] = {}
    for ranking in (a, b):
        for rank, pmid in enumerate(ranking[:30], start=1):
            scores[pmid] = scores.get(pmid, 0) + 1 / (RRF_K + rank)
    return sorted(scores, key=scores.get, reverse=True)


def judge(question: str, paper: dict) -> bool:
    prompt = (
        "You help evaluate a search engine over abstracts of autism prevalence studies.\n"
        f"Question: {question}\n\nAbstract:\n{document_text(paper)}\n\n"
        "Would this abstract help answer the question, even partly? Reply with only yes or no."
    )
    # The EU inference profile spreads calls over several EU regions. Right after a model's Marketplace
    # subscription, some of them can still refuse for a while, so retry a few times before giving up.
    for attempt in range(6):
        try:
            response = bedrock.converse(
                modelId=JUDGE_MODEL,
                messages=[{"role": "user", "content": [{"text": prompt}]}],
                inferenceConfig={"maxTokens": 5, "temperature": 0},
            )
            break
        except bedrock.exceptions.AccessDeniedException:
            if attempt == 5:
                raise
            time.sleep(10)
    time.sleep(1)  # stay under the per-minute request limit
    usage["judge_in"] += response["usage"]["inputTokens"]
    usage["judge_out"] += response["usage"]["outputTokens"]
    return response["output"]["message"]["content"][0]["text"].strip().lower().startswith("yes")


def main() -> None:
    papers = load_studies()
    questions = json.loads(QUESTIONS.read_text(encoding="utf-8"))
    methods = {"Keywords (BM25)": keyword_rankings(papers), "Embeddings": embedding_rankings(questions, papers)}
    methods["Hybrid (RRF)"] = [hybrid(a, b) for a, b in zip(*methods.values())]

    labels = json.loads(LABELS.read_text(encoding="utf-8")) if LABELS.exists() else {}
    for i, q in enumerate(questions):
        known = labels.setdefault(q["id"], {})
        pool = unique(methods["Keywords (BM25)"][i][:POOL_DEPTH] + methods["Embeddings"][i][:POOL_DEPTH])
        for pmid in pool:
            if pmid not in known:
                known[pmid] = judge(q["question"], papers[pmid])
                LABELS.write_text(json.dumps(labels, indent=1) + "\n", encoding="utf-8")  # keep progress

    totals = {name: {"precision": 0.0, "recall": 0.0, "first": 0} for name in methods}
    print(f"\nTop {K} per question: relevant found / relevant in pool\n")
    print(f"{'question':26}" + "".join(f"{name:>18}" for name in methods))
    for i, q in enumerate(questions):
        relevant = {pmid for pmid, ok in labels[q["id"]].items() if ok}
        cells = []
        for name, rankings in methods.items():
            top = rankings[i][:K]
            hits = sum(pmid in relevant for pmid in top)
            totals[name]["precision"] += hits / K
            totals[name]["recall"] += hits / min(len(relevant), K) if relevant else 1
            totals[name]["first"] += bool(top) and top[0] in relevant
            cells.append(f"{hits}/{len(relevant)}")
        print(f"{q['id']:26}" + "".join(f"{c:>18}" for c in cells))

    n = len(questions)
    print(f"\n{'':26}" + "".join(f"{name:>18}" for name in methods))
    for metric, label in [("precision", f"precision@{K}"), ("recall", f"recall@{K}"), ("first", "first hit right")]:
        values = [totals[name][metric] / n for name in methods]
        print(f"{label:26}" + "".join(f"{v:>18.0%}" for v in values))

    # Haiku 4.5 price on Bedrock is not checked here; tokens are printed so the cost can be worked out.
    print(f"\nTokens this run: embeddings {usage['embed_tokens']:,}, judge in {usage['judge_in']:,} / out {usage['judge_out']:,}")


if __name__ == "__main__":
    main()
