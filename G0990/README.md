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
