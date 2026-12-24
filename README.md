# SiteTijori by Webkiln

Enter a website address and get its pages, styles, images and scripts as one ZIP.

## Features

- Live count of saved files
- Android-safe file names, with image extensions
- CDN assets included
- Scripts in `all-scripts/`, inline scripts in `all-scripts/inline/`
- No packages to install

## Requirements

Node.js 22.2 or newer.

## Use on Android (Termux)

1. Install Node.js and git:
   ```bash
   pkg update && pkg install nodejs-lts git
   node -v
   ```
2. Download and start:
   ```bash
   git clone https://github.com/webkiln-office/SiteTijori.git
   cd SiteTijori
   npm start
   ```
3. Open `http://localhost:3000` in your browser.
4. Type a website address, tap **Download site**, then **Save ZIP**.

Press `Ctrl + C` in Termux to stop.

## Use on a computer

Run the same `git clone`, `cd` and `npm start` commands, then open `http://localhost:3000`.

## Settings

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Server port |
| `DOWNLOAD_QUOTA_MB` | `100` | Download size limit in MB |
| `DOWNLOAD_TIMEOUT_MS` | `300000` | Time limit |

Example: `PORT=8080 npm start`

## Problems

| Message | Fix |
|---|---|
| Private network addresses are blocked | Use a public website address |
| HTTP 403 or 404 | The website refused the request or the page does not exist |
| Server busy | Three downloads are already running, wait a bit |
| Some files missing | See `failed.txt` inside the ZIP |

## Limits

- Up to 30 pages and 1500 files per download.
- Login pages, databases and server code cannot be downloaded.
- Sites that load content with JavaScript may look different offline.
- Only copy sites you have permission to copy.

## Credit

Made by **Webkiln**. [MIT License](LICENSE.md)
