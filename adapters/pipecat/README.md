# Pipecat adapter (example)

> Not legal advice. Fictional data only. One of four equal peer adapters.

Shows the three call-trust-kit touchpoints inside a Pipecat pipeline. Pipecat is
Python, so the kit's decisions are produced once (the kit is JavaScript/TypeScript)
and consumed in the pipeline — in practice you would either (a) run the kit's CLI
ahead of time to render the disclosure/quiet-hours decision, or (b) port the pure
decision functions. This example shows the integration *points* in Python
pseudocode plus the kit calls they correspond to.

- **Pre-call:** a frame handler gates the pipeline start on the quiet-hours
  decision.
- **First bot turn:** a processor injects the disclosure text.
- **Transcription frame:** a STOP-class keyword emits an opt-out event.

```bash
python example.py
```
