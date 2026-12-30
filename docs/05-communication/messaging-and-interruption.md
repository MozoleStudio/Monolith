# Messaging and Interruption

Every notification, banner, or modal competes for working memory and interrupts active work. Monolith matches interruption strength to real consequence and urgency through an **Interruption Severity Spectrum**, a three-part **Error Anatomy**, a bias toward **Reversibility over Confirmation**, and concise interface copy.

## The Interruption Severity Spectrum

Choose the lightest channel proportional to **consequence severity** (risk of lost work or irreversible harm) and **urgency** (whether action is needed right now):

| Tier | Channel | Modality | Spatial Scope | When Permitted | Forbidden Use |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Inline Status / Helper** | Passive, zero interruption | Directly beside source field or object | Field validation, live save status (`"Saved"`), empty states, character counters | Blocking a workflow for a fixable single-field error |
| **2** | **Contextual Hint / Popover** | Non-modal, light-dismiss | Attached to trigger element | On-demand definitions (`Tooltip`), compact inline edits or previews (`Popover`) | Unsolicited marketing tips or critical error messages |
| **3** | **Ephemeral Notification (`Toast`)** | Non-blocking, auto-dismissing | Viewport corner (`Toast / Hint` rank `5`, Level 3 shadow) | Brief confirmation of background or off-canvas actions (`"Archived"`, `"Link copied"`), ideally paired with `Undo` | Long error explanations, required legal decisions, or messages the user must read to proceed |
| **4** | **Persistent Region Banner (`Alert`)** | Non-blocking, persistent until resolved | Top of affected region or canvas | System degradation (`"Offline: changes queued"`), account limits, security warnings affecting ongoing work | Routine confirmations that should clear on their own |
| **5** | **Blocking Modal (`AlertDialog`)** | Modal focus trap, $C^2$ scrim, Level 4 shadow | Centered across viewport | **Reserved** for irreversible high-consequence actions or mandatory decisions blocking continuation | Routine confirmations (`"Are you sure you want to log out?"`), promotions, or recoverable deletes |

### Notification Hygiene (`Toast` Discipline)
- **Auto-dismiss timing:** Standard confirmation toasts without actions persist for **`3–5 s`** (one to two Pöppel subjective-present windows, enough to glance and read `~8–12` words). Any toast carrying an `Undo` action MUST default to `6–8 s`, MUST NOT auto-dismiss before `6 s` even if a shorter explicit timeout is passed, and **MUST pause its timer immediately on pointer hover or keyboard focus**.
- **Stacking limit:** Never display more than **3 concurrent visible toasts** (inside Cowan's $4 \pm 1$ chunk bound). Coalesce rapid identical events (`"4 files uploaded"` instead of four stacked cards) and cap entrance stagger at $M = 60\text{ ms}$.

## Error Anatomy

Every error message MUST contain **three parts**:

1. **Plain Cause:** State what happened in the user's own terms, never raw HTTP codes (`"Error 422"`), internal IDs, or blaming phrasing (`"You entered an invalid value"`).
2. **Concrete Recovery:** Explain how to resolve the issue right now and include a one-step action (`Retry`, `Reconnect`, `Edit limit`, `Paste again`) inline whenever possible.
3. **Preservation of User Effort:** Validation errors, expired sessions, and network drops MUST NEVER discard typed text, form input, or canvas edits. Keep draft work intact locally so the user can retry once the issue clears.

| Poor Message (Prohibited) | Monolith-Compliant Message |
| :--- | :--- |
| `"Invalid input."` | `"End date must be on or after the start date (12 May)."` |
| `"Error 503: Upstream timeout."` | `"Could not save changes because the server did not respond. Your edits are kept here. [Retry]"` |
| `"Failed to upload file."` | `"report.pdf is 48 MB, which exceeds the 25 MB limit. Compress the file or split it into parts."` |

## Reversibility (`Undo`) Over Confirmation Dialogs

Repetitive `"Are you sure?"` modals train users to click `"Confirm"` automatically, stripping away protection when an actual mistake occurs while slowing down every intentional edit.

Monolith applies a two-step **Reversibility Hierarchy**:

1. **First Choice: Instant Execution + `Undo`:** For soft-deletes, archives, moves, and filter resets, execute immediately within `< 100 ms` and display a calm `Toast` with one-click `Undo` alongside standard keyboard undo.
2. **Second Choice: Proportional Friction for Irreversible Loss:** Reserve blocking `AlertDialog` confirmations for rare, genuinely irreversible actions (purging a database, transferring ownership, publishing externally). Name the exact consequence on the affirmative button (`"Delete project"` instead of `"OK"` or `"Yes"`), place initial focus on the safe **Cancel** button, and require typed resource-name verification for catastrophic loss.

## Interface Writing Precision

Microcopy follows the same signal-to-noise discipline as typography and color:

- **Action-specific button verbs:** Pair verbs with objects when ambiguity exists (`"Discard draft"` / `"Keep editing"` instead of `"Yes"` / `"No"`).
- **Front-load keywords:** Put the distinguishing term in the first two words of headings, menu items, and error notices so users capture intent during their opening fixation (Rayner, 1998).
- **Skip filler chatter:** Avoid cute exclamations (`"Oops!"`, `"Whoops!"`, `"Hold on tight!"`), especially on failures where light tone trivializes lost work. State facts calmly and directly.
- **Honest defaults:** Pre-selected options, opt-in checkboxes, and primary button emphasis MUST reflect the user's interest, never manipulative persuasion.

## Related

- [Cognition and Attention](../04-human/cognition-and-attention.md)
- [Time and Feedback](../04-human/time-and-feedback.md)
- [States and Affordances](states-and-affordances.md)
- [Overlays and Depth](../06-patterns/overlays-and-depth.md)
- [Input and Forms](../06-patterns/input-and-forms.md)
