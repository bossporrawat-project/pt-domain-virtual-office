"""
PT Domain & Cloud Co., Ltd. — Core Domain Reseller API Service
Author: Bolt (Backend Lead)
Stack: FastAPI + httpx (RDAP / Cloudflare DoH + Openprovider / ResellerClub Wrapper)
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Literal, Optional

import httpx
from fastapi import FastAPI, Header, HTTPException, Request
from pydantic import BaseModel, Field

app = FastAPI(title="PT Domain Reseller Backend", version="1.0.0")

# Runtime configuration (dynamically switchable by Executive decision)
REGISTRAR_PROVIDER = os.getenv("REGISTRAR_PROVIDER", "openprovider")  # "openprovider" | "resellerclub"
OPENPROVIDER_API_BASE = os.getenv("OPENPROVIDER_API_BASE", "https://api.openprovider.eu/v1beta")
RESELLERCLUB_API_BASE = os.getenv("RESELLERCLUB_API_BASE", "https://httpapi.com/api")
FX_RATE_THB = Decimal(os.getenv("FX_RATE_THB", "34.50"))
VAT_RATE = Decimal("0.07")

# Baseline catalog synced with database/schema.sql
TLD_CATALOG: dict[str, dict[str, Any]] = {
    ".com": {"cost_usd": Decimal("10.44"), "retail_thb": Decimal("399.00"), "promo_thb": Decimal("99.00")},
    ".net": {"cost_usd": Decimal("11.65"), "retail_thb": Decimal("449.00"), "promo_thb": Decimal("199.00")},
    ".org": {"cost_usd": Decimal("10.95"), "retail_thb": Decimal("439.00"), "promo_thb": Decimal("199.00")},
    ".io": {"cost_usd": Decimal("36.00"), "retail_thb": Decimal("1390.00"), "promo_thb": Decimal("1190.00")},
    ".ai": {"cost_usd": Decimal("68.00"), "retail_thb": Decimal("2590.00"), "promo_thb": Decimal("2490.00")},
    ".co.th": {"cost_usd": Decimal("22.00"), "retail_thb": Decimal("850.00"), "promo_thb": Decimal("790.00")},
    ".in.th": {"cost_usd": Decimal("14.50"), "retail_thb": Decimal("590.00"), "promo_thb": Decimal("490.00")},
}


class PricingRequest(BaseModel):
    tld: str = Field(..., examples=[".com"])
    provider: Literal["openprovider", "resellerclub"] = "openprovider"
    payment_method: Literal["promptpay_qr", "credit_card", "bank_transfer_wht"] = "promptpay_qr"
    is_web_bundle: bool = False
    custom_retail_thb: Optional[Decimal] = None


class PromptPayWebhookPayload(BaseModel):
    event: Literal["charge.succeeded", "charge.failed"]
    gateway_ref: str
    order_id: str
    domain_name: str
    customer_email: str
    amount_paid_thb: Decimal
    nameservers: list[str] = Field(default_factory=lambda: ["ns1.pttect-dns.net", "ns2.pttect-dns.net"])


class RegistrarClient:
    """Unified white-label registrar wrapper for Openprovider and ResellerClub."""

    def __init__(self, provider: str = REGISTRAR_PROVIDER) -> None:
        self.provider = provider
        self.openprovider_token = os.getenv("OPENPROVIDER_TOKEN", "")
        self.resellerclub_auth_userid = os.getenv("RESELLERCLUB_USERID", "")
        self.resellerclub_api_key = os.getenv("RESELLERCLUB_API_KEY", "")

    async def check_availability(self, domain_name: str) -> dict[str, Any]:
        """
        Check live domain availability using RDAP first, falling back to Cloudflare DoH.
        Returns normalized availability status and evidence.
        """
        clean_domain = domain_name.strip().lower()
        async with httpx.AsyncClient(timeout=6.0) as client:
            # 1. RDAP authoritative lookup
            try:
                rdap_resp = await client.get(
                    f"https://rdap.org/domain/{clean_domain}",
                    headers={"Accept": "application/rdap+json"},
                )
                if rdap_resp.status_code == 404:
                    return {
                        "domain": clean_domain,
                        "available": True,
                        "source": "rdap",
                        "message": "Domain is available for registration",
                    }
                if rdap_resp.status_code == 200:
                    data = rdap_resp.json()
                    return {
                        "domain": clean_domain,
                        "available": False,
                        "source": "rdap",
                        "registrar": data.get("ldhName", clean_domain),
                        "message": "Domain already registered",
                    }
            except httpx.HTTPError:
                pass

            # 2. Cloudflare DNS-over-HTTPS NS record fallback
            doh_resp = await client.get(
                "https://cloudflare-dns.com/dns-query",
                params={"name": clean_domain, "type": "NS"},
                headers={"Accept": "application/dns-json"},
            )
            doh_data = doh_resp.json()
            status_code = doh_data.get("Status")
            has_answers = bool(doh_data.get("Answer"))
            is_available = (status_code == 3) and not has_answers
            return {
                "domain": clean_domain,
                "available": is_available,
                "source": "cloudflare_doh",
                "dns_status": status_code,
                "message": "Available (NXDOMAIN)" if is_available else "Registered (Active DNS)",
            }

    async def register_domain(
        self,
        domain_name: str,
        customer_email: str,
        nameservers: list[str],
        years: int = 1,
    ) -> dict[str, Any]:
        """Provision a newly paid domain via Openprovider /v1/domains or ResellerClub."""
        parts = domain_name.split(".", 1)
        if len(parts) != 2:
            raise ValueError(f"Invalid domain format: {domain_name}")
        sld, tld = parts[0], parts[1]

        if self.provider == "openprovider":
            payload = {
                "domain": {"name": sld, "extension": tld},
                "period": years,
                "owner_handle": os.getenv("OPENPROVIDER_DEFAULT_HANDLE", "PT_OWNER_01"),
                "tech_handle": os.getenv("OPENPROVIDER_DEFAULT_HANDLE", "PT_OWNER_01"),
                "billing_handle": os.getenv("OPENPROVIDER_DEFAULT_HANDLE", "PT_OWNER_01"),
                "is_private_whois_enabled": True,
                "autorenew": "on",
                "name_servers": [{"name": ns} for ns in nameservers],
                "additional_data": {"customer_email": customer_email},
            }
            if self.openprovider_token:
                async with httpx.AsyncClient(timeout=12.0) as client:
                    resp = await client.post(
                        f"{OPENPROVIDER_API_BASE}/domains",
                        json=payload,
                        headers={"Authorization": f"Bearer {self.openprovider_token}"},
                    )
                    resp.raise_for_status()
                    return {"provider": "openprovider", "live": True, "response": resp.json()}

            return {
                "provider": "openprovider",
                "live": False,
                "endpoint": f"POST {OPENPROVIDER_API_BASE}/domains",
                "payload": payload,
                "provider_domain_id": f"op_{sld}_{tld}_{int(datetime.now(timezone.utc).timestamp())}",
            }

        # ResellerClub fallback
        rc_params = {
            "auth-userid": self.resellerclub_auth_userid or "DEMO_RESELLER_ID",
            "api-key": self.resellerclub_api_key or "DEMO_API_KEY",
            "domain-name": domain_name,
            "years": years,
            "ns": nameservers,
            "purchase-privacy": "true",
            "protect-privacy": "true",
        }
        return {
            "provider": "resellerclub",
            "live": False,
            "endpoint": f"POST {RESELLERCLUB_API_BASE}/domains/register.json",
            "payload": rc_params,
            "provider_domain_id": f"rc_{sld}_{tld}_{int(datetime.now(timezone.utc).timestamp())}",
        }


def calculate_pricing(req: PricingRequest) -> dict[str, Any]:
    """Compute wholesale cost, payment gateway fee, VAT 7%, and net margin in THB."""
    tld_key = req.tld if req.tld.startswith(".") else f".{req.tld}"
    entry = TLD_CATALOG.get(tld_key)
    if not entry:
        raise HTTPException(status_code=404, detail=f"Unsupported TLD: {tld_key}")

    # Openprovider gives at-cost registry rate; ResellerClub adds ~7.3% reseller tier markup
    cost_usd = entry["cost_usd"]
    if req.provider == "resellerclub":
        cost_usd = (cost_usd * Decimal("1.0728")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    wholesale_thb = (cost_usd * FX_RATE_THB).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    selling_ex_vat = req.custom_retail_thb or (entry["promo_thb"] if req.is_web_bundle else entry["retail_thb"])
    vat_thb = (selling_ex_vat * VAT_RATE).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    customer_total_thb = (selling_ex_vat + vat_thb).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    fee_rate = {
        "promptpay_qr": Decimal("0.0165"),
        "credit_card": Decimal("0.0365"),
        "bank_transfer_wht": Decimal("0.0000"),
    }[req.payment_method]
    gateway_fee_thb = (customer_total_thb * fee_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    net_profit_thb = (selling_ex_vat - wholesale_thb - gateway_fee_thb).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    return {
        "tld": tld_key,
        "provider": req.provider,
        "cost_usd": float(cost_usd),
        "fx_rate_thb": float(FX_RATE_THB),
        "wholesale_thb": float(wholesale_thb),
        "retail_ex_vat_thb": float(selling_ex_vat),
        "vat_7_pct_thb": float(vat_thb),
        "customer_total_thb": float(customer_total_thb),
        "gateway_fee_thb": float(gateway_fee_thb),
        "net_profit_thb": float(net_profit_thb),
    }


@app.get("/api/domains/check")
async def check_domain(domain: str) -> dict[str, Any]:
    client = RegistrarClient()
    return await client.check_availability(domain)


@app.post("/api/pricing/calculate")
async def pricing_endpoint(payload: PricingRequest) -> dict[str, Any]:
    return calculate_pricing(payload)


@app.post("/api/webhooks/promptpay")
async def promptpay_webhook(
    payload: PromptPayWebhookPayload,
    request: Request,
    x_webhook_signature: Optional[str] = Header(default=None),
) -> dict[str, Any]:
    """
    Triggered by Omise / Stripe PromptPay QR payment webhook.
    Automatically registers the domain via Openprovider/ResellerClub and provisions default DNS.
    """
    if payload.event != "charge.succeeded":
        return {"status": "ignored", "reason": f"Unhandled event {payload.event}"}

    registrar = RegistrarClient()
    registration_result = await registrar.register_domain(
        domain_name=payload.domain_name,
        customer_email=payload.customer_email,
        nameservers=payload.nameservers,
        years=1,
    )

    now = datetime.now(timezone.utc)
    default_dns_records = [
        {"type": "A", "host": "@", "value": "76.76.21.21", "ttl": 3600},
        {"type": "CNAME", "host": "www", "value": "cname.pttect-dns.net", "ttl": 3600},
        {"type": "TXT", "host": "@", "value": "v=spf1 include:_spf.pttect-dns.net ~all", "ttl": 3600},
    ]

    return {
        "status": "provisioned",
        "order_id": payload.order_id,
        "gateway_ref": payload.gateway_ref,
        "signature_present": bool(x_webhook_signature),
        "domain_name": payload.domain_name,
        "registered_at": now.isoformat(),
        "expires_at": (now + timedelta(days=365)).isoformat(),
        "registrar_result": registration_result,
        "provisioned_dns_records": default_dns_records,
    }
