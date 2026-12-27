# Trust, Privacy, and Human Agency

Interfaces that request sensitive sensors, display probabilistic recommendations, or run multi-step automated workflows require explicit user control. Hiding uncertainty behind false confidence, interrupting cold launches with permission walls, or obscuring how to stop an automated process breaks that contract.

Monolith grounds trust and agency in **Amershi et al. (2019)** (*Guidelines for Human-AI Interaction*, 18 validated principles across four temporal stages) and **Shneiderman's (1983)** principles of continuous visibility and reversibility.

---

## Contextual Permission and Privacy Discipline

1. **Zero Cold Permission Walls:** Never demand camera, microphone, location, notification, or contacts permissions on initial application launch before the user has expressed intent. Request each permission **at the moment a user triggers a feature requiring it**, preceded by one plain sentence stating *what* the access enables and *what still works* if declined.
2. **Graceful Degradation on Refusal:** Declining an optional permission MUST NEVER lock the user out of unrelated capabilities or trigger nagging repeat prompts on every subsequent launch. Offer a quiet, discoverable settings link if the user later chooses to enable it.
3. **Live Sensor Transparency:** Whenever sensitive capture hardware (microphone, camera, screen recording, continuous location) or background telemetry is active, display an unmistakable, persistent, non-dismissible indicator visible across all views, paired with a single-action revoke or pause control.
4. **Honest Data Boundaries:** Distinguish clearly between **local device state** (private, offline-capable) and **shared, published, or external state** (visible to collaborators, uploaded to remote servers, or used for model training). Privacy-protective defaults MUST be active out of the box.

---

## Human-AI and Probabilistic Interaction Laws

Deterministic UI controls execute the exact same transformation every time; probabilistic and AI-assisted systems can misinterpret intent, hallucinate facts, or drift in confidence. Treating probabilistic output with the same visual certainty as deterministic database records deceives the user.

Monolith organizes probabilistic interaction across the four temporal stages established by **Amershi et al. (2019)**:

### 1. Initially — Calibrated Expectations
- **Declare capability and boundaries honestly:** Make clear what an assistive system can do *and* where it is probabilistic or fallible before the user relies on it for high-stakes decisions.
- **Visual distinction of synthetic or inferred content:** Generated drafts, predicted labels, and automated summaries MUST carry subtle, consistent provenance signifiers distinguishing them from human-authored or verified records.

### 2. During Interaction — Transparency and Interruptibility
- **Proportional autonomy under uncertainty:** When confidence is high and impact is easily reversible (such as typo correction or smart sorting), act with instant `Undo`. When uncertainty rises or consequence severity grows (sending external messages, deleting records, modifying production configurations), **narrow autonomy automatically**: shift from silent execution to preview-and-approve ([Messaging and Interruption](../05-communication/messaging-and-interruption.md)).
- **Live streaming and immediate halt:** Long-running generative or autonomous steps (`> 1 s`, crossing the Nielsen and Pöppel windows) MUST stream visible intermediate progress showing *what* is currently being read, synthesized, or modified, paired at all times with a prominent, reachable **Stop / Cancel** control responding within `< 100 ms`.
- **Inspectable reasoning and provenance:** When an interface recommends an action, highlights an anomaly, or synthesizes an answer from sources, expose a one-click path to inspect **why** (`source citation`, `input data`, or `active rule`) without cluttering the primary reading view.

### 3. When Wrong — Direct Correction and Recovery
- **Frictionless dismissal and override:** Users MUST be able to reject, edit, regenerate, or bypass automated suggestions with a single action (`Escape`, direct inline edit, or dismiss) without being trapped inside an assistive loop when manual control is faster.
- **Granular editability:** Allow users to modify one paragraph, parameter, or step of a generated artifact directly rather than forcing all-or-nothing regeneration.
- **Atomic reversibility (`Undo`):** Multi-step automated edits MUST register as a coherent, inspectable diff with one-step rollback so a person can return to the exact pre-action state.

### 4. Over Time — Respectful Memory and Global Control
- **Inspectable memory:** If a system remembers user preferences or prior context across sessions, expose what it remembers in plain language and allow selective deletion or reset.
- **Global opt-out:** Provide a clear, unburied global control to disable proactive suggestions, automation, or personalization without degrading core deterministic functionality.

---

## Anti-Deception Ethics (Zero Dark Patterns)

Every Monolith interface MUST uphold communicative honesty, rejecting manipulative patterns unconditionally:

| Prohibited Deceptive Pattern | Mandatory Monolith Standard |
| :--- | :--- |
| **Asymmetric Opt-In / Opt-Out ("Roach Motel")** | Canceling a subscription, revoking consent, or deleting an account MUST take no more steps or Fitts/Hick effort than enrolling did |
| **Confirmshaming** | Decline buttons use neutral, respectful language (`"Not now"`, `"Keep free plan"`), never guilt-inducing copy (`"No thanks, I prefer losing money"`) |
| **Visual Misdirection** | Never swap primary accent weight onto a deceptive upsell or hidden opt-in while camouflaging the honest user choice as disabled grey text |
| **Fake Urgency or Scarcity** | Countdown timers, stock warnings, and live viewer badges are permitted ONLY when backed by verifiable real-time constraints |
| **Hidden Costs or Silent Auto-Commit** | Total cost, recurring terms, and external side effects MUST appear clearly at full body contrast (`\|Lc\| >= 75`) prior to final commitment |

---

## Related

- [Cognition and Attention](cognition-and-attention.md)
- [Time and Feedback](time-and-feedback.md)
- [States and Affordances](../05-communication/states-and-affordances.md)
- [Messaging and Interruption](../05-communication/messaging-and-interruption.md)
- [Direct Manipulation and Gestures](../06-patterns/direct-manipulation-and-gestures.md)
