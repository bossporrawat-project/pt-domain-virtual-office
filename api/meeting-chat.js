// PT Domain & Cloud Co., Ltd. — Vercel Serverless Meeting Room Q&A API
// Author: PM ปอนด์ & Bolt (Orchestration + Backend)

const CHAR_META = {
  "pm-pond": { charId: "pm-pond", sender: "PM ปอนด์", role: "Project Manager" },
  lemon: { charId: "lemon", sender: "Lemon", role: "Chief of Staff" },
  guard: { charId: "guard", sender: "Guard", role: "Legal & ICANN Compliance" },
  pixel: { charId: "pixel", sender: "Pixel", role: "Frontend Lead" },
  bolt: { charId: "bolt", sender: "Bolt", role: "Backend Lead" },
  archi: { charId: "archi", sender: "Archi", role: "Database Architect" },
  cloudy: { charId: "cloudy", sender: "Cloudy", role: "DevOps & DNS Infra" },
  fin: { charId: "fin", sender: "Fin (CFO)", role: "Head of Finance" },
  mint: { charId: "mint", sender: "Mint", role: "Accounting & Tax" },
  nova: { charId: "nova", sender: "Nova (CMO)", role: "Head of Marketing" },
  milo: { charId: "milo", sender: "Milo", role: "Copywriter & SEO" },
  sky: { charId: "sky", sender: "Sky", role: "Customer Success" }
};

function computeFinMetrics(state = {}, overridePrice = null, overrideFx = null) {
  const fx = Number(overrideFx || state.fxRate || 34.5);
  const isOp = (state.registrar || "openprovider") === "openprovider";
  const costUsd = isOp ? 10.44 : 11.20;
  const wholesaleThb = costUsd * fx;

  let retailCom = 399;
  if (state.pricingStrategy === "bundle_99") retailCom = 429;
  else if (state.pricingStrategy === "premium_dns") retailCom = 450;
  if (state.customComRetail) retailCom = Number(state.customComRetail);
  if (overridePrice !== null && !Number.isNaN(overridePrice)) retailCom = Number(overridePrice);

  const vat = retailCom * 0.07;
  const customerTotal = retailCom + vat;
  const gatewayFee = customerTotal * 0.0165;
  const netProfit = retailCom - wholesaleThb - gatewayFee;
  const monthlyFee = isOp ? 9.9 * fx : 0;
  const breakEven = netProfit > 0 && monthlyFee > 0 ? Math.ceil(monthlyFee / netProfit) : 0;

  return {
    fx,
    isOp,
    registrarName: isOp ? "Openprovider (ราคาทุนโรงงาน)" : "ResellerClub Prepaid",
    costUsd,
    wholesaleThb: Number(wholesaleThb.toFixed(2)),
    retailCom: Number(retailCom.toFixed(0)),
    vat: Number(vat.toFixed(2)),
    customerTotal: Number(customerTotal.toFixed(2)),
    gatewayFee: Number(gatewayFee.toFixed(2)),
    netProfit: Number(netProfit.toFixed(2)),
    monthlyFee: Number(monthlyFee.toFixed(2)),
    breakEven
  };
}

function buildDeterministicReplies(question, targetHead = "all", state = {}) {
  const q = String(question || "").trim();
  const ql = q.toLowerCase();
  const nums = (q.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  const base = computeFinMetrics(state);
  const replies = [];

  const isStartupCapital = /ทุนเริ่มต้น|ใช้เงิน|งบ|มัดจำ|ลงทุน|เท่าไหร่.*เริ่ม|เริ่ม.*กี่บาท/i.test(q);
  const isFxQuestion = /ดอลลาร์|ค่าเงิน|fx|usd|บาท.*ต่อ.*ดอล/i.test(q);
  const isVolumeTarget = /กี่โดเมน|เป้า|เดือนละ|ยอดขาย|คุ้มทุน/i.test(q);
  const isPriceOrProfit = /ราคา|กำไร|ขาดทุน|ขายที่|ตั้งราคา|ต้นทุน|ถูกกว่า/i.test(q);
  const isTaxQuestion = /ภาษี|vat|หัก ณ ที่จ่าย|wht|ใบกำกับ|นิติบุคคล/i.test(q);
  const isThDomain = /\.th|co\.th|in\.th|thnic|ภ\.พ\.|เอกสาร/i.test(q);
  const isFailureOrRace = /ไม่สำเร็จ|จ่ายเงินแล้ว|ล้มเหลว|ซ้ำ|ค้าง|คืนเงิน|refund|error|พัง|race/i.test(q);
  const isBackendDns = /api|backend|rdap|doh|webhook|dns|nameserver|ssl|cloudflare|openprovider|resellerclub/i.test(q);
  const isDbQuestion = /database|db|ฐานข้อมูล|ตาราง|sql|postgres|schema|ข้อมูล/i.test(q);
  const isTransferQuestion = /ย้าย|transfer|epp|godaddy|namecheap|hostatom/i.test(q);
  const isMarketingQuestion = /หาลูกค้า|การตลาด|โฆษณา|โปร|แคมเปญ|seo|100|เจ้าแรก|ขายยังไง/i.test(q);
  const isFrontendQuestion = /หน้าเว็บ|ui|ux|มือถือ|frontend|ออกแบบ|ตะกร้า|qr/i.test(q);

  // 1. Startup Capital
  if (isStartupCapital || (targetHead === "fin" && /ทุน|เริ่ม/i.test(q))) {
    replies.push({
      ...CHAR_META.fin,
      text: `สรุปงบเริ่มต้นจริงที่บอสต้องเตรียมมี 3 ก้อนครับ:\n1) ค่ามัดจำ/เครดิต Registrar: ถ้าเลือก Openprovider เติมเครดิต ~1,500–2,000฿ + ค่าสมาชิก ~$9.90/เดือน (~342฿) | ถ้าเลือก ResellerClub เติมเครดิต ~3,000฿ (ไม่มีรายเดือน)\n2) ระบบรับเงิน PromptPay QR (Omise / Stripe): ค่าเปิด 0฿ หักค่าธรรมเนียมเฉพาะตอนขายได้ 1.65%\n3) Hosting + PostgreSQL (Vercel + Supabase/Neon): 0฿/เดือน ในช่วงเริ่มต้น\nรวมแล้วใช้ทุนหมุนเวียนเริ่มต้นประมาณ 2,000–3,500 บาท ก็เปิดขายจริงได้ทันทีครับ!`,
      canvasSpeech: "ทุนเริ่มต้น ~2,000–3,500฿ เปิดร้านได้เลย!",
      action: null,
      followups: [
        "ถ้าขาย .com ราคา 399 บาท กี่โดเมนถึงคืนทุน?",
        "ถ้าตั้งราคา .com ที่ 379 บาท จะได้กำไรกี่บาท?"
      ]
    });
    return replies;
  }

  // 2. FX Rate scenario
  if (isFxQuestion && nums.length > 0) {
    const newFx = nums.find((n) => n >= 25 && n <= 45) || 36;
    const sim = computeFinMetrics(state, null, newFx);
    replies.push({
      ...CHAR_META.fin,
      text: `ลองจำลองเรทเงิน USD/THB = ${sim.fx} บาท ให้แล้วครับ (ใช้ ${sim.registrarName}):\n• ต้นทุน .com ($${sim.costUsd}) = ${sim.wholesaleThb} บาท\n• ที่ราคาขาย ${sim.retailCom}฿ + VAT 7% (ค่าธรรมเนียม QR ${sim.gatewayFee}฿)\n• กำไรสุทธิจะเหลือ ${sim.netProfit.toFixed(2)} บาท/โดเมน ${sim.netProfit < 15 ? "(บางมาก แนะนำตั้ง Safety Margin ขาย 419฿+ ครับ)" : "(ยังกำไรปลอดภัยครับ)"}`,
      canvasSpeech: `เรท ${sim.fx}฿ → กำไร ${sim.netProfit.toFixed(0)}฿/โดเมน`,
      action: { label: `⚡ จำลองเรทเงิน ${sim.fx}฿ ในตัวคำนวณ`, type: "set_fx", value: sim.fx },
      followups: [
        "ถ้าตั้งราคา .com ที่ 419 บาท กำไรเท่าไหร่?",
        "วางระบบแจ้งเตือนเวลาดอลลาร์ขึ้นได้ไหม?"
      ]
    });
    return replies;
  }

  // 3. Custom Price / Profit Question
  if ((isPriceOrProfit || targetHead === "fin") && !isTaxQuestion && !isVolumeTarget) {
    const candidatePrice = nums.find((n) => n >= 90 && n <= 3000) || null;
    const sim = computeFinMetrics(state, candidatePrice);
    const diffMarket = 650 - sim.retailCom;
    const actionObj = candidatePrice && candidatePrice >= 350 && candidatePrice <= 650
      ? { label: `⚡ ปรับราคา .com เป็น ${sim.retailCom}฿ ตามที่ถาม`, type: "set_com_price", value: sim.retailCom }
      : null;

    replies.push({
      ...CHAR_META.fin,
      text: `คำนวณราคาขาย .com ที่ ${sim.retailCom} บาท/ปี (${sim.registrarName}, FX ${sim.fx}฿):\n• ต้นทุนจาก Registrar: ${sim.wholesaleThb} ฿ ($${sim.costUsd})\n• ลูกค้าโอนรวม VAT 7%: ${sim.customerTotal} ฿ (หัก PromptPay QR 1.65% = ${sim.gatewayFee} ฿)\n• กำไรสุทธิเข้าบริษัท: ${sim.netProfit >= 0 ? "+" : ""}${sim.netProfit.toFixed(2)} ฿/โดเมน\n${sim.isOp ? `• จุดคุ้มทุนค่าสมาชิก Openprovider (~${sim.monthlyFee}฿/ด.): ${sim.breakEven > 0 ? sim.breakEven + " โดเมน/เดือน" : "ต้องตั้งราคาเกินทุนก่อนครับ"}` : "• ไม่มีค่ารายเดือน กำไรเข้าตั้งแต่วันแรกที่ขายได้"}`,
      canvasSpeech: `ขาย ${sim.retailCom}฿ → กำไร ${sim.netProfit.toFixed(2)}฿`,
      action: actionObj,
      followups: [
        "ต้องใช้เงินทุนเริ่มต้นทั้งหมดกี่บาท?",
        "ถ้าดอลลาร์ขึ้นเป็น 36.5 บาท กำไรเหลือเท่าไหร่?"
      ]
    });
    if (diffMarket > 0 && targetHead === "all") {
      replies.push({
        ...CHAR_META.nova,
        text: `ฝั่งการตลาดเสริมครับ: ที่ ${sim.retailCom}฿ เราถูกกว่าค่าเฉลี่ยเจ้าใหญ่ (~650฿ รวม WHOIS) ถึง ${diffMarket}฿/ปี เอาไปยิงแคมเปญ "ย้ายโดเมนมาที่เรา ประหยัดทันที ${diffMarket}฿/ปี" ได้เลยครับ!`,
        canvasSpeech: `ถูกกว่าเจ้าอื่น ${diffMarket}฿/ปี!`,
        action: null,
        followups: []
      });
    }
    return replies;
  }

  // 4. Volume / Break-even / Target Profit
  if (isVolumeTarget) {
    const targetProfit = nums.find((n) => n >= 1000) || 10000;
    const perDomain = Math.max(1, base.netProfit);
    const needed = Math.ceil((targetProfit + base.monthlyFee) / perDomain);
    replies.push({
      ...CHAR_META.fin,
      text: `ที่กำไรสุทธิปัจจุบัน ${base.netProfit.toFixed(2)}฿/โดเมน (ขาย ${base.retailCom}฿ ผ่าน ${base.registrarName}):\n• จุดคุ้มทุนค่า SaaS รายเดือน: ${base.breakEven || 1} โดเมน/เดือน\n• ถ้าบอสอยากได้กำไรสุทธิเดือนละ ${targetProfit.toLocaleString()} บาท จากค่าโดเมนอย่างเดียว ต้องขายประมาณ ${needed.toLocaleString()} โดเมน/เดือน\n• แต่ถ้าใช้กลยุทธ์พ่วงแพ็กเกจทำเว็บ P.T. Tect Studio (กำไร 4,500฿+/งาน) ขายแค่ 3 โปรเจกต์ก็ทะลุเป้าแล้วครับ!`,
      canvasSpeech: `เป้า ${targetProfit.toLocaleString()}฿ → ~${needed} โดเมน`,
      action: null,
      followups: [
        "เราจะหาลูกค้า 100 เจ้าแรกจากช่องทางไหน?",
        "ถ้าตั้งราคา .com ที่ 449 บาท ต้องขายกี่โดเมน?"
      ]
    });
    return replies;
  }

  // 5. Tax & Accounting
  if (isTaxQuestion || targetHead === "mint") {
    replies.push({
      ...CHAR_META.mint,
      text: `ฝั่งบัญชีและภาษีวาง Flow ไว้ 2 แบบตามประเภทลูกค้าครับ:\n1) ลูกค้าบุคคลทั่วไป: ระบบคำนวณ VAT 7% บวกในหน้า Checkout อัตโนมัติ (เช่น ${base.retailCom}฿ + VAT ${base.vat}฿ = ${base.customerTotal}฿) แล้วส่งออกใบกำกับภาษีแบบย่อทางอีเมล\n2) ลูกค้าบริษัท/คลินิก: เลือกกรอกเลขผู้เสียภาษี + อัปโหลดใบ 50 ทวิ หัก ณ ที่จ่าย 3% (${(base.retailCom * 0.03).toFixed(2)}฿) ระบบบันทึกยอดโอนสุทธิในตาราง domain_orders ให้ทันทีครับ`,
      canvasSpeech: "รองรับ VAT 7% + หัก ณ ที่จ่าย 3%",
      action: { label: "⚡ เปิดโหมดรับโอนบริษัท + WHT 3%", type: "set_payment", value: "promptpay_wht" },
      followups: [
        "ต้องจด VAT เมื่อไหร่ถ้าเพิ่งเริ่ม?",
        "ต้นทุนซื้อโดเมนจากต่างประเทศลงบัญชีรายจ่ายยังไง?"
      ]
    });
    return replies;
  }

  // 6. THNIC .co.th / .in.th & Compliance
  if (isThDomain || targetHead === "guard") {
    replies.push({
      ...CHAR_META.guard,
      text: `สำหรับการจดโดเมนไทย (.co.th / .in.th) ต้องผ่านผู้รับจดที่เป็นพาร์ทเนอร์ของ THNIC ครับ (Openprovider/ResellerClub จด .th ไม่ได้):\n• .in.th (ต้นทุน ~500฿ ขาย ~590฿): บุคคลธรรมดาใช้รูปบัตรประชาชน/พาสปอร์ต 1 ใบ อนุมัติใน 1–24 ชม.\n• .co.th (ต้นทุน ~759฿ ขาย ~850฿): ต้องแนบหนังสือรับรองบริษัท หรือ ภ.พ.20 ที่ชื่อตรงกับโดเมน\n• ข้อควรระวัง ICANN: โดเมนใหม่ทุกตัวติด Transfer Lock 60 วัน และเราจะเปิด WHOIS Privacy ฟรีให้ลูกค้า .com/.net/.ai/.io ทุกคนครับ`,
      canvasSpeech: ".co.th ใช้ ภ.พ.20 / .in.th ใช้บัตร ปชช.",
      action: null,
      followups: [
        "ถ้าลูกค้าย้ายโดเมนมาจาก GoDaddy ต้องทำยังไง?",
        "ตาราง Database เก็บเอกสาร .co.th ไว้ตรงไหน?"
      ]
    });
    return replies;
  }

  // 7. Payment Succeeded but Registration Failed / Race Condition
  if (isFailureOrRace) {
    replies.push({
      ...CHAR_META.bolt,
      text: `เคสสำคัญมากครับ! ถ้าลูกค้าสแกน PromptPay สำเร็จแล้ว แต่ API จดโดเมนเกิด Error (เช่น มีคนตัดหน้าจดไปเสี้ยววินาที หรือเครดิตใน Openprovider ไม่พอ) Backend ของเราจะทำงาน 3 ขั้นตอนอัตโนมัติ:\n1) ใช้ Idempotency Key (gateway_ref) กันตัดเงินซ้ำ และเปลี่ยน payment_status เป็น 'paid_pending_retry'\n2) ถ้าระบบยิง Retry 3 ครั้งแล้วยังไม่สำเร็จ (เช่น โดเมนถูกคนอื่นจดตัดหน้า) จะแจ้งเตือนด่วนเข้า LINE OA ทันที\n3) ระบบเสนอให้ลูกค้าเลือก "เปลี่ยนชื่อโดเมนใหม่ทันทีโดยไม่ต้องจ่ายเพิ่ม" หรือกด "คืนเงินอัตโนมัติผ่าน PromptPay/API" ภายใน 24 ชม. ครับ`,
      canvasSpeech: "มี Idempotency + Retry + คืนเงินอัตโนมัติ",
      action: null,
      followups: [
        "ขอดูโครงสร้าง Database ทั้ง 5 ตารางหน่อย",
        "ระบบเช็คชื่อโดเมนว่างทำงานยังไงไม่ให้โดน Block?"
      ]
    });
    return replies;
  }

  // 8. Database Schema
  if (isDbQuestion || targetHead === "archi") {
    replies.push({
      ...CHAR_META.archi,
      text: `โครงสร้าง PostgreSQL (ไฟล์ database/schema.sql) ออกแบบไว้ 5 ตารางหลักครับ:\n1) users — เก็บข้อมูลลูกค้า, เลขผู้เสียภาษี (tax_id), ที่อยู่ออกบิล\n2) tld_pricing_catalog — เก็บต้นทุน USD, ราคาขายปลีก, ราคาโปร 99฿, และราคาต่ออายุแยกตามนามสกุล\n3) domains — เก็บ domain_name, provider_domain_id, auto_renew, วันหมดอายุ (expires_at) และ nameservers แบบ JSONB\n4) domain_orders — บันทึกประวัติจ่ายเงิน PromptPay/บัตร/WHT, VAT 7%, และ gateway_ref (Unique)\n5) dns_records — เก็บ A, CNAME, MX, TXT, TTL สำหรับให้ลูกค้าแก้ DNS เองบนหน้าเว็บครับ`,
      canvasSpeech: "PostgreSQL 5 ตาราง + JSONB Nameservers",
      action: { label: "⚡ เปิดดูหน้าจอ Database ของ Archi", type: "inspect_char", value: "archi" },
      followups: [
        "ระบบแจ้งเตือนโดเมนใกล้หมดอายุดึงข้อมูลยังไง?",
        "ถ้าลูกค้าสแกนจ่ายเงินแล้ว แต่จดโดเมนไม่สำเร็จ ระบบทำยังไง?"
      ]
    });
    return replies;
  }

  // 9. Domain Transfer
  if (isTransferQuestion) {
    replies.push({
      ...CHAR_META.sky,
      text: `ลูกค้าย้ายโดเมนมาจาก GoDaddy / Namecheap / HostAtom มาที่เราทำได้ใน 3 ขั้นตอนครับ:\n1) ให้ลูกค้าปลด Lock โดเมน (Registrar Lock = OFF) และกดขอรหัส EPP / Auth Code จากเจ้าเดิม\n2) กรอกชื่อโดเมน + EPP Code ในหน้าเว็บเรา จ่ายค่าต่ออายุล่วงหน้า 1 ปี (${base.retailCom}฿) — วันหมดอายุเดิมจะไม่หายและบวกเพิ่มให้ 1 ปีเต็ม!\n3) ระบบยิง Transfer API ไปที่ ${base.isOp ? "Openprovider" : "ResellerClub"} รออนุมัติ 1–5 วัน (หรือกด Approve ลิงก์ยืนยันในอีเมลเพื่อย้ายเสร็จภายใน 30 นาทีครับ)`,
      canvasSpeech: "ย้ายค่ายใช้ EPP Code + วันใช้งานไม่หาย!",
      action: null,
      followups: [
        "เราจะหาลูกค้า 100 เจ้าแรกจากช่องทางไหน?",
        "ถ้าตั้งราคา .com ที่ 399 บาท กำไรกี่บาท?"
      ]
    });
    return replies;
  }

  // 10. Marketing & First 100 Customers
  if (isMarketingQuestion || targetHead === "nova") {
    replies.push({
      ...CHAR_META.nova,
      text: `แผนหาลูกค้า 100 เจ้าแรกของทีมการตลาดแบ่งเป็น 3 ช่องทางครับ:\n1) พ่วงแพ็กเกจทำเว็บ P.T. Tect Studio (โปร .com ปีแรก 99฿): คลินิกทันตกรรม รีสอร์ต และ SME ที่ทำเว็บกับเราอยู่แล้ว ได้ฐานลูกค้าต่ออายุยาวทุกปี\n2) เปรียบเทียบราคาตรงจุดเจ็บ: ยิงคอนเทนต์ "ต่ออายุ .com ปีละ 429฿ vs เจ้าใหญ่ 750฿+ แถมฟรี WHOIS Privacy & ตั้ง DNS ภาษาไทย"\n3) เครื่องมือฟรีดึง Traffic (SEO + Free Tools): ต่อยอดจากหน้าเว็บ Tools ของสตูดิโอ เช่น เครื่องมือเช็ค DNS/WHOIS และตัวช่วยตั้งชื่อโดเมนธุรกิจ AI ครับ`,
      canvasSpeech: "โปร 99฿ พ่วงเว็บ + ย้ำราคาต่ออายุถูก 429฿",
      action: { label: "⚡ ลองเปิดโหมดโปร 99฿ พ่วงเว็บ", type: "set_pricing", value: "bundle_99" },
      followups: [
        "ลูกค้าย้ายโดเมนมาจาก GoDaddy มาที่เราต้องทำยังไง?",
        "ต้องใช้เงินทุนเริ่มต้นทั้งหมดกี่บาท?"
      ]
    });
    return replies;
  }

  // 11. Backend & DNS Infra
  if (isBackendDns || targetHead === "bolt") {
    replies.push({
      ...CHAR_META.bolt,
      text: `ฝั่ง Backend (/api/check และ backend/domain_service.py) ทำงานแบบ 2 ชั้นครับ:\n• ชั้นค้นหาเร็ว: ยิงเช็ค RDAP + Cloudflare DNS-over-HTTPS (ฟรี ไม่เสียโควตา API และเร็ว < 200ms) ถ้าบอสลองค้นหาในแท็บ "เว็บขายโดเมน (Live Demo)" ตอนนี้ ยิง API จริงบน Vercel แล้วครับ\n• ชั้นสั่งจดจริง: เมื่อ PromptPay Webhook ส่ง event 'charge.succeeded' มา ระบบจะยิงไปที่ ${base.isOp ? "Openprovider /v1beta/domains" : "ResellerClub /domains/register.json"} พร้อมเปิด Private WHOIS และชี้ ns1/ns2.pttect-dns.net ให้ทันที`,
      canvasSpeech: "RDAP + Cloudflare DoH < 200ms จดอัตโนมัติ",
      action: { label: "⚡ ไปทดสอบเช็คโดเมนจริงใน Storefront", type: "open_storefront", value: true },
      followups: [
        "ถ้าลูกค้าสแกนจ่ายเงินแล้ว แต่จดโดเมนไม่สำเร็จ ระบบทำยังไง?",
        "ขอดูโครงสร้าง Database ทั้ง 5 ตารางหน่อย"
      ]
    });
    return replies;
  }

  // 12. Frontend & UX
  if (isFrontendQuestion || targetHead === "pixel") {
    replies.push({
      ...CHAR_META.pixel,
      text: `ฝั่ง Frontend ออกแบบให้ลูกค้าปิดการขายได้ใน 3 คลิกครับ:\n1) ช่องค้นหาเดียวเช็คพร้อมกัน 6 นามสกุล (.com, .net, .org, .io, .ai, .in.th) พร้อมป้ายบอกว่าประหยัดกว่าตลาดกี่บาท\n2) ตะกร้า + PromptPay QR ในหน้าเดียว รองรับจอมือถือ 360px ไม่ต้องสลับหลายหน้า\n3) ${state.mvpScope === "full_dns" ? "เปิด Dashboard ให้ลูกค้ากดเพิ่ม/แก้ A, CNAME, TXT Records เองได้ทันทีใน Scope เฟส 1 ครับ" : "เน้นจ่ายเงินเร็วที่สุดก่อน แล้วค่อยเปิด DNS Dashboard ในเฟส 2 ตาม Scope ที่เลือกครับ"}`,
      canvasSpeech: "ค้นหา → สแกน PromptPay จบใน 3 คลิก",
      action: { label: "⚡ ลองเล่นหน้าเว็บจริงที่ Pixel ทำ", type: "open_storefront", value: true },
      followups: [
        "ถ้าตั้งราคา .com ที่ 399 บาท จะได้กำไรกี่บาท?",
        "เราจะหาลูกค้า 100 เจ้าแรกจากช่องทางไหน?"
      ]
    });
    return replies;
  }

  // 13. Fallback targeted to specific head or PM ปอนด์
  if (targetHead !== "all" && CHAR_META[targetHead]) {
    const meta = CHAR_META[targetHead];
    replies.push({
      ...meta,
      text: `${meta.sender} รับทราบคำถาม "${q}" ครับ! ตอนนี้แผนกของเรากำลังทำงานตามแผน (${base.registrarName}, ขาย .com ${base.retailCom}฿, กำไรสุทธิ ${base.netProfit.toFixed(2)}฿/โดเมน) ถ้าบอสต้องการลงรายละเอียดเฉพาะจุด เช่น ตัวเลขต้นทุน ระบบ API โครงสร้างฐานข้อมูล หรือกลยุทธ์หาลูกค้า พิมพ์ถามเจาะจงหรือกดปุ่มคำถามแนะนำด้านบนได้เลยครับ`,
      canvasSpeech: `รับทราบครับบอส! พร้อมตอบทุกเรื่อง`,
      action: null,
      followups: [
        "ต้องใช้เงินทุนเริ่มต้นทั้งหมดกี่บาท?",
        "ถ้าตั้งราคา .com ที่ 379 บาท จะได้กำไรกี่บาท?"
      ]
    });
    return replies;
  }

  // General PM ปอนด์ coordination reply
  replies.push({
    ...CHAR_META["pm-pond"],
    text: `รับทราบคำถาม "${q}" ครับบอส! จากสถานะบริษัทตอนนี้ (${base.registrarName}, ขาย .com ${base.retailCom}฿/ปี, กำไรสุทธิ ${base.netProfit.toFixed(2)}฿/โดเมน) ทุกทีมพร้อมลงลึกให้บอสเลยครับ บอสอยากเจาะลึกฝั่งไหนต่อเลือกกดคำถามแนะนำด้านบน หรือเลือกชื่อหัวหน้าทีมที่ต้องการถามได้เลยครับ`,
    canvasSpeech: "ทุกทีมพร้อมตอบครับบอส!",
    action: null,
    followups: [
      "ต้องใช้เงินทุนเริ่มต้นทั้งหมดกี่บาท?",
      "ถ้าลูกค้าอยากจด .co.th หรือ .in.th ต้องทำยังไง?",
      "เราจะหาลูกค้า 100 เจ้าแรกจากช่องทางไหน?"
    ]
  });
  return replies;
}

async function tryGeminiReply(question, targetHead, state) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const metrics = computeFinMetrics(state);
  const sysPrompt = `You are roleplaying the department heads of "PT Domain & Cloud Co., Ltd.", a real Thai domain reseller company.
Live company state:
- Registrar SaaS: ${metrics.registrarName} ($${metrics.costUsd}/yr for .com)
- FX Rate: ${metrics.fx} THB/USD (Wholesale .com = ${metrics.wholesaleThb} THB)
- Selling price (.com): ${metrics.retailCom} THB/yr (VAT 7% = ${metrics.vat} THB, PromptPay QR fee 1.65% = ${metrics.gatewayFee} THB, Net Profit = ${metrics.netProfit} THB)
- MVP Scope: ${state.mvpScope || "full_dns"}
Target speaker requested by CEO: ${targetHead} (if "all", pick 1-2 most relevant heads from: pm-pond, fin, mint, bolt, pixel, archi, cloudy, nova, milo, sky, guard).

Return ONLY strict JSON matching:
{
  "replies": [
    {
      "charId": "fin",
      "sender": "Fin (CFO)",
      "role": "Head of Finance",
      "text": "concise, practical Thai answer with exact numbers/technical steps",
      "canvasSpeech": "short <= 38 chars Thai summary for 2.5D speech bubble",
      "followups": ["short Thai follow-up question 1", "short Thai follow-up question 2"]
    }
  ]
}`;

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: `${sysPrompt}\n\nCEO Question: ${question}` }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.4 }
        })
      }
    );
    if (!resp.ok) return null;
    const data = await resp.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    const parsed = JSON.parse(rawText);
    if (Array.isArray(parsed.replies) && parsed.replies.length > 0) {
      return parsed.replies;
    }
  } catch (_) {
    return null;
  }
  return null;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (_) {
      body = {};
    }
  }
  const question = String(body?.question || "").trim();
  const targetHead = String(body?.targetHead || "all");
  const state = body?.companyState || {};

  if (!question) {
    return res.status(400).json({ error: "Missing question in request body" });
  }

  const aiReplies = await tryGeminiReply(question, targetHead, state);
  if (aiReplies) {
    return res.status(200).json({ source: "gemini_2_5_flash", replies: aiReplies });
  }

  const replies = buildDeterministicReplies(question, targetHead, state);
  return res.status(200).json({ source: "deterministic_engine", replies });
}
