# Deploying Antariksh Darshan (Front End + Password-Protected Elementor Backend) on a WordPress Subdomain

Your project now includes a **PHP backend (`api.php` + `admin.php`)** with server-enforced PBKDF2 password authentication and session cookies so both the landing page and the Elementor Visual Builder run directly on standard WordPress / cPanel / Hostinger / Apache / Nginx subdomain hosting.

---

## Option 1: Dedicated Subdomain Root or Subfolder (Recommended)

1. **Choose where to upload** on your hosting File Manager (cPanel / hPanel / FTP):
   - **Subdomain Root** (e.g., `antariksh.yourdomain.com/`): upload all project files directly into that subdomain's `public_html` folder.
   - **Subfolder on an existing WordPress subdomain** (e.g., `subdomain.yourdomain.com/antariksh/`): create a folder named `antariksh/` inside your WordPress subdomain directory and upload all project files into it. WordPress's `.htaccess` automatically ignores real folders, so there is zero conflict with WordPress.

2. **Files to Upload**:
   Upload these files and folders (make sure hidden dot-files like `.htaccess` and `.cms-auth.json` are included):
   - `index.html`, `style.css`, `app.js`, `cms-shared.js`, `site-content.json`, `site-content.js`, `translations.js`, `firebase-config.js`
   - `admin.php`, `admin.html`, `admin.js`, `editor.css`, `editor.html`, `api.php`
   - `.htaccess`, `.cms-auth.json`
   - `assets/` (all images and `.mp4` videos)

3. **Set Folder Permissions** (usually `755` for directories, `644` for files):
   - Make sure the project root folder and `assets/` allow PHP to write `site-content.json`, `site-content.js`, `submissions.json`, `.cms-backups/`, and `assets/uploads/`.

4. **Access Your Live URLs**:
   - **Front End**: `https://your-subdomain.com/` (or `https://your-subdomain.com/antariksh/`)
   - **Password-Protected Backend**: `https://your-subdomain.com/admin.php` (or `https://your-subdomain.com/admin.html`)

---

## Option 2: Same Root Folder as Existing WordPress (`index.php` present)

If WordPress (`wp-config.php`, `wp-content/`, `index.php`) already resides in the exact root directory of your subdomain and you want `https://your-subdomain.com/` to show Antariksh Darshan while keeping `/wp-admin/` working:
1. Upload all project files **except do not delete `wp-config.php` or `wp-content/`**.
2. Merge the rules from our `.htaccess` (especially `DirectoryIndex index.html index.php` and the `<FilesMatch>` security rules) at the **top** of your existing WordPress `.htaccess`.
3. Visit `https://your-subdomain.com/` for the landing page, `https://your-subdomain.com/admin.php` for your Elementor backend, and `https://your-subdomain.com/wp-admin/` for WordPress admin.

---

## Default Backend Login & Changing Your Password Immediately

- **Username**: `admin`
- **Initial Password**: `SpaceIndia@2026`

Immediately after uploading and signing in on your subdomain:
1. Click the **Key icon (`🔑`)** in the top-right studio toolbar (or **Change Now** in the security banner).
2. Enter your current password, choose your new username/password, and click **Update Credentials**.
3. Your credentials are saved as a salted PBKDF2-SHA256 hash inside `.cms-auth.json`, which is blocked from public HTTP downloads by `.htaccess`.
