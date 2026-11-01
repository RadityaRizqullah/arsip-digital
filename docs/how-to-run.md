## Commands to Run Manually

### 1. Install Python OCR Dependencies

Activate your virtual environment and install the required packages:

```cmd
.venv-ocr\Scripts\activate
pip install opencv-python-headless numpy Pillow
```

### 2. Find Your Computer's LAN IP Address

Run the following command:

```cmd
ipconfig
```

Look for the **IPv4 Address** under your active network adapter, for example:

```text
IPv4 Address . . . . . . . . . . : 192.168.1.10
```

### 3. Configure the Capture Host in `.env`

Add the following environment variable to your `.env` file:

```env
NEXT_PUBLIC_OCR_CAPTURE_HOST=http://192.168.1.10:8765
```

Replace `192.168.1.10` with your computer's actual LAN IP address.

### 4. Start the OCR Microservice

Activate the virtual environment and start the OCR service, binding it to all network interfaces so your phone can connect to it:

```cmd
.venv-ocr\Scripts\activate
python python/ocr_service.py --host 0.0.0.0 --port 8765
```

Keep this terminal running while using the application.

### 5. Start the Next.js Development Server

Open a **separate terminal** in your project directory and run:

```cmd
pnpm dev
```

### Important Notes

- Ensure your computer and phone are connected to the same Wi-Fi network.
- Allow port `8765` through Windows Firewall if prompted or if the connection is blocked.
- Keep both the OCR microservice and Next.js development server running while testing.
- Use your computer's actual LAN IP address in `.env`, not `localhost` or `127.0.0.1`, because the phone needs to reach the computer over the network.