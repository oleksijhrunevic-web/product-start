let state = {
    isLoggedIn: localStorage.getItem('fit_isLoggedIn') === 'true',
    user: {
        username: localStorage.getItem('fit_username') || '',
        email: localStorage.getItem('fit_email') || '',
        weeklyGoal: parseFloat(localStorage.getItem('fit_weeklyGoal')) || 0
    },
    activities: JSON.parse(localStorage.getItem('fit_activities')) || []
};

let map = null;
let weeklyChartInstance = null;
let activeFilter = 'all';
let currentCalculatedRoute = null;

document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initAuth();
    initForms();
    initGPXUpload();
    initRouteCalculator();

    // Автоматичний вхід, якщо вже є збережена сесія
    if (state.isLoggedIn && state.user.email) {
        document.getElementById('navbar').style.display = 'flex';
        updateProfileFields();
        switchScreen('screen-dashboard');
    } else {
        document.getElementById('navbar').style.display = 'none';
        switchScreen('screen-auth');
    }
});

function saveToLocalStorage() {
    localStorage.setItem('fit_isLoggedIn', state.isLoggedIn);
    localStorage.setItem('fit_activities', JSON.stringify(state.activities));
    localStorage.setItem('fit_weeklyGoal', state.user.weeklyGoal);
    localStorage.setItem('fit_username', state.user.username);
    localStorage.setItem('fit_email', state.user.email);
}

function updateProfileFields() {
    document.getElementById('profile-username').value = state.user.username;
    document.getElementById('profile-email').value = state.user.email;
    document.getElementById('profile-goal').value = state.user.weeklyGoal || '';
}

// 1. НАВІГАЦІЯ
function initNavigation() {
    const navButtons = document.querySelectorAll('.nav-btn');
    const hamburger = document.getElementById('hamburger-btn');
    const navLinks = document.getElementById('nav-links');

    if (hamburger) {
        hamburger.addEventListener('click', () => {
            navLinks.classList.toggle('open');
        });
    }

    navButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const targetId = e.target.getAttribute('data-target');
            switchScreen(targetId);

            navButtons.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            if (navLinks) navLinks.classList.remove('open');
        });
    });

    const btnBack = document.getElementById('btn-back-feed');
    if (btnBack) {
        btnBack.addEventListener('click', () => switchScreen('screen-feed'));
    }

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            activeFilter = e.target.getAttribute('data-filter');
            renderFeed(activeFilter);
        });
    });
}

function switchScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const targetScreen = document.getElementById(screenId);
    if (targetScreen) {
        targetScreen.classList.add('active');
    }

    if (screenId === 'screen-dashboard') {
        renderDashboard();
    } else if (screenId === 'screen-feed') {
        renderFeed(activeFilter);
    }
}

// 2. АВТОРИЗАЦІЯ (ВИПРАВЛЕНО)
function initAuth() {
    const authForm = document.getElementById('auth-form');
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const groupUsername = document.getElementById('group-username');
    const submitBtn = document.getElementById('auth-submit-btn');

    let isRegister = false;

    if (tabLogin && tabRegister) {
        tabLogin.addEventListener('click', (e) => {
            e.preventDefault();
            isRegister = false;
            tabLogin.classList.add('active');
            tabRegister.classList.remove('active');
            groupUsername.style.display = 'none';
            submitBtn.textContent = 'Увійти';
        });

        tabRegister.addEventListener('click', (e) => {
            e.preventDefault();
            isRegister = true;
            tabRegister.classList.add('active');
            tabLogin.classList.remove('active');
            groupUsername.style.display = 'flex';
            submitBtn.textContent = 'Зареєструватися';
        });
    }

    if (authForm) {
        authForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const emailInput = document.getElementById('auth-email').value.trim();
            const passwordInput = document.getElementById('auth-password').value.trim();
            const usernameInput = document.getElementById('auth-username').value.trim();

            if (!emailInput) {
                alert('Будь ласка, введіть свій Email!');
                return;
            }

            if (passwordInput.length < 6) {
                alert('Пароль має містити щонайменше 6 символів!');
                return;
            }

            if (isRegister && usernameInput) {
                state.user.username = usernameInput;
            } else if (!state.user.username) {
                state.user.username = emailInput.split('@')[0];
            }

            state.user.email = emailInput;
            state.isLoggedIn = true;
            saveToLocalStorage();

            document.getElementById('navbar').style.display = 'flex';
            updateProfileFields();
            switchScreen('screen-dashboard');
        });
    }

    const btnLogout = document.getElementById('btn-logout');
    if (btnLogout) {
        btnLogout.addEventListener('click', () => {
            state.isLoggedIn = false;
            saveToLocalStorage();
            document.getElementById('navbar').style.display = 'none';
            switchScreen('screen-auth');
        });
    }
}

// 3. ДАШБОРД
function renderDashboard() {
    const totalDist = state.activities.reduce((acc, a) => acc + a.distance, 0);
    const totalTimeMin = state.activities.reduce((acc, a) => acc + a.duration, 0);
    const totalElev = state.activities.reduce((acc, a) => acc + a.elevation, 0);

    document.getElementById('dash-distance').innerHTML = `${totalDist.toFixed(1)} <small>км</small>`;
    document.getElementById('dash-time').textContent = `${Math.floor(totalTimeMin / 60)}г ${totalTimeMin % 60}хв`;
    document.getElementById('dash-count').textContent = state.activities.length;
    document.getElementById('dash-elevation').innerHTML = `${totalElev} <small>м</small>`;

    const goal = state.user.weeklyGoal;
    const percent = goal > 0 ? Math.min(Math.round((totalDist / goal) * 100), 100) : 0;
    document.getElementById('goal-text').textContent = `${totalDist.toFixed(1)} / ${goal} км`;
    document.getElementById('goal-percent').textContent = `${percent}%`;
    document.getElementById('goal-progress').style.width = `${percent}%`;

    const recentContainer = document.getElementById('recent-activities');
    if (state.activities.length === 0) {
        recentContainer.innerHTML = `<p style="color: #64748b; font-size: 0.9rem; padding: 12px 0;">Поки немає зафіксованих тренувань.</p>`;
    } else {
        recentContainer.innerHTML = state.activities.slice(0, 3).map(a => `
            <div class="activity-item">
                <div>
                    <strong>${a.title}</strong><br>
                    <small style="color: #64748b;">${a.date} • ${a.type === 'running' ? '🏃‍♂️ Біг' : '🚴‍♂️ Вело'}</small>
                </div>
                <div><strong>${a.distance} км</strong></div>
            </div>
        `).join('');
    }

    renderWeeklyChart();
}

function renderWeeklyChart() {
    const canvas = document.getElementById('weeklyChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (weeklyChartInstance) weeklyChartInstance.destroy();

    const daysData = [0, 0, 0, 0, 0, 0, 0];
    state.activities.forEach(a => {
        if (a.date) {
            const dayIndex = new Date(a.date).getDay();
            const adjustedIndex = dayIndex === 0 ? 6 : dayIndex - 1;
            if (adjustedIndex >= 0 && adjustedIndex < 7) {
                daysData[adjustedIndex] += a.distance;
            }
        }
    });

    weeklyChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'],
            datasets: [{
                label: 'Кілометри',
                data: daysData,
                backgroundColor: '#2563eb',
                borderRadius: 6
            }]
        },
        options: { responsive: true, plugins: { legend: { display: false } } }
    });
}

// 4. СТРІЧКА ТРЕНУВАНЬ
function renderFeed(filter) {
    const feedContainer = document.getElementById('feed-list');
    if (!feedContainer) return;

    const filtered = filter === 'all' ? state.activities : state.activities.filter(a => a.type === filter);

    if (filtered.length === 0) {
        feedContainer.innerHTML = `
            <div class="card" style="text-align: center; color: #64748b; padding: 2rem;">
                <p>Список тренувань порожній.</p>
            </div>`;
        return;
    }

    feedContainer.innerHTML = filtered.map(a => `
        <div class="card" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
            <div>
                <span class="badge">${a.type === 'running' ? '🏃‍♂️ Біг' : '🚴‍♂️ Велоспорт'}</span>
                <h3 style="margin: 8px 0 4px 0;">${a.title}</h3>
                <p style="color: #64748b; font-size: 0.9rem;">${a.date} • ${a.duration} хв • Набір висоти: ${a.elevation} м</p>
            </div>
            <div style="text-align: right;">
                <div style="font-size: 1.4rem; font-weight: 700;">${a.distance} км</div>
                <div style="display: flex; gap: 6px; justify-content: flex-end; margin-top: 6px;">
                    <button class="btn btn-secondary" style="padding: 4px 10px; font-size: 0.85rem;" onclick="viewDetails(${a.id})">Деталі</button>
                    <button class="btn-danger-sm" onclick="deleteActivity(${a.id})">Видалити</button>
                </div>
            </div>
        </div>
    `).join('');
}

window.deleteActivity = function(id) {
    if (confirm('Ви впевнені, що хочете видалити це тренування?')) {
        state.activities = state.activities.filter(a => a.id !== id);
        saveToLocalStorage();
        renderFeed(activeFilter);
        renderDashboard();
    }
};

// 5. ДЕТАЛІ ТРЕНУВАННЯ
window.viewDetails = function(id) {
    const act = state.activities.find(a => a.id === id);
    if (!act) return;

    document.getElementById('detail-title').textContent = act.title;
    document.getElementById('detail-type').textContent = act.type === 'running' ? 'Біг' : 'Велоспорт';
    document.getElementById('detail-distance').textContent = `${act.distance} км`;
    document.getElementById('detail-duration').textContent = `${act.duration} хв`;
    document.getElementById('detail-pace').textContent = act.type === 'running' ? `${(act.duration / act.distance).toFixed(2)} хв/км` : `${(act.distance / (act.duration / 60)).toFixed(1)} км/год`;
    document.getElementById('detail-elevation').textContent = `${act.elevation} м`;

    switchScreen('screen-details');

    setTimeout(() => {
        if (map) map.remove();

        const route = act.coordinates && act.coordinates.length > 0 ? act.coordinates : [
            [49.8397, 24.0297], [49.8450, 24.0350], [49.8500, 24.0400]
        ];

        map = L.map('map').setView(route[0], 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);

        const polyline = L.polyline(route, { color: '#2563eb', weight: 5 }).addTo(map);
        L.marker(route[0]).addTo(map).bindPopup('Старт');
        L.marker(route[route.length - 1]).addTo(map).bindPopup('Фініш');
        map.fitBounds(polyline.getBounds());
    }, 200);
};

// 6. РОЗРАХУНОК МАРШРУТУ МІЖ МІСТАМИ
function initRouteCalculator() {
    const btnCalc = document.getElementById('btn-calc-route');
    const resultBox = document.getElementById('route-result');
    const btnSave = document.getElementById('btn-save-route');
    const formRoute = document.getElementById('form-route-add');

    if (!btnCalc) return;

    btnCalc.addEventListener('click', async () => {
        const from = document.getElementById('route-from').value.trim();
        const to = document.getElementById('route-to').value.trim();

        if (!from || !to) {
            alert('Будь ласка, вкажіть населені пункти "Звідки" та "Куди"!');
            return;
        }

        btnCalc.textContent = '⏳ Пошук та розрахунок...';
        btnCalc.disabled = true;

        try {
            const coordFrom = await geocodeCity(from);
            const coordTo = await geocodeCity(to);

            if (!coordFrom || !coordTo) {
                alert('Не вдалося знайти один із населених пунктів. Перевірте назви.');
                btnCalc.textContent = '🔍 Розрахувати маршрут';
                btnCalc.disabled = false;
                return;
            }

            const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${coordFrom.lon},${coordFrom.lat};${coordTo.lon},${coordTo.lat}?overview=full&geometries=geojson`;
            const routeRes = await fetch(osrmUrl);
            const routeData = await routeRes.json();

            if (!routeData.routes || routeData.routes.length === 0) {
                alert('Не вдалося прокласти маршрут між цими точками.');
                btnCalc.textContent = '🔍 Розрахувати маршрут';
                btnCalc.disabled = false;
                return;
            }

            const distanceKm = parseFloat((routeData.routes[0].distance / 1000).toFixed(2));
            const routeCoords = routeData.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
            const estimatedElevation = Math.round(distanceKm * 10);

            currentCalculatedRoute = {
                title: `${from} → ${to}`,
                distance: distanceKm,
                elevation: estimatedElevation,
                coordinates: routeCoords
            };

            resultBox.style.display = 'block';
            resultBox.innerHTML = `
                📌 <strong>Знайдено маршрут:</strong> ${from} — ${to}<br>
                📏 <strong>Вирахована дистанція:</strong> ${distanceKm} км<br>
                ⛰️ <strong>Орієнтовний набір висоти:</strong> ${estimatedElevation} м
            `;

            btnSave.style.display = 'block';

        } catch (err) {
            alert('Помилка з\'єднання під час розрахунку маршруту.');
        } finally {
            btnCalc.textContent = '🔍 Розрахувати маршрут';
            btnCalc.disabled = false;
        }
    });

    if (formRoute) {
        formRoute.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!currentCalculatedRoute) return;

            const newAct = {
                id: Date.now(),
                title: currentCalculatedRoute.title,
                type: document.getElementById('route-type').value,
                distance: currentCalculatedRoute.distance,
                duration: parseInt(document.getElementById('route-duration').value) || 30,
                elevation: currentCalculatedRoute.elevation,
                date: document.getElementById('route-date').value || new Date().toISOString().split('T')[0],
                coordinates: currentCalculatedRoute.coordinates
            };

            state.activities.unshift(newAct);
            saveToLocalStorage();

            alert('Маршрут успішно збережено!');
            currentCalculatedRoute = null;
            resultBox.style.display = 'none';
            btnSave.style.display = 'none';
            document.getElementById('route-from').value = '';
            document.getElementById('route-to').value = '';

            switchScreen('screen-feed');
        });
    }

    async function geocodeCity(cityName) {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(cityName)}`;
        const res = await fetch(url);
        const data = await res.json();
        if (data && data.length > 0) {
            return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) };
        }
        return null;
    }
}

// 7. GPX ТА РУЧНІ ФОРМИ
function initGPXUpload() {
    const tabManual = document.getElementById('add-tab-manual');
    const tabRoute = document.getElementById('add-tab-route');
    const tabGPX = document.getElementById('add-tab-gpx');
    const formManual = document.getElementById('form-manual-add');
    const formRoute = document.getElementById('form-route-add');
    const formGPX = document.getElementById('form-gpx-add');

    if (tabManual && tabRoute && tabGPX) {
        tabManual.addEventListener('click', () => {
            tabManual.classList.add('active');
            tabRoute.classList.remove('active');
            tabGPX.classList.remove('active');
            formManual.style.display = 'block';
            formRoute.style.display = 'none';
            formGPX.style.display = 'none';
        });

        tabRoute.addEventListener('click', () => {
            tabRoute.classList.add('active');
            tabManual.classList.remove('active');
            tabGPX.classList.remove('active');
            formRoute.style.display = 'block';
            formManual.style.display = 'none';
            formGPX.style.display = 'none';
        });

        tabGPX.addEventListener('click', () => {
            tabGPX.classList.add('active');
            tabManual.classList.remove('active');
            tabRoute.classList.remove('active');
            formGPX.style.display = 'block';
            formManual.style.display = 'none';
            formRoute.style.display = 'none';
        });
    }
}

function initForms() {
    const formManual = document.getElementById('form-manual-add');
    if (formManual) {
        formManual.addEventListener('submit', (e) => {
            e.preventDefault();
            const dist = parseFloat(document.getElementById('manual-distance').value);
            const dur = parseInt(document.getElementById('manual-duration').value);

            if (dist <= 0 || dur <= 0) {
                alert('Дистанція та тривалість мають бути більше за 0!');
                return;
            }

            const newAct = {
                id: Date.now(),
                title: document.getElementById('manual-title').value,
                type: document.getElementById('manual-type').value,
                distance: dist,
                duration: dur,
                elevation: parseInt(document.getElementById('manual-elevation').value) || 0,
                date: document.getElementById('manual-date').value
            };

            state.activities.unshift(newAct);
            saveToLocalStorage();

            document.getElementById('manual-title').value = '';
            document.getElementById('manual-distance').value = '';
            document.getElementById('manual-duration').value = '';
            document.getElementById('manual-elevation').value = '';

            switchScreen('screen-feed');
        });
    }

    const btnSaveProfile = document.getElementById('btn-save-profile');
    if (btnSaveProfile) {
        btnSaveProfile.addEventListener('click', () => {
            const username = document.getElementById('profile-username').value;
            const goalVal = parseFloat(document.getElementById('profile-goal').value);

            if (goalVal >= 0) {
                state.user.username = username;
                state.user.weeklyGoal = goalVal;
                saveToLocalStorage();
                alert('Зміни успішно збережено!');
                renderDashboard();
            }
        });
    }
}