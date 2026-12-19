<?php
/**
 * ANTARIKSH DARSHAN - PASSWORD PROTECTED ELEMENTOR STUDIO ENTRYPOINT
 * Serve this at https://your-subdomain.com/admin.php
 */
header('Content-Type: text/html; charset=UTF-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
readfile(__DIR__ . '/admin.html');
