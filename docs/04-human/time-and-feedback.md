# Time and Feedback

Latency determines whether an interface feels responsive or stalled. Human time perception divides into discrete biological windows: waiting too long to show feedback breaks trust, while flashing a spinner inside an instant window makes a fast system feel slow.

## Biological Foundations of Temporal Perception

Monolith aligns feedback timing to four peer-reviewed temporal frameworks:

1. **Hierarchical Temporal Windows (Pöppel, 1997):**
   - **`~30 ms` Event-Ordering Threshold:** Below `30 ms`, two events register as simultaneous. Direct manipulation (dragging, scrolling, drawing) MUST update within `≤ 30 ms` (one `60 Hz` frame is `16.7 ms`; two full frames reach `33.3 ms` and break simultaneity) so surfaces feel fused to the hand.
   - **`~3 s` Subjective Present:** The `2–3 s` integration window that binds consecutive moments into one continuous "now." Silence beyond `3 s` breaks the user's sense of ongoing progress.
2. **Model Human Processor (Card, Moran & Newell, 1983):** Defines three biological cycle times:
   - **Perceptual processor ($\tau_p$):** `~100 ms` (range `50–200 ms`), sensory registration and perceived instant causation.
   - **Cognitive processor ($\tau_c$):** `~70 ms` (range `25–170 ms`), working-memory evaluation.
   - **Motor processor ($\tau_m$):** `~70 ms` (range `30–100 ms`), muscular execution.
   One perception-cognition-motor loop takes roughly `240 ms`.
3. **The Doherty Threshold (Doherty & Thadani, 1982):** Interactive productivity falls once system response exceeds **`400 ms`**. Monolith uses `400 ms` as the boundary between uninterrupted flow and explicit wait feedback.
4. **Engineering Response Boundaries (Nielsen, 1993):** Summarizes practical thresholds at **`0.1 s`** (instant direct manipulation), **`1.0 s`** (flow survives without special feedback, though delay is noticed), and **`10 s`** (attention limit before users switch tasks).

## The Latency-to-Affordance Matrix

Match every operation's visual and interactive feedback to the temporal band of its elapsed or expected duration.

**Boundary rules:** Interior bands are half-open `[low, high)`. At the outer ends, `≤ 30 ms` includes `30 ms` (so the next band is `> 30 – 100 ms`, while `100 ms` begins `100 – 400 ms`), and `10 s` stays inside `3 s – 10 s` (making the final band strictly `> 10 s`). These thresholds govern escalation for unresolved work; immediate input acknowledgment never waits, and known-long operations follow the exception below.

| Latency Band | Biological Anchor | Human Experience | Mandatory Interface Affordance | Forbidden Anti-Pattern |
| :--- | :--- | :--- | :--- | :--- |
| **`≤ 30 ms`** | Pöppel simultaneity (`~30 ms`, inclusive) | Physically fused to hand | 1:1 in-bounds tracking, immediate rubber-band resistance beyond stops, live scrubbing, instant `0 ms` keyboard focus | Adding transition lag or spring delay during active drag |
| **`> 30 – 100 ms`** | Below perceptual cycle ($\tau_p = 100\text{ ms}$, exclusive) | Instantaneous cause-and-effect | Direct state commit and immediate confirmation (`< 100 ms`: optimistic update, copy notice, validation recovery, Stop/Cancel response); no wait indicator | Flashing any spinner, skeleton, or progress bar |
| **`100 – 400 ms`** | $\tau_p$ (`100 ms`, inclusive) to Doherty ceiling ($400\text{ ms}$, exclusive) | Continuous cognitive flow | Photometric `dur-micro` (`100 ms`) shifts and spatial transitions via Spring Engine or hyperbolic duration $T(d) \in [100, 400]\text{ ms}$ (finite $d$ stays `< 400 ms`); safe optimistic updates | Showing a loading spinner (spinner flash under `400 ms` increases perceived lag) |
| **`400 ms – 1 s`** | Doherty (`400 ms`) to Nielsen (`1 s`) | Delay noticed; flow still intact | Quiet in-place pending state on the triggering control (non-disabling busy cue or calm pulse); keep rest of workspace interactive | Blocking overlays or layout shifts |
| **`1 s – 3 s`** | Nielsen (`1 s`) to Pöppel present (`3 s`) | Active waiting inside "now" | **Structural `Skeleton`** matching destination geometry (content loads) or **indeterminate `Progress` / `Spinner`** (actions) | Blank void screens or generic spinners for structured views |
| **`3 s – 10 s`** | Pöppel present (`3 s`) to attention limit (`10 s`) | Sustained wait; uncertainty rises | **Determinate `Progress`** bar with clear status copy, measurable stage or progress, and an explicit **Cancel** control | Indeterminate spinners with no estimate or escape route |
| **`> 10 s`** | Beyond Nielsen attention limit (`10 s`) | User moves to another task | **Non-blocking background job**; allow continued work and announce completion or failure via persistent status or `Toast` | Modal locking the application during a long job |

## Anti-Flicker Hysteresis (Preventing Indicator Flash)

Flashing a loader for `80 ms` and removing it creates a jarring strobe that feels slower than showing nothing. Asynchronous loaders MUST apply **two-sided temporal hysteresis**:

1. **Onset Delay ($\ge T_{\text{Doherty}} = 400\text{ ms}$):** When duration is unknown, show local pending feedback at elapsed time ≥ `400 ms` if still unresolved, and escalate to structural feedback at ≥ `1 s`. If an operation is known in advance to exceed `1 s`, structural feedback MAY start immediately.
2. **Minimum Visible Hold ($\ge 400\text{ ms}$):** From its first visible frame, keep the feedback area present for at least `400 ms`. If work finishes or cancels during that hold, stop motion and clear the busy state immediately; a static completion message may occupy the remaining window without blocking interaction or reporting false activity ([Cognition and Attention](cognition-and-attention.md)).

Each threshold triggers a separate affordance: `400 ms` starts local pending state on the active control, and `1 s` escalates to a page skeleton or structural progress bar.

## Optimistic Updates and Honest Latency

For local preferences, bookmarks, and list reorders whose failure rate is negligible (`< 1%`):

- **Commit optimistically within `< 100 ms`:** Update visual state immediately while syncing in the background to stay inside Doherty flow.
- **Reconcile honestly on failure:** If sync fails, revert cleanly with a clear recovery notice and one-step retry ([Messaging and Interruption](../05-communication/messaging-and-interruption.md)).
- **Never fake irreversible success:** Payments, permanent deletions, external publishes, and cryptographic actions MUST NOT display optimistic completion before server confirmation; move them honestly into `Pending` (`400 ms+`).

## Related

- [Motion and Kinematics](../03-physics/motion-and-kinematics.md)
- [Cognition and Attention](cognition-and-attention.md)
- [States and Affordances](../05-communication/states-and-affordances.md)
- [Messaging and Interruption](../05-communication/messaging-and-interruption.md)
- [Data, Media, and Content](../06-patterns/data-media-and-content.md)
