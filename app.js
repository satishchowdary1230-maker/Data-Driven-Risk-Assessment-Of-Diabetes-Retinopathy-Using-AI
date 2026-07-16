/**
 * RetinaCare AI - Clinical Decision Support System (CDSS)
 * Application Logic & Diagnostic Grader
 */

document.addEventListener('DOMContentLoaded', () => {
    // State Variables
    let lesions = []; // Array of {x, y, type}
    let activePainter = 'microaneurysm'; // Current brush tool
    let uploadedImage = null; // Stored Image object
    let imageOpacity = 0.8; // opacity level (0.0 to 1.0)
    let isScanning = false; // scanning state
    let scanY = 12; // vertical position of scan line
    let scanDirection = 1; // 1 for down, -1 for up
    
    // Canvas Elements
    const canvas = document.getElementById('retina-canvas');
    const ctx = canvas.getContext('2d');
    
    // UI Input Elements
    const patientIdInput = document.getElementById('patient-id');
    const patientAgeInput = document.getElementById('patient-age');
    const patientGenderSelect = document.getElementById('patient-gender');
    const examDateInput = document.getElementById('exam-date');
    const clinicianNameInput = document.getElementById('clinician-name');
    
    // Sliders & Values
    const rangeHbA1c = document.getElementById('range-hba1c');
    const valHbA1c = document.getElementById('val-hba1c');
    const rangeDuration = document.getElementById('range-duration');
    const valDuration = document.getElementById('val-duration');
    const bpSystolic = document.getElementById('bp-systolic');
    const bpDiastolic = document.getElementById('bp-diastolic');
    const renalStatus = document.getElementById('renal-status');
    
    // Counters & Controls
    const cntMA = document.getElementById('cnt-ma');
    const cntHEM = document.getElementById('cnt-hem');
    
    // Checkboxes
    const quadHem4 = document.getElementById('quad-hem-4');
    const quadVb2 = document.getElementById('quad-vb-2');
    const quadIrma1 = document.getElementById('quad-irma-1');
    const chkHardExudates = document.getElementById('chk-hard-exudates');
    const chkSoftExudates = document.getElementById('chk-soft-exudates');
    const chkNeovascularization = document.getElementById('chk-neovascularization');
    const chkChkVitreousHem = document.getElementById('chk-vitreous-hem');
    const chkHeMacula = document.getElementById('chk-he-macula');
    const chkMacularThickening = document.getElementById('chk-macular-thickening');
    
    // Output Indicators
    const gradeDisplay = document.getElementById('grade-display');
    const dmeDisplay = document.getElementById('dme-display');
    const riskDisplay = document.getElementById('risk-display');
    const reportTextarea = document.getElementById('report-text');
    
    // Action Buttons
    const btnClearCanvas = document.getElementById('btn-clear-canvas');
    const btnResetAll = document.getElementById('btn-reset-all');
    const btnCopyReport = document.getElementById('btn-copy-report');
    const btnPrintReport = document.getElementById('btn-print-report');
    
    // Upload & AI Elements
    const retinaUpload = document.getElementById('retina-upload');
    const uploadControlsContainer = document.getElementById('upload-controls-container');
    const uploadedFilename = document.getElementById('uploaded-filename');
    const btnRemoveImage = document.getElementById('btn-remove-image');
    const imageOpacityInput = document.getElementById('image-opacity');
    const valImageOpacity = document.getElementById('val-image-opacity');
    const btnAiScan = document.getElementById('btn-ai-scan');
    const scanOverlay = document.getElementById('scan-overlay');
    const scanStatus = document.getElementById('scan-status');
    const scanProgress = document.getElementById('scan-progress');
    
    // Define Retinal Landmarks (Constant centers on a 500x500 canvas coordinates)
    const LANDMARKS = {
        opticDisc: { x: 390, y: 250, radius: 28 },
        macula: { x: 190, y: 250, radius: 45 },
        fovea: { x: 190, y: 250, radius: 3 }
    };
    
    // Set default exam date to today
    const today = new Date().toISOString().split('T')[0];
    examDateInput.value = today;
    document.body.setAttribute('data-print-date', today);

    // ==========================================================================
    // Canvas Drawing & Rendering Logic
    // ==========================================================================
    
    // Render the base retina fundus schematic (optic disc, macula, blood vessels)
    function drawRetinaBase() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // 1. Fundus Circle (Choroid background)
        const fundusGrad = ctx.createRadialGradient(250, 250, 100, 250, 250, 250);
        fundusGrad.addColorStop(0, '#350f00'); // Lighter central red-orange
        fundusGrad.addColorStop(0.7, '#240a00'); // Standard dark choroid
        fundusGrad.addColorStop(1, '#0e0300'); // Shadowed edges
        
        ctx.beginPath();
        ctx.arc(250, 250, 240, 0, Math.PI * 2);
        ctx.fillStyle = fundusGrad;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#22110c';
        ctx.stroke();
        
        // Clip all drawings to the fundus boundary
        ctx.save();
        ctx.beginPath();
        ctx.arc(250, 250, 238, 0, Math.PI * 2);
        ctx.clip();
        
        // Draw uploaded photo if loaded
        if (uploadedImage) {
            ctx.save();
            ctx.globalAlpha = imageOpacity;
            const scale = Math.max(canvas.width / uploadedImage.width, canvas.height / uploadedImage.height);
            const x = (canvas.width - uploadedImage.width * scale) / 2;
            const y = (canvas.height - uploadedImage.height * scale) / 2;
            ctx.drawImage(uploadedImage, x, y, uploadedImage.width * scale, uploadedImage.height * scale);
            ctx.restore();
        }
        
        // Blend schematic layers
        const schematicAlpha = uploadedImage ? (1.0 - imageOpacity) : 1.0;
        if (schematicAlpha > 0.01) {
            ctx.save();
            ctx.globalAlpha = schematicAlpha;
            
            // 2. Optic Disc (Nasal side)
            const discGrad = ctx.createRadialGradient(
                LANDMARKS.opticDisc.x, LANDMARKS.opticDisc.y, 5,
                LANDMARKS.opticDisc.x, LANDMARKS.opticDisc.y, LANDMARKS.opticDisc.radius
            );
            discGrad.addColorStop(0, '#ffe8bb'); // Bright center
            discGrad.addColorStop(0.6, '#fca979'); // Orange rim
            discGrad.addColorStop(1, '#c5613c'); // Outer edge
            
            ctx.beginPath();
            ctx.arc(LANDMARKS.opticDisc.x, LANDMARKS.opticDisc.y, LANDMARKS.opticDisc.radius, 0, Math.PI * 2);
            ctx.fillStyle = discGrad;
            ctx.fill();
            ctx.shadowBlur = 0; // Clear shadow
            
            // Optic Cup (Inner disc)
            ctx.beginPath();
            ctx.arc(LANDMARKS.opticDisc.x, LANDMARKS.opticDisc.y, 10, 0, Math.PI * 2);
            ctx.fillStyle = '#fff4df';
            ctx.fill();

            // 3. Macula & Fovea (Temporal side)
            const maculaGrad = ctx.createRadialGradient(
                LANDMARKS.macula.x, LANDMARKS.macula.y, 5,
                LANDMARKS.macula.x, LANDMARKS.macula.y, LANDMARKS.macula.radius
            );
            maculaGrad.addColorStop(0, '#150400');
            maculaGrad.addColorStop(0.5, '#1e0700');
            maculaGrad.addColorStop(1, '#2c0c00');
            
            ctx.beginPath();
            ctx.arc(LANDMARKS.macula.x, LANDMARKS.macula.y, LANDMARKS.macula.radius, 0, Math.PI * 2);
            ctx.fillStyle = maculaGrad;
            ctx.fill();
            
            // Fovea center dot
            ctx.beginPath();
            ctx.arc(LANDMARKS.fovea.x, LANDMARKS.fovea.y, LANDMARKS.fovea.radius, 0, Math.PI * 2);
            ctx.fillStyle = '#0a0100';
            ctx.fill();

            // 4. Retinal Blood Vessels (Branching from Optic Disc)
            ctx.lineWidth = 1.8;
            ctx.strokeStyle = '#a82c16'; // Primary red vessels
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            
            const drawVessel = (coords) => {
                ctx.beginPath();
                ctx.moveTo(LANDMARKS.opticDisc.x, LANDMARKS.opticDisc.y);
                for (let i = 0; i < coords.length; i++) {
                    ctx.lineTo(coords[i].x, coords[i].y);
                }
                ctx.stroke();
            };
            
            // Superior Temporal Arcade (Curves above macula)
            drawVessel([
                { x: 375, y: 220 },
                { x: 350, y: 170 },
                { x: 290, y: 130 },
                { x: 210, y: 125 },
                { x: 130, y: 150 },
                { x: 90, y: 200 }
            ]);
            
            // Inferior Temporal Arcade (Curves below macula)
            drawVessel([
                { x: 375, y: 280 },
                { x: 350, y: 330 },
                { x: 295, y: 370 },
                { x: 220, y: 375 },
                { x: 140, y: 350 },
                { x: 95, y: 300 }
            ]);
            
            // Nasal Superior (Curves right)
            drawVessel([
                { x: 405, y: 225 },
                { x: 430, y: 180 },
                { x: 460, y: 140 }
            ]);
            
            // Nasal Inferior (Curves right)
            drawVessel([
                { x: 405, y: 275 },
                { x: 435, y: 320 },
                { x: 465, y: 360 }
            ]);
            
            ctx.restore();
        }
        
        ctx.restore(); // Restore clip
    }
    
    // Draw clinical markers/lesions
    function drawLesions() {
        lesions.forEach(lesion => {
            ctx.save();
            switch (lesion.type) {
                case 'microaneurysm':
                    // Tiny red dot
                    ctx.beginPath();
                    ctx.arc(lesion.x, lesion.y, 4, 0, Math.PI * 2);
                    ctx.fillStyle = '#ff3b30';
                    ctx.shadowColor = '#ff3b30';
                    ctx.shadowBlur = 4;
                    ctx.fill();
                    break;
                    
                case 'hemorrhage':
                    // Larger irregular red blob
                    ctx.beginPath();
                    ctx.arc(lesion.x, lesion.y, 7, 0, Math.PI * 2);
                    ctx.fillStyle = '#d32f2f';
                    ctx.shadowColor = '#d32f2f';
                    ctx.shadowBlur = 3;
                    ctx.fill();
                    
                    // Flame/dot shape extensions
                    ctx.beginPath();
                    ctx.ellipse(lesion.x + 3, lesion.y - 1, 4, 7, Math.PI/4, 0, Math.PI * 2);
                    ctx.fillStyle = '#b71c1c';
                    ctx.fill();
                    break;
                    
                case 'hard_exudate':
                    // Yellow angular flecks
                    ctx.beginPath();
                    ctx.moveTo(lesion.x, lesion.y - 4);
                    ctx.lineTo(lesion.x + 4, lesion.y);
                    ctx.lineTo(lesion.x, lesion.y + 4);
                    ctx.lineTo(lesion.x - 4, lesion.y);
                    ctx.closePath();
                    ctx.fillStyle = '#ffcc00';
                    ctx.shadowColor = '#ffcc00';
                    ctx.shadowBlur = 4;
                    ctx.fill();
                    break;
                    
                case 'soft_exudate':
                    // Fluffy white/grey cotton wool spots
                    const softGrad = ctx.createRadialGradient(lesion.x, lesion.y, 2, lesion.x, lesion.y, 10);
                    softGrad.addColorStop(0, 'rgba(240, 240, 240, 0.95)');
                    softGrad.addColorStop(0.5, 'rgba(220, 220, 220, 0.6)');
                    softGrad.addColorStop(1, 'rgba(220, 220, 220, 0)');
                    
                    ctx.beginPath();
                    ctx.arc(lesion.x, lesion.y, 10, 0, Math.PI * 2);
                    ctx.fillStyle = softGrad;
                    ctx.fill();
                    break;
                    
                case 'neovascularization':
                    // Chaotic tangles of tiny purple/pink vessels
                    ctx.strokeStyle = '#e040fb';
                    ctx.lineWidth = 1.0;
                    ctx.beginPath();
                    ctx.moveTo(lesion.x, lesion.y);
                    ctx.bezierCurveTo(lesion.x - 8, lesion.y - 12, lesion.x + 6, lesion.y - 18, lesion.x - 2, lesion.y - 25);
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.moveTo(lesion.x - 4, lesion.y - 10);
                    ctx.bezierCurveTo(lesion.x - 12, lesion.y - 15, lesion.x - 6, lesion.y - 22, lesion.x - 14, lesion.y - 20);
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.moveTo(lesion.x + 2, lesion.y - 12);
                    ctx.bezierCurveTo(lesion.x + 10, lesion.y - 8, lesion.x + 12, lesion.y - 20, lesion.x + 15, lesion.y - 18);
                    ctx.stroke();
                    break;
            }
            ctx.restore();
        });
    }
    
    // Combine base elements and custom lesions into a single frame
    function renderCanvas() {
        drawRetinaBase();
        drawLesions();
        drawScanLine();
        updateLabelOpacities();
    }

    // ==========================================================================
    // CDSS Diagnostic & Severity Grading Rules Engine
    // ==========================================================================
    
    function runDiagnosis() {
        // Collect current input states
        const maCount = parseInt(cntMA.value) || 0;
        const hemCount = parseInt(cntHEM.value) || 0;
        
        const isHardExudate = chkHardExudates.checked;
        const isSoftExudate = chkSoftExudates.checked;
        const isNeovascularization = chkNeovascularization.checked;
        const isVitreousHem = chkChkVitreousHem.checked;
        
        const isQuadHem4 = quadHem4.checked;
        const isQuadVb2 = quadVb2.checked;
        const isQuadIrma1 = quadIrma1.checked;
        
        const isHeMacula = chkHeMacula.checked;
        const isMacularThickening = chkMacularThickening.checked;
        
        // Systemic Factors
        const hba1c = parseFloat(rangeHbA1c.value) || 5.8;
        const duration = parseInt(rangeDuration.value) || 0;
        const sBP = parseInt(bpSystolic.value) || 120;
        const dBP = parseInt(bpDiastolic.value) || 80;
        const kidney = renalStatus.value;
        
        let severityGrade = 'No Apparent DR';
        let badgeColor = 'var(--color-normal)';
        let badgeBg = 'rgba(16, 185, 129, 0.1)';
        let badgeBorder = 'rgba(16, 185, 129, 0.3)';
        let urgency = 'Routine';
        
        // 1. ICDR Grader Logic
        if (isNeovascularization || isVitreousHem) {
            severityGrade = 'Proliferative DR (PDR)';
            badgeColor = 'var(--color-critical)';
            badgeBg = 'rgba(217, 70, 239, 0.15)';
            badgeBorder = 'rgba(217, 70, 239, 0.4)';
            urgency = 'Immediate Referral Required';
        } else if (isQuadHem4 || isQuadVb2 || isQuadIrma1) {
            severityGrade = 'Severe NPDR';
            badgeColor = 'var(--color-severe)';
            badgeBg = 'rgba(239, 68, 68, 0.15)';
            badgeBorder = 'rgba(239, 68, 68, 0.4)';
            urgency = 'Urgent (Referral within 2-4 weeks)';
        } else if (maCount > 5 || hemCount > 5 || isHardExudate || isSoftExudate) {
            severityGrade = 'Moderate NPDR';
            badgeColor = 'var(--color-moderate)';
            badgeBg = 'rgba(245, 158, 11, 0.12)';
            badgeBorder = 'rgba(245, 158, 11, 0.3)';
            urgency = 'Routine Referral (3-6 months)';
        } else if (maCount > 0 || hemCount > 0) {
            severityGrade = 'Mild NPDR';
            badgeColor = 'var(--color-mild)';
            badgeBg = 'rgba(14, 165, 233, 0.1)';
            badgeBorder = 'rgba(14, 165, 233, 0.3)';
            urgency = 'Routine Rescreening (12 months)';
        } else {
            severityGrade = 'No Apparent DR';
            badgeColor = 'var(--color-normal)';
            badgeBg = 'rgba(16, 185, 129, 0.1)';
            badgeBorder = 'rgba(16, 185, 129, 0.3)';
            urgency = 'Routine (Annual Screen)';
        }
        
        // 2. Diabetic Macular Edema (DME) Status
        const dmePresent = isHeMacula || isMacularThickening;
        let dmeStatusText = 'Not Present';
        let dmeColor = 'var(--text-secondary)';
        let dmeBg = 'rgba(255, 255, 255, 0.03)';
        
        if (dmePresent) {
            dmeStatusText = 'CSME Present'; // Clinically Significant Macular Edema
            dmeColor = 'var(--color-moderate)';
            dmeBg = 'rgba(245, 158, 11, 0.12)';
            // DME elevates urgency
            if (urgency === 'Routine' || urgency === 'Routine Rescreening (12 months)' || urgency === 'Routine Referral (3-6 months)') {
                urgency = 'Urgent (Referral within 4 weeks)';
            }
        }
        
        // Update Displays
        gradeDisplay.textContent = severityGrade;
        gradeDisplay.style.color = badgeColor;
        gradeDisplay.style.backgroundColor = badgeBg;
        gradeDisplay.style.borderColor = badgeBorder;
        
        dmeDisplay.textContent = dmeStatusText;
        dmeDisplay.style.color = dmeColor;
        dmeDisplay.style.backgroundColor = dmeBg;
        
        // 3. Systemic Risk Stratification Score
        // Calculate points based on guidelines
        let riskPoints = 0;
        
        // HbA1c points
        if (hba1c >= 9.0) riskPoints += 3;
        else if (hba1c >= 7.5) riskPoints += 2;
        else if (hba1c >= 6.5) riskPoints += 1;
        
        // Duration points
        if (duration >= 20) riskPoints += 3;
        else if (duration >= 10) riskPoints += 2;
        else if (duration >= 5) riskPoints += 1;
        
        // Hypertension points
        if (sBP >= 160 || dBP >= 100) riskPoints += 2;
        else if (sBP >= 140 || dBP >= 90) riskPoints += 1;
        
        // Renal points
        if (kidney === 'Severe') riskPoints += 3;
        else if (kidney === 'Moderate') riskPoints += 2;
        else if (kidney === 'Mild') riskPoints += 1;
        
        // Eye severity multiplier base points
        if (severityGrade === 'Proliferative DR (PDR)') riskPoints += 5;
        else if (severityGrade === 'Severe NPDR') riskPoints += 4;
        else if (severityGrade === 'Moderate NPDR') riskPoints += 2;
        else if (severityGrade === 'Mild NPDR') riskPoints += 1;
        
        if (dmePresent) riskPoints += 2;
        
        let riskCategory = 'Low Risk';
        let riskColor = 'var(--color-normal)';
        let riskBg = 'rgba(16, 185, 129, 0.1)';
        
        if (riskPoints >= 10) {
            riskCategory = 'Very High Risk';
            riskColor = 'var(--color-severe)';
            riskBg = 'rgba(239, 68, 68, 0.12)';
        } else if (riskPoints >= 6) {
            riskCategory = 'High Risk';
            riskColor = 'var(--color-moderate)';
            riskBg = 'rgba(245, 158, 11, 0.1)';
        } else if (riskPoints >= 3) {
            riskCategory = 'Moderate Risk';
            riskColor = 'var(--color-mild)';
            riskBg = 'rgba(14, 165, 233, 0.08)';
        }
        
        riskDisplay.textContent = `${riskCategory} (${riskPoints} pts)`;
        riskDisplay.style.color = riskColor;
        riskDisplay.style.backgroundColor = riskBg;
        
        // 4. Generate Clinical Report Content
        generateReport(severityGrade, dmePresent, urgency, riskCategory, riskPoints, hba1c, duration, sBP, dBP, kidney);
    }
    
    // Compile findings into the standard clinical report schema
    function generateReport(grade, dme, urgency, riskCategory, riskPoints, hba1c, duration, sBP, dBP, kidney) {
        const pId = patientIdInput.value || 'N/A';
        const pAge = patientAgeInput.value || 'N/A';
        const pGender = patientGenderSelect.value || 'N/A';
        const examDate = examDateInput.value || new Date().toISOString().split('T')[0];
        const clinician = clinicianNameInput.value || 'N/A';
        
        // Formulate findings bullets
        let findingsList = [];
        let maCount = parseInt(cntMA.value) || 0;
        let hemCount = parseInt(cntHEM.value) || 0;
        
        if (maCount > 0) findingsList.push(`- Microaneurysms detected (n = ${maCount})`);
        if (hemCount > 0) findingsList.push(`- Intraretinal Hemorrhages detected (n = ${hemCount})`);
        
        if (quadHem4.checked) findingsList.push(`- Intraretinal hemorrhages present in all 4 quadrants (meets 4-2-1 rule)`);
        if (quadVb2.checked) findingsList.push(`- Venous Beading observed in 2 or more quadrants (meets 4-2-1 rule)`);
        if (quadIrma1.checked) findingsList.push(`- Intraretinal Microvascular Abnormalities (IRMA) present in 1 or more quadrants (meets 4-2-1 rule)`);
        
        if (chkHardExudates.checked) {
            let loc = chkHeMacula.checked ? 'in close proximity to the fovea/macular center (≤ 1 DD)' : 'in peripheral temporal regions';
            findingsList.push(`- Hard Exudates (HE) noted ${loc}`);
        }
        if (chkSoftExudates.checked) findingsList.push(`- Soft Exudates (Cotton-Wool Spots) representing microinfarcts/nerve fiber ischemia`);
        if (chkNeovascularization.checked) findingsList.push(`- Neovascularization (NVD/NVE) indicating severe retinal ischemia`);
        if (chkChkVitreousHem.checked) findingsList.push(`- Vitreous or preretinal hemorrhage indicating advanced proliferative progression`);
        if (chkMacularThickening.checked) findingsList.push(`- Clinically significant macular thickening suggesting active diabetic macular edema (DME)`);
        
        if (findingsList.length === 0) {
            findingsList.push(`- No apparent retinal vascular lesions, microaneurysms, hemorrhages, or exudates identified`);
        }
        
        // Formulate pathophysiology comments
        let pathophysiology = '';
        if (grade === 'Proliferative DR (PDR)') {
            pathophysiology = 'The findings demonstrate proliferative changes driven by severe, chronic capillary nonperfusion and hypoxia. Hypoxic retinal tissue has upregulated Vascular Endothelial Growth Factor (VEGF), stimulating neovascularization. These fragile new vessels present a high risk of rupture (vitreous hemorrhage) and tractional retinal detachment, posing an immediate threat to visual stability.';
        } else if (grade === 'Severe NPDR') {
            pathophysiology = 'The patient meets the ETDRS "4-2-1" criteria for Severe Non-Proliferative Diabetic Retinopathy. Extensive capillary closure and severe ischemia are present. Immediate follow-up is critical, as progression to Proliferative DR is highly probable within the next 12 months.';
        } else if (grade === 'Moderate NPDR') {
            pathophysiology = 'Widespread retinal microvascular damage is evident, exceeding simple microaneurysms. Occasional cotton-wool spots and hard exudates demonstrate ongoing microvascular leakage and focal nerve fiber layer ischemia. Capillary degeneration is present, but has not yet met the thresholds for Severe NPDR.';
        } else if (grade === 'Mild NPDR') {
            pathophysiology = 'Early indicators of diabetic microvascular damage are present. Sparse capillary wall outpouchings (microaneurysms) are visible. Capillary integrity is mostly preserved, and there is no evidence of extensive ischemia, cotton wool spots, or proliferative changes.';
        } else {
            pathophysiology = 'Retinal microvasculature appears intact. Capillary perfusion is normal, and there is no clinical evidence of capillary wall degeneration, microvascular leakage, or ischemic cambios.';
        }
        
        if (dme) {
            pathophysiology += ' Concurrently, active macular leakage (exudates or thickening) involves the central visual field, putting the patient at immediate risk of central visual acuity loss.';
        }

        // Action steps and intervals
        let steps = [];
        let timeline = '';
        let communication = '';
        
        if (grade === 'Proliferative DR (PDR)') {
            steps = [
                'Immediate referral to a Vitreoretinal Specialist',
                'Perform optical coherence tomography (OCT) mapping of the macula',
                'Consider prompt anti-VEGF therapy or Panretinal Photocoagulation (PRP)',
                'Urgent coordination with primary care to aggressively optimize HbA1c, BP, and lipid profiles'
            ];
            timeline = 'Referral within 1 to 2 weeks; schedule visual checkup';
            communication = 'We have detected new, fragile blood vessels growing on the surface of your retina due to poor blood flow. These vessels can leak fluid or bleed, causing severe vision changes. We are referring you immediately to a retina specialist to evaluate treatments that can protect your eyesight.';
        } else if (grade === 'Severe NPDR') {
            steps = [
                'Prompt referral to a Retinal Specialist/Ophthalmologist',
                'Obtain baseline macular OCT imaging',
                'Aggressively manage systemic factors: optimize glycaemic control (HbA1c targets) and lower blood pressure'
            ];
            timeline = 'Evaluation by a specialist within 2 to 4 weeks';
            communication = 'Our evaluation shows significant changes in the tiny blood vessels of your eye, indicating advanced stress. While your vision may feel stable now, there is a high risk of worsening soon. We are arranging for you to see an eye specialist within the month, and we need to work closely with your doctor to control your blood sugar and blood pressure.';
        } else if (grade === 'Moderate NPDR') {
            steps = [
                'Referral to an Ophthalmologist for comprehensive examination',
                'Assess macula with baseline OCT if clinical suspicion of DME is present',
                'Systemic optimization (glycaemic control, blood pressure control, lipid panels)',
                'Rescreen retina in 3 to 6 months'
            ];
            timeline = 'Specialist review in 3 to 6 months';
            communication = 'We have found signs of mild leakage and tiny blockages in the blood vessels in your eyes, caused by diabetes. It is very important that we monitor this closely, so we are scheduling a follow-up in a few months. Optimizing your daily blood sugar levels now can help halt further damage and protect your sight.';
        } else if (grade === 'Mild NPDR') {
            steps = [
                'Recommend optimization of systemic glycaemic, blood pressure, and lipid levels',
                'Rescreen in 12 months with dilated fundus photography'
            ];
            timeline = 'Routine screening in 12 months';
            communication = 'We have detected very early, minor changes in your eyes related to diabetes, consisting of a few tiny swelling points in the blood vessels. This does not currently threaten your vision, but it is a clear warning sign. Keeping your blood sugar in your target range is the best way to prevent this from progressing.';
        } else {
            steps = [
                'Continue standard annual diabetic eye screening schedule',
                'Maintain routine preventative metabolic management with primary care clinician'
            ];
            timeline = 'Routine screen in 12 months';
            communication = 'Your eye exam shows no signs of diabetic retinopathy. Your retinal blood vessels look healthy. To keep them this way, please continue your annual eye checks and maintain stable control of your blood sugar and overall health.';
        }
        
        // Adjust steps if DME is present
        if (dme && grade !== 'Proliferative DR (PDR)' && grade !== 'Severe NPDR') {
            steps.unshift('Urgent Referral to Retinal Specialist for active Diabetic Macular Edema (DME) management');
            timeline = 'Specialist review within 2 to 4 weeks';
            communication = 'In addition to diabetic changes in the eye, we have found swelling and fluid leakage in the center of your retina (the macula), which handles your sharp, detailed vision. We are sending you to an eye specialist within the next few weeks to discuss treatment options like injections or laser therapy to reduce this swelling.';
        }

        const stepsStr = steps.map(s => `- ${s}`).join('\n');
        
        // Compile Markdown Report
        const report = `### Patient & Exam Information
*   **Patient ID:** ${pId} (Age: ${pAge} / Gender: ${pGender})
*   **Exam Date:** ${examDate}
*   **Clinician:** ${clinician}
*   **Systemic Status:** HbA1c: ${hba1c}%, BP: ${sBP}/${dBP} mmHg, Renal: ${kidney}

---

### 1. Diagnostic Summary
*   **Assessed Severity Grade:** ${grade}${dme ? ' with Diabetic Macular Edema (CSME)' : ''}
*   **Key Findings:**
${findingsList.join('\n')}
*   **Confidence/Urgency Level:** ${urgency} (Risk Score: ${riskPoints}/17 - ${riskCategory})

---

### 2. Clinical Insights & Pathophysiology
*   ${pathophysiology}
*   *Systemic Risk Context:* Combined systemic parameters calculate to a ${riskCategory} of rapid microvascular progression. High HbA1c and duration accelerate endothelial damage.

---

### 3. Patient Care & Action Plan
*   **Recommended Next Steps:**
${stepsStr}
*   **Follow-up Timeline:** ${timeline}
*   **Patient Communication Guide:**
    > "${communication}"

---
*Disclaimer: This structured report is generated as Clinical Decision Support (CDSS) for licensed health professionals. It requires medical review and validation before clinical execution.*`;

        reportTextarea.value = report;
    }

    // ==========================================================================
    // Interactive Lesion Painting Canvas Controls
    // ==========================================================================
    
    // Get mouse/touch coordinates relative to canvas
    function getCanvasCoordinates(e) {
        const rect = canvas.getBoundingClientRect();
        
        // Calculate scaling if CSS sizes canvas differently from width/height attributes
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        
        let clientX = e.clientX;
        let clientY = e.clientY;
        
        // Support touch events
        if (e.touches && e.touches[0]) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        }
        
        return {
            x: (clientX - rect.left) * scaleX,
            y: (clientY - rect.top) * scaleY
        };
    }
    
    // Handle clicks/touches on the retina map
    function handleCanvasInteraction(e) {
        if (isScanning) return; // Prevent clicks while scanning
        e.preventDefault();
        const coord = getCanvasCoordinates(e);
        
        // Validate coordinates inside fundus circle boundary (r = 238, center = 250,250)
        const distFromCenter = Math.sqrt(Math.pow(coord.x - 250, 2) + Math.pow(coord.y - 250, 2));
        if (distFromCenter > 236) {
            return; // Click is outside the retina boundary
        }
        
        // Add new lesion
        lesions.push({
            x: coord.x,
            y: coord.y,
            type: activePainter
        });
        
        // Update Form inputs based on painted lesion
        updateInputsFromCanvas(coord, activePainter);
        
        // Re-draw and recalculate
        renderCanvas();
        runDiagnosis();
    }
    
    // Auto-update lesion counters and checkboxes based on canvas interactions
    function updateInputsFromCanvas(coord, type) {
        switch (type) {
            case 'microaneurysm':
                cntMA.value = parseInt(cntMA.value) + 1;
                break;
                
            case 'hemorrhage':
                cntHEM.value = parseInt(cntHEM.value) + 1;
                updateQuadrantHemorrhages();
                break;
                
            case 'hard_exudate':
                chkHardExudates.checked = true;
                
                // If clicked near fovea (macula center), tick the macular involvement checks
                const distToMacula = Math.sqrt(Math.pow(coord.x - LANDMARKS.macula.x, 2) + Math.pow(coord.y - LANDMARKS.macula.y, 2));
                if (distToMacula <= 60) { // Approx 1-1.5 disc diameters in pixel scale
                    chkHeMacula.checked = true;
                }
                break;
                
            case 'soft_exudate':
                chkSoftExudates.checked = true;
                break;
                
            case 'neovascularization':
                chkNeovascularization.checked = true;
                break;
        }
    }
    
    // Distribute hemorrhages across quadrants
    function updateQuadrantHemorrhages() {
        const hemCount = parseInt(cntHEM.value) || 0;
        
        // Automatically check quadrant flags as hemorrhage count scales
        if (hemCount >= 20) {
            quadHem4.checked = true;
        } else if (hemCount >= 10) {
            quadVb2.checked = true;
        } else if (hemCount >= 5) {
            quadIrma1.checked = true;
        }
    }
    
    // Add canvas click and touch events
    canvas.addEventListener('mousedown', handleCanvasInteraction);
    canvas.addEventListener('touchstart', handleCanvasInteraction, { passive: false });

    // Handle Brush changes
    document.querySelectorAll('.btn-painter').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.btn-painter').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activePainter = btn.getAttribute('data-lesion');
        });
    });
    
    // Clear canvas button
    btnClearCanvas.addEventListener('click', () => {
        lesions = [];
        cntMA.value = 0;
        cntHEM.value = 0;
        quadHem4.checked = false;
        quadVb2.checked = false;
        quadIrma1.checked = false;
        chkHardExudates.checked = false;
        chkSoftExudates.checked = false;
        chkNeovascularization.checked = false;
        chkChkVitreousHem.checked = false;
        chkHeMacula.checked = false;
        chkMacularThickening.checked = false;
        
        renderCanvas();
        runDiagnosis();
    });

    // ==========================================================================
    // Sliders & Forms Event Wiring
    // ==========================================================================
    
    // Slider values updates
    rangeHbA1c.addEventListener('input', () => {
        valHbA1c.textContent = `${rangeHbA1c.value}%`;
        runDiagnosis();
    });
    
    rangeDuration.addEventListener('input', () => {
        valDuration.textContent = `${rangeDuration.value} ${rangeDuration.value == 1 ? 'Year' : 'Years'}`;
        runDiagnosis();
    });
    
    // Add generic recalculation on change for all form parameters
    const formInputs = [
        patientIdInput, patientAgeInput, patientGenderSelect, examDateInput, clinicianNameInput,
        bpSystolic, bpDiastolic, renalStatus, cntMA, cntHEM,
        quadHem4, quadVb2, quadIrma1, chkHardExudates, chkSoftExudates,
        chkNeovascularization, chkChkVitreousHem, chkHeMacula, chkMacularThickening
    ];
    
    formInputs.forEach(input => {
        input.addEventListener('change', runDiagnosis);
        input.addEventListener('input', runDiagnosis);
    });
    
    // Counter buttons logic
    document.querySelectorAll('.btn-counter').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const action = btn.getAttribute('data-action');
            const targetInput = document.getElementById(targetId);
            
            let val = parseInt(targetInput.value) || 0;
            if (action === 'inc') {
                val++;
            } else if (action === 'dec' && val > 0) {
                val--;
            }
            targetInput.value = val;
            
            if (targetId === 'cnt-hem') {
                updateQuadrantHemorrhages();
            }
            
            runDiagnosis();
        });
    });

    // ==========================================================================
    // Clinical Preset Profiles
    // ==========================================================================
    
    const PRESET_DATA = {
        normal: {
            patientId: 'PT-10382',
            age: 48,
            gender: 'Male',
            hba1c: '5.6',
            duration: '2',
            systolic: 118,
            diastolic: 74,
            renal: 'Normal',
            ma: 0,
            hem: 0,
            quadHem: false,
            quadVb: false,
            quadIrma: false,
            hardEx: false,
            softEx: false,
            neo: false,
            vit: false,
            heMac: false,
            thick: false,
            lesions: []
        },
        mild: {
            patientId: 'PT-39401',
            age: 55,
            gender: 'Female',
            hba1c: '7.1',
            duration: '6',
            systolic: 132,
            diastolic: 84,
            renal: 'Normal',
            ma: 3,
            hem: 0,
            quadHem: false,
            quadVb: false,
            quadIrma: false,
            hardEx: false,
            softEx: false,
            neo: false,
            vit: false,
            heMac: false,
            thick: false,
            lesions: [
                { x: 300, y: 160, type: 'microaneurysm' },
                { x: 120, y: 310, type: 'microaneurysm' },
                { x: 280, y: 360, type: 'microaneurysm' }
            ]
        },
        moderate: {
            patientId: 'PT-88349',
            age: 62,
            gender: 'Female',
            hba1c: '8.4',
            duration: '12',
            systolic: 142,
            diastolic: 88,
            renal: 'Mild',
            ma: 8,
            hem: 3,
            quadHem: false,
            quadVb: false,
            quadIrma: false,
            hardEx: true,
            softEx: true,
            neo: false,
            vit: false,
            heMac: true,
            thick: true,
            lesions: [
                { x: 220, y: 220, type: 'microaneurysm' },
                { x: 160, y: 270, type: 'microaneurysm' },
                { x: 150, y: 230, type: 'microaneurysm' },
                { x: 230, y: 260, type: 'microaneurysm' },
                { x: 310, y: 180, type: 'microaneurysm' },
                { x: 130, y: 190, type: 'hemorrhage' },
                { x: 270, y: 310, type: 'hemorrhage' },
                { x: 170, y: 240, type: 'hard_exudate' },
                { x: 175, y: 260, type: 'hard_exudate' },
                { x: 200, y: 255, type: 'hard_exudate' },
                { x: 210, y: 245, type: 'hard_exudate' },
                { x: 245, y: 155, type: 'soft_exudate' }
            ]
        },
        severe: {
            patientId: 'PT-72648',
            age: 67,
            gender: 'Male',
            hba1c: '9.8',
            duration: '18',
            systolic: 152,
            diastolic: 94,
            renal: 'Moderate',
            ma: 16,
            hem: 24,
            quadHem: true,
            quadVb: true,
            quadIrma: true,
            hardEx: true,
            softEx: true,
            neo: false,
            vit: false,
            heMac: false,
            thick: false,
            lesions: [
                // Hemorrhages distributed in 4 quadrants
                { x: 140, y: 130, type: 'hemorrhage' },
                { x: 160, y: 110, type: 'hemorrhage' },
                { x: 120, y: 160, type: 'hemorrhage' }, // Q1 Top Left
                
                { x: 340, y: 130, type: 'hemorrhage' },
                { x: 310, y: 150, type: 'hemorrhage' },
                { x: 290, y: 110, type: 'hemorrhage' }, // Q2 Top Right
                
                { x: 130, y: 340, type: 'hemorrhage' },
                { x: 150, y: 360, type: 'hemorrhage' },
                { x: 110, y: 310, type: 'hemorrhage' }, // Q3 Bottom Left
                
                { x: 320, y: 350, type: 'hemorrhage' },
                { x: 290, y: 380, type: 'hemorrhage' },
                { x: 330, y: 320, type: 'hemorrhage' }, // Q4 Bottom Right
                
                { x: 130, y: 145, type: 'soft_exudate' },
                { x: 320, y: 370, type: 'soft_exudate' }
            ]
        },
        pdr: {
            patientId: 'PT-99402',
            age: 71,
            gender: 'Male',
            hba1c: '11.5',
            duration: '24',
            systolic: 168,
            diastolic: 102,
            renal: 'Severe',
            ma: 28,
            hem: 32,
            quadHem: true,
            quadVb: true,
            quadIrma: true,
            hardEx: true,
            softEx: true,
            neo: true,
            vit: true,
            heMac: true,
            thick: true,
            lesions: [
                { x: 395, y: 220, type: 'neovascularization' }, // Neovascularization at optic disc
                { x: 380, y: 275, type: 'neovascularization' },
                { x: 220, y: 110, type: 'neovascularization' },
                { x: 280, y: 320, type: 'hemorrhage' }, // Vitreous haze representations
                { x: 260, y: 330, type: 'hemorrhage' },
                { x: 180, y: 245, type: 'hard_exudate' },
                { x: 185, y: 255, type: 'hard_exudate' },
                { x: 150, y: 160, type: 'soft_exudate' }
            ]
        }
    };
    
    function loadPreset(key) {
        const data = PRESET_DATA[key];
        if (!data) return;
        
        // Form fields
        patientIdInput.value = data.patientId;
        patientAgeInput.value = data.age;
        patientGenderSelect.value = data.gender;
        
        // Sliders
        rangeHbA1c.value = data.hba1c;
        valHbA1c.textContent = `${data.hba1c}%`;
        
        rangeDuration.value = data.duration;
        valDuration.textContent = `${data.duration} Years`;
        
        // Systemic Numbers
        bpSystolic.value = data.systolic;
        bpDiastolic.value = data.diastolic;
        renalStatus.value = data.renal;
        
        // Counters
        cntMA.value = data.ma;
        cntHEM.value = data.hem;
        
        // Checkboxes
        quadHem4.checked = data.quadHem;
        quadVb2.checked = data.quadVb;
        quadIrma1.checked = data.quadIrma;
        chkHardExudates.checked = data.hardEx;
        chkSoftExudates.checked = data.softEx;
        chkNeovascularization.checked = data.neo;
        chkChkVitreousHem.checked = data.vit;
        chkHeMacula.checked = data.heMac;
        chkMacularThickening.checked = data.thick;
        
        // Reset and draw preset coordinates
        lesions = [...data.lesions];
        
        renderCanvas();
        runDiagnosis();
    }
    
    // Set up click events on preset buttons
    document.getElementById('preset-normal').addEventListener('click', (e) => {
        togglePresetBtnClass(e.currentTarget);
        loadPreset('normal');
    });
    
    document.getElementById('preset-mild').addEventListener('click', (e) => {
        togglePresetBtnClass(e.currentTarget);
        loadPreset('mild');
    });
    
    document.getElementById('preset-moderate').addEventListener('click', (e) => {
        togglePresetBtnClass(e.currentTarget);
        loadPreset('moderate');
    });
    
    document.getElementById('preset-severe').addEventListener('click', (e) => {
        togglePresetBtnClass(e.currentTarget);
        loadPreset('severe');
    });
    
    document.getElementById('preset-pdr').addEventListener('click', (e) => {
        togglePresetBtnClass(e.currentTarget);
        loadPreset('pdr');
    });
    
    function togglePresetBtnClass(activeBtn) {
        document.querySelectorAll('.btn-preset').forEach(btn => btn.classList.remove('active'));
        activeBtn.classList.add('active');
    }

    // ==========================================================================
    // Export Operations
    // ==========================================================================
    
    // Copy Report Draft to Clipboard
    btnCopyReport.addEventListener('click', () => {
        const text = reportTextarea.value;
        navigator.clipboard.writeText(text).then(() => {
            // Flash a visual confirmation in the button
            const origHTML = btnCopyReport.innerHTML;
            btnCopyReport.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
            btnCopyReport.style.borderColor = 'var(--color-normal)';
            btnCopyReport.style.color = 'var(--color-normal)';
            setTimeout(() => {
                btnCopyReport.innerHTML = origHTML;
                btnCopyReport.style.borderColor = '';
                btnCopyReport.style.color = '';
            }, 2000);
        }).catch(err => {
            console.error('Clipboard copy failed: ', err);
            alert('Unable to copy. Please manually highlight and copy the text.');
        });
    });
    
    // Print/PDF Dialog
    btnPrintReport.addEventListener('click', () => {
        window.print();
    });
    
    // Reset Dashboard All
    btnResetAll.addEventListener('click', () => {
        if (datasetSelector) datasetSelector.value = '';
        uploadedImage = null;
        if (retinaUpload) retinaUpload.value = '';
        if (uploadControlsContainer) uploadControlsContainer.style.display = 'none';
        togglePresetBtnClass(document.getElementById('preset-normal'));
        loadPreset('normal');
    });

    // ==========================================================================
    // Clinical Dataset Loader Integration
    // ==========================================================================
    const datasetSelector = document.getElementById('dataset-selector');
    
    // Populate dropdown dynamically from dataset.js
    if (datasetSelector && typeof CLINICAL_DATASET !== 'undefined') {
        CLINICAL_DATASET.forEach((patient, index) => {
            const option = document.createElement('option');
            option.value = index;
            option.textContent = `[${patient.id}] ${patient.name}`;
            datasetSelector.appendChild(option);
        });
    }

    function loadDatasetPatient(patient) {
        if (!patient) return;
        
        // Form fields
        patientIdInput.value = patient.id;
        patientAgeInput.value = patient.age;
        patientGenderSelect.value = patient.gender;
        
        // Sliders
        rangeHbA1c.value = patient.hba1c;
        valHbA1c.textContent = `${patient.hba1c}%`;
        
        rangeDuration.value = patient.duration;
        valDuration.textContent = `${patient.duration} ${patient.duration == 1 ? 'Year' : 'Years'}`;
        
        // Systemic Numbers
        bpSystolic.value = patient.systolic;
        bpDiastolic.value = patient.diastolic;
        renalStatus.value = patient.renal;
        
        // Counters
        cntMA.value = patient.ma;
        cntHEM.value = patient.hem;
        
        // Checkboxes
        quadHem4.checked = patient.quadHem;
        quadVb2.checked = patient.quadVb;
        quadIrma1.checked = patient.quadIrma;
        chkHardExudates.checked = patient.hardEx;
        chkSoftExudates.checked = patient.softEx;
        chkNeovascularization.checked = patient.neo;
        chkChkVitreousHem.checked = patient.vit;
        chkHeMacula.checked = patient.heMac;
        chkMacularThickening.checked = patient.thick;
        
        // Reset and draw preset coordinates
        lesions = [...patient.lesions];
        
        // Untoggle active preset buttons when loading a database patient case
        document.querySelectorAll('.btn-preset').forEach(btn => btn.classList.remove('active'));
        
        renderCanvas();
        runDiagnosis();
    }

    // Attach dataset change listener
    if (datasetSelector) {
        datasetSelector.addEventListener('change', (e) => {
            const selectedIndex = e.target.value;
            if (selectedIndex !== '') {
                const patient = CLINICAL_DATASET[selectedIndex];
                loadDatasetPatient(patient);
            }
        });
    }

    // ==========================================================================
    // Initialization
    // ==========================================================================
    
    // Update label tags opacity depending on schematic blend
    function updateLabelOpacities() {
        const schematicAlpha = uploadedImage ? (1.0 - imageOpacity) : 1.0;
        document.querySelectorAll('.label-tag').forEach(tag => {
            tag.style.opacity = schematicAlpha * 0.55;
        });
    }

    // Draw active scanning bar on canvas
    function drawScanLine() {
        if (!isScanning) return;
        
        ctx.save();
        ctx.beginPath();
        ctx.arc(250, 250, 238, 0, Math.PI * 2);
        ctx.clip();
        
        // Scan glowing line
        ctx.strokeStyle = 'rgba(0, 210, 255, 0.8)';
        ctx.lineWidth = 4;
        ctx.shadowColor = 'rgba(0, 210, 255, 0.9)';
        ctx.shadowBlur = 15;
        
        ctx.beginPath();
        ctx.moveTo(12, scanY);
        ctx.lineTo(488, scanY);
        ctx.stroke();
        
        // Glowing tail overlay
        const glowHeight = 45;
        const scanGrad = ctx.createLinearGradient(0, scanY - glowHeight * scanDirection, 0, scanY);
        scanGrad.addColorStop(0, 'rgba(0, 210, 255, 0)');
        scanGrad.addColorStop(1, 'rgba(0, 210, 255, 0.2)');
        
        ctx.fillStyle = scanGrad;
        if (scanDirection === 1) {
            ctx.fillRect(12, scanY - glowHeight, 476, glowHeight);
        } else {
            ctx.fillRect(12, scanY, 476, glowHeight);
        }
        
        ctx.restore();
    }

    // Animation loops for scan effects
    function animateScan() {
        if (!isScanning) return;
        
        scanY += 3.5 * scanDirection;
        let progress = 0;
        if (scanDirection === 1) {
            progress = Math.min(100, Math.floor((scanY / canvas.height) * 100));
        } else {
            progress = Math.min(100, Math.floor(((canvas.height - scanY) / canvas.height) * 100));
        }
        
        scanProgress.textContent = `${progress}%`;
        
        if (progress < 25) {
            scanStatus.textContent = "Segmenting retinal layers...";
        } else if (progress < 50) {
            scanStatus.textContent = "Analyzing optic disc & macula...";
        } else if (progress < 75) {
            scanStatus.textContent = "Scanning vascular structures...";
        } else {
            scanStatus.textContent = "Detecting lesions & biomarkers...";
        }
        
        if (scanY >= canvas.height - 12 && scanDirection === 1) {
            scanDirection = -1;
        } else if (scanY <= 12 && scanDirection === -1) {
            completeScan();
            return;
        }
        
        renderCanvas();
        requestAnimationFrame(animateScan);
    }

    // Load mock detection results
    function completeScan() {
        isScanning = false;
        scanOverlay.style.display = 'none';
        
        lesions = [
            { x: 220, y: 220, type: 'microaneurysm' },
            { x: 160, y: 270, type: 'microaneurysm' },
            { x: 150, y: 230, type: 'microaneurysm' },
            { x: 230, y: 260, type: 'microaneurysm' },
            { x: 310, y: 180, type: 'microaneurysm' },
            { x: 280, y: 210, type: 'microaneurysm' },
            { x: 130, y: 190, type: 'hemorrhage' },
            { x: 270, y: 310, type: 'hemorrhage' },
            { x: 170, y: 240, type: 'hard_exudate' },
            { x: 175, y: 260, type: 'hard_exudate' },
            { x: 200, y: 255, type: 'hard_exudate' },
            { x: 210, y: 245, type: 'hard_exudate' },
            { x: 245, y: 155, type: 'soft_exudate' }
        ];
        
        cntMA.value = 6;
        cntHEM.value = 2;
        chkHardExudates.checked = true;
        chkSoftExudates.checked = true;
        chkHeMacula.checked = true;
        chkMacularThickening.checked = true;
        
        runDiagnosis();
        renderCanvas();
        
        btnAiScan.innerHTML = '<i class="fa-solid fa-check"></i> Scan Complete';
        btnAiScan.style.backgroundColor = 'var(--color-normal)';
        btnAiScan.style.color = '#fff';
        btnAiScan.disabled = false;
        
        setTimeout(() => {
            btnAiScan.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Run AI Scan';
            btnAiScan.style.backgroundColor = '';
            btnAiScan.style.color = '';
        }, 3000);
    }

    // ==========================================================================
    // Retina Image Upload & AI Scan Event Listeners
    // ==========================================================================
    
    // Helper to start the AI scan and assessment flow
    function startAiScan() {
        if (!uploadedImage || isScanning) return;
        
        isScanning = true;
        btnAiScan.disabled = true;
        scanOverlay.style.display = 'flex';
        scanY = 12;
        scanDirection = 1;
        
        animateScan();
    }

    retinaUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                uploadedImage = img;
                uploadedFilename.textContent = file.name;
                uploadControlsContainer.style.display = 'flex';
                
                imageOpacity = 0.8;
                imageOpacityInput.value = 0.8;
                valImageOpacity.textContent = '80%';
                
                renderCanvas();
                startAiScan(); // Automatically run AI scan upon upload
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    });
    
    btnRemoveImage.addEventListener('click', () => {
        uploadedImage = null;
        retinaUpload.value = '';
        uploadControlsContainer.style.display = 'none';
        renderCanvas();
    });
    
    imageOpacityInput.addEventListener('input', (e) => {
        imageOpacity = parseFloat(e.target.value);
        valImageOpacity.textContent = `${Math.round(imageOpacity * 100)}%`;
        renderCanvas();
    });
    
    btnAiScan.addEventListener('click', startAiScan);

    // Initial Render
    loadPreset('normal');
});
