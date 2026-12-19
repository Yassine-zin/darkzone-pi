const PI_API_BASE = "https://api.minepi.com/v2";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  const apiKey = process.env.PI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Missing PI_API_KEY in Vercel environment variables." });
  }

  const { paymentId, txid } = req.body || {};
  if (!paymentId || !txid) {
    return res.status(400).json({ error: "Missing paymentId or txid." });
  }

  const response = await fetch(`${PI_API_BASE}/payments/${paymentId}/complete`, {
    method: "POST",
    headers: {
      "Authorization": `Key ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ txid })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    return res.status(response.status).json({ error: "Complete failed", details: data });
  }

  return res.status(200).json({ ok: true, payment: data });
}
