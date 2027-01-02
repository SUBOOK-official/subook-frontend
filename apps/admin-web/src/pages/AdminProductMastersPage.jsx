import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAdminListState, useDebouncedSearch } from "../lib/useAdminListState";
import AdminSavedViews from "../components/AdminSavedViews";
import AdminViewTabs from "../components/AdminViewTabs";
import AdminFilterPopover from "../components/AdminFilterPopover";
import AdminDialog from "../components/AdminDialog";
import AdminShell from "../components/AdminShell";
import { createAdminJobRecorder } from "../lib/adminJobRecorder";
import AdminPagination from "../components/AdminPagination";
import DestructiveConfirmModal from "../components/DestructiveConfirmModal";
import ProductMasterEditModal from "../components/ProductMasterEditModal";
import { isSupabaseConfigured, supabase } from "@shared-supabase/adminSupabaseClient";
import { formatCurrency, formatDate } from "@shared-domain/format";
import { productStatusLabel as STATUS_LABEL } from "@shared-domain/status";
import StatusBadge from "@shared-domain/StatusBadge";
import { CloseIcon, PlusIcon, SearchIcon } from "../components/icons";
import { downloadInventoryAuditXlsx } from "../lib/inventoryAuditExport";
import { COVER_BUCKET, uploadImageToBucket } from "../lib/adminImageUpload";
import { BusyText, InlineLoading, LoadingOverlay } from "../components/Loading";
import {
  prepareStudioImagePayload,
  requestStudioGeneration,
  studioResultToFile,
} from "../lib/studioClient";

// 식스샵 스타일 어드민 상품 마스터 페이지.
// products 테이블을 1차 단위로 표시하고, 행 클릭 시 그 product에 link된
// books 인스턴스(셀러별/등급별)를 모달로 보여준다.

// 상품 공개 설정(is_listed)과 가용 재고로 상태를 계산한다.
// 상태는 읽기 전용이며 상품 공개 설정은 admin_bulk_set_products_visibility로 변경한다.
const STATUS_BADGE = {
  selling: "bg-emerald-100 text-emerald-800",
  sold_out: "bg-amber-100 text-amber-800",
  hidden: "bg-slate-200 text-slate-500",
};

const BRAND_OPTIONS = [
  "시대인재",
  "강남대성",
  "대성마이맥",
  "이투스",
  "EBS",
  "메가스터디",
  "이감",
  "상상국어평가연구소",
  "전일학원",
];

const SUBJECT_OPTIONS = ["국어", "수학", "영어", "과학", "사회", "한국사", "기타"];

const BOOK_TYPE_OPTIONS = ["기출", "모의고사", "N제", "EBS", "주간지", "내신", "개념", "워크북"];

// 2026-05-19 정책: 신규 입고는 모두 S(새 책). 등급은 S/A+ 이원화.
// A 라벨은 기존 데이터 표시용으로만 유지 (admin 신규 입력 옵션에서는 제거됨).
const CONDITION_LABEL = {
  S: "S (새 책)",
  A_PLUS: "A+ (사용감 적음)",
  A: "A (사용감 있음)",
};

// 재고 점검 항목 (2026-09-15) — 주문이 들어온 뒤에야 위치 미지정이 발견되던 문제 대응.
// key는 admin_get_inventory_issue_summary 응답·admin_list_products_with_inventory p_issue와 같다.
// 점검 대상 권: 판매중 + 출고 전(입금대기·결제완료·준비중) 주문에 잡힌 권.
const INVENTORY_ISSUES = [
  { key: "missing_location", label: "위치 미지정", hint: "판매중·출고 전 주문 권 중 창고 위치가 비어 있음(자체 판매 교재 제외)", fix: "상품을 눌러 권별 현황에서 위치를 입력" },
  { key: "missing_serial", label: "일련번호 없음", hint: "판매중·출고 전 주문 권 중 일련번호가 없음(자체 판매 교재 제외)", fix: "상품을 눌러 권별 현황에서 번호를 입력" },
  { key: "missing_detail_photo", label: "상세 사진 없음", hint: "판매중 권 중 상세 사진이 0장(자체 판매 교재 제외)", fix: "'수정'에서 상세 사진 등록" },
  { key: "missing_price", label: "판매가 없음", hint: "판매중인데 가격이 비어 있어 스토어에 노출할 수 없음", fix: "'수정'에서 판매가 입력" },
  { key: "hidden_on_sale", label: "판매중 비노출", hint: "판매중 재고인데 스토어에 노출되지 않음", fix: "가격 확인 후 '공개'" },
  { key: "missing_cover", label: "표지 없음", hint: "판매중 재고가 있는데 상품 표지가 없음", fix: "'수정'에서 표지 등록" },
];

// 목록 위 업무 탭 (2026-11-16) — 상태 카드 4개와 재고 점검 줄을 한 줄로 합쳤다.
// 전체·판매중·품절·숨김은 ?status=, 점검 필요는 ?issue= 와 1:1로 맞는다.
const PRODUCT_VIEW_TABS = [
  { key: "all", label: "전체", status: "" },
  { key: "selling", label: "판매중", status: "selling" },
  { key: "sold_out", label: "품절", status: "sold_out" },
  { key: "hidden", label: "숨김", status: "hidden" },
  { key: "issues", label: "점검 필요", tone: "danger" },
];

const CATEGORY_FILTERS = [
  { key: "brand", label: "브랜드", options: BRAND_OPTIONS },
  { key: "subject", label: "과목", options: SUBJECT_OPTIONS },
  { key: "book_type", label: "유형", options: BOOK_TYPE_OPTIONS },
];

const BULK_BAR_BUTTON =
  "rounded-lg bg-white/10 px-3 py-1.5 text-[13px] font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-50";

// 목록 행에 붙일 점검 배지 — 0건 항목은 뺀다
function productIssueBadges(issues) {
  if (!issues) return [];
  return INVENTORY_ISSUES.flatMap((issue) => {
    const value = issues[issue.key];
    if (issue.key === "missing_cover") return value ? [{ key: issue.key, label: issue.label }] : [];
    return Number(value) > 0 ? [{ key: issue.key, label: `${issue.label} ${value}권` }] : [];
  });
}

// 상태 변경 이력 UI는 2026-08-10 제거 (상세 모달에서 비노출).
// 기록 자체(book_change_logs·product_status_logs)와 admin_get_product_status_history RPC는
// 감사 목적으로 그대로 유지 — 다시 노출하려면 이 페이지에 조회/렌더만 붙이면 된다.

function priceRangeLabel(min, max) {
  if (min == null && max == null) return "-";
  if (min === max) return formatCurrency(min);
  return `${formatCurrency(min)} ~ ${formatCurrency(max)}`;
}

// 로컬(KST) 기준 YYYY-MM-DD — 엑셀 기간 프리셋용
function localDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function daysAgoStr(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return localDateStr(d);
}

function AdminProductMastersPage() {
  const navigate = useNavigate();
  const [list, updateList] = useAdminListState({ q: "", page: 1, brand: "", subject: "", book_type: "", status: "", issue: "", sort: "updated", product: "" });
  const currentPage = list.page;
  const setCurrentPage = (page) => updateList({ page }, { replace: false });
  const search = list.q;
  const [searchInput, setSearchInput] = useDebouncedSearch(list.q, (q) => updateList({ q }));
  const filters = useMemo(() => ({ brand: list.brand, subject: list.subject, book_type: list.book_type, status: list.status, issue: list.issue }), [list.brand, list.subject, list.book_type, list.status, list.issue]);
  const setFilters = (value) => updateList(typeof value === "function" ? value(filters) : value);
  const sortKey = list.sort;
  const setSortKey = (sort) => updateList({ sort });
  const detailRequestRef = useRef(0);
  const [products, setProducts] = useState([]);

  const [totalCount, setTotalCount] = useState(0);
  const [destructiveModal, setDestructiveModal] = useState(null);
  const PRODUCTS_PAGE_SIZE = 50;
  const [summary, setSummary] = useState({ total: 0, selling: 0, sold_out: 0, hidden: 0 });

  // 재고 점검 요약 (항목별 권수·상품수)
  const [issueSummary, setIssueSummary] = useState(null);
  // 정렬 — 기본 '최근 수정순' (2026-07-22 운영자 피드백: 기존 상품에 재고를 추가하면
  // 등록순 정렬에선 과거 위치에 묻혀 못 찾음. updated_at은 books 변경 트리거가 유지)

  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);
  // 상세 모달
  const [detailTarget, setDetailTarget] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [bookBusyId, setBookBusyId] = useState(null);
  // 권별 위치/일련번호 인라인 수정 (2026-07-18 재고 실사 이관)
  const [invEdit, setInvEdit] = useState(null);
  const [invSaving, setInvSaving] = useState(false);
  // 수북 자체 판매 교재 지정 (2026-09-15) — 위치·일련번호·상세 사진 점검 제외
  const [directSaleBusy, setDirectSaleBusy] = useState(false);
  const [appPackage, setAppPackage] = useState(null);
  const [appPackageBusy, setAppPackageBusy] = useState(false);
  // 일성월심 앱 상품은 재고 제한 없이 판다(2027-01-02) — 목록의 재고 칸에 세트 수 대신 '제한 없음'을 보여 준다.
  // 읽지 못하면 빈 집합이라 예전처럼 숫자가 보인다
  const [unlimitedIds, setUnlimitedIds] = useState(() => new Set());
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let stale = false;
    supabase.from("ilseong_app_products").select("product_id").then(({ data }) => {
      if (!stale && Array.isArray(data)) setUnlimitedIds(new Set(data.map((row) => Number(row.product_id))));
    });
    return () => {
      stale = true;
    };
  }, []);
  // 수정 모달 (제목/가격/사진 — 2026-07-06 피드백)
  const [editTarget, setEditTarget] = useState(null);
  const requestIdRef = useRef(0);

  // 일괄 선택
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkProcessing, setBulkProcessing] = useState(false);
  // 표지 AI 일괄 변환 진행률 (2026-07-22)
  const [bulkStudioProgress, setBulkStudioProgress] = useState(null);
  // 재고 전수조사 엑셀 (R2: 구 대시보드 catalog 뷰에서 이식, 2026-07-22 등록일 범위 추가)
  const [isInventoryExporting, setIsInventoryExporting] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportRange, setExportRange] = useState({ from: "", to: "" });
  // 사용자(책 주인 = 수거신청자)별 추출 (2026-07-23 운영자 피드백)
  const [exportSeller, setExportSeller] = useState("");

  const toggleSelectId = (id) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds((current) => {
      if (current.size === products.length && products.length > 0) return new Set();
      return new Set(products.map((p) => p.id));
    });
  };

  // 완전 삭제 (2026-07-22): 주문·정산 이력이 없는 상품만 책과 함께 하드 삭제.
  // 구 admin_bulk_delete_products는 책이 1권이라도 있으면 무조건 차단이라 사실상
  // 아무것도 못 지웠음 — 이력 보호 조건만 남기고 진짜 삭제로 교체.
  const runBulkProductDelete = async (ids) => {
    setBulkProcessing(true);
    try {
      const { data, error } = await supabase.rpc("admin_bulk_hard_delete_products", { p_ids: ids });
      if (error) {
        showToast(error.message || "삭제에 실패했습니다.", "error");
      } else {
        const deletedProducts = data?.deleted_products ?? 0;
        const deletedBooks = data?.deleted_books ?? 0;
        const skipped = Array.isArray(data?.skipped) ? data.skipped : [];
        if (skipped.length > 0) {
          console.warn("[하드 삭제] 보호되어 건너뜀:", skipped);
        }
        showToast(
          `완전 삭제 ${deletedProducts}종 · ${deletedBooks}권` +
            (skipped.length > 0
              ? ` / ${skipped.length}종 보호됨(${skipped[0]?.reason ?? "이력 존재"}${skipped.length > 1 ? " 외" : ""})`
              : ""),
          skipped.length > 0 ? "info" : "success",
        );
      }
      setSelectedIds(new Set());
      await loadProducts();
    } finally {
      setBulkProcessing(false);
    }
  };

  // 상품 공개 설정을 저장하고 공개 조건을 충족하는 권별 재고에 반영한다.
  const runBulkProductVisibility = async (isPublic, ids) => {
    setBulkProcessing(true);
    try {
      const { data, error } = await supabase.rpc("admin_bulk_set_products_visibility", {
        p_product_ids: ids,
        p_is_public: isPublic,
      });
      if (error) {
        showToast(error.message || "일괄 변경에 실패했습니다.", "error");
      } else {
        const books = data?.updated_books ?? 0;
        const skipped = Array.isArray(data?.skipped_product_ids) ? data.skipped_product_ids.length : 0;
        showToast(
          `상품 ${isPublic ? "공개" : "숨김"} 설정 완료 · 재고 ${books}권 반영` +
            (skipped > 0 ? ` / ${skipped}개 상품은 재고의 공개 조건을 확인해 주세요` : ""),
          skipped > 0 ? "info" : "success",
        );
      }
      setSelectedIds(new Set());
      await loadProducts();
    } finally {
      setBulkProcessing(false);
    }
  };

  // 표지 AI 일괄 변환 (2026-07-22): 현재 표지를 내려받아 스튜디오 변환 후 교체.
  // 화/수 실물사진으로 등록된 표지 45종 백필 겸 영구 기능. 순차 처리(레이트리밋 회피).
  const runBulkCoverStudio = async (ids) => {
    setBulkProcessing(true);
    // 실시간 진행 패널 (2026-07-23 운영자 피드백: 어떤 상품이 변환 중인지 보이게)
    setBulkStudioProgress({ done: 0, total: ids.length, current: null, log: [], finished: false });
    const failures = [];
    let converted = 0;
    let recorder;
    let completed = 0;
    try {
      recorder = await createAdminJobRecorder({ kind: "cover", label: "상품 표지 AI 변환", total: ids.length, href: "/admin/products", targets: ids }, showToast);
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token || "";
      if (!accessToken) throw new Error("로그인 세션이 만료되었습니다. 다시 로그인해 주세요.");
      for (let i = 0; i < ids.length; i += 1) {
        const id = ids[i];
        const target = products.find((p) => p.id === id);
        const title = target?.title ?? `#${id}`;
        setBulkStudioProgress((p) => (p ? { ...p, current: title } : p));
        try {
          const coverUrl = target?.cover_image_url;
          if (!coverUrl) throw new Error("표지 없음");
          const res = await fetch(coverUrl);
          if (!res.ok) throw new Error("표지 다운로드 실패");
          const blob = await res.blob();
          const name = decodeURIComponent((coverUrl.split("/").pop() || "cover.jpg").split("?")[0]);
          const file = new File([blob], name, { type: blob.type || "image/jpeg" });
          const payload = await prepareStudioImagePayload(file);
          const generated = await requestStudioGeneration(accessToken, payload);
          const studioFile = studioResultToFile(generated, file.name);
          const url = await uploadImageToBucket(COVER_BUCKET, studioFile, "studio-batch");
          if (!url) throw new Error("변환본 업로드 실패");
          const { error: rpcError } = await supabase.rpc("admin_set_product_cover", {
            p_product_id: id,
            p_cover_image_url: url,
          });
          if (rpcError) throw new Error(rpcError.message || "표지 반영 실패");
          converted += 1;
          setBulkStudioProgress((p) =>
            p ? { ...p, done: i + 1, current: null, log: [...p.log, { id, title, ok: true }] } : p,
          );
        } catch (err) {
          const message = err?.message || "알 수 없는 오류";
          failures.push({ id, title, message });
          setBulkStudioProgress((p) =>
            p ? { ...p, done: i + 1, current: null, log: [...p.log, { id, title, ok: false, message }] } : p,
          );
        }
        completed = i + 1;
        await recorder.advance(completed, failures);
      }
      await recorder.finish(completed, failures);
      if (failures.length > 0) console.warn("[표지 AI 변환] 실패 목록:", failures);
      showToast(
        `표지 AI 변환 ${converted}건 완료` + (failures.length > 0 ? ` / 실패 ${failures.length}건 — 아래 패널에서 확인` : ""),
        failures.length > 0 ? "info" : "success",
      );
    } catch (err) {
      await recorder?.finish(completed, [...failures, { message: err?.message || "작업 중단" }]);
      showToast(err?.message || "표지 AI 변환을 시작하지 못했습니다.", "error");
    } finally {
      // 패널은 닫기 버튼으로 직접 닫을 때까지 유지 — 실패 목록 확인용
      setBulkStudioProgress((p) => (p ? { ...p, current: null, finished: true } : p));
      setBulkProcessing(false);
      setSelectedIds(new Set());
      await loadProducts();
    }
  };

  const handleBulkProductAction = (action) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    if (action === "delete") {
      setDestructiveModal({
        title: `상품 완전 삭제 — ${ids.length}건`,
        description:
          `선택 ${ids.length}개 상품을 연결된 재고(책)와 함께 완전히 삭제합니다.\n\n` +
          `· 주문·정산 이력이 있는 상품, 판매완료/폐기 책이 있는 상품은 자동으로 보호(건너뜀)됩니다.\n` +
          `· 장바구니·찜·재입고 알림 연결은 함께 정리됩니다.\n\n` +
          `이 작업은 되돌릴 수 없습니다.`,
        confirmPhrase: "삭제",
        reasonRequired: false,
        confirmLabel: `${ids.length}건 완전 삭제`,
        run: async () => {
          await runBulkProductDelete(ids);
        },
      });
      return;
    }

    if (action === "cover_studio") {
      setDestructiveModal({
        title: `표지 AI 변환 — ${ids.length}건`,
        description:
          `선택 ${ids.length}개 상품의 현재 표지를 AI 스튜디오 사진으로 변환해 교체합니다.\n\n` +
          `· 상품당 20초 안팎 걸리며 순서대로 처리됩니다.\n` +
          `· 표지가 없는 상품은 건너뜁니다.\n` +
          `· 이미 변환된 표지(_studio)를 다시 변환하면 이중 변환될 수 있으니 선택을 확인해 주세요.\n\n` +
          `기존 표지 이미지는 새 변환본으로 교체됩니다.`,
        confirmPhrase: "변환",
        reasonRequired: false,
        confirmLabel: `${ids.length}건 변환 시작`,
        run: async () => {
          await runBulkCoverStudio(ids);
        },
      });
      return;
    }

    const isPublic = action === "selling";
    const label = isPublic ? "공개(노출)" : "숨김";
    setDestructiveModal({
      title: `${ids.length}개 상품 일괄 ${label}`,
      description:
        `선택 ${ids.length}개 상품을 일괄 ${label} 처리합니다.\n\n` +
        (isPublic
          ? `· 판매중이고 가격이 입력된 재고가 즉시 스토어에 노출됩니다.\n· 가격이 없는 재고는 노출 대상에서 제외됩니다.\n· 검수가 완료되지 않은 상품이 공개되면 클레임이 발생할 수 있습니다.`
          : `· 상품을 스토어에서 내립니다. 재입고되어도 직접 공개하기 전까지 숨김을 유지합니다.`),
      confirmPhrase: action,
      reasonRequired: false,
      confirmLabel: `${ids.length}건 ${label}`,
      run: async () => {
        await runBulkProductVisibility(isPublic, ids);
      },
    });
  };

  // products 갱신 시에는 살아남은 id만 유지 (입력 변경에 의한 초기화는 별도 effect).
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const surviving = new Set();
      products.forEach((p) => {
        if (prev.has(p.id)) surviving.add(p.id);
      });
      return surviving.size === prev.size ? prev : surviving;
    });
  }, [products]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [search, filters, currentPage, sortKey]);

  const showToast = useCallback((message, tone = "info") => {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  // 재고 전수조사 엑셀 다운로드 — 셀러·상품·판매가·정산여부 스냅샷.
  // 등록일(books.created_at) 범위를 선택할 수 있다 (비우면 전체, 2026-07-22).
  const handleDownloadInventoryAudit = async () => {
    if (!isSupabaseConfigured || isInventoryExporting) {
      return;
    }
    setIsInventoryExporting(true);
    try {
      const { rowCount } = await downloadInventoryAuditXlsx({
        fromDate: exportRange.from || null,
        toDate: exportRange.to || null,
        sellerQuery: exportSeller.trim() || null,
      });
      const rangeLabel =
        exportRange.from || exportRange.to
          ? ` (등록일 ${exportRange.from || "처음"}~${exportRange.to || "오늘"})`
          : "";
      const sellerLabel = exportSeller.trim() ? ` · 셀러 '${exportSeller.trim()}'` : "";
      showToast(`${rowCount.toLocaleString("ko-KR")}행 재고 엑셀을 다운로드했습니다${rangeLabel}${sellerLabel}.`, "success");
      setExportDialogOpen(false);
    } catch (exportError) {
      showToast(
        exportError instanceof Error ? exportError.message : "재고 엑셀 생성에 실패했습니다.",
        "error",
      );
    } finally {
      setIsInventoryExporting(false);
    }
  };

  const loadProducts = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    const currentRequestId = ++requestIdRef.current;
    setIsLoading(true);

    const params = {
      p_limit: PRODUCTS_PAGE_SIZE,
      p_offset: (currentPage - 1) * PRODUCTS_PAGE_SIZE,
      p_sort: sortKey,
    };
    if (search.trim()) params.p_search = search.trim();
    if (filters.brand) params.p_brand = filters.brand;
    if (filters.subject) params.p_subject = filters.subject;
    if (filters.book_type) params.p_book_type = filters.book_type;
    if (filters.status) params.p_status = filters.status;
    if (filters.issue) params.p_issue = filters.issue;

    const [listRes, summaryRes, issueRes] = await Promise.all([
      supabase.rpc("admin_list_products_with_inventory", params),
      supabase.rpc("admin_get_products_summary"),
      supabase.rpc("admin_get_inventory_issue_summary"),
    ]);
    if (currentRequestId !== requestIdRef.current) return;

    if (listRes.error) {
      showToast(listRes.error.message || "상품 목록을 불러오지 못했습니다.", "error");
      setProducts([]);
      setTotalCount(0);
    } else {
      const raw = listRes.data;
      if (Array.isArray(raw)) {
        setProducts(raw);
        // 페이지가 가득 차면 정확한 총량을 알 수 없음 — 0이면 다음 페이지로 못 가므로
        // "최소 한 페이지 더 있음"으로 표현한다.
        setTotalCount(
          raw.length < PRODUCTS_PAGE_SIZE
            ? (currentPage - 1) * PRODUCTS_PAGE_SIZE + raw.length
            : currentPage * PRODUCTS_PAGE_SIZE + 1,
        );
      } else if (raw && typeof raw === "object") {
        setProducts(Array.isArray(raw.items) ? raw.items : []);
        setTotalCount(Number(raw.total_count) || 0);
      } else {
        setProducts([]);
        setTotalCount(0);
      }
    }
    if (!summaryRes.error && summaryRes.data) {
      setSummary(summaryRes.data);
    }
    // 점검 요약은 부가 정보 — 실패해도 목록은 그대로 보여준다
    setIssueSummary(!issueRes.error && issueRes.data ? issueRes.data : null);
    setIsLoading(false);
  }, [search, filters, showToast, currentPage, sortKey]);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void loadProducts();
    }, 200);
    return () => window.clearTimeout(timerId);
  }, [loadProducts]);

  // 단건 공개/숨김 — 일괄 액션과 동일하게 books.is_public 경로 (2026-07-25).
  // products.status는 재고 파생값이라(가드 트리거가 쓰기를 재고 기준으로 수렴)
  // 직접 쓰기가 무의미해짐 — 구 상태 드롭다운(admin_set_product_status)은
  // 성공 토스트만 뜨는 no-op이어서 제거하고 이 버튼으로 대체.
  const handleProductVisibility = async (product, nextPublic) => {
    setBusyId(product.id);
    const { data, error } = await supabase.rpc("admin_bulk_set_products_visibility", {
      p_product_ids: [product.id],
      p_is_public: nextPublic,
    });
    setBusyId(null);
    if (error) {
      showToast(error.message || "노출 변경에 실패했습니다.", "error");
      return;
    }
    const updatedBooks = data?.updated_books ?? 0;
    const skipped =
      Array.isArray(data?.skipped_product_ids) && data.skipped_product_ids.length > 0;
    if (nextPublic && skipped) {
      showToast("상품 공개 설정을 저장했습니다. 재고의 가격·검수 정보 등 공개 조건을 확인해 주세요.", "info");
    } else if (updatedBooks === 0 && (data?.updated_products ?? 0) === 0) {
      showToast(`이미 ${nextPublic ? "공개" : "숨김"} 상태입니다.`, "info");
    } else {
      showToast(
        `"${product.title}" 상품을 ${nextPublic ? "공개" : "숨김"}로 설정했습니다.`,
        "success",
      );
    }
    await loadProducts();
  };

  // 상세 모달 열기 — 권별 현황 로드
  const openDetail = useCallback(async (product) => {
    const request = ++detailRequestRef.current;
    setDetailTarget(product);
    setDetailData(null);
    setInvEdit(null);
    setIsDetailLoading(true);
    const invRes = await supabase.rpc("admin_get_product_inventory", { p_product_id: product.id });
    if (request !== detailRequestRef.current) return;
    setIsDetailLoading(false);
    if (invRes.error) {
      showToast(invRes.error.message || "상세 정보를 불러오지 못했습니다.", "error");
      return;
    }
    setDetailData(invRes.data);
    // 일성월심 앱 패키지 여부 — 실패하면(함수 미배포 등) 버튼만 숨긴다
    setAppPackage(null);
    const appRes = await supabase.rpc("admin_get_ilseong_app_product", { p_product_id: product.id });
    if (request !== detailRequestRef.current) return;
    setAppPackage(appRes.error ? null : appRes.data);
  }, [showToast]);
  useEffect(() => {
    if (!list.product) { detailRequestRef.current += 1; setDetailTarget(null); setDetailData(null); return undefined; }
    let active = true;
    supabase.from("products").select("*").eq("id", list.product).maybeSingle().then(({ data, error }) => {
      if (!active) return;
      if (error || !data) { showToast(error?.message || "상품을 찾을 수 없습니다.", "error"); return; }
      void openDetail(data);
    });
    return () => { active = false; detailRequestRef.current += 1; };
  }, [list.product, openDetail, showToast]);
  const closeDetail = () => {
    updateList({ product: "" }, { resetPage: false });
    detailRequestRef.current += 1;
    setDetailTarget(null);
    setDetailData(null);
    setInvEdit(null);
  };

  const handleBookVisibility = async (book, nextValue) => {
    setBookBusyId(book.id);
    const { error } = await supabase.rpc("admin_set_book_visibility", {
      p_book_id: book.id,
      p_is_public: nextValue,
    });
    setBookBusyId(null);
    if (error) {
      showToast(error.message || "노출 변경에 실패했습니다.", "error");
      return;
    }
    showToast(nextValue ? "노출 처리되었습니다." : "노출 해제되었습니다.", "success");
    // 모달 데이터 갱신 + 목록 갱신 (재고/min/max 변동)
    if (detailTarget) await openDetail(detailTarget);
    await loadProducts();
  };

  const handleBookSold = (book) => {
    const product = detailTarget;
    const bookLabel = [product?.title, book.option, book.serial_number != null ? `No.${book.serial_number}` : null]
      .filter(Boolean).join(" · ");
    setDestructiveModal({
      title: "수동 판매완료 처리",
      description:
        `${bookLabel} 1권을 판매완료로 처리하시겠습니까?\n\n` +
        "· 이 권은 판매 재고에서 제외되어 더 이상 구매할 수 없습니다.\n" +
        "· 등록된 판매가와 수거 당시 수수료, 남은 상품화 비용을 반영한 정산 예정 내역이 함께 생성됩니다.\n" +
        "· 자체매입·자체판매 교재는 판매자 정산 대상에서 제외됩니다. 실제 입금은 정산 메뉴에서 별도로 처리해 주세요.\n" +
        "· 실제 판매된 교재인지 확인한 뒤 진행해 주세요.",
      confirmLabel: "판매완료 처리",
      run: async () => {
        const detailRequest = detailRequestRef.current;
        setBookBusyId(book.id);
        try {
          const { data, error } = await supabase.rpc("admin_mark_book_sold", { p_book_id: book.id });
          if (error) throw error;
          const resultMessage = data?.settlement_created
            ? `판매완료 · 정산 예정 ${formatCurrency(data.net_amount)} 등록 (${formatDate(data.scheduled_date)})`
            : data?.settlement_excluded
              ? "판매완료 처리했습니다. 자체매입·자체판매 교재는 판매자 정산 대상이 아닙니다."
              : "이미 판매완료 및 정산 내역이 등록된 교재입니다.";
          showToast(resultMessage, "success");
          if (product && detailRequest === detailRequestRef.current) await openDetail(product);
          await loadProducts();
        } catch (error) {
          showToast(error.message || "판매완료 처리에 실패했습니다. 현재 상태를 확인한 뒤 다시 시도해 주세요.", "error");
        } finally {
          setBookBusyId(null);
        }
      },
    });
  };

  // 권별 폐기 (2026-08-11 대표 요청) — 배송 준비 중 답지 누락/파손을 발견했을 때
  // 그 권 하나만 재고에서 내린다. 검수 상세 페이지의 일괄 폐기와 같은 RPC를 쓰며
  // 재고 화면 진입점만 추가한 것 (하드 삭제가 아니라 status='discarded'):
  //   · 위탁 이력·정산 근거는 books 행에 그대로 남는다
  //   · is_public=false·상품 상태 재계산은 books 트리거가 처리
  //   · 활성 주문이 있는 권은 books_discard_active_order_guard가 차단(환불이 먼저)
  const handleBookDiscard = (book) => {
    const bookLabel = [
      book.seller_name || "수북 자체 매입",
      book.option || null,
      book.serial_number != null ? `No.${book.serial_number}` : null,
    ]
      .filter(Boolean)
      .join(" · ");

    setDestructiveModal({
      title: "이 권만 폐기",
      description:
        `${bookLabel} 1권을 폐기 처리합니다.\n\n` +
        `· 스토어에서 즉시 내려가고 정산 대상에서 빠집니다.\n` +
        `· 같은 상품의 다른 권은 그대로 판매됩니다.`,
      reasonRequired: false,
      confirmLabel: "폐기 처리",
      run: async () => {
        setBookBusyId(book.id);
        const { data, error } = await supabase.rpc("admin_bulk_update_books_status", {
          p_ids: [book.id],
          p_status: "discarded",
          p_reason: null,
        });
        setBookBusyId(null);
        if (error) {
          showToast(error.message || "폐기 처리에 실패했습니다.", "error");
          return;
        }
        // RPC는 권별 예외를 삼키고 failures로 돌려준다 — 활성 주문 가드가 여기로 온다
        if ((data?.fail_count ?? 0) > 0) {
          const failure = Array.isArray(data?.failures) ? data.failures[0] : null;
          showToast(`폐기하지 못했습니다 — ${failure?.reason || "알 수 없는 오류"}`, "error");
        } else {
          showToast(`${bookLabel} 1권을 폐기 처리했습니다.`, "success");
        }
        if (detailTarget) await openDetail(detailTarget);
        await loadProducts();
      },
    });
  };

  // 수북 자체 판매 교재 지정/해제 — 콜라보 신품처럼 창고 위치·일련번호·상세 사진이 없는 게 정상인 교재
  const handleDirectSaleToggle = async () => {
    if (!detailTarget || directSaleBusy) return;
    const next = detailData?.product?.is_direct_sale !== true;
    setDirectSaleBusy(true);
    const { error } = await supabase.rpc("admin_set_product_direct_sale", {
      p_product_id: detailTarget.id,
      p_is_direct_sale: next,
    });
    setDirectSaleBusy(false);
    if (error) {
      showToast(error.message || "자체 판매 설정을 바꾸지 못했습니다.", "error");
      return;
    }
    showToast(
      next ? "자체 판매 교재로 지정했습니다. 위치·일련번호·상세 사진 점검에서 빠집니다." : "자체 판매 지정을 해제했습니다.",
      "success",
    );
    await openDetail(detailTarget);
    await loadProducts();
  };

  // 일성월심 앱 상품에서 떼기 — 앱 상품에 잇는 일은 어느 앱 상품인지 골라야 해서
  // 일성월심 앱 › 상품·판매에서 한다(거기서 상품을 새로 만들거나 이 상품의 번호로 잇는다).
  const handleAppPackageToggle = async () => {
    if (!detailTarget || appPackageBusy || !appPackage) return;
    const next = appPackage.is_app_package !== true;
    if (next) {
      navigate("/admin/ilseong?view=books");
      return;
    }
    if (!window.confirm("이 상품을 일성월심 앱 학습지에서 뗍니다.\n이 상품을 사도 앱에 교재가 등록되지 않게 됩니다. 이미 결제된 주문의 등록은 그대로입니다.")) return;
    setAppPackageBusy(true);
    const { data, error } = await supabase.rpc("admin_set_ilseong_app_product", {
      p_product_id: detailTarget.id,
      p_is_app_package: next,
    });
    setAppPackageBusy(false);
    if (error) {
      showToast(error.message || "앱 패키지 설정을 바꾸지 못했습니다.", "error");
      return;
    }
    setAppPackage(data);
    showToast("일성월심 앱 학습지에서 뗐습니다.", "success");
    await openDetail(detailTarget);
    await loadProducts();
  };

  // 권별 위치/일련번호 저장 — 빈 입력은 값 비우기(clear)로 처리
  const handleInventoryMetaSave = async () => {
    if (!invEdit) return;
    const serialTrim = String(invEdit.serial ?? "").trim();
    const locTrim = String(invEdit.location ?? "").trim();
    const serialNum = serialTrim === "" ? null : Number(serialTrim);
    if (serialTrim !== "" && (!Number.isInteger(serialNum) || serialNum <= 0)) {
      showToast("일련번호는 1 이상의 정수여야 합니다.", "error");
      return;
    }
    setInvSaving(true);
    const { error } = await supabase.rpc("admin_update_book_inventory_meta", {
      p_book_id: invEdit.bookId,
      p_serial_number: serialNum,
      p_location: locTrim || null,
      p_clear_serial: serialTrim === "",
      p_clear_location: locTrim === "",
    });
    setInvSaving(false);
    if (error) {
      showToast(error.message || "위치/일련번호 저장에 실패했습니다.", "error");
      return;
    }
    showToast("위치/일련번호가 저장되었습니다.", "success");
    setInvEdit(null);
    if (detailTarget) await openDetail(detailTarget);
    await loadProducts();
  };

  const filterEmpty =
    !search.trim() && !filters.brand && !filters.subject && !filters.book_type && !filters.status && !filters.issue;
  const activeIssue = INVENTORY_ISSUES.find((issue) => issue.key === filters.issue) ?? null;

  // 업무 탭 — 점검 항목을 보고 있으면 '점검 필요', 아니면 상태 탭
  const activeViewKey = filters.issue ? "issues" : PRODUCT_VIEW_TABS.some((tab) => tab.status === filters.status) ? filters.status || "all" : "all";
  const viewTabs = PRODUCT_VIEW_TABS.map((tab) => ({
    ...tab,
    count: tab.key === "issues" ? issueSummary?.any?.products : tab.key === "all" ? summary.total : summary[tab.key],
  }));
  const selectViewTab = (key) => {
    if (key === "issues") updateList({ status: "", issue: filters.issue || "any" });
    else updateList({ status: PRODUCT_VIEW_TABS.find((tab) => tab.key === key)?.status ?? "", issue: "" });
  };
  const categoryLabel = [filters.brand, filters.subject, filters.book_type].filter(Boolean).join(" · ");
  const hasListFilters = Boolean(search.trim() || categoryLabel);
  const resetListFilters = () => {
    setSearchInput("");
    updateList({ q: "", brand: "", subject: "", book_type: "" });
  };
  const detailProduct = detailData?.product ?? null;
  const detailBooks = useMemo(() => detailData?.books ?? [], [detailData]);

  return (
    <AdminShell
      actions={
        <>
          {/* R2: 재고 전수조사 엑셀 — 등록일 범위 선택 다이얼로그로 진입 (2026-07-22) */}
          <button
            className="btn-secondary !px-3.5 !py-2.5 text-[13px]"
            disabled={isInventoryExporting}
            onClick={() => setExportDialogOpen(true)}
            type="button"
          >
            {isInventoryExporting ? <BusyText>생성 중...</BusyText> : "재고 엑셀"}
          </button>
          <Link className="btn-primary !w-auto gap-1.5 !px-4 !py-2.5" to="/admin/register">
            <PlusIcon size={16} />
            상품 등록
          </Link>
        </>
      }
      activeModule="products"
      description="상품 공개 설정과 재고를 관리합니다. 공개 상품은 구매 가능한 재고가 없으면 품절, 재입고되면 판매중으로 전환됩니다."
      title="상품 재고"
    >
      <div className="space-y-4">
        <AdminViewTabs activeKey={activeViewKey} label="상품 보기" onSelect={selectViewTab} tabs={viewTabs} />

        {/* 점검 필요 탭 (2026-09-15 재고 점검) — 항목을 누르면 해당 상품만 목록에 남는다 */}
        {activeViewKey === "issues" && issueSummary ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                aria-pressed={filters.issue === "any"}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors ${
                  filters.issue === "any"
                    ? "border-brand bg-blue-50 text-brand"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
                onClick={() => setFilters((f) => ({ ...f, issue: "any" }))}
                title="아래 항목 중 하나라도 해당하는 상품"
                type="button"
              >
                전체
                <span className="tabular-nums">{issueSummary.any?.products ?? 0}종</span>
              </button>
              {INVENTORY_ISSUES.map((issue) => {
                const counts = issueSummary[issue.key] ?? {};
                const issueProducts = Number(counts.products ?? 0);
                const books = counts.books;
                const pendingBooks = Number(counts.pending_books ?? 0);
                const isActive = filters.issue === issue.key;
                return (
                  <button
                    aria-pressed={isActive}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors disabled:cursor-default ${
                      isActive
                        ? "border-brand bg-blue-50 text-brand"
                        : issueProducts > 0
                          ? "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                          : "border-slate-100 bg-slate-50 text-slate-300"
                    }`}
                    disabled={issueProducts === 0 && !isActive}
                    key={issue.key}
                    onClick={() => setFilters((f) => ({ ...f, issue: issue.key }))}
                    title={issue.hint}
                    type="button"
                  >
                    {issue.label}
                    <span className="tabular-nums">
                      {books != null ? `${books}권 · ${issueProducts}종` : `${issueProducts}종`}
                    </span>
                    {pendingBooks > 0 ? (
                      <span className="rounded-full bg-rose-50 px-1.5 py-0.5 text-[11px] font-bold text-rose-600">
                        출고 대기 {pendingBooks}권
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-[13px] text-slate-500">
              {activeIssue ? `${activeIssue.hint} · ${activeIssue.fix}` : "점검 항목 중 하나라도 해당하는 상품이에요."}
            </p>
          </div>
        ) : null}

        {/* 검색·분류·정렬 — 한 줄 필터 */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-[220px] flex-1">
              <span className="sr-only">상품 검색</span>
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                className="h-10 w-full rounded-[10px] border border-slate-200 bg-white pl-10 pr-3 text-base text-slate-900 outline-none transition-colors placeholder:text-slate-400 hover:border-slate-300 focus:border-brand focus:ring-2 focus:ring-brand/15 sm:text-[15px]"
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="상품명, 강사명, 옵션, 일련번호"
                type="search"
                value={searchInput}
              />
            </label>

            <AdminFilterPopover active={Boolean(categoryLabel)} label="분류" valueLabel={categoryLabel}>
              <div className="space-y-3">
                {CATEGORY_FILTERS.map((category) => (
                  <label className="block" key={category.key}>
                    <span className="text-[13px] font-semibold text-slate-600">{category.label}</span>
                    <select
                      className="mt-1 h-10 w-full rounded-[10px] border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none hover:border-slate-300 focus:border-brand"
                      onChange={(e) => setFilters((f) => ({ ...f, [category.key]: e.target.value }))}
                      value={filters[category.key]}
                    >
                      <option value="">전체</option>
                      {category.options.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </AdminFilterPopover>

            <select
              aria-label="정렬"
              className="h-10 rounded-[10px] border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-600 outline-none hover:border-slate-300 focus:border-brand"
              onChange={(e) => setSortKey(e.target.value)}
              value={sortKey}
            >
              <option value="updated">최근 수정순</option>
              <option value="created">최신 등록순</option>
            </select>

            {hasListFilters ? (
              <button
                className="h-10 px-2 text-[13px] font-semibold text-slate-500 hover:text-slate-800"
                onClick={resetListFilters}
                type="button"
              >
                초기화
              </button>
            ) : null}

            <span className="ml-auto pl-1 text-sm text-slate-500">
              총 <strong className="font-bold tabular-nums text-slate-900">{totalCount.toLocaleString("ko-KR")}</strong>종
            </span>
          </div>
        </div>

        {/* 선택한 상품 일괄 처리 — 고르면 위에 붙어 따라온다 */}
        {selectedIds.size > 0 ? (
          <div className="sticky top-2 z-30 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-slate-900 px-4 py-3 text-white shadow-lg">
            <span className="text-sm font-bold tabular-nums">{selectedIds.size}개 선택</span>
            <button
              className="text-[13px] font-semibold text-slate-300 underline hover:text-white"
              onClick={() => setSelectedIds(new Set())}
              type="button"
            >
              선택 해제
            </button>
            <div className="flex-1" />
            <button className={BULK_BAR_BUTTON} disabled={bulkProcessing} onClick={() => handleBulkProductAction("selling")} type="button">
              공개
            </button>
            <button className={BULK_BAR_BUTTON} disabled={bulkProcessing} onClick={() => handleBulkProductAction("hidden")} type="button">
              숨김
            </button>
            <button className={BULK_BAR_BUTTON} disabled={bulkProcessing} onClick={() => handleBulkProductAction("cover_studio")} type="button">
              {bulkStudioProgress
                ? `AI 변환 중 ${bulkStudioProgress.done}/${bulkStudioProgress.total}`
                : "표지 AI 변환"}
            </button>
            <button
              className="rounded-lg bg-rose-500/25 px-3 py-1.5 text-[13px] font-semibold text-rose-100 transition-colors hover:bg-rose-500/40 disabled:opacity-50"
              disabled={bulkProcessing}
              onClick={() => handleBulkProductAction("delete")}
              type="button"
            >
              {bulkProcessing ? <BusyText>처리 중...</BusyText> : "삭제"}
            </button>
          </div>
        ) : null}

        {/* 표지 AI 변환 실시간 진행 패널 (2026-07-23) — 완료 후에도 닫기 전까지 유지 */}
        {bulkStudioProgress ? (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-bold text-indigo-900">
                표지 AI 변환 {bulkStudioProgress.finished ? "완료" : "진행 중"} —{" "}
                {bulkStudioProgress.done}/{bulkStudioProgress.total}
              </span>
              <div className="h-1.5 min-w-32 flex-1 overflow-hidden rounded-full bg-indigo-100">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                  style={{
                    width: `${bulkStudioProgress.total > 0 ? Math.round((bulkStudioProgress.done / bulkStudioProgress.total) * 100) : 0}%`,
                  }}
                />
              </div>
              {bulkStudioProgress.finished ? (
                <button
                  className="text-xs font-bold text-indigo-700 underline hover:text-indigo-900"
                  onClick={() => setBulkStudioProgress(null)}
                  type="button"
                >
                  닫기
                </button>
              ) : null}
            </div>
            {bulkStudioProgress.current ? (
              <p className="mt-2 animate-pulse text-xs font-bold text-indigo-700">
                지금 변환 중: {bulkStudioProgress.current} (상품당 20초 안팎)
              </p>
            ) : null}
            {bulkStudioProgress.log.length > 0 ? (
              <ul className="mt-2 max-h-36 space-y-0.5 overflow-y-auto text-xs">
                {[...bulkStudioProgress.log].reverse().map((entry) => (
                  <li
                    className={entry.ok ? "font-semibold text-emerald-700" : "font-semibold text-rose-600"}
                    key={entry.id}
                  >
                    {entry.ok ? "✓" : "✗"} {entry.title}
                    {!entry.ok ? ` — ${entry.message}` : ""}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <AdminSavedViews canSave={hasListFilters} customOnly />
        {/* 상품 그리드 (테이블) */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          {isLoading ? (
            <div className="p-10 text-center text-sm text-slate-400"><InlineLoading /></div>
          ) : products.length === 0 ? (
            <div className="px-5 py-14 text-center text-sm font-semibold text-slate-700">
              {filterEmpty ? "아직 등록된 상품이 없어요" : "조건에 맞는 상품이 없어요"}
            </div>
          ) : (
            <table className="admin-product-table w-full text-sm">
              <thead className="bg-slate-50 text-xs font-bold text-slate-500">
                <tr>
                  <th className="w-10 px-2 py-3 text-left">
                    <input
                      aria-label={`현재 페이지 ${products.length}개 상품 선택`}
                      checked={products.length > 0 && selectedIds.size === products.length}
                      onChange={toggleSelectAll}
                      type="checkbox"
                    />
                  </th>
                  <th className="w-16 px-3 py-3 text-left">이미지</th>
                  <th className="px-3 py-3 text-left">상품 이름</th>
                  <th className="w-32 px-3 py-3 text-right">판매가</th>
                  <th className="w-24 px-3 py-3 text-center">재고</th>
                  <th className="w-24 px-3 py-3 text-center" title="재고에서 자동 계산됩니다">
                    상태
                  </th>
                  <th className="w-44 px-3 py-3 text-right">액션</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((product) => (
                  <tr
                    key={product.id}
                    tabIndex={0}
                    onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); updateList({ product: product.id }, { resetPage: false }); } }}
                    className={`cursor-pointer hover:bg-slate-50 ${
                      selectedIds.has(product.id) ? "bg-amber-50" : ""
                    }`}
                    onClick={() => updateList({ product: product.id }, { resetPage: false })}
                  >
                    <td className="px-2 py-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        aria-label={`${product.title} 선택`}
                        checked={selectedIds.has(product.id)}
                        onChange={() => toggleSelectId(product.id)}
                        type="checkbox"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <div className="h-12 w-12 overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                        {product.cover_image_url ? (
                          <img
                            src={product.cover_image_url}
                            alt=""
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                            no img
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-bold text-slate-900">
                        {product.title}
                        {product.is_direct_sale ? (
                          <span
                            className="ml-2 inline-flex rounded bg-indigo-50 px-1.5 py-0.5 align-middle text-[11px] font-bold text-indigo-700"
                            title="수북 자체 판매 교재 — 위치·일련번호·상세 사진 점검 제외"
                          >
                            자체 판매
                          </span>
                        ) : null}
                        {product.option ? (
                          <span className="ml-2 text-xs font-normal text-slate-500">
                            ({product.option})
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {[
                          product.brand,
                          product.subject,
                          product.book_type,
                          product.published_year,
                          product.instructor_name,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                      {(() => {
                        const badges = productIssueBadges(product.issues);
                        const pendingLocation = Number(product.issues?.missing_location_pending ?? 0);
                        if (badges.length === 0) return null;
                        return (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {pendingLocation > 0 ? (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[11px] font-bold text-rose-700">
                                출고 대기 {pendingLocation}권 위치 미지정
                              </span>
                            ) : null}
                            {badges.map((badge) => (
                              <span
                                className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                                  badge.key === filters.issue
                                    ? "bg-amber-600 text-white"
                                    : "bg-amber-50 text-amber-800"
                                }`}
                                key={badge.key}
                              >
                                {badge.label}
                              </span>
                            ))}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-slate-900">
                      {priceRangeLabel(product.min_price, product.max_price)}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {unlimitedIds.has(Number(product.id)) ? (
                        <span className="font-bold text-slate-900" title="재고 제한 없이 파는 상품이에요. 세트는 주문할 때 만들어져요">제한 없음</span>
                      ) : (
                        <>
                          <span className="font-bold text-slate-900">{product.inventory_count ?? 0}</span>
                          <span className="text-xs text-slate-400"> · 노출 {product.public_count ?? 0}</span>
                        </>
                      )}
                      {Array.isArray(product.locations) && product.locations.length > 0 ? (
                        <div className="mt-0.5 font-mono text-[11px] font-semibold text-indigo-600">
                          {product.locations.join(" · ")}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span
                        className={`inline-flex cursor-help items-center rounded-full px-2 py-0.5 text-xs font-bold ${
                          STATUS_BADGE[product.status] ?? "bg-slate-100 text-slate-600"
                        }`}
                        title="판매중: 공개 상품에 구매 가능 재고 있음 · 품절: 공개 상품에 구매 가능 재고 없음 · 숨김: 상품 공개 해제"
                      >
                        {STATUS_LABEL[product.status] ?? product.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          className="whitespace-nowrap rounded-[10px] border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-slate-500 hover:bg-slate-50"
                          onClick={() => setEditTarget(product)}
                          type="button"
                        >
                          수정
                        </button>
                        {(product.is_listed ?? (product.status !== "hidden")) ? (
                          <button
                            className="whitespace-nowrap rounded-[10px] border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-slate-500 hover:bg-slate-50 disabled:opacity-50"
                            disabled={busyId === product.id}
                            onClick={() => handleProductVisibility(product, false)}
                            title="상품을 내리고 재입고 후에도 숨김을 유지합니다"
                            type="button"
                          >
                            {busyId === product.id ? "처리 중" : "숨김"}
                          </button>
                        ) : (
                          <button
                            className="whitespace-nowrap rounded-md border border-emerald-300 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:border-emerald-500 hover:bg-emerald-50 disabled:opacity-50"
                            disabled={busyId === product.id}
                            onClick={() => handleProductVisibility(product, true)}
                            title="조건을 충족하는 재고를 스토어에 노출합니다"
                            type="button"
                          >
                            {busyId === product.id ? "처리 중" : "공개"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <AdminPagination
          currentPage={currentPage}
          isLoading={isLoading}
          onPageChange={setCurrentPage}
          pageSize={PRODUCTS_PAGE_SIZE}
          totalCount={totalCount}
        />
      </div>

      {/* 상세 모달 */}
      <AdminDialog
        bodyClassName="!p-0"
        onClose={closeDetail}
        open={Boolean(detailTarget)}
        size="2xl"
      >
        {detailTarget ? (
          <>
            <header className="sticky top-0 flex flex-col items-start gap-3 border-b border-slate-200 bg-white p-4 sm:flex-row sm:justify-between sm:p-6">
              <div className="flex w-full min-w-0 flex-1 items-start gap-3">
                <div className="h-16 w-12 flex-shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                  {detailTarget.cover_image_url ? (
                    <img src={detailTarget.cover_image_url} alt="" className="h-full w-full object-cover" />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-slate-900">{detailTarget.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {[
                      detailTarget.brand,
                      detailTarget.subject,
                      detailTarget.book_type,
                      detailTarget.published_year,
                      detailTarget.instructor_name,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {detailTarget.option ? (
                    <p className="mt-1 text-xs text-slate-500">옵션: {detailTarget.option}</p>
                  ) : null}
                  {detailProduct?.is_direct_sale ? (
                    <p className="mt-1.5 inline-flex rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-bold text-indigo-700">
                      수북 자체 판매 교재 · 위치·일련번호·상세 사진 점검 제외
                    </p>
                  ) : null}
                  {appPackage?.is_app_package ? (
                    <p className="mt-1.5 inline-flex rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      일성월심 앱 상품 · {appPackage.app_product_code}
                      {appPackage.sales_enabled ? "" : " · 판매 꺼짐(공개 불가)"}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {detailProduct ? (
                  <button
                    className={`whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                      detailProduct.is_direct_sale
                        ? "border-slate-300 text-slate-700 hover:border-slate-500 hover:bg-slate-50"
                        : "border-indigo-300 text-indigo-700 hover:border-indigo-500 hover:bg-indigo-50"
                    }`}
                    disabled={directSaleBusy}
                    onClick={handleDirectSaleToggle}
                    title="수북 자체 판매 교재는 창고 위치·일련번호·상세 사진 점검과 주문 화면 위치 미지정 표시에서 빠집니다"
                    type="button"
                  >
                    {directSaleBusy ? "처리 중" : detailProduct.is_direct_sale ? "자체 판매 해제" : "자체 판매로 지정"}
                  </button>
                ) : null}
                {detailProduct && appPackage ? (
                  <button
                    className="whitespace-nowrap rounded-[10px] border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-500 hover:bg-slate-50 disabled:opacity-50"
                    disabled={appPackageBusy}
                    onClick={handleAppPackageToggle}
                    title={appPackage.is_app_package
                      ? "이 상품을 사도 앱에 교재가 등록되지 않게 합니다"
                      : "일성월심 앱 › 학습지 › 3단계에서 이 상품의 번호로 잇습니다"}
                    type="button"
                  >
                    {appPackageBusy ? "처리 중" : appPackage.is_app_package ? "앱 학습지에서 떼기" : "앱 학습지에 잇기"}
                  </button>
                ) : null}
                <button
                  className="rounded-[10px] border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-500 hover:bg-slate-50"
                  onClick={() => setEditTarget(detailTarget)}
                  type="button"
                >
                  수정
                </button>
                <button
                  type="button"
                  onClick={closeDetail}
                  aria-label="상품 상세 닫기"
                  className="ml-auto rounded-lg p-2 text-slate-400 hover:text-slate-700"
                >
                  <CloseIcon size={16} />
                </button>
              </div>
            </header>

            <div className="p-6">
              <h3 className="mb-3 text-sm font-bold text-slate-700">
                권별 현황 ({detailBooks.length}권)
              </h3>
              {isDetailLoading ? (
                <div className="p-8 text-center text-sm text-slate-400"><InlineLoading /></div>
              ) : detailBooks.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">아직 등록된 책이 없습니다.</div>
              ) : (
                // 좁은 화면에서 셀 텍스트가 한 글자씩 쪼개지지 않도록 nowrap + 가로 스크롤로 처리
                <div className="overflow-x-auto">
                <table className="w-full min-w-[56rem] text-sm">
                  <thead className="bg-slate-50 text-xs font-bold text-slate-500">
                    <tr className="whitespace-nowrap">
                      <th className="px-3 py-2 text-left">셀러</th>
                      <th className="px-3 py-2 text-left">옵션</th>
                      <th className="px-3 py-2 text-left">위치 · 번호</th>
                      <th className="px-3 py-2 text-left">등급</th>
                      <th className="px-3 py-2 text-right">가격</th>
                      <th className="px-3 py-2 text-center">판매 상태</th>
                      <th className="px-3 py-2 text-center">노출</th>
                      <th className="px-3 py-2 text-right">검수일</th>
                      <th className="px-3 py-2 text-right">관리</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailBooks.map((book) => (
                      <tr key={book.id}>
                        <td className="px-3 py-2">
                          <div className="break-keep font-bold text-slate-900">{book.seller_name || "-"}</div>
                          <div className="whitespace-nowrap text-xs text-slate-500">{book.seller_phone || ""}</div>
                        </td>
                        <td className="px-3 py-2 text-slate-700">
                          {book.option ? (
                            <span className="break-keep font-mono text-xs">{book.option}</span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                          {/* 권별 점검 표시 (2026-09-15) */}
                          {(() => {
                            const marks = [];
                            if (book.picking_pending) marks.push({ key: "pending", label: "출고 대기", tone: "bg-rose-100 text-rose-700" });
                            if (!detailProduct?.is_direct_sale && book.status === "on_sale" && Number(book.detail_photo_count ?? 0) === 0) {
                              marks.push({ key: "photo", label: "사진 없음", tone: "bg-amber-50 text-amber-800" });
                            }
                            if (book.status === "on_sale" && !(Number(book.price) > 0)) {
                              marks.push({ key: "price", label: "가격 없음", tone: "bg-amber-50 text-amber-800" });
                            }
                            if (marks.length === 0) return null;
                            return (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {marks.map((mark) => (
                                  <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold ${mark.tone}`} key={mark.key}>
                                    {mark.label}
                                  </span>
                                ))}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {invEdit?.bookId === book.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                className="w-16 rounded border border-slate-300 px-1.5 py-1 text-xs"
                                onChange={(e) => setInvEdit((v) => ({ ...v, location: e.target.value }))}
                                placeholder="위치"
                                type="text"
                                value={invEdit.location}
                              />
                              <input
                                className="w-16 rounded border border-slate-300 px-1.5 py-1 text-xs"
                                onChange={(e) => setInvEdit((v) => ({ ...v, serial: e.target.value }))}
                                placeholder="번호"
                                type="number"
                                value={invEdit.serial}
                              />
                              <button
                                className="rounded bg-slate-900 px-2 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                                disabled={invSaving}
                                onClick={handleInventoryMetaSave}
                                type="button"
                              >
                                {invSaving ? "..." : "저장"}
                              </button>
                              <button
                                className="text-[11px] font-semibold text-slate-400 hover:text-slate-700"
                                onClick={() => setInvEdit(null)}
                                type="button"
                              >
                                취소
                              </button>
                            </div>
                          ) : (
                            <button
                              className="group flex items-center gap-1 text-left"
                              onClick={() =>
                                setInvEdit({
                                  bookId: book.id,
                                  location: book.location ?? "",
                                  serial: book.serial_number != null ? String(book.serial_number) : "",
                                })
                              }
                              title="위치/일련번호 수정"
                              type="button"
                            >
                              {/* 위치가 비면 점검 대상이라 amber로 강조 (판매중·출고 대기 권) */}
                              {book.location ? (
                                <span className="font-mono text-xs font-bold text-indigo-700">
                                  {book.location}
                                  {book.serial_number != null ? ` · No.${book.serial_number}` : ""}
                                </span>
                              ) : (
                                <span
                                  className={`text-xs font-bold ${
                                    !detailProduct?.is_direct_sale && (book.status === "on_sale" || book.picking_pending)
                                      ? "rounded bg-amber-50 px-1.5 py-0.5 text-amber-700"
                                      : "text-slate-400"
                                  }`}
                                >
                                  위치 미지정
                                  {book.serial_number != null ? (
                                    <span className="font-mono"> · No.{book.serial_number}</span>
                                  ) : null}
                                </span>
                              )}
                              <span className="shrink-0 text-[10px] font-semibold text-slate-300 group-hover:text-slate-500">
                                수정
                              </span>
                            </button>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-slate-700">
                          {CONDITION_LABEL[book.condition_grade] ?? book.condition_grade ?? "S"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right font-bold text-slate-900">
                          {book.price != null ? formatCurrency(book.price) : "-"}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <StatusBadge status={book.status} />
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            disabled={bookBusyId === book.id || book.status !== "on_sale" || detailProduct?.is_listed === false}
                            title={detailProduct?.is_listed === false ? "상품을 먼저 공개해 주세요" : book.status !== "on_sale" ? "판매중인 재고만 노출할 수 있습니다" : "권별 노출 변경"}
                            onClick={() => handleBookVisibility(book, !book.is_public)}
                            className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold disabled:opacity-50 ${
                              book.is_public
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {book.is_public ? "노출 중" : "비노출"}
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right text-xs text-slate-500">
                          {formatDate(book.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right">
                          {book.status === "on_sale" ? (
                            <div className="flex justify-end gap-2">
                              <button
                                className="rounded-[10px] border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-slate-400 hover:bg-slate-50 disabled:opacity-50"
                                disabled={bookBusyId != null || book.picking_pending}
                                onClick={() => handleBookSold(book)}
                                title={book.picking_pending ? "주문이 진행 중인 교재는 주문 화면에서 처리해 주세요." : "이 권만 수동으로 판매완료 처리합니다"}
                                type="button"
                              >
                                판매완료
                              </button>
                              <button
                                className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-600 hover:border-rose-400 hover:bg-rose-50 disabled:opacity-50"
                                disabled={bookBusyId === book.id}
                                onClick={() => handleBookDiscard(book)}
                                title="이 권만 폐기합니다 (답지 없음·파손 등)"
                                type="button"
                              >
                                {bookBusyId === book.id ? "처리 중" : "폐기"}
                              </button>
                            </div>
                          ) : book.status === "discarded" ? (
                            <span className="text-xs text-slate-400">폐기됨</span>
                          ) : (
                            <span
                              className="text-xs text-slate-300"
                              title={
                                book.status === "reserved"
                                  ? "주문이 진행 중인 권입니다. 주문 취소·환불 후 폐기할 수 있습니다."
                                  : "판매완료된 권은 폐기할 수 없습니다."
                              }
                            >
                              폐기 불가
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              )}
            </div>
          </>
        ) : null}
      </AdminDialog>

      {toast ? (
        <div
          className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md px-4 py-2 text-sm font-bold text-white shadow-lg ${
            toast.tone === "error"
              ? "bg-rose-600"
              : toast.tone === "success"
                ? "bg-emerald-600"
                : "bg-slate-900"
          }`}
        >
          {toast.message}
        </div>
      ) : null}

      <DestructiveConfirmModal
        busy={bulkProcessing}
        cancelLabel="취소"
        confirmLabel={destructiveModal?.confirmLabel}
        confirmPhrase={destructiveModal?.confirmPhrase}
        description={destructiveModal?.description ?? ""}
        onCancel={() => setDestructiveModal(null)}
        onConfirm={async (reason) => {
          const current = destructiveModal;
          if (!current) return;
          setDestructiveModal(null);
          await current.run(reason);
        }}
        open={!!destructiveModal}
        reasonMinLength={destructiveModal?.reasonMinLength}
        reasonPlaceholder={destructiveModal?.reasonPlaceholder}
        reasonPresets={destructiveModal?.reasonPresets}
        reasonRequired={destructiveModal?.reasonRequired}
        title={destructiveModal?.title ?? ""}
      />

      {/* 재고 엑셀 — 등록일 범위 선택 (2026-07-22: 화/수 등록분처럼 기간별 추출 요구) */}
      <AdminDialog
        onClose={() => setExportDialogOpen(false)}
        open={exportDialogOpen}
        size="sm"
        title="재고 엑셀 다운로드"
      >
        <div className="space-y-4 p-6">
          <p className="text-xs text-slate-500">
            등록일 기준으로 내려받을 범위를 선택하세요. 비워두면 전체 재고를 내려받습니다.
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              { label: "전체", from: "", to: "" },
              { label: "오늘", from: localDateStr(new Date()), to: localDateStr(new Date()) },
              { label: "어제", from: daysAgoStr(1), to: daysAgoStr(1) },
              { label: "최근 7일", from: daysAgoStr(6), to: localDateStr(new Date()) },
            ].map((preset) => (
              <button
                className={`rounded-md border px-3 py-1.5 text-xs font-bold ${
                  exportRange.from === preset.from && exportRange.to === preset.to
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
                key={preset.label}
                onClick={() => setExportRange({ from: preset.from, to: preset.to })}
                type="button"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-sm">
            <input
              className="rounded-[10px] border border-slate-200 px-3 py-2"
              onChange={(e) => setExportRange((r) => ({ ...r, from: e.target.value }))}
              type="date"
              value={exportRange.from}
            />
            <span className="text-slate-400">~</span>
            <input
              className="rounded-[10px] border border-slate-200 px-3 py-2"
              onChange={(e) => setExportRange((r) => ({ ...r, to: e.target.value }))}
              type="date"
              value={exportRange.to}
            />
          </div>
          {/* 사용자(책 주인)별 추출 — 수거신청자 이름/전화 일부 일치 */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600" htmlFor="export-seller">
              수거신청자(셀러) 필터
            </label>
            <input
              className="w-full rounded-[10px] border border-slate-200 px-3 py-2 text-sm"
              id="export-seller"
              onChange={(e) => setExportSeller(e.target.value)}
              placeholder="이름 또는 전화번호 일부 — 비우면 전체"
              type="text"
              value={exportSeller}
            />
          </div>
          <button
            className="btn-primary w-full !py-2.5 text-sm"
            disabled={isInventoryExporting}
            onClick={handleDownloadInventoryAudit}
            type="button"
          >
            {isInventoryExporting ? <BusyText>생성 중...</BusyText> : "다운로드"}
          </button>
        </div>
      </AdminDialog>

      {/* 상품 수정 모달 (AI 요약 + 제목/옵션/정가/사진 + 인스턴스별 판매가·상세사진) */}
      <ProductMasterEditModal
        onClose={() => setEditTarget(null)}
        onSaved={async (result) => {
          setEditTarget(null);
          const skipped = Array.isArray(result?.skipped) ? result.skipped : [];
          showToast(
            skipped.length > 0
              ? `상품이 수정되었습니다. (제외 ${skipped.length}건: ${skipped[0]?.reason ?? ""})`
              : "상품이 수정되었습니다.",
            "success",
          );
          // 상세 모달이 같은 상품을 보고 있으면 갱신
          if (detailTarget) await openDetail(detailTarget);
          await loadProducts();
        }}
        product={editTarget}
      />
      <LoadingOverlay
        detail={isInventoryExporting ? "재고 건수가 많으면 시간이 걸립니다" : null}
        message={isInventoryExporting ? "재고 엑셀을 만들고 있습니다" : "선택한 상품을 처리하고 있습니다"}
        open={isInventoryExporting || bulkProcessing}
      />
    </AdminShell>
  );
}

export default AdminProductMastersPage;
