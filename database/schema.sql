-- ============================================================================
-- PT Domain & Cloud Co., Ltd. — Production PostgreSQL Schema
-- Author: Archi (Database Architect)
-- Purpose: Multi-registrar domain reseller platform (Openprovider / ResellerClub)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users & Billing Profiles (รองรับบุคคลธรรมดาและนิติบุคคล/หัก ณ ที่จ่าย)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(32),
    tax_id VARCHAR(20),
    company_name VARCHAR(255),
    billing_address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. TLD Pricing Catalog (เทียบต้นทุน Registrar, ราคาขายปลีก และโปรพ่วงทำเว็บ)
CREATE TABLE IF NOT EXISTS tld_pricing_catalog (
    tld VARCHAR(32) PRIMARY KEY,
    registry_cost_usd NUMERIC(10, 2) NOT NULL,
    registrar_provider VARCHAR(64) NOT NULL DEFAULT 'openprovider',
    wholesale_thb NUMERIC(10, 2) NOT NULL,
    retail_thb NUMERIC(10, 2) NOT NULL,
    promo_first_year_thb NUMERIC(10, 2),
    renewal_thb NUMERIC(10, 2) NOT NULL,
    free_whois_privacy BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Registered Domains (เก็บสถานะโดเมน, Provider ID, วันหมดอายุ และ Nameservers)
CREATE TABLE IF NOT EXISTS domains (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    domain_name VARCHAR(255) NOT NULL UNIQUE,
    tld VARCHAR(32) NOT NULL REFERENCES tld_pricing_catalog(tld),
    provider_domain_id VARCHAR(128),
    status VARCHAR(32) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'active', 'expiring_soon', 'expired', 'transferring', 'suspended')),
    auto_renew BOOLEAN NOT NULL DEFAULT TRUE,
    whois_privacy BOOLEAN NOT NULL DEFAULT TRUE,
    nameservers JSONB NOT NULL DEFAULT '["ns1.pttect-dns.net", "ns2.pttect-dns.net"]'::jsonb,
    registered_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_domains_user_id ON domains(user_id);
CREATE INDEX IF NOT EXISTS idx_domains_status_expires ON domains(status, expires_at);

-- 4. Domain Orders & Payment Ledger (PromptPay QR / Card / Bank Transfer + VAT 7%)
CREATE TABLE IF NOT EXISTS domain_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    domain_name VARCHAR(255) NOT NULL,
    order_type VARCHAR(32) NOT NULL
        CHECK (order_type IN ('register', 'renew', 'transfer', 'bundle_promo')),
    amount_thb NUMERIC(10, 2) NOT NULL,
    vat_thb NUMERIC(10, 2) NOT NULL,
    net_total_thb NUMERIC(10, 2) NOT NULL,
    payment_method VARCHAR(32) NOT NULL
        CHECK (payment_method IN ('promptpay_qr', 'credit_card', 'bank_transfer_wht')),
    payment_status VARCHAR(32) NOT NULL DEFAULT 'awaiting_payment'
        CHECK (payment_status IN ('awaiting_payment', 'paid', 'provisioned', 'failed', 'refunded')),
    gateway_ref VARCHAR(128) UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_domain_orders_user_status ON domain_orders(user_id, payment_status);

-- 5. Managed DNS Records (ให้ลูกค้าจัดการ A, AAAA, CNAME, MX, TXT ผ่านหน้าเว็บ)
CREATE TABLE IF NOT EXISTS dns_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    domain_id UUID NOT NULL REFERENCES domains(id) ON DELETE CASCADE,
    record_type VARCHAR(16) NOT NULL
        CHECK (record_type IN ('A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV')),
    host VARCHAR(255) NOT NULL DEFAULT '@',
    value TEXT NOT NULL,
    ttl INTEGER NOT NULL DEFAULT 3600 CHECK (ttl >= 60 AND ttl <= 86400),
    priority INTEGER,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dns_records_domain_id ON dns_records(domain_id);

-- ============================================================================
-- Seed Data: Default TLD Catalog (FX Rate Baseline: 34.5 THB/USD, Openprovider)
-- ============================================================================
INSERT INTO tld_pricing_catalog (
    tld, registry_cost_usd, registrar_provider, wholesale_thb,
    retail_thb, promo_first_year_thb, renewal_thb, free_whois_privacy, is_active
) VALUES
    ('.com',   10.44, 'openprovider',  360.18,  399.00,   99.00,  429.00, TRUE, TRUE),
    ('.net',   11.65, 'openprovider',  401.93,  449.00,  199.00,  469.00, TRUE, TRUE),
    ('.org',   10.95, 'openprovider',  377.78,  439.00,  199.00,  459.00, TRUE, TRUE),
    ('.io',    36.00, 'openprovider', 1242.00, 1390.00, 1190.00, 1450.00, TRUE, TRUE),
    ('.ai',    68.00, 'openprovider', 2346.00, 2590.00, 2490.00, 2650.00, TRUE, TRUE),
    ('.co.th', 22.00, 'thnic_partner', 759.00,  850.00,  790.00,  850.00, FALSE, TRUE),
    ('.in.th', 14.50, 'thnic_partner', 500.25,  590.00,  490.00,  590.00, FALSE, TRUE)
ON CONFLICT (tld) DO UPDATE SET
    registry_cost_usd    = EXCLUDED.registry_cost_usd,
    registrar_provider   = EXCLUDED.registrar_provider,
    wholesale_thb        = EXCLUDED.wholesale_thb,
    retail_thb           = EXCLUDED.retail_thb,
    promo_first_year_thb = EXCLUDED.promo_first_year_thb,
    renewal_thb          = EXCLUDED.renewal_thb,
    free_whois_privacy   = EXCLUDED.free_whois_privacy,
    is_active            = EXCLUDED.is_active,
    updated_at           = NOW();
