import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMemberDashboardSummarySnapshot,
  filterOrdersByStatus,
  filterShipmentsByStatus,
  isHiddenUnpaidCardOrder,
  mapOrderToDisplayOrder,
  mapPickupRequestToShipment,
  mapRecentShipmentRowToDisplay,
} from "./publicMypageUtils.js";

test("환불 신청 품목과 옵션을 유지하고 기환불 품목을 구분한다", () => {
  const order=mapOrderToDisplayOrder({id:1,status:"delivered",refund_requested_at:"now",refund_requested_item_ids:[12],
    items:[{id:11,title:"모의고사",option_label:"5",refunded_at:"before"},{id:12,title:"모의고사",option_label:"6"}]});
  assert.deepEqual(order.refundRequestedItemIds,[12]);
  assert.equal(order.items[0].refundedAt,"before");
  assert.equal(order.items[1].optionLabel,"6");
  assert.equal(order.canRequestRefund,false);
  assert.equal(order.refundRequestItemsError,false);
  assert.equal(mapOrderToDisplayOrder({refund_request_items_error:true}).refundRequestItemsError,true);
});

test("진행 중 반품은 구매확정 차단, 일부 환불·접수 종결 뒤 잔여 주문 확정 허용", () => {
  const order = { id: 1, status: "delivered", items: [{ id: 1, title: "교재", total_price: 10000 }] };
  assert.equal(mapOrderToDisplayOrder(order).canConfirm, true);
  for (const status of ["requested", "received", "review_hold", "approved", "processing", "attention"]) {
    assert.equal(mapOrderToDisplayOrder({ ...order, return_progress: { status } }).canConfirm, false);
  }
  for (const status of ["refunded", "cancelled"]) {
    const display = mapOrderToDisplayOrder({ ...order, return_progress: { status } });
    assert.equal(display.canConfirm, true);
    assert.equal(display.returnProgress.status, status);
  }
});

test("isHiddenUnpaidCardOrder hides card attempts that never paid, keeps everything else", () => {
  // 결제창 이탈/실패 (pending·미결제 카드) → 숨김
  assert.equal(
    isHiddenUnpaidCardOrder({ paymentMethod: "card", paymentStatus: "pending", status: "pending" }),
    true,
  );
  // 자동만료·자동취소된 미결제 카드 → 숨김 (expire는 payment_status='refunded'로 남긴다)
  assert.equal(
    isHiddenUnpaidCardOrder({ paymentMethod: "card", paymentStatus: "refunded", status: "cancelled" }),
    true,
  );
  // 간편결제도 카드와 같은 결제창 주문이라 똑같이 숨긴다
  assert.equal(
    isHiddenUnpaidCardOrder({ paymentMethod: "kakao_pay", paymentStatus: "pending", status: "cancelled" }),
    true,
  );
  // 결제까지 갔던 카드 주문은 취소돼도 노출
  assert.equal(
    isHiddenUnpaidCardOrder({ paymentMethod: "card", paymentStatus: "paid", status: "cancelled" }),
    false,
  );
  // 결제 완료된 카드 주문 노출
  assert.equal(
    isHiddenUnpaidCardOrder({ paymentMethod: "card", paymentStatus: "paid", status: "preparing" }),
    false,
  );
  // 무통장 입금대기는 그대로 노출 (입금 안내가 필요)
  assert.equal(
    isHiddenUnpaidCardOrder({
      paymentMethod: "bank_transfer",
      paymentStatus: "pending",
      status: "pending",
    }),
    false,
  );
});

test("filterShipmentsByStatus groups shipment rows by seller progress buckets", () => {
  const shipments = [
    { id: 1, status: "requested" },
    { id: 2, status: "listed" },
    { id: 3, status: "settled" },
    { id: 4, status: "rejected" },
  ];

  assert.equal(filterShipmentsByStatus(shipments, "all").length, 4);
  assert.equal(filterShipmentsByStatus(shipments, "in_progress").length, 1);
  assert.equal(filterShipmentsByStatus(shipments, "on_sale").length, 1);
  assert.equal(filterShipmentsByStatus(shipments, "settled").length, 1);
  assert.equal(filterShipmentsByStatus(shipments, "rejected").length, 1);
});

test("mapOrderToDisplayOrder exposes payment detail fields for the order detail sheet", () => {
  const order = mapOrderToDisplayOrder({
    id: "order-1",
    order_number: "SB-20260710-1001",
    status: "preparing",
    payment_method: "kakao_pay",
    payment_status: "paid",
    pg_approved_at: "2026-07-10T12:34:56+09:00",
    created_at: "2026-07-10T12:30:00+09:00",
    subtotal: 23000,
    shipping_fee: 3000,
    coupon_discount_amount: 2000,
    total_amount: 24000,
    items: [],
  });

  assert.equal(order.reference, "SB-20260710-1001");
  assert.equal(order.paymentMethod, "kakao_pay");
  // PG 결제는 pg_approved_at을 결제일시로 사용한다.
  assert.equal(order.paidAt, "2026-07-10T12:34:56+09:00");
  assert.equal(order.subtotal, 23000);
  assert.equal(order.shippingFee, 3000);
  assert.equal(order.couponDiscountAmount, 2000);
  assert.equal(order.totalAmount, 24000);
});

test("mapOrderToDisplayOrder exposes the shipping address saved on the order", () => {
  const order = mapOrderToDisplayOrder({
    id: "order-1",
    status: "preparing",
    shipping_recipient_name: "홍길동",
    shipping_recipient_phone: "010-1234-5678",
    shipping_postal_code: "04107",
    shipping_address_line1: " 서울 마포구 예시로 1 ",
    shipping_address_line2: "  ",
    shipping_memo: "문 앞에 놓아주세요",
    items: [],
  });

  assert.deepEqual(order.shipping, {
    recipientName: "홍길동",
    recipientPhone: "010-1234-5678",
    postalCode: "04107",
    addressLine1: "서울 마포구 예시로 1",
    addressLine2: null,
    memo: "문 앞에 놓아주세요",
  });
  // 입금자명 안내가 쓰는 수령인 이름은 그대로 둔다.
  assert.equal(order.recipientName, "홍길동");
});

test("mapOrderToDisplayOrder hides the shipping block when the order carries no address", () => {
  // 주소 필드가 없는 응답(서버 함수 반영 전)에서도 주문 상세 창이 깨지지 않아야 한다.
  const order = mapOrderToDisplayOrder({ id: "order-1", status: "preparing", shipping_recipient_name: "홍길동", items: [] });
  assert.equal(order.shipping, null);
  assert.equal(order.recipientName, "홍길동");
});

test("mapOrderToDisplayOrder keeps the ordered option label separate from the condition grade", () => {
  const order = mapOrderToDisplayOrder({
    id: "order-option",
    items: [
      {
        id: 11,
        title: "서바이벌 모의고사",
        option_label: "12회",
        condition_grade: "A_PLUS",
        quantity: 1,
        total_price: 10000,
      },
    ],
  });

  assert.equal(order.items[0].optionLabel, "12회");
  assert.equal(order.items[0].gradeLabel, "A+ (사용감 적음)");
});

test("mapOrderToDisplayOrder exposes per-item refund state for partially refunded orders", () => {
  // 품목별 부분환불(2026-08-01): 주문 status는 유지되고 품목 refunded_at + 주문 refunded_amount만 채워진다.
  const order = mapOrderToDisplayOrder({
    id: "order-partial",
    order_number: "SB-20260801-0001",
    status: "preparing",
    payment_method: "card",
    payment_status: "paid",
    created_at: "2026-08-01T10:00:00+09:00",
    subtotal: 40800,
    shipping_fee: 3000,
    total_amount: 43800,
    refunded_amount: 20400,
    items: [
      {
        id: 11,
        title: "환불된 교재",
        total_price: 20400,
        refunded_at: "2026-08-01T12:00:00+09:00",
        refund_amount: 20400,
      },
      { id: 12, title: "유지되는 교재", total_price: 20400, refunded_at: null, refund_amount: null },
    ],
  });

  assert.equal(order.refundedAmount, 20400);
  assert.equal(order.items[0].refundedAt, "2026-08-01T12:00:00+09:00");
  assert.equal(order.items[0].refundAmount, 20400);
  assert.equal(order.items[1].refundedAt, null);
  assert.equal(order.items[1].refundAmount, null);
  // 주문 자체는 부분환불이어도 기존 상태를 유지한다 (전 품목 환불 시에만 refunded).
  assert.equal(order.status, "preparing");
});

test("mapOrderToDisplayOrder defaults refundedAmount to 0 for orders created before the column existed", () => {
  const order = mapOrderToDisplayOrder({
    id: "order-legacy",
    order_number: "SB-20260701-0001",
    status: "confirmed",
    created_at: "2026-07-01T10:00:00+09:00",
    total_amount: 10000,
    items: [{ id: 21, title: "교재", total_price: 10000 }],
  });

  assert.equal(order.refundedAmount, 0);
  assert.equal(order.items[0].refundedAt, null);
});

test("mapOrderToDisplayOrder leaves paidAt empty for legacy orders without any payment timestamp", () => {
  const order = mapOrderToDisplayOrder({
    id: "order-2",
    order_number: "SB-20260710-1002",
    status: "pending",
    payment_method: "bank_transfer",
    payment_status: "pending",
    paid_at: null,
    pg_approved_at: null,
    created_at: "2026-07-10T12:30:00+09:00",
    subtotal: 10000,
    shipping_fee: 0,
    coupon_discount_amount: 0,
    total_amount: 10000,
    items: [],
  });

  // 결제 시각이 어디에도 없으면(미입금·paid_at 도입 전 무통장 주문)
  // 시트에서 '주문일시' 라벨로 폴백해야 한다.
  assert.equal(order.paidAt, null);
  assert.equal(order.couponDiscountAmount, 0);
});

test("mapOrderToDisplayOrder uses paid_at for bank transfers and prefers it over pg_approved_at", () => {
  // 무통장 입금확인 — 트리거가 스탬프한 paid_at이 결제일시로 쓰인다.
  const bankOrder = mapOrderToDisplayOrder({
    id: "order-3",
    order_number: "SB-20260713-1003",
    status: "preparing",
    payment_method: "bank_transfer",
    payment_status: "paid",
    paid_at: "2026-07-13T10:00:00+09:00",
    pg_approved_at: null,
    created_at: "2026-07-13T09:00:00+09:00",
    subtotal: 15000,
    shipping_fee: 3000,
    coupon_discount_amount: 0,
    total_amount: 18000,
    items: [],
  });
  assert.equal(bankOrder.paidAt, "2026-07-13T10:00:00+09:00");

  // 두 값이 모두 있으면 공통 컬럼인 paid_at이 우선.
  const pgOrder = mapOrderToDisplayOrder({
    id: "order-4",
    order_number: "SB-20260713-1004",
    status: "preparing",
    payment_method: "toss_pay",
    payment_status: "paid",
    paid_at: "2026-07-13T11:00:00+09:00",
    pg_approved_at: "2026-07-13T11:00:02+09:00",
    created_at: "2026-07-13T10:55:00+09:00",
    subtotal: 20000,
    shipping_fee: 0,
    coupon_discount_amount: 1000,
    total_amount: 19000,
    items: [],
  });
  assert.equal(pgOrder.paidAt, "2026-07-13T11:00:00+09:00");
});

test("filterOrdersByStatus keeps delivered orders inside the in-progress bucket", () => {
  const orders = [
    { id: 1, status: "pending" },
    { id: 2, status: "shipping" },
    { id: 3, status: "delivered" },
    { id: 4, status: "confirmed" },
    { id: 5, status: "cancelled" },
  ];

  assert.deepEqual(
    filterOrdersByStatus(orders, "in_progress").map((order) => order.id),
    [1, 2, 3],
  );
  assert.deepEqual(
    filterOrdersByStatus(orders, "cancelled").map((order) => order.id),
    [5],
  );
});

test("buildMemberDashboardSummarySnapshot recalculates live purchase and settlement metrics", () => {
  const summary = buildMemberDashboardSummarySnapshot({
    baseSummary: {
      on_sale_book_count: 3,
      estimated_on_sale_value: 45000,
    },
    completedSettlements: [
      {
        id: "completed-1",
        amount: 13800,
        status: "completed",
      },
    ],
    orders: [
      { id: 1, status: "paid", totalAmount: 23000 },
      { id: 2, status: "delivered", totalAmount: 8000 },
      { id: 3, status: "confirmed", totalAmount: 4000 },
    ],
    profile: {
      user_id: "member-1",
      email: "member@example.com",
      name: "홍길동",
      nickname: "수북왕",
      phone: "010-1234-5678",
      marketing_opt_in: true,
    },
    scheduledSettlements: [
      {
        id: "pending-1",
        amount: 6600,
        status: "pending",
      },
    ],
    settlementAccounts: [{ id: 7, is_default: true }],
    settlementSummary: {
      currentMonthAmount: 13800,
      totalAmount: 13800,
      expectedAmount: 6600,
      pendingCount: 1,
      completedCount: 1,
    },
    shipments: [
      {
        id: "pickup-1",
        createdAt: "2026-04-10T10:00:00+09:00",
        status: "listed",
        items: [
          { id: "book-1", statusLabel: "판매중", tone: "success", price: 8000 },
          { id: "book-2", statusLabel: "검수중", tone: "warning", price: null },
        ],
      },
    ],
    shippingAddresses: [{ id: 11, is_default: true }],
  });

  assert.equal(summary.shipping_address_count, 1);
  assert.equal(summary.settlement_account_count, 1);
  assert.equal(summary.purchase_in_progress_count, 2);
  assert.equal(summary.estimated_settled_value, 6600);
  assert.equal(summary.current_month_settlement_total, 13800);
  assert.equal(summary.total_settlement_amount, 13800);
  assert.equal(summary.on_sale_book_count, 3);
  assert.equal(summary.latest_shipment_status, "listed");
});

test("mapPickupRequestToShipment adds richer summary labels for completed pickup rows", () => {
  const shipment = mapPickupRequestToShipment({
    id: 21,
    request_number: "PU-2604-0001",
    status: "completed",
    item_count: 2,
    created_at: "2026-04-11T09:00:00+09:00",
    items: [
      { id: 1, title: "수학 N제", original_price: 12000 },
      { id: 2, title: "국어 모의고사", original_price: 8000 },
    ],
  });

  assert.equal(shipment.summaryLabel, "교재 2권 · 정산완료");
  assert.equal(shipment.items[0].statusLabel, "정산완료");
  assert.equal(shipment.items[0].tone, "neutral");
});

// ─── 검수 결과 표면화: 브리지된 books 형태의 items 매핑 ───

const inspectedPickupRow = {
  id: 77,
  request_number: "PU-2026-0077",
  status: "inspected",
  item_count: 10, // 신청 시 예상 권수 — 실측(items)과 다름
  created_at: "2026-07-10T09:00:00Z",
  items: [
    {
      id: 9001,
      title: "시대인재 서바이벌 수학",
      option: "시즌1",
      grade: "S",
      price: 12000,
      original_price: 19000,
      status: "on_sale",
      rejection_reason: null,
      rejection_photo_urls: [],
      inspector_note: null,
      inspected_at: "2026-07-11T02:00:00Z",
    },
    {
      id: 9002,
      title: "메가스터디 수분감",
      option: null,
      grade: "A_PLUS",
      price: 8000,
      original_price: null,
      status: "settled",
      rejection_reason: null,
      rejection_photo_urls: [],
      inspector_note: null,
      inspected_at: "2026-07-11T02:00:00Z",
    },
    {
      id: 9003,
      title: "찢어진 기출문제집",
      option: null,
      grade: "DISCARD",
      price: null,
      original_price: 15000,
      status: "discarded",
      rejection_reason: "표지 파손·낙서 다수",
      rejection_photo_urls: ["https://example.com/inspect1.jpg"],
      inspector_note: "복구 불가 수준의 훼손",
      inspected_at: "2026-07-11T02:10:00Z",
    },
    {
      id: 9004,
      title: "사유 없이 폐기된 책",
      option: null,
      grade: "DISCARD",
      price: null,
      original_price: null,
      status: "discarded",
      rejection_reason: null,
      rejection_photo_urls: [],
      inspector_note: null,
      inspected_at: null,
    },
  ],
};

test("mapPickupRequestToShipment maps inspected books with grade, price, and status chips", () => {
  const shipment = mapPickupRequestToShipment(inspectedPickupRow);

  // 실측 권수(4)가 예상 권수(10)를 대체
  assert.equal(shipment.bookCount, 4);

  const [onSale, settled, discarded] = shipment.items;

  // 판매중 책: 제목과 옵션 분리 + 확정 판매가 + 판매중 칩
  assert.equal(onSale.title, "시대인재 서바이벌 수학");
  assert.equal(onSale.optionLabel, "시즌1");
  assert.equal(onSale.price, 12000);
  assert.equal(onSale.isRejected, false);
  assert.equal(onSale.statusLabel, "판매중");
  assert.equal(onSale.tone, "success");

  // books.settled는 판매완료이며 입금 여부는 별도 정산 내역에서 확인한다.
  assert.equal(settled.statusLabel, "판매완료");
  assert.equal(settled.isRejected, false);

  // 폐기 책: 사유·사진·메모 노출 + 판매불가 칩
  assert.equal(discarded.isRejected, true);
  assert.equal(discarded.statusLabel, "판매불가");
  assert.equal(discarded.tone, "danger");
  assert.equal(discarded.rejectionReason, "표지 파손·낙서 다수");
  assert.deepEqual(discarded.rejectionPhotoUrls, ["https://example.com/inspect1.jpg"]);
  assert.equal(discarded.inspectorNote, "복구 불가 수준의 훼손");
});

test("mapPickupRequestToShipment flags reason-less discarded books as rejected", () => {
  const shipment = mapPickupRequestToShipment(inspectedPickupRow);
  const reasonless = shipment.items[3];

  // 사유 미입력이어도 status='discarded'면 판매불가로 판정 (사유는 '사유 미입력'으로 렌더)
  assert.equal(reasonless.isRejected, true);
  assert.equal(reasonless.statusLabel, "판매불가");
  assert.equal(reasonless.rejectionReason, null);
});

test("mapPickupRequestToShipment keeps legacy pickup_items shape working", () => {
  const shipment = mapPickupRequestToShipment({
    id: 78,
    request_number: "PU-2026-0078",
    status: "pending",
    item_count: 2,
    created_at: "2026-07-12T09:00:00Z",
    items: [
      { id: 1, title: "레거시 신청 교재", original_price: 15000 },
    ],
  });

  const [legacyItem] = shipment.items;
  assert.equal(legacyItem.title, "레거시 신청 교재");
  // 확정가 없으면 정가 fallback
  assert.equal(legacyItem.price, 15000);
  assert.equal(legacyItem.isRejected, false);
  // 책 상태가 없으면 신청 단계 라벨로 fallback
  assert.equal(legacyItem.statusLabel, "신청완료");
});

// 2026-08-05: 구 수북 시절 수거건(수거신청 레코드 없는 shipment) 노출 경로
test("mapPickupRequestToShipment renders legacy shipments with shipment-number label and books", () => {
  const shipment = mapPickupRequestToShipment({
    id: "legacy-23",
    source: "legacy_shipment",
    legacy_shipment_id: 23,
    request_number: null,
    status: "inspected",
    item_count: 2,
    created_at: "2026-02-20T05:00:00Z",
    items: [
      {
        id: 501,
        title: "키센스 영어",
        option: null,
        grade: "A",
        price: 9200,
        original_price: 14000,
        status: "settled",
        rejection_reason: null,
        rejection_photo_urls: [],
        inspector_note: null,
        inspected_at: "2026-02-22T02:00:00Z",
      },
      {
        id: 502,
        title: "FEED100 국어",
        option: null,
        grade: "S",
        price: 10000,
        original_price: 16000,
        status: "on_sale",
        rejection_reason: null,
        rejection_photo_urls: [],
        inspector_note: null,
        inspected_at: "2026-02-22T02:00:00Z",
      },
    ],
  });

  // 신청 id와 충돌하지 않는 문자열 id 유지
  assert.equal(shipment.id, "legacy-23");
  // PU 요청번호가 없으니 shipment 번호로 표기
  assert.equal(shipment.reference, null);
  assert.equal(shipment.referenceLabel, "#23");
  // inspected → 판매중(listed) 진행 상태
  assert.equal(shipment.status, "listed");
  assert.equal(shipment.summaryLabel, "교재 2권 · 검수완료");
  assert.equal(shipment.items.length, 2);
  assert.equal(shipment.items[0].statusLabel, "판매완료");
  assert.equal(shipment.items[1].statusLabel, "판매중");
});

test("mapPickupRequestToShipment keeps referenceLabel null for normal pickup requests", () => {
  const shipment = mapPickupRequestToShipment(inspectedPickupRow);
  assert.equal(shipment.referenceLabel, null);
  assert.equal(shipment.reference, "PU-2026-0077");
});

test("mapRecentShipmentRowToDisplay converts aggregate fallback rows into safe compact cards", () => {
  const shipment = mapRecentShipmentRowToDisplay({
    id: 23,
    pickup_date: "2026-02-21",
    status: "inspected",
    created_at: "2026-02-20T05:00:00Z",
    book_count: 15,
    on_sale_book_count: 11,
    settled_book_count: 4,
  });

  assert.equal(shipment.id, "recent-23");
  assert.equal(shipment.referenceLabel, "#23");
  assert.equal(shipment.status, "listed");
  assert.equal(shipment.bookCount, 15);
  assert.equal(shipment.summaryLabel, "교재 15권");
  // 책 목록이 없는 요약 행 — SalesTab이 items.map으로 죽지 않도록 항상 배열
  assert.deepEqual(shipment.items, []);
  assert.equal(shipment.compact, true);
});
