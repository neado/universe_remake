# Aurelia-D: native copper crescent revision

This is an in-game flight presentation for the existing fictional moon, not a preview panel or observational claim. The registered route remains `atlas-orbit:dgarden-i`.
At entry the existing displaced body faces the player using the component crescent's local bearing; a modeled warm illuminant and negative phase angle place White Crown just inside the illuminated rim. The physical view remains freely flyable. This is not a pixel-for-pixel port of the component's camera.
Open the native flight HUD and click **补光对照**: the same geometry and bearing are lit from the broader reference direction. Click again to restore the crescent. Once a field site is selected, the existing neutral-direction site illumination returns; re-enter the route to return to the crescent. False-color still describes modeled ejecta and is not tinted by the warm illuminant. The neighboring bodies, routes, and histories are unchanged.

The standalone replay script is `tools/celestial-tests/dgarden-i/crescent-replay.py`. Build the Atlas HTML and Explore products from the immutable candidate; invoke:
```sh
python tools/celestial-tests/dgarden-i/crescent-replay.py --freeze dist --source-commit SHA --out OUTPUT
node tools/celestial-native-proof.mjs OUTPUT/native-proof.json
```
The screenshot pair measures a fixed ROI and inspects the actual native renderer draw (same index count, mode, model, view, and projection), then resumes the four surface sampling actions, tests flight takeover and runs the exit/reentry/neighbor lifecycle. Animate neither comparison with fixture input nor substitute component renders. Await independent coordinator replay before formal acceptance.

## Submission status

This branch is a source candidate for independent review, not an acceptance record. Atlas-only pilot on the previous isolated build measured 51.43% of the fixed region changing by at least 16/255; the old site comparison, four sampling steps, manual flight, exit/re-entry and adjacent-body checks were exercised. This is not evidence for both products at the branch commit. Rebuild both products from the branch, capture original game evidence and run the verifier before recording acceptance. Do not alter claims or queue for this recheck.
