// Global variables
let reminders = [];
let groups = [];
let sentLogs = [];
let currentPage = 'dashboard';
let isEditMode = false;
let currentCalendarDate = new Date();
let selectedCalendarDate = null;

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    setupEventListeners();
    loadInitialData();
});

function initializeApp() {
    // Set default datetime for forms
    const now = new Date();
    const pakistanTime = new Date(now.toLocaleString("en-US", {timeZone: "Asia/Karachi"}));
    const defaultTime = new Date(pakistanTime.getTime() + 60 * 60 * 1000); // 1 hour from now
    
    const datetimeString = defaultTime.toISOString().slice(0, 16);
    document.getElementById('quickDateTime').value = datetimeString;
    document.getElementById('reminderDateTime').value = datetimeString;
}

function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const page = this.getAttribute('data-page');
            showPage(page);
        });
    });

    // Forms
    document.getElementById('quickReminderForm').addEventListener('submit', handleQuickReminderSubmit);
    document.getElementById('reminderForm').addEventListener('submit', handleReminderSubmit);

    // Modal close on background click
    document.getElementById('reminderModal').addEventListener('click', function(e) {
        if (e.target === this) {
            closeReminderModal();
        }
    });
}

function showPage(page) {
    // Update navigation
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    document.querySelector(`[data-page="${page}"]`).classList.add('active');

    // Update page content
    document.querySelectorAll('.page').forEach(p => {
        p.classList.remove('active');
    });
    document.getElementById(page).classList.add('active');

    currentPage = page;

    // Load page-specific data
    switch(page) {
        case 'dashboard':
            loadDashboardData();
            break;
        case 'reminders':
            loadReminders();
            break;
        case 'calendar':
            loadCalendar();
            break;
        case 'sent-logs':
            loadSentLogs();
            break;
        case 'settings':
            loadSettings();
            break;
    }
}

async function loadInitialData() {
    try {
        await Promise.all([
            loadStatus(),
            loadGroups(),
            loadDashboardData()
        ]);
    } catch (error) {
        console.error('Error loading initial data:', error);
        showAlert('Error loading data. Please refresh the page.', 'error');
    }
}

async function loadStatus() {
    try {
        const response = await fetch('/api/status');
        const data = await response.json();
        
        updateConnectionStatus(data.whatsappReady);
        updateStats(data);
    } catch (error) {
        console.error('Error loading status:', error);
        updateConnectionStatus(false);
    }
}

function updateConnectionStatus(isConnected) {
    const statusDot = document.getElementById('connectionStatus');
    const statusText = document.getElementById('connectionText');
    
    if (isConnected) {
        statusDot.className = 'status-dot connected';
        statusText.textContent = 'WhatsApp Connected';
    } else {
        statusDot.className = 'status-dot disconnected';
        statusText.textContent = 'WhatsApp Disconnected';
    }
}

function updateStats(data) {
    const statsInfo = document.getElementById('statsInfo');
    statsInfo.innerHTML = `
        <small>Reminders: ${data.totalReminders || 0} | Pending: ${data.pendingReminders || 0}</small>
    `;
}

async function loadGroups() {
    try {
        const response = await fetch('/api/groups');
        const data = await response.json();
        
        if (data.success) {
            groups = data.groups;
            updateGroupSelects();
        }
    } catch (error) {
        console.error('Error loading groups:', error);
    }
}

function updateGroupSelects() {
    const selects = ['quickGroup', 'reminderGroup'];
    
    selects.forEach(selectId => {
        const select = document.getElementById(selectId);
        select.innerHTML = '<option value="">Select a group...</option>';
        
        groups.forEach(group => {
            const option = document.createElement('option');
            option.value = group.id;
            option.textContent = `${group.name} (${group.participantCount} members)`;
            select.appendChild(option);
        });
    });
}

async function loadDashboardData() {
    if (currentPage !== 'dashboard') return;
    
    try {
        await Promise.all([
            loadReminders(true), // Load for dashboard
            loadStatus()
        ]);
        
        updateDashboardStats();
        updateUpcomingReminders();
    } catch (error) {
        console.error('Error loading dashboard data:', error);
    }
}

function updateDashboardStats() {
    const statsContainer = document.getElementById('dashboardStats');
    const pendingCount = reminders.filter(r => r.status === 'pending').length;
    const sentCount = reminders.filter(r => r.status === 'sent').length;
    const failedCount = reminders.filter(r => r.status === 'failed').length;
    
    statsContainer.innerHTML = `
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px;">
            <div style="text-align: center; padding: 20px; background: #fff3cd; border-radius: 10px;">
                <div style="font-size: 2rem; font-weight: bold; color: #856404;">${pendingCount}</div>
                <div style="color: #856404;">Pending</div>
            </div>
            <div style="text-align: center; padding: 20px; background: #d1edff; border-radius: 10px;">
                <div style="font-size: 2rem; font-weight: bold; color: #0c5460;">${sentCount}</div>
                <div style="color: #0c5460;">Sent</div>
            </div>
            <div style="text-align: center; padding: 20px; background: #f8d7da; border-radius: 10px;">
                <div style="font-size: 2rem; font-weight: bold; color: #721c24;">${failedCount}</div>
                <div style="color: #721c24;">Failed</div>
            </div>
        </div>
    `;
}

function updateUpcomingReminders() {
    const container = document.getElementById('upcomingReminders');
    const upcoming = reminders
        .filter(r => r.status === 'pending')
        .sort((a, b) => new Date(a.scheduledTime) - new Date(b.scheduledTime))
        .slice(0, 3);
    
    if (upcoming.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No upcoming reminders</p></div>';
        return;
    }
    
    container.innerHTML = upcoming.map(reminder => `
        <div class="reminder-card">
            <div class="reminder-header">
                <div class="reminder-title">${reminder.title}</div>
                <div class="reminder-status status-${reminder.status}">${reminder.status}</div>
            </div>
            <div class="reminder-details">
                <div class="reminder-detail">
                    <i class="fas fa-clock"></i>
                    ${formatDateTime(reminder.scheduledTime)}
                </div>
                <div class="reminder-detail">
                    <i class="fas fa-users"></i>
                    ${reminder.groupName}
                </div>
            </div>
            <div class="reminder-message">${reminder.message}</div>
        </div>
    `).join('');
}

async function loadReminders(forDashboard = false) {
    if (!forDashboard && currentPage !== 'reminders') return;
    
    try {
        const response = await fetch('/api/reminders');
        const data = await response.json();
        
        if (data.success) {
            reminders = data.reminders;
            if (!forDashboard) {
                displayReminders();
            }
        }
    } catch (error) {
        console.error('Error loading reminders:', error);
        if (!forDashboard) {
            document.getElementById('remindersContainer').innerHTML = 
                '<div class="alert alert-error">Error loading reminders</div>';
        }
    }
}

function displayReminders(filteredReminders = null) {
    const container = document.getElementById('remindersContainer');
    const displayList = filteredReminders || reminders;
    
    if (displayList.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-bell-slash"></i>
                <h3>No reminders found</h3>
                <p>Create your first reminder to get started</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = `
        <div class="reminder-grid">
            ${displayList.map(reminder => createReminderCard(reminder)).join('')}
        </div>
    `;
}

function createReminderCard(reminder) {
    return `
        <div class="reminder-card">
            <div class="reminder-header">
                <div class="reminder-title">${reminder.title}</div>
                <div class="reminder-status status-${reminder.status}">${reminder.status}</div>
            </div>
            <div class="reminder-details">
                <div class="reminder-detail">
                    <i class="fas fa-clock"></i>
                    ${formatDateTime(reminder.scheduledTime)}
                </div>
                <div class="reminder-detail">
                    <i class="fas fa-users"></i>
                    ${reminder.groupName}
                </div>
                <div class="reminder-detail">
                    <i class="fas fa-repeat"></i>
                    ${reminder.repeatType === 'none' ? 'No repeat' : reminder.repeatType}
                </div>
            </div>
            <div class="reminder-message">${reminder.message}</div>
            <div class="reminder-actions">
                ${reminder.status === 'pending' ? `
                    <button class="btn btn-small btn-warning" onclick="editReminder('${reminder.id}')">
                        <i class="fas fa-edit"></i> Edit
                    </button>
                    <button class="btn btn-small btn-danger" onclick="deleteReminder('${reminder.id}')">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                ` : ''}
            </div>
        </div>
    `;
}

function filterReminders() {
    const filterValue = document.getElementById('filterStatus').value;
    let filtered = reminders;
    
    if (filterValue) {
        filtered = reminders.filter(r => r.status === filterValue);
    }
    
    displayReminders(filtered);
}

async function loadSentLogs() {
    if (currentPage !== 'sent-logs') return;
    
    try {
        const response = await fetch('/api/sent-logs');
        const data = await response.json();
        
        if (data.success) {
            sentLogs = data.logs;
            displaySentLogs();
        }
    } catch (error) {
        console.error('Error loading sent logs:', error);
        document.querySelector('#sentLogsTable tbody').innerHTML = 
            '<tr><td colspan="5" class="alert alert-error">Error loading logs</td></tr>';
    }
}

function displaySentLogs() {
    const tbody = document.querySelector('#sentLogsTable tbody');
    
    if (sentLogs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No sent logs found</td></tr>';
        return;
    }
    
    tbody.innerHTML = sentLogs.map(log => `
        <tr>
            <td>${formatDateTime(log.sentAt)}</td>
            <td>${log.title}</td>
            <td>${log.groupName}</td>
            <td style="max-width: 300px; overflow: hidden; text-overflow: ellipsis;">${log.message}</td>
            <td><span class="reminder-status status-sent">sent</span></td>
        </tr>
    `).join('');
}

async function loadSettings() {
    if (currentPage !== 'settings') return;
    
    displayGroups();
    displayWhatsAppStatus();
}

function displayGroups() {
    const container = document.getElementById('groupsList');
    
    if (groups.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No groups found. Make sure WhatsApp is connected.</p></div>';
        return;
    }
    
    container.innerHTML = groups.map(group => `
        <div class="card">
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <h4>${group.name}</h4>
                    <p style="color: #666; margin-top: 5px;">${group.participantCount} participants</p>
                </div>
                <div style="font-family: monospace; color: #666; font-size: 12px;">
                    ${group.id}
                </div>
            </div>
        </div>
    `).join('');
}

async function displayWhatsAppStatus() {
    const container = document.getElementById('whatsappStatus');
    
    try {
        const response = await fetch('/api/whatsapp/session');
        const data = await response.json();
        
        if (!data.success) {
            throw new Error('Failed to get session status');
        }
        
        const session = data.session;
        
        if (session.isReady) {
            // WhatsApp is connected
            container.innerHTML = `
                <div class="whatsapp-login-container">
                    <div class="login-status connected">
                        <i class="fas fa-check-circle"></i>
                        WhatsApp Connected Successfully
                    </div>
                    <p>✅ Connected and ready to send reminders</p>
                    <p>📱 ${session.groupCount} groups available</p>
                    <div class="whatsapp-actions">
                        <button class="btn btn-danger" onclick="logoutWhatsApp()">
                            <i class="fas fa-sign-out-alt"></i> Logout
                        </button>
                        <button class="btn btn-secondary" onclick="refreshGroups()">
                            <i class="fas fa-refresh"></i> Refresh Groups
                        </button>
                    </div>
                    <small style="color: #666; margin-top: 15px; display: block;">
                        Note: Logging out will preserve all your reminders
                    </small>
                </div>
            `;
        } else if (session.isInitializing) {
            // WhatsApp is initializing
            container.innerHTML = `
                <div class="whatsapp-login-container">
                    <div class="login-status initializing">
                        <i class="fas fa-spinner fa-spin"></i>
                        Initializing WhatsApp Connection...
                    </div>
                    <p>🔄 Please wait while we prepare the QR code</p>
                    <div class="spinner"></div>
                </div>
            `;
            
            // Check for QR code periodically
            setTimeout(() => {
                if (currentPage === 'settings') {
                    displayWhatsAppStatus();
                }
            }, 2000);
        } else {
            // WhatsApp is disconnected
            container.innerHTML = `
                <div class="whatsapp-login-container">
                    <div class="login-status disconnected">
                        <i class="fas fa-exclamation-triangle"></i>
                        WhatsApp Not Connected
                    </div>
                    <p>🔗 Connect your WhatsApp to send reminders</p>
                    <div class="whatsapp-actions">
                        <button class="btn btn-primary" onclick="loginWhatsApp()">
                            <i class="fab fa-whatsapp"></i> Connect WhatsApp
                        </button>
                    </div>
                </div>
            `;
        }
        
        // If there's a QR code available, show it
        if (session.hasQRCode && !session.isReady) {
            showQRCode();
        }
        
    } catch (error) {
        console.error('Error getting WhatsApp status:', error);
        container.innerHTML = `
            <div class="alert alert-error">
                <h4>Error</h4>
                <p>Unable to check WhatsApp status. Please refresh the page.</p>
            </div>
        `;
    }
}

// Modal functions
function openReminderModal(reminderId = null) {
    const modal = document.getElementById('reminderModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('reminderForm');
    
    isEditMode = !!reminderId;
    
    if (isEditMode) {
        const reminder = reminders.find(r => r.id === reminderId);
        if (reminder) {
            modalTitle.textContent = 'Edit Reminder';
            document.getElementById('editReminderId').value = reminder.id;
            document.getElementById('reminderTitle').value = reminder.title;
            document.getElementById('reminderMessage').value = reminder.message;
            document.getElementById('reminderGroup').value = reminder.groupId;
            document.getElementById('reminderDateTime').value = new Date(reminder.scheduledTime).toISOString().slice(0, 16);
            document.getElementById('repeatType').value = reminder.repeatType;
            document.getElementById('saveReminderBtn').innerHTML = '<i class="fas fa-save"></i> Update Reminder';
        }
    } else {
        modalTitle.textContent = 'Create New Reminder';
        form.reset();
        document.getElementById('editReminderId').value = '';
        document.getElementById('saveReminderBtn').innerHTML = '<i class="fas fa-plus"></i> Create Reminder';
        // Set default datetime
        const now = new Date();
        const defaultTime = new Date(now.getTime() + 60 * 60 * 1000);
        document.getElementById('reminderDateTime').value = defaultTime.toISOString().slice(0, 16);
    }
    
    modal.style.display = 'block';
}

function closeReminderModal() {
    document.getElementById('reminderModal').style.display = 'none';
    isEditMode = false;
}

function editReminder(reminderId) {
    openReminderModal(reminderId);
}

async function deleteReminder(reminderId) {
    if (!confirm('Are you sure you want to delete this reminder?')) return;
    
    try {
        const response = await fetch(`/api/reminders/${reminderId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            showAlert('Reminder deleted successfully!', 'success');
            await loadReminders();
            if (currentPage === 'dashboard') {
                loadDashboardData();
            }
        } else {
            const error = await response.json();
            showAlert(error.error || 'Failed to delete reminder', 'error');
        }
    } catch (error) {
        console.error('Error deleting reminder:', error);
        showAlert('Error deleting reminder', 'error');
    }
}

async function refreshGroups() {
    await loadGroups();
    if (currentPage === 'settings') {
        displayGroups();
    }
    showAlert('Groups refreshed!', 'success');
}

// Form handlers
async function handleQuickReminderSubmit(e) {
    e.preventDefault();
    
    const reminderData = {
        title: document.getElementById('quickTitle').value,
        message: document.getElementById('quickMessage').value,
        groupId: document.getElementById('quickGroup').value,
        scheduledTime: document.getElementById('quickDateTime').value,
        repeatType: 'none'
    };
    
    await saveReminder(reminderData);
    document.getElementById('quickReminderForm').reset();
    
    // Reset default time
    const now = new Date();
    const defaultTime = new Date(now.getTime() + 60 * 60 * 1000);
    document.getElementById('quickDateTime').value = defaultTime.toISOString().slice(0, 16);
}

async function handleReminderSubmit(e) {
    e.preventDefault();
    
    const reminderData = {
        title: document.getElementById('reminderTitle').value,
        message: document.getElementById('reminderMessage').value,
        groupId: document.getElementById('reminderGroup').value,
        scheduledTime: document.getElementById('reminderDateTime').value,
        repeatType: document.getElementById('repeatType').value
    };
    
    if (isEditMode) {
        reminderData.id = document.getElementById('editReminderId').value;
        await updateReminder(reminderData);
    } else {
        await saveReminder(reminderData);
    }
    
    closeReminderModal();
}

async function saveReminder(reminderData) {
    try {
        const response = await fetch('/api/reminders', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(reminderData)
        });
        
        if (response.ok) {
            showAlert('Reminder created successfully!', 'success');
            await loadReminders();
            if (currentPage === 'dashboard') {
                loadDashboardData();
            }
        } else {
            const error = await response.json();
            showAlert(error.error || 'Failed to create reminder', 'error');
        }
    } catch (error) {
        console.error('Error creating reminder:', error);
        showAlert('Error creating reminder', 'error');
    }
}

async function updateReminder(reminderData) {
    try {
        const response = await fetch(`/api/reminders/${reminderData.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(reminderData)
        });
        
        if (response.ok) {
            showAlert('Reminder updated successfully!', 'success');
            await loadReminders();
            if (currentPage === 'dashboard') {
                loadDashboardData();
            }
        } else {
            const error = await response.json();
            showAlert(error.error || 'Failed to update reminder', 'error');
        }
    } catch (error) {
        console.error('Error updating reminder:', error);
        showAlert('Error updating reminder', 'error');
    }
}

// Utility functions
function formatDateTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
        timeZone: 'Asia/Karachi',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    });
}

function showAlert(message, type) {
    // Create alert element
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
            <span>${message}</span>
            <button onclick="this.parentElement.parentElement.remove()" style="background: none; border: none; color: inherit; cursor: pointer; font-size: 1.2em;">&times;</button>
        </div>
    `;
    
    // Insert at top of current page
    const currentPageElement = document.querySelector('.page.active');
    currentPageElement.insertBefore(alert, currentPageElement.firstChild);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (alert.parentNode) {
            alert.remove();
        }
    }, 5000);
}

// Auto refresh status every 30 seconds
setInterval(loadStatus, 30000);

// Auto refresh reminders every 60 seconds
setInterval(() => {
    if (currentPage === 'dashboard' || currentPage === 'reminders') {
        loadReminders(currentPage === 'dashboard');
        if (currentPage === 'dashboard') {
            updateDashboardStats();
            updateUpcomingReminders();
        }
    } else if (currentPage === 'calendar') {
        loadCalendar();
    }
}, 60000);

// Calendar Functions
async function loadCalendar() {
    if (currentPage !== 'calendar') return;
    
    try {
        await loadReminders(true);
        renderCalendar();
    } catch (error) {
        console.error('Error loading calendar:', error);
    }
}

function renderCalendar() {
    const calendarGrid = document.getElementById('calendar-grid');
    const currentMonthElement = document.getElementById('currentMonth');
    
    // Set current month display
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'];
    currentMonthElement.textContent = `${monthNames[currentCalendarDate.getMonth()]} ${currentCalendarDate.getFullYear()}`;
    
    // Get first day of month and number of days
    const firstDay = new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth(), 1);
    const lastDay = new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth() + 1, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - firstDay.getDay());
    
    // Create calendar grid
    let calendarHTML = '';
    
    // Day headers
    const dayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    dayHeaders.forEach(day => {
        calendarHTML += `<div class="calendar-day-header">${day}</div>`;
    });
    
    // Calendar days
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    for (let week = 0; week < 6; week++) {
        for (let day = 0; day < 7; day++) {
            const currentDate = new Date(startDate);
            currentDate.setDate(startDate.getDate() + (week * 7) + day);
            
            const isCurrentMonth = currentDate.getMonth() === currentCalendarDate.getMonth();
            const isToday = currentDate.getTime() === today.getTime();
            const isSelected = selectedCalendarDate && currentDate.getTime() === selectedCalendarDate.getTime();
            
            // Get reminders for this date
            const dayReminders = getRemindersForDate(currentDate);
            
            let dayClass = 'calendar-day';
            if (!isCurrentMonth) dayClass += ' other-month';
            if (isToday) dayClass += ' today';
            if (isSelected) dayClass += ' selected';
            
            const reminderDots = dayReminders.map(reminder => 
                `<span class="calendar-reminder-dot ${reminder.status}"></span>`
            ).join('');
            
            calendarHTML += `
                <div class="${dayClass}" onclick="selectCalendarDate('${currentDate.toISOString().split('T')[0]}')">
                    <div class="calendar-day-number">${currentDate.getDate()}</div>
                    <div class="calendar-reminders">${reminderDots}</div>
                </div>
            `;
        }
    }
    
    calendarGrid.innerHTML = calendarHTML;
}

function getRemindersForDate(date) {
    const dateString = date.toISOString().split('T')[0];
    return reminders.filter(reminder => {
        const reminderDate = new Date(reminder.scheduledTime);
        return reminderDate.toISOString().split('T')[0] === dateString;
    });
}

function selectCalendarDate(dateString) {
    selectedCalendarDate = new Date(dateString);
    renderCalendar();
    showRemindersForSelectedDate();
}

function showRemindersForSelectedDate() {
    const container = document.getElementById('selectedDateReminders');
    
    if (!selectedCalendarDate) {
        container.innerHTML = '<p class="empty-state">Click on a date to see reminders</p>';
        return;
    }
    
    const dayReminders = getRemindersForDate(selectedCalendarDate);
    const formattedDate = selectedCalendarDate.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    
    if (dayReminders.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h4>${formattedDate}</h4>
                <p>No reminders scheduled for this date</p>
                <button class="btn btn-primary" onclick="createReminderForDate('${selectedCalendarDate.toISOString()}')">
                    <i class="fas fa-plus"></i> Add Reminder
                </button>
            </div>
        `;
        return;
    }
    
    container.innerHTML = `
        <h4 style="margin-bottom: 20px;">${formattedDate}</h4>
        <div class="reminder-grid">
            ${dayReminders.map(reminder => createReminderCard(reminder)).join('')}
        </div>
    `;
}

function createReminderForDate(dateString) {
    const date = new Date(dateString);
    // Set time to current hour + 1
    const now = new Date();
    date.setHours(now.getHours() + 1, 0, 0, 0);
    
    openReminderModal();
    document.getElementById('reminderDateTime').value = date.toISOString().slice(0, 16);
}

function previousMonth() {
    currentCalendarDate.setMonth(currentCalendarDate.getMonth() - 1);
    renderCalendar();
}

function nextMonth() {
    currentCalendarDate.setMonth(currentCalendarDate.getMonth() + 1);
    renderCalendar();
}

// WhatsApp Login/Logout Functions
async function loginWhatsApp() {
    try {
        showAlert('Initializing WhatsApp connection...', 'success');
        
        const response = await fetch('/api/whatsapp/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showAlert(data.message, 'success');
            // Refresh the WhatsApp status display
            if (currentPage === 'settings') {
                setTimeout(() => displayWhatsAppStatus(), 1000);
            }
        } else {
            showAlert(data.error || 'Failed to initialize WhatsApp', 'error');
        }
    } catch (error) {
        console.error('Error logging into WhatsApp:', error);
        showAlert('Error initializing WhatsApp connection', 'error');
    }
}

async function logoutWhatsApp() {
    if (!confirm('Are you sure you want to logout from WhatsApp? Your reminders will be preserved.')) {
        return;
    }
    
    try {
        showAlert('Logging out from WhatsApp...', 'success');
        
        const response = await fetch('/api/whatsapp/logout', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showAlert(data.message, 'success');
            // Refresh the displays
            if (currentPage === 'settings') {
                displayWhatsAppStatus();
                displayGroups();
            }
            // Update overall status
            loadStatus();
        } else {
            showAlert(data.error || 'Failed to logout from WhatsApp', 'error');
        }
    } catch (error) {
        console.error('Error logging out from WhatsApp:', error);
        showAlert('Error logging out from WhatsApp', 'error');
    }
}

async function showQRCode() {
    try {
        const response = await fetch('/api/whatsapp/qr');
        const data = await response.json();
        
        if (response.ok && data.qrCode) {
            const container = document.getElementById('whatsappStatus');
            const currentContent = container.innerHTML;
            
            // Add QR code to the existing content
            container.innerHTML = currentContent + `
                <div class="qr-code-container">
                    <img src="${data.qrCode}" alt="WhatsApp QR Code" class="qr-code-image">
                </div>
                <div class="qr-instructions">
                    <h4>📱 How to Scan</h4>
                    <ol>
                        <li>Open WhatsApp on your phone</li>
                        <li>Go to Settings (⚙️)</li>
                        <li>Tap "Linked Devices"</li>
                        <li>Tap "Link a Device"</li>
                        <li>Scan this QR code</li>
                    </ol>
                    <p><strong>Note:</strong> This QR code will expire after a few minutes</p>
                </div>
            `;
            
            // Auto-refresh to check connection status
            setTimeout(() => {
                if (currentPage === 'settings') {
                    displayWhatsAppStatus();
                }
            }, 5000);
        } else {
            console.log('No QR code available');
        }
    } catch (error) {
        console.error('Error fetching QR code:', error);
    }
}
