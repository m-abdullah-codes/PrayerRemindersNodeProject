// server.js - WhatsApp Message Scheduler Backend
// Required packages: npm install express whatsapp-web.js qrcode-terminal node-cron cors dotenv

const express = require('express');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const QRCode = require('qrcode');
const cron = require('node-cron');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(cors());
app.use(express.static('public')); // Serve static HTML files

// WhatsApp Client Setup
let client = createWhatsAppClient();

function createWhatsAppClient() {
    return new Client({
        authStrategy: new LocalAuth({
            name: "whatsapp-scheduler"
        }),
        puppeteer: {
            headless: true,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--no-first-run',
                '--no-zygote',
                '--disable-gpu',
                '--disable-background-timer-throttling',
                '--disable-backgrounding-occluded-windows',
                '--disable-renderer-backgrounding',
                '--disable-features=TranslateUI',
                '--disable-ipc-flooding-protection',
                '--disable-web-security',
                '--disable-features=VizDisplayCompositor'
            ],
            defaultViewport: null,
            ignoreDefaultArgs: ['--disable-extensions'],
            timeout: 60000
        },
        webVersionCache: {
            type: 'remote',
            remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html',
        }
    });
}

// Store scheduled messages and reminders (in production, use a database like MongoDB or PostgreSQL)
let scheduledMessages = [];
let reminders = [];
let whatsappReady = false;
let whatsappGroups = [];
let currentQRCode = null;
let isInitializing = false;

// File-based persistence for reminders
const fs = require('fs');
const REMINDERS_FILE = './data/reminders.json';
const SENT_LOGS_FILE = './data/sent_logs.json';

// Ensure data directory exists
if (!fs.existsSync('./data')) {
    fs.mkdirSync('./data');
}

// Load reminders from file on startup
function loadReminders() {
    try {
        if (fs.existsSync(REMINDERS_FILE)) {
            const data = fs.readFileSync(REMINDERS_FILE, 'utf8');
            reminders = JSON.parse(data);
            console.log(`📋 Loaded ${reminders.length} reminders from storage`);
        }
    } catch (error) {
        console.error('❌ Error loading reminders:', error.message);
        reminders = [];
    }
}

// Save reminders to file
function saveReminders() {
    try {
        fs.writeFileSync(REMINDERS_FILE, JSON.stringify(reminders, null, 2));
    } catch (error) {
        console.error('❌ Error saving reminders:', error.message);
    }
}

// Load sent logs
function loadSentLogs() {
    try {
        if (fs.existsSync(SENT_LOGS_FILE)) {
            const data = fs.readFileSync(SENT_LOGS_FILE, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('❌ Error loading sent logs:', error.message);
    }
    return [];
}

// Save sent log entry
function saveSentLog(logEntry) {
    try {
        const logs = loadSentLogs();
        logs.unshift(logEntry); // Add to beginning
        // Keep only last 100 entries
        const trimmedLogs = logs.slice(0, 100);
        fs.writeFileSync(SENT_LOGS_FILE, JSON.stringify(trimmedLogs, null, 2));
    } catch (error) {
        console.error('❌ Error saving sent log:', error.message);
    }
}

// Load reminders on startup
loadReminders();

// Set up WhatsApp client event handlers
function setupClientEventHandlers() {
    client.on('qr', async (qr) => {
        console.log('🔄 WhatsApp QR Code generated. Scan with your phone:');
        qrcode.generate(qr, { small: true });
        console.log('📱 Open WhatsApp on your phone > Settings > Linked Devices > Link a Device');
        
        // Generate QR code data URL for dashboard
        try {
            currentQRCode = await QRCode.toDataURL(qr);
            console.log('📱 QR Code available for dashboard login');
        } catch (error) {
            console.error('❌ Error generating QR code for dashboard:', error);
            currentQRCode = null;
        }
    });

    client.on('ready', async () => {
        console.log('✅ WhatsApp Client is ready!');
        whatsappReady = true;
        currentQRCode = null; // Clear QR code when connected
        isInitializing = false;
        
        // Fetch available groups
        try {
            const chats = await client.getChats();
            whatsappGroups = chats.filter(chat => chat.isGroup).map(group => ({
                id: group.id._serialized,
                name: group.name,
                participantCount: group.participants ? group.participants.length : 0
            }));
            console.log(`📱 Found ${whatsappGroups.length} WhatsApp groups`);
            whatsappGroups.forEach(group => {
                console.log(`  - ${group.name} (${group.participantCount} participants)`);
            });
        } catch (error) {
            console.error('❌ Error fetching groups:', error.message);
        }
    });

    client.on('authenticated', () => {
        console.log('🔐 WhatsApp Client authenticated');
    });

    client.on('auth_failure', (msg) => {
        console.error('❌ WhatsApp authentication failed:', msg);
        isInitializing = false;
        currentQRCode = null;
    });

    client.on('disconnected', (reason) => {
        console.log('❌ WhatsApp Client disconnected:', reason);
        whatsappReady = false;
        whatsappGroups = [];
        currentQRCode = null;
        
        // Don't auto-reconnect, let admin control this from dashboard
        console.log('🔄 Use dashboard to reconnect WhatsApp client');
    });

    // Add error handling for client initialization
    client.on('change_state', state => {
        console.log('📱 WhatsApp Client state changed:', state);
    });

    // Handle loading screen
    client.on('loading_screen', (percent, message) => {
        console.log('📱 Loading screen:', percent, message);
    });
}

// Set up initial event handlers
setupClientEventHandlers();

// Don't auto-initialize WhatsApp client - let admin control this from dashboard
console.log('🚀 WhatsApp client ready for initialization from dashboard...');
console.log('📱 Use the dashboard Settings page to login to WhatsApp');

// Helper function to format phone number for WhatsApp
function formatPhoneNumber(phoneNumber) {
    // Remove all non-digits except +
    let cleaned = phoneNumber.replace(/[^\d+]/g, '');
    
    // Remove + if present and add country code if needed
    if (cleaned.startsWith('+')) {
        cleaned = cleaned.substring(1);
    }
    
    // Add Pakistan country code if not present (assuming Pakistani numbers)
    if (!cleaned.startsWith('92')) {
        if (cleaned.startsWith('0')) {
            cleaned = '92' + cleaned.substring(1);
        } else if (cleaned.length === 10) {
            cleaned = '92' + cleaned;
        }
    }
    
    return cleaned + '@c.us';
}

// Helper function to validate and convert time to Pakistan timezone
function convertToPakistanTime(dateTimeString) {
    const date = new Date(dateTimeString);
    
    // Convert to Pakistan time (UTC+5)
    const pakistanTime = new Date(date.toLocaleString("en-US", {timeZone: "Asia/Karachi"}));
    
    return pakistanTime;
}

// API Routes

// Get WhatsApp connection status
app.get('/api/status', (req, res) => {
    res.json({
        whatsappReady: whatsappReady,
        isInitializing: isInitializing,
        hasQRCode: !!currentQRCode,
        totalScheduled: scheduledMessages.length,
        pendingMessages: scheduledMessages.filter(msg => msg.status === 'pending').length,
        totalReminders: reminders.length,
        pendingReminders: reminders.filter(r => r.status === 'pending').length,
        groups: whatsappGroups
    });
});

// Get available WhatsApp groups
app.get('/api/groups', (req, res) => {
    res.json({
        success: true,
        groups: whatsappGroups
    });
});

// Schedule a new message
app.post('/api/schedule-message', async (req, res) => {
    try {
        const { phoneNumber, message, scheduledTime } = req.body;
        
        // Validate required fields
        if (!phoneNumber || !message || !scheduledTime) {
            return res.status(400).json({
                error: 'Phone number, message, and scheduled time are required'
            });
        }
        
        // Validate phone number format
        const formattedNumber = formatPhoneNumber(phoneNumber);
        
        // Convert scheduled time to Pakistan timezone
        const pakistanScheduledTime = convertToPakistanTime(scheduledTime);
        const now = new Date();
        
        // Check if scheduled time is in the future
        if (pakistanScheduledTime <= now) {
            return res.status(400).json({
                error: 'Scheduled time must be in the future'
            });
        }
        
        // Create message object
        const messageObj = {
            id: Date.now().toString(),
            phoneNumber: phoneNumber,
            formattedNumber: formattedNumber,
            message: message,
            scheduledTime: pakistanScheduledTime.toISOString(),
            status: 'pending',
            createdAt: new Date().toISOString(),
            attempts: 0,
            lastAttempt: null,
            error: null
        };
        
        // Add to scheduled messages
        scheduledMessages.push(messageObj);
        
        console.log('📅 Message scheduled:', {
            id: messageObj.id,
            phone: phoneNumber,
            time: pakistanScheduledTime.toLocaleString('en-US', {timeZone: 'Asia/Karachi'})
        });
        
        res.json({
            success: true,
            message: 'Message scheduled successfully',
            data: messageObj
        });
        
    } catch (error) {
        console.error('❌ Error scheduling message:', error);
        res.status(500).json({
            error: 'Internal server error',
            details: error.message
        });
    }
});

// Get all scheduled messages
app.get('/api/messages', (req, res) => {
    res.json({
        success: true,
        messages: scheduledMessages.sort((a, b) => 
            new Date(a.scheduledTime) - new Date(b.scheduledTime)
        )
    });
});

// Cancel a scheduled message
app.delete('/api/messages/:id', (req, res) => {
    const messageId = req.params.id;
    const messageIndex = scheduledMessages.findIndex(msg => msg.id === messageId);
    
    if (messageIndex === -1) {
        return res.status(404).json({
            error: 'Message not found'
        });
    }
    
    const message = scheduledMessages[messageIndex];
    
    if (message.status !== 'pending') {
        return res.status(400).json({
            error: 'Can only cancel pending messages'
        });
    }
    
    // Remove from scheduled messages
    scheduledMessages.splice(messageIndex, 1);
    
    console.log('🗑️ Message cancelled:', messageId);
    
    res.json({
        success: true,
        message: 'Message cancelled successfully'
    });
});

// REMINDER MANAGEMENT APIs

// Create a new reminder
app.post('/api/reminders', async (req, res) => {
    try {
        const { title, message, scheduledTime, groupId, repeatType } = req.body;
        
        // Validate required fields
        if (!title || !message || !scheduledTime || !groupId) {
            return res.status(400).json({
                error: 'Title, message, scheduled time, and group ID are required'
            });
        }
        
        // Convert scheduled time to Pakistan timezone
        const pakistanScheduledTime = convertToPakistanTime(scheduledTime);
        const now = new Date();
        
        // Check if scheduled time is in the future
        if (pakistanScheduledTime <= now) {
            return res.status(400).json({
                error: 'Scheduled time must be in the future'
            });
        }
        
        // Validate group exists
        const group = whatsappGroups.find(g => g.id === groupId);
        if (!group) {
            return res.status(400).json({
                error: 'Selected group not found'
            });
        }
        
        // Create reminder object
        const reminder = {
            id: Date.now().toString(),
            title: title,
            message: message,
            scheduledTime: pakistanScheduledTime.toISOString(),
            groupId: groupId,
            groupName: group.name,
            repeatType: repeatType || 'none', // none, daily, weekly, monthly
            status: 'pending',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            attempts: 0,
            lastAttempt: null,
            error: null
        };
        
        // Add to reminders
        reminders.push(reminder);
        saveReminders();
        
        console.log('📋 Reminder created:', {
            id: reminder.id,
            title: title,
            group: group.name,
            time: pakistanScheduledTime.toLocaleString('en-US', {timeZone: 'Asia/Karachi'})
        });
        
        res.json({
            success: true,
            message: 'Reminder created successfully',
            data: reminder
        });
        
    } catch (error) {
        console.error('❌ Error creating reminder:', error);
        res.status(500).json({
            error: 'Internal server error',
            details: error.message
        });
    }
});

// Get all reminders
app.get('/api/reminders', (req, res) => {
    const { status } = req.query;
    let filteredReminders = reminders;
    
    if (status) {
        filteredReminders = reminders.filter(r => r.status === status);
    }
    
    res.json({
        success: true,
        reminders: filteredReminders.sort((a, b) => 
            new Date(a.scheduledTime) - new Date(b.scheduledTime)
        )
    });
});

// Get a specific reminder
app.get('/api/reminders/:id', (req, res) => {
    const reminderId = req.params.id;
    const reminder = reminders.find(r => r.id === reminderId);
    
    if (!reminder) {
        return res.status(404).json({
            error: 'Reminder not found'
        });
    }
    
    res.json({
        success: true,
        reminder: reminder
    });
});

// Update a reminder
app.put('/api/reminders/:id', async (req, res) => {
    try {
        const reminderId = req.params.id;
        const { title, message, scheduledTime, groupId, repeatType } = req.body;
        
        const reminderIndex = reminders.findIndex(r => r.id === reminderId);
        
        if (reminderIndex === -1) {
            return res.status(404).json({
                error: 'Reminder not found'
            });
        }
        
        const reminder = reminders[reminderIndex];
        
        if (reminder.status !== 'pending') {
            return res.status(400).json({
                error: 'Can only edit pending reminders'
            });
        }
        
        // Update fields if provided
        if (title) reminder.title = title;
        if (message) reminder.message = message;
        if (repeatType !== undefined) reminder.repeatType = repeatType;
        
        if (scheduledTime) {
            const pakistanScheduledTime = convertToPakistanTime(scheduledTime);
            const now = new Date();
            
            if (pakistanScheduledTime <= now) {
                return res.status(400).json({
                    error: 'Scheduled time must be in the future'
                });
            }
            
            reminder.scheduledTime = pakistanScheduledTime.toISOString();
        }
        
        if (groupId) {
            const group = whatsappGroups.find(g => g.id === groupId);
            if (!group) {
                return res.status(400).json({
                    error: 'Selected group not found'
                });
            }
            reminder.groupId = groupId;
            reminder.groupName = group.name;
        }
        
        reminder.updatedAt = new Date().toISOString();
        
        saveReminders();
        
        console.log('📝 Reminder updated:', reminderId);
        
        res.json({
            success: true,
            message: 'Reminder updated successfully',
            data: reminder
        });
        
    } catch (error) {
        console.error('❌ Error updating reminder:', error);
        res.status(500).json({
            error: 'Internal server error',
            details: error.message
        });
    }
});

// Delete a reminder
app.delete('/api/reminders/:id', (req, res) => {
    const reminderId = req.params.id;
    const reminderIndex = reminders.findIndex(r => r.id === reminderId);
    
    if (reminderIndex === -1) {
        return res.status(404).json({
            error: 'Reminder not found'
        });
    }
    
    const reminder = reminders[reminderIndex];
    
    if (reminder.status !== 'pending') {
        return res.status(400).json({
            error: 'Can only delete pending reminders'
        });
    }
    
    // Remove from reminders
    reminders.splice(reminderIndex, 1);
    saveReminders();
    
    console.log('🗑️ Reminder deleted:', reminderId);
    
    res.json({
        success: true,
        message: 'Reminder deleted successfully'
    });
});

// Get sent logs
app.get('/api/sent-logs', (req, res) => {
    const logs = loadSentLogs();
    res.json({
        success: true,
        logs: logs
    });
});

// WHATSAPP SESSION MANAGEMENT APIs

// Get QR Code for login
app.get('/api/whatsapp/qr', (req, res) => {
    if (whatsappReady) {
        return res.status(400).json({
            error: 'WhatsApp is already connected'
        });
    }
    
    if (!currentQRCode) {
        return res.status(404).json({
            error: 'No QR code available. Try initializing WhatsApp first.'
        });
    }
    
    res.json({
        success: true,
        qrCode: currentQRCode
    });
});

// Initialize WhatsApp connection
app.post('/api/whatsapp/login', async (req, res) => {
    try {
        if (whatsappReady) {
            return res.status(400).json({
                error: 'WhatsApp is already connected'
            });
        }
        
        if (isInitializing) {
            return res.status(400).json({
                error: 'WhatsApp initialization is already in progress'
            });
        }
        
        console.log('📱 Starting WhatsApp login from dashboard...');
        isInitializing = true;
        currentQRCode = null;
        
        // If client was destroyed, create a new one
        if (!client || client.pupPage === null) {
            client = createWhatsAppClient();
            setupClientEventHandlers();
        }
        
        // Initialize the client
        client.initialize().catch(error => {
            console.error('❌ Failed to initialize WhatsApp client:', error.message);
            isInitializing = false;
        });
        
        res.json({
            success: true,
            message: 'WhatsApp initialization started. QR code will be available shortly.'
        });
        
    } catch (error) {
        console.error('❌ Error starting WhatsApp login:', error);
        isInitializing = false;
        res.status(500).json({
            error: 'Internal server error',
            details: error.message
        });
    }
});

// Logout from WhatsApp (preserves reminders)
app.post('/api/whatsapp/logout', async (req, res) => {
    try {
        if (!whatsappReady) {
            return res.status(400).json({
                error: 'WhatsApp is not connected'
            });
        }
        
        console.log('📱 Logging out from WhatsApp (preserving reminders)...');
        
        // Destroy the client session
        await client.destroy();
        
        // Clear the stored session data to force fresh QR code on next login
        try {
            const authPath = './.wwebjs_auth/whatsapp-scheduler';
            if (fs.existsSync(authPath)) {
                fs.rmSync(authPath, { recursive: true, force: true });
                console.log('🗑️ Cleared WhatsApp session data');
            }
        } catch (sessionError) {
            console.log('⚠️ Could not clear session data:', sessionError.message);
            // Continue anyway - not critical for logout
        }
        
        // Create a fresh client instance and set up event handlers
        client = createWhatsAppClient();
        setupClientEventHandlers();
        
        // Reset state
        whatsappReady = false;
        whatsappGroups = [];
        currentQRCode = null;
        isInitializing = false;
        
        console.log('✅ WhatsApp logged out successfully');
        
        res.json({
            success: true,
            message: 'WhatsApp logged out successfully. You will need to scan QR code on next login.'
        });
        
    } catch (error) {
        console.error('❌ Error during WhatsApp logout:', error);
        res.status(500).json({
            error: 'Internal server error',
            details: error.message
        });
    }
});

// Get WhatsApp session status
app.get('/api/whatsapp/session', (req, res) => {
    res.json({
        success: true,
        session: {
            isReady: whatsappReady,
            isInitializing: isInitializing,
            hasQRCode: !!currentQRCode,
            groupCount: whatsappGroups.length,
            lastUpdate: new Date().toISOString()
        }
    });
});

// Function to send WhatsApp message to individual
async function sendWhatsAppMessage(messageObj) {
    try {
        if (!whatsappReady) {
            throw new Error('WhatsApp client is not ready');
        }
        
        console.log(`📤 Sending message to ${messageObj.phoneNumber}...`);
        
        // Check if number exists on WhatsApp
        const numberId = await client.getNumberId(messageObj.formattedNumber);
        if (!numberId) {
            throw new Error('Phone number is not registered on WhatsApp');
        }
        
        // Send the message
        await client.sendMessage(messageObj.formattedNumber, messageObj.message);
        
        // Update message status
        messageObj.status = 'sent';
        messageObj.lastAttempt = new Date().toISOString();
        
        console.log(`✅ Message sent successfully to ${messageObj.phoneNumber}`);
        
    } catch (error) {
        console.error(`❌ Failed to send message to ${messageObj.phoneNumber}:`, error.message);
        
        // Update message status
        messageObj.status = 'failed';
        messageObj.error = error.message;
        messageObj.lastAttempt = new Date().toISOString();
        messageObj.attempts = (messageObj.attempts || 0) + 1;
        
        // Retry logic: retry up to 3 times with exponential backoff
        if (messageObj.attempts < 3) {
            const retryDelay = Math.pow(2, messageObj.attempts) * 60000; // 2^attempts minutes
            console.log(`🔄 Will retry in ${retryDelay / 60000} minutes (attempt ${messageObj.attempts + 1}/3)`);
            
            setTimeout(() => {
                messageObj.status = 'pending';
                messageObj.scheduledTime = new Date(Date.now() + retryDelay).toISOString();
            }, retryDelay);
        }
    }
}

// Function to send reminder to WhatsApp group
async function sendReminderToGroup(reminderObj) {
    try {
        if (!whatsappReady) {
            throw new Error('WhatsApp client is not ready');
        }
        
        console.log(`📢 Sending reminder "${reminderObj.title}" to group ${reminderObj.groupName}...`);
        
        // Send the message to the group
        await client.sendMessage(reminderObj.groupId, reminderObj.message);
        
        // Update reminder status
        reminderObj.status = 'sent';
        reminderObj.lastAttempt = new Date().toISOString();
        
        // Log the sent reminder
        const logEntry = {
            id: Date.now().toString(),
            reminderId: reminderObj.id,
            title: reminderObj.title,
            message: reminderObj.message,
            groupId: reminderObj.groupId,
            groupName: reminderObj.groupName,
            sentAt: new Date().toISOString(),
            type: 'reminder'
        };
        saveSentLog(logEntry);
        
        // Handle repeat logic
        if (reminderObj.repeatType && reminderObj.repeatType !== 'none') {
            scheduleNextRepeat(reminderObj);
        }
        
        saveReminders();
        
        console.log(`✅ Reminder sent successfully to group ${reminderObj.groupName}`);
        
    } catch (error) {
        console.error(`❌ Failed to send reminder to group ${reminderObj.groupName}:`, error.message);
        
        // Update reminder status
        reminderObj.status = 'failed';
        reminderObj.error = error.message;
        reminderObj.lastAttempt = new Date().toISOString();
        reminderObj.attempts = (reminderObj.attempts || 0) + 1;
        
        // Retry logic: retry up to 3 times with exponential backoff
        if (reminderObj.attempts < 3) {
            const retryDelay = Math.pow(2, reminderObj.attempts) * 60000; // 2^attempts minutes
            console.log(`🔄 Will retry reminder in ${retryDelay / 60000} minutes (attempt ${reminderObj.attempts + 1}/3)`);
            
            setTimeout(() => {
                reminderObj.status = 'pending';
                reminderObj.scheduledTime = new Date(Date.now() + retryDelay).toISOString();
                saveReminders();
            }, retryDelay);
        } else {
            saveReminders();
        }
    }
}

// Function to schedule next repeat of a reminder
function scheduleNextRepeat(reminderObj) {
    const currentTime = new Date(reminderObj.scheduledTime);
    let nextTime;
    
    switch (reminderObj.repeatType) {
        case 'daily':
            nextTime = new Date(currentTime.getTime() + 24 * 60 * 60 * 1000);
            break;
        case 'weekly':
            nextTime = new Date(currentTime.getTime() + 7 * 24 * 60 * 60 * 1000);
            break;
        case 'monthly':
            nextTime = new Date(currentTime);
            nextTime.setMonth(nextTime.getMonth() + 1);
            break;
        default:
            return; // No repeat
    }
    
    // Create new reminder for next occurrence
    const nextReminder = {
        ...reminderObj,
        id: Date.now().toString() + '_repeat',
        scheduledTime: nextTime.toISOString(),
        status: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        attempts: 0,
        lastAttempt: null,
        error: null
    };
    
    reminders.push(nextReminder);
    console.log(`🔄 Scheduled next ${reminderObj.repeatType} reminder for ${nextTime.toLocaleString('en-US', {timeZone: 'Asia/Karachi'})}`);
}

// Cron job to check for messages and reminders to send (runs every minute)
cron.schedule('* * * * *', () => {
    const now = new Date();
    
    // Check scheduled messages
    const messagesToSend = scheduledMessages.filter(msg => 
        msg.status === 'pending' && new Date(msg.scheduledTime) <= now
    );
    
    if (messagesToSend.length > 0) {
        console.log(`📨 Found ${messagesToSend.length} messages to send`);
        
        messagesToSend.forEach(async (message) => {
            // Update status to prevent duplicate sends
            message.status = 'sending';
            await sendWhatsAppMessage(message);
        });
    }
    
    // Check reminders
    const remindersToSend = reminders.filter(reminder => 
        reminder.status === 'pending' && new Date(reminder.scheduledTime) <= now
    );
    
    if (remindersToSend.length > 0) {
        console.log(`📋 Found ${remindersToSend.length} reminders to send`);
        
        remindersToSend.forEach(async (reminder) => {
            // Update status to prevent duplicate sends
            reminder.status = 'sending';
            await sendReminderToGroup(reminder);
        });
    }
});

// Serve the HTML file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handling middleware
app.use((error, req, res, next) => {
    console.error('❌ Unhandled error:', error);
    res.status(500).json({
        error: 'Internal server error',
        details: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📊 Visit http://localhost:${PORT} to access the WhatsApp Message Scheduler`);
    console.log(`🔧 Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down server...');
    
    if (client) {
        console.log('📱 Disconnecting WhatsApp client...');
        await client.destroy();
    }
    
    process.exit(0);
});

// Export for testing
module.exports = { app, client };