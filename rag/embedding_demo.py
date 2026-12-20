"""Step 2 of the RAG part: see what an embedding does before handing the job to a Knowledge Base.

An embedding model turns a text into a list of numbers (here 1024 of them). Texts with a similar meaning get
lists that point in a similar direction, so "how close are these two lists" works as "how close are these two
meanings". This script shows that twice:

1. A few short sentences, compared with each other.
2. One question, compared with every PubMed abstract: the closest abstracts are what a search would hand to Claude.

The Ask agent already searches these abstracts with keywords (BM25, lambda/src/studySearch.ts). This is the
meaning-based alternative, to compare against it.

It uses Amazon Titan Text Embeddings V2 on Bedrock. Embedding all 192 abstracts is about 60,000 tokens, a fraction
of a cent; the vectors are cached in data/text/ (git-ignored) so a second run costs almost nothing.

Run from the repo root:  python rag/embedding_demo.py "your question"
"""

import json
import sys
from pathlib import Path

import boto3

REGION = "eu-central-1"
MODEL = "amazon.titan-embed-text-v2:0"
ABSTRACTS = Path("data/text/abstracts.json")  # written by analysis/fetch_abstracts.py
CACHE = Path("data/text/embeddings_cache.json")

bedrock = boto3.client("bedrock-runtime", region_name=REGION)
tokens_used = 0


def embed(text: str) -> list[float]:
    global tokens_used
    body = json.dumps({"inputText": text, "dimensions": 1024, "normalize": True})
    response = json.loads(bedrock.invoke_model(modelId=MODEL, body=body)["body"].read())
    tokens_used += response["inputTextTokenCount"]
    return response["embedding"]


def similarity(a: list[float], b: list[float]) -> float:
    # The vectors are normalized (length 1), so the dot product is the cosine similarity: 1 = same direction.
    return sum(x * y for x, y in zip(a, b))


def sentences_demo() -> None:
    sentences = [
        "Children were screened in schools and then assessed by a psychiatrist.",
        "Pupils were checked at school, and a doctor confirmed the diagnosis.",
        "The study counted cases in the national health register.",
        "The weather in Vienna was cold in December.",
    ]
    vectors = [embed(s) for s in sentences]
    print("1) How close are these sentences? (1.00 = same meaning)\n")
    for i, s in enumerate(sentences):
        print(f"   [{i}] {s}")
    print()
    for i in range(len(sentences)):
        for j in range(i + 1, len(sentences)):
            print(f"   [{i}] vs [{j}]: {similarity(vectors[i], vectors[j]):.2f}")
    print()


def document_text(record: dict) -> str:
    return f"{record['title']}\n{record['author']} ({record['year_published']}), {record['country']}\n\n{record['abstract']}"


def search_demo(question: str) -> None:
    records = [r for r in json.loads(ABSTRACTS.read_text(encoding="utf-8")) if r["abstract"]]
    for record in records:
        record["id"] = record["pmid"]
    cache = json.loads(CACHE.read_text()) if CACHE.exists() else {}
    for record in records:
        if record["id"] not in cache:
            cache[record["id"]] = embed(document_text(record))
    CACHE.write_text(json.dumps(cache))

    q = embed(question)
    ranked = sorted(records, key=lambda r: similarity(q, cache[r["id"]]), reverse=True)
    print(f'2) Question: "{question}"\n   The 3 closest abstracts out of {len(records)}:\n')
    for record in ranked[:3]:
        score = similarity(q, cache[record["id"]])
        print(f"   {score:.2f}  {record['author']} ({record['year_published']}), {record['country']}")
        print(f"         {record['title']}")
    print()


if __name__ == "__main__":
    question = sys.argv[1] if len(sys.argv) > 1 else "How did studies in Iran find children with autism?"
    sentences_demo()
    search_demo(question)
    print(f"Tokens embedded in this run: {tokens_used:,} (Titan V2 bills per token; this is well under a cent)")
