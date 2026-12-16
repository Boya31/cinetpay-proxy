const express = require("express");
const app = express();
app.use(express.json());

const BASE_URL = "https://api.cinetpay.net";
const API_KEY = process.env.CINETPAY_API_KEY;
const API_PASSWORD = process.env.CINETPAY_API_PASSWORD;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://babiloca-event.vercel.app";

let cachedToken = null;

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

async function getToken() {
  if (cachedToken && Date.now() < cachedToken.expiresAt) return cachedToken.token;
  const res = await fetch(`${BASE_URL}/v1/oauth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: API_KEY, api_password: API_PASSWORD }),
  });
  const data = await res.json();
  if (data.code !== 200 || !data.access_token) {
    throw new Error(`Auth [${data.code}]: ${data.description || JSON.stringify(data)}`);
  }
  cachedToken = { token: data.access_token, expiresAt: Date.now() + ((data.expires_in || 3600) - 60) * 1000 };
  return cachedToken.token;
}

// Init payment
app.post("/payment/init", async (req, res) => {
  try {
    const token = await getToken();
    const r = await fetch(`${BASE_URL}/v1/payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(req.body),
    });
    const data = await r.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Check payment status
app.get("/payment/status/:txId", async (req, res) => {
  try {
    const token = await getToken();
    const r = await fetch(`${BASE_URL}/v1/payment/${req.params.txId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await r.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/health", (_, res) => res.json({ ok: true }));

app.get("/myip", async (_, res) => {
  const r = await fetch("https://api.ipify.org?format=json");
  const data = await r.json();
  res.json(data);
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`CinetPay proxy on port ${PORT}`));
