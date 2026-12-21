import React, { useEffect, useRef, useState } from "react";
import { saveAs } from "file-saver";
import { ChevronLeft, ChevronRight, FileSpreadsheet, Image as ImageIcon, Loader2, Search } from "lucide-react";
import api from "../api/axiosConfig";
import { useI18n } from "../i18n/index.jsx";
import { DashboardSurface } from "../components/dashboard/DashboardPrimitives.jsx";

/** Harus sama dengan BiayaLuarProjekController::TANPA_DIVISI */
const TANPA_DIVISI = "__kosong__";
const ZONA = "Asia/Jakarta";

const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const pad = (n) => String(n).padStart(2, "0");

/** Rentang satu bulan penuh; geser 0 = bulan ini, -1 = bulan lalu */
const rentangBulan = (geser = 0) => {
  const [tahun, bulan] = new Date().toLocaleDateString("en-CA", { timeZone: ZONA }).split("-").map(Number);
  const awal = new Date(Date.UTC(tahun, bulan - 1 + geser, 1));
  const akhir = new Date(Date.UTC(tahun, bulan + geser, 0));
  const teks = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  return { dari: teks(awal), sampai: teks(akhir) };
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-300/50";

export default function BiayaLuarProjekPage() {
  const { language } = useI18n();
  const tr = (id, en) => (language === "en" ? en : id);

  const [filter, setFilter] = useState(() => ({ ...rentangBulan(), divisi: "", kategori: "", lunas: "", q: "" }));
  const [cari, setCari] = useState("");
  const [halaman, setHalaman] = useState(1);
  const [muatUlang, setMuatUlang] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [editId, setEditId] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const requestRef = useRef(0);

  const kategoriLabel = {
    jalan: tr("Biaya Jalan", "Travel"),
    pengeluaran: tr("Pengeluaran", "Expense"),
    reimbursment: tr("Reimbursment", "Reimbursement"),
  };
  const tanpaDivisiLabel = tr("Tanpa Divisi", "No Division");

  const ubahFilter = (perubahan) => {
    setFilter((prev) => ({ ...prev, ...perubahan }));
    setHalaman(1);
  };

  const paramsAktif = () => Object.fromEntries(Object.entries(filter).filter(([, v]) => v !== ""));

  useEffect(() => {
    if (cari.trim() === filter.q) return undefined;
    const timer = setTimeout(() => ubahFilter({ q: cari.trim() }), 350);
    return () => clearTimeout(timer);
  }, [cari, filter.q]);

  useEffect(() => {
    // Jawaban dari filter lama diabaikan bila filter sudah berganti.
    const nomor = ++requestRef.current;
    setLoading(true);
    setError("");
    api
      .get("/dashboard-biaya/laporan", { params: { ...paramsAktif(), page: halaman } })
      .then((res) => {
        if (nomor !== requestRef.current) return;
        const hasil = res.data.data;
        setData(hasil);
        if (halaman > hasil.jumlah_halaman) setHalaman(hasil.jumlah_halaman);
      })
      .catch((err) => {
        if (nomor !== requestRef.current) return;
        setData(null);
        setError(err.response?.data?.message || tr("Gagal memuat biaya luar projek", "Failed to load off-project costs"));
      })
      .finally(() => {
        if (nomor === requestRef.current) setLoading(false);
      });
  }, [filter, halaman, muatUlang]);

  const exportExcel = async () => {
    setExporting(true);
    try {
      const res = await api.get("/dashboard-biaya/laporan/export", { params: paramsAktif(), responseType: "blob" });
      const nama = (res.headers?.["content-disposition"] || "").match(/filename="?([^";]+)"?/i)?.[1];
      saveAs(res.data, nama || "BIAYA_LUAR_PROJEK.xlsx");
    } catch (err) {
      let pesan = "";
      try {
        pesan = JSON.parse(await err.response.data.text()).message;
      } catch {
        // respons bukan JSON
      }
      alert(pesan || tr("Gagal mengekspor Excel", "Failed to export Excel"));
    } finally {
      setExporting(false);
    }
  };

  const simpanDivisi = async (row, divisi) => {
    if (!divisi || divisi === row.divisi) {
      setEditId(null);
      return;
    }
    setSavingId(row.id);
    try {
      await api.patch(`/dashboard-biaya/${row.id}/divisi`, { divisi });
      setEditId(null);
      setMuatUlang((n) => n + 1);
    } catch (err) {
      alert(err.response?.data?.message || tr("Gagal menyimpan divisi", "Failed to save division"));
    } finally {
      setSavingId(null);
    }
  };

  const items = data?.items || [];
  const ringkasan = data?.ringkasan;
  const daftarDivisi = data?.daftar_divisi || [];
  const periodeCepat = [
    { label: tr("Bulan ini", "This month"), rentang: rentangBulan() },
    { label: tr("Bulan lalu", "Last month"), rentang: rentangBulan(-1) },
    { label: tr("Semua", "All"), rentang: { dari: "", sampai: "" } },
  ];

  const formatTanggal = (iso) =>
    iso
      ? new Date(iso).toLocaleDateString(language === "en" ? "en-GB" : "id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: ZONA,
        })
      : "-";

  const renderDivisi = (row) => {
    if (savingId === row.id) return <Loader2 size={16} className="animate-spin text-slate-400" />;
    if (!row.divisi || editId === row.id) {
      return (
        <select
          value={row.divisi || ""}
          onChange={(e) => simpanDivisi(row, e.target.value)}
          aria-label={tr("Pilih divisi", "Choose division")}
          className={`rounded-lg border bg-white px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-slate-300/50 ${
            row.divisi ? "border-slate-200" : "border-amber-300 text-amber-800"
          }`}
        >
          {!row.divisi && <option value="">{tr("Pilih divisi…", "Choose division…")}</option>}
          {daftarDivisi.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      );
    }
    return (
      <button
        type="button"
        onClick={() => setEditId(row.id)}
        title={tr("Klik untuk mengubah divisi", "Click to change division")}
        className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200/80 hover:bg-slate-200"
      >
        {row.divisi}
      </button>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {tr("Biaya Luar Projek", "Off-Project Costs")}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {tr("Daftar dan export mengikuti filter di bawah.", "The list and export follow the filters below.")}
          </p>
        </div>
        <button
          type="button"
          onClick={exportExcel}
          disabled={exporting || loading || !ringkasan?.jumlah || cari.trim() !== filter.q}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {exporting ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />}
          {tr("Export Excel", "Export Excel")}
        </button>
      </div>

      <DashboardSurface className="p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap gap-2">
          {periodeCepat.map(({ label, rentang }) => {
            const aktif = filter.dari === rentang.dari && filter.sampai === rentang.sampai;
            return (
              <button
                key={label}
                type="button"
                onClick={() => ubahFilter(rentang)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${
                  aktif ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <label className="text-xs font-semibold text-slate-600">
            {tr("Dari tanggal", "From")}
            <input type="date" value={filter.dari} onChange={(e) => ubahFilter({ dari: e.target.value })} className={`${inputClass} mt-1 font-normal`} />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            {tr("Sampai tanggal", "To")}
            <input type="date" value={filter.sampai} onChange={(e) => ubahFilter({ sampai: e.target.value })} className={`${inputClass} mt-1 font-normal`} />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            {tr("Divisi", "Division")}
            <select value={filter.divisi} onChange={(e) => ubahFilter({ divisi: e.target.value })} className={`${inputClass} mt-1 font-normal`}>
              <option value="">{tr("Semua divisi", "All divisions")}</option>
              <option value={TANPA_DIVISI}>{tanpaDivisiLabel}</option>
              {daftarDivisi.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
              {filter.divisi && filter.divisi !== TANPA_DIVISI && !daftarDivisi.includes(filter.divisi) && (
                <option value={filter.divisi}>{filter.divisi}</option>
              )}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600">
            {tr("Kategori", "Category")}
            <select value={filter.kategori} onChange={(e) => ubahFilter({ kategori: e.target.value })} className={`${inputClass} mt-1 font-normal`}>
              <option value="">{tr("Semua kategori", "All categories")}</option>
              {Object.entries(kategoriLabel).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </label>
          <label className="col-span-2 text-xs font-semibold text-slate-600 lg:col-span-1">
            {tr("Status", "Status")}
            <select value={filter.lunas} onChange={(e) => ubahFilter({ lunas: e.target.value })} className={`${inputClass} mt-1 font-normal`}>
              <option value="">{tr("Semua status", "All statuses")}</option>
              <option value="1">{tr("Lunas", "Paid")}</option>
              <option value="0">{tr("Belum lunas", "Unpaid")}</option>
            </select>
          </label>
        </div>
        <div className="relative mt-3">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={cari}
            maxLength={100}
            onChange={(e) => setCari(e.target.value)}
            placeholder={tr("Cari keterangan atau nama penginput...", "Search description or creator...")}
            className={`${inputClass} pl-10`}
          />
        </div>
      </DashboardSurface>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      ) : null}

      {ringkasan ? (
        <DashboardSurface className={`p-4 transition-opacity sm:p-5 ${loading ? "opacity-60" : ""}`}>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                {tr("Total", "Total")} ({ringkasan.jumlah.toLocaleString("id-ID")} {tr("catatan", "records")})
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 sm:text-xl">{formatRupiah(ringkasan.total)}</p>
            </div>
            {Object.entries(kategoriLabel).map(([key, label]) => (
              <div key={key}>
                <p className="text-xs font-semibold text-slate-500">{label}</p>
                <p className="mt-1 text-sm font-bold tabular-nums text-slate-700 sm:text-base">
                  {formatRupiah(ringkasan.per_kategori[key])}
                </p>
              </div>
            ))}
          </div>
          {ringkasan.per_divisi.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              {ringkasan.per_divisi.map((d) => {
                const nilai = d.divisi || TANPA_DIVISI;
                const aktif = filter.divisi === nilai;
                return (
                  <button
                    key={nilai}
                    type="button"
                    onClick={() => ubahFilter({ divisi: aktif ? "" : nilai })}
                    className={`rounded-lg px-3 py-1.5 text-left text-xs ring-1 transition ${
                      aktif
                        ? "bg-indigo-50 text-indigo-800 ring-indigo-300"
                        : d.divisi
                          ? "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50"
                          : "bg-amber-50 text-amber-800 ring-amber-200 hover:bg-amber-100"
                    }`}
                  >
                    <span className="font-semibold">{d.divisi || tanpaDivisiLabel}</span>{" "}
                    <span className="tabular-nums">{formatRupiah(d.total)}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </DashboardSurface>
      ) : null}

      <DashboardSurface className="overflow-hidden">
        {!data ? (
          <p className="flex items-center justify-center gap-2 py-12 text-sm text-slate-400">
            {loading ? <><Loader2 size={18} className="animate-spin" /> {tr("Memuat...", "Loading...")}</> : tr("Data tidak tersedia", "No data available")}
          </p>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            {tr("Tidak ada biaya luar projek untuk filter ini.", "No off-project costs for these filters.")}
          </p>
        ) : (
          <div className={`overflow-x-auto transition-opacity ${loading ? "opacity-60" : ""}`}>
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">{tr("Tanggal", "Date")}</th>
                  <th className="px-4 py-3">{tr("Divisi", "Division")}</th>
                  <th className="px-4 py-3">{tr("Kategori", "Category")}</th>
                  <th className="px-4 py-3">{tr("Keterangan", "Description")}</th>
                  <th className="px-4 py-3 text-right">{tr("Nominal", "Amount")}</th>
                  <th className="px-4 py-3">{tr("Diinput oleh", "Created by")}</th>
                  <th className="px-4 py-3">{tr("Status", "Status")}</th>
                  <th className="px-4 py-3">{tr("Foto", "Photos")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row) => (
                  <tr key={row.id} className="align-top hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-600">{formatTanggal(row.tanggal)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{renderDivisi(row)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{kategoriLabel[row.kategori] || row.kategori}</td>
                    <td className="max-w-xs whitespace-pre-line break-words px-4 py-3 text-slate-800">{row.keterangan || "-"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-slate-900">{formatRupiah(row.nominal)}</td>
                    <td className="px-4 py-3 text-slate-600">{row.oleh || "-"}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${row.is_lunas ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>
                        {row.is_lunas ? tr("Lunas", "Paid") : tr("Belum lunas", "Unpaid")}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {row.photo_urls.length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {row.photo_urls.map((url, idx) => (
                            <a
                              key={url}
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                              aria-label={`${tr("Buka foto", "Open photo")} ${idx + 1}`}
                            >
                              <ImageIcon size={13} /> {idx + 1}
                            </a>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.jumlah_halaman > 1 ? (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
            <span>{tr("Halaman", "Page")} {data.halaman} {tr("dari", "of")} {data.jumlah_halaman}</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setHalaman((n) => n - 1)}
                disabled={loading || halaman <= 1}
                aria-label={tr("Halaman sebelumnya", "Previous page")}
                className="rounded-lg border border-slate-200 bg-white p-2 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => setHalaman((n) => n + 1)}
                disabled={loading || halaman >= data.jumlah_halaman}
                aria-label={tr("Halaman berikutnya", "Next page")}
                className="rounded-lg border border-slate-200 bg-white p-2 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        ) : null}
      </DashboardSurface>
    </div>
  );
}
