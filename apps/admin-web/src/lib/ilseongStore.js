import { supabase } from "@shared-supabase/adminSupabaseClient";
import { callIlseongSalesApi } from "./ilseongAdmin";
import { storeStockOf } from "./ilseongProducts";

// 「일성월심 앱」 › 학습지의 3·4단계가 수북 DB에 하는 일: 사이트에서 팔 상품을 만들고, 사이트에 보이게 하거나 숨긴다.
// 수북 상품은 학습지의 상품 코드를 달고 있다. 결제가 확인되면 그 학습지의 교재가 구매한 회원의 앱에 등록된다.

function fail(error, fallback) {
  throw new Error(error?.message || fallback);
}

/**
 * 사이트에서 팔 상품을 만들고 이 학습지에 잇는다(숨긴 채로 만든다. 사이트에 보이게 하는 일은 4단계에서 한다).
 * 재고 수량은 없다: 일성월심은 재고 제한 없이 팔고, 세트는 주문할 때 서버가 만든다.
 */
export async function createStoreProduct({ appProductCode, form, coverUrl, tax }) {
  const { data, error } = await supabase.rpc("admin_create_ilseong_store_product", {
    p_payload: {
      title: form.title.trim(),
      app_product_code: appProductCode,
      subject: form.subject,
      brand: form.brand,
      book_type: form.bookType,
      original_price: form.originalPrice,
      discount_type: form.discountType,
      discount_value: form.discountType === "none" ? null : form.discountValue,
      cover_image_url: coverUrl,
      listed: false,
      extra_option: form.extraOn
        ? { label: form.extraLabel.trim(), price_add: form.extraPrice }
        : null,
      tax: { taxable_cost: tax.taxableCost, tax_free_cost: tax.taxFreeCost },
    },
  });
  if (error) fail(error, "상품을 만들지 못했어요.");
  return data;
}

/** 상품 번호로 수북 상품을 찾는다(이미 만들어 둔 상품을 이을 때). 없으면 null. */
export async function findStoreProduct(productId) {
  const { data, error } = await supabase.from("products").select("id, title, is_listed").eq("id", productId).maybeSingle();
  if (error) fail(error, "상품을 찾지 못했어요.");
  return data ?? null;
}

export async function linkStoreProduct(productId, appProductCode) {
  const { error } = await supabase.rpc("admin_set_ilseong_app_product", {
    p_product_id: productId,
    p_is_app_package: true,
    p_app_product_code: appProductCode,
  });
  if (error) fail(error, "잇지 못했어요.");
}

export async function unlinkStoreProduct(productId) {
  const { error } = await supabase.rpc("admin_set_ilseong_app_product", { p_product_id: productId, p_is_app_package: false });
  if (error) fail(error, "떼지 못했어요.");
}

/**
 * 수북 상품들의 가격·표지·팔 수 있는 세트. 한 세트가 한 줄(books)이고, 도착편처럼 더한 구성은 같은 상품의 다른 옵션이다.
 * 세트는 서버가 여유분을 늘 채워 두므로(재고 제한 없음) 세트 수는 "지금 살 수 있는가"를 볼 때만 쓴다.
 * @returns {{ [상품 번호]: { price, originalPrice, cover, onSale, visible, options: { label, price, original_price, on_sale, visible }[] } }}
 *          onSale = 팔 수 있는 세트, visible = 그 가운데 사이트에 보이는 것
 */
export async function readStoreStock(productIds) {
  const { data, error } = await supabase.rpc("admin_get_ilseong_store_stock", { p_product_ids: productIds });
  if (error) fail(error, "상품 정보를 읽지 못했어요.");
  return Object.fromEntries(productIds.map((id) => [id, storeStockOf(data?.[id])]));
}

/**
 * 팔 수 있는 세트가 하나도 없게 된 구성을 다시 살 수 있게 한다. 가격과 표지는 그 구성의 가장 최근 세트를 따른다.
 * 평소에는 서버가 스스로 채우므로 부를 일이 없다. 수량 인자는 서버가 쓰지 않는다(예전 화면과 같은 함수).
 */
export async function refillStoreStock({ productId, option }) {
  const { error } = await supabase.rpc("admin_add_ilseong_store_stock", {
    p_product_id: productId,
    p_option_label: option,
    p_quantity: 1,
  });
  if (error) fail(error, "다시 살 수 있게 하지 못했어요.");
}

/**
 * 상품들의 과세·면세 원가(상품 공통 규칙). 넣지 않은 상품은 결과에 없다 — 그 상품은 결제액 전부가 면세로 처리된다.
 * @returns {{ [상품 번호]: { taxableCost: number, taxFreeCost: number, taxFreeExtra: number } }}
 */
export async function readTaxRules(productIds) {
  if (!productIds.length) return {};
  const { data, error } = await supabase
    .from("product_tax_rules")
    .select("product_id, taxable_cost, tax_free_cost, tax_free_extra")
    .in("product_id", productIds)
    .eq("option_label", "");
  if (error) fail(error, "과세·면세 원가를 읽지 못했어요.");
  return Object.fromEntries((data ?? []).map((row) => [
    row.product_id,
    { taxableCost: Number(row.taxable_cost), taxFreeCost: Number(row.tax_free_cost), taxFreeExtra: Number(row.tax_free_extra ?? 0) },
  ]));
}

/**
 * 과세·면세 원가를 넣거나 고친다. 이후 주문부터 이 원가로 면세·과세 금액이 계산된다(이미 들어온 주문은 그대로).
 * 더한 구성(options)은 교재라서, 기본 구성보다 비싼 만큼을 전부 면세로 둔다.
 */
export async function saveTaxRule({ productId, taxableCost, taxFreeCost, taxFreeExtra, options = [] }) {
  const base = options.find((option) => option.label === "");
  const rules = [
    { label: "", extra: Number(taxFreeExtra || 0) },
    ...options
      .filter((option) => option.label !== "" && base)
      .map((option) => ({ label: option.label, extra: Number(taxFreeExtra || 0) + Math.max(0, option.price - base.price) })),
  ];
  for (const rule of rules) {
    const { error } = await supabase.rpc("admin_set_product_tax_rule", {
      p_product_id: productId,
      p_option_label: rule.label,
      p_taxable_cost: Number(taxableCost),
      p_tax_free_cost: Number(taxFreeCost),
      p_tax_free_extra: rule.extra,
      p_note: null,
    });
    if (error) fail(error, "과세·면세 원가를 저장하지 못했어요.");
  }
}

/** 과세·면세 원가를 지운다. 그 상품은 다시 결제액 전부가 면세로 처리된다. */
export async function deleteTaxRule(productId, options = []) {
  for (const label of ["", ...options.map((option) => option.label).filter(Boolean)]) {
    const { error } = await supabase.rpc("admin_delete_product_tax_rule", { p_product_id: productId, p_option_label: label });
    if (error) fail(error, "과세·면세 원가를 지우지 못했어요.");
  }
}

/** 구매한 사람에게 보내는 안내 알림톡이 카카오 승인을 받았는지: "APPROVED" | "INSPECTING" | "PENDING" | "REJECTED" | "UNKNOWN". */
export async function readGuideTemplateStatus() {
  const result = await callIlseongSalesApi({ payload: { action: "guide_template" } });
  return result?.guideTemplateStatus ?? "UNKNOWN";
}

/**
 * 판매 시작: 앱 교재 판매가 꺼져 있으면 켜고, 이 학습지의 상품을 사이트에 보이게 한다.
 * 판매를 켜는 것은 서버가 앱 서버 연결과 안내 알림톡을 확인한 뒤에만 된다.
 */
export async function startSelling({ productIds, salesEnabled }) {
  if (!salesEnabled) await callIlseongSalesApi({ payload: { action: "save_settings", salesEnabled: true } });
  const { error } = await supabase.rpc("admin_bulk_set_products_visibility", { p_product_ids: productIds, p_is_public: true });
  if (error) fail(error, "사이트에 보이게 하지 못했어요.");
}

/**
 * 판매 예약: 정한 시각에 이 학습지의 상품이 사이트에 저절로 보이고 살 수 있게 된다.
 * 앱 교재 판매를 켜는 것은 지금 한다(서버가 앱 서버 연결과 안내 알림톡을 확인한다). 상품은 그 시각까지 숨겨져 있다.
 */
export async function scheduleSelling({ productIds, opensAt, salesEnabled }) {
  if (!salesEnabled) await callIlseongSalesApi({ payload: { action: "save_settings", salesEnabled: true } });
  const { error } = await supabase.rpc("admin_schedule_ilseong_sale", { p_product_ids: productIds, p_opens_at: opensAt });
  if (error) fail(error, "판매를 예약하지 못했어요.");
}

export async function cancelSchedule({ productIds }) {
  const { error } = await supabase.rpc("admin_schedule_ilseong_sale", { p_product_ids: productIds, p_opens_at: null });
  if (error) fail(error, "예약을 풀지 못했어요.");
}

/** 공개 전에 전용 페이지에서 결제까지 시험할 수 있는 회원 한 명을 이메일로 정한다. 빈 값이면 해제. */
export async function setTestBuyer(email) {
  const { error } = await supabase.rpc("admin_set_ilseong_test_buyer", { p_email: email.trim() });
  if (error) fail(error, "시험 구매 회원을 정하지 못했어요.");
}

/** 판매 중지: 이 학습지의 상품만 사이트에서 숨긴다. 이미 결제된 주문은 그대로 처리된다. */
export async function stopSelling({ productIds }) {
  const { error } = await supabase.rpc("admin_bulk_set_products_visibility", { p_product_ids: productIds, p_is_public: false });
  if (error) fail(error, "숨기지 못했어요.");
}

/** 환불했을 때 앱 교재를 어떻게 할지와 앱 받는 곳 주소. 판매 스위치는 건드리지 않는다. */
export async function saveSalesSettings({ refundPolicy, appDownloadUrl }) {
  return callIlseongSalesApi({ payload: { action: "save_settings", refundPolicy, appDownloadUrl: appDownloadUrl.trim() || null } });
}

/** 앱 이용 안내 알림톡을 보내기 시작하거나(기다리던 주문에도 나간다) 멈춘다. 돌려주는 값: { settings, queued } */
export async function setGuideSending(enabled) {
  return callIlseongSalesApi({ payload: { action: "set_guide_sending", enabled } });
}

/** 모든 학습지의 판매를 한꺼번에 멈춘다(이 앱의 상품이 모두 사이트에서 숨겨진다). */
export async function stopAllSelling() {
  return callIlseongSalesApi({ payload: { action: "save_settings", salesEnabled: false } });
}
