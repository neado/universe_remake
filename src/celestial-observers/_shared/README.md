# Observation shell

Use only when a standalone Atlas orbit lab is appropriate. Inline telescope toggles and native surface/flight instruments use their existing families instead.

`createObservationShell({ id, label, matches, render })` returns a sync binding with positional arguments `app, systemId, targetId, resetInput`. `matches` must check the exact authored system and body IDs. `render({ doc, dialog, body, heading, eyebrow, close })` builds only the contents of a new native dialog and may return a callback to run once after the dialog is visible. Use scoped target styles or the panel's two CSS variables; leave the launcher, visibility gating, label, navigation key isolation, Escape, close/focus restoration, and removal on route switch to this module. Dialog contents and live listeners are recreated on repeat open; attach observers or animations only with explicit lifetime cleanup.

Never put scientific constants, evidence excerpts or target graphics in this module. Preserve per-target calculations and native proof. Use separately addressed bodies even if a name or system is similar. For changes to the shell, verify actual native launch, mouse/touch or keyboard control, focus restore/reopen and route exit in at least two differently configured labs on the exact same build. Preserve the per-body 8–16 unique-frame and source-label requirements.
