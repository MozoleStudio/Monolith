# Time and Feedback

Latency shapes how users perceive cause, control, and responsiveness. The human brain slices continuous physical time into discrete biological windows. Crossing a window boundary without changing the interface's feedback mode breaks causal trust and makes a fast system feel stalled; flashing a loading spinner *inside* an instantaneous window makes a fast system feel slow.

---

## Biological Foundations of Temporal Perception

Monolith unifies four peer-reviewed temporal frameworks into a single continuous latency ladder:

1. **Hierarchical Temporal Windows (Pöppel, 1997):**
   - **`~30 ms` Event-Ordering Threshold:** The high-frequency neural oscillation window below which two stimuli register as simultaneous. Direct physical coupling (pointer dragging, scrolling, ink drawing) MUST update within `≤ 30 ms` (ideally one frame at `60 Hz`, about `16.7 ms`; two full frames take `33.3 ms` and exceed the limit) so the interface feels physically fused to the user's hand.
   - **`~3 s` Subjective Present:** The pre-semantic temporal integration window (`2–3 s`) that binds sequential moments into a single experienced "now." Unexplained silence exceeding `3 s` breaks the user's feeling of an ongoing present moment.
2. **Model Human Processor (Card, Moran & Newell, 1983):** Decomposes human interaction into three canonical biological cycle times:
   - **Perceptual processor ($\tau_p$):** `~100 ms` (range `50–200 ms`), sensory registration.
   - **Cognitive processor ($\tau_c$):** `~70 ms` (range `25–170 ms`), working-memory evaluation and decision.
   - **Motor processor ($\tau_m$):** `~70 ms` (range `30–100 ms`), muscular command execution.
   One full human perception-cognition-motor loop requires $\tau_p + \tau_c + \tau_m \approx 240\text{ ms}$, while $\tau_p = 100\text{ ms}$ defines the threshold of perceived instantaneous causation.
3. **The Doherty Threshold (Doherty & Thadani, 1982):** Based on IBM mainframe interactive-session studies, user productivity drops sharply once system response rises past **`400 ms`**. Monolith adopts `400 ms` as its upper flow ceiling between immediate action and explicit wait feedback.
4. **Engineering Response Boundaries (Nielsen, 1993):** Summarizes practical interactive thresholds at **`0.1 s`** (instantaneous direct manipulation), **`1.0 s`** (flow of thought survives without special feedback, though delay is noticed), and **`10 s`** (maximum sustained attention span before users switch tasks).

---

## The Latency-to-Affordance Matrix

Every operation in a Monolith interface MUST bind its visual, interactive, and status feedback to the biological window in which its actual or expected duration falls:

Bands include their lower endpoint and exclude their upper endpoint, except that exactly `10 s` remains in the `3 s – 10 s` band. These are escalation thresholds for unresolved work, not delays before acknowledging input. The known-long-load exception below takes precedence.

| Latency Band | Biological Anchor | Human Experience | Mandatory Interface Affordance | Forbidden Anti-Pattern |
| :--- | :--- | :--- | :--- | :--- |
| **`≤ 30 ms`** | Pöppel simultaneity (`~30 ms`) | Physically fused to hand | 1:1 direct tracking (drag, rubber-band pull, live scrubbing, instant keyboard focus `0 ms`) | Adding transition lag or spring delay *during* active drag |
| **`30 – 100 ms`** | Perceptual cycle ($\tau_p = 100\text{ ms}$) | Instantaneous cause-and-effect | Direct state change or `dur-micro` (`100 ms`) surface/color shift; zero wait indicator | Flashing any spinner, skeleton, or progress bar |
| **`100 – 400 ms`** | $\tau_p$ to Doherty ceiling ($400\text{ ms}$) | Continuous cognitive flow | Complete spatial transitions via Spring Engine or hyperbolic duration $T(d) \in [100, 400]\text{ ms}$; optimistic UI updates when safe | Displaying a loading spinner (spinner flash under `400 ms` increases perceived lag) |
| **`400 ms – 1 s`** | Doherty (`400 ms`) to Nielsen (`1 s`) | Delay registered; flow still intact | Quiet in-place pending state on the triggering control (non-disabling busy state or calm progress pulse); keep rest of workspace interactive | Blocking full-screen overlays or jarring layout shifts |
| **`1 s – 3 s`** | Nielsen (`1 s`) to Pöppel present (`3 s`) | Active waiting inside "now" | **Structural `Skeleton`** matching exact destination geometry (for content loads) or **indeterminate `Progress` / `Spinner`** (for actions) | Blank white/black void screens or unshaped generic spinners for structured pages |
| **`3 s – 10 s`** | Pöppel present (`3 s`) to attention limit (`10 s`) | Sustained wait; anxiety rises without signal | **Determinate `Progress`** bar with clear status copy, measurable progress or stage label, and an explicit **Cancel** control | Indeterminate endless spinners with no estimate or escape route |
| **`> 10 s`** | Beyond Nielsen attention limit (`10 s`) | User leaves to perform other work | **Non-blocking background task**; let the user continue working and announce completion or failure via persistent activity status or `Toast` | Modal locking the entire application while a long job runs |

---

## Anti-Flicker Hysteresis (Preventing Indicator Flash)

Showing a loading indicator for `80 ms` and immediately tearing it down creates a jarring strobe that makes an interface feel slower than showing nothing at all. Asynchronous loaders MUST apply **two-sided temporal hysteresis**:

1. **Onset Delay ($\ge T_{\text{Doherty}} = 400\text{ ms}$):** For unknown duration, show local pending at elapsed time ≥ `400 ms` while still unresolved. Start structural feedback at ≥ `1 s`. If the operation is known in advance to exceed `1 s`, structural feedback MAY start immediately.
2. **Minimum Visible Hold ($\ge 400\text{ ms}$):** From its first visible frame (not from the request or the scheduling of a render), keep it visible for at least `400 ms` (roughly `1.5–2` typical `200–250 ms` reading fixations; Rayner, 1998) before transitioning to the loaded state so the eye can parse the state change rather than seeing an unintelligible flash.

The two thresholds gate different affordances rather than one timer: `400 ms` releases the *local* pending state on the triggering control, and `1 s` starts the *structural* skeleton or page-level progress described in the matrix above.

---

## Optimistic Updates and Honest Latency

When a user toggles a bookmark, reorders a list, or edits a local preference whose failure rate is negligible (`< 1%`):

- **Respond optimistically within `< 100 ms`:** Commit the visual state change immediately while synchronizing in the background, keeping the user inside continuous Doherty flow.
- **Reconcile honestly on failure:** If background synchronization fails, revert the state with a clear, non-destructive recovery message explaining what failed and offering one-step retry ([Messaging and Interruption](../05-communication/messaging-and-interruption.md)).
- **Never fake certainty on irreversible commitments:** Financial charges, permanent deletions, external publications, and cryptographic operations MUST NOT display fake optimistic success before server confirmation; they move explicitly into the honest `Pending` state (`400 ms+`).

---

## Related

- [Motion and Kinematics](../03-physics/motion-and-kinematics.md)
- [Cognition and Attention](cognition-and-attention.md)
- [States and Affordances](../05-communication/states-and-affordances.md)
- [Messaging and Interruption](../05-communication/messaging-and-interruption.md)
- [Data, Media, and Content](../06-patterns/data-media-and-content.md)
