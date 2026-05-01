/**
 * StepAcademy Davomat Tizimi — Worker Attendance Logic
 * GPS + Real-time Face Scanning
 */

const attendance = (() => {
    let workerId = null;
    let cameraStream = null;
    let scanInterval = null;
    let retries = 0;
    const MAX_RETRIES = 5;

    const elements = {
        workerName: document.getElementById('workerName'),
        btnStart: document.getElementById('btnStart'),
        
        // States
        sInitial: document.getElementById('state-initial'),
        sGps: document.getElementById('state-gps'),
        sCamera: document.getElementById('state-camera'),
        sResult: document.getElementById('state-result'),
        
        // GPS
        gpsError: document.getElementById('gpsError'),
        btnRetryGps: document.getElementById('btnRetryGps'),
        
        // Camera
        video: document.getElementById('scanVideo'),
        faceOval: document.getElementById('faceOval'),
        scanStatus: document.getElementById('scanStatus'),
        scanSpinner: document.getElementById('scanSpinner'),
        scanInstructionText: document.getElementById('scanInstructionText'),
        
        // Result
        resultIcon: document.getElementById('resultIcon'),
        resultTitle: document.getElementById('resultTitle'),
        resultDesc: document.getElementById('resultDesc'),
        resultTime: document.getElementById('resultTime')
    };

    /**
     * Tizimni yuklash
     */
    function init() {
        if (!requireAuth('worker')) return;

        const user = API.getUser();
        if (user) {
            workerId = user.id;
            elements.workerName.textContent = user.full_name;
        }

        elements.btnStart.addEventListener('click', startGpsCheck);
    }

    /**
     * Holatni o'zgartirish (Initial -> GPS -> Camera -> Result)
     */
    function switchState(stateId) {
        elements.sInitial.classList.remove('active-state');
        elements.sGps.classList.remove('active-state');
        elements.sCamera.classList.remove('active-state');
        elements.sResult.classList.remove('active-state');

        document.getElementById(stateId).classList.add('active-state');
    }

    /**
     * 1-qadam: GPS tekshiruvi
     */
    function startGpsCheck() {
        switchState('state-gps');
        elements.gpsError.classList.add('hidden');
        elements.btnRetryGps.classList.add('hidden');

        if (!navigator.geolocation) {
            showGpsError("Brauzeringiz GPS ni qo'llab-quvvatlamaydi.");
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;

                try {
                    const res = await API.post('/attendance/check-location', { worker_id: workerId, lat, lng });
                    
                    if (res.valid) {
                        Toast.success("Joylashuv tasdiqlandi!");
                        startCameraScan();
                    } else {
                        showGpsError(`Siz ofisdan ${res.distance_m} metr uzoqdasiz. Ofis zonasiga kiring.`);
                    }
                } catch (error) {
                    showGpsError(error.message);
                }
            },
            (error) => {
                let msg = "GPS xatosi.";
                if (error.code === 1) msg = "GPS ga ruxsat berilmadi. Iltimos, brauzer sozlamalaridan ruxsat bering.";
                else if (error.code === 2) msg = "Joylashuvni aniqlab bo'lmadi.";
                showGpsError(msg);
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    }

    function showGpsError(msg) {
        elements.gpsError.textContent = msg;
        elements.gpsError.classList.remove('hidden');
        elements.btnRetryGps.classList.remove('hidden');
    }

    /**
     * 2-qadam: Kamera yuz skanerlash
     */
    async function startCameraScan() {
        switchState('state-camera');
        elements.faceOval.className = 'face-oval scanning';
        elements.scanStatus.textContent = "Kamera yoqilmoqda...";
        elements.scanStatus.style.color = 'var(--text-primary)';
        retries = 0;

        try {
            cameraStream = await navigator.mediaDevices.getUserMedia({ 
                video: { width: 640, height: 480, facingMode: 'user' } 
            });
            elements.video.srcObject = cameraStream;
            
            elements.scanStatus.textContent = "Yuzingizni skaner qilinmoqda...";
            
            // Wait for video to play before starting scan interval
            elements.video.onplay = () => {
                // Har 500ms da frame jo'natamiz
                scanInterval = setInterval(processFrame, 500);
            };
            
        } catch (error) {
            console.error(error);
            showErrorResult("Kameraga ruxsat berilmadi yoki kamera ishlamayapti. HTTPS orqali kiring.");
        }
    }

    /**
     * Frameni backendga jo'natish
     */
    async function processFrame() {
        if (!cameraStream) return;

        const canvas = document.createElement('canvas');
        canvas.width = elements.video.videoWidth;
        canvas.height = elements.video.videoHeight;
        
        const ctx = canvas.getContext('2d');
        // Mirror the image
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(elements.video, 0, 0, canvas.width, canvas.height);
        
        const base64 = canvas.toDataURL('image/jpeg', 0.8);

        try {
            const res = await API.post('/face/verify-stream', {
                worker_id: workerId,
                frame_base64: base64
            });

            if (res.match && res.liveness) {
                // Tasdiqlandi
                stopCamera();
                elements.faceOval.className = 'face-oval success';
                elements.scanStatus.textContent = "Tasdiqlandi!";
                elements.scanStatus.style.color = 'var(--success)';
                elements.scanSpinner.classList.add('hidden');
                
                await markAttendance();
            } else if (!res.match && res.liveness) {
                // Yuz bor, lekin o'xshamadi
                retries++;
                elements.scanStatus.textContent = `Yuzingiz aniqlanmadi. Qayta urinish: ${retries}/${MAX_RETRIES}`;
                
                if (retries >= MAX_RETRIES) {
                    stopCamera();
                    showErrorResult("Yuzingiz tasdiqlanmadi. Adminga murojaat qiling yoki qayta urining.");
                }
            } else {
                // Yuz topilmadi (liveness false)
                elements.scanStatus.textContent = "Yuzingizni ramkaga to'g'rilang...";
            }
        } catch (error) {
            console.error("Frame processing error:", error);
            retries++;
            if (retries >= MAX_RETRIES) {
                stopCamera();
                showErrorResult("Server xatosi yoki tarmoq muammosi.");
            }
        }
    }

    function stopCamera() {
        if (scanInterval) {
            clearInterval(scanInterval);
            scanInterval = null;
        }
        if (cameraStream) {
            cameraStream.getTracks().forEach(track => track.stop());
            cameraStream = null;
        }
        elements.video.srcObject = null;
    }

    /**
     * 3-qadam: Davomatni belgilash
     */
    async function markAttendance() {
        try {
            const res = await API.post('/attendance/mark', { worker_id: workerId });
            showSuccessResult(res.time);
        } catch (error) {
            showErrorResult(error.message);
        }
    }

    /**
     * Natijani ko'rsatish
     */
    function showSuccessResult(time) {
        switchState('state-result');
        elements.resultIcon.className = 'result-icon success';
        elements.resultIcon.innerHTML = '<i data-lucide="check" style="width: 40px; height: 40px;"></i>';
        elements.resultTitle.textContent = 'Tasdiqlandi!';
        elements.resultTitle.style.color = 'var(--success)';
        elements.resultDesc.textContent = 'Davomat tizimga yozildi.';
        elements.resultTime.textContent = time;
        lucide.createIcons();
    }

    function showErrorResult(msg) {
        switchState('state-result');
        elements.resultIcon.className = 'result-icon error';
        elements.resultIcon.innerHTML = '<i data-lucide="x" style="width: 40px; height: 40px;"></i>';
        elements.resultTitle.textContent = 'Xatolik!';
        elements.resultTitle.style.color = 'var(--error)';
        elements.resultDesc.textContent = msg;
        elements.resultTime.textContent = '--:--';
        lucide.createIcons();
    }

    // Initialize
    window.addEventListener('load', init);

    return {
        startGpsCheck
    };
})();
