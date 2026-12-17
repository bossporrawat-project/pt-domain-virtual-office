// PT Domain & Cloud Co., Ltd. — Vercel Serverless Boss Command & Meeting Room Q&A API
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

function inferAssignee(question, targetHead) {
  if (targetHead && targetHead !== "all" && CHAR_META[targetHead]) return targetHead;
  if (/คูปอง|coupon|ส่วนลด|ตาราง|database|db|sql|postgres|schema/i.test(question)) return "archi";
  if (/bulk|ชุดใหญ่|ui|หน้าเว็บ|ปุ่ม|ฟอร์ม|สี|ธีม|frontend/i.test(question)) return "pixel";
  if (/api|backend|webhook|rdap|endpoint|จ่ายเงิน|promptpay/i.test(question)) return "bolt";
  if (/rate limit|dns|ssl|line|แจ้งเตือน|server|devops|ป้องกันบอท/i.test(question)) return "cloudy";
  if (/ราคา|กำไร|ทุน|fx|ค่าเงิน|งบ|บาท/i.test(question)) return "fin";
  if (/ภาษี|vat|หัก ณ ที่จ่าย|wht|ใบกำกับ/i.test(question)) return "mint";
  if (/ตลาด|แคมเปญ|โฆษณา|ลูกค้า|โปร|seo/i.test(question)) return "nova";
  if (/ย้าย|transfer|epp/i.test(question)) return "sky";
  if (/กฎหมาย|icann|pdpa|\.th|co\.th|in\.th/i.test(question)) return "guard";
  return "pm-pond";
}

function buildDeterministicResponse(question, targetHead = "all", state = {}) {
  const q = String(question || "").trim();
  const nums = (q.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  const base = computeFinMetrics(state);
  const replies = [];
  let taskMutation = null;

  // Check if Boss is giving a work order / command
  const isCommand = /^(สั่ง|ให้|เพิ่ม|แก้|เปลี่ยน|ทำ|สร้าง|ล็อก|ปรับ|เปิด|ปิด|ใส่)/i.test(q) ||
    /(สั่ง\s*(archi|pixel|bolt|fin|nova|cloudy|guard|mint|pm)|เพิ่มตาราง|เพิ่มฟีเจอร์|เพิ่มระบบ|ล็อกราคา|แก้โค้ด)/i.test(q);

  const isStatusReport = /สรุปงาน|ความคืบหน้า|ใครทำอะไร|สถานะทุกแผนก|status/i.test(q);
  const isCompareRegistrar = /เทียบ.*openprovider.*resellerclub|openprovider.*vs.*resellerclub|เลือกเจ้าไหนดี/i.test(q);

  // A. Boss Work Orders (Commands that mutate live tasks, code, and approval queue)
  if (isCommand) {
    if (/คูปอง|coupon|ส่วนลด/i.test(q)) {
      taskMutation = {
        assignTo: "archi",
        taskTitle: q,
        codePatchType: "add_coupons_table",
        deliverableTitle: "ตาราง discount_coupons (PostgreSQL)"
      };
      replies.push({
        ...CHAR_META["pm-pond"],
        text: `รับทราบคำสั่งครับบอส! ผมจ่ายงานให้ Archi (Database) เพิ่มตาราง discount_coupons และให้ Bolt เตรียม API เช็คโค้ดส่วนลดต่อเลยครับ`,
        canvasSpeech: "สั่งทีม DB เพิ่มตารางคูปองแล้วครับ!",
        followups: ["เปิดดูโค้ด SQL ที่ Archi เพิ่งเพิ่ม", "สรุปงานทุกแผนกตอนนี้ให้ฟังหน่อย"]
      });
      replies.push({
        ...CHAR_META.archi,
        text: `Archi รับงานครับ! กำลังรัน DDL สร้างตาราง discount_coupons (code, discount_type, discount_value, max_uses, expires_at) เพิ่มเข้า database/schema.sql และส่งเข้าคิวรอบอสตรวจรับงานครับ`,
        canvasSpeech: "กำลังเพิ่มตาราง discount_coupons...",
        action: { label: "👁️ ดูโค้ด SQL ใหม่ที่ Archi กำลังเขียน", type: "inspect_char", value: "archi" },
        followups: []
      });
      return { replies, taskMutation };
    }

    if (/bulk|ชุดใหญ่|หลายโดเมน|ทีเดียวหลายชื่อ/i.test(q)) {
      taskMutation = {
        assignTo: "pixel",
        taskTitle: q,
        codePatchType: "add_bulk_search_ui",
        deliverableTitle: "ระบบค้นหาโดเมนชุดใหญ่ (Bulk Search UI + API)"
      };
      replies.push({
        ...CHAR_META.pixel,
        text: `Pixel รับคำสั่งครับบอส! เพิ่ม <BulkDomainTextarea /> ให้วางรายชื่อโดเมนทีละ 20 ชื่อในกล่องเดียว และเชื่อมกับ Bolt ยิง Promise.all ผ่าน RDAP/DoH แล้วครับ`,
        canvasSpeech: "กำลังสร้างหน้า Bulk Search 20 ชื่อ...",
        action: { label: "👁️ ดูโค้ด Component ใหม่ของ Pixel", type: "inspect_char", value: "pixel" },
        followups: ["ถ้าลูกค้าสแกนจ่ายเงินแล้ว แต่จดโดเมนไม่สำเร็จ ระบบทำยังไง?"]
      });
      return { replies, taskMutation };
    }

    if (/ล็อกราคา|ตั้งราคา|ปรับราคา|เปลี่ยนราคา|99฿|399/i.test(q) && /399|99|429|450/i.test(q)) {
      const targetPrice = nums.find((n) => n >= 350 && n <= 650) || 399;
      const useBundle = /99/.test(q);
      taskMutation = {
        assignTo: "fin",
        taskTitle: q,
        codePatchType: useBundle ? "lock_399_bundle99" : "set_com_price",
        value: targetPrice,
        deliverableTitle: `ล็อกตารางราคา .com ${targetPrice}฿ ${useBundle ? "+ โปรพ่วงเว็บ 99฿" : ""}`
      };
      const sim = computeFinMetrics(state, targetPrice);
      replies.push({
        ...CHAR_META.fin,
        text: `รับทราบครับบอส! Fin อัปเดตตารางราคา .com เป็น ${sim.retailCom}฿/ปี (กำไรสุทธิ +${sim.netProfit.toFixed(2)}฿/โดเมน)${useBundle ? " พร้อมตั้งโปรปีแรก 99฿ สำหรับลูกค้าที่ทำเว็บกับ P.T. Tect Studio" : ""} และซิงค์เข้าแค็ตตาล็อกแล้วครับ`,
        canvasSpeech: `ล็อกราคา ${sim.retailCom}฿ แล้วครับ!`,
        action: { label: "👁️ ตรวจตารางกำไรที่ Fin อัปเดต", type: "inspect_char", value: "fin" },
        followups: ["สรุปงานทุกแผนกตอนนี้ให้ฟังหน่อย"]
      });
      return { replies, taskMutation };
    }

    if (/rate limit|กันบอท|line|แจ้งเตือน|cron/i.test(q)) {
      taskMutation = {
        assignTo: "cloudy",
        taskTitle: q,
        codePatchType: "add_rate_limit_api",
        deliverableTitle: "Rate Limiter + LINE OA Alert Automation"
      };
      replies.push({
        ...CHAR_META.cloudy,
        text: `Cloudy รับคำสั่งครับบอส! ตั้ง Rate Limit 30 req/min ต่อ IP ป้องกันบอทกวาด API และผูก Webhook แจ้งเตือนเข้า LINE OA อัตโนมัติเมื่อโดเมนใกล้หมดอายุหรือจดไม่สำเร็จแล้วครับ`,
        canvasSpeech: "ตั้ง Rate Limit + LINE OA Alert แล้ว!",
        action: { label: "👁️ ดูงานของ Cloudy", type: "inspect_char", value: "cloudy" },
        followups: []
      });
      return { replies, taskMutation };
    }

    // Generic custom command routed to inferred employee
    const assignee = inferAssignee(q, targetHead);
    const meta = CHAR_META[assignee] || CHAR_META["pm-pond"];
    taskMutation = {
      assignTo: assignee,
      taskTitle: q,
      codePatchType: "custom_task",
      deliverableTitle: q
    };
    replies.push({
      ...CHAR_META["pm-pond"],
      text: `รับทราบคำสั่ง "${q}" ครับบอส! ผมสร้าง Task มอบหมายให้ ${meta.sender} (${meta.role}) รับไปทำทันที เมื่อเสร็จจะส่งเข้าแท็บ "📋 สั่งงาน & ตรวจรับงาน" ให้บอสตรวจครับ`,
      canvasSpeech: `มอบหมายงานให้ ${meta.sender} แล้ว!`,
      action: { label: "📋 เปิดดูคิวงานที่เพิ่งสั่ง", type: "open_tasks", value: true },
      followups: ["สรุปงานทุกแผนกตอนนี้ให้ฟังหน่อย"]
    });
    if (assignee !== "pm-pond") {
      replies.push({
        ...meta,
        text: `${meta.sender} รับงาน "${q}" แล้วครับ! กำลังอัปเดตงานบนโต๊ะของผมและเตรียมส่งให้บอสตรวจรับครับ`,
        canvasSpeech: `กำลังทำงานที่บอสสั่ง...`,
        action: { label: `👁️ ดูหน้าจอทำงานของ ${meta.sender}`, type: "inspect_char", value: assignee },
        followups: []
      });
    }
    return { replies, taskMutation };
  }

  // B. Executive Status Summary
  if (isStatusReport) {
    replies.push({
      ...CHAR_META["pm-pond"],
      text: `สรุปความคืบหน้าทุกแผนกให้บอสครับ:\n1) Engineering (Pixel / Bolt / Archi / Cloudy): โครงสร้าง DB 5 ตาราง + API เช็คโดเมน (/api/check) + PromptPay Webhook พร้อมแล้ว รอบอสตรวจรับและสั่งฟีเจอร์เสริมครับ\n2) การเงิน (Fin / Mint): สรุปโมเดล ${base.registrarName} ต้นทุน ${base.wholesaleThb}฿ ราคาขาย ${base.retailCom}฿ กำไรสุทธิ ${base.netProfit.toFixed(2)}฿ พร้อม Flow VAT 7% + หัก ณ ที่จ่าย 3%\n3) การตลาด & กฎหมาย (Nova / Milo / Sky / Guard): เตรียมตารางเทียบคู่แข่ง + แคมเปญพ่วงทำเว็บ 99฿ + เงื่อนไข .co.th/.in.th ครบครับ`,
      canvasSpeech: "ทุกแผนกพร้อม — รอบอสสั่ง/ตรวจงาน!",
      action: { label: "📋 ไปแท็บตรวจรับงานจากทุกทีม", type: "open_tasks", value: true },
      followups: [
        "ต้องใช้เงินทุนเริ่มต้นทั้งหมดกี่บาท?",
        "สั่ง Archi: เพิ่มตาราง coupons โค้ดส่วนลดใน Database",
        "เทียบ Openprovider vs ResellerClub แบบชัดๆ"
      ]
    });
    return { replies, taskMutation };
  }

  // C. Openprovider vs ResellerClub comparison
  if (isCompareRegistrar) {
    replies.push({
      ...CHAR_META.fin,
      text: `เทียบ 2 เจ้าหลักที่ทีมคัดมาให้บอสครับ:\n• Openprovider Membership: ต้นทุน .com $10.44 (~360฿) ถูกสุดเท่าทุนโรงงาน เหมาะทำราคา 399฿ แข่งตลาด แต่มีค่ารายเดือน $9.90 (~342฿/ด.) จุดคุ้มทุนอยู่ที่ ~11 โดเมน/เดือน\n• ResellerClub Prepaid: ต้นทุน .com ~$11.20 (~386฿) ไม่มีค่ารายเดือน เติมเครดิต ~3,000฿ เก็บไว้ตัดยอด เหมาะกับช่วงเริ่มต้นที่ยังไม่อยากมี Fix Cost รายเดือนครับ`,
      canvasSpeech: "Openprovider ถูกกว่า ~26฿/โดเมน",
      followups: [
        "ต้องใช้เงินทุนเริ่มต้นทั้งหมดกี่บาท?",
        "ถ้าตั้งราคา .com ที่ 379 บาท จะได้กำไรกี่บาท?"
      ]
    });
    return { replies, taskMutation };
  }

  // D. Standard Expert Q&A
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

  if (isStartupCapital || (targetHead === "fin" && /ทุน|เริ่ม/i.test(q))) {
    replies.push({
      ...CHAR_META.fin,
      text: `สรุปงบเริ่มต้นจริงที่บอสต้องเตรียมมี 3 ก้อนครับ:\n1) ค่ามัดจำ Registrar: Openprovider เติมเครดิต ~1,500–2,000฿ + ค่าสมาชิก ~$9.90/เดือน (~342฿) | ResellerClub เติมเครดิต ~3,000฿ (ไม่มีรายเดือน)\n2) PromptPay QR (Omise/Stripe): ค่าเปิด 0฿ หักค่าธรรมเนียมเฉพาะตอนขายได้ 1.65%\n3) Hosting + PostgreSQL (Vercel + Supabase/Neon): 0฿/เดือน ช่วงเริ่มต้น\nรวมใช้ทุนหมุนเวียนเริ่มต้นประมาณ 2,000–3,500 บาท ก็เปิดขายจริงได้ทันทีครับ!`,
      canvasSpeech: "ทุนเริ่มต้น ~2,000–3,500฿ เปิดร้านได้เลย!",
      action: null,
      followups: ["ถ้าขาย .com ราคา 399 บาท กี่โดเมนถึงคืนทุน?", "ถ้าตั้งราคา .com ที่ 379 บาท จะได้กำไรกี่บาท?"]
    });
    return { replies, taskMutation };
  }

  if (isFxQuestion && nums.length > 0) {
    const newFx = nums.find((n) => n >= 25 && n <= 45) || 36;
    const sim = computeFinMetrics(state, null, newFx);
    replies.push({
      ...CHAR_META.fin,
      text: `ลองจำลองเรทเงิน USD/THB = ${sim.fx} บาท (${sim.registrarName}):\n• ต้นทุน .com ($${sim.costUsd}) = ${sim.wholesaleThb} บาท\n• ที่ราคาขาย ${sim.retailCom}฿ (หัก QR ${sim.fee ? sim.fee : sim.gatewayFee}฿)\n• กำไรสุทธิเหลือ ${sim.netProfit.toFixed(2)} บาท/โดเมน ${sim.netProfit < 15 ? "(บางมาก แนะนำตั้ง 419฿+ เพื่อกันค่าเงินผันผวนครับ)" : "(ยังกำไรปลอดภัยครับ)"}`,
      canvasSpeech: `เรท ${sim.fx}฿ → กำไร ${sim.netProfit.toFixed(0)}฿/โดเมน`,
      action: { label: `⚡ จำลองเรทเงิน ${sim.fx}฿ ในตัวคำนวณ`, type: "set_fx", value: sim.fx },
      followups: ["ถ้าตั้งราคา .com ที่ 419 บาท จะได้กำไรกี่บาท?", "ต้องใช้เงินทุนเริ่มต้นทั้งหมดกี่บาท?"]
    });
    return { replies, taskMutation };
  }

  if ((isPriceOrProfit || targetHead === "fin") && !isTaxQuestion && !isVolumeTarget) {
    const candidatePrice = nums.find((n) => n >= 90 && n <= 3000) || null;
    const sim = computeFinMetrics(state, candidatePrice);
    const diffMarket = 650 - sim.retailCom;
    const actionObj = candidatePrice && candidatePrice >= 350 && candidatePrice <= 650
      ? { label: `⚡ สั่ง Fin ปรับราคา .com เป็น ${sim.retailCom}฿`, type: "set_com_price", value: sim.retailCom }
      : null;

    replies.push({
      ...CHAR_META.fin,
      text: `คำนวณราคาขาย .com ที่ ${sim.retailCom} บาท/ปี (${sim.registrarName}, FX ${sim.fx}฿):\n• ต้นทุนจาก Registrar: ${sim.wholesaleThb} ฿ ($${sim.costUsd})\n• ลูกค้าโอนรวม VAT 7%: ${sim.customerTotal} ฿ (หัก PromptPay QR 1.65% = ${sim.gatewayFee} ฿)\n• กำไรสุทธิเข้าบริษัท: ${sim.netProfit >= 0 ? "+" : ""}${sim.netProfit.toFixed(2)} ฿/โดเมน\n${sim.isOp ? `• จุดคุ้มทุนค่าสมาชิก Openprovider (~${sim.monthlyFee}฿/ด.): ${sim.breakEven > 0 ? sim.breakEven + " โดเมน/เดือน" : "ต้องตั้งราคาเกินทุนก่อนครับ"}` : "• ไม่มีค่ารายเดือน กำไรเข้าตั้งแต่วันแรกที่ขายได้"}`,
      canvasSpeech: `ขาย ${sim.retailCom}฿ → กำไร ${sim.netProfit.toFixed(2)}฿`,
      action: actionObj,
      followups: ["ต้องใช้เงินทุนเริ่มต้นทั้งหมดกี่บาท?", "ถ้าดอลลาร์ขึ้นเป็น 36.5 บาท กำไรเหลือเท่าไหร่?"]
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
    return { replies, taskMutation };
  }

  if (isVolumeTarget) {
    const targetProfit = nums.find((n) => n >= 1000) || 10000;
    const perDomain = Math.max(1, base.netProfit);
    const needed = Math.ceil((targetProfit + base.monthlyFee) / perDomain);
    replies.push({
      ...CHAR_META.fin,
      text: `ที่กำไรสุทธิปัจจุบัน ${base.netProfit.toFixed(2)}฿/โดเมน (ขาย ${base.retailCom}฿ ผ่าน ${base.registrarName}):\n• จุดคุ้มทุนค่า SaaS รายเดือน: ${base.breakEven || 1} โดเมน/เดือน\n• ถ้าบอสอยากได้กำไรสุทธิเดือนละ ${targetProfit.toLocaleString()} บาท จากค่าโดเมนอย่างเดียว ต้องขาย ~${needed.toLocaleString()} โดเมน/เดือน\n• แต่ถ้าพ่วงแพ็กเกจทำเว็บ P.T. Tect Studio (กำไร 4,500฿+/งาน) ขายแค่ 3 โปรเจกต์ก็ทะลุเป้าแล้วครับ!`,
      canvasSpeech: `เป้า ${targetProfit.toLocaleString()}฿ → ~${needed} โดเมน`,
      action: null,
      followups: ["เราจะหาลูกค้า 100 เจ้าแรกจากช่องทางไหน?"]
    });
    return { replies, taskMutation };
  }

  if (isTaxQuestion || targetHead === "mint") {
    replies.push({
      ...CHAR_META.mint,
      text: `ฝั่งบัญชีและภาษีวาง Flow ไว้ 2 แบบครับ:\n1) บุคคลทั่วไป: คำนวณ VAT 7% บวกในหน้า Checkout (${base.retailCom}฿ + VAT ${base.vat}฿ = ${base.customerTotal}฿) ออกใบกำกับภาษีแบบย่อส่งอีเมล\n2) บริษัท/คลินิก: กรอกเลขผู้เสียภาษี + อัปโหลดใบ 50 ทวิ หัก ณ ที่จ่าย 3% (${(base.retailCom * 0.03).toFixed(2)}฿) ระบบบันทึกใน domain_orders ให้อัตโนมัติครับ`,
      canvasSpeech: "รองรับ VAT 7% + หัก ณ ที่จ่าย 3%",
      action: { label: "⚡ เปิดโหมดรับโอนบริษัท + WHT 3%", type: "set_payment", value: "promptpay_wht" },
      followups: ["ต้องใช้เงินทุนเริ่มต้นทั้งหมดกี่บาท?"]
    });
    return { replies, taskMutation };
  }

  if (isThDomain || targetHead === "guard") {
    replies.push({
      ...CHAR_META.guard,
      text: `สำหรับการจดโดเมนไทย (.co.th / .in.th) ต้องผ่านพาร์ทเนอร์ THNIC ครับ:\n• .in.th (ทุน ~500฿ ขาย ~590฿): ใช้รูปบัตรประชาชน 1 ใบ อนุมัติใน 1–24 ชม.\n• .co.th (ทุน ~759฿ ขาย ~850฿): ต้องแนบหนังสือรับรองบริษัทหรือ ภ.พ.20 ที่ชื่อตรงกับโดเมน\n• ข้อควรระวัง ICANN: โดเมนใหม่ติด Transfer Lock 60 วัน และเราจะเปิด WHOIS Privacy ฟรีให้ลูกค้า .com/.net/.ai/.io ทุกคนครับ`,
      canvasSpeech: ".co.th ใช้ ภ.พ.20 / .in.th ใช้บัตร ปชช.",
      action: null,
      followups: ["ลูกค้าย้ายโดเมนมาจาก GoDaddy มาที่เราต้องทำยังไง?"]
    });
    return { replies, taskMutation };
  }

  if (isFailureOrRace) {
    replies.push({
      ...CHAR_META.bolt,
      text: `เคสจ่าย PromptPay สำเร็จแล้วแต่ API จดโดเมนเกิด Error ระบบป้องกัน 3 ชั้นครับ:\n1) ใช้ Idempotency Key (gateway_ref) กันตัดเงินซ้ำ และตั้งสถานะ paid_pending_retry\n2) ถ้ายิง Retry 3 ครั้งแล้วยังไม่สำเร็จ (เช่น โดนตัดหน้าจดไปเสี้ยววินาที) แจ้งเตือนด่วนเข้า LINE OA ทันที\n3) ให้ลูกค้าเลือกเปลี่ยนชื่อโดเมนใหม่โดยไม่ต้องจ่ายเพิ่ม หรือคืนเงินอัตโนมัติภายใน 24 ชม. ครับ`,
      canvasSpeech: "มี Idempotency + Retry + คืนเงินอัตโนมัติ",
      action: { label: "👁️ ตรวจโค้ด Webhook ของ Bolt", type: "inspect_char", value: "bolt" },
      followups: ["ขอดูโครงสร้าง Database ทั้ง 5 ตารางหน่อย"]
    });
    return { replies, taskMutation };
  }

  if (isDbQuestion || targetHead === "archi") {
    replies.push({
      ...CHAR_META.archi,
      text: `โครงสร้าง PostgreSQL (database/schema.sql) มี 5 ตารางหลักครับ:\n1) users — ข้อมูลลูกค้าและเลขผู้เสียภาษี\n2) tld_pricing_catalog — ต้นทุน USD, ราคาขาย, โปร 99฿, ราคาต่ออายุ\n3) domains — ชื่อโดเมน, provider_domain_id, วันหมดอายุ, nameservers (JSONB)\n4) domain_orders — ยอดโอน PromptPay/WHT, VAT 7%, gateway_ref\n5) dns_records — เก็บ A, CNAME, MX, TXT, TTL สำหรับลูกค้าแก้เองครับ`,
      canvasSpeech: "PostgreSQL 5 ตาราง + JSONB Nameservers",
      action: { label: "👁️ เปิดดูหน้าจอ Database ของ Archi", type: "inspect_char", value: "archi" },
      followups: ["สั่ง Archi: เพิ่มตาราง coupons โค้ดส่วนลดใน Database"]
    });
    return { replies, taskMutation };
  }

  if (isTransferQuestion) {
    replies.push({
      ...CHAR_META.sky,
      text: `ลูกค้าย้ายโดเมนมาจาก GoDaddy / Namecheap / HostAtom มาที่เราทำได้ใน 3 ขั้นตอนครับ:\n1) ปลด Registrar Lock และขอรหัส EPP / Auth Code จากเจ้าเดิม\n2) กรอกชื่อโดเมน + EPP Code จ่ายค่าต่ออายุ 1 ปี (${base.retailCom}฿) — วันใช้งานเดิมไม่หายและบวกเพิ่มให้ 1 ปีเต็ม!\n3) ระบบยิง Transfer API รอ Approve อีเมล เสร็จไวสุดใน 30 นาทีครับ`,
      canvasSpeech: "ย้ายค่ายใช้ EPP Code + วันใช้งานไม่หาย!",
      action: null,
      followups: ["เราจะหาลูกค้า 100 เจ้าแรกจากช่องทางไหน?"]
    });
    return { replies, taskMutation };
  }

  if (isMarketingQuestion || targetHead === "nova") {
    replies.push({
      ...CHAR_META.nova,
      text: `แผนหาลูกค้า 100 เจ้าแรกของทีมการตลาดครับ:\n1) พ่วงแพ็กเกจทำเว็บ P.T. Tect Studio (โปร .com ปีแรก 99฿) กับคลินิกและรีสอร์ต\n2) ยิงคอนเทนต์เปรียบเทียบจุดเจ็บ: "ต่ออายุ .com ปีละ 429฿ vs เจ้าใหญ่ 750฿+ แถมฟรี WHOIS Privacy & ตั้ง DNS ภาษาไทย"\n3) ปล่อยเครื่องมือฟรีเช็ค DNS/WHOIS บนเว็บสตูดิโอเพื่อดึง Organic Traffic ครับ`,
      canvasSpeech: "โปร 99฿ พ่วงเว็บ + ย้ำราคาต่ออายุถูก 429฿",
      action: { label: "👁️ ดูแผนการตลาดของ Nova", type: "inspect_char", value: "nova" },
      followups: ["สั่ง Fin & Nova: ล็อกราคา .com ที่ 399฿ + โปรพ่วงเว็บ 99฿"]
    });
    return { replies, taskMutation };
  }

  if (isBackendDns || targetHead === "bolt") {
    replies.push({
      ...CHAR_META.bolt,
      text: `ฝั่ง Backend (/api/check และ backend/domain_service.py) ทำงาน 2 ชั้นครับ:\n• เช็คโดเมนว่าง: ใช้ RDAP + Cloudflare DoH (< 200ms ไม่เปลืองโควตา)\n• จดโดเมนจริง: เมื่อ PromptPay Webhook สำเร็จ ยิงเข้า ${base.isOp ? "Openprovider /v1beta/domains" : "ResellerClub /domains/register.json"} พร้อมเปิด WHOIS Privacy และตั้ง Nameservers อัตโนมัติครับ`,
      canvasSpeech: "RDAP + Cloudflare DoH < 200ms จดอัตโนมัติ",
      action: { label: "👁️ ตรวจโค้ด Backend ของ Bolt", type: "inspect_char", value: "bolt" },
      followups: ["สั่ง Pixel & Bolt: เพิ่มระบบค้นหาโดเมนชุดใหญ่ (Bulk Search)"]
    });
    return { replies, taskMutation };
  }

  if (isFrontendQuestion || targetHead === "pixel") {
    replies.push({
      ...CHAR_META.pixel,
      text: `ฝั่ง Frontend ออกแบบให้ปิดการขายใน 3 คลิก: ช่องค้นหาเดียวเช็คครบ 6 นามสกุล + ป้ายเทียบราคาคู่แข่ง + ตะกร้า PromptPay QR ในหน้าเดียว รองรับมือถือ 360px และมีหน้า Dashboard ให้ลูกค้าแก้ DNS เองได้ครับ`,
      canvasSpeech: "ค้นหา → สแกน PromptPay จบใน 3 คลิก",
      action: { label: "👁️ ตรวจโค้ด + QA Sandbox ของ Pixel", type: "inspect_char", value: "pixel" },
      followups: ["สั่ง Pixel & Bolt: เพิ่มระบบค้นหาโดเมนชุดใหญ่ (Bulk Search)"]
    });
    return { replies, taskMutation };
  }

  const fallbackMeta = CHAR_META[targetHead] || CHAR_META["pm-pond"];
  replies.push({
    ...fallbackMeta,
    text: `${fallbackMeta.sender} รับทราบครับบอส! ตอนนี้บริษัทอ้างอิง ${base.registrarName} ราคาขาย .com ${base.retailCom}฿/ปี (กำไรสุทธิ ${base.netProfit.toFixed(2)}฿) บอสสามารถถามเจาะลึกตัวเลข โครงสร้างระบบ หรือพิมพ์ขึ้นต้นว่า "สั่ง..." เพื่อมอบหมายงานใหม่ให้ทีมได้ทันทีครับ`,
    canvasSpeech: "พร้อมรับคำสั่งและตอบคำถามครับบอส!",
    action: null,
    followups: [
      "สรุปงานทุกแผนกตอนนี้ให้ฟังหน่อย",
      "สั่ง Archi: เพิ่มตาราง coupons โค้ดส่วนลดใน Database",
      "ถ้าตั้งราคา .com ที่ 379 บาท จะได้กำไรกี่บาท?"
    ]
  });
  return { replies, taskMutation };
}

async function tryGeminiReply(question, targetHead, state) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const metrics = computeFinMetrics(state);
  const sysPrompt = `You are orchestrating the department heads of "PT Domain & Cloud Co., Ltd." answering and taking orders from the CEO (Boss).
Live state: Registrar=${metrics.registrarName}, FX=${metrics.fx} THB/USD, .com Wholesale=${metrics.wholesaleThb} THB, Retail=${metrics.retailCom} THB, NetProfit=${metrics.netProfit} THB.
Target speaker: ${targetHead}.
If the Boss gives a command (starts with สั่ง/ให้/เพิ่ม/แก้/เปลี่ยน/ล็อก), include a taskMutation object { "assignTo": "<charId>", "taskTitle": "...", "codePatchType": "custom_task", "deliverableTitle": "..." }.
Return strict JSON:
{
  "taskMutation": null,
  "replies": [
    {
      "charId": "pm-pond",
      "sender": "PM ปอนด์",
      "role": "Project Manager",
      "text": "Thai response",
      "canvasSpeech": "short Thai <= 38 chars",
      "followups": ["short follow-up 1"]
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
          contents: [{ role: "user", parts: [{ text: `${sysPrompt}\n\nBoss Message: ${question}` }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.35 }
        })
      }
    );
    if (!resp.ok) return null;
    const data = await resp.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    const parsed = JSON.parse(rawText);
    if (Array.isArray(parsed.replies) && parsed.replies.length > 0) {
      return { replies: parsed.replies, taskMutation: parsed.taskMutation || null };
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
    try { body = JSON.parse(body); } catch (_) { body = {}; }
  }
  const question = String(body?.question || "").trim();
  const targetHead = String(body?.targetHead || "all");
  const state = body?.companyState || {};

  if (!question) {
    return res.status(400).json({ error: "Missing question in request body" });
  }

  const aiResult = await tryGeminiReply(question, targetHead, state);
  if (aiResult) {
    return res.status(200).json({ source: "gemini_2_5_flash", ...aiResult });
  }

  const result = buildDeterministicResponse(question, targetHead, state);
  return res.status(200).json({ source: "deterministic_engine", ...result });
}
