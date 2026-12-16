import { Keypair, TransactionBuilder, Operation, Asset, Horizon } from "stellar-sdk";

const PI_API_BASE = "https://api.minepi.com/v2";
const TESTNET_HORIZON = "https://api.testnet.minepi.com";

async function sendSingleA2U({ recipientAddress, amount = "0.01", memo = "Testnet A2U", apiKey, appSeed }) {
  const createRes = await fetch(`${PI_API_BASE}/payments`, {
    method: "POST",
    headers: {
      "Authorization": `Key ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      payment: {
        amount: Number(amount),
        memo,
        metadata: { type: "testnet_a2u_verification" },
        uid: recipientAddress
      }
    })
  });
  const created = await createRes.json();
  if (!createRes.ok) {
    throw new Error(`Create payment failed: ${JSON.stringify(created)}`);
  }

  const server = new Horizon.Server(TESTNET_HORIZON);
  const sourceKeypair = Keypair.fromSecret(appSeed);
  const account = await server.loadAccount(sourceKeypair.publicKey());

  const tx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: "Pi Testnet"
  })
    .addOperation(
      Operation.payment({
        destination: recipientAddress,
        asset: Asset.native(),
        amount: String(amount)
      })
    )
    .setTimeout(30)
    .build();

  tx.sign(sourceKeypair);
  const submittedTx = await server.submitTransaction(tx);
  const txid = submittedTx.hash;

  const completeRes = await fetch(`${PI_API_BASE}/payments/${created.identifier}/complete`, {
    method: "POST",
    headers: {
      "Authorization": `Key ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ txid })
  });
  const completed = await completeRes.json();
  if (!completeRes.ok) {
    throw new Error(`Complete payment failed: ${JSON.stringify(completed)}`);
  }

  return { recipientAddress, paymentId: created.identifier, txid, status: "completed" };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  const apiKey = process.env.PI_API_KEY;
  const appSeed = process.env.PI_TESTNET_WALLET_SEED;

  if (!apiKey || !appSeed) {
    return res.status(500).json({ error: "Missing PI_API_KEY or PI_TESTNET_WALLET_SEED in Vercel environment variables." });
  }

  const { wallets, amount = "0.01", memo = "Testnet A2U" } = req.body || {};

  if (!Array.isArray(wallets) || wallets.length < 5) {
    return res.status(400).json({ error: "Provide an array of at least 5 unique Testnet wallet addresses in 'wallets'." });
  }

  const uniqueWallets = [...new Set(wallets.map((w) => String(w).trim()).filter(Boolean))];
  if (uniqueWallets.length < 5) {
    return res.status(400).json({ error: "At least 5 unique wallet addresses are required." });
  }

  const results = [];
  for (const recipientAddress of uniqueWallets.slice(0, 5)) {
    const item = await sendSingleA2U({ recipientAddress, amount, memo, apiKey, appSeed });
    results.push(item);
  }

  return res.status(200).json({ ok: true, count: results.length, results });
}