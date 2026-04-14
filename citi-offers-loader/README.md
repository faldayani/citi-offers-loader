# Citi Offers Auto-Enroll

A Chrome extension that automatically enrolls you in all available Citi Merchant Offers with a single click.

## Features

- Detects unenrolled merchant offers on the Citi website
- Scrolls the page to trigger lazy-loading of all offer cards
- Enrolls in every available offer sequentially
- Shows a live progress bar and activity log while running
- Displays a badge count on the extension icon with the number of available offers
- Sends a desktop notification when enrollment is complete

## Installation

Since this extension is not published to the Chrome Web Store, install it in developer mode:

1. Clone or download this repository.
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the `citi-offers-loader` folder.
5. The extension icon will appear in your toolbar.

## Usage

1. Log into [online.citi.com](https://online.citi.com).
2. Navigate to **Rewards & Offers → Offers For You** (or **Merchant Offers**).
3. Click the **Citi Offers Auto-Enroll** extension icon.
4. The popup will detect how many unenrolled offers are on the page.
5. Click **⚡ Enroll In All Offers**.
6. The extension will scroll through all cards and enroll each one. A notification appears when done.

## Project Structure

```
citi-offers-loader/
├── manifest.json        # Extension manifest (Manifest V3)
├── popup.html           # Popup UI
├── js/
│   ├── popup.js         # Popup logic — status display, progress, button handler
│   ├── content.js       # Content script — DOM interaction, enrollment loop
│   └── background.js    # Service worker — badge updates and notifications
└── images/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## How It Works

1. **Detection** — when the popup opens, it messages the content script (`detect` action) to check whether the active tab is on the Citi merchant offers page and counts the unenrolled offer buttons.
2. **Scrolling** — before enrolling, the content script scrolls to the bottom of the page repeatedly to trigger Angular's lazy-loading and surface all offer cards.
3. **Enrollment** — each unenrolled button (matched by the selector `button[id$="-oneclick"]`) receives a full synthetic mouse-event chain (`mouseenter → mousedown → click → mouseup`) to satisfy Angular's event listeners, with a short delay between each button to allow the API call to complete.
4. **Progress** — the content script broadcasts `progress` messages that the popup listens to for real-time updates, and the background service worker uses to update the icon badge and fire a completion notification.

## Permissions

| Permission | Reason |
|---|---|
| `activeTab` | Read the URL and interact with the currently active tab |
| `scripting` | Inject the content script on demand |
| `storage` | Reserved for future settings persistence |
| `notifications` | Show a desktop notification when enrollment finishes |

Host permissions are restricted to `https://online.citi.com/*` and `https://www.citi.com/*`.

## Disclaimer

This extension automates interactions with Citi's website for your own account. Use it responsibly and in accordance with Citi's terms of service. It is not affiliated with or endorsed by Citibank.
