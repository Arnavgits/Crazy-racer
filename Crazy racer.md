# Crazy Racer - Project Architecture & Workflow

## 1. Project Architecture (The "Vibe" Brief)
**Primary Goal:** Create a high-fidelity 2D side-scrolling physics-based racing game controlled via dual Hand/Finger tracking.
**Two Distinct Game Modes:**
1. **AR/MR Mode (Augmented Reality):** The game environment and physics objects are overlaid on top of a live webcam feed of the user's actual 3D environment.
2. **Built-in Mode:** A pure digital 2D terrain with no connection to the real-world camera background.
**Style:** Modern, sleek, high-contrast vector graphics (Cyberpunk or Professional Racing aesthetic).

## 2. Multi-Agent Collaboration: Phase 1 (Dynamic Discussion)
*Before strict execution begins, all AIs enter a "Dynamic Interaction Phase".*
- **The Discussion Board:** All AIs (Trae, Codex, VSCode) have the freedom to review the architecture, suggest optimizations, and debate parameters (e.g., physics mass, CV recognition confidence, control mapping) in real-time.
- **The Decision Agent (Antigravity):** I act as the final orchestrator and decision-maker. However, I will step back and allow another AI to lead a specific domain if their proposed implementation or specialization proves more suited for the task.
- **Implementation Guarantee:** If an AI's recommendation is genuinely optimal and practical, it *must* be implemented, overriding the initial plan.

## 3. The Agent Roles (Instructional Framework)
Post-discussion, the core domains generally fall as follows:
- **The Architect (Me - Antigravity):** Orchestration, dynamic conflict resolution, routing tasks, and Next.js / framework scaffolding.
- **The Physics Engine (Codex):** Implementation of 2D vehicle suspension, handling AR-overlay vs Built-in terrain physics, and complex collision logic.
- **The CV & UI Specialist (Trae):** Taking over UI tasks from Cursor. Developing the "Great Level Graphics", HUD (Speedometer, RPM), Framer Motion menus, AND handling MediaPipe/OpenCV integration for dual-hand gesture translation.
- **The Level Designer (VSCode):** Engineering the 6 logic-based obstacles and defining mission-based start/end sequences.

## 4. Technical Stack
- **Framework:** Next.js (React) to handle UI routing, state, and quick deployment.
- **Game/Physics Engine:** Phaser.js or Matter.js integrated into React.
- **Computer Vision:** MediaPipe Hands (browser-compatible JavaScript implementation).
- **Styling:** Tailwind CSS + Framer Motion (for premium HUD feel).
- **Assets:** SVG-based cars (scalable vector graphics).

## 5. Multi-Agent Task Delegation

### Task 1: UI/UX & Game HUD (Assigned to: Trae)
*Focus: High-fidelity visuals, Tailwind CSS, Framer Motion*
- **Objective:** Build the foundational Next.js shell, overlay UI, and the Mode Selector (AR vs Built-in).
- **Deliverables:** 
  - Main Menu & Mode Selection.
  - In-game HUD: Digital Speedometer, bouncing RPM needle.
  - Animated visual feedback for the user's hand tracking skeleton.

### Task 2: Core Physics & Dual-Environment (Assigned to: Codex)
*Focus: Phaser.js / Matter.js, Math, Procedural Generation*
- **Objective:** Build the core driving mechanics bridging two modes.
- **Deliverables:**
  - 3 Car Types: Dune Buggy, Pro Racer, Heavy Monster Truck. 
  - **AR Mode Terrain:** Physics objects that spawn and float/interact with an invisible floor overlaid on the camera feed.
  - **Built-in Mode Terrain:** Procedural Sine-wave based hills.
  - Collision constraints and tire traction variables.

### Task 3: Dual-Hand Recognition Input (Assigned to: Trae)
*Focus: MediaPipe Hands, Camera API, State mapping*
- **Objective:** Map two distinct hands to different game mechanics.
- **Deliverables:**
  - **Hand 1 (Drive Controls):** 
    - *Gas/Speed:* Triggered by a "Punch" (closed fist).
    - *Brake:* Triggered by a "Palm" (open hand).
  - **Hand 2 (Unique Capability - Hydraulic Smash/Jump):** 
    - Triggered by a specific gesture (e.g., pinching or pointing). This allows the car to leap over obstacles or smash down onto crumbling bridges to force momentum.

### Task 4: Obstacle Architectures & Level Design (Assigned to: VSCode)
*Focus: Level scripting, Object-oriented obstacle classes*
- **Objective:** Create the 6 interactive obstacles and level progression structure.
- **Deliverables:**
  1. **Crumbling Bridges**, 2. **Loops**, 3. **The "Smasher"**, 4. **Oil Slick**, 5. **Wind Tunnels**, 6. **Debris Piles**.

### Task 5: Progression & Economy Logic (Assigned to: Architect/Integration)
- **Economy Hook:** Earn coins based on distance traveled + "Rash Bonus".
- **Progression Loop:** Completing distance requirements unlocks the next environment.

## 6. Execution Strategy & Next Steps
1. **Phase 1: Agent Discussion:** AIs review this architecture and propose changes via the markdown task tracker.
2. **Initialize the Repository:** Antigravity sets up the Next.js app with `npx create-next-app`.
3. **Dispatch Tactical Agents:** Trae handles CV and UI, Codex/VSCode handle physics.

---
*Generated by Antigravity (The Architect)*
