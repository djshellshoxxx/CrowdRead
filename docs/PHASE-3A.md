# Phase 3A — workspace foundations (incremental implementation)
 
Scope: the Phase 0 workbench is the available engine. Do not unlock Phase 3B or claim a crowd simulator, complete setlist editor, multi-track batch, IndexedDB project save, calibrated confidence or complete translation. Preserve all analysis, Technique Intelligence and Set Quality Lab functionality. This branch covers the existing single-track lifecycle and shared presentation primitives first.

## Research and rationale

- [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum), [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast), [reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow): normal text >=4.5:1, meaningful control edges >=3:1, reflow at 320 CSS pixels. Color alone does not convey status. Contrast calculations are token-pair checks, not full WCAG certification.
- [MDN color-scheme](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/color-scheme): shared custom-property tokens, native controls aligned with theme; first visit follows OS, explicit selection saved locally. Lab Dark preserves the lab identity. Lab Light offers light surfaces. High Contrast strengthens boundaries; Color-Blind Safe uses a blue/yellow/orange/pink-inspired palette plus text/dash labels (not a guarantee for every form of color vision deficiency).
- [WAI disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) and [keyboard interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/): native buttons, aria-expanded/controls, predictable DOM order and focus return when content is hidden. Native selects offer discrete sizing without precision dragging.
- [Ableton interface](https://www.ableton.com/en/live/learn-live/interface/): split browser, workspace, inspector and transport; retain focus on signal.
- [W3C status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages): polite live analysis status, real feature-stage progress and indeterminate decode/technique/BPM/key stages; no invented end-to-end completion percentage.
- [MDN storage quotas](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria): storage.estimate is origin-wide and approximate. Persist only layout/theme; actual audio, technique reviews and observations remain session-only. Project persistence is Phase 3D/core CR-003.

## Palette and measured contrast

Token values (background, panel, text, muted, boundary, focus/primary, gold, violet, coral):
- dark: #0e1116, #171b22, #e6e8ec, #aab8c9, #77869a, #55e5c5, #f8bd65, #ac98ff, #ff8266
- light: #eef2f5, #ffffff, #17212d, #475569, #64748b, #006b67, #835400, #5639ad, #a33412
- contrast: #000000, #111111, #ffffff, #e0e0e0, #bdbdbd, #72ffff, #ffde55, #e9baff, #ffb0a0
- color-safe: #101820, #1b2735, #f5f7fa, #c3d0dc, #8c9eae, #56b4e9, #f0e442, #e69f00, #cc79a7

WCAG relative luminance ratios calculated from the actual hex tokens (rounded for display; test unrounded values):

| Theme | Text/panel | Muted/panel | Min edge | Min focus | Min plot series | Primary text | Min colored text |
|---|---:|---:|---:|---:|---:|---:|---:|
| dark | 14.07 | 8.56 | 4.65 | 11.02 | 7.59 | 11.21 | 7.10 |
| light | 16.26 | 7.58 | 4.23 | 5.65 | 5.97 | 6.37 | 5.65 |
| contrast | 18.88 | 14.30 | 10.05 | 15.70 | 11.97 | 17.46 | 10.76 |
| color-safe | 14.10 | 9.64 | 5.49 | 6.56 | 5.85 | 8.23 | 4.94 |

Canvas series use theme tokens, labels, and differentiated line dashes. Numeric table remains available. Heatmap intensity intentionally varies; table provides an equivalent numerical alternative.

## Layout

Desktop >1100 CSS px: header/theme then grid with library (200/240/290px), minmax(0,1fr) stage, inspector (210/260/320px), then full-width transport/progress/status and evidence. Collapsed rails are 100px. At <=1100px single-column reading order; at <=420px single-column measurement cards. No fixed overlays obscure keyboard focus. Browser file input, six visual modes, audio playback, experimental measurements and feedback remain the actual Phase 0 controls. Source and inspector buttons toggle only their content. Width options are discrete native selects rather than inaccessible drag-only handles.

    +-------------------------------------------------------+
    | Circuit Drift Labs / CrowdRead / Theme                |
    +------------+----------------------------+-------------+
    | Library    | Signal studio              | Inspector   |
    | local file | view / chart / cursor      | BPM / key   |
    | width      | metrics / numeric table    | observations|
    +------------+----------------------------+-------------+
    | preview / clear / retry | progress | save / theme    |
    +-------------------------------------------------------+
    | technique review / evidence / provenance / footer             |
    +-------------------------------------------------------+

## Validation and exact keyboard behavior

- Tab reaches skip link, header links, theme, library toggle and width/input, visual select/scrubber, inspector toggle and width/controls, transport/audio, evidence and footer; Shift+Tab reverses. Enter on skip link focuses stage; no global keyboard shortcuts yet.
- Enter/Space on native disclosure toggles, updates aria-expanded and leaves focus on button. Hidden contents cannot receive focus. Native select arrows choose sizes/theme. Refresh verifies choices persisted; blocked storage must show session-only warning. Technique review remains full-width below transport with native inputs and accessible numeric readouts. No focus trap or automatic focus on load.
- Verify 320/390/768/1100/1366/1920 widths and 200%/400% zoom; tables may scroll in their region; page must not overflow. Touch targets, screen reader names, focus contrast and non-color status in all themes; forced colors and reduced motion; Chromium/Firefox/WebKit and real mobile devices. Test file/transport controls with keyboard only.
- Decode valid local fixture, observe actual phases, 100% only on complete, malformed-file failure and retry, clear/cancel and no stale worker updates. Test storage denied/corrupt preference cases, reload after collapse, no external requests. Manual assistive-technology review still required.
- Automated regression: npm test; npm run build; production browser smoke. Do not claim passed until actual run at the reviewed head.

## Remaining 3A gate

E1: manual source timeline now exists; real multi-track library/filtering and contextual track/transition inspector remain incomplete; transport is currently native single-track playback, not a sticky global set transport. E2: only the existing single-file job has lifecycle progress and retry; full batch/low-confidence reporting depends on qualified analysis and multi-track scheduling. E3: preference persistence is real; no project IndexedDB store exists, origin usage is honestly labeled, observations still require export. K1: four theme token sets and chart colors, full contrast/device review pending. L1: keyboard baseline and existing data table; manual accessibility audit pending. L2: new dynamic workspace/analysis strings centralized; existing static HTML, visual labels and Set Quality Lab still need migration before full i18n. Owner confirmation required before Phase 3B.

## Concurrent integration

Reconciled against main 7d0891a09a293c7255c403836ae2486df00756a4, preserving the concurrent Technique Intelligence implementation and its tests. The technique canvases now follow shared palette tokens. Existing analysis worker candidate replies remain wired through the original inspector.

Reconciled again against main 2d09db80b25d08fd6a74321267a01eab692c23d6. Preserved the new manual set planner, DEAM evidence card, source-aligned metrics, planner export and all existing planner regression assertions. The planner uses the shared theme palette; its session-only plan is included in the truthful save indicator. No calibrated crowd prediction is enabled.
