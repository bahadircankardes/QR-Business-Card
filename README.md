# QR Business Card (vCard QR + Share Link)

A lightweight React + TypeScript app that generates a vCard (.VCF) from business card details and creates a QR code for easy contact saving.
You can also generate a shareable link (no server, no database) so people can open the contact card remotely.

When someone scans the QR code (or opens the link), their device typically shows a contact preview and lets them save it to their phonebook with user confirmation.

![QR Business Card Preview](screen.gif)

## 🖥️ Live Demo

🔗 **https://bck-qrcard-bck.netlify.app**

## Features

- Create a digital business card with: First name, last name, title, phone, email, company, address
- Country code selector (default TR +90) + phone number input
- Generate QR from vCard data
- Download QR as PNG
- Generate Share Link (contact data embedded in the URL — no backend)
- Address is excluded from the share link to keep links shorter and more WhatsApp-friendly
- One-tap Copy Link (iOS/Android friendly with fallback)
- Link mode page: Open Business Card → contact preview → save to contacts

## 🔒 Privacy

- No database, no server storage.
- Everything is generated on the user’s device.
- If you generate a share link, the contact data is contained in the link itself. Anyone with the link can view/share it.

## 🧰 Technologies Used

- **React**
- **TypeScript**
- **TailwindCSS** — Fast & responsive styling
- **Vite**
- **qrcode (QR generation)**

  # 📧 Contact

- kardesbahadircan@gmail.com
