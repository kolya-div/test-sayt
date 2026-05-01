/**
 * StepAcademy Davomat Tizimi — Map Editor Logic
 * Leaflet.js + Leaflet.draw
 */

const mapEditor = (() => {
    let map;
    let drawnItems;
    let currentPolygon = null;

    const elements = {
        polyAddress: document.getElementById('polyAddress'),
        btnSavePoly: document.getElementById('btnSavePoly'),
        modeIndicator: document.getElementById('modeIndicator')
    };

    async function init() {
        if (!requireAuth('admin')) return;

        // 1. Dastlabki sozlamalarni olish
        let lat = 41.2995;
        let lng = 69.2401;
        let existingPolygon = null;
        
        try {
            const settings = await API.get('/settings/location');
            if (settings) {
                lat = settings.lat || lat;
                lng = settings.lng || lng;
                existingPolygon = settings.polygon;
                elements.polyAddress.value = settings.address || '';
                
                if (settings.zone_mode === 'polygon') {
                    elements.modeIndicator.className = 'badge badge-success';
                    elements.modeIndicator.textContent = 'Polygon rejimi faol';
                }
            }
        } catch (error) {
            console.error("Sozlamalarni olishda xatolik:", error);
        }

        // 2. Xaritani initsializatsiya qilish
        map = L.map('map').setView([lat, lng], 17);

        // OpenStreetMap tile layer
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '© OpenStreetMap'
        }).addTo(map);

        // Chizilgan qatlamlar uchun guruh
        drawnItems = new L.FeatureGroup();
        map.addLayer(drawnItems);

        // Leaflet.draw kontrollerini qo'shish
        const drawControl = new L.Control.Draw({
            edit: {
                featureGroup: drawnItems,
                remove: true
            },
            draw: {
                polygon: {
                    allowIntersection: false,
                    showArea: true,
                    drawError: {
                        color: '#FF6B6B',
                        message: '<strong>Xato:</strong> Chiziqlar kesishishi mumkin emas!'
                    },
                    shapeOptions: {
                        color: '#FF6B6B',
                        fillColor: '#FF6B6B',
                        fillOpacity: 0.2
                    }
                },
                polyline: false,
                circle: false,
                rectangle: false,
                marker: false,
                circlemarker: false
            }
        });
        map.addControl(drawControl);

        // 3. Agar mavjud polygon bo'lsa uni chizish
        if (existingPolygon && Array.isArray(existingPolygon) && existingPolygon.length > 0) {
            const latlngs = existingPolygon.map(p => [p.lat, p.lng]);
            const polygon = L.polygon(latlngs, {
                color: '#FF6B6B',
                fillColor: '#FF6B6B',
                fillOpacity: 0.2
            });
            drawnItems.addLayer(polygon);
            currentPolygon = existingPolygon;
            map.fitBounds(polygon.getBounds());
        }

        // 4. Voqealar
        map.on(L.Draw.Event.CREATED, function (e) {
            const layer = e.layer;
            
            // Oldingi polygonlarni tozalash (faqat bitta zona bo'lishi kerak)
            drawnItems.clearLayers();
            
            drawnItems.addLayer(layer);
            
            // Koordinatalarni ajratib olish
            const latlngs = layer.getLatLngs()[0];
            currentPolygon = latlngs.map(ll => ({
                lat: ll.lat,
                lng: ll.lng
            }));
        });

        map.on(L.Draw.Event.EDITED, function (e) {
            const layers = e.layers;
            layers.eachLayer(function (layer) {
                const latlngs = layer.getLatLngs()[0];
                currentPolygon = latlngs.map(ll => ({
                    lat: ll.lat,
                    lng: ll.lng
                }));
            });
        });

        map.on(L.Draw.Event.DELETED, function (e) {
            currentPolygon = null;
        });

        // 5. Saqlash tugmasi
        elements.btnSavePoly.addEventListener('click', savePolygon);
    }

    async function savePolygon() {
        if (!currentPolygon || currentPolygon.length < 3) {
            Toast.error("Iltimos, xaritada hudud chegarasini (polygon) chizing!");
            return;
        }

        const address = elements.polyAddress.value.trim();
        
        try {
            const btn = elements.btnSavePoly;
            const origText = btn.innerHTML;
            btn.innerHTML = 'Saqlanmoqda...';
            btn.disabled = true;

            await API.put('/settings/location/polygon', {
                polygon: currentPolygon,
                address: address
            });

            Toast.success("Polygon zona muvaffaqiyatli saqlandi! Tizim endi Polygon rejimida ishlaydi.");
            elements.modeIndicator.className = 'badge badge-success';
            elements.modeIndicator.textContent = 'Polygon rejimi faol';

            setTimeout(() => {
                window.location.href = '/dashboard';
            }, 1500);

        } catch (error) {
            Toast.error(error.message);
            elements.btnSavePoly.innerHTML = '<i data-lucide="save"></i> Saqlash va Polygon rejimiga o\'tish';
            elements.btnSavePoly.disabled = false;
            lucide.createIcons();
        }
    }

    window.addEventListener('load', init);

    return {};
})();
