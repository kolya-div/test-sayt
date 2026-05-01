/**
 * StepAcademy Davomat Tizimi — Login Logic
 */

document.addEventListener('DOMContentLoaded', () => {
    // Agar allaqachon auth qilingan bo'lsa, tegishli sahifaga yo'naltirish
    if (API.getToken()) {
        const role = API.getRole();
        if (role === 'admin') {
            window.location.href = '/dashboard';
        } else {
            window.location.href = '/attendance';
        }
        return;
    }

    const loginForm = document.getElementById('loginForm');
    const loginInput = document.getElementById('loginInput');
    const passwordInput = document.getElementById('passwordInput');
    const passwordToggle = document.getElementById('passwordToggle');
    const loginBtn = document.getElementById('loginBtn');
    const errorMsg = document.getElementById('loginError');

    // Parolni ko'rsatish/yashirish
    passwordToggle.addEventListener('click', () => {
        if (passwordInput.type === 'password') {
            passwordInput.type = 'text';
            passwordToggle.textContent = '🙈';
        } else {
            passwordInput.type = 'password';
            passwordToggle.textContent = '👁';
        }
    });

    // Formani jo'natish
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const login = loginInput.value.trim();
        const password = passwordInput.value.trim();

        if (!login || !password) return;

        // UI ni bloklash
        loginBtn.classList.add('btn-loading');
        errorMsg.classList.remove('show');
        loginInput.disabled = true;
        passwordInput.disabled = true;

        try {
            const data = await API.post('/auth/login', { login, password });

            if (data && data.token) {
                // Ma'lumotlarni saqlash
                API.setToken(data.token);
                API.setRole(data.role);
                API.setUser(data.user);

                // Yo'naltirish
                if (data.role === 'admin') {
                    window.location.href = '/dashboard';
                } else {
                    window.location.href = '/attendance';
                }
            }
        } catch (error) {
            // Xatoni ko'rsatish
            errorMsg.textContent = error.message;
            errorMsg.classList.add('show');
            
            // UI ni ochish
            loginBtn.classList.remove('btn-loading');
            loginInput.disabled = false;
            passwordInput.disabled = false;
            passwordInput.value = '';
            passwordInput.focus();
        }
    });
});
