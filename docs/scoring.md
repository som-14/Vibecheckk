<!-- Plain-English description: Documentation of the transparent 0-100 virality potential scoring formula, demographic audience alignment rules, and classification thresholds. -->

# VibeCheck Scoring & Analysis Specification

## 1. Philosophy: Honest Fundamentals, Not Fake AI Predictions
VibeCheck does **not** rely on a black-box machine learning model claiming to predict the future. Virality on short-form platforms (TikTok, Instagram Reels, YouTube Shorts) is heavily influenced by viewer psychology and platform algorithms that reward high hook retention, sound-on engagement, and mobile-native formats.

VibeCheck inspects each uploaded video using computer vision (OpenCV) and audio signal processing (FFmpeg) to measure tangible video characteristics, translating them into an honest **0–100 Virality Potential Score**.

---

## 2. The 6-Part Virality Potential Formula

The total virality score is calculated as the sum of six weighted components totaling 100 points:

```
Virality Potential (0-100) = Hook Cuts (25) + Vertical Format (20) + Duration Sweet Spot (15) 
                             + Visual Motion (15) + Audio Quality (15) + Opening Brightness (10)
```

| Component | Weight | Measurement Method | Scoring Brackets |
| :--- | :---: | :--- | :--- |
| **Hook Scene Cuts** | **25 pts** | HSV color histogram correlation across frames in the first 3.0 seconds (threshold < 0.65 indicates a scene transition) | &bull; **&ge; 2 cuts**: 25 pts (High-energy pattern interrupt)<br>&bull; **1 cut**: 15 pts (Moderate hook)<br>&bull; **0 cuts**: 5 pts (Static hook, high scroll-away risk) |
| **Vertical Format** | **20 pts** | Pixel dimensions (width vs. height) | &bull; **Vertical (9:16 aspect)**: 20 pts (Fills 100% of mobile screen)<br>&bull; **Square (1:1)**: 10 pts (Partial letterboxing)<br>&bull; **Horizontal (16:9)**: 2 pts (Severe black bars on mobile) |
| **Sweet Spot Duration** | **15 pts** | Total video length in seconds | &bull; **7s – 45s**: 15 pts (Prime completion window)<br>&bull; **45s – 90s**: 10 pts (Moderate drop-off risk)<br>&bull; **3s – 7s**: 7 pts (Too brief for narrative arc)<br>&bull; **90s – 180s**: 4 pts (High viewer fatigue) |
| **Visual Dynamic Motion** | **15 pts** | Mean absolute frame difference sampled at 2 fps across runtime | &bull; **&ge; 15.0**: 15 pts (High visual dynamics)<br>&bull; **8.0 – 14.9**: 10 pts (Good movement)<br>&bull; **3.0 – 7.9**: 6 pts (Low motion / talking head)<br>&bull; **< 3.0**: 2 pts (Near static slide or screen capture) |
| **Audio Presence & Loudness** | **15 pts** | FFmpeg `volumedetect` filter measuring stream presence and mean volume in dB | &bull; **-32 dB to -10 dB**: 15 pts (Audible, balanced sound)<br>&bull; **-48 dB to -32 dB**: 9 pts (Too quiet for phone speakers)<br>&bull; **< -48 dB**: 3 pts (Muffled / silent)<br>&bull; **> -10 dB**: 8 pts (Clipping risk)<br>&bull; **No audio stream**: 0 pts |
| **First Frame Brightness** | **10 pts** | Grayscale pixel intensity mean of frame 0 (range 0 to 255) | &bull; **50 – 210**: 10 pts (Well-exposed hook thumbnail)<br>&bull; **25 – 49 or 211 – 235**: 5 pts (Slightly dim or washed out)<br>&bull; **< 25 or > 235**: 1 pt (Black screen or overexposed) |

---

## 3. Score Classification Tiers

| Tier | Score Range | Frontend Label | Interpretation |
| :--- | :---: | :--- | :--- |
| **VIRAL** | **70 – 100** | **High potential** | Video incorporates optimal mobile hooks, vertical framing, and active visual/audio pacing. |
| **AVERAGE** | **40 – 69** | **Solid start** | Fundamentals are in place, but hook pacing, sound normalization, or aspect ratio could be optimized. |
| **LOW** | **0 – 39** | **Needs work** | Video suffers from critical formatting flaws (e.g., missing audio, 0 hook cuts, or horizontal orientation). |

---

## 4. Audience Alignment Fit

Audience Fit is **only** calculated if the creator explicitly selects a target persona during upload. If no persona is selected, `audience_fit_score` is stored as `NULL` and the UI advises the user that no persona was specified.

When a persona is chosen, the engine tests the video measurements against specific demographic expectations:

### Persona 1: Gen Z Trendsetters (Ages 14–24)
- **Preferences**: Demands immediate hook pace, mobile-native framing, and visual energy.
- **Rules**:
  - `+0.30` if format is vertical (9:16).
  - `+0.30` if hook cuts &ge; 2 (or `+0.15` if cuts == 1).
  - `+0.25` if motion level &ge; 14.0 (or `+0.15` if motion &ge; 7.0).
  - `+0.15` if duration &le; 30 seconds (or `+0.10` if duration &le; 45s).
  - Score capped between 0.10 and 1.00 (10% to 100%).

### Persona 2: Millennial Techies (Ages 25–40)
- **Preferences**: Prioritizes dialogue clarity, structured tutorials, and tolerates longer watch times.
- **Rules**:
  - `+0.35` if audio is present and balanced between -32 dB and -10 dB.
  - `+0.30` if duration is between 15s and 90s.
  - `+0.20` if motion level &ge; 5.0.
  - `+0.15` if hook has at least 1 scene cut.

### Persona 3: General Casual Viewers (Ages 18–65)
- **Preferences**: Balanced short entertainment with clear visuals and accessible sound.
- **Rules**:
  - `+0.25` for vertical or square framing.
  - `+0.25` if audio track is present.
  - `+0.25` if duration is in the 8s to 60s range.
  - `+0.25` if first frame brightness is balanced (40 to 220).

---

## 5. Critique Generation Guidelines
Every generated critique must cite at least one measured physical number from the video:
- **Hook Doctor**: Cites the exact cut count detected in the first 3 seconds.
- **Format Coach**: Cites the detected width &times; height and aspect ratio.
- **Audio Engineer**: Cites the audio stream status and measured mean volume in dB.
- **Motion Scout**: Cites the average pixel difference motion index and total video duration.
