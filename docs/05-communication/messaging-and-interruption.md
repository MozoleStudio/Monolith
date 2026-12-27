# Messaging and Interruption

Every message an interface displays costs human working memory and interrupts active thought. An interface that greets minor confirmations with blocking modals, or hides critical data loss behind disappearing toasts, violates respect for the person on the other side of the glass.

Monolith governs communication through an **Interruption Severity Spectrum**, a strict **Error Anatomy**, a preference for **Reversibility over Confirmation**, and disciplined interface writing.

---

## The Interruption Severity Spectrum

The disruption an interface inflicts MUST remain proportional to two variables: **consequence severity** (can the user lose work or cause irreversible harm?) and **temporal urgency** (must the user act *right now*?).

| Tier | Channel | Modality | Spatial Scope | When Permitted | Forbidden Use |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Inline Status / Helper** | Passive, zero interruption | Anchored directly beside source field or object | Field validation, live save status (`"Saved"`), empty states, character counters | Blocking user workflow for a fixable single-field error |
| **2** | **Contextual Hint / Popover** | Non-modal, light-dismiss | Attached to trigger element | On-demand definition (`Tooltip`), focused inline edit or rich preview (`Popover`) | Auto-opening unsolicited marketing tips or critical error messages |
| **3** | **Ephemeral Notification (`Toast`)** | Non-blocking, auto-dismissing | Viewport corner (`z-toast`, Level 3 shadow) | Brief confirmation of a background or off-canvas action (`"Archived"`, `"Link copied"`), ideally paired with an `Undo` action | Long error paragraphs, required legal decisions, or messages the user MUST read to proceed |
| **4** | **Persistent Region Banner (`Alert`)** | Non-blocking, persistent until resolved | Top of affected region or canvas | System-wide degradation (`"Offline — changes queued"`), account limits, security warnings affecting ongoing work | Trivial one-off confirmations that should auto-clear |
| **5** | **Blocking Modal (`AlertDialog`)** | Modal focus trap, $C^2$ scrim, Level 4 shadow | Centered across viewport | **Reserved** for irreversible high-consequence actions that cannot be undone, or mandatory decisions blocking continuation | Routine confirmations (`"Are you sure you want to log out?"`), promotional announcements, or recoverable deletes |

### Notification Hygiene (`Toast` Discipline)
- **Auto-dismiss timing:** A standard confirmation toast with no action persists for roughly **`3–5 s`** (one to two Pöppel subjective-present windows so a reader can complete a natural saccade and read `~8–12` words comfortably). Any toast carrying an `Undo` action MUST default to `6–8 s`, MUST NOT auto-dismiss before `6 s` even with an explicit timeout, and **MUST pause its dismiss timer immediately on pointer hover or keyboard focus**.
- **Stacking limit:** Never flood the corner with more than **3 concurrent visible toasts** (within Cowan's $4 \pm 1$ chunk bound); coalesce rapid identical events (`"4 files uploaded"` rather than four stacked cards) and cap entrance stagger at $M = 60\text{ ms}$.

---

## Error Anatomy

Every error message in Monolith MUST satisfy **three mandatory clauses**:

1. **Exact Cause (Plain Language):** State *what* happened in the user's domain vocabulary, never raw status codes (`"Error 422"`), internal identifiers, or blaming phrasing (`"You entered an invalid value"`).
2. **Concrete Recovery Action:** Tell the user *how* to fix or proceed right now, ideally providing the direct one-step recovery control (`Retry`, `Reconnect`, `Edit limit`, `Paste again`) inline inside the error surface.
3. **Preservation of User Effort:** A validation failure, expired session, or network drop MUST NEVER silently wipe out text, form entries, or canvas work the person has already created. Preserve draft state locally and let the user retry once the fault clears.

| Poor Message (Prohibited) | Monolith-Compliant Message |
| :--- | :--- |
| `"Invalid input."` | `"End date must be on or after the start date (12 May)."` |
| `"Error 503: Upstream timeout."` | `"Could not save changes because the server did not respond. Your edits are kept here. [Retry]"` |
| `"Failed to upload file."` | `"report.pdf is 48 MB, which exceeds the 25 MB limit. Compress the file or split it into parts."` |

---

## Reversibility (`Undo`) Over Confirmation Dialogs

Confirmation dialogs (`"Are you sure you want to delete this item?"`) appear safe on paper, yet empirical HCI practice demonstrates that users rapidly habituate to repetitive modals and click `"Confirm"` reflexively, **eliminating protection precisely when a real mistake happens** while adding constant Fitts and cognitive friction to every intentional action.

Monolith enforces a **Reversibility Hierarchy**:

1. **First Choice — Instant Execution + `Undo`:** For every action that can be soft-deleted, archived, or buffered (deleting a note, moving a message, clearing a filter, dismissing an item), execute immediately within `< 100 ms` and surface a calm `Toast` offering one-click `Undo` (plus standard keyboard undo shortcut).
2. **Second Choice — Proportional Friction Without Habitual Modals:** For rare, genuinely irreversible actions (permanently purging a database, transferring ownership, publishing to external recipients), use a blocking `AlertDialog` whose **affirmative action names the exact consequence** (`"Delete project"` instead of `"OK"` or `"Yes"`), whose default focus rests on the **safe Cancel action**, and (for catastrophic loss) requires explicit named verification (typing the target resource name).

---

## Interface Writing Precision

Microcopy obeys the exact same signal-to-noise discipline as typography and color:

- **Action-specific verbs on buttons:** Pair the verb with its object when ambiguity exists (`"Discard draft"` / `"Keep editing"` instead of `"Yes"` / `"No"`, which forces the user to re-read the body paragraph to parse polarity).
- **Front-load meaning:** Place the distinguishing keyword in the first two words of every heading, menu item, and error notice so readers capture intent during the opening fixation on a line (consistent with left-biased word-identification dynamics in reading; Rayner, 1998).
- **No decorative chatter:** Omit filler pleasantries (`"Oops!"`, `"Whoops!"`, `"Hold on tight!"`), especially during failures, where cute tone trivializes lost work. State facts calmly, directly, and respectfully.
- **Honest defaults:** Pre-selected options, opt-in checkboxes, and primary button emphasis MUST align with the user's clear interest rather than dark-pattern persuasion.

---

## Related

- [Cognition and Attention](../04-human/cognition-and-attention.md)
- [Time and Feedback](../04-human/time-and-feedback.md)
- [States and Affordances](states-and-affordances.md)
- [Overlays and Depth](../06-patterns/overlays-and-depth.md)
- [Input and Forms](../06-patterns/input-and-forms.md)
