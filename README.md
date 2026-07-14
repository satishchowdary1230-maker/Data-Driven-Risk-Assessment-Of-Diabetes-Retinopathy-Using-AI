# RetinaCare AI: Clinical Decision Support System (CDSS) for Diabetic Retinopathy

RetinaCare AI is an interactive, premium clinical decision support dashboard designed for primary care clinicians and ophthalmologists. It facilitates early detection of diabetic retinopathy (DR) and diabetic macular edema (DME), risk-stratifies patients based on systemic indicators, and generates structured diagnostic reports.

## Key Features

1.  **Interactive Retinal Fundus Map:**
    *   A high-fidelity Canvas-based schematic representing a human retina (fovea, macula, blood vessel arches, optic disc).
    *   **Interactive Painting:** Select a lesion type (Microaneurysm, Hemorrhage, Hard Exudate, Cotton Wool Spot, Neovascularization) and click directly on the canvas to place lesions.
    *   **Proximity-Aware DME Flagging:** Placing hard exudates within the macular zone automatically flags potential Diabetic Macular Edema (CSME).

2.  **ICDR Severity Grader:**
    *   Automatically runs clinical logic to classify diabetic retinopathy based on the International Clinical Diabetic Retinopathy (ICDR) scale:
        *   **No Apparent DR:** Fully clear retina.
        *   **Mild NPDR:** Microaneurysms only.
        *   **Moderate NPDR:** Microaneurysms/hemorrhages, hard exudates, or cotton-wool spots present, but less than Severe NPDR.
        *   **Severe NPDR:** Meets the ETDRS "4-2-1" rule (intraretinal hemorrhages &ge; 20 in all 4 quadrants, venous beading in 2+ quadrants, or prominent IRMA in 1+ quadrant).
        *   **Proliferative DR (PDR):** Neovascularization (NVD/NVE) or vitreous/preretinal hemorrhages.

3.  **Systemic Risk Progression Calculator:**
    *   Combines current eye grading with crucial systemic parameters (HbA1c levels, duration of diabetes, systolic/diastolic blood pressure, and renal status/nephropathy stage) to calculate a **2-year Progression Risk Score** (0-17 points, categorized as Low, Moderate, High, or Very High).

4.  **Clinical Presets:**
    *   Quick-test patient profiles for standard conditions (Healthy, Mild NPDR, Moderate NPDR with CSME, Severe NPDR, and Advanced PDR) that immediately load corresponding retinal markings, systemic stats, and reports.

5.  **Structured Diagnostic Report Generator:**
    *   Drafts a peer-to-peer diagnostic report according to the clinical output schema, including a copy-to-clipboard shortcut and optimized `@media print` CSS layout for printing paper records or exporting to clean clinical PDFs.

---

## Technical Details & Local Running

RetinaCare AI is built as a self-contained, light-weight, highly responsive front-end application:
*   **Technologies:** HTML5, CSS3 (Vanilla), JavaScript (ES6+), FontAwesome (icons).
*   **Running Locally:**
    *   Double-click `index.html` to open directly in any modern browser.
    *   Alternatively, serve via a local static web server (e.g., Live Server in VS Code, `npx serve`, or python's `http.server`):
        ```bash
        # Python 3
        python -m http.server 8000
        ```
        Then visit `http://localhost:8000` in your web browser.

---

## Clinical Guidelines & Logic References

### 1. ICDR Severity Grading Rules

| Severity Grade | Retinal Lesions Present (Dilated Exam) | Urgent Referral Recommendation |
| :--- | :--- | :--- |
| **No Apparent DR** | No abnormalities | Routine annual screen |
| **Mild NPDR** | Microaneurysms only | Routine 12-month rescreen |
| **Moderate NPDR** | More than microaneurysms, but less than Severe NPDR | Routine referral within 3-6 months |
| **Severe NPDR** | Any of the following (ETDRS 4-2-1):<br>1. &gt;20 intraretinal hemorrhages in each of 4 quadrants<br>2. Definite venous beading in 2+ quadrants<br>3. Prominent IRMA in 1+ quadrant | Specialist referral within 2-4 weeks |
| **Proliferative DR (PDR)** | Neovascularization (NVD or NVE) OR preretinal/vitreous hemorrhage | Immediate referral (within 1-2 weeks) |

### 2. Diabetic Macular Edema (DME) Flagging
*   Presence of hard exudates or retinal thickening near the fovea (within 1 disc diameter) is classified as **Clinically Significant Macular Edema (CSME)**, which automatically updates follow-up timelines to urgent specialist evaluation.

### 3. Progression Risk Point Allocation Heuristic

*   **HbA1c (%):** `<6.5%` = 0 pts | `6.5% - 7.5%` = 1 pt | `7.5% - 9.0%` = 2 pts | `>9.0%` = 3 pts
*   **Duration of Diabetes (years):** `<5 yrs` = 0 pts | `5 - 10 yrs` = 1 pt | `10 - 20 yrs` = 2 pts | `>20 yrs` = 3 pts
*   **Blood Pressure (mmHg):** Systolic &ge; 140 or Diastolic &ge; 90 = 1 pt | Systolic &ge; 160 or Diastolic &ge; 100 = 2 pts
*   **Renal Status (Kidney Function):** Mild CKD = 1 pt | Moderate CKD / Microalbuminuria = 2 pts | Severe CKD / Macroalbuminuria = 3 pts
*   **Eye Grade Severity:** Mild DR = 1 pt | Moderate DR = 2 pts | Severe DR = 4 pts | PDR = 5 pts
*   **DME Presence:** Active CSME = 2 pts

**Progression Risk Categories:**
*   `0 - 2 points` : **Low Risk**
*   `3 - 5 points` : **Moderate Risk**
*   `6 - 9 points` : **High Risk**
*   `10+ points` : **Very High Risk**

---

*Disclaimer: This tool is meant for clinical decision support (CDSS). Automated assessments are recommendations and must be confirmed by a licensed ophthalmologist or qualified eye care practitioner.*
