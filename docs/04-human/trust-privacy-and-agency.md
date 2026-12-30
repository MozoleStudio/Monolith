# Trust, Privacy, and Human Agency

Interfaces that request sensitive sensors, present probabilistic outputs, or execute multi-step automation require explicit user control. Monolith grounds these rules in **Amershi et al. (2019)** (*Guidelines for Human-AI Interaction*, 18 principles across four stages) and **Shneiderman's (1983)** visibility and reversibility principles.

## Contextual Permission and Privacy Discipline

1. **Zero Cold Permission Walls:** Never demand camera, microphone, location, notification, or contacts access on first launch. Request each permission **when the user triggers a feature needing it**, preceded by one plain sentence stating what the permission enables and what still works if declined.
2. **Graceful Degradation on Refusal:** Declining an optional permission MUST NEVER block unrelated features or trigger repeat prompts on every launch. Provide a quiet settings path if the user later opts in.
3. **Live Sensor Transparency:** While capture hardware (microphone, camera, screen recording, continuous location) or background telemetry is active, display a persistent, non-dismissible indicator across views paired with a single-action pause or revoke control.
4. **Clear Data Boundaries:** Separate **local device state** (private, offline-capable) from **shared, published, or external state** (visible to collaborators, uploaded, or used for model training). Privacy-protective defaults MUST be active out of the box.

## Human-AI and Probabilistic Interaction Laws

Deterministic controls produce the same result every time; probabilistic and AI-assisted systems can misread intent, fabricate facts, or vary in confidence. Presenting probabilistic output with the same visual certainty as verified database records misleads the user.

Monolith applies the four stages of **Amershi et al. (2019)**:

### 1. Initially: Calibrated Expectations
- **State capabilities and limits plainly:** Clarify what an assistive system can do and where it is fallible before users rely on it for high-stakes work.
- **Mark synthetic or inferred content:** Generated drafts, predicted labels, and summaries MUST carry consistent provenance signifiers distinguishing them from human-authored or verified records.

### 2. During Interaction: Transparency and Interruptibility
- **Proportional autonomy under uncertainty:** For high-confidence, reversible edits (typo fixes, smart sorting), act immediately with `Undo`. When confidence drops or consequence rises (sending external messages, deleting records, changing production settings), step down automatically to preview-and-approve ([Messaging and Interruption](../05-communication/messaging-and-interruption.md)).
- **Live streaming and immediate halt:** Generative or autonomous steps exceeding `> 1 s` (crossing Nielsen's `1 s` flow boundary and approaching Pöppel's `3 s` subjective present) MUST stream intermediate progress showing what is being read, synthesized, or changed, paired with a reachable **Stop / Cancel** control responding within `< 100 ms`.
- **Inspectable reasoning and provenance:** When recommending an action, flagging an anomaly, or synthesizing sources, expose a one-click path to inspect **why** (`source citation`, `input data`, or `active rule`) without cluttering the primary view.

### 3. When Wrong: Direct Correction and Recovery
- **Frictionless dismissal and override:** Users MUST be able to reject, edit, regenerate, or bypass suggestions in one step (`Escape`, inline edit, or dismiss) without getting stuck in an assistive loop.
- **Granular editing:** Let users edit a single paragraph, parameter, or step directly instead of forcing all-or-nothing regeneration.
- **Atomic reversibility (`Undo`):** Multi-step automated edits MUST register as one inspectable diff with one-step rollback to the exact pre-action state.

### 4. Over Time: Respectful Memory and Global Control
- **Inspectable memory:** When a system retains preferences or prior context across sessions, show what is stored in plain language and allow selective deletion or reset.
- **Global opt-out:** Provide an unburied control to disable proactive suggestions, automation, or personalization without degrading deterministic features.

## Anti-Deception Ethics (Zero Dark Patterns)

Every Monolith interface rejects manipulative UI patterns unconditionally:

| Prohibited Deceptive Pattern | Mandatory Monolith Standard |
| :--- | :--- |
| **Asymmetric Opt-In / Opt-Out ("Roach Motel")** | Canceling a subscription, revoking consent, or starting account deletion MUST take no more steps or Fitts/Hick effort than enrolling. Prefer immediate reversible actions; reserve [destructive confirmation](../05-communication/messaging-and-interruption.md) solely for irreversible data loss, never to obstruct cancellation or consent withdrawal. |
| **Confirmshaming** | Decline controls use neutral, respectful wording (`"Not now"`, `"Keep free plan"`), never guilt-inducing copy (`"No thanks, I prefer losing money"`) |
| **Visual Misdirection** | Never place primary accent weight on a deceptive upsell or hidden opt-in while styling the honest choice like disabled grey text |
| **Fake Urgency or Scarcity** | Countdown timers, low-stock notices, and live viewer counts are permitted ONLY when backed by real-time constraints |
| **Hidden Costs or Silent Auto-Commit** | Total cost, recurring terms, and external side effects MUST appear clearly at full body contrast (`\|Lc\| >= 75`) prior to final commitment |

## Related

- [Cognition and Attention](cognition-and-attention.md)
- [Time and Feedback](time-and-feedback.md)
- [States and Affordances](../05-communication/states-and-affordances.md)
- [Messaging and Interruption](../05-communication/messaging-and-interruption.md)
- [Direct Manipulation and Gestures](../06-patterns/direct-manipulation-and-gestures.md)
