/**
 * StepAcademy Davomat Tizimi — Admin Dashboard Logic
 */

const app = (() => {
    let workers = [];
    let currentWorkerIdForFace = null;
    let currentWorkerIdForMessage = null;
    let cameraStream = null;

    // Elementlar
    const elements = {
        adminName: document.getElementById('adminName'),
        currentDate: document.getElementById('currentDate'),
        systemStatus: document.getElementById('systemStatus'),
        
        // Stats
        statTotal: document.getElementById('statTotal'),
        statPresent: document.getElementById('statPresent'),
        statAbsent: document.getElementById('statAbsent'),
        statPercent: document.getElementById('statPercent'),
        
        // Workers
        workersList: document.getElementById('workersList'),
        searchInput: document.getElementById('searchInput'),
        
        // Forms
        addWorkerForm: document.getElementById('addWorkerForm'),
        settingsForm: document.getElementById('settingsForm'),
        sendMessageForm: document.getElementById('sendMessageForm'),
        
        // Settings
        setAddress: document.getElementById('setAddress'),
        setLat: document.getElementById('setLat'),
        setLng: document.getElementById('setLng'),
        setRadius: document.getElementById('setRadius'),
        tabCircle: document.getElementById('tabCircle'),
        tabPolygon: document.getElementById('tabPolygon')
    };

    /**
     * Tizimni yuklash
     */
    async function init() {
        if (!requireAuth('admin')) return;

        const user = API.getUser();
        if (user) {
            elements.adminName.textContent = user.full_name;
        }

        const dateOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        elements.currentDate.textContent = new Date().toLocaleDateString('uz-UZ', dateOptions);

        setupEventListeners();
        
        await loadData();
    }

    /**
     * Barcha ma'lumotlarni yuklash (Stats, Workers, Settings)
     */
    async function loadData() {
        try {
            await Promise.all([
                loadStats(),
                loadWorkers(),
                loadSettings()
            ]);
        } catch (error) {
            Toast.error("Ma'lumotlarni yuklashda xatolik yuz berdi");
        }
    }

    /**
     * Statistikani yuklash
     */
    async function loadStats() {
        try {
            const data = await API.get('/stats');
            elements.statTotal.textContent = data.total_workers;
            elements.statPresent.textContent = data.present_today;
            elements.statAbsent.textContent = data.absent_today;
            elements.statPercent.textContent = `${data.percentage}%`;
        } catch (error) {
            console.error("Stats error:", error);
            elements.systemStatus.className = 'badge badge-danger';
            elements.systemStatus.textContent = 'Tizim xatosi';
        }
    }

    /**
     * Ishchilar ro'yxatini yuklash
     */
    async function loadWorkers() {
        try {
            // Bugungi davomatni olib kelish (vaqtlarni ko'rsatish uchun)
            const todayData = await API.get('/attendance/today');
            const presentTimes = {};
            if (todayData && todayData.workers) {
                todayData.workers.forEach(w => {
                    if (w.status === 'present') {
                        presentTimes[w.worker_id] = w.time;
                    }
                });
            }

            workers = await API.get('/workers');
            renderWorkers(workers, presentTimes);
        } catch (error) {
            console.error("Workers error:", error);
            elements.workersList.innerHTML = `<tr><td colspan="6" class="text-center text-muted">Xatolik yuz berdi</td></tr>`;
        }
    }

    /**
     * Sozlamalarni yuklash
     */
    async function loadSettings() {
        try {
            const settings = await API.get('/settings/location');
            elements.setAddress.value = settings.address || '';
            elements.setLat.value = settings.lat || '';
            elements.setLng.value = settings.lng || '';
            elements.setRadius.value = settings.radius_m || '';

            if (settings.zone_mode === 'polygon') {
                elements.tabPolygon.style.background = 'var(--accent)';
                elements.tabPolygon.style.color = 'white';
                elements.tabCircle.style.background = 'transparent';
                elements.tabCircle.style.color = 'var(--text-primary)';
            }
        } catch (error) {
            console.error("Settings error:", error);
        }
    }

    /**
     * Jadvalni chizish
     */
    function renderWorkers(workersToRender, presentTimes = {}) {
        const tbody = elements.workersList;
        tbody.innerHTML = '';

        if (workersToRender.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted" style="padding: 40px;">Ishchilar topilmadi</td></tr>`;
            return;
        }

        workersToRender.forEach((worker, index) => {
            const tr = document.createElement('tr');
            
            // Face ID holati
            let faceHtml = worker.face_registered 
                ? `<span class="badge badge-success"><i data-lucide="check" style="width: 12px; height: 12px; margin-right: 4px;"></i> Faol</span>`
                : `<button class="btn btn-ghost btn-sm text-muted" onclick="app.openFaceModal(${worker.id})">O'rnatish</button>`;
            
            // Bugungi holat
            const time = presentTimes[worker.id];
            let todayHtml = time 
                ? `<span class="badge badge-info">${time}</span>` 
                : `<span class="text-muted">Kelmagan</span>`;

            tr.innerHTML = `
                <td>${index + 1}</td>
                <td style="font-weight: 500;">${worker.full_name}</td>
                <td class="text-muted">${worker.specialization || '-'}</td>
                <td>${faceHtml}</td>
                <td>${todayHtml}</td>
                <td style="text-align: right;">
                    <div class="flex gap-8" style="justify-content: flex-end;">
                        <button class="btn btn-ghost btn-sm" onclick="app.openMessageModal(${worker.id}, '${worker.full_name}')" title="Xabar yuborish">
                            <i data-lucide="message-square" style="width: 16px; height: 16px;"></i>
                        </button>
                        <button class="btn btn-danger btn-sm" onclick="app.deleteWorker(${worker.id}, '${worker.full_name}')" title="O'chirish">
                            <i data-lucide="trash-2" style="width: 16px; height: 16px;"></i>
                        </button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });

        lucide.createIcons();
    }

    /**
     * Event Listener'larni ulash
     */
    function setupEventListeners() {
        // Qidiruv
        if (elements.searchInput) {
            elements.searchInput.addEventListener('input', (e) => {
                const query = e.target.value.toLowerCase();
                const filtered = workers.filter(w => 
                    w.full_name.toLowerCase().includes(query) || 
                    (w.specialization && w.specialization.toLowerCase().includes(query))
                );
                // Present vaqtlarni ham render ga o'tkazish kerak, lekin simple usulda
                // api ni qayta chaqirmaslik uchun, faqat workersList ni yangilaymiz.
                // (Optimal emas, lekin kichik ma'lumotlar uchun mos)
                loadWorkers(); // Hozircha qayta yuklash osonroq
            });
        }

        // Yangi ishchi qo'shish
        if (elements.addWorkerForm) {
            elements.addWorkerForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                
                const payload = {
                    full_name: document.getElementById('wFullName').value,
                    birth_date: document.getElementById('wBirthDate').value || null,
                    specialization: document.getElementById('wSpec').value || null,
                    login: document.getElementById('wLogin').value,
                    password: document.getElementById('wPassword').value
                };

                const submitBtn = e.target.querySelector('button[type="submit"]');
                const origText = submitBtn.textContent;
                submitBtn.disabled = true;
                submitBtn.textContent = 'Qo\'shilmoqda...';

                try {
                    await API.post('/workers', payload);
                    Toast.success(`${payload.full_name} muvaffaqiyatli qo'shildi`);
                    closeModal('addWorkerModal');
                    elements.addWorkerForm.reset();
                    await loadData();
                } catch (error) {
                    Toast.error(error.message);
                } finally {
                    submitBtn.disabled = false;
                    submitBtn.textContent = origText;
                }
            });
        }

        // Joylashuvni saqlash
        if (elements.settingsForm) {
            elements.settingsForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                
                const payload = {
                    address: elements.setAddress.value,
                    lat: parseFloat(elements.setLat.value),
                    lng: parseFloat(elements.setLng.value),
                    radius_m: parseInt(elements.setRadius.value)
                };

                try {
                    await API.put('/settings/location', payload);
                    Toast.success('Joylashuv sozlamalari saqlandi');
                    closeModal('settingsModal');
                } catch (error) {
                    Toast.error(error.message);
                }
            });
        }

        // Xabar yuborish
        if (elements.sendMessageForm) {
            elements.sendMessageForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const text = document.getElementById('messageText').value;
                if (!text || !currentWorkerIdForMessage) return;

                try {
                    await API.post(`/workers/${currentWorkerIdForMessage}/message`, { text });
                    Toast.success('Xabar muvaffaqiyatli yuborildi');
                    closeModal('messageModal');
                    elements.sendMessageForm.reset();
                } catch (error) {
                    Toast.error(error.message);
                }
            });
        }

        // Face ID - Camera capture
        const btnCapture = document.getElementById('btnCaptureFace');
        if (btnCapture) {
            btnCapture.addEventListener('click', async () => {
                if (!cameraStream) {
                    await startRegisterCamera();
                    btnCapture.innerHTML = '<i data-lucide="camera"></i> Rasmga olish';
                    lucide.createIcons();
                } else {
                    await captureAndRegisterFace();
                }
            });
        }

        // Face ID - File upload
        const btnUpload = document.getElementById('btnUploadFace');
        const fileInput = document.getElementById('uploadFaceFile');
        if (btnUpload && fileInput) {
            btnUpload.addEventListener('click', () => fileInput.click());
            fileInput.addEventListener('change', async (e) => {
                const file = e.target.files[0];
                if (!file) return;

                const reader = new FileReader();
                reader.onload = async (event) => {
                    const base64 = event.target.result;
                    await registerFaceBase64(base64);
                    fileInput.value = ''; // reset
                };
                reader.readAsDataURL(file);
            });
        }
    }

    /**
     * Ishchini o'chirish
     */
    async function deleteWorker(id, name) {
        if (!confirm(`${name} ni tizimdan o'chirmoqchimisiz? Barcha ma'lumotlari o'chib ketadi.`)) {
            return;
        }

        try {
            await API.del(`/workers/${id}`);
            Toast.success(`${name} o'chirildi`);
            await loadData();
        } catch (error) {
            Toast.error(error.message);
        }
    }

    /**
     * Excel yuklab olish
     */
    async function downloadExcel() {
        try {
            Toast.info("Excel fayl tayyorlanmoqda...");
            const blob = await API.getBlob('/stats/excel');
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `davomat_${new Date().toISOString().split('T')[0]}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            Toast.success("Yuklab olindi");
        } catch (error) {
            Toast.error("Excel yuklab olishda xatolik");
        }
    }

    /**
     * Kunlik tozalash
     */
    async function resetDaily() {
        if (!confirm("Haqiqatan ham bugungi davomat yozuvlarini tozalab, yangi kun boshlamoqchimisiz?")) {
            return;
        }

        try {
            const res = await API.post('/attendance/reset');
            Toast.success(res.message);
            await loadData();
        } catch (error) {
            Toast.error(error.message);
        }
    }

    // Modal helpers
    function openMessageModal(id, name) {
        currentWorkerIdForMessage = id;
        document.getElementById('messageTargetName').textContent = `Xabar oluvchi: ${name}`;
        openModal('messageModal');
    }

    function openFaceModal(id) {
        currentWorkerIdForFace = id;
        openModal('faceModal');
        // Reset buttons
        const btnCapture = document.getElementById('btnCaptureFace');
        btnCapture.innerHTML = '<i data-lucide="camera"></i> Kamerani yoqish';
        lucide.createIcons();
    }

    // --- Kamera logikasi (Admin) ---
    async function startRegisterCamera() {
        const video = document.getElementById('registerVideo');
        try {
            cameraStream = await navigator.mediaDevices.getUserMedia({ 
                video: { width: 640, height: 480, facingMode: 'user' } 
            });
            video.srcObject = cameraStream;
        } catch (err) {
            Toast.error("Kameraga ulanib bo'lmadi. HTTPS orqali kiring.");
            console.error(err);
        }
    }

    function stopRegisterCamera() {
        if (cameraStream) {
            cameraStream.getTracks().forEach(track => track.stop());
            cameraStream = null;
        }
        const video = document.getElementById('registerVideo');
        if (video) video.srcObject = null;
    }

    async function captureAndRegisterFace() {
        if (!currentWorkerIdForFace) return;
        
        const video = document.getElementById('registerVideo');
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        const ctx = canvas.getContext('2d');
        // Mirror the image back to normal before capturing
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const base64 = canvas.toDataURL('image/jpeg', 0.8);
        await registerFaceBase64(base64);
    }

    async function registerFaceBase64(base64) {
        if (!currentWorkerIdForFace) return;
        
        Toast.info("Rasm tekshirilmoqda, iltimos kuting...");
        
        try {
            const res = await API.post('/face/register', {
                worker_id: currentWorkerIdForFace,
                image_base64: base64
            });
            
            Toast.success(res.message);
            stopRegisterCamera();
            closeModal('faceModal');
            await loadWorkers(); // update face status
            
        } catch (error) {
            Toast.error(error.message);
        }
    }

    // Initialize
    window.addEventListener('load', init);

    // Expose public methods
    return {
        deleteWorker,
        downloadExcel,
        resetDaily,
        openMessageModal,
        openFaceModal,
        stopRegisterCamera
    };
})();
