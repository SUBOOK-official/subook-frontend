import { useEffect, useState } from "react";
import { supabase } from "@shared-supabase/adminSupabaseClient";
import { formatCurrency } from "@shared-domain/format";
import { ORDER_TAX_SPLIT_COLUMNS, orderTaxSplitOf } from "../lib/orderTaxSplit";

/**
 * 주문 상세의 결제 금액 아래: 결제 당시 저장한 면세·과세 금액.
 * 금액을 저장하기 전(2026-12-23 이전) 주문이거나 읽지 못하면 아무것도 그리지 않는다.
 * refreshKey: 환불 뒤 다시 읽게 하는 값(환불 누계 등).
 */
export default function OrderTaxSplitNote({ orderId, refreshKey = null }) {
  const [state, setState] = useState({ orderId: null, split: null });

  useEffect(() => {
    if (!orderId || !supabase) return undefined;
    let stale = false;
    supabase
      .from("orders")
      .select(ORDER_TAX_SPLIT_COLUMNS)
      .eq("id", orderId)
      .maybeSingle()
      .abortSignal(AbortSignal.timeout(15000))
      .then(({ data, error }) => {
        if (!stale) setState({ orderId, split: error ? null : orderTaxSplitOf(data) });
      });
    return () => {
      stale = true;
    };
  }, [orderId, refreshKey]);

  const split = state.orderId === orderId ? state.split : null;
  if (!split) return null;

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs text-slate-500">
      <span>과세·면세</span>
      <span className="tabular-nums">
        면세 {formatCurrency(split.taxFree)} · 과세 {formatCurrency(split.taxable)}
        {split.taxable > 0 ? ` (부가세 ${formatCurrency(split.vat)} 포함)` : ""}
        {split.refundedTaxFree > 0 ? ` · 환불 중 면세 ${formatCurrency(split.refundedTaxFree)}` : ""}
        {split.pgMismatch ? <span className="font-semibold text-amber-700"> · 카드사 전달 면세 {formatCurrency(split.pgTaxFree)}</span> : null}
      </span>
    </div>
  );
}
