/**
 * StepAcademy Davomat Tizimi — API Helper
 * Barcha API chaqiruvlari uchun umumiy funksiyalar
 */

const API = (() => {
    // BASE_URL ni aniqlash (backend bilan bir serverda)
    const BASE_URL = window.location.origin;

    function getToken() {
        return localStorage.getItem('sa_token');
    }

    function setToken(token) {
        localStorage.setItem('sa_token', token);
    }

    function getUser() {
        const user = localStorage.getItem('sa_user');
        return user ? JSON.parse(user) : null;
    }

    function setUser(user) {
        localStorage.setItem('sa_user', JSON.stringify(user));
    }

    function getRole() {
        return localStorage.getItem('sa_role');
    }

    function setRole(role) {
        localStorage.setItem('sa_role', role);
    }

    function logout() {
        localStorage.removeItem('sa_token');
        localStorage.removeItem('sa_user');
        localStorage.removeItem('sa_role');
        window.location.href = '/';
    }

    /**
     * Umumiy API chaqiruv funksiyasi
     */
    async function call(method, endpoint, body = null, isBlob = false) {
        const token = getToken();
        const headers = {
            'Content-Type': 'application/json'
        };

        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const config = {
            method,
            headers
        };

        if (body && method !== 'GET') {
            config.body = JSON.stringify(body);
        }

        try {
            const response = await fetch(`${BASE_URL}${endpoint}`, config);

            // 401 — token eskirgan
            if (response.status === 401) {
                logout();
                return null;
            }

            // 404
            if (response.status === 404) {
                throw new Error("Ma'lumot topilmadi");
            }

            // 500
            if (response.status === 500) {
                throw new Error("Server xatosi. Backend loglarini tekshiring.");
            }

            // Blob (Excel)
            if (isBlob) {
                return await response.blob();
            }

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || "Noma'lum xato");
            }

            return data;
        } catch (error) {
            if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
                throw new Error("ngrok tunnel o'chib qolgan. 'ngrok http 8000' buyrug'ini qayta ishga tushiring.");
            }
            throw error;
        }
    }

    // Shorthand methods
    const get = (endpoint) => call('GET', endpoint);
    const post = (endpoint, body) => call('POST', endpoint, body);
    const put = (endpoint, body) => call('PUT', endpoint, body);
    const del = (endpoint) => call('DELETE', endpoint);
    const getBlob = (endpoint) => call('GET', endpoint, null, true);

    return {
        BASE_URL, getToken, setToken, getUser, setUser,
        getRole, setRole, logout, call, get, post, put, del, getBlob
    };
})();


/**
 * Toast Notification tizimi
 */
const Toast = (() => {
    let container = document.getElementById('toast-container');

    function init() {
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.className = 'toast-container';
            document.body.appendChild(container);
        }
    }

    function show(message, type = 'info') {
        init();
        const icons = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        };

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <span class="toast-icon">${icons[type]}</span>
            <span class="toast-message">${message}</span>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 4000);
    }

    return {
        success: (msg) => show(msg, 'success'),
        error: (msg) => show(msg, 'error'),
        warning: (msg) => show(msg, 'warning'),
        info: (msg) => show(msg, 'info')
    };
})();


/**
 * Modal boshqaruvi
 */
function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
        modal.classList.add('active');
    }
}

function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
        modal.classList.remove('active');
    }
}

// Modal tashqarisiga bosganda yopish
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) {
        e.target.classList.remove('active');
    }
});

/**
 * Sahifa yuklanganda auth tekshiruv
 */
function requireAuth(requiredRole = null) {
    const token = API.getToken();
    const role = API.getRole();

    if (!token) {
        window.location.href = '/';
        return false;
    }

    if (requiredRole && role !== requiredRole) {
        window.location.href = '/';
        return false;
    }

    return true;
}
