import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Wallet,
  Receipt,
  TrendingUp,
  TrendingDown,
  Search,
  Loader2,
  AlertCircle,
  Save,
  CheckCircle2,
  Briefcase,
  Calendar,
  Filter,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Building2,
  Pencil,
  Plus,
  Trash2,
  MapPin,
  Users,
  RotateCcw,
} from "lucide-react";
import { createPortal } from "react-dom";
import { PieChart, Pie, Cell } from "recharts";
import api from "../api/axiosConfig";
import { useI18n } from "../i18n/index.jsx";
import { DashboardSurface } from "../components/dashboard/DashboardPrimitives.jsx";
import { digitsOnly, formatRibuanId, parseRibuanId, nominalApiToInput } from "../utils/formatRupiahInput";

/* ============================================================
 * UTIL
 * ============================================================ */
const formatRupiah = (value) => {
  const n = Number(value) || 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
};

/** Format Rupiah ringkas: 101000000 -> "Rp 101 Jt", 1500000000 -> "Rp 1,50 M" */
const formatRupiahCompact = (value) => {
  const n = Number(value) || 0;
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace(".", ",")} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1).replace(".", ",")} Jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${(abs / 1_000).toFixed(0)} Rb`;
  }
  return formatRupiah(n);
};

const PROJECTS_PER_VIEW = 5;
/** Nama kelompok dari API untuk biaya luar projek yang divisinya kosong */
const TANPA_DIVISI = "Tanpa Divisi";
const PROFIT_CHART_SIZE = 180;

/** Tahun projek menurut tanggal mulainya */
const tahunProjek = (p) => String(p?.start_date || "").slice(0, 4);

const isSelesai = (p) => String(p?.status || "").trim().toLowerCase() === "selesai";

/** Status terakhir sebelum "Selesai", dipakai saat projek dibuka lagi */
const statusSebelumSelesai = (p) => {
  const history = Array.isArray(p?.status_history) ? p.status_history : [];
  const last = [...history].reverse().find((h) => h?.status && !isSelesai(h));
  return last?.status || "Proses Pekerjaan";
};

const formatTanggal = (d, locale = "id-ID") => {
  if (!d) return "-";
  try {
    return new Date(d).toLocaleDateString(locale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return d;
  }
};

/* ============================================================
 * MAIN
 * ============================================================ */
export default function TargetPage() {
  const { language } = useI18n();
  const tr = (id, en) => (language === "en" ? en : id);
  const dateLocale = language === "en" ? "en-GB" : "id-ID";

  const [projek, setProjek] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [biayaLuarProjek, setBiayaLuarProjek] = useState({ by_divisi: [], grand_total: 0 });
  const [biayaLuarLoading, setBiayaLuarLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterDivisi, setFilterDivisi] = useState("");
  const [filterTahun, setFilterTahun] = useState("");

  // map projek_id -> [{ localId, id, nominal, keterangan }]
  const [poInputs, setPoInputs] = useState({});
  // map `${projekId}:${localId}` -> "idle" | "saving" | "saved" | "error"
  const [saveState, setSaveState] = useState({});

  // { projek, status } yang menunggu konfirmasi di modal
  const [statusConfirm, setStatusConfirm] = useState(null);
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState("");

  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user"));
    } catch {
      return null;
    }
  }, []);

  // Sama dengan aturan edit di menu Projek Pekerjaan
  const canChangeStatus = (p) => {
    const key = (v) => String(v || "").trim().toLowerCase();
    if (user?.role === "super_admin") return true;
    return user?.role === "admin" && key(p?.divisi) !== "" && key(p?.divisi) === key(user?.divisi);
  };

  const emptyPoRow = () => ({
    localId: `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    id: null,
    nominal: "",
    keterangan: "",
  });

  const rowStateKey = (projectId, localId) => `${projectId}:${localId}`;

  const applyProjectPoUpdate = (id, updated, fallbackItems, fallbackTotal) => {
    const items = updated?.nominal_po_items ?? fallbackItems;
    const value = updated?.nominal_po ?? fallbackTotal;
    setProjek((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              nominal_po: value,
              nominal_po_items: items,
              total_biaya: updated?.total_biaya ?? p.total_biaya,
              profit: updated?.profit ?? value - (p.total_biaya || 0),
            }
          : p
      )
    );
  };

  const normalizePoItemsFromApi = (p) => {
    const raw = Array.isArray(p?.nominal_po_items) ? p.nominal_po_items : [];
    const rows = raw
      .filter((r) => r && (Number(r.nominal) > 0 || String(r.keterangan || "").trim() !== ""))
      .map((r) => ({
        localId: r.id ? `db-${r.id}` : `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        id: r.id ? Number(r.id) : null,
        nominal: nominalApiToInput(r.nominal),
        keterangan: String(r.keterangan || ""),
      }));
    if (rows.length) return rows;
    if (Number(p?.nominal_po) > 0) {
      return [{ ...emptyPoRow(), nominal: nominalApiToInput(p.nominal_po) }];
    }
    return [emptyPoRow()];
  };

  const isPoRowDirty = (row, serverItems = []) => {
    const nominal = parseRibuanId(row?.nominal);
    const keterangan = String(row?.keterangan || "").trim();
    if (!row?.id) return nominal > 0 || keterangan !== "";
    const server = (serverItems || []).find((s) => Number(s?.id) === Number(row.id));
    if (!server) return true;
    return nominal !== Number(server.nominal || 0) || keterangan !== String(server.keterangan || "").trim();
  };

  const meaningfulPoItems = (rows) =>
    (rows || []).filter(
      (r) => parseRibuanId(r.nominal) > 0 || String(r.keterangan || "").trim() !== ""
    );
  const [projectSlide, setProjectSlide] = useState(0);
  const projectCarouselRef = useRef(null);

  /* ================= FETCH ================= */
  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/projek-kerja", { params: { include_archived: 1 } });
      let data = res.data?.data || res.data || [];
      data = Array.isArray(data) ? data : [];
      setProjek(data);

      const map = {};
      data.forEach((p) => {
        map[p.id] = normalizePoItemsFromApi(p);
      });
      setPoInputs(map);
    } catch (err) {
      console.error(err);
      setError(tr("Gagal memuat data projek", "Failed to load project data"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchBiayaLuarProjek = async () => {
    setBiayaLuarLoading(true);
    try {
      const res = await api.get("/dashboard-biaya/summary-per-divisi");
      setBiayaLuarProjek(res.data?.data || { by_divisi: [], grand_total: 0 });
    } catch (err) {
      console.error(err);
      setBiayaLuarProjek({ by_divisi: [], grand_total: 0 });
    } finally {
      setBiayaLuarLoading(false);
    }
  };

  useEffect(() => {
    fetchBiayaLuarProjek();
  }, []);

  /* ================= HANDLERS ================= */
  const handlePoNominalChange = (id, index, raw) => {
    const formatted = formatRibuanId(digitsOnly(raw));
    let localId = null;
    setPoInputs((prev) => {
      const next = [...(prev[id] || [emptyPoRow()])];
      next[index] = { ...next[index], nominal: formatted };
      localId = next[index].localId;
      return { ...prev, [id]: next };
    });
    if (localId) {
      setSaveState((prev) => ({ ...prev, [rowStateKey(id, localId)]: "idle" }));
    }
  };

  const handlePoKeteranganChange = (id, index, value) => {
    let localId = null;
    setPoInputs((prev) => {
      const next = [...(prev[id] || [emptyPoRow()])];
      next[index] = { ...next[index], keterangan: value };
      localId = next[index].localId;
      return { ...prev, [id]: next };
    });
    if (localId) {
      setSaveState((prev) => ({ ...prev, [rowStateKey(id, localId)]: "idle" }));
    }
  };

  const addPoRow = (id) => {
    setPoInputs((prev) => ({
      ...prev,
      [id]: [...(prev[id] || [emptyPoRow()]), emptyPoRow()],
    }));
  };

  const removePoRow = async (id, index) => {
    const current = [...(poInputs[id] || [emptyPoRow()])];
    const row = current[index];
    if (!row) return;

    if (row.id) {
      const key = rowStateKey(id, row.localId);
      setSaveState((prev) => ({ ...prev, [key]: "saving" }));
      try {
        const res = await api.delete(`/projek-kerja/${id}/nominal-po-items/${row.id}`);
        const updated = res.data?.data;
        current.splice(index, 1);
        const next = current.length ? current : [emptyPoRow()];
        setPoInputs((prev) => ({ ...prev, [id]: next }));
        applyProjectPoUpdate(id, updated, next.filter((r) => r.id), Number(updated?.nominal_po) || 0);
        setSaveState((prev) => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
      } catch (err) {
        console.error(err);
        setSaveState((prev) => ({ ...prev, [key]: "error" }));
        alert(err.response?.data?.message || tr("Gagal menghapus baris PO", "Failed to delete PO row"));
      }
      return;
    }

    current.splice(index, 1);
    const next = current.length ? current : [emptyPoRow()];
    setPoInputs((prev) => ({ ...prev, [id]: next }));
  };

  const savePoRow = async (id, index) => {
    const rows = poInputs[id] || [emptyPoRow()];
    const row = rows[index];
    if (!row) return;

    const payload = {
      id: row.id || undefined,
      nominal: parseRibuanId(row.nominal),
      keterangan: String(row.keterangan || "").trim(),
    };
    if (payload.nominal <= 0 && payload.keterangan === "") {
      return;
    }

    const key = rowStateKey(id, row.localId);
    setSaveState((prev) => ({ ...prev, [key]: "saving" }));
    try {
      const res = await api.patch(`/projek-kerja/${id}/nominal-po`, { item: payload });
      const updated = res.data?.data;
      const savedItems = Array.isArray(updated?.nominal_po_items) ? updated.nominal_po_items : [];
      const usedIds = new Set(
        rows.filter((r, i) => i !== index && r.id).map((r) => Number(r.id))
      );
      const savedRow =
        savedItems.find((item) =>
          row.id ? Number(item.id) === Number(row.id) : !usedIds.has(Number(item.id))
        ) ||
        savedItems[savedItems.length - 1] ||
        payload;

      setPoInputs((prev) => {
        const next = [...(prev[id] || [])];
        if (!next[index]) return prev;
        const nextId = savedRow.id ? Number(savedRow.id) : row.id;
        next[index] = {
          ...next[index],
          id: nextId || null,
          localId: nextId ? `db-${nextId}` : next[index].localId,
          nominal: nominalApiToInput(savedRow.nominal ?? payload.nominal),
          keterangan: String(savedRow.keterangan ?? payload.keterangan),
        };
        return { ...prev, [id]: next };
      });
      applyProjectPoUpdate(id, updated, savedItems, payload.nominal);

      const nextKey = savedRow.id ? rowStateKey(id, `db-${savedRow.id}`) : key;
      setSaveState((prev) => {
        const copy = { ...prev };
        if (nextKey !== key) delete copy[key];
        copy[nextKey] = "saved";
        return copy;
      });
      setTimeout(() => {
        setSaveState((prev) => ({ ...prev, [nextKey]: "idle" }));
      }, 2000);
    } catch (err) {
      console.error(err);
      setSaveState((prev) => ({ ...prev, [key]: "error" }));
      alert(err.response?.data?.message || tr("Gagal menyimpan nominal PO", "Failed to save PO amount"));
    }
  };

  const askStatusChange = (p) => {
    setStatusError("");
    setStatusConfirm({ projek: p, status: isSelesai(p) ? statusSebelumSelesai(p) : "Selesai" });
  };

  const submitStatusChange = async () => {
    if (!statusConfirm || statusSaving) return;
    const { projek: target, status } = statusConfirm;
    setStatusSaving(true);
    setStatusError("");
    try {
      const res = await api.patch(`/projek-kerja/${target.id}/status`, { status });
      const updated = res.data?.data || {};
      setProjek((prev) =>
        prev.map((p) =>
          p.id === target.id
            ? {
                ...p,
                status: updated.status ?? status,
                status_history: updated.status_history ?? p.status_history,
                is_archived: updated.is_archived ?? status === "Selesai",
              }
            : p
        )
      );
      setStatusConfirm(null);
    } catch (err) {
      console.error(err);
      setStatusError(err.response?.data?.message || tr("Gagal mengubah status projek", "Failed to change project status"));
    } finally {
      setStatusSaving(false);
    }
  };

  /* ================= DERIVED ================= */
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return projek.filter((p) => {
      const matchSearch =
        !term ||
        (p.jenis_pekerjaan || "").toLowerCase().includes(term) ||
        (p.karyawan || "").toLowerCase().includes(term) ||
        (p.alamat || "").toLowerCase().includes(term);
      const matchStatus = !filterStatus || p.status === filterStatus;
      const matchDivisi = !filterDivisi || p.divisi === filterDivisi;
      const matchTahun = !filterTahun || tahunProjek(p) === filterTahun;
      return matchSearch && matchStatus && matchDivisi && matchTahun;
    });
  }, [projek, search, filterStatus, filterDivisi, filterTahun]);

  const biayaLuarTampil = useMemo(() => {
    const sumber = filterTahun
      ? (biayaLuarProjek?.by_tahun || []).find((t) => String(t.tahun) === filterTahun)
      : biayaLuarProjek;
    const rows = Array.isArray(sumber?.by_divisi) ? sumber.by_divisi : [];
    const sumTotal = (list) => list.reduce((s, row) => s + (Number(row.total) || 0), 0);
    if (!filterDivisi) {
      return { by_divisi: rows, grand_total: sumTotal(rows), tanpa_divisi: 0 };
    }
    const key = filterDivisi.trim().toLowerCase();
    const matched = rows.filter((row) => String(row.divisi || "").trim().toLowerCase() === key);
    return {
      by_divisi: matched,
      grand_total: sumTotal(matched),
      tanpa_divisi: sumTotal(rows.filter((row) => row.divisi === TANPA_DIVISI)),
    };
  }, [biayaLuarProjek, filterDivisi, filterTahun]);

  // Biaya luar projek tidak punya status/nama projek, jadi tidak bisa ikut disaring.
  // Saat filter itu aktif, margin dihitung dari projek yang tampil saja (tanpa biaya luar).
  const hanyaProjek = search.trim() !== "" || filterStatus !== "";

  // Summary ikut filter aktif supaya total mencerminkan apa yang ditampilkan
  const summary = useMemo(() => {
    const list = filtered;
    const totalPO = list.reduce((s, p) => s + (Number(p.nominal_po) || 0), 0);
    const totalBiaya = list.reduce((s, p) => s + (Number(p.total_biaya) || 0), 0);
    const totalBiayaLuar = hanyaProjek ? 0 : biayaLuarTampil.grand_total;
    const totalBiayaGabungan = totalBiaya + totalBiayaLuar;
    const totalProfit = totalPO - totalBiayaGabungan;
    const margin = totalPO > 0 ? (totalProfit / totalPO) * 100 : 0;

    // Margin projek: hanya projek yang sudah punya PO, tanpa biaya luar projek
    const tanpaPo = list.filter((p) => !(Number(p.nominal_po) > 0) && Number(p.total_biaya) > 0);
    const biayaTanpaPo = tanpaPo.reduce((s, p) => s + Number(p.total_biaya), 0);
    const profitProjek = totalPO - (totalBiaya - biayaTanpaPo);
    const marginProjek = totalPO > 0 ? (profitProjek / totalPO) * 100 : 0;
    return {
      profitProjek,
      marginProjek,
      biayaTanpaPo,
      jumlahTanpaPo: tanpaPo.length,
      totalPO,
      totalBiaya,
      totalBiayaLuar,
      totalBiayaGabungan,
      totalProfit,
      margin,
      hanyaProjek,
      count: list.length,
    };
  }, [filtered, biayaLuarTampil, hanyaProjek]);

  const statusOptions = useMemo(() => {
    const set = new Set();
    projek.forEach((p) => p.status && set.add(p.status));
    return Array.from(set).sort();
  }, [projek]);

  const divisiOptions = useMemo(() => {
    const set = new Set();
    projek.forEach((p) => p.divisi && set.add(p.divisi));
    return Array.from(set).sort();
  }, [projek]);

  const tahunOptions = useMemo(() => {
    const set = new Set([String(new Date().getFullYear())]);
    projek.forEach((p) => /^\d{4}$/.test(tahunProjek(p)) && set.add(tahunProjek(p)));
    (biayaLuarProjek?.by_tahun || []).forEach((t) => set.add(String(t.tahun)));
    return Array.from(set).sort().reverse();
  }, [projek, biayaLuarProjek]);

  const projectSlides = useMemo(() => {
    const chunks = [];
    for (let i = 0; i < filtered.length; i += PROJECTS_PER_VIEW) {
      chunks.push(filtered.slice(i, i + PROJECTS_PER_VIEW));
    }
    return chunks;
  }, [filtered]);

  const projectSlideCount = projectSlides.length;
  const canSlideProjects = projectSlideCount > 1;

  useEffect(() => {
    setProjectSlide(0);
    projectCarouselRef.current?.scrollTo({ left: 0, behavior: "auto" });
  }, [search, filterStatus, filterDivisi, filterTahun]);

  // Daftar bisa memendek saat projek diselesaikan; tetap di slide yang sama selama masih ada.
  useEffect(() => {
    setProjectSlide((cur) => Math.max(0, Math.min(cur, projectSlideCount - 1)));
  }, [projectSlideCount]);

  const scrollToProjectSlide = (index) => {
    const el = projectCarouselRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(index, projectSlideCount - 1));
    setProjectSlide(next);
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };

  const handleProjectCarouselScroll = () => {
    const el = projectCarouselRef.current;
    if (!el || el.clientWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== projectSlide) setProjectSlide(idx);
  };

  const getProjectMetrics = (p) => {
    const rows = poInputs[p.id] || [emptyPoRow()];
    const po = rows.reduce((s, r) => s + parseRibuanId(r.nominal), 0);
    const biaya = Number(p.total_biaya) || 0;
    const profit = po - biaya;
    const margin = po > 0 ? (profit / po) * 100 : 0;
    const localKey = JSON.stringify(
      meaningfulPoItems(rows).map((r) => ({
        n: parseRibuanId(r.nominal),
        k: String(r.keterangan || "").trim(),
      }))
    );
    const serverKey = JSON.stringify(
      meaningfulPoItems(normalizePoItemsFromApi(p)).map((r) => ({
        n: parseRibuanId(r.nominal),
        k: String(r.keterangan || "").trim(),
      }))
    );
    const dirty = localKey !== serverKey;
    const rowStates = rows.map((row) => ({
      dirty: isPoRowDirty(row, p.nominal_po_items),
      state: saveState[rowStateKey(p.id, row.localId)] || "idle",
    }));
    return { po, biaya, profit, margin, dirty, rowStates, rows };
  };

  /* ================= RENDER ================= */
  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-r from-white via-white to-indigo-50/40 px-5 py-5 sm:px-6 sm:py-6 shadow-sm shadow-slate-900/5">
        <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-indigo-300/15 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-10 -left-4 h-28 w-28 rounded-full bg-emerald-300/10 blur-2xl" />
        <div className="relative">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600/90">
            {tr("Sales · Profit Tracker", "Sales · Profit Tracker")}
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {tr("Target & Profit Projek", "Project Target & Profit")}
            {filterTahun ? ` ${filterTahun}` : ""}
          </h1>
          <div className="mt-3 h-1 w-12 rounded-full bg-indigo-500/80" />
        </div>
      </div>

      {/* SUMMARY GRID - 2 angka kiri + chart panel kanan */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="flex flex-col gap-3 sm:gap-4">
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-3 sm:gap-4">
            <SummaryCard
              label={tr("Total PO", "Total PO")}
              value={formatRupiah(summary.totalPO)}
              accent="from-indigo-500 to-indigo-600"
              glow="bg-indigo-300/15"
              badge="bg-indigo-50 text-indigo-700 ring-indigo-200/70"
              icon={Wallet}
              hint={tr("Akumulasi semua PO", "Sum of all POs")}
            />
            <SummaryCard
              label={tr("Total di Dalam Projek", "Total In-Project")}
              value={formatRupiah(summary.totalBiaya)}
              accent="from-slate-500 to-slate-700"
              glow="bg-slate-300/20"
              badge="bg-slate-100 text-slate-700 ring-slate-200/70"
              icon={Receipt}
              hint={tr("Jalan + Pengeluaran + Reimburs. (dalam projek)", "Travel + Expense + Reimburs. (in project)")}
            />
          </div>
          <OutsideProjectBiayaCard
            data={biayaLuarTampil}
            loading={biayaLuarLoading}
            filterDivisi={filterDivisi}
            hanyaProjek={hanyaProjek}
            tr={tr}
          />
        </div>

        {/* KANAN: Profit Panel dengan donut chart (span 2 kolom di lg) */}
        <div className="lg:col-span-2">
          <ProfitPanel summary={summary} tr={tr} />
        </div>
      </div>

      {/* FILTER */}
      <DashboardSurface className="p-4 sm:p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-slate-700">
            <Filter size={15} className="text-slate-400" />
            <span className="text-sm font-semibold">{tr("Filter Projek", "Project Filter")}</span>
          </div>
          <span className="text-xs text-slate-500">
            {filtered.length} {tr("dari", "of")} {projek.length} {tr("projek", "projects")}
          </span>
        </div>

        <div className="relative mb-3">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr("Cari nama projek / karyawan / lokasi...", "Search project / employee / location...")}
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200/80 bg-white focus:border-slate-400 focus:ring-2 focus:ring-slate-300/50 outline-none text-sm placeholder:text-slate-400 transition"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <FilterSelect
            label={tr("Tahun", "Year")}
            icon={Calendar}
            value={filterTahun}
            onChange={setFilterTahun}
          >
            <option value="">{tr("Semua tahun", "All years")}</option>
            {tahunOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={tr("Divisi", "Division")}
            icon={Building2}
            value={filterDivisi}
            onChange={setFilterDivisi}
          >
            <option value="">{tr("Semua divisi", "All divisions")}</option>
            {divisiOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={tr("Status", "Status")}
            icon={CheckCircle2}
            value={filterStatus}
            onChange={setFilterStatus}
          >
            <option value="">{tr("Semua status", "All statuses")}</option>
            {statusOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </FilterSelect>
        </div>
        {filterTahun ? (
          <p className="mt-3 text-xs text-slate-600">
            {tr(
              "PO dan biaya projek dihitung penuh di tahun mulai projek. Biaya luar projek dihitung menurut tanggal input.",
              "Project POs and costs count fully in the year the project started. Off-project costs count by entry date."
            )}
          </p>
        ) : null}
      </DashboardSurface>

      {/* TABLE / LIST */}
      <DashboardSurface className="overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-500">
            <Loader2 className="animate-spin" size={28} />
            <p className="mt-3 text-sm">{tr("Memuat data...", "Loading data...")}</p>
          </div>
        ) : error ? (
          <div className="py-16 flex flex-col items-center justify-center text-rose-600">
            <AlertCircle size={28} />
            <p className="mt-3 text-sm">{error}</p>
            <button
              onClick={fetchData}
              className="mt-3 px-4 py-2 bg-rose-600 text-white rounded-lg text-sm hover:bg-rose-700"
            >
              {tr("Coba lagi", "Retry")}
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-400">
            <Briefcase size={36} className="mb-3 text-slate-300" />
            <p className="text-sm">{tr("Belum ada data projek", "No projects available")}</p>
            <p className="text-xs text-slate-400 mt-1">
              {tr("Tambahkan projek dulu di menu Projek Kerja.", "Add a project first in the Project Work menu.")}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-slate-100 bg-slate-50/80 px-4 py-3 sm:px-5">
              <p className="min-w-0 flex-1 basis-[min(100%,12rem)] text-[11px] font-semibold uppercase leading-snug tracking-wide text-slate-500 break-words">
                {tr("Daftar Projek", "Project List")}{" "}
                <span className="font-normal normal-case text-slate-400">
                  ({tr("maks. 5 per slide", "max. 5 per slide")})
                </span>
              </p>
              {canSlideProjects && (
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs tabular-nums text-slate-500">
                    {projectSlide + 1} / {projectSlideCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => scrollToProjectSlide(projectSlide - 1)}
                    disabled={projectSlide === 0}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label={tr("Projek sebelumnya", "Previous projects")}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToProjectSlide(projectSlide + 1)}
                    disabled={projectSlide >= projectSlideCount - 1}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label={tr("Projek berikutnya", "Next projects")}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
            </div>

            <div
              ref={projectCarouselRef}
              onScroll={handleProjectCarouselScroll}
              className="flex overflow-x-auto scroll-smooth snap-x snap-mandatory [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              {projectSlides.map((slideProjects, slideIdx) => (
                <div
                  key={`slide-${slideIdx}`}
                  className="w-full min-w-0 shrink-0 snap-start snap-always px-3 py-4 sm:px-4"
                >
                  <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                    {slideProjects.map((p) => {
                      const { po, biaya, profit, margin, dirty, rowStates, rows } = getProjectMetrics(p);
                      return (
                        <ProjectCard
                          key={p.id}
                          p={p}
                          po={po}
                          biaya={biaya}
                          profit={profit}
                          margin={margin}
                          dirty={dirty}
                          rowStates={rowStates}
                          poRows={rows}
                          onAddPoRow={() => addPoRow(p.id)}
                          onRemovePoRow={(idx) => removePoRow(p.id, idx)}
                          onPoNominalChange={(idx, v) => handlePoNominalChange(p.id, idx, v)}
                          onPoKeteranganChange={(idx, v) => handlePoKeteranganChange(p.id, idx, v)}
                          onPoSave={(idx) => savePoRow(p.id, idx)}
                          onStatusChange={canChangeStatus(p) ? () => askStatusChange(p) : null}
                          dateLocale={dateLocale}
                          tr={tr}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {canSlideProjects && (
              <div className="flex justify-center gap-1.5 border-t border-slate-100 px-4 py-3">
                {projectSlides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => scrollToProjectSlide(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === projectSlide ? "w-6 bg-indigo-600" : "w-2 bg-slate-300 hover:bg-slate-400"
                    }`}
                    aria-label={`${tr("Slide", "Slide")} ${idx + 1}`}
                  />
                ))}
              </div>
            )}

            <div className="border-t-2 border-slate-200 bg-slate-50/60 px-4 py-4 sm:px-5">
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-5">
                <div className="col-span-2 sm:col-span-3 lg:col-span-1">
                  <p className="text-xs font-semibold text-slate-800">
                    {tr("Total", "Total")}{" "}
                    <span className="font-normal text-slate-500">
                      ({filtered.length} {tr("projek", "projects")})
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-indigo-600">{tr("Nominal PO", "PO Amount")}</p>
                  <p className="font-bold tabular-nums text-indigo-700">{formatRupiah(summary.totalPO)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">{tr("Total di Dalam Projek", "Total In-Project")}</p>
                  <p className="font-bold tabular-nums text-slate-800">{formatRupiah(summary.totalBiaya)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">{tr("Biaya Luar Projek", "Off-Project Cost")}</p>
                  <p className="font-bold tabular-nums text-slate-800">
                    {hanyaProjek ? tr("Tidak dihitung", "Not counted") : formatRupiah(summary.totalBiayaLuar)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">
                    {hanyaProjek
                      ? tr("Profit / Margin Hasil Filter", "Filtered Profit / Margin")
                      : tr("Profit / Margin Bersih", "Net Profit / Margin")}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <ProfitText profit={summary.totalProfit} hasPo={summary.totalPO > 0} />
                    <MarginPill margin={summary.margin} hasPo={summary.totalPO > 0} />
                  </div>
                </div>
              </div>
            </div>

          </>
        )}
      </DashboardSurface>

      {statusConfirm ? (
        <StatusConfirmModal
          projek={statusConfirm.projek}
          status={statusConfirm.status}
          saving={statusSaving}
          error={statusError}
          onCancel={() => setStatusConfirm(null)}
          onConfirm={submitStatusChange}
          tr={tr}
        />
      ) : null}
    </div>
  );
}

/* ============================================================
 * SUB COMPONENTS
 * ============================================================ */
const FilterSelect = ({ label, icon: Icon, value, onChange, children }) => (
  <div>
    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1 ml-0.5">
      {label}
    </label>
    <div className="relative">
      {Icon && (
        <Icon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-slate-200/80 bg-white text-slate-700 focus:border-slate-400 focus:ring-2 focus:ring-slate-300/50 outline-none text-sm transition appearance-none cursor-pointer truncate"
      >
        {children}
      </select>
      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
    </div>
  </div>
);

const StatusConfirmModal = ({ projek, status, saving, error, onCancel, onConfirm, tr }) => {
  const selesaikan = status === "Selesai";
  const po = Number(projek.nominal_po) || 0;
  const biaya = Number(projek.total_biaya) || 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={() => !saving && onCancel()}
      onKeyDown={(e) => e.key === "Escape" && !saving && onCancel()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="status-confirm-title"
        className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="status-confirm-title" className="text-base font-bold text-slate-900">
          {selesaikan ? tr("Selesaikan projek ini?", "Complete this project?") : tr("Buka lagi projek ini?", "Reopen this project?")}
        </h2>
        <p className="mt-2 text-sm font-semibold text-slate-800 break-words [overflow-wrap:anywhere]">
          {projek.jenis_pekerjaan}
        </p>
        {projek.alamat ? (
          <p className="text-[13px] text-slate-600 break-words [overflow-wrap:anywhere]">{projek.alamat}</p>
        ) : null}

        {selesaikan ? (
          <dl className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200/70">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">{tr("Nominal PO", "PO Amount")}</dt>
              <dd className="font-bold tabular-nums text-slate-900">{formatRupiah(po)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">{tr("Biaya di Dalam Projek", "In-Project Cost")}</dt>
              <dd className="font-bold tabular-nums text-slate-900">{formatRupiah(biaya)}</dd>
            </div>
          </dl>
        ) : null}
        {selesaikan && po <= 0 ? (
          <p className="mt-3 flex items-start gap-1.5 text-[13px] text-amber-700">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            {tr("Nominal PO projek ini belum tersimpan.", "This project has no saved PO amount yet.")}
          </p>
        ) : null}

        <p className="mt-3 text-[13px] leading-snug text-slate-600">
          {selesaikan
            ? tr(
                `Status berubah dari "${projek.status || "-"}" menjadi "Selesai" dan projek masuk arsip. Setelah itu admin divisi tidak bisa menambah biaya lagi, jadi pastikan semua biaya sudah diinput.`,
                `Status changes from "${projek.status || "-"}" to "Selesai" and the project is archived. Division admins can no longer add costs after that, so make sure all costs are entered.`
              )
            : tr(
                `Status kembali menjadi "${status}" dan projek keluar dari arsip.`,
                `Status returns to "${status}" and the project leaves the archive.`
              )}
        </p>
        {error ? <p className="mt-3 text-[13px] font-medium text-rose-600">{error}</p> : null}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            disabled={saving}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {tr("Batal", "Cancel")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={saving}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
              selesaikan ? "bg-emerald-700 hover:bg-emerald-800" : "bg-slate-700 hover:bg-slate-800"
            }`}
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : null}
            {selesaikan ? tr("Ya, selesaikan", "Yes, complete") : tr("Ya, buka lagi", "Yes, reopen")}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

const DEFAULT_DIVISI_BADGE_TONE = "bg-slate-100 text-slate-700 ring-slate-200/80";

const DivisiBadge = ({ divisi }) => {
  if (!divisi) return <span className="text-slate-400 text-xs">-</span>;
  return (
    <span
      className={`inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${DEFAULT_DIVISI_BADGE_TONE}`}
    >
      <Building2 size={11} className="shrink-0 text-slate-500" />
      {divisi}
    </span>
  );
};

const ProjectStatRow = ({ label, value, valueTitle }) => (
  <div className="min-w-0 space-y-1.5 py-2.5">
    <p className="text-[10px] font-semibold uppercase leading-none tracking-wider text-slate-500">{label}</p>
    <div className="flex min-w-0 justify-end">
      <div
        className="max-w-full overflow-x-auto overflow-y-hidden rounded-sm px-0.5 [-ms-overflow-style:none] [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300/90"
        title={typeof valueTitle === "string" ? valueTitle : undefined}
      >
        {typeof value === "string" ? (
          <span className="inline-block whitespace-nowrap text-right text-[13px] font-bold tabular-nums leading-snug text-slate-800 sm:text-sm">
            {value}
          </span>
        ) : (
          <div className="inline-flex min-w-0 items-center justify-end whitespace-nowrap text-right text-[13px] font-bold leading-snug sm:text-sm">
            {value}
          </div>
        )}
      </div>
    </div>
  </div>
);

const ProjectCard = ({
  p,
  po,
  biaya,
  profit,
  margin,
  poRows,
  onAddPoRow,
  onRemovePoRow,
  onPoNominalChange,
  onPoKeteranganChange,
  onPoSave,
  onStatusChange,
  rowStates = [],
  dateLocale,
  tr,
}) => {
  const rows = poRows?.length ? poRows : [{ localId: "empty", id: null, nominal: "", keterangan: "" }];

  return (
    <article className="flex h-full min-w-0 flex-col rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-slate-50/40 shadow-sm ring-1 ring-slate-900/[0.04] transition hover:border-slate-300 hover:shadow-md">
      <header className="space-y-2 border-b border-slate-100 bg-white px-3.5 pb-3 pt-3.5 sm:px-4 sm:pt-4">
        <h3
          className="w-full min-w-0 text-sm font-bold leading-snug text-slate-900 break-words [overflow-wrap:anywhere]"
          title={p.jenis_pekerjaan}
        >
          {p.jenis_pekerjaan}
        </h3>
        {p.karyawan ? (
          <p className="flex min-w-0 items-start gap-1.5 text-[13px] font-semibold leading-snug text-slate-800">
            <Users size={14} className="mt-0.5 shrink-0 text-indigo-600" aria-hidden />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">{p.karyawan}</span>
          </p>
        ) : null}
        {p.alamat ? (
          <p className="flex min-w-0 items-start gap-1.5 text-[13px] font-medium leading-snug text-slate-700">
            <MapPin size={14} className="mt-0.5 shrink-0 text-rose-600" aria-hidden />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">{p.alamat}</span>
          </p>
        ) : null}
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] text-slate-500">
          <DivisiBadge divisi={p.divisi} />
          <span className="inline-flex min-w-0 items-center gap-1">
            <Calendar size={12} className="shrink-0 text-slate-400" />
            {formatTanggal(p.start_date, dateLocale)}
          </span>
          {p.status ? (
            <span className={`inline-flex max-w-full shrink-0 items-center rounded-md px-2 py-0.5 text-[10px] font-medium ring-1 ${
              isSelesai(p) ? "bg-emerald-50 text-emerald-700 ring-emerald-200/80" : "bg-sky-50 text-sky-700 ring-sky-200/80"
            }`}>
              {p.status}
            </span>
          ) : null}
          {p.is_archived ? (
            <span className="inline-flex max-w-full shrink-0 items-center rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 ring-1 ring-amber-200/80">
              {tr("Arsip", "Archived")}
            </span>
          ) : null}
        </div>
      </header>

      <div className="px-3.5 py-3 sm:px-4">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {tr("Nominal PO", "PO Amount")}
          </p>
          <button
            type="button"
            onClick={onAddPoRow}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
            title={tr("Tambah baris PO", "Add PO row")}
          >
            <Plus size={14} />
          </button>
        </div>
        <div className="max-h-44 space-y-2 overflow-y-auto pr-0.5">
          {rows.map((row, idx) => {
            const rowState = rowStates[idx] || { dirty: false, state: "idle" };
            const canSave = rowState.dirty && rowState.state !== "saving";
            return (
            <div key={`po-${p.id}-${row.localId || idx}`} className="space-y-1 rounded-lg border border-slate-200/80 bg-white p-1.5">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5">
                  <p className="text-[10px] font-semibold text-slate-500">Rp</p>
                  <button
                    type="button"
                    onClick={() => onPoSave(idx)}
                    disabled={!canSave && rowState.state !== "error"}
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-md border disabled:opacity-70 ${
                      rowState.state === "saving"
                        ? "cursor-wait border-amber-200 bg-amber-50 text-amber-600"
                        : rowState.dirty || rowState.state === "error"
                        ? "border-indigo-400 bg-indigo-600 text-white hover:bg-indigo-700"
                        : "border-slate-200 bg-slate-50 text-slate-400"
                    }`}
                    title={
                      rowState.dirty
                        ? tr("Simpan baris ini", "Save this row")
                        : tr("Baris sudah tersimpan", "Row already saved")
                    }
                  >
                    {rowState.state === "saving" && <Loader2 size={12} className="animate-spin text-amber-500" />}
                    {rowState.state === "saved" && <CheckCircle2 size={13} className="text-emerald-500" />}
                    {rowState.state === "error" && <AlertCircle size={13} className="text-rose-500" />}
                    {rowState.state === "idle" && <Save size={12} />}
                  </button>
                </div>
                {rows.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => onRemovePoRow(idx)}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50"
                    title={tr("Hapus baris", "Delete row")}
                  >
                    <Trash2 size={12} />
                  </button>
                ) : null}
              </div>
              <PoInput
                value={row.nominal}
                onChange={(v) => onPoNominalChange(idx, v)}
                state={rowState.state}
                fullWidth
                compact
                hidePrefix
                hideStatus
              />
              <input
                type="text"
                value={row.keterangan}
                onChange={(e) => onPoKeteranganChange(idx, e.target.value)}
                placeholder={tr("Keterangan PO", "PO description")}
                className="w-full rounded-md border border-slate-200 bg-slate-50/80 px-2 py-1 text-[11px] text-slate-700 outline-none placeholder:text-slate-400 focus:border-indigo-300 focus:ring-1 focus:ring-indigo-200"
              />
            </div>
            );
          })}
        </div>
        {rows.length > 1 ? (
          <p className="mt-1.5 text-right text-[10px] font-semibold tabular-nums text-indigo-700">
            {tr("Total PO", "Total PO")}: {formatRupiah(po)}
          </p>
        ) : null}
      </div>

      <footer className="mt-auto divide-y divide-slate-200/80 border-t border-slate-100 bg-slate-50/80 px-3 py-1 sm:px-3.5">
        <ProjectStatRow label={tr("Biaya di Dalam Projek", "In-Project Cost")} value={formatRupiah(biaya)} valueTitle={formatRupiah(biaya)} />
        <ProjectStatRow
          label={tr("Profit", "Profit")}
          value={<ProfitText profit={profit} hasPo={po > 0} />}
          valueTitle={po > 0 ? formatRupiah(profit) : undefined}
        />
        <ProjectStatRow
          label={tr("Margin", "Margin")}
          value={<MarginPill margin={margin} hasPo={po > 0} />}
          valueTitle={po > 0 ? `${margin.toFixed(2)}%` : undefined}
        />
      </footer>
      {onStatusChange ? (
        <div className="rounded-b-2xl border-t border-slate-200/80 bg-white p-3">
          <button
            type="button"
            onClick={onStatusChange}
            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-semibold transition ${
              isSelesai(p)
                ? "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                : "bg-emerald-700 text-white hover:bg-emerald-800"
            }`}
          >
            {isSelesai(p) ? <RotateCcw size={14} /> : <CheckCircle2 size={15} />}
            {isSelesai(p) ? tr("Buka lagi", "Reopen") : tr("Selesaikan projek", "Complete project")}
          </button>
        </div>
      ) : null}
    </article>
  );
};

const SummaryCard = ({ label, value, accent, glow, badge, icon: Icon, hint }) => (
  <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/90 p-3 sm:p-4 md:p-5 shadow-sm transition-all hover:border-slate-300/90 hover:shadow-md h-full">
    <div className={`pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full blur-2xl ${glow}`} />
    <div className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${accent} opacity-90`} />
    <div className="relative flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="mt-1 text-lg font-bold tabular-nums tracking-tight text-slate-900 sm:text-xl whitespace-nowrap overflow-hidden text-ellipsis">
          {value}
        </p>
        {hint && (
          <p className="mt-1 text-[10px] text-slate-400 leading-tight">{hint}</p>
        )}
      </div>
      <div className={`flex shrink-0 h-9 w-9 sm:h-10 sm:w-10 rounded-xl items-center justify-center ring-1 ring-inset transition group-hover:scale-[1.03] ${badge}`}>
        <Icon size={16} />
      </div>
    </div>
  </div>
);

const OutsideProjectBiayaCard = ({ data, loading, filterDivisi, hanyaProjek, tr }) => {
  const rows = Array.isArray(data?.by_divisi) ? data.by_divisi : [];
  const grandTotal = Number(data?.grand_total) || 0;
  const tanpaDivisi = Number(data?.tanpa_divisi) || 0;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/90 p-3 sm:p-4 shadow-sm h-full">
      <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full blur-2xl bg-slate-300/15" />
      <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-slate-500 to-slate-700 opacity-90" />
      <div className="relative">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              {tr("Biaya di Luar Projek", "Off-Project Cost")}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500 leading-tight">
              {filterDivisi
                ? tr(`Per divisi · ${filterDivisi}`, `Per division · ${filterDivisi}`)
                : tr("Per divisi", "Per division")}
            </p>
          </div>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-slate-200/70">
            <Building2 size={16} />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-6 text-slate-400">
            <Loader2 size={18} className="animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-400">
            {tr("Belum ada biaya di luar projek", "No off-project costs yet")}
          </p>
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {rows.map((row) => (
              <div
                key={row.divisi}
                className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-2 ring-1 ring-slate-200/70"
              >
                <span className={`inline-flex max-w-[55%] items-center gap-1 truncate rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${DEFAULT_DIVISI_BADGE_TONE}`}>
                  <Building2 size={10} className="shrink-0 text-slate-500" />
                  <span className="truncate">{row.divisi}</span>
                </span>
                <span className="shrink-0 text-xs font-bold tabular-nums text-slate-800" title={formatRupiah(row.total)}>
                  {formatRupiahCompact(row.total)}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between border-t border-slate-200/80 pt-2.5">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-600">
            {tr("Total Luar Projek", "Total Off-Project")}
          </span>
          <span className="text-sm font-bold tabular-nums text-slate-800" title={formatRupiah(grandTotal)}>
            {loading ? "—" : formatRupiahCompact(grandTotal)}
          </span>
        </div>
        {!loading && hanyaProjek ? (
          <p className="mt-2 text-[10px] leading-snug text-amber-700">
            {tr(
              "Tidak dihitung ke margin selama filter status atau pencarian aktif.",
              "Not counted in the margin while a status filter or search is active."
            )}
          </p>
        ) : null}
        {!loading && tanpaDivisi > 0 ? (
          <p className="mt-2 text-[10px] leading-snug text-amber-700" title={formatRupiah(tanpaDivisi)}>
            {tr(
              `${formatRupiahCompact(tanpaDivisi)} biaya tanpa divisi tidak termasuk di sini.`,
              `${formatRupiahCompact(tanpaDivisi)} of costs without a division are not included here.`
            )}
          </p>
        ) : null}
      </div>
    </div>
  );
};

/* ============================================================
 * PROFIT PANEL - combines Total Profit + Margin Profit + donut chart
 * ============================================================ */
const ProfitPanel = ({ summary, tr }) => {
  const { totalPO, totalBiaya, totalBiayaLuar, totalBiayaGabungan, totalProfit, margin, hanyaProjek } = summary;
  const { profitProjek, marginProjek, biayaTanpaPo, jumlahTanpaPo } = summary;
  const marginLabel = hanyaProjek ? tr("Margin Hasil Filter", "Filtered Margin") : tr("Margin Bersih", "Net Margin");
  const isProfit = totalProfit >= 0;
  const hasData = totalPO > 0;

  // Untuk donut chart: persentase biaya & profit terhadap PO
  const biayaPct = totalPO > 0 ? (totalBiayaGabungan / totalPO) * 100 : 0;
  const profitPct = totalPO > 0 ? Math.max(0, (totalProfit / totalPO) * 100) : 0;
  const overshootPct = totalPO > 0 && totalProfit < 0 ? Math.min(100, (Math.abs(totalProfit) / totalPO) * 100) : 0;

  const chartData = hasData
    ? totalProfit >= 0
      ? [
          { name: tr("Biaya", "Cost"), value: totalBiayaGabungan, color: "#475569" },
          { name: tr("Profit", "Profit"), value: totalProfit, color: "#10b981" },
        ]
      : [
          { name: tr("Biaya", "Cost"), value: totalPO, color: "#475569" },
          { name: tr("Rugi", "Loss"), value: Math.abs(totalProfit), color: "#ef4444" },
        ]
    : [{ name: tr("Belum ada data", "No data"), value: 1, color: "#e2e8f0" }];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/80 shadow-sm h-full">
      <div
        className={`pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full blur-3xl ${
          !hasData ? "bg-slate-300/15" : isProfit ? "bg-emerald-300/20" : "bg-rose-300/20"
        }`}
      />
      <div
        className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${
          !hasData
            ? "from-slate-300 to-slate-400"
            : isProfit
            ? "from-emerald-500 to-emerald-600"
            : "from-rose-500 to-rose-600"
        } opacity-90`}
      />

      <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 p-4 sm:p-5 md:p-6 items-center">
        {/* CHART KIRI */}
        <div className="flex flex-col items-center">
          <div
            className="relative mx-auto shrink-0"
            style={{ width: PROFIT_CHART_SIZE, height: PROFIT_CHART_SIZE }}
          >
            <PieChart width={PROFIT_CHART_SIZE} height={PROFIT_CHART_SIZE}>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius="65%"
                outerRadius="95%"
                paddingAngle={hasData ? 2 : 0}
                dataKey="value"
                startAngle={90}
                endAngle={-270}
                isAnimationActive={false}
              >
                {chartData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.color} stroke="none" />
                ))}
              </Pie>
            </PieChart>

            {/* CENTER LABEL */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <p className="text-[9px] uppercase font-semibold tracking-wider text-slate-400">
                {hanyaProjek ? tr("Hasil Filter", "Filtered") : marginLabel}
              </p>
              <p
                className={`text-2xl sm:text-3xl font-bold tabular-nums tracking-tight ${
                  !hasData ? "text-slate-400" : isProfit ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {hasData ? `${margin.toFixed(1)}%` : "—"}
              </p>
              <div
                className={`mt-1 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  !hasData
                    ? "bg-slate-100 text-slate-500"
                    : isProfit
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {hasData ? (
                  isProfit ? (
                    <>
                      <TrendingUp size={9} /> {tr("Untung", "Profit")}
                    </>
                  ) : (
                    <>
                      <TrendingDown size={9} /> {tr("Rugi", "Loss")}
                    </>
                  )
                ) : (
                  tr("Belum ada PO", "No PO yet")
                )}
              </div>
            </div>
          </div>

          {/* LEGEND */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px]">
            <LegendDot color="#475569" label={tr("Biaya", "Cost")} pct={biayaPct} />
            {isProfit ? (
              <LegendDot color="#10b981" label={tr("Profit", "Profit")} pct={profitPct} />
            ) : hasData ? (
              <LegendDot color="#ef4444" label={tr("Rugi", "Loss")} pct={overshootPct} />
            ) : null}
          </div>
        </div>

        {/* KANAN: Detail angka */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <MarginTile
              label={tr("Margin Projek", "Project Margin")}
              hint={tr("Projek yang sudah ada PO, tanpa biaya luar", "Projects with a PO, excluding off-project costs")}
              profit={profitProjek}
              margin={marginProjek}
              hasData={hasData}
            />
            <MarginTile
              label={marginLabel}
              hint={
                hanyaProjek
                  ? tr("Semua projek tersaring, termasuk yang belum ada PO", "All filtered projects, including those without a PO")
                  : tr("Setelah semua biaya, termasuk biaya luar projek", "After all costs, including off-project costs")
              }
              profit={totalProfit}
              margin={margin}
              hasData={hasData}
            />
          </div>
          {jumlahTanpaPo > 0 ? (
            <p className="text-[10px] leading-snug text-amber-700" title={formatRupiah(biayaTanpaPo)}>
              {tr(
                `${jumlahTanpaPo} projek belum ada PO tetapi sudah ada biaya ${formatRupiahCompact(biayaTanpaPo)}; tidak masuk Margin Projek.`,
                `${jumlahTanpaPo} projects without a PO already cost ${formatRupiahCompact(biayaTanpaPo)}; excluded from Project Margin.`
              )}
            </p>
          ) : null}

          {/* Inline mini breakdown */}
          <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3">
            <BreakdownItem
              label={tr("PO", "PO")}
              value={formatRupiahCompact(totalPO)}
              color="indigo"
            />
            <BreakdownItem
              label={tr("Biaya Projek", "Project Cost")}
              value={formatRupiahCompact(totalBiaya)}
              color="slate"
            />
            <BreakdownItem
              label={tr("Biaya Luar", "Off-Project")}
              value={hanyaProjek ? tr("Tidak dihitung", "Not counted") : formatRupiahCompact(totalBiayaLuar)}
              color="slate"
            />
          </div>
          <p className="pt-1 text-[9px] leading-relaxed text-slate-400">
            {hanyaProjek
              ? tr(
                  "Hasil filter = PO − Biaya Projek, tanpa biaya luar projek",
                  "Filtered = PO − Project Cost, excluding off-project costs"
                )
              : tr(
                  "Profit bersih = PO − (Biaya Projek + Biaya Luar Projek)",
                  "Net profit = PO − (Project Cost + Off-Project Cost)"
                )}
          </p>
        </div>
      </div>
    </div>
  );
};

const MarginTile = ({ label, hint, profit, margin, hasData }) => {
  const tone = !hasData ? "text-slate-400" : profit >= 0 ? "text-emerald-600" : "text-rose-600";
  return (
    <div className="min-w-0 rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`mt-1 text-xl sm:text-2xl font-bold tabular-nums tracking-tight ${tone}`}>
        {hasData ? `${margin.toFixed(1)}%` : "—"}
      </p>
      <p className={`text-xs font-semibold tabular-nums ${tone}`} title={formatRupiah(profit)}>
        {hasData ? formatRupiahCompact(profit) : "—"}
      </p>
      <p className="mt-1 text-[10px] leading-snug text-slate-500">{hint}</p>
    </div>
  );
};

const LegendDot = ({ color, label, pct }) => (
  <div className="inline-flex items-center gap-1.5 text-slate-600">
    <span
      className="inline-block w-2 h-2 rounded-full shrink-0"
      style={{ backgroundColor: color }}
    />
    <span className="font-medium">{label}</span>
    <span className="text-slate-400 tabular-nums">{pct.toFixed(0)}%</span>
  </div>
);

const BreakdownItem = ({ label, value, color }) => {
  const tone = {
    indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200/70",
    slate: "bg-slate-50 text-slate-700 ring-slate-200/70",
    violet: "bg-violet-50 text-violet-700 ring-violet-200/70",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200/70",
    rose: "bg-rose-50 text-rose-700 ring-rose-200/70",
  };
  return (
    <div className={`rounded-lg ring-1 px-2 py-1.5 ${tone[color] || tone.slate}`}>
      <p className="text-[9px] uppercase font-semibold tracking-wider opacity-70">{label}</p>
      <p className="text-xs font-bold tabular-nums truncate" title={value}>
        {value}
      </p>
    </div>
  );
};

const PoInput = ({
  value,
  onChange,
  onBlur,
  state,
  fullWidth = false,
  compact = false,
  hidePrefix = false,
  hideStatus = false,
}) => {
  const ring =
    state === "saving"
      ? "ring-amber-300 border-amber-300 bg-amber-50/30"
      : state === "saved"
      ? "ring-emerald-300 border-emerald-300 bg-emerald-50/30"
      : state === "error"
      ? "ring-rose-300 border-rose-300 bg-rose-50/30"
      : value
      ? "ring-slate-200 border-slate-300 bg-white focus-within:border-indigo-400 focus-within:ring-indigo-300/50"
      : "ring-indigo-200 border-indigo-300 bg-indigo-50/40 focus-within:border-indigo-500 focus-within:ring-indigo-400/50";

  const digits = String(value || "").length;
  const compactSize = digits > 18 ? "text-[10px]" : digits > 14 ? "text-[11px]" : "text-[12px]";

  return (
    <div
      className={`flex min-w-0 items-center rounded-lg border bg-white ring-1 transition ${ring} ${
        compact ? "gap-1 py-1.5 px-2" : "gap-1.5 py-2 pl-3 pr-2"
      } ${fullWidth ? "w-full" : "w-[200px]"}`}
    >
      {!hidePrefix ? (
        <span className="shrink-0 text-xs font-semibold text-slate-500">Rp</span>
      ) : null}
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={value ? "0" : compact ? "Nominal" : "Ketik nominal..."}
        className={`min-w-0 w-full flex-1 bg-transparent text-left font-semibold text-slate-900 outline-none tabular-nums placeholder:font-normal placeholder:text-slate-400 ${
          compact ? `${compactSize} placeholder:text-[11px]` : "text-sm placeholder:text-xs"
        }`}
        title={value ? `Rp ${value}` : undefined}
      />
      {!hideStatus ? (
        <span className="flex h-5 w-5 shrink-0 items-center justify-center">
          {state === "saving" && <Loader2 size={13} className="animate-spin text-amber-500" />}
          {state === "saved" && <CheckCircle2 size={14} className="text-emerald-500" />}
          {state === "error" && <AlertCircle size={14} className="text-rose-500" />}
          {state === "idle" && !compact && (value ? <Save size={12} className="text-slate-300" /> : <Pencil size={12} className="text-indigo-400" />)}
        </span>
      ) : null}
    </div>
  );
};

const ProfitText = ({ profit, hasPo }) => {
  if (!hasPo) return <span className="text-slate-400 text-sm">-</span>;
  const positive = profit >= 0;
  return (
    <span
      className={`inline-block whitespace-nowrap font-bold tabular-nums leading-snug ${positive ? "text-emerald-700" : "text-rose-600"}`}
    >
      {positive ? "+" : ""}
      {formatRupiah(profit)}
    </span>
  );
};

const MarginPill = ({ margin, hasPo }) => {
  if (!hasPo) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500 ring-1 ring-slate-200/70">
        -
      </span>
    );
  }
  const positive = margin >= 0;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
        positive
          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70"
          : "bg-rose-50 text-rose-700 ring-1 ring-rose-200/70"
      }`}
    >
      {positive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
      {margin.toFixed(1)}%
    </span>
  );
};
