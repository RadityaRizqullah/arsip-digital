## Remaining Limitations

### 1. Same Wi-Fi / LAN Required
The phone must be connected to the same network as the server. The QR code will not work over the internet without a tunnel.

For remote access, you can use **ngrok**:

```bash
ngrok http 8765
```

Use the public URL provided by ngrok to access the OCR service remotely.

### 2. In-Memory Sessions
Sessions are stored in memory. Restarting `ocr_service.py` clears all pending sessions. Sessions also automatically expire after **10 minutes**.

### 3. External QR Code API
QR codes are generated using the external API `api.qrserver.com`. This works in browsers with internet access but requires an outbound connection to the API.

To support fully offline QR code generation, install a QR code library and generate the QR codes server-side instead.

### 4. HTTPS and Camera Access
HTTPS is generally not required for localhost, but mobile browsers may block camera access on HTTP pages hosted on non-localhost origins.

If the camera does not open on your phone, serve the application or camera-access page over HTTPS using ngrok or a reverse proxy configured with a TLS certificate.

### 5. Aggressive OpenCV Image Enhancement
The current adaptive thresholding process converts images into pure black and white. This can reduce the quality of documents containing photographs, grayscale content, or other visual details.

To disable image enhancement, pass the following option:

```json
{
  "enhance": false
}
```

No code changes are required because this option is already supported by the existing implementation.