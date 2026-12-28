// 일성월심 전용 페이지(/ilseong-wolsim)의 검색로봇용 문서 (public-web /api/prerender-ilseong)
//
// 화면은 스크립트가 그리므로 검색로봇은 제목과 문장 두 줄만 받고 있었다(2026-12-29 Yeti 요청으로 확인).
// 화면과 같은 문구 원본으로 본문을 만들고, 가격·재고는 요청 시점의 판매 정보를 읽어 상품 정보로 붙인다.
//
// 화면 코드와 공용 모듈을 불러오므로 배포 때 prerender-ilseong.entry.cjs를 거친다(deploy_public_web.ps1).
import { renderIlseongDocument } from "../build/ilseongHtml.js";
import { parseIlseongOffer } from "../src/lib/ilseongOrder.js";
import { ILSEONG_APP_PRODUCT_CODE } from "../../../packages/shared-domain/src/ilseongApp.js";

const REQUEST_TIMEOUT_MS = 5_000;

async function fetchOffer() {
  const url = process.env.SUPABASE_URL || process.env.SUPABASE_PUBLIC_URL ||
    process.env.VITE_SUPABASE_PUBLIC_URL || process.env.VITE_SUPABASE_URL;
  // 비로그인 방문자와 같은 공개 함수라 공개 키로 읽는다.
  const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLIC_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error("Supabase configuration missing");
  const response = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/rpc/get_ilseong_package_offer`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_app_product_code: ILSEONG_APP_PRODUCT_CODE }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`PostgREST HTTP ${response.status}`);
  const offer = parseIlseongOffer(await response.json());
  if (!offer) throw new Error("Invalid offer");
  return offer;
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).end();
    return;
  }
  let offer = null;
  try {
    offer = await fetchOffer().catch(fetchOffer); // 일시 오류는 한 번만 다시 읽는다
  } catch (error) {
    console.error("prerender-ilseong: offer unavailable", error?.message);
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Vary", "User-Agent");
  // 판매 정보를 못 읽은 문서는 저장하지 않는다. 품절이 늦게 반영되지 않도록 저장 기간도 짧게 둔다.
  res.setHeader("Cache-Control", offer
    ? "public, max-age=0, s-maxage=600, stale-while-revalidate=86400"
    : "no-store");
  res.status(200).send(renderIlseongDocument(offer));
}
