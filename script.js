// ==================== IMPORTS ====================
import { auth, db } from './firebase.js';

import { 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged,
    updateProfile 
} from 'https://www.gstatic.com/firebasejs/12.12.0/firebase-auth.js';

import { 
    collection, 
    doc, 
    setDoc, 
    getDoc, 
    getDocs, 
    updateDoc, 
    deleteDoc, 
    query, 
    orderBy,
    serverTimestamp,
    Timestamp 
} from 'https://www.gstatic.com/firebasejs/12.12.0/firebase-firestore.js';
// ================================================

// Global Application State
const app = {
    user: null,
    currentView: 'dashboard',
    tasks: [],
    todayProgress: {},
    chartInstance: null,
    chartPeriod: 'week',
    categories: ['Study', 'Work', 'Exercise', 'Personal', 'Other'],
    streak: 0,
    
    // Initialize Application
    init() {
        this.setupEventListeners();
        this.setupAuthListener();
        this.loadTheme();
        lucide.createIcons();
        
        // Update date display
        document.getElementById('current-date').textContent = new Date().toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
    },

    // Theme Management
    loadTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.classList.toggle('dark', savedTheme === 'dark');
    },

    toggleTheme() {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
        lucide.createIcons();
    },

    // Authentication Setup
    setupAuthListener() {
        onAuthStateChanged(auth, (user) => {
            if (user) {
                this.user = user;
                this.showApp();
                this.loadUserData();
            } else {
                this.user = null;
                this.showAuth();
            }
        });
    },

    setupEventListeners() {
        // Auth Forms
        document.getElementById('btn-login').addEventListener('click', () => this.handleLogin());
        document.getElementById('btn-signup').addEventListener('click', () => this.handleSignup());
        document.getElementById('btn-logout').addEventListener('click', () => this.handleLogout());
        document.getElementById('show-signup').addEventListener('click', () => this.toggleAuthForm('signup'));
        document.getElementById('show-login').addEventListener('click', () => this.toggleAuthForm('login'));
        
        // Theme
        document.getElementById('theme-toggle').addEventListener('click', () => this.toggleTheme());
        
        // Task Form
        document.getElementById('task-form').addEventListener('submit', (e) => this.handleTaskSubmit(e));
        
        // Enter key on auth inputs
        document.getElementById('login-password').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleLogin();
        });
        document.getElementById('signup-password').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleSignup();
        });
    },

    // Auth Handlers
    async handleLogin() {
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        
        if (!email || !password) {
            this.showAuthError('Please fill in all fields');
            return;
        }

        try {
            this.showLoading(true);
            await signInWithEmailAndPassword(auth, email, password);
        } catch (error) {
            this.showAuthError(this.getAuthErrorMessage(error.code));
        } finally {
            this.showLoading(false);
        }
    },

    async handleSignup() {
        const name = document.getElementById('signup-name').value;
        const email = document.getElementById('signup-email').value;
        const password = document.getElementById('signup-password').value;
        
        if (!name || !email || !password) {
            this.showAuthError('Please fill in all fields');
            return;
        }

        if (password.length < 6) {
            this.showAuthError('Password must be at least 6 characters');
            return;
        }

        try {
            this.showLoading(true);
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            await updateProfile(userCredential.user, { displayName: name });
            
            // Initialize user document
            await setDoc(doc(db, 'users', userCredential.user.uid), {
                name: name,
                email: email,
                createdAt: serverTimestamp(),
                streak: 0,
                lastActiveDate: null
            });
        } catch (error) {
            this.showAuthError(this.getAuthErrorMessage(error.code));
        } finally {
            this.showLoading(false);
        }
    },

    async handleLogout() {
        try {
            await signOut(auth);
            this.tasks = [];
            this.todayProgress = {};
            if (this.chartInstance) {
                this.chartInstance.destroy();
            }
        } catch (error) {
            console.error('Logout error:', error);
        }
    },

    getAuthErrorMessage(code) {
        const messages = {
            'auth/user-not-found': 'No account found with this email',
            'auth/wrong-password': 'Incorrect password',
            'auth/email-already-in-use': 'An account already exists with this email',
            'auth/invalid-email': 'Invalid email address',
            'auth/weak-password': 'Password should be at least 6 characters',
            'auth/invalid-credential': 'Invalid email or password'
        };
        return messages[code] || 'Authentication failed. Please try again.';
    },

    showAuthError(message) {
        const errorDiv = document.getElementById('auth-error');
        errorDiv.textContent = message;
        errorDiv.classList.remove('hidden');
        setTimeout(() => errorDiv.classList.add('hidden'), 5000);
    },

    toggleAuthForm(type) {
        document.getElementById('login-form').classList.toggle('hidden', type !== 'login');
        document.getElementById('signup-form').classList.toggle('hidden', type !== 'signup');
        document.getElementById('auth-error').classList.add('hidden');
    },

    showAuth() {
        document.getElementById('auth-container').classList.remove('hidden');
        document.getElementById('app-container').classList.add('hidden');
    },

    showApp() {
        document.getElementById('auth-container').classList.add('hidden');
        document.getElementById('app-container').classList.remove('hidden');
        document.getElementById('user-name').textContent = this.user.displayName || this.user.email;
        lucide.createIcons();
    },

    // Data Loading
    async loadUserData() {
        await this.loadTasks();
        await this.loadTodayProgress();
        await this.calculateStreak();
        this.updateDashboard();
        this.renderRoutineList();
        this.updateMotivationCard();
    },

            async loadTasks() {
            try {
                // Sahi tarika - string path use karo
                const tasksRef = collection(db, `users/${this.user.uid}/tasks`);
                
                const q = query(tasksRef, orderBy('time', 'asc'));
                const snapshot = await getDocs(q);
                
                this.tasks = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
            } catch (error) {
                console.error('Error loading tasks:', error);
            }
        },

          async loadTodayProgress() {
    const today = this.getTodayString();
    try {
        // Sahi tarika
        const progressRef = doc(db, `users/${this.user.uid}/dailyProgress/${today}`);
        const docSnap = await getDoc(progressRef);
        
        if (docSnap.exists()) {
            this.todayProgress = docSnap.data();
        } else {
            this.todayProgress = {
                date: today,
                completions: {},
                completionRate: 0,
                timestamp: serverTimestamp()
            };
            await setDoc(progressRef, this.todayProgress);
        }
    } catch (error) {
        console.error('Error loading progress:', error);
    }
},

    // Task Management
    async handleTaskSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('task-id').value;
        const title = document.getElementById('task-title').value;
        const time = document.getElementById('task-time').value;
        const category = document.getElementById('task-category').value;

        const taskData = {
            title,
            time,
            category,
            updatedAt: serverTimestamp()
        };

        try {
            this.showLoading(true);
            if (id) {
                // Update existing
                await updateDoc(doc(db, 'users', this.user.uid, 'tasks', id), taskData);
            } else {
                // Create new
                taskData.createdAt = serverTimestamp();
                await setDoc(doc(collection(db, 'users', this.user.uid, 'tasks')), taskData);
            }
            
            this.closeTaskModal();
            await this.loadTasks();
            this.updateDashboard();
            this.renderRoutineList();
        } catch (error) {
            console.error('Error saving task:', error);
            alert('Failed to save task. Please try again.');
        } finally {
            this.showLoading(false);
        }
    },

    async deleteTask(taskId) {
        if (!confirm('Are you sure you want to delete this task?')) return;
        
        try {
            this.showLoading(true);
            await deleteDoc(doc(db, 'users', this.user.uid, 'tasks', taskId));
            
            // Remove from today's progress if exists
            if (this.todayProgress.completions && this.todayProgress.completions[taskId]) {
                delete this.todayProgress.completions[taskId];
                await this.updateTodayProgress();
            }
            
            await this.loadTasks();
            this.updateDashboard();
            this.renderRoutineList();
        } catch (error) {
            console.error('Error deleting task:', error);
        } finally {
            this.showLoading(false);
        }
    },

    async toggleTaskCompletion(taskId, completed) {
        if (!this.todayProgress.completions) {
            this.todayProgress.completions = {};
        }
        
        this.todayProgress.completions[taskId] = completed;
        await this.updateTodayProgress();
        this.updateDashboard();
        this.updateMotivationCard();
    },

    async updateTodayProgress() {
        const today = this.getTodayString();
        const total = this.tasks.length;
        const completed = Object.values(this.todayProgress.completions || {}).filter(v => v).length;
        const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

        this.todayProgress.completionRate = rate;
        this.todayProgress.timestamp = serverTimestamp();

        try {
            await setDoc(doc(db, 'users', this.user.uid, 'dailyProgress', today), this.todayProgress);
            
            // Update streak if completed at least one task
            if (completed > 0) {
                await this.updateStreak();
            }
        } catch (error) {
            console.error('Error updating progress:', error);
        }
    },

    // Dashboard Updates
    updateDashboard() {
        const total = this.tasks.length;
        const completed = Object.values(this.todayProgress.completions || {}).filter(v => v).length;
        const pending = total - completed;
        const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

        // Update stats
        document.getElementById('stat-total').textContent = total;
        document.getElementById('stat-completed').textContent = completed;
        document.getElementById('stat-pending').textContent = pending;
        document.getElementById('progress-text').textContent = `${completed}/${total} tasks`;
        
        // Update progress bar
        document.getElementById('progress-bar').style.width = `${percentage}%`;
        
        // Update circle
        const circle = document.getElementById('progress-circle');
        const circumference = 440;
        const offset = circumference - (percentage / 100) * circumference;
        circle.style.strokeDashoffset = offset;
        document.getElementById('progress-percentage').textContent = `${percentage}%`;
        
        // Color coding based on percentage
        if (percentage >= 80) {
            circle.classList.remove('text-yellow-500', 'text-red-500');
            circle.classList.add('text-green-500');
        } else if (percentage >= 50) {
            circle.classList.remove('text-green-500', 'text-red-500');
            circle.classList.add('text-yellow-500');
        } else {
            circle.classList.remove('text-green-500', 'text-yellow-500');
            circle.classList.add('text-red-500');
        }

        // Progress message
        const messages = [
            { threshold: 0, text: "Let's get started! 🚀" },
            { threshold: 25, text: "Good start! Keep going! 💪" },
            { threshold: 50, text: "Halfway there! Stay focused! 🎯" },
            { threshold: 75, text: "Almost done! Great work! 🔥" },
            { threshold: 100, text: "Amazing! All tasks completed! 🎉" }
        ];
        const message = messages.reverse().find(m => percentage >= m.threshold);
        document.getElementById('progress-message').textContent = message.text;

        // Render today's task list
        this.renderTodayTasks();
    },

    renderTodayTasks() {
        const container = document.getElementById('today-tasks');
        
        if (this.tasks.length === 0) {
            container.innerHTML = `
                <div class="p-8 text-center text-gray-500 dark:text-gray-400">
                    <i data-lucide="clipboard-list" class="w-12 h-12 mx-auto mb-3 opacity-50"></i>
                    <p>No tasks scheduled for today.</p>
                    <button onclick="app.openTaskModal()" class="mt-4 text-primary-600 hover:underline">Add your first routine</button>
                </div>
            `;
            lucide.createIcons();
            return;
        }

        container.innerHTML = this.tasks.map(task => {
            const isCompleted = this.todayProgress.completions?.[task.id] || false;
            const categoryClass = `category-${task.category.toLowerCase()}`;
            
            return `
                <div class="task-item flex items-center gap-4 p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 ${isCompleted ? 'opacity-60' : ''}">
                    <input type="checkbox" 
                           class="custom-checkbox" 
                           ${isCompleted ? 'checked' : ''} 
                           onchange="app.toggleTaskCompletion('${task.id}', this.checked)">
                    <div class="flex-1 ${isCompleted ? 'line-through text-gray-400' : ''}">
                        <p class="font-medium text-gray-900 dark:text-white">${task.title}</p>
                        <div class="flex items-center gap-2 mt-1">
                            <span class="text-xs text-gray-500 dark:text-gray-400 time-badge">
                                <i data-lucide="clock" class="w-3 h-3 inline mr-1"></i>
                                ${this.formatTime(task.time)}
                            </span>
                            <span class="text-xs px-2 py-0.5 rounded-full ${categoryClass}">${task.category}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        lucide.createIcons();
    },

    renderRoutineList() {
        const container = document.getElementById('routine-list');
        
        if (this.tasks.length === 0) {
            container.innerHTML = `
                <div class="p-8 text-center text-gray-500 dark:text-gray-400">
                    No routines created yet.
                </div>
            `;
            return;
        }

        container.innerHTML = this.tasks.map(task => {
            const categoryClass = `category-${task.category.toLowerCase()}`;
            return `
                <div class="flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <div class="flex items-center gap-4">
                        <div class="bg-gray-100 dark:bg-gray-700 p-2 rounded-lg">
                            <i data-lucide="clock" class="w-4 h-4 text-gray-500"></i>
                        </div>
                        <div>
                            <p class="font-medium text-gray-900 dark:text-white">${task.title}</p>
                            <div class="flex items-center gap-2 mt-1">
                                <span class="text-sm text-gray-500 dark:text-gray-400">${this.formatTime(task.time)}</span>
                                <span class="text-xs px-2 py-0.5 rounded-full ${categoryClass}">${task.category}</span>
                            </div>
                        </div>
                    </div>
                    <div class="flex gap-2">
                        <button onclick="app.editTask('${task.id}')" class="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors">
                            <i data-lucide="edit-2" class="w-4 h-4"></i>
                        </button>
                        <button onclick="app.deleteTask('${task.id}')" class="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors">
                            <i data-lucide="trash-2" class="w-4 h-4"></i>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
        
        lucide.createIcons();
    },

    // Analytics & Charts
    async loadAnalyticsData() {
        const periods = {
            week: 7,
            month: 30,
            year: 365
        };
        const days = periods[this.chartPeriod];
        const data = [];
        const labels = [];

        // Generate date range
        for (let i = days - 1; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            
            try {
                const docSnap = await getDoc(doc(db, 'users', this.user.uid, 'dailyProgress', dateStr));
                if (docSnap.exists()) {
                    data.push(docSnap.data().completionRate || 0);
                } else {
                    data.push(0);
                }
            } catch (error) {
                data.push(0);
            }
            
            if (this.chartPeriod === 'year') {
                if (i % 30 === 0) labels.push(date.toLocaleDateString('en-US', { month: 'short' }));
            } else if (this.chartPeriod === 'month') {
                if (i % 5 === 0) labels.push(date.getDate());
            } else {
                labels.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
            }
        }

        this.renderChart(data, labels);
        this.updateAnalyticsStats(data);
    },

    renderChart(data, labels) {
        const ctx = document.getElementById('analytics-chart').getContext('2d');
        
        if (this.chartInstance) {
            this.chartInstance.destroy();
        }

        // Determine color based on average
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        const color = avg >= 80 ? '#10b981' : avg >= 50 ? '#f59e0b' : '#ef4444';
        const gradient = ctx.createLinearGradient(0, 0, 0, 400);
        gradient.addColorStop(0, color + '40');
        gradient.addColorStop(1, color + '00');

        this.chartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Completion Rate (%)',
                    data: data,
                    borderColor: color,
                    backgroundColor: gradient,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 4,
                    pointBackgroundColor: color,
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0,0,0,0.8)',
                        padding: 12,
                        cornerRadius: 8,
                        callbacks: {
                            label: (context) => `Completion: ${context.parsed.y}%`
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        grid: {
                            color: 'rgba(0,0,0,0.05)'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                },
                animation: {
                    duration: 1000,
                    easing: 'easeOutQuart'
                }
            }
        });
    },

    updateAnalyticsStats(data) {
        const validData = data.filter(d => d > 0);
        const avg = validData.length > 0 ? Math.round(validData.reduce((a, b) => a + b, 0) / validData.length) : 0;
        const max = validData.length > 0 ? Math.max(...validData) : 0;
        const total = validData.reduce((a, b) => a + b, 0);
        
        document.getElementById('avg-completion').textContent = `${avg}%`;
        document.getElementById('best-day').textContent = max > 0 ? `${max}%` : '-';
        document.getElementById('total-done').textContent = total;
        document.getElementById('analytics-streak').textContent = this.streak;
    },

    setChartPeriod(period) {
        this.chartPeriod = period;
        ['week', 'month', 'year'].forEach(p => {
            const btn = document.getElementById(`period-${p}`);
            if (p === period) {
                btn.classList.remove('text-gray-600', 'dark:text-gray-400', 'hover:bg-gray-50', 'dark:hover:bg-gray-700');
                btn.classList.add('bg-primary-100', 'dark:bg-primary-900/50', 'text-primary-700', 'dark:text-primary-300');
            } else {
                btn.classList.add('text-gray-600', 'dark:text-gray-400', 'hover:bg-gray-50', 'dark:hover:bg-gray-700');
                btn.classList.remove('bg-primary-100', 'dark:bg-primary-900/50', 'text-primary-700', 'dark:text-primary-300');
            }
        });
        
        if (this.currentView === 'analytics') {
            this.loadAnalyticsData();
        }
    },

    // Streak Logic
   async calculateStreak() {
    try {
        const userRef = doc(db, `users/${this.user.uid}`);
        const userDoc = await getDoc(userRef);
        const userData = userDoc.data() || {};
        
        this.streak = userData.streak || 0;
        document.getElementById('streak-count').textContent = `${this.streak} day streak`;
    } catch (error) {
        console.error('Error loading streak:', error);
    }
},

    async updateStreak() {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        try {
            const userRef = doc(db, 'users', this.user.uid);
            const userDoc = await getDoc(userRef);
            const userData = userDoc.data() || {};
            
            let currentStreak = userData.streak || 0;
            let lastActive = userData.lastActiveDate?.toDate() || null;
            
            if (lastActive) {
                const lastDate = new Date(lastActive);
                lastDate.setHours(0, 0, 0, 0);
                
                const diffTime = today - lastDate;
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                
                if (diffDays === 1) {
                    // Consecutive day
                    currentStreak++;
                } else if (diffDays > 1) {
                    // Streak broken
                    currentStreak = 1;
                }
                // If diffDays === 0, same day, don't update
            } else {
                currentStreak = 1;
            }
            
            await updateDoc(userRef, {
                streak: currentStreak,
                lastActiveDate: Timestamp.fromDate(today)
            });
            
            this.streak = currentStreak;
            document.getElementById('streak-count').textContent = `${currentStreak} day streak`;
        } catch (error) {
            console.error('Error updating streak:', error);
        }
    },

    // Motivation Card
    updateMotivationCard() {
        const card = document.getElementById('motivation-card');
        const text = document.getElementById('motivation-text');
        const percentage = this.todayProgress.completionRate || 0;
        
        card.className = 'mt-6 rounded-xl p-6 text-white shadow-lg hidden lg:block transition-all duration-500';
        
        if (percentage >= 80) {
            card.classList.add('motivation-high');
            text.textContent = "Outstanding! You're crushing your goals today! 🌟";
        } else if (percentage >= 50) {
            card.classList.add('motivation-medium');
            text.textContent = "Good progress! Keep pushing forward! 💪";
        } else if (percentage > 0) {
            card.classList.add('motivation-low');
            text.textContent = "Let's pick up the pace! You've got this! ⚡";
        } else {
            card.classList.add('bg-gradient-to-br', 'from-primary-500', 'to-primary-700');
            text.textContent = "Start your day with intention. Every small step counts! 🚀";
        }
    },

    // UI Helpers
    switchView(view) {
        this.currentView = view;
        
        // Update navigation styling
        ['dashboard', 'routine', 'analytics'].forEach(v => {
            const btn = document.getElementById(`nav-${v}`);
            if (v === view) {
                btn.classList.remove('text-gray-600', 'dark:text-gray-400', 'hover:bg-gray-50', 'dark:hover:bg-gray-700/50');
                btn.classList.add('bg-primary-50', 'dark:bg-primary-900/30', 'text-primary-700', 'dark:text-primary-400');
            } else {
                btn.classList.add('text-gray-600', 'dark:text-gray-400', 'hover:bg-gray-50', 'dark:hover:bg-gray-700/50');
                btn.classList.remove('bg-primary-50', 'dark:bg-primary-900/30', 'text-primary-700', 'dark:text-primary-400');
            }
        });
        
        // Show/hide views
        document.getElementById('view-dashboard').classList.toggle('hidden', view !== 'dashboard');
        document.getElementById('view-routine').classList.toggle('hidden', view !== 'routine');
        document.getElementById('view-analytics').classList.toggle('hidden', view !== 'analytics');
        
        if (view === 'analytics') {
            this.loadAnalyticsData();
        }
        
        lucide.createIcons();
    },

    openTaskModal(taskId = null) {
        const modal = document.getElementById('task-modal');
        const title = document.getElementById('modal-title');
        const form = document.getElementById('task-form');
        
        if (taskId) {
            const task = this.tasks.find(t => t.id === taskId);
            if (task) {
                title.textContent = 'Edit Task';
                document.getElementById('task-id').value = taskId;
                document.getElementById('task-title').value = task.title;
                document.getElementById('task-time').value = task.time;
                document.getElementById('task-category').value = task.category;
            }
        } else {
            title.textContent = 'Add New Task';
            form.reset();
            document.getElementById('task-id').value = '';
        }
        
        modal.classList.remove('hidden');
        document.getElementById('task-title').focus();
    },

    closeTaskModal() {
        document.getElementById('task-modal').classList.add('hidden');
    },

    editTask(taskId) {
        this.openTaskModal(taskId);
    },

    showLoading(show) {
        document.getElementById('loading-overlay').classList.toggle('hidden', !show);
    },

    getTodayString() {
        return new Date().toISOString().split('T')[0];
    },

    formatTime(timeStr) {
        const [hours, minutes] = timeStr.split(':');
        const date = new Date();
        date.setHours(parseInt(hours), parseInt(minutes));
        return date.toLocaleTimeString('en-US', { 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
        });
    }
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = app;
    app.init();
});