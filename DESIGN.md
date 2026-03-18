# Design System: FitTrack
**Project ID:** 14915233958186922630

## 1. Visual Theme & Atmosphere
The atmosphere is "Dark, Ethereal, and Verdant." It relies on a pitch-black OLED aesthetic overlaid with heavily blurred glassmorphic cards and vibrant, glowing neon-green and soft-tertiary highlights. It feels premium, futuristic yet organic (due to the green tones), and deeply focused on minimal cognitive load through high-contrast typography and vast negative space.

## 2. Color Palette & Roles
* **Pitch OLED Black** (`#0e0e0e`) - `surface-container-lowest`: The absolute deep background of the application, used to save battery and create massive contrast.
* **Frosted Charcoal** (`#201f1f` / `rgba(53, 53, 52, 0.4)`) - `surface-container` / `glass-card`: Used for the translucent, glassmorphic floating cards.
* **Glowing Emerald** (`#7ed99e`) - `primary` / `surface-tint`: The hero color. Used for primary calls to action, active navigation states, and the glowing progress rings.
* **Vibrant Mint** (`#5ddda1`) - `secondary`: A slightly brighter secondary highlight for active data points.
* **Soft Coral/Melon** (`#ffb4a5`) - `tertiary`: A warm secondary accent color used to contrast the heavy greens, often for secondary metrics or alerts.
* **Crisp Alabaster** (`#e5e2e1`) - `on-surface`: Primary text color, slightly softened from pure white to reduce eye strain.
* **Muted Sage Grey** (`#becabe`) - `on-surface-variant`: Secondary text color used for labels, timestamps, and subtle hints.
* **Dark Moss Border** (`#3f4941`) - `outline-variant`: Used at very low opacity (5% - 15%) for subtle borders around glass cards to give them physical edges.

## 3. Typography Rules
* **Headline Font:** `Manrope` (Weights: 600, 800) - Used for enormous, bold dashboard numbers and section titles. Has a very modern, geometric presence.
* **Body Font:** `Manrope` (Weight: 400) - Used for standard paragraph text.
* **Label/Micro-copy Font:** `Inter` (Weights: 400, 500, 600) - Used for tiny, uppercase tracking labels (e.g., "TARGET MET"). Extremely legible at small sizes.

## 4. Component Stylings
* **Glass Cards (`.glass-card`):** Softly rounded (`0.75rem`), utilizing a dark translucent background (`rgba(53, 53, 52, 0.4)`) with a massive 20px background blur. They feature an ultra-thin border (`border-outline-variant/5`) and sometimes a glowing drop shadow (`primary-glow` or `tertiary-glow` = `0 0 20px rgba(..., 0.15)`).
* **Progress Rings (`.vitality-ring`):** Thick SVG circles with rounded caps (`stroke-linecap="round"`), heavily utilizing conic gradients or glowing dropshadows beneath the stroke.
* **Floating Bottom Navigation:** A pill-shaped (`rounded-full`) glassmorphic container floating above everything with a stark drop shadow, featuring minimalist icon + text columns. The active state highlights the entire column with the Primary color.
* **Buttons:** Can be either solid Primary with contrasting dark text (`on-primary`), or subtle glassmorphic shapes. Very rounded (`rounded-full` or `rounded-lg`).

## 5. Layout Principles
* **Heavy Padding:** Extensive use of breathing room (`p-6`, `p-8` on cards) to separate data points.
* **Bento Grid Structures:** Content is organized into a cohesive grid system, often mixing wide spanning cards with smaller square statistic blocks.
* **Z-axis Elevation:** Visual hierarchy is completely reliant on the blur opacity and subtle neon glow dropshadows, ensuring critical data "floats" closer to the user.
