# WhatsApp Reminder Scheduler Dashboard

A powerful web-based dashboard for scheduling and managing WhatsApp reminders. Send automated reminders to WhatsApp groups with support for recurring schedules, retry logic, and comprehensive logging.

## 🌟 Features

### 📱 WhatsApp Integration
- **Automatic Group Detection**: Scans and lists all your WhatsApp groups
- **QR Code Authentication**: One-time setup with persistent sessions
- **Session Persistence**: No need to re-scan QR code after server restarts
- **Group Messaging**: Send reminders to specific WhatsApp groups

### 📋 Reminder Management
- **CRUD Operations**: Create, read, update, and delete reminders
- **Scheduling**: Set specific date and time for reminders
- **Recurring Reminders**: Daily, weekly, and monthly repeat options
- **Status Tracking**: Pending, sent, and failed status tracking
- **Retry Logic**: Automatic retries with exponential backoff

### 🎯 Dashboard Features
- **Clean Interface**: Modern, responsive web dashboard
- **Quick Add**: Fast reminder creation from dashboard
- **Statistics**: Real-time stats and upcoming reminders
- **Filtering**: Filter reminders by status
- **Sent Logs**: History of all sent reminders

### 🔧 Technical Features
- **File-based Storage**: JSON file persistence for reliability
- **Pakistan Time**: Built-in Pakistan timezone support
- **Real-time Updates**: Auto-refresh status and reminders
- **Error Handling**: Comprehensive error handling and user feedback

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- WhatsApp account
- Active internet connection

### Installation

1. **Clone/Extract the project**
   ```bash
   cd whatsapp-scheduler
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Create environment file** (optional)
   ```bash
   cp env.example .env
   ```
   Edit `.env` to customize settings if needed.

4. **Start the server**
   ```bash
   npm run dev
   # or for production
   npm start
   ```

5. **Access the dashboard**
   Open your browser and navigate to:
   ```
   http://localhost:3000
   ```

### WhatsApp Setup

1. **Access Dashboard**: Go to `http://localhost:3000`
2. **Navigate to Settings**: Click on "Settings" in the sidebar
3. **Connect WhatsApp**: Click the "Connect WhatsApp" button
4. **Scan QR Code**: A QR code will appear on the screen
5. **Use WhatsApp**: Open WhatsApp on your phone → Settings → Linked Devices → Link a Device
6. **Scan QR Code**: Scan the QR code displayed in the dashboard
7. **Wait for Connection**: The dashboard will show "WhatsApp Connected" when ready
8. **Groups Available**: Your groups will automatically appear in the Settings page

### Managing WhatsApp Connection

- **Login**: Use the "Connect WhatsApp" button in Settings
- **Fresh QR Code**: Each login generates a new QR code (no session reuse)
- **Logout**: Use the "Logout" button when connected (preserves all reminders, clears session)
- **Status**: Connection status is always visible in the sidebar
- **Session Independence**: Each login is completely independent and requires QR scanning

## 📖 Usage Guide

### Creating Your First Reminder

1. **Access Dashboard**: Go to `http://localhost:3000`
2. **Quick Add Section**: Use the "Quick Add Reminder" form on the dashboard
3. **Fill Details**:
   - **Title**: e.g., "Team Meeting"
   - **Message**: The reminder text to send
   - **Group**: Select from your WhatsApp groups
   - **Date & Time**: When to send the reminder
4. **Create**: Click "Create Reminder"

### Managing Reminders

#### Via Dashboard
- **View Upcoming**: See next 3 upcoming reminders on dashboard
- **Quick Stats**: View pending, sent, and failed counts

#### Via Reminders Page
- **Full List**: View all reminders with filtering options
- **Edit**: Click "Edit" on pending reminders to modify
- **Delete**: Remove unwanted reminders
- **Filter**: Show only pending, sent, or failed reminders

### Repeat Options
- **None**: One-time reminder
- **Daily**: Repeat every day
- **Weekly**: Repeat every week
- **Monthly**: Repeat every month

### Sent Logs
- **History**: View all sent reminders in the "Sent Logs" page
- **Details**: See timestamp, group, and message content
- **Status**: Track delivery status

## 🔧 API Documentation

The server exposes REST APIs for programmatic access:

### Status
```
GET /api/status
```
Returns WhatsApp connection status and statistics.

### Groups
```
GET /api/groups
```
Returns available WhatsApp groups.

### Reminders
```
GET /api/reminders          # Get all reminders
POST /api/reminders         # Create new reminder
GET /api/reminders/:id      # Get specific reminder
PUT /api/reminders/:id      # Update reminder
DELETE /api/reminders/:id   # Delete reminder
```

### Sent Logs
```
GET /api/sent-logs
```
Returns history of sent reminders.

### WhatsApp Session Management
```
GET /api/whatsapp/session     # Get session status
POST /api/whatsapp/login      # Initialize WhatsApp connection
POST /api/whatsapp/logout     # Logout (preserves reminders)
GET /api/whatsapp/qr          # Get QR code for scanning
```
Manage WhatsApp connection from dashboard.

## 📁 Project Structure

```
whatsapp-scheduler/
├── server.js              # Main server file with APIs and WhatsApp logic
├── package.json            # Dependencies and scripts
├── env.example             # Environment configuration template
├── README.md              # This file
├── data/                  # Data storage directory (auto-created)
│   ├── reminders.json     # Reminders storage
│   └── sent_logs.json     # Sent logs storage
└── public/                # Frontend dashboard
    ├── index.html         # Main dashboard HTML
    └── dashboard.js       # Dashboard JavaScript
```

## ⚙️ Configuration

### Environment Variables (Optional)

Create a `.env` file from `env.example` to customize:

```bash
# Server
PORT=3000
NODE_ENV=development

# WhatsApp
DEFAULT_GROUP_ID=your-default-group-id
TIMEZONE=Asia/Karachi

# Retry Logic
MAX_RETRY_ATTEMPTS=3
RETRY_DELAY_MINUTES=2

# Cleanup (days, 0 = disabled)
CLEANUP_SENT_LOGS_DAYS=30
CLEANUP_FAILED_REMINDERS_DAYS=7
```

### Finding Group IDs

1. Connect WhatsApp first
2. Go to Settings page in dashboard
3. Copy the group ID from the groups list
4. Use in API calls or set as DEFAULT_GROUP_ID

## 🛠️ Troubleshooting

### WhatsApp Won't Connect
1. **Check QR Code**: Make sure QR code is clearly visible in the dashboard
2. **Phone Connection**: Ensure your phone has internet connection
3. **WhatsApp Version**: Update WhatsApp to latest version
4. **Refresh**: Try clicking "Connect WhatsApp" again to get a fresh QR code
5. **Browser**: Ensure your browser supports displaying images
6. **Logout/Login**: Try logging out and connecting again from Settings

### Reminders Not Sending
1. **WhatsApp Status**: Check connection status in dashboard sidebar
2. **Group Access**: Ensure you're still in the selected group
3. **Time Zone**: Verify your system time and timezone settings
4. **Console Logs**: Check server console for error messages

### Dashboard Not Loading
1. **Server Status**: Ensure server is running on correct port
2. **Browser**: Try different browser or clear cache
3. **Firewall**: Check if port 3000 is blocked
4. **Network**: Verify you can access localhost

### Data Loss Prevention
- **Backup**: The `data/` folder contains all your reminders and logs
- **Regular Backups**: Copy `data/reminders.json` regularly
- **Version Control**: Consider adding the data folder to git (optional)

## 🔒 Security Notes

### Local Network Only
- Server runs on localhost by default
- To allow network access, bind to `0.0.0.0:3000`
- Add authentication if exposing to network

### WhatsApp Session
- Session data stored in `.wwebjs_auth/`
- Keep this folder secure and private
- Don't share session files

## 📈 Future Enhancements

### Planned Features
- **Calendar View**: Visual calendar for reminders
- **Advanced Scheduling**: More repeat options
- **Templates**: Predefined message templates
- **Multi-language**: Support for multiple languages
- **Database Support**: PostgreSQL/MongoDB integration
- **User Authentication**: Multi-user support
- **Mobile App**: React Native companion app

### Customization
The codebase is designed for easy extension:
- **New APIs**: Add endpoints in `server.js`
- **UI Changes**: Modify `public/index.html` and `dashboard.js`
- **Storage**: Replace JSON with database in storage functions
- **Integrations**: Add other messaging platforms

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b new-feature`
3. Commit changes: `git commit -m "Add new feature"`
4. Push to branch: `git push origin new-feature`
5. Submit pull request

## 📄 License

MIT License - see LICENSE file for details.

## 🆘 Support

For issues and questions:
1. Check troubleshooting section above
2. Review console logs for errors
3. Ensure all dependencies are installed
4. Create GitHub issue with detailed description

---

**Happy Scheduling! 🎉**

Built with ❤️ for automated WhatsApp reminders.
