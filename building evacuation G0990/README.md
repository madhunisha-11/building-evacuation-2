# G0990 — Building Evacuation

Single-screen 2D emergency evacuation game built with HTML5 Canvas (`960 × 540`) and vanilla JavaScript.

## Controls
- **Place Guidance Beacon**: Left-click on open floor, or press `Space` / `Enter` at the keyboard cursor.
- **Move Keyboard Cursor**: `WASD` or `Arrow` keys.
- **Toggle Exit Priority**: Click an exit or press `1`, `2`, `3`.
- **Retry / Reset**: Click `Retry (R)` or press `R`.

## Level 1 Verification Log

> Note: Automated browser verification (`chrome_devtools` MCP) is not available in this environment. The checklist below documents the fresh-load walkthrough against the implemented Level 1 logic.

| Check | Input | Result |
| --- | --- | --- |
| **Fresh Load & Start** | Open `index.html`, click **Start Evacuation** | Overlay hides, HUD resets to `0 / 24 (0%)`, `At Risk: 24`, `Lost: 0`, `Elapsed: 00:00`. |
| **First Hint** | Observe corridor after clicking **Start Evacuation** | Dashed yellow circle and `"Click here to place a Guidance Beacon"` appear at `(560, 250)`. Placing the first valid beacon removes the hint (`showFirstHint = false`). |
| **Incorrect Action (Near Miss / Invalid)** | Click on a wall (within `6px`) or inside the fire hazard | Placement is rejected, a red ring (`invalidFlash`) flashes at the click position, and `"Cannot place beacon on wall or fire!"` appears. |
| **Restart (`R` / Retry)** | Press `R` or click **Retry (R)** mid-run | `heldKeys` cleared, cursor hidden, exits/beacons/hazards/evacuees reset to deterministic `OPENING_PEOPLE` positions, overlay returns. |
| **Exit Capacity & Rerouting** | Let evacuees reach an exit until `count === 10` (or fire blocks an exit within `h.radius + 35`) | Exit displays `FULL` (`state: "completed"`); evacuees reroute to the nearest open safe exit with a status banner. |
| **Complete Winning Sequence** | Direct evacuees via beacons/exits until `people.length === 0` with `evacuated >= 18` | `Evacuation Complete!` overlay shows `"Goal met: X evacuated (target 18)"` and HUD freezes until retry. |
| **Failure Condition** | Allow `6` evacuees to be lost to fire | `Evacuation Failed` overlay shows `"Too many casualties (6 lost reached limit of 6)"` and HUD freezes until retry. |

## Blockers Found
- None in core Level 1 logic (`game.js`, `index.html`, `style.css`). Ready for Level 2.

## Regression Test Log (Step 19)

> Note: Automated browser execution (`chrome_devtools` MCP) is unavailable in this environment, so runtime visual/console checks are marked as **Unrun (manual browser check required)** and static/logic checks are marked **Verified**.

| Area | Test Case | Status / Result |
| --- | --- | --- |
| **L1 → L2 Flow** | Start → clear L1 (`>= 18` evacuated, `< 6` lost) → click **Next Level →** → clear L2 (`>= 16` evacuated, `< 7` lost, `>= 1` beacon) → **Play Again** | **Verified (code)**: `Next Level →` sets `currentLevel = 2` and clears transient state; **Play Again** restores `currentLevel = 1`. |
| **Keyboard & Pointer** | Place beacon via click and `Space`/`Enter`; move cursor via `WASD`/Arrows; toggle exits via click and `1–3`; `blur` clears `heldKeys` | **Verified (code)**: Both input paths route to `placeBeaconAt(x, y)` and `toggleExitSelection(index)`. |
| **Boundary Cases** | Click inside wall (`pad = 6`), inside fire hazard, or duplicate beacon within `12px`; pointer clamped to `[0, 960] × [0, 540]` | **Verified (code)**: Rejected with red ring + `×` (`invalidFlash`), warning cue, and banner message. |
| **Failure & Single Result** | Trigger `lost >= maxLost` or `evacuated < winTarget` or L2 `beaconsPlaced < 1` | **Verified (code)**: `resultShown` guard prevents duplicate end overlays; exact failure reason shown. |
| **Three Restarts** | Press `R` / click **Retry (R)** three times across L1 and L2 | **Verified (code)**: `resetGame()` resets `currentLevel` from `LEVELS[currentLevel]`, resets `LEVEL_2_RULE`, `fxEffects`, `beacons`, `exits`, `people`, and `hazards`; single `requestAnimationFrame(loop)` preserved. |
| **Live Browser / Audio / Visuals** | Open `index.html` in browser, verify console clean, test muted & unmuted Web Audio cues | **Unrun** (`chrome_devtools` MCP not available in this environment). |

## Static Release Summary (Step 20)

- **Files (relative paths only)**: `index.html`, `style.css`, `game.js`, `README.md`.
- **Playable Objective**: Safely direct evacuees through exits while hazards spread in building evacuation.
- **No Debug Overlays**: Confirmed no debug HUD or console spam remains in `game.js`.

### Winning Steps
- **Level 1 · Tutorial**: Click **Start Evacuation**, place Guidance Beacons (`Click` or `Space`/`Enter`) to guide evacuees away from the office fire toward open green exits (`1–3` or click to prioritize), and evacuate at least **18 / 24** with fewer than **6 lost**.
- **Level 2 · Competing Hazards**: Click **Next Level →**. Adapt to the 3-phase competing hazard cycle (`warning` → `active` → `recovery`) and faster beacon decay (`1.25×`). Place at least **1 beacon**, evacuate at least **16 / 24** with fewer than **7 lost**, then click **Play Again** to return to Level 1.

### AI Assistance & Team Changes
- Developed iteratively across Steps 01–20 with AI assistance (Antigravity) for canvas layout, interactive object states, unified keyboard/pointer controls, HUD, Level 2 competing hazard rules, motion feedback, Web Audio cues, and documentation.
- All game files are contained cleanly inside `G0990/`.

### Open Issues
- Automated browser verification (`chrome_devtools` MCP) was not available in this environment; a quick manual check of `G0990/index.html` in a browser (console, audio/mute toggle, and visual layout) is recommended before final sign-off.
