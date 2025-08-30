# WhatsApp Integration Backend

This is a Node.js backend using Express and MongoDB for WhatsApp Cloud API integration (Meta).

## Features
- Webhook endpoint for receiving WhatsApp messages
- Send messages via WhatsApp Cloud API
- Store user profiles, statuses, and messages
- API endpoints for dashboard (filter by status, assign staff, etc.)

## Setup
1. Clone the repo
2. Run `npm install`
3. Set up your `.env` file with WhatsApp API credentials and MongoDB URI
4. Start the server: `npm start`

## Environment Variables
- `WHATSAPP_TOKEN` - Your WhatsApp Cloud API access token
- `PHONE_NUMBER_ID` - Your WhatsApp phone number ID
- `MONGODB_URI` - MongoDB connection string
- `PORT` - Port to run the server (default: 3000)

## Endpoints
- `POST /webhook` - WhatsApp webhook
- `POST /send-message` - Send WhatsApp message
- `GET /customers?status=Welcome|Process|Approval` - List customers by status

---

Replace placeholders in `.env` with your actual credentials.
