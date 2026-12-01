# LangSmith evaluation quick start

Run these commands from `rag-loaded/` after creating `.venv` and installing dependencies with `.venv/bin/pip install -e ".[dev]"`. Put `LANGSMITH_API_KEY` and, if needed, `LANGSMITH_ENDPOINT` in `.env`. The commands use only the bundled synthetic Confluence pages and recorded answers.

```bash
# Check all 14 cases without uploading anything
DEBUG=false .venv/bin/python -m scripts.langsmith_lab --mode local

# Create the editable dataset in your LangSmith workspace
DEBUG=false .venv/bin/python -m scripts.langsmith_lab --mode seed \
  --dataset rag-loaded-synthetic-lab

# Run the app against that dataset and upload scored experiment rows
DEBUG=false .venv/bin/python -m scripts.langsmith_lab --mode cloud \
  --dataset rag-loaded-synthetic-lab
```

In LangSmith, open **Datasets & Experiments → rag-loaded-synthetic-lab**. Edit or duplicate examples under **Examples**, then run the cloud command again. Open **Experiments** to inspect each case, the app output, and scores. Use **Compare** to compare runs. The runner reuses an existing dataset, so your UI edits are retained. Keep `case_id` set to one of the bundled cases; the target uses it to select synthetic pages and a recorded model response. A new scenario needs a matching case, corpus, and response fixture in the repo.

Scores: `reranker_acl_safe` and `selected_acl_safe` check source permissions; `page_recall_at_10` and `mrr_at_10` measure retrieval; `status_match`, `literal_facts_match`, and `citation_valid` check the answer contract. `outcome` shows the response status. Retrieval relevance scores are absent for cases with no expected page. Literal matching and citation validity do not establish semantic support; the labels are drafts. For metric details and case explanations, see [the full lab guide](docs/langsmith-evaluation-lab.md).
