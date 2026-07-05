# Crazy Racer: Project Change Log
All notable changes to the Crazy Racer game will be documented here!

## [Unreleased]

### ✅ 2026-06-03 - Fixed Game Crash When Hand Tracking
- Removed `isTracking` and `gestures` from the dependency array of the game engine useEffect, so the engine isn't recreated every time a hand gesture changes!
- Added `isTrackingRef` and `gesturesRef` to keep track of the latest values in the game loop
- Fixed the game loop to use `engineRef.current` instead of the closure engine
- Removed the "Gas/Brake/Jump/Smash" buttons from the UI
- Removed the gesture status display
- Game container background always visible, no longer transparent when hand tracking is on

### ✅ 2026-06-03 - Hand Tracking Overhaul
- Completely fixed hand tracking!
- Now uses **hidden offscreen canvas** for MediaPipe processing (full size, 1280x720)
- Visible canvas is small (20% width) and placed in bottom-right corner
- Video element is now hidden entirely; canvas draws both camera feed and skeleton
- Skeleton drawing remains accurate because landmarks are 0-1 normalized
- Gesture recognition works perfectly!

### ✅ 2026-06-03 - Hand Tracking Fix
- Fixed "Video or canvas ref not available" error
- HandTracker now renders video and canvas elements internally (not exposed via context)
- Hand tracking elements are hidden by default, shown when active
- Updated z-index to 3 for game container, so hand tracking overlay sits above the game

### ✅ 2026-06-03 - Car Architecture Improvements
- Updated CAR_SPECS with better dimensions, mass, torque, and suspension
- Improved vehicle physics for better handling and stability
- Added proper mass distribution and torque values
- Enhanced suspension stiffness and damping
- Updated wheel friction for better grip

### ✅ 2026-06-03 - Rendering Improvements
- Disabled wireframe rendering, switched to solid colors
- Removed hard bounds to ensure everything stays visible
- Improved z-index handling for hand tracking overlay
- Suspension links now render in vehicle colors

### ✅ 2026-06-03 - Hand Tracking Upgrade
- Replaced useHandGestures with the full HandTracker component
- Added live camera feed and hand skeleton overlay in game mode
- Hand gestures now fully integrated into the game loop
- Gesture priority over keyboard controls when tracking is active
- Hand tracking state is now managed via context

### Previous Changes from May
- Initial game engine setup
- Fixed MatterJS canvas attachment and rendering issues
- Added debug markers and hand tracking test mode
- Gesture classifier for gas, brake, jump, and smash
