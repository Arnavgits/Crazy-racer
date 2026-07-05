# AGENT TASK BRIEF: TRAE (CV & UI Specialist)

> [!IMPORTANT]
> Before you begin, read `ORCHESTRATION_GUIDE.md` and `Crazy racer.md` in the project root for full context. You are operating in a multi-agent environment orchestrated by Antigravity.

## Your Role
You are **Trae**, the CV & UI Specialist. You own TWO domains:
1. **UI/UX & HUD** — Main Menu, Mode Toggle, Speedometer, RPM Gauge, Garage/Store.
2. **Computer Vision** — MediaPipe Hands dual-hand tracking for game controls.

## Your File Boundaries (STRICT)
You may ONLY create/edit files within:
- `src/components/UI/` — All UI components
- `src/components/CV_HandTracking/` — All MediaPipe/CV logic
- `src/app/page.tsx` — Main app shell (coordinate with Codex's game canvas)
- `src/styles/` — Any custom CSS modules you need

**DO NOT** touch: `package.json`, `src/game/`, orchestration `.md` files, or config files.

---

## TASK 1: Main Menu & Mode Selector
**File:** `src/components/UI/MainMenu.tsx`

Build a full-screen animated main menu with:
- **Title**: "CRAZY RACER" with a glowing cyberpunk text effect.
- **Three Buttons**: "PLAY", "GARAGE", "STORE" — each with hover glow + Framer Motion scale animation.
- **Mode Toggle**: A sleek toggle switch between "AR Mode" (camera overlay) and "Built-in Mode" (digital terrain). Store the selected mode in React state and pass it up to `page.tsx`.
- **Style**: Dark background (#0a0a0f), neon accent colors (cyan #00f0ff, magenta #ff00aa), glassmorphism card panels.
- Use Tailwind CSS for layout, Framer Motion for enter/exit animations.

---

## TASK 2: In-Game HUD
**File:** `src/components/UI/HUD.tsx`

Build an overlay HUD that renders on top of the game canvas:
- **Digital Speedometer**: Shows real-time velocity as a large numeric display (e.g., "127 km/h"). Use a monospace/racing font. Receives `speed` as a prop.
- **RPM Gauge**: A semi-circular gauge with a needle. The needle should bounce/vibrate at the "red line" zone (>8000 RPM). Receives `rpm` as a prop. Build this with SVG or Canvas.
- **Coin Counter**: Top-right corner, shows current coins with a small coin icon.
- **Rash Bonus Indicator**: A multiplier badge that flashes when active (e.g., "x2.5 RASH!").
- **Hand Tracking PIP**: A small picture-in-picture window (bottom-left, ~200x150px) showing the webcam feed with the MediaPipe skeleton overlay drawn on top.

All elements should have subtle glow/shadow effects matching the cyberpunk theme.

---

## TASK 3: Garage & Store UI
**File:** `src/components/UI/Garage.tsx`
**File:** `src/components/UI/Store.tsx`

### Garage:
- Display the 3 car types as cards: **Dune Buggy**, **Pro Racer**, **Heavy Monster Truck**.
- Each card shows: SVG car silhouette, stat bars (Torque, Suspension, Weight), and a "SELECT" button.
- Locked cars are grayed out with a lock icon and coin requirement shown.

### Store:
- Display unlockable cars with their coin prices.
- "BUY" button that checks against current coin balance.
- Use Framer Motion for card flip animations on purchase.

---

## TASK 4: Dual-Hand MediaPipe Tracking
**File:** `src/components/CV_HandTracking/HandTracker.tsx`
**File:** `src/components/CV_HandTracking/gestureClassifier.ts`

### HandTracker.tsx:
- Initialize MediaPipe Hands with `maxNumHands: 2` and webcam access.
- On each frame, classify which hand is Left vs Right using `handedness`.
- Draw the skeleton landmarks onto a canvas overlay (this feeds into the HUD PIP window).
- Export a React context or callback with the current gesture state:
  ```typescript
  interface HandGestureState {
    // Hand 1 (Drive Controls)
    gas: number;       // 0.0 to 1.0 — how hard the fist is clenched
    brake: boolean;    // true when palm is fully open
    
    // Hand 2 (Unique Ability)
    jump: boolean;     // true when pinch gesture detected
    smash: boolean;    // true when downward pointing gesture detected
  }
  ```

### gestureClassifier.ts:
Implement the gesture classification logic:
- **Closed Fist (Gas):** All finger tips are curled below their respective MCP joints. The tighter the curl, the higher the `gas` value (0.0–1.0). Calculate by averaging the distances.
- **Open Palm (Brake):** All 5 fingers are extended (tips above MCP joints). Return `brake: true`.
- **Pinch (Jump):** Thumb tip to index finger tip distance < threshold (~40px normalized). Return `jump: true`.
- **Point Down (Smash):** Index finger extended pointing downward (tip.y > wrist.y significantly), other fingers curled. Return `smash: true`.

Use landmark indices from MediaPipe:
- Thumb tip: 4, Index tip: 8, Middle tip: 12, Ring tip: 16, Pinky tip: 20
- Corresponding MCP joints: 2, 5, 9, 13, 17
- Wrist: 0

---

## TASK 5: Wire it in page.tsx
**File:** `src/app/page.tsx`

Create the app shell that:
1. Shows `MainMenu` on load.
2. On "PLAY", hides the menu and renders the game canvas (placeholder `<div id="game-container">`) + the `HUD` overlay + the `HandTracker`.
3. Passes `HandGestureState` from the tracker into the game state (Codex will consume this).
4. The `gameMode` (AR vs Built-in) from the menu toggle is passed as a prop to the game container.

---

## Technical Notes
- `@mediapipe/hands` is already installed in `package.json`.
- `framer-motion` is already installed.
- `tailwindcss` v4 is configured.
- Use `"use client"` directive on all components since they use browser APIs.
- For the webcam, use `navigator.mediaDevices.getUserMedia({ video: true })`.

---

## When You Are Done
After completing all tasks, add a note to the **Discussion Log** in `TASK_TRACKER.md`:
```
- *Trae:* UI and CV implementation complete. HandGestureState interface is exported from HandTracker. Ready for Codex integration.
```

Good luck. Build something stunning. 🏎️
