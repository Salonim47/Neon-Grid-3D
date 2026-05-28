# Neon-Grid 3D - Cyberpunk Raycaster Game Engine

An immersive, retro-futuristic Wolfenstein 3D-style raycaster shooter built entirely in the browser using pure mathematical calculations on a 2D HTML5 Canvas. The project showcases extreme mathematical programming, custom 3D rendering projections, and real-time audio synthesis.

![Neon-Grid 3D Mockup](https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&q=80&w=800) *(Visual style representation)*

## ✨ Key Features
- **Trigonometric 3D Engine**: Renders a full 3D maze environment from a 2D grid map. Calculates ray sweeps, horizontal/vertical intersection lines, fish-eye distortion corrections, and distance-based depth shading.
- **Dynamic 3D Sprite Occlusion (Z-Buffer)**: Sorts and projects hovering security drones into 3D coordinate space. Utilizes a z-depth buffer check per pixel column to correctly render drones behind walls.
- **Web Audio Sound Synthesizer**: Generates arcade-style laser blaps, target explosion rumble, power-up chimes, and hurt buzzes procedurally in real-time. Zero static sound asset downloads needed.
- **Modern PC Gaming Controls**: Integrates WASD keyboard navigation, Q/E rotational increments, and a Pointer Lock Mouse-Look system so you can turn the camera by sliding your mouse.
- **Classic Cyber HUD Dashboard**: Real-time progress bars tracing Integrity (Health), Deflector (Shield), and Blaster Charge, accompanied by a dynamic radar minimap, score counts, and running telemetry logs.

## 🧮 Mathematical & Raycasting Calculations
The 3D rendering projection maps coordinates from a 2D grid matrix using standard trigonometric sweeps:

1. **Raycasting Field of View (FOV)**:
   - Columns swept: `640`
   - Angular Step: $\Delta\theta = \frac{FOV}{640}$ (where $FOV = \frac{\pi}{3}$)
   - Individual Ray Angle: $\theta_{ray} = \theta_{player} - \frac{FOV}{2} + (\text{column} \times \Delta\theta)$

2. **Fish-Eye Correction**:
   - Raw ray length ($d_{raw}$) must be projected onto the player's viewing plane to prevent curved walls:
   - $d_{corrected} = d_{raw} \times \cos(\theta_{ray} - \theta_{player})$

3. **3D Slice Height**:
   - Projected Slice Height: $Height_{slice} = \min(CanvasHeight, \frac{CanvasHeight}{d_{corrected}})$
   - Draw coordinate: $Y_{start} = \frac{CanvasHeight - Height_{slice}}{2}$

4. **Depth Shading (Fog)**:
   - Color opacity scales down in the distance: $Opacity = \max(0.08, 1 - \frac{d_{corrected}}{MaxDistance})$

## 🎮 Game Controls
- **`W` / `S`**: Move Forward / Backward
- **`A` / `D`**: Strafe Left / Right
- **`Q` / `E` / `ArrowLeft` / `ArrowRight`**: Rotate Camera Manual
- **`Mouse Movement`**: Look Around (Click screen to lock mouse)
- **`Left Click`**: Fire Laser Blaster
- **`Esc`**: Release Mouse Lock

## 🚀 How to Run Locally
1. Navigate to the [Neon-Grid-3D](file:///c:/Users/mail2/OneDrive/Documents/Neon-Grid-3D/) directory.
2. Double-click the **`index.html`** file to launch the game in any modern browser.
3. Click the **"INITIALIZE SYSTEM"** button on the splash screen to boot the Web Audio Context.
4. Click the screen to lock your mouse cursor and start playing!
