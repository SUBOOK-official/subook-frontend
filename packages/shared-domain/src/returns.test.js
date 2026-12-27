import { test } from "node:test";
import assert from "node:assert/strict";
import { getReturnRefundPreview, requiresPhysicalReturn, getBuyerReturnLabel } from "./returns.js";
const order = { status:"delivered",total_amount:23000,refunded_amount:0,items:[{id:1,total_price:10000},{id:2,total_price:10000}] };
test("유료·무료배송 전체 반품은 실제 결제액에서 왕복 차감",()=>{
  assert.equal(getReturnRefundPreview(order,[1,2],"buyer_remorse").amount,17000);
  assert.equal(getReturnRefundPreview({...order,total_amount:50000},[1,2],"buyer_remorse").amount,44000);
  assert.equal(getReturnRefundPreview({...order,total_amount:19000},[1,2],"buyer_remorse").amount,13000);
});
test("일성월심 패키지는 왕복 8,000원, 두 세트부터는 직접 입력",()=>{
  const single={status:"delivered",total_amount:262500,refunded_amount:0,items:[{id:1,total_price:259000}]};
  const preview=getReturnRefundPreview(single,[1],"buyer_remorse",true,[1]);
  assert.deepEqual([preview.automatic,preview.deduction,preview.amount,preview.maxDeduction],[true,8000,254500,8000]);
  const pair={...single,total_amount:521500,items:[{id:1,total_price:259000},{id:2,total_price:259000}]};
  const manual=getReturnRefundPreview(pair,[1,2],"buyer_remorse",true,[1,2]);
  assert.deepEqual([manual.automatic,manual.amount,manual.maxDeduction],[false,null,16000]);
  assert.equal(getReturnRefundPreview(pair,[1,2],"seller_fault",true,[1,2]).amount,521500);
  assert.equal(getReturnRefundPreview(single,[1],"buyer_remorse").maxDeduction,6000);
});
test("하자·발송 전 0원 차감, 일부·기환불·기타 사유는 자동 계산 금지",()=>{
  assert.equal(getReturnRefundPreview(order,[1,2],"seller_fault").deduction,0);
  const omitted=getReturnRefundPreview(order,[1,2],"not_delivered");
  assert.equal(omitted.automatic,true);
  assert.equal(omitted.deduction,0);
  assert.equal(omitted.amount,23000);
  assert.equal(getReturnRefundPreview({...order,status:"preparing"},[1,2],"buyer_remorse").amount,23000);
  assert.equal(getReturnRefundPreview(order,[1],"buyer_remorse").automatic,false);
  assert.equal(getReturnRefundPreview({...order,refunded_amount:1000},[1,2],"buyer_remorse").automatic,false);
  assert.equal(getReturnRefundPreview(order,[1,2],"other").automatic,false);
  assert.equal(requiresPhysicalReturn({...order,status:"preparing",tracking_number:"123"}),true);
  assert.equal(getBuyerReturnLabel("approved"),"검수 완료 · 환불 예정");
});
