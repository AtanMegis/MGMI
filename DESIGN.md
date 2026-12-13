---
name: MGMI Trace & Operations
description: Readable inventory, provenance, and offline sales reconciliation.
colors:
  cobalt: "#1E40AF"
  paper: "#FAFAF8"
  ink: "#0D0D0D"
  surface: "#F0F0EE"
  divider: "#D8D8D6"
  muted: "#59616B"
  green: "#176B4B"
  green-soft: "#E2F2EA"
  amber: "#805510"
  amber-soft: "#FFF1D6"
  red: "#A32B2B"
  red-soft: "#FBE8E6"
  green-ink: "#14533c"
  cobalt-deep: "#17368f"
  active-blue: "#17378f"
  data-ink: "#22314f"
  body-ink: "#30343a"
  focus-blue: "#315bd3"
  signal-ink: "#343c4b"
  nav-ink: "#363b43"
  connected-ink: "#3b584a"
  status-slate: "#65718a"
  amber-ink: "#704806"
  nav-marker: "#747a83"
  red-ink: "#8e2020"
  cobalt-border: "#a9b4d8"
  cobalt-selection-border: "#dce4ff"
  scrollbar-thumb: "#aeb4c2"
  field-border: "#bfc2c7"
  green-border: "#c1e3d1"
  table-rule: "#e8e8e5"
  cobalt-selection: "#edf1ff"
  danger-border: "#efc9c5"
  amber-border: "#f1dfb6"
  nav-hover: "#f1f2f2"
  note-surface: "#f5f6fa"
  quiet-hover: "#f5f7ff"
  table-head: "#f7f7f5"
  white: "#fff"
typography:
  tiny:
    fontSize: "8px"
  micro:
    fontSize: "9px"
  caption:
    fontSize: "10px"
  small:
    fontSize: "11px"
  control:
    fontFamily: "Roboto Flex, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 650
    lineHeight: 1.2
  supporting:
    fontSize: "13px"
  body:
    fontFamily: "Roboto Flex, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  section:
    fontSize: "16px"
  brand:
    fontSize: "25px"
    fontWeight: 760
    letterSpacing: "-0.06em"
  brand-mobile:
    fontSize: "21px"
  title-mobile:
    fontSize: "28px"
  measure:
    fontFamily: "Roboto Flex, Arial, sans-serif"
    fontSize: "30px"
    fontWeight: 625
    lineHeight: 1.16
    letterSpacing: "-0.045em"
    fontVariation: "'wght' var(--display-weight)"
  display:
    fontFamily: "Roboto Flex, Arial, sans-serif"
    fontSize: "clamp(26px, 3vw, 34px)"
    fontWeight: 680
    lineHeight: 1.08
    letterSpacing: "-0.045em"
  label:
    fontFamily: "Cascadia Code, SFMono-Regular, Consolas, monospace"
    fontSize: "10px"
    fontWeight: 600
    letterSpacing: "0.08em"
rounded:
  square: "0px"
  soft: "6px"
  indicator: "50%"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  "2xl": "24px"
  "3xl": "32px"
components:
  button-primary:
    backgroundColor: "{colors.cobalt}"
    textColor: "{colors.paper}"
    typography: "{typography.control}"
    rounded: "{rounded.square}"
    padding: "9px 14px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "#17368F"
    textColor: "{colors.paper}"
    rounded: "{rounded.square}"
  button-quiet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.square}"
    padding: "9px 14px"
    height: "40px"
  input-text:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.square}"
    padding: "10px 11px"
    height: "42px"
  nav-active:
    backgroundColor: "#EDF1FF"
    textColor: "#17378F"
    typography: "{typography.control}"
    rounded: "{rounded.square}"
    padding: "9px 11px"
    height: "42px"
  status-warning:
    backgroundColor: "{colors.amber-soft}"
    textColor: "{colors.amber}"
    typography: "{typography.label}"
    rounded: "{rounded.square}"
    padding: "3px 7px"
  status-good:
    backgroundColor: "{colors.green-soft}"
    textColor: "#14533C"
    typography: "{typography.label}"
    rounded: "{rounded.square}"
    padding: "3px 7px"
---

# Design System: MGMI Trace & Operations

## Overview

**Creative North Star: “Traceable measures, adjustable on the axis.”**

The interface borrows the variable type specimen’s strict grid, ink-on-paper palette, small measured labels, and live weight axis. Those elements support operational reading: prominent values can change emphasis while ordinary copy, stock states, and familiar controls remain stable.

The experience is flat and direct. A conventional navigation rail, tables, inputs, and explicit status labels keep the working shell recognizable. The variable-font signature is the header’s weight slider and its numeric readout; it adjusts data emphasis, not business state.

**Key Characteristics:**
- Near-white surfaces and near-black text.
- One cobalt accent reserved for navigation, actions, and the weight axis.
- Variable, tabular numerals paired with small monospace labels.
- Square controls, fine dividers, and no decorative elevation.

## Colors

The palette is high-contrast and nearly monochrome; cobalt marks interaction, while green, amber, and red retain semantic status meaning.

### Primary
- **Axis Cobalt** (#1E40AF): Primary actions, active navigation, the weight slider, and trace connectors.

### Neutral
- **Specimen Paper** (#FAFAF8): Main application and navigation surfaces.
- **Ink Black** (#0D0D0D): Primary text and prominent values.
- **Soft Surface** (#F0F0EE): Workspace ground behind white working regions.
- **Fine Divider** (#D8D8D6): Table rules, panel boundaries, and header separation.
- **Reading Muted** (#59616B): Secondary labels and supporting text.

### Status
- **Available Green** (#176B4B on #E2F2EA): Clearly available inventory and successful connectivity.
- **Review Amber** (#805510 on #FFF1D6): Below-minimum stock and review-needed states.
- **Critical Red** (#A32B2B on #FBE8E6): Invalid or high-severity states.

**The Named-State Rule.** Every colored status includes a plain-language label; color never carries status by itself.

## Typography

**Display Font:** Roboto Flex (self-hosted), Arial, sans-serif<br>
**Body Font:** Roboto Flex (self-hosted), Arial, sans-serif<br>
**Label/Mono Font:** Cascadia Code, SFMono-Regular, Consolas, monospace

**Character:** Roboto Flex provides an adjustable weight axis and tabular, readable data. The mono stack is reserved for compact measurements, codes, and section labels—not used as a general “technical” costume.

### Hierarchy
- **Display** (680, 26–34px, 1.08): Screen titles and page-level task names.
- **Measure** (300–800 variable axis, 30px, 1.16): Operational totals and ATP values; the weight control changes this role.
- **Body** (400, 14px, 1.5): Explanations, forms, and supporting information.
- **Control** (650, 12px): Buttons and compact interactive labels.
- **Label** (600, 9–10px, 0.08em): Field headers, state metadata, and small uppercase wayfinding labels.

### Named Rules
**The Adjustable-Measure Rule.** The weight axis changes prominent measures only; it does not change status meaning or reduce body-copy legibility.

## Layout

The desktop shell uses a 232px navigation rail beside a flexible workspace. A 74px top bar holds date/context, the live weight-axis control, and the sample-data label. Main content is capped at 1540px with 34px horizontal padding. The stock table and signal list share a two-column grid; serial lineage follows as a separate route.

Below 820px, navigation becomes a horizontal strip and work regions stack. Below 560px, the navigation and weight control stay reachable, totals become two columns, and the stock table condenses to location/SKU, ATP, and state. Physical, reserved, quarantine, and days-of-inventory values remain visible as compact row metadata.

## Elevation & Depth

The system is flat. Panels use a paper surface, a full hairline border, and tonal contrast; no drop shadows or glow effects are used. Hover, focus, and selection are communicated by a clear surface or border change.

## Shapes

Buttons, fields, tables, and panels are square-cornered (0px). Status labels use a full, thin border. Circular marks are limited to small navigation and connectivity indicators; they do not replace text labels.

## Components

### Buttons
- **Shape:** Square-cornered (0px), 40px minimum height.
- **Primary:** Cobalt background, paper text, 9px × 14px padding.
- **Quiet:** Paper background with ink text and a fine divider.
- **Hover / Focus:** The primary darkens slightly; keyboard focus uses a high-contrast cobalt outline.

### Inputs / Fields
- **Style:** White fill, ink text, square corners, 1px neutral border, 42px minimum height.
- **Focus:** A visible cobalt outline with offset.
- **Error / Disabled:** Errors use red text with a recovery message; disabled controls remain visibly inactive.

### Chips
- **Style:** Square status labels with a full border and compact 3px × 7px padding.
- **State:** Green for available, amber for review-needed, red for critical; all include readable text.

### Navigation
- **Style:** Standard side rail on desktop and horizontal links on smaller screens.
- **Active:** A pale cobalt-tinted surface, ink-blue text, and a filled circular marker.

### Metric Readout
- **Signature:** Tabular Roboto Flex numerals controlled by the weight-axis slider; the adjacent monospace output reports the active numeric value.

## Do's and Don'ts

### Do:
- **Do** keep the primary surface near-white with ink text and use cobalt for real actions and selection.
- **Do** preserve the live weight readout alongside its slider.
- **Do** keep ATP, physical, reserved, quarantine, and days-of-inventory values explicit in every responsive layout.
- **Do** pair every status color with a text label.

### Don't:
- **Don't** let the type specimen become a poster or replace the standard app navigation and controls.
- **Don't** use the weight axis to alter warning meaning or body-copy legibility.
- **Don't** add decorative shadows, gradients, or motion that obscure operational data.
- **Don't** present synthetic records or anomaly signals as verified customer, location, health, or fraud claims.
