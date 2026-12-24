<p align="center"><img src="public/banner.svg" alt="SiteTijori, made by Webkiln" width="100%"></p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-16%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 16+">
  <img src="https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express" alt="Express 4">
  <img src="https://img.shields.io/badge/Socket.IO-2-010101?style=for-the-badge&logo=socketdotio" alt="Socket.IO 2">
  <img src="https://img.shields.io/badge/License-MIT-4b32c3?style=for-the-badge" alt="MIT License">
</p>

<p align="center"><b>Enter a website address and get its pages, styles, images and scripts as one ZIP.</b></p>

---

## ✨ Features

| | |
|---|---|
| 📡 **Live progress** | See the saved-file count as it downloads |
| 🌐 **CDN assets** | Start page assets from CDNs are included |
| 📂 **Tidy scripts** | JavaScript goes to `all-scripts/`, inline scripts to `all-scripts/inline/` |
| 📦 **One ZIP** | The whole copy in a single file |

## 🛠️ How it works

1. **Paste** a website address.
2. **Wait** while the files are collected.
3. **Download** the ZIP.

## 🚀 Quick start

You need **Node.js 16+** and **wget**.

```bash
git clone https://github.com/webkiln-office/SiteTijori.git
cd SiteTijori
npm install
npm start
```

Then open **http://localhost:3000**

## ⚙️ Settings

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Server port |
| `DOWNLOAD_QUOTA` | `100m` | Download size limit |
| `DOWNLOAD_TIMEOUT_MS` | `300000` | Time limit |

## ⚠️ Limits

- Server-side code, databases and pages behind a login cannot be downloaded.
- Only copy sites you have permission to copy.
- Do not host this publicly without blocking private network addresses.

## ☕ Support

[Buy me a coffee](https://buymeacoffee.com/aayanokoji)

---

<p align="center">Made with ❤️ by <b>Webkiln</b> · <a href="LICENSE.md">MIT License</a></p>
