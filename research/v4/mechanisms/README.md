# V4 Mechanism Folders

Every active v4 product mechanism owns a folder named with its exact mechanism ID:

```text
research/v4/mechanisms/<mechanism-id>/
```

The folder is the independent work and review boundary. It should contain, as applicable:

- `mechanism.json`: identity, typed product ports, implementation and sidecar status.
- `src/`: the product transformation and its public typed API.
- `fixtures/`: known-good inputs and expected outcomes.
- `tests/`: contract, correctness, determinism, refusal, and handoff checks.
- `visualization/`: a purpose-built human-review instrument.
- `evaluation/`: the scoped question, falsifier, review record, and score calculation.
- `README.md`: claim, limits, commands, and current evidence status.

Mechanism folders may import shared third-party dependencies, but must not reach into another
mechanism's fixtures, evaluation results, or visualization. Cross-mechanism product work uses the
typed artifact contract. Review records, expected outcomes, and scores remain sidecars and must never
become product inputs.

Generated review output and human responses are not committed unless a separately authorized evidence
study freezes them.
