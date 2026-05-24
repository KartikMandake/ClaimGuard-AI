---
name: Precision Intelligence System
colors:
  surface: '#f8f9ff'
  surface-dim: '#d8dae0'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f3f9'
  surface-container: '#eceef4'
  surface-container-high: '#e6e8ee'
  surface-container-highest: '#e1e2e8'
  on-surface: '#191c20'
  on-surface-variant: '#414750'
  inverse-surface: '#2e3135'
  inverse-on-surface: '#eff0f6'
  outline: '#717781'
  outline-variant: '#c1c7d2'
  surface-tint: '#0b61a1'
  primary: '#005c9b'
  on-primary: '#ffffff'
  primary-container: '#2e75b6'
  on-primary-container: '#f5f8ff'
  inverse-primary: '#9ecaff'
  secondary: '#475e8c'
  on-secondary: '#ffffff'
  secondary-container: '#b2c9fe'
  on-secondary-container: '#3c5482'
  tertiary: '#00655c'
  on-tertiary: '#ffffff'
  tertiary-container: '#008075'
  on-tertiary-container: '#ddfff9'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d1e4ff'
  primary-fixed-dim: '#9ecaff'
  on-primary-fixed: '#001d36'
  on-primary-fixed-variant: '#00497c'
  secondary-fixed: '#d8e2ff'
  secondary-fixed-dim: '#afc6fb'
  on-secondary-fixed: '#001a41'
  on-secondary-fixed-variant: '#2e4673'
  tertiary-fixed: '#89f5e7'
  tertiary-fixed-dim: '#6bd8cb'
  on-tertiary-fixed: '#00201d'
  on-tertiary-fixed-variant: '#005049'
  background: '#f8f9ff'
  on-background: '#191c20'
  surface-variant: '#e1e2e8'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  sidebar-width: 260px
  header-height: 64px
  gutter: 20px
---

## Brand & Style
The design system is engineered for high-stakes analytical environments where clarity, speed, and accuracy are paramount. The brand personality is **authoritative, vigilant, and objective**, reflecting the AI’s role in surfacing hidden patterns within complex data. 

The visual style follows a **Corporate Modern** aesthetic. It prioritizes data density and legibility over decorative flair. The interface uses a "Dashboard-First" philosophy, employing clean white surfaces against a sophisticated deep-navy foundation to establish a clear hierarchy between navigation and content. The emotional response should be one of "controlled urgency"—providing analysts with the tools to make critical decisions without cognitive overload.

## Colors
This design system utilizes a structured palette designed to differentiate between systemic navigation and analytical insights.

- **Primary Blue (#2E75B6):** Used for primary actions, active states, and focus indicators.
- **Deep Navy (#1F3864):** Reserved exclusively for the global sidebar and high-level navigation to provide a strong structural frame.
- **Teal Accents (#0D9488):** Utilized for AI-driven features and specialized data visualizations to distinguish "machine intelligence" from manual inputs.
- **Background (#F9FAFB):** A cool light gray that reduces eye strain during long investigation sessions.
- **Semantic Risk Palette:** Green, Amber, and Red are strictly reserved for risk scoring and status indicators. These must maintain high contrast against white card backgrounds.

## Typography
Inter is the foundational typeface, chosen for its exceptional legibility in data-heavy tables and small-scale labels. 

- **Scale:** The system uses a tight scale to maximize information density.
- **Hierarchy:** Use `label-md` for table headers and section titles to create clear structural divisions. 
- **Numerical Data:** For claim amounts and risk percentages, ensure `tabular-nums` (monospaced numbers) is enabled via CSS to allow for easy vertical scanning in tables.
- **Mobile:** On smaller viewports, `display-lg` should scale down to 24px (`headline-md`) to ensure headers do not wrap excessively.

## Layout & Spacing
The layout employs a **fixed-fluid hybrid model**. 
- **Sidebar:** A fixed 260px sidebar anchored to the left.
- **Main Content:** A fluid area using a 12-column grid with 20px gutters. 
- **Margins:** Standard page margins are 32px on desktop, scaling down to 16px on mobile.

Data density is achieved through the "Compact" spacing rhythm (4px/8px increments). Use 16px padding inside cards for standard information and 12px for data tables to allow more rows to be visible above the fold.

## Elevation & Depth
Depth is signaled through **Tonal Layering** and **Subtle Ambient Shadows**.

- **Level 0 (Background):** #F9FAFB. No shadow.
- **Level 1 (Cards/Surface):** White (#FFFFFF) with a 1px border (#E5E7EB) and a soft, low-blur shadow (0px 1px 3px rgba(0,0,0,0.05)).
- **Level 2 (Modals/Popovers):** White (#FFFFFF) with a more pronounced shadow (0px 10px 15px -3px rgba(0,0,0,0.1)).
- **Sidebar:** The Navy sidebar occupies the lowest visual plane (Level 0), acting as the "foundation" for the lighter content layers stacked on top.

## Shapes
The design system uses **Soft (Level 1)** roundedness to maintain a professional, enterprise feel while softening the "sharpness" of data-heavy layouts.

- **Buttons & Inputs:** 0.25rem (4px).
- **Cards & Analysis Blocks:** 0.5rem (8px).
- **Pills & Badges:** Full radius (9999px) to distinguish them from interactive buttons.

## Components

### Navigation & Headers
- **Sidebar:** Deep Navy background. Icons should be light gray (#94A3B8) with white active states and a 3px primary blue left-border indicator.
- **Top Header:** Clean white background with a bottom border. Role badges (e.g., "Senior Investigator") use a subtle gray fill with dark text.

### Badges & Status Pills
- **Risk Badges:** High-contrast background with white text (Red for High, Amber for Medium, Green for Low). Include a "Machine Confidence" percentage inside the badge.
- **Status Pills:** Use "ghost" styling (light tinted background, dark text). 
    - *Pending:* Light Blue / Navy text.
    - *Approved:* Light Green / Dark Green text.
    - *Rejected:* Light Red / Dark Red text.

### AI Analysis Cards
Specialized containers with a **Teal left-accent border (4px)**. These cards house AI-generated explanations, probability charts, and "Red Flag" lists. Use a slightly different background tint (#F0FFD4 or similar very faint teal) to signal that the content was generated by the system, not a human user.

### Forms & Inputs
Inputs use a 1px border (#D1D5DB). On focus, the border transitions to Primary Blue with a 2px soft outer glow. Use "Compact" height (36px) for table filters and "Standard" height (44px) for detail pages.

### Lists & Tables
Rows should feature a subtle hover state (#F3F4F6). Column headers must be sticky. The "Primary Key" (e.g., Claim ID) should be bolded in Primary Blue to indicate it is a clickable drill-down link.