import { isSupabaseConfigured, supabase } from "@shared-supabase/publicSupabaseClient";
import { ILSEONG_APP_PRODUCT_CODE } from "@shared-domain/ilseongApp";
import { parseIlseongOffer } from "./ilseongOrder";

// 일성월심 앱 패키지 — 구매자 화면용 조회.
// 앱 코드는 구매자에게 내려오지 않는다(DB가 상태만 준다). 교재는 구매한 수북 계정으로 앱에 로그인하면 등록된다.

// 주문의 앱 이용 상태. 본인 주문이 아니거나 앱 패키지 주문이 아니면 data = null(화면에 아무것도 그리지 않음).
//   state: waiting(로그인하면 등록됨) | registered(앱에 등록됨) | ended(환불로 끝남)
export async function fetchMyOrderAppAccess(orderId) {
  const id = Number(orderId);
  if (!isSupabaseConfigured || !supabase || !Number.isInteger(id) || id <= 0) {
    return { data: null, error: null };
  }
  const { data, error } = await supabase.rpc("get_my_order_app_access", { p_order_id: id });
  if (error || !data || typeof data !== "object" || typeof data.state !== "string") {
    return { data: null, error: error ?? null };
  }
  const url = typeof data.app_download_url === "string" && data.app_download_url.startsWith("https://")
    ? data.app_download_url
    : null;
  return { data: { state: data.state, appDownloadUrl: url }, error: null };
}

// 전용 페이지에서 파는 패키지의 판매 상태·가격·남은 수량(공개 읽기). 읽지 못하면 던진다.
export async function fetchIlseongOffer() {
  if (!isSupabaseConfigured || !supabase) throw new Error("ilseong_offer_unavailable");
  const { data, error } = await supabase
    .rpc("get_ilseong_package_offer", { p_app_product_code: ILSEONG_APP_PRODUCT_CODE })
    .abortSignal(AbortSignal.timeout(10_000));
  const offer = error ? null : parseIlseongOffer(data);
  if (!offer) throw new Error("ilseong_offer_unavailable");
  return offer;
}

// 전용 페이지(/ilseong-wolsim)에서 파는 상품인지. 상품 상세로 들어온 사람을 전용 페이지로 보낼 때 쓴다.
export async function isIlseongPagePackage(productId) {
  const id = Number(productId);
  if (!isSupabaseConfigured || !supabase || !Number.isInteger(id) || id <= 0) return false;
  const { data } = await supabase
    .from("ilseong_app_products")
    .select("product_id")
    .eq("product_id", id)
    .eq("app_product_code", ILSEONG_APP_PRODUCT_CODE)
    .maybeSingle();
  return Boolean(data);
}

// 앱 패키지로 지정된 상품 id 전체(공개 읽기). 광고 이벤트를 일성월심 데이터 세트로도 보낼지
// 가르는 데 쓴다(analytics.js). 실패하면 던져서 다음 이벤트에서 다시 조회하게 한다.
export async function fetchAllAppPackageProductIds() {
  if (!isSupabaseConfigured || !supabase) return new Set();
  const { data, error } = await supabase.from("ilseong_app_products").select("product_id").limit(500);
  if (error || !Array.isArray(data)) throw new Error("ilseong_app_products_unavailable");
  return new Set(data.map((row) => Number(row.product_id)));
}

// 상품 id 중 앱 패키지인 것(상품 페이지·주문서 안내 표시용, 공개 읽기)
export async function fetchAppPackageProductIds(productIds) {
  const ids = [...new Set((productIds ?? []).map(Number).filter((id) => Number.isInteger(id) && id > 0))];
  if (!isSupabaseConfigured || !supabase || ids.length === 0) {
    return new Set();
  }
  const { data, error } = await supabase.from("ilseong_app_products").select("product_id").in("product_id", ids);
  if (error || !Array.isArray(data)) return new Set();
  return new Set(data.map((row) => Number(row.product_id)));
}
