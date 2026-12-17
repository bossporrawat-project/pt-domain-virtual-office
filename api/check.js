// PT Domain & Cloud Co., Ltd. — Vercel Serverless Domain Check & Pricing API
// Author: Bolt (Backend Lead)

const TLD_PRICING = {
  ".com": { opUsd: 10.44, rcUsd: 11.20, retailThb: 399, promoThb: 99 },
  ".net": { opUsd: 11.65, rcUsd: 12.60, retailThb: 449, promoThb: 199 },
  ".org": { opUsd: 10.95, rcUsd: 12.10, retailThb: 439, promoThb: 199 },
  ".io": { opUsd: 36.00, rcUsd: 39.50, retailThb: 1390, promoThb: 1190 },
  ".ai": { opUsd: 68.00, rcUsd: 74.00, retailThb: 2590, promoThb: 2490 },
  ".in.th": { opUsd: 14.50, rcUsd: 15.20, retailThb: 590, promoThb: 490 },
  ".co.th": { opUsd: 22.00, rcUsd: 23.50, retailThb: 850, promoThb: 790 }
};

const FX_RATE_THB = 34.5;

function getPricingForDomain(domain) {
  const lower = domain.toLowerCase();
  const matchedTld = Object.keys(TLD_PRICING).find((t) => lower.endsWith(t)) || ".com";
  const row = TLD_PRICING[matchedTld];
  return {
    tld: matchedTld,
    openprovider_usd: row.opUsd,
    resellerclub_usd: row.rcUsd,
    fx_rate_thb: FX_RATE_THB,
    wholesale_thb_op: Number((row.opUsd * FX_RATE_THB).toFixed(2)),
    retail_thb: row.retailThb,
    promo_bundle_thb: row.promoThb
  };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const rawDomain = String(req.query?.domain || "").trim().toLowerCase();
  if (!rawDomain || !rawDomain.includes(".")) {
    return res.status(400).json({
      error: "Missing or invalid domain query parameter (e.g. ?domain=pttect.com)"
    });
  }

  const pricing = getPricingForDomain(rawDomain);

  // 1. Try RDAP authoritative lookup first (non-.th TLDs generally work fast)
  if (!rawDomain.endsWith(".th")) {
    try {
      const rdapResp = await fetch(`https://rdap.org/domain/${encodeURIComponent(rawDomain)}`, {
        headers: { Accept: "application/rdap+json" },
        signal: AbortSignal.timeout(3500)
      });
      if (rdapResp.status === 404) {
        return res.status(200).json({
          domain: rawDomain,
          available: true,
          source: "Vercel API / RDAP (Live)",
          detail: "ว่าง — จดทะเบียนได้ทันที",
          pricing
        });
      }
      if (rdapResp.status === 200) {
        return res.status(200).json({
          domain: rawDomain,
          available: false,
          source: "Vercel API / RDAP (Live)",
          detail: "มีผู้จดทะเบียนแล้ว",
          pricing
        });
      }
    } catch (_) {
      // Fallback to Cloudflare DoH below
    }
  }

  // 2. Cloudflare DNS-over-HTTPS NS check
  try {
    const dohResp = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(rawDomain)}&type=NS`,
      {
        headers: { Accept: "application/dns-json" },
        signal: AbortSignal.timeout(3500)
      }
    );
    if (dohResp.ok) {
      const data = await dohResp.json();
      const hasAnswer = Array.isArray(data.Answer) && data.Answer.length > 0;
      const available = data.Status === 3 && !hasAnswer;
      return res.status(200).json({
        domain: rawDomain,
        available,
        source: "Vercel API / Cloudflare DoH (Live)",
        detail: available ? "ว่าง — จดทะเบียนได้ทันที" : "มีผู้จดทะเบียนแล้ว (พบ DNS Zone)",
        pricing
      });
    }
  } catch (err) {
    return res.status(502).json({
      domain: rawDomain,
      error: "Upstream DNS/RDAP lookup failed",
      message: err instanceof Error ? err.message : "Unknown error",
      pricing
    });
  }

  return res.status(502).json({
    domain: rawDomain,
    error: "Could not verify domain availability",
    pricing
  });
}
