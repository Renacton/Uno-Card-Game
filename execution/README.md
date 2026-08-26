# Execution

This folder contains **deterministic Python scripts** — the worker layer of the 3-layer architecture.

Each script should be:
- **Self-contained** — reads inputs from CLI args or `.env`, writes outputs to `.tmp/` or a cloud service
- **Idempotent where possible** — safe to run multiple times
- **Well-commented** — explain *why*, not just *what*
- **Testable** — include a `if __name__ == "__main__":` block

## Naming Convention

```
execution/<verb>_<noun>.py
```

Examples: `build_deck.py`, `score_round.py`, `export_results.py`

## Available Scripts

| Script | Purpose |
|--------|---------|
| _(none yet — add as you build features)_ | |

---

> Before writing a new script, check this folder first.
> Prefer extending an existing script over creating a duplicate.
